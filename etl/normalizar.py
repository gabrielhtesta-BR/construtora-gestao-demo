"""ETL: planilha de custos (já anonimizada) -> modelo relacional do app.

Lê  dados/custos_anonimizado.csv  (uma linha por item, do jeito que a planilha era preenchida)
Gera neon/seed_dados.sql           (cadastros, notas, itens, títulos e estoque)
     docs/qualidade-dos-dados.md   (o que estava inconsistente e como foi tratado)

Uso: python etl/normalizar.py
Só biblioteca padrão. Rodar depois das migrações; o seed apaga e recarrega o movimento.
"""
import csv
import random
import re
import unicodedata
import uuid
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ENTRADA = RAIZ / 'dados' / 'custos_anonimizado.csv'
SAIDA_SQL = RAIZ / 'neon' / 'seed_dados.sql'
SAIDA_DOC = RAIZ / 'docs' / 'qualidade-dos-dados.md'
NS = uuid.UUID('6f1c0e5a-6a39-4c38-9a8e-2f4a3c1d7b10')
random.seed(42)

ocorrencias = Counter()       # contagem de cada correção, para o relatório
exemplos = defaultdict(list)  # alguns exemplos (antes -> depois)


def registrar(regra, antes=None, depois=None):
    ocorrencias[regra] += 1
    if antes is not None and len(exemplos[regra]) < 4 and (antes, depois) not in exemplos[regra]:
        exemplos[regra].append((antes, depois))


def sem_acento(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')


def chave(s):
    """Chave de comparação: sem acento, maiúscula, espaços e pontuação colapsados."""
    s = sem_acento(s or '').upper()
    s = re.sub(r'[.\-/]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def limpo(s):
    return re.sub(r'\s+', ' ', (s or '')).strip()


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def brl(v):
    return 'R$ ' + f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')


def uid(*partes):
    return str(uuid.uuid5(NS, '|'.join(str(p) for p in partes)))


def sql(v):
    if v is None:
        return 'null'
    if isinstance(v, bool):
        return 'true' if v else 'false'
    if isinstance(v, (int, float)):
        return repr(round(v, 4)) if isinstance(v, float) else str(v)
    return "'" + str(v).replace("'", "''") + "'"


linhas = list(csv.DictReader(ENTRADA.open(encoding='utf-8-sig'), delimiter=';'))
total_origem = round(sum(num(r['TOT']) or 0 for r in linhas), 2)

# ------------------------------------------------------------------ cadastros
def mais_comum(variantes):
    return Counter(variantes).most_common(1)[0][0]


# Fornecedor: o documento identifica; sem documento, a chave do nome.
forn_var = defaultdict(list)
forn_doc = {}
for r in linhas:
    nome = limpo(r['FORNECEDOR'])
    if not nome:
        continue
    k = re.sub(r'\D', '', r['DOCUMENTO']) or 'N:' + chave(re.sub(r'\(.*?\)', '', nome))
    forn_var[k].append(re.sub(r'\s*\(.*?\)\s*', ' ', nome).strip().upper())
    forn_doc[k] = re.sub(r'\D', '', r['DOCUMENTO']) or None
fornecedores = {}
for k, vs in forn_var.items():
    nome = mais_comum(vs)
    if len(set(vs)) > 1:
        registrar('Fornecedor com grafias diferentes unificado', ' / '.join(sorted(set(vs))[:3]), nome)
    doc = forn_doc[k]
    tipo = 'PF' if doc and len(doc) == 11 else ('PJ' if doc else None)
    fornecedores[k] = {'id': uid('forn', k), 'nome': nome, 'tipo': tipo, 'documento': doc}
# nomes iguais vindos de documentos diferentes não podem colidir (nome é único no banco)
vistos = Counter()
for f in fornecedores.values():
    vistos[f['nome']] += 1
    if vistos[f['nome']] > 1:
        f['nome'] += f' ({vistos[f["nome"]]})'


def forn_de(r):
    nome = limpo(r['FORNECEDOR'])
    if not nome:
        registrar('Lançamento sem fornecedor (mantido sem favorecido)')
        return None
    k = re.sub(r'\D', '', r['DOCUMENTO']) or 'N:' + chave(re.sub(r'\(.*?\)', '', nome))
    return fornecedores[k]['id']


# Obras: a planilha tinha o mesmo código para obras diferentes e grafias variadas do nome.
def obra_chave(v):
    k = chave(v)
    k = re.sub(r'^AV ', 'AV ', k)
    return k


obra_var = defaultdict(list)
obra_datas = defaultdict(list)
obra_valor = Counter()
codigos_por_obra = defaultdict(set)
for r in linhas:
    if r['OBRA'].strip():
        k = obra_chave(r['OBRA'])
        obra_var[k].append(limpo(r['OBRA']))
        if r['Data']:
            obra_datas[k].append(r['Data'])
        if r['MOV1'].strip().upper().startswith('SA'):
            obra_valor[k] += num(r['TOT']) or 0
        if r['ID_OBRA'].strip():
            codigos_por_obra[k].add(r['ID_OBRA'].strip())
obras_por_codigo = defaultdict(set)
for k, cods in codigos_por_obra.items():
    for c in cods:
        obras_por_codigo[c].add(k)
ESCRITORIO = 'ESCRITORIO'
obras = {}
ordem = sorted((k for k in obra_var if k != ESCRITORIO), key=lambda k: min(obra_datas[k] or ['9999']))
fim_dados = max(r['Data'] for r in linhas if r['Data'] and r['Data'] <= '2022-12-31')
for i, k in enumerate(ordem, 1):
    variantes = set(obra_var[k])
    preferido = [v for v in variantes if not v.isupper()] or list(variantes)
    nome = mais_comum([v for v in obra_var[k] if v in preferido])
    if len(variantes) > 1:
        registrar('Obra com grafias diferentes unificada', ' / '.join(sorted(variantes)), nome)
    datas = sorted(obra_datas[k])
    ultima = datas[-1] if datas else None
    concluida = ultima and ultima < '2022-06-01'
    realizado = obra_valor[k]
    cliente = None
    m = re.match(r'GV - (.+)', nome, re.I)
    if m:
        cliente = m.group(1).title()
    elif len(nome.split()) <= 4 and not re.search(r'HORIZONTE|PALMEIRAS|AURORA|SABI|IP[EÊ]S|TUCANO|RECANTO|ÁREA|AREA|FAM[IÍ]LIA', chave(nome)):
        cliente = nome.title()
    obras[k] = {
        'id': uid('obra', k), 'codigo': f'OB-{i:03d}', 'nome': nome, 'cliente': cliente,
        'status': 'concluida' if concluida else 'em_andamento',
        'data_inicio': datas[0] if datas else None, 'data_fim': ultima if concluida else None,
        # A planilha não tinha orçamento: estimativa fictícia a partir do realizado.
        'orcamento': round(realizado * random.uniform(1.05, 1.35), -2) if realizado else None,
    }
for c, ks in obras_por_codigo.items():
    if len(ks) > 1:
        registrar('Código de obra usado em obras diferentes (descartado; código novo gerado)', c, f'{len(ks)} obras')

# Categoria, etapa, pagador, conta, veículo, produto
def cad(prefixo):
    return {}


categorias, etapas, pagadores, contas, veiculos, produtos = {}, {}, {}, {}, {}, {}


def obter(tabela, prefixo, k, valor):
    if k not in tabela:
        tabela[k] = {'id': uid(prefixo, k), 'nome': valor}
    return tabela[k]['id']


def categoria_de(v):
    if not v.strip():
        registrar('Lançamento sem categoria')
        return None
    return obter(categorias, 'cat', chave(v), limpo(v).upper())


def etapa_de(v):
    if not v.strip():
        return None
    k = chave(v).replace('SUSPENCAO', 'SUSPENSAO')
    return obter(etapas, 'etapa', k, limpo(v).upper().replace('SUSPENCAO', 'SUSPENSÃO'))


def pagador_de(v):
    if not v.strip():
        return None
    k = chave(v)
    nome = limpo(v)
    if v != nome or (nome.isupper() and not nome.istitle()):
        registrar('Centro pagador com caixa/espaços diferentes unificado', v, nome.title())
    return obter(pagadores, 'pag', k, nome.title().replace('Sócio', 'Sócio'))


def conta_de(banco, dono):
    if not banco.strip():
        return None
    b = limpo(banco).title()
    if banco != limpo(banco):
        registrar('Nome de banco com espaços extras corrigido', banco, b)
    apelido = limpo(dono).title() or 'Principal'
    k = (chave(b), chave(apelido))
    if k not in contas:
        contas[k] = {'id': uid('conta', *k), 'banco': b, 'apelido': apelido}
    return contas[k]['id']


def veiculo_de(v):
    v = limpo(v)
    if not v or v == '0' or chave(v) == 'ESCRITORIO':
        return None
    return obter(veiculos, 'veic', chave(v), v[0].upper() + v[1:].lower())


def produto_de(v):
    d = limpo(v).upper() or 'SEM DESCRIÇÃO'
    if not limpo(v):
        registrar('Item sem descrição de produto')
    if v and v != limpo(v):
        registrar('Descrição com espaços extras corrigida')
    return obter(produtos, 'prod', d, d)


# ------------------------------------------------------------------ normalizações de linha
FORMAS = {'PIX': 'PIX', 'PX': 'PIX', 'CARTAO DE DEBITO': 'CARTÃO DE DÉBITO', 'CARTAO DE CREDITO': 'CARTÃO DE CRÉDITO',
          'BOLETO': 'BOLETO', 'DEBITO EM CONTA': 'DÉBITO EM CONTA', 'CHEQUE': 'CHEQUE', 'TEV': 'TRANSFERÊNCIA',
          'TED': 'TRANSFERÊNCIA', 'DOC': 'TRANSFERÊNCIA', 'TEC': 'TRANSFERÊNCIA', 'TRANSEFERENCIA ENTRE CONTAS': 'TRANSFERÊNCIA',
          'DINHEIRO': 'DINHEIRO', 'SAQUE DINHEIRO': 'DINHEIRO', 'FATURA': 'CARTÃO DE CRÉDITO', 'CREDITO EM CONTA': 'CRÉDITO EM CONTA',
          'CREDITO EM LOJA': 'CRÉDITO EM LOJA', 'DARF': 'DARF', 'DEPOSITO': 'DEPÓSITO', 'RECARGA': 'OUTROS',
          'CONFISSAO DE DIVIDAS': 'OUTROS', 'C': None}


def forma_de(v):
    if not v.strip():
        return None
    k = chave(v)
    k2 = re.sub(r'\s*\d+ \d+$', '', k)            # "BOLETO 1/3" -> BOLETO
    k2 = re.sub(r'\s*\(.*\)$', '', k2)            # "CREDITO EM LOJA (TIJOLOS)"
    k2 = re.sub(r'^DINHEIRO ALUGUEL.*', 'DINHEIRO', k2)
    novo = FORMAS.get(k2, k2)
    if novo != v:
        registrar('Forma de pagamento padronizada', v, novo)
    return novo


def mov_de(v):
    k = chave(v)
    if v != v.strip():
        registrar('Tipo de movimento com espaço no fim corrigido', repr(v), v.strip())
    if not k:
        registrar('Movimento em branco tratado como saída')
        return 'saida'
    return {'SAIDA': 'saida', 'ENTRADA': 'entrada', 'RETIRADA': 'retirada'}[k]


def status_de(v, valor, pago):
    """O texto do status manda; o valor pago é ajustado para ficar coerente com ele."""
    k = chave(v)
    if v and v != v.upper():
        registrar('Status com caixa diferente padronizado', v, v.upper())
    if k == 'PAGO':
        if pago < valor - 0.01:
            registrar('Status PAGO com valor pago menor que o total (valor pago ajustado)')
        return 'pago', valor
    if k == 'PAGO PARCIAL':
        return 'parcial', min(pago, valor)
    if k == 'EM ABERTO':
        if 0 < pago < valor - 0.01:
            registrar('Status EM ABERTO com pagamento parcial (virou parcial)')
            return 'parcial', pago
        if pago >= valor - 0.01 and valor > 0:
            registrar('Status EM ABERTO com valor pago preenchido (mantido em aberto, valor pago zerado)')
        return 'aberto', 0.0
    # sem status: deduz do valor pago
    registrar('Status em branco deduzido do valor pago')
    if pago >= valor - 0.01:
        return 'pago', valor
    return ('parcial', pago) if pago > 0 else ('aberto', 0.0)


# ------------------------------------------------------------------ notas
notas = {}
itens = []
for n_linha, r in enumerate(linhas, 2):
    data = r['Data']
    if not data:
        data = r['VENC'] or fim_dados
        registrar('Lançamento sem data (usado o vencimento)', f'linha {n_linha}', data)
    if data > '2022-12-31':
        registrar('Parcela futura de financiamento (data = vencimento, mantida em aberto)')
    if r['Ano'] == '#VALUE!':
        registrar('Coluna Ano com erro #VALUE! (ano recalculado pela data)')
    tipo_mov = mov_de(r['MOV1'])
    k_obra = obra_chave(r['OBRA']) if r['OBRA'].strip() else None
    obra_id = obras[k_obra]['id'] if k_obra and k_obra != ESCRITORIO else None
    if chave(r['MOV2']) == 'ESTOQUE':
        destino = 'estoque'
    elif obra_id:
        destino = 'obra'
    else:
        destino = 'despesa'
    q, p, d, j, tot = (num(r[c]) for c in ('QNTD', 'PREÇO UN', 'DESCONTO', 'JUROS', 'TOT'))
    tot = tot or 0.0
    d, j = d or 0.0, j or 0.0
    if not q or q <= 0:
        registrar('Quantidade vazia ou zero (usado 1)')
        q = 1.0
    if p is None or abs(round(q * p - d + j, 2) - tot) > 0.01:
        registrar('Total diferente de quantidade × preço (preço recalculado pelo total)', r['TOT'])
        p = (tot + d - j) / q
    forn = forn_de(r)
    numero = r['NFL'].strip() or None
    cabeca = (forn, numero, data, tipo_mov, destino, obra_id, chave(r['CATEGORIA']), chave(r['PG']),
              chave(r['STATUS']), chave(r['F PGTO']), r['VENC'], chave(r['CARRO']))
    k_nota = cabeca if numero else (n_linha,)
    if k_nota not in notas:
        km = num(r['KM'])
        veic = veiculo_de(r['CARRO'])
        if r['KM'].strip() and km is None:
            registrar('KM com texto ("SEM") descartado', r['KM'])
        notas[k_nota] = {
            'id': uid('nota', *k_nota), 'fornecedor_id': forn, 'numero': numero, 'data': data, 'tipo_mov': tipo_mov,
            'destino': destino, 'obra_id': obra_id, 'categoria_id': categoria_de(r['CATEGORIA']),
            'centro_pagador_id': pagador_de(r['PG']), 'veiculo_id': veic, 'km': int(km) if (km and veic) else None,
            'status_txt': r['STATUS'], 'forma': forma_de(r['F PGTO']), 'venc': r['VENC'] or None,
            'conta_id': conta_de(r['BANCO'], r['CONTA']),
            'parcela': int(r['PARCELA']) if r['PARCELA'].isdigit() else 1, 'valor': 0.0, 'pago': 0.0,
        }
    nota = notas[k_nota]
    nota['valor'] += round(q * p - d + j, 2)
    nota['pago'] += num(r['VALOR PAGO']) or 0
    itens.append({'id': uid('item', n_linha), 'nota_id': nota['id'], 'produto_id': produto_de(r['PRODUTO']),
                  'etapa_id': etapa_de(r['SUB_CATEGORIA']), 'q': q, 'p': p, 'd': d, 'j': j,
                  'destino': destino, 'data': data, 'total': round(q * p - d + j, 2)})

agrupadas = Counter(n['id'] for n in notas.values())
titulos = []
for n in notas.values():
    status, pago = status_de(n['status_txt'], round(n['valor'], 2), round(n['pago'], 2))
    venc = n['venc'] or (n['data'] if status != 'pago' else None)
    titulos.append({'id': uid('tit', n['id']), 'nota_id': n['id'], 'parcela': n['parcela'], 'vencimento': venc,
                    'valor': round(n['valor'], 2), 'valor_pago': round(pago, 2), 'status': status,
                    'forma': n['forma'], 'conta_id': n['conta_id'],
                    'data_pagamento': n['data'] if status in ('pago', 'parcial') else None})

total_destino = round(sum(i['total'] for i in itens), 2)

# ------------------------------------------------------------------ SQL
def insert(tabela, colunas, registros, lote=400):
    out = []
    for i in range(0, len(registros), lote):
        valores = ',\n'.join('(' + ', '.join(sql(v) for v in reg) + ')' for reg in registros[i:i + lote])
        out.append(f'insert into {tabela} ({", ".join(colunas)}) values\n{valores};')
    return '\n'.join(out)


partes = [
    '-- seed_dados.sql — GERADO por etl/normalizar.py a partir de dados/custos_anonimizado.csv. Não editar à mão.',
    '-- Dados anonimizados: nomes, documentos, obras e números de NF são fictícios; valores e datas são reais.',
    'begin;',
    'delete from movimento_estoque; delete from titulo; delete from nota_item; delete from nota;',
    'delete from obra; delete from fornecedor; delete from produto; delete from categoria; delete from etapa;',
    'delete from conta_bancaria; delete from centro_pagador; delete from veiculo;',
    insert('fornecedor', ['id', 'nome', 'tipo', 'documento'],
           [(f['id'], f['nome'], f['tipo'], f['documento']) for f in fornecedores.values()]),
    insert('produto', ['id', 'descricao', 'unidade'], [(v['id'], v['nome'], 'UN') for v in produtos.values()]),
    insert('categoria', ['id', 'nome'], [(v['id'], v['nome']) for v in categorias.values()]),
    insert('etapa', ['id', 'nome'], [(v['id'], v['nome']) for v in etapas.values()]),
    insert('centro_pagador', ['id', 'nome'], [(v['id'], v['nome']) for v in pagadores.values()]),
    insert('conta_bancaria', ['id', 'banco', 'apelido'], [(v['id'], v['banco'], v['apelido']) for v in contas.values()]),
    insert('veiculo', ['id', 'descricao'], [(v['id'], v['nome']) for v in veiculos.values()]),
    insert('obra', ['id', 'codigo', 'nome', 'cliente', 'status', 'data_inicio', 'data_fim', 'orcamento', 'orcamento_estimado'],
           [(o['id'], o['codigo'], o['nome'], o['cliente'], o['status'], o['data_inicio'], o['data_fim'], o['orcamento'], True)
            for o in obras.values()]),
    insert('nota', ['id', 'fornecedor_id', 'numero', 'data', 'tipo_mov', 'destino', 'obra_id', 'categoria_id',
                    'centro_pagador_id', 'veiculo_id', 'km'],
           [(n['id'], n['fornecedor_id'], n['numero'], n['data'], n['tipo_mov'], n['destino'], n['obra_id'], n['categoria_id'],
             n['centro_pagador_id'], n['veiculo_id'], n['km']) for n in notas.values()]),
    insert('nota_item', ['id', 'nota_id', 'produto_id', 'etapa_id', 'quantidade', 'preco_unitario', 'desconto', 'juros'],
           [(i['id'], i['nota_id'], i['produto_id'], i['etapa_id'], i['q'], i['p'], i['d'], i['j']) for i in itens]),
    insert('titulo', ['id', 'nota_id', 'parcela', 'vencimento', 'valor', 'valor_pago', 'status', 'forma_pagamento',
                      'conta_bancaria_id', 'data_pagamento'],
           [(t['id'], t['nota_id'], t['parcela'], t['vencimento'], t['valor'], t['valor_pago'], t['status'], t['forma'],
             t['conta_id'], t['data_pagamento']) for t in titulos]),
    insert('movimento_estoque', ['id', 'produto_id', 'data', 'tipo', 'quantidade', 'custo_unitario', 'nota_item_id'],
           [(uid('mov', i['id']), i['produto_id'], i['data'], 'entrada', i['q'], round(i['total'] / i['q'], 4), i['id'])
            for i in itens if i['destino'] == 'estoque']),
    'commit;',
]
SAIDA_SQL.write_text('\n'.join(partes) + '\n', encoding='utf-8')

# ------------------------------------------------------------------ relatório
com_nf = sum(1 for k in notas if len(k) > 1)
doc = [
    '# Qualidade dos dados',
    '',
    'Relatório gerado por `etl/normalizar.py`. A origem é a planilha de controle de custos da construtora '
    '(uma linha por item, preenchida à mão), já anonimizada em `dados/custos_anonimizado.csv`.',
    '',
    '## Volume',
    '',
    '| | Quantidade |',
    '|---|---:|',
    f'| Linhas da planilha | {len(linhas)} |',
    f'| Notas geradas (itens com a mesma NF, fornecedor e data viram uma nota) | {len(notas)} ({com_nf} com NF) |',
    f'| Itens de nota | {len(itens)} |',
    f'| Fornecedores | {len(fornecedores)} |',
    f'| Obras | {len(obras)} |',
    f'| Produtos | {len(produtos)} |',
    f'| Títulos (contas a pagar/receber) | {len(titulos)} |',
    '',
    '## Conferência de totais',
    '',
    f'- Soma da coluna TOT na planilha: **{brl(total_origem)}**',
    f'- Soma dos itens carregados no banco: **{brl(total_destino)}**',
    f'- Diferença: {brl(total_destino - total_origem)} (arredondamento de centavos no preço unitário recalculado)',
    '',
    '## Problemas encontrados e tratamento',
    '',
    '| Regra | Ocorrências | Exemplo |',
    '|---|---:|---|',
]
for regra, n in sorted(ocorrencias.items(), key=lambda x: -x[1]):
    ex = '; '.join(f'`{a}` → `{b}`' if b is not None else f'`{a}`' for a, b in exemplos[regra][:2])
    doc.append(f'| {regra} | {n} | {ex} |')
doc += [
    '',
    '## Observações',
    '',
    '- **Datas de 2023 a 2027 não são erro de digitação:** são parcelas futuras de financiamento, lançadas com a data '
    'de vencimento e status EM ABERTO. Foram mantidas como contas a pagar.',
    '- **Código de obra (ID_OBRA) não era confiável:** o mesmo código aparecia em obras diferentes e muitas linhas não '
    'tinham código. A obra passou a ser identificada pelo nome (unificando as grafias) e ganhou um código novo (`OB-001`…).',
    '- **Orçamento das obras:** a planilha não tinha orçamento. O valor do banco é uma estimativa fictícia '
    '(realizado × fator entre 1,05 e 1,35) e fica marcado como `orcamento_estimado`.',
    '- **Status × valor pago:** o texto do status foi considerado a informação correta e o valor pago foi ajustado a ele.',
    '- **Estoque:** a planilha só registrava entradas em estoque (compras com destino ESTOQUE); as saídas para obra '
    'passam a ser lançadas pelo app.',
]
SAIDA_DOC.write_text('\n'.join(doc) + '\n', encoding='utf-8')
print(f'notas={len(notas)} itens={len(itens)} titulos={len(titulos)} obras={len(obras)} '
      f'total_origem={total_origem:.2f} total_destino={total_destino:.2f}')
