# Qualidade dos dados

Relatório gerado por `etl/normalizar.py`. A origem é a planilha de controle de custos da construtora (uma linha por item, preenchida à mão), já anonimizada em `dados/custos_anonimizado.csv`.

## Volume

| | Quantidade |
|---|---:|
| Linhas da planilha | 4459 |
| Notas geradas (itens com a mesma NF, fornecedor e data viram uma nota) | 3273 (1109 com NF) |
| Itens de nota | 4459 |
| Fornecedores | 327 |
| Obras | 29 |
| Produtos | 2037 |
| Títulos (contas a pagar/receber) | 3273 |

## Conferência de totais

- Soma da coluna TOT na planilha: **R$ 5.381.983,14**
- Soma dos itens carregados no banco: **R$ 5.381.983,10**
- Diferença: R$ -0,04 (arredondamento de centavos no preço unitário recalculado)

## Problemas encontrados e tratamento

| Regra | Ocorrências | Exemplo |
|---|---:|---|
| Nome de banco com espaços extras corrigido | 602 | `BANCO  ALFA` → `Banco Alfa`; `BANCO BETA ` → `Banco Beta` |
| Descrição com espaços extras corrigida | 395 |  |
| Forma de pagamento padronizada | 219 | `TED` → `TRANSFERÊNCIA`; `TEV` → `TRANSFERÊNCIA` |
| Parcela futura de financiamento (data = vencimento, mantida em aberto) | 152 |  |
| Tipo de movimento com espaço no fim corrigido | 118 | `'Entrada '` → `Entrada` |
| Centro pagador com caixa/espaços diferentes unificado | 91 | `SÓCIO B` → `Sócio B`; `SÓCIO A` → `Sócio A` |
| Lançamento sem categoria | 64 |  |
| Item sem descrição de produto | 54 |  |
| Status PAGO com valor pago menor que o total (valor pago ajustado) | 39 |  |
| Status com caixa diferente padronizado | 32 | `Pago` → `PAGO` |
| Status em branco deduzido do valor pago | 31 |  |
| Total diferente de quantidade × preço (preço recalculado pelo total) | 29 | `0`; `274.78` |
| Status EM ABERTO com valor pago preenchido (mantido em aberto, valor pago zerado) | 27 |  |
| Movimento em branco tratado como saída | 10 |  |
| KM com texto ("SEM") descartado | 8 | `SEM` |
| Código de obra usado em obras diferentes (descartado; código novo gerado) | 7 | `OB_0003` → `6 obras`; `OB_0006` → `4 obras` |
| Obra com grafias diferentes unificada | 5 | `AV. DAS PALMEIRAS / Av. das Palmeiras` → `Av. das Palmeiras`; `VILA AURORA / Vila Aurora` → `Vila Aurora` |
| Quantidade vazia ou zero (usado 1) | 5 |  |
| Lançamento sem fornecedor (mantido sem favorecido) | 4 |  |
| Status EM ABERTO com pagamento parcial (virou parcial) | 4 |  |
| Lançamento sem data (usado o vencimento) | 2 | `linha 4458` → `2022-12-27`; `linha 4460` → `2022-12-27` |
| Coluna Ano com erro #VALUE! (ano recalculado pela data) | 1 |  |

## Observações

- **Datas de 2023 a 2027 não são erro de digitação:** são parcelas futuras de financiamento, lançadas com a data de vencimento e status EM ABERTO. Foram mantidas como contas a pagar.
- **Código de obra (ID_OBRA) não era confiável:** o mesmo código aparecia em obras diferentes e muitas linhas não tinham código. A obra passou a ser identificada pelo nome (unificando as grafias) e ganhou um código novo (`OB-001`…).
- **Orçamento das obras:** a planilha não tinha orçamento. O valor do banco é uma estimativa fictícia (realizado × fator entre 1,05 e 1,35) e fica marcado como `orcamento_estimado`.
- **Status × valor pago:** o texto do status foi considerado a informação correta e o valor pago foi ajustado a ele.
- **Estoque:** a planilha só registrava entradas em estoque (compras com destino ESTOQUE); as saídas para obra passam a ser lançadas pelo app.
