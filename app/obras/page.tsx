import Link from 'next/link';
import { query } from '@/lib/db';
import { formatarDataBr, formatarMoeda } from '@/lib/formato';
import { percentualOrcamento } from '@/lib/calculos';
import { Selo, Shell, tabela } from '@/app/_componentes/Shell';

export const dynamic = 'force-dynamic';

interface ObraLinha {
  id: string; codigo: string; nome: string; cliente: string | null; status: string;
  data_inicio: string | null; orcamento: number | null; realizado: number; ultimo: string | null;
}

export default async function PaginaObras() {
  const obras = await query<ObraLinha>(`
    select o.id, o.codigo, o.nome, o.cliente, o.status, o.data_inicio, o.orcamento,
           coalesce(sum(v.total), 0) as realizado, max(v.mes)::text as ultimo
    from obra o left join v_custo_obra v on v.obra_id = o.id
    group by o.id order by o.codigo`);

  return (
    <Shell ativo="/obras" titulo="Obras" subtitulo={`${obras.length} obras · custo realizado por compras diretas e saídas de estoque`}>
      <div className={tabela.wrap}>
        <table className={tabela.table}>
          <thead>
            <tr>
              <th className={tabela.th}>Código</th>
              <th className={tabela.th}>Obra</th>
              <th className={tabela.th}>Status</th>
              <th className={tabela.th}>Início</th>
              <th className={tabela.thR}>Orçamento*</th>
              <th className={tabela.thR}>Realizado</th>
              <th className={tabela.thR}>%</th>
            </tr>
          </thead>
          <tbody>
            {obras.map((o) => {
              const perc = percentualOrcamento(o.realizado, o.orcamento);
              return (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className={tabela.td}>{o.codigo}</td>
                  <td className={tabela.td}>
                    <Link href={`/obras/${o.id}`} className="font-medium text-blue-800 hover:underline">{o.nome}</Link>
                    {o.cliente && <span className="block text-xs text-slate-500">Cliente: {o.cliente}</span>}
                  </td>
                  <td className={tabela.td}>
                    {o.status === 'concluida' ? <Selo texto="Concluída" tom="slate" /> : <Selo texto="Em andamento" tom="green" />}
                  </td>
                  <td className={tabela.td}>{o.data_inicio ? formatarDataBr(o.data_inicio) : '—'}</td>
                  <td className={tabela.tdR}>{o.orcamento ? formatarMoeda(o.orcamento) : '—'}</td>
                  <td className={tabela.tdR}>{formatarMoeda(o.realizado)}</td>
                  <td className={`${tabela.tdR} ${perc && perc > 100 ? 'font-semibold text-red-700' : ''}`}>{perc ?? '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">* Orçamento estimado: a planilha de origem não tinha orçamento por obra.</p>
    </Shell>
  );
}
