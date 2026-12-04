-- 0003_views.sql

-- Saldo por produto. Custo médio ponderado pelas entradas (sum(qtd*custo)/sum(qtd)),
-- não o médio móvel perpétuo: suficiente para valorar o estoque da demo.
create or replace view v_saldo_estoque as
select
  p.id as produto_id,
  p.descricao,
  p.unidade,
  coalesce(sum(m.quantidade) filter (where m.tipo = 'entrada'), 0) as qtd_entrada,
  coalesce(sum(m.quantidade) filter (where m.tipo = 'saida'), 0) as qtd_saida,
  coalesce(sum(case m.tipo when 'entrada' then m.quantidade else -m.quantidade end), 0) as saldo,
  round(
    sum(m.quantidade * m.custo_unitario) filter (where m.tipo = 'entrada')
      / nullif(sum(m.quantidade) filter (where m.tipo = 'entrada'), 0),
    4
  ) as custo_medio,
  round(
    coalesce(sum(case m.tipo when 'entrada' then m.quantidade else -m.quantidade end), 0)
      * coalesce(
          sum(m.quantidade * m.custo_unitario) filter (where m.tipo = 'entrada')
            / nullif(sum(m.quantidade) filter (where m.tipo = 'entrada'), 0),
          0),
    2
  ) as valor_estoque
from produto p
join movimento_estoque m on m.produto_id = p.id
group by p.id, p.descricao, p.unidade;

-- Custo por obra × etapa × mês. Duas origens:
--  - compra direta para a obra (nota de saída com destino 'obra');
--  - material retirado do estoque para a obra (movimento_estoque saída com obra_id),
--    valorado pelo custo_unitario do movimento.
create or replace view v_custo_obra as
with lancamentos as (
  select n.obra_id, i.etapa_id, n.data, i.total as valor, 'compra'::text as origem
  from nota_item i
  join nota n on n.id = i.nota_id
  where n.tipo_mov = 'saida' and n.destino = 'obra'
  union all
  select m.obra_id, null::uuid, m.data, round(m.quantidade * m.custo_unitario, 2), 'estoque'
  from movimento_estoque m
  where m.tipo = 'saida' and m.obra_id is not null
)
select
  o.id as obra_id,
  o.codigo as obra_codigo,
  o.nome as obra_nome,
  l.etapa_id,
  coalesce(e.nome, 'SEM ETAPA') as etapa,
  date_trunc('month', l.data)::date as mes,
  sum(l.valor) as total,
  sum(l.valor) filter (where l.origem = 'compra') as total_compra,
  sum(l.valor) filter (where l.origem = 'estoque') as total_estoque,
  count(*) as lancamentos
from lancamentos l
join obra o on o.id = l.obra_id
left join etapa e on e.id = l.etapa_id
group by o.id, o.codigo, o.nome, l.etapa_id, e.nome, date_trunc('month', l.data);

-- Fluxo de caixa mensal a partir dos títulos. Mês = pagamento, senão vencimento,
-- senão data da nota. Pago usa valor_pago; em aberto/parcial usa o valor do título
-- (previsto), separado em colunas próprias.
create or replace view v_fluxo_caixa as
with base as (
  select
    date_trunc('month', coalesce(t.data_pagamento, t.vencimento, n.data))::date as mes,
    n.tipo_mov,
    t.valor_pago as realizado,
    case when t.status = 'pago' then 0 else t.valor - t.valor_pago end as previsto
  from titulo t
  join nota n on n.id = t.nota_id
),
mensal as (
  select
    mes,
    coalesce(sum(realizado) filter (where tipo_mov = 'entrada'), 0) as entradas,
    coalesce(sum(realizado) filter (where tipo_mov = 'saida'), 0) as saidas,
    coalesce(sum(realizado) filter (where tipo_mov = 'retirada'), 0) as retiradas,
    coalesce(sum(previsto) filter (where tipo_mov = 'entrada'), 0) as entradas_previstas,
    coalesce(sum(previsto) filter (where tipo_mov in ('saida', 'retirada')), 0) as saidas_previstas
  from base
  group by mes
)
select
  mes,
  entradas,
  saidas,
  retiradas,
  entradas - saidas - retiradas as saldo,
  sum(entradas - saidas - retiradas) over (order by mes) as saldo_acumulado,
  entradas_previstas,
  saidas_previstas
from mensal;

-- Títulos em aberto ou parciais. dias_para_vencer < 0 = dias de atraso.
-- current_date segue o fuso da sessão do banco (Neon: UTC).
create or replace view v_contas_vencer as
select
  t.id as titulo_id,
  t.nota_id,
  case when n.tipo_mov = 'entrada' then 'receber' else 'pagar' end as natureza,
  n.tipo_mov,
  f.nome as fornecedor,
  n.numero as nota_numero,
  o.codigo as obra_codigo,
  t.parcela,
  t.vencimento,
  t.valor,
  t.valor_pago,
  t.valor - t.valor_pago as saldo,
  t.status,
  t.forma_pagamento,
  t.vencimento - current_date as dias_para_vencer,
  greatest(current_date - t.vencimento, 0) as dias_atraso,
  case
    when t.vencimento is null then 'sem_vencimento'
    when t.vencimento < current_date then 'vencido'
    when t.vencimento = current_date then 'vence_hoje'
    else 'a_vencer'
  end as situacao
from titulo t
join nota n on n.id = t.nota_id
left join fornecedor f on f.id = n.fornecedor_id
left join obra o on o.id = n.obra_id
where t.status in ('aberto', 'parcial');
