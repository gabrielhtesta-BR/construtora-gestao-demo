-- 0002_movimento.sql
-- Uma linha da planilha = um nota_item. Cabeçalho comum (fornecedor, NF, data,
-- movimento, obra, pagador) vai para nota; parcelas/pagamento para titulo.

create table nota (
  id uuid primary key default gen_random_uuid(),
  fornecedor_id uuid references fornecedor(id),   -- null em retirada sem favorecido
  numero text,                                    -- número da NF; null quando não há nota
  data date not null,
  tipo_mov text not null check (tipo_mov in ('saida', 'entrada', 'retirada')),
  destino text not null check (destino in ('obra', 'estoque', 'despesa')),
  obra_id uuid references obra(id),
  categoria_id uuid references categoria(id),
  centro_pagador_id uuid references centro_pagador(id),
  veiculo_id uuid references veiculo(id),
  km integer check (km >= 0),
  criado_em timestamptz not null default now(),
  check (destino <> 'obra' or obra_id is not null),
  check (km is null or veiculo_id is not null)
);

create index nota_data_idx on nota (data);
create index nota_fornecedor_idx on nota (fornecedor_id);
create index nota_obra_idx on nota (obra_id);

create table nota_item (
  id uuid primary key default gen_random_uuid(),
  nota_id uuid not null references nota(id) on delete cascade,
  produto_id uuid not null references produto(id),
  etapa_id uuid references etapa(id),
  quantidade numeric(14, 4) not null check (quantidade > 0),
  preco_unitario numeric(14, 4) not null check (preco_unitario >= 0),
  desconto numeric(14, 2) not null default 0 check (desconto >= 0),
  juros numeric(14, 2) not null default 0 check (juros >= 0),
  -- Mesma regra de lib/formato.ts::totalItem.
  total numeric(14, 2) generated always as
    (round(quantidade * preco_unitario - desconto + juros, 2)) stored
);

create index nota_item_nota_idx on nota_item (nota_id);
create index nota_item_produto_idx on nota_item (produto_id);
create index nota_item_etapa_idx on nota_item (etapa_id);

-- Parcela a pagar (nota de saída/retirada) ou a receber (nota de entrada).
-- Toda nota deve ter ao menos um título, mesmo à vista: é dele que sai o fluxo de caixa.
create table titulo (
  id uuid primary key default gen_random_uuid(),
  nota_id uuid not null references nota(id) on delete cascade,
  parcela smallint not null default 1 check (parcela >= 1),
  vencimento date,
  valor numeric(14, 2) not null check (valor >= 0),
  valor_pago numeric(14, 2) not null default 0 check (valor_pago >= 0),
  status text not null default 'aberto' check (status in ('aberto', 'pago', 'parcial')),
  forma_pagamento text,                -- PIX, BOLETO, DINHEIRO, CARTAO...
  conta_bancaria_id uuid references conta_bancaria(id),
  data_pagamento date,
  unique (nota_id, parcela)
);

create index titulo_vencimento_aberto_idx on titulo (vencimento) where status <> 'pago';
create index titulo_data_pagamento_idx on titulo (data_pagamento);

create table movimento_estoque (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references produto(id),
  data date not null,
  tipo text not null check (tipo in ('entrada', 'saida')),
  quantidade numeric(14, 4) not null check (quantidade > 0),
  custo_unitario numeric(14, 4) not null default 0 check (custo_unitario >= 0),
  nota_item_id uuid references nota_item(id) on delete cascade,  -- entrada vinda de compra
  obra_id uuid references obra(id),                               -- saída aplicada numa obra
  criado_em timestamptz not null default now()
);

create index movimento_estoque_produto_idx on movimento_estoque (produto_id, data);
create index movimento_estoque_obra_idx on movimento_estoque (obra_id);
