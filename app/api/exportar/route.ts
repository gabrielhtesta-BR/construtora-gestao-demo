import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { verificarUsuario } from '@/lib/authUsuario';
import { gerarExcel } from '@/lib/excel';

/** Planilha com lançamentos, contas em aberto, custo por obra e estoque. */
export async function GET() {
  if (!(await verificarUsuario())) return NextResponse.json({ erro: 'não autenticado' }, { status: 401 });

  const [lancamentos, contas, obras, estoque] = await Promise.all([
    query(`
      select n.data, n.numero, f.nome as fornecedor, n.tipo_mov, n.destino, o.codigo as obra, c.nome as categoria,
             e.nome as etapa, p.descricao as produto, i.quantidade, i.preco_unitario, i.desconto, i.juros, i.total
      from nota_item i join nota n on n.id = i.nota_id join produto p on p.id = i.produto_id
      left join fornecedor f on f.id = n.fornecedor_id left join obra o on o.id = n.obra_id
      left join categoria c on c.id = n.categoria_id left join etapa e on e.id = i.etapa_id
      order by n.data, n.numero`),
    query(`select natureza, vencimento, fornecedor, nota_numero, obra_codigo, parcela, valor, valor_pago, saldo, situacao
           from v_contas_vencer order by vencimento nulls last`),
    query(`select obra_codigo, obra_nome, etapa, mes, total from v_custo_obra order by obra_codigo, mes, etapa`),
    query(`select descricao, unidade, qtd_entrada, qtd_saida, saldo, custo_medio, valor_estoque from v_saldo_estoque order by descricao`),
  ]);

  const buffer = await gerarExcel([
    {
      nome: 'Lançamentos', linhas: lancamentos, colunas: [
        { titulo: 'Data', campo: 'data', tipo: 'data' }, { titulo: 'NF', campo: 'numero' },
        { titulo: 'Fornecedor', campo: 'fornecedor', largura: 36 }, { titulo: 'Movimento', campo: 'tipo_mov' },
        { titulo: 'Destino', campo: 'destino' }, { titulo: 'Obra', campo: 'obra' },
        { titulo: 'Categoria', campo: 'categoria', largura: 22 }, { titulo: 'Etapa', campo: 'etapa', largura: 18 },
        { titulo: 'Produto', campo: 'produto', largura: 40 }, { titulo: 'Qtd.', campo: 'quantidade', tipo: 'numero' },
        { titulo: 'Preço un.', campo: 'preco_unitario', tipo: 'moeda' }, { titulo: 'Desconto', campo: 'desconto', tipo: 'moeda' },
        { titulo: 'Juros', campo: 'juros', tipo: 'moeda' }, { titulo: 'Total', campo: 'total', tipo: 'moeda', largura: 14 },
      ],
    },
    {
      nome: 'Contas em aberto', linhas: contas, colunas: [
        { titulo: 'Natureza', campo: 'natureza' }, { titulo: 'Vencimento', campo: 'vencimento', tipo: 'data' },
        { titulo: 'Fornecedor / cliente', campo: 'fornecedor', largura: 36 }, { titulo: 'NF', campo: 'nota_numero' },
        { titulo: 'Obra', campo: 'obra_codigo' }, { titulo: 'Parcela', campo: 'parcela', tipo: 'numero' },
        { titulo: 'Valor', campo: 'valor', tipo: 'moeda' }, { titulo: 'Pago', campo: 'valor_pago', tipo: 'moeda' },
        { titulo: 'Saldo', campo: 'saldo', tipo: 'moeda' }, { titulo: 'Situação', campo: 'situacao' },
      ],
    },
    {
      nome: 'Custo por obra', linhas: obras, colunas: [
        { titulo: 'Obra', campo: 'obra_codigo' }, { titulo: 'Nome', campo: 'obra_nome', largura: 30 },
        { titulo: 'Etapa', campo: 'etapa', largura: 20 }, { titulo: 'Mês', campo: 'mes', tipo: 'data' },
        { titulo: 'Total', campo: 'total', tipo: 'moeda', largura: 14 },
      ],
    },
    {
      nome: 'Estoque', linhas: estoque, colunas: [
        { titulo: 'Produto', campo: 'descricao', largura: 40 }, { titulo: 'Unidade', campo: 'unidade' },
        { titulo: 'Entradas', campo: 'qtd_entrada', tipo: 'numero' }, { titulo: 'Saídas', campo: 'qtd_saida', tipo: 'numero' },
        { titulo: 'Saldo', campo: 'saldo', tipo: 'numero' }, { titulo: 'Custo médio', campo: 'custo_medio', tipo: 'moeda' },
        { titulo: 'Valor', campo: 'valor_estoque', tipo: 'moeda' },
      ],
    },
  ]);

  const hoje = new Date().toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="construtora-demo-${hoje}.xlsx"`,
    },
  });
}
