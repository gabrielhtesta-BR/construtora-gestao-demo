import { query } from '@/lib/db';
import { Shell } from '@/app/_componentes/Shell';
import { FormNota } from './FormNota';

export const dynamic = 'force-dynamic';

type Op = { id: string; nome: string };

export default async function PaginaNovaNota() {
  const [fornecedores, obras, categorias, etapas, pagadores, contas, produtos] = await Promise.all([
    query<Op>('select id, nome from fornecedor where ativo order by nome'),
    query<Op>(`select id, codigo || ' · ' || nome as nome from obra where status = 'em_andamento' order by codigo`),
    query<Op>('select id, nome from categoria order by nome'),
    query<Op>('select id, nome from etapa order by nome'),
    query<Op>('select id, nome from centro_pagador order by nome'),
    query<Op>(`select id, banco || ' · ' || apelido as nome from conta_bancaria order by banco, apelido`),
    query<{ descricao: string }>(`
      select p.descricao from produto p join nota_item i on i.produto_id = p.id
      group by p.descricao order by count(*) desc limit 800`),
  ]);
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

  return (
    <Shell ativo="/notas" titulo="Lançar nota" subtitulo="Compra para obra ou estoque, despesa, recebimento ou retirada">
      <FormNota
        hoje={hoje}
        fornecedores={fornecedores}
        obras={obras}
        categorias={categorias}
        etapas={etapas}
        pagadores={pagadores}
        contas={contas}
        produtos={produtos.map((p) => p.descricao)}
      />
    </Shell>
  );
}
