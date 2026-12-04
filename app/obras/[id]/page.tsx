import { notFound } from 'next/navigation';
import Link from 'next/link';
import { query, queryOne } from '@/lib/db';
import { formatarDataBr, formatarMoeda } from '@/lib/formato';
import { percentualOrcamento } from '@/lib/calculos';
import { Cartao, Kpi, Shell, tabela } from '@/app/_componentes/Shell';
import { BarrasHorizontais, CurvaMensal } from '@/app/_componentes/Graficos';

export const dynamic = 'force-dynamic';

export default async function PaginaObra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const obra = await queryOne<{
    codigo: string; nome: string; cliente: string | null; status: string; data_inicio: string | null;
    data_fim: string | null; orcamento: number | null; orcamento_estimado: boolean;
  }>('select codigo, nome, cliente, status, data_inicio, data_fim, orcamento, orcamento_estimado from obra where id = $1', [id]);
  if (!obra) notFound();

  const [etapas, mensal, fornecedores, lancamentos] = await Promise.all([
    query<{ nome: string; total: number }>(
      'select etapa as nome, sum(total) as total from v_custo_obra where obra_id = $1 group by etapa order by 2 desc', [id]),
    query<{ mes: string; total: number; acumulado: number }>(`
      select mes, sum(total) as total, sum(sum(total)) over (order by mes) as acumulado
      from v_custo_obra where obra_id = $1 group by mes order by mes`, [id]),
    query<{ nome: string; total: number }>(`
      select coalesce(f.nome, '—') as nome, sum(i.total) as total
      from nota n join nota_item i on i.nota_id = n.id left join fornecedor f on f.id = n.fornecedor_id
      where n.obra_id = $1 and n.tipo_mov = 'saida' group by 1 order by 2 desc limit 8`, [id]),
    query<{ id: string; data: string; fornecedor: string | null; produto: string; etapa: string | null; total: number }>(`
      select i.id, n.data, f.nome as fornecedor, p.descricao as produto, e.nome as etapa, i.total
      from nota n join nota_item i on i.nota_id = n.id join produto p on p.id = i.produto_id
      left join fornecedor f on f.id = n.fornecedor_id left join etapa e on e.id = i.etapa_id
      where n.obra_id = $1 order by n.data desc, i.total desc limit 15`, [id]),
  ]);
  const realizado = etapas.reduce((s, e) => s + e.total, 0);
  const perc = percentualOrcamento(realizado, obra.orcamento);

  return (
    <Shell
      ativo="/obras"
      titulo={`${obra.codigo} · ${obra.nome}`}
      subtitulo={[obra.cliente && `Cliente: ${obra.cliente}`, obra.data_inicio && `Início: ${formatarDataBr(obra.data_inicio)}`,
        obra.data_fim && `Última despesa: ${formatarDataBr(obra.data_fim)}`].filter(Boolean).join(' · ')}
      acoes={<Link href="/obras" className="text-sm text-blue-800 hover:underline">← Todas as obras</Link>}
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Realizado" valor={formatarMoeda(realizado)} />
        <Kpi rotulo={obra.orcamento_estimado ? 'Orçamento (estimado)' : 'Orçamento'} valor={obra.orcamento ? formatarMoeda(obra.orcamento) : '—'} />
        <Kpi rotulo="% do orçamento" valor={perc === null ? '—' : `${perc}%`} tom={perc && perc > 100 ? 'red' : 'green'} />
        <Kpi rotulo="Status" valor={obra.status === 'concluida' ? 'Concluída' : 'Em andamento'} tom="slate" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Custo por etapa"><BarrasHorizontais dados={etapas} /></Cartao>
        <Cartao titulo="Curva de gastos"><CurvaMensal dados={mensal} /></Cartao>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Cartao titulo="Principais fornecedores">
          <BarrasHorizontais dados={fornecedores} cor="#047857" />
        </Cartao>
        <Cartao titulo="Últimos lançamentos" className="lg:col-span-2">
          <div className="overflow-x-auto">
            <table className={tabela.table}>
              <thead>
                <tr>
                  <th className={tabela.th}>Data</th><th className={tabela.th}>Fornecedor</th>
                  <th className={tabela.th}>Item</th><th className={tabela.th}>Etapa</th><th className={tabela.thR}>Total</th>
                </tr>
              </thead>
              <tbody>
                {lancamentos.map((l) => (
                  <tr key={l.id}>
                    <td className={tabela.td}>{formatarDataBr(l.data)}</td>
                    <td className={tabela.td}>{l.fornecedor ?? '—'}</td>
                    <td className={tabela.td}>{l.produto}</td>
                    <td className={tabela.td}>{l.etapa ?? '—'}</td>
                    <td className={tabela.tdR}>{formatarMoeda(l.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Cartao>
      </div>
    </Shell>
  );
}
