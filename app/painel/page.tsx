import Link from 'next/link';
import { query, queryOne } from '@/lib/db';
import { formatarDataBr, formatarMoeda } from '@/lib/formato';
import { percentualOrcamento } from '@/lib/calculos';
import { Cartao, Kpi, Selo, Shell } from '@/app/_componentes/Shell';
import { BarrasHorizontais, FluxoCaixa } from '@/app/_componentes/Graficos';

export const dynamic = 'force-dynamic';

export default async function PaginaPainel() {
  const [kpi, fluxo, categorias, fornecedores, vencendo, obras] = await Promise.all([
    queryOne<{
      saidas: number; entradas: number; a_pagar: number; vencidos: number; a_receber: number; estoque: number; obras: number;
    }>(`
      select
        (select coalesce(sum(valor_pago), 0) from titulo t join nota n on n.id = t.nota_id where n.tipo_mov = 'saida') as saidas,
        (select coalesce(sum(valor_pago), 0) from titulo t join nota n on n.id = t.nota_id where n.tipo_mov = 'entrada') as entradas,
        (select coalesce(sum(saldo), 0) from v_contas_vencer where natureza = 'pagar') as a_pagar,
        (select count(*)::int from v_contas_vencer where situacao = 'vencido') as vencidos,
        (select coalesce(sum(saldo), 0) from v_contas_vencer where natureza = 'receber') as a_receber,
        (select coalesce(sum(valor_estoque), 0) from v_saldo_estoque) as estoque,
        (select count(*)::int from obra where status = 'em_andamento') as obras`),
    query<{ mes: string; entradas: number; saidas: number; retiradas: number }>(
      `select mes, entradas, saidas, retiradas from v_fluxo_caixa
       where mes <= (select max(data_pagamento) from titulo) order by mes`
    ),
    query<{ nome: string; total: number }>(`
      select coalesce(c.nome, 'SEM CATEGORIA') as nome, sum(i.total) as total
      from nota_item i join nota n on n.id = i.nota_id left join categoria c on c.id = n.categoria_id
      where n.tipo_mov = 'saida' group by 1 order by 2 desc limit 8`),
    query<{ nome: string; total: number }>(`
      select f.nome, sum(i.total) as total
      from nota_item i join nota n on n.id = i.nota_id join fornecedor f on f.id = n.fornecedor_id
      where n.tipo_mov = 'saida' and n.destino in ('obra', 'estoque') group by f.nome order by 2 desc limit 6`),
    query<{ titulo_id: string; fornecedor: string | null; vencimento: string; saldo: number }>(`
      select titulo_id, fornecedor, vencimento, saldo from v_contas_vencer
      where natureza = 'pagar' and vencimento >= current_date order by vencimento limit 6`),
    query<{ id: string; codigo: string; nome: string; orcamento: number | null; realizado: number }>(`
      select o.id, o.codigo, o.nome, o.orcamento, coalesce(sum(v.total), 0) as realizado
      from obra o left join v_custo_obra v on v.obra_id = o.id
      where o.status = 'em_andamento' group by o.id order by realizado desc limit 6`),
  ]);
  const k = kpi!;

  return (
    <Shell ativo="/painel" titulo="Painel" subtitulo="Visão geral do caixa, das contas e das obras">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Saídas pagas" valor={formatarMoeda(k.saidas)} detalhe={`Entradas recebidas: ${formatarMoeda(k.entradas)}`} />
        <Kpi rotulo="A pagar em aberto" valor={formatarMoeda(k.a_pagar)} detalhe={`${k.vencidos} títulos vencidos`} tom="red" />
        <Kpi rotulo="Valor em estoque" valor={formatarMoeda(k.estoque)} detalhe="Custo médio das entradas" tom="amber" />
        <Kpi rotulo="Obras em andamento" valor={String(k.obras)} detalhe={`A receber: ${formatarMoeda(k.a_receber)}`} tom="green" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Cartao titulo="Fluxo de caixa mensal (realizado)" className="lg:col-span-2">
          <FluxoCaixa dados={fluxo} />
        </Cartao>
        <Cartao titulo="Despesas por categoria">
          <BarrasHorizontais dados={categorias} />
        </Cartao>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Cartao titulo="Obras em andamento (realizado × orçamento)">
          <ul className="space-y-3">
            {obras.map((o) => {
              const perc = percentualOrcamento(o.realizado, o.orcamento);
              return (
                <li key={o.id}>
                  <Link href={`/obras/${o.id}`} className="flex justify-between gap-2 text-sm hover:underline">
                    <span className="font-medium text-slate-700">{o.codigo} · {o.nome}</span>
                    <span className="tabular-nums text-slate-500">{perc ?? '—'}%</span>
                  </Link>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                    <div
                      className={`h-1.5 rounded-full ${perc && perc > 100 ? 'bg-red-600' : 'bg-emerald-600'}`}
                      style={{ width: `${Math.min(perc ?? 0, 100)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </Cartao>
        <Cartao titulo="Maiores fornecedores de material">
          <table className="w-full text-sm">
            <tbody>
              {fornecedores.map((f) => (
                <tr key={f.nome}>
                  <td className="py-1 pr-2 text-slate-700">{f.nome}</td>
                  <td className="whitespace-nowrap py-1 pl-2 text-right tabular-nums text-slate-600">{formatarMoeda(f.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Cartao>
        <Cartao titulo="Próximos vencimentos">
          <table className="w-full text-sm">
            <tbody>
              {vencendo.map((v) => (
                <tr key={v.titulo_id}>
                  <td className="py-1 pr-2 text-slate-700">{v.fornecedor ?? '—'}</td>
                  <td className="py-1 pr-2 text-slate-500">{formatarDataBr(v.vencimento)}</td>
                  <td className="whitespace-nowrap py-1 pl-2 text-right tabular-nums">{formatarMoeda(v.saldo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 flex items-center justify-between">
            <Link href="/contas" className="text-sm text-blue-800 hover:underline">Ver todas as contas →</Link>
            {k.vencidos > 0 && <Selo texto={`${k.vencidos} vencidos`} tom="red" />}
          </div>
        </Cartao>
      </div>
    </Shell>
  );
}
