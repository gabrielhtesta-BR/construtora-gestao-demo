# Construtora Demo: gestão de obras, notas, contas e estoque

> Micro app de gestão para uma construtora pequena. Troca a planilha de custos preenchida à mão por um sistema que faz:
> - lançamento de notas;
> - controle de contas a pagar e a receber;
> - controle de estoque;
> - custo por obra e por etapa.
>
> Os dados são 4.459 lançamentos reais de 2020 a 2022, com nomes e documentos anonimizados.

## O problema

A construtora controlava tudo numa planilha única, com uma linha por item comprado. A mesma linha guardava muita coisa junta:
- fornecedor e NF;
- produto e valores;
- obra e etapa;
- status do pagamento e vencimento;
- banco, veículo, entre outros.

Funcionava, mas trazia três problemas:
- **Dado inconsistente:**
  - a mesma obra escrita de três jeitos;
  - status "PAGO" com valor pago menor que o total;
  - código de obra repetido em obras diferentes;
  - parcelas futuras misturadas às compras.
- **Pergunta simples virava tabela dinâmica:** "quanto já gastei na obra X, por etapa?" e "o que vence esta semana?" eram exemplos.
- **Estoque sem saída:** a planilha só registrava a compra para estoque. Quando o material ia para a obra, o custo dela não mudava.

## A solução

| Tela | O que faz |
|---|---|
| **Painel** | Saídas pagas, saldo a pagar, valor em estoque e obras em andamento. Mostra também fluxo de caixa mensal, despesas por categoria, avanço das obras sobre o orçamento, maiores fornecedores e próximos vencimentos. |
| **Obras** | Lista com orçamento, realizado e %. A página de cada obra tem custo por etapa, curva de gastos (no mês e acumulado), principais fornecedores e últimos lançamentos. |
| **Lançar nota** | Cabeçalho (fornecedor, NF, data, movimento, destino) e itens dinâmicos com produto, etapa, quantidade, preço e desconto. Gera as parcelas com prévia dos vencimentos ou registra o pagamento à vista. Tudo é gravado numa única transação. |
| **Contas** | A pagar e a receber, com filtros por situação e fornecedor e os vencidos em destaque. A baixa pode ser total ou parcial e nunca passa do saldo do título. |
| **Estoque** | Saldo por produto a custo médio. A transferência para a obra confere o saldo e lança o custo na obra. |
| **Cadastros** | Fornecedores (com CPF/CNPJ mascarado), produtos, categorias, etapas, contas bancárias e veículos. |
| **Exportar Excel** | Uma planilha com quatro abas (lançamentos, contas em aberto, custo por obra e estoque), pronta para tabela dinâmica. |

## Telas

![Painel](docs/img/painel.png)

<table>
<tr>
<td width="50%" valign="top"><b>Lançar nota</b>: itens e prévia das parcelas<br><br><img src="docs/img/lancar-nota.png" alt="Lançar nota"></td>
<td width="50%" valign="top"><b>Contas a pagar</b>: baixa total ou parcial<br><br><img src="docs/img/contas.png" alt="Contas a pagar"></td>
</tr>
<tr>
<td valign="top"><b>Estoque</b>: saldo a custo médio e transferência para obra<br><br><img src="docs/img/estoque.png" alt="Estoque"></td>
<td valign="top"><b>Obras</b>: orçado × realizado<br><br><img src="docs/img/obras.png" alt="Lista de obras"></td>
</tr>
</table>

**Página da obra:** custo por etapa, curva de gastos e fornecedores.

![Página da obra](docs/img/obra-detalhe.png)

## Dados: reais, mas anonimizados

A base é a planilha real de custos da construtora. Valores e datas **são reais**. Todo o resto que identifica alguém foi trocado **antes** de entrar neste repositório:

- **Pessoas e empresas:**
  - fornecedores PF e PJ e clientes ganharam nomes fictícios (Faker pt_BR, seed fixa);
  - o mesmo nome real vira sempre o mesmo fictício, então os totais por fornecedor se mantêm;
  - PJ mantém o ramo ("Materiais de Construção…", "Vidraçaria…").
- **CPF/CNPJ:** fictícios, mas com dígito verificador válido.
- **Obras, endereços e empresas do grupo:** viraram nomes genéricos (Horizonte, Sabiá, Vila Aurora…).
- **Sócios:** viraram Sócio A, B e C.
- **Bancos:** Banco Alfa, Beta…
- **Outros campos:** os veículos são numerados; os números de NF e de boleto são aleatórios, mas os itens de uma mesma nota continuam agrupados; as observações livres foram removidas.

O script de anonimização e a tabela real→fictício ficam **fora do repositório**. Um teste de vazamento procura cada nome e documento real em todos os arquivos daqui, e o resultado precisa ser zero.

### Tratamento dos dados

`etl/normalizar.py` lê `dados/custos_anonimizado.csv`, que mantém a estrutura e os erros da planilha original. O script:
- agrupa os itens em notas;
- padroniza as grafias;
- concilia status com valor pago;
- gera `neon/seed_dados.sql`;
- gera o relatório [docs/qualidade-dos-dados.md](docs/qualidade-dos-dados.md), com 22 regras de limpeza, a contagem de ocorrências e a conferência do total (R$ 5,38 mi, diferença de R$ 0,04 de arredondamento).

Três achados do tratamento:
- **As "datas erradas" de 2023 a 2027 não eram erro.** Eram parcelas futuras de financiamento e foram mantidas como contas a pagar.
- **O código de obra não era confiável.** O mesmo código aparecia em até 6 obras, então a obra passou a ser identificada pelo nome unificado.
- **O orçamento das obras não existia na planilha.** O valor exibido é uma estimativa fictícia e aparece marcado como "(estimado)".

> Como os dados terminam em 2022, quase todas as contas em aberto aparecem como vencidas há anos. Isso é esperado num histórico.

## Stack

- **Next.js 16** (App Router), **TypeScript** e Tailwind CSS
- **Postgres** com migrações SQL puras e views para os relatórios:
  - `v_saldo_estoque`;
  - `v_custo_obra`;
  - `v_fluxo_caixa`;
  - `v_contas_vencer`.
- **NextAuth** (e-mail e senha, bcrypt)
- **Recharts** (gráficos), **ExcelJS** (exportação), **Zod** (validação) e **node:test** (testes)
- **Python** (stdlib) no ETL

## Estrutura

```
app/painel  app/obras  app/notas  app/contas  app/estoque  app/cadastros
app/api/    notas, baixa de títulos, transferência de estoque, fornecedores, exportação
lib/        cálculos (parcelas, baixa, custo médio), validação, banco, autenticação, Excel
neon/       migrações, views e seeds
etl/        limpeza da planilha anonimizada → seed + relatório de qualidade
dados/      planilha anonimizada (CSV)
```

## Regras de negócio testadas

Os testes ficam em `lib/__tests__`:
- **Parcelas:** a divisão é feita em centavos e a diferença vai para a 1ª parcela. O vencimento cai no mesmo dia nos meses seguintes; quando o mês não tem esse dia (31/01 → 28/02), usa o último dia do mês.
- **Baixa:** pode ser parcial ou total e nunca passa do saldo.
- **Estoque:** custo médio ponderado.
- **Orçamento:** percentual realizado.
- **Documentos:** máscara de CPF/CNPJ.
- **Validação:** a nota para obra exige a obra; o pagamento à vista tem uma parcela só.

As APIs gravam em transação. A baixa e a transferência travam a linha (`for update`) para que duas operações simultâneas não passem do saldo.

## Como rodar

1. Crie um banco Postgres (por exemplo, no [Neon](https://neon.tech)). Rode, em ordem:
   - `neon/migrations/0001` a `0003`;
   - `neon/seed_base.sql`;
   - `neon/seed_dados.sql`.

   Para gerar o seed de novo a partir do CSV, use `python etl/normalizar.py`.
2. Configure o ambiente:
   ```bash
   cp .env.example .env.local   # preencha DATABASE_URL, NEXTAUTH_SECRET e NEXTAUTH_URL
   npm install
   npm run dev
   ```
   Para Postgres local sem SSL, acrescente `?sslmode=disable` ao `DATABASE_URL`.
3. Entre em `/login` com `admin@example.com` e a senha `demo1234`.

Testes: `npm test`.

## Como a IA foi usada

O projeto foi desenvolvido com apoio do Claude Code em quatro frentes:
- diagnóstico da planilha;
- regras de anonimização e teste de vazamento;
- ETL com relatório de qualidade;
- modelagem do banco, telas e testes.

As decisões de negócio (o que é erro e o que é parcela futura, qual campo vale quando status e valor pago divergem) foram revisadas à mão, com base na experiência na gestão administrativa e financeira da empresa.

## Licença

[MIT](LICENSE).
