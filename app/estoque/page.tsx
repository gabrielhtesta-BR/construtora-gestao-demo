import { query, queryOne } from '@/lib/db';
import { formatarDataBr, formatarMoeda } from '@/lib/formato';
import { Cartao, Kpi, Shell, botao, campo, tabela } from '@/app/_componentes/Shell';
import { TransferenciaForm } from './TransferenciaForm';

export const dynamic = 'force-dynamic';

const qtd = (n: number) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 3 });

export default async function PaginaEstoque({ searchParams }: { searchParams: Promise<{ q?: string; zerados?: string }> }) {
  const { q = '', zerados = '' } = await searchParams;
  const [resumo, saldos, movimentos, obras] = await Promise.all([
    queryOne<{ itens: number; valor: number }>(
      'select count(*) filter (where saldo > 0)::int as itens, coalesce(sum(valor_estoque), 0) as valor from v_saldo_estoque'
    ),
    query<{ produto_id: string; descricao: string; unidade: string | null; qtd_entrada: number; qtd_saida: number; saldo: number; custo_medio: number | null; valor_estoque: number }>(
      `select * from v_saldo_estoque
       where ($1 = '' or descricao ilike '%' || $1 || '%') and ($2 = '1' or saldo > 0)
       order by valor_estoque desc, descricao`,
      [q.trim(), zerados]
    ),
    query<{ id: string; data: string; tipo: string; descricao: string; quantidade: number; custo_unitario: number; obra: string | null }>(`
      select m.id, m.data, m.tipo, p.descricao, m.quantidade, m.custo_unitario, o.codigo as obra
      from movimento_estoque m join produto p on p.id = m.produto_id left join obra o on o.id = m.obra_id
      order by m.data desc, m.criado_em desc limit 15`),
    query<{ id: string; nome: string }>(`select id, codigo || ' · ' || nome as nome from obra where status <> 'concluida' order by codigo`),
  ]);
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const comSaldo = saldos.filter((s) => Number(s.saldo) > 0).map((s) => ({ id: s.produto_id, nome: s.descricao, saldo: Number(s.saldo) }));

  return (
    <Shell ativo="/estoque" titulo="Estoque" subtitulo="Saldo por produto a custo médio; a saída para a obra entra no custo dela">
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Kpi rotulo="Produtos com saldo" valor={String(resumo?.itens ?? 0)} />
        <Kpi rotulo="Valor em estoque" valor={formatarMoeda(resumo?.valor ?? 0)} tom="green" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div>
          <form className="mb-3 flex flex-wrap items-center gap-2">
            <input name="q" defaultValue={q} placeholder="Produto" className={`${campo} max-w-xs`} />
            <label className="flex items-center gap-1 text-sm text-slate-600">
              <input type="checkbox" name="zerados" value="1" defaultChecked={zerados === '1'} /> mostrar zerados
            </label>
            <button className={botao}>Filtrar</button>
          </form>
          <div className={tabela.wrap}>
            <table className={tabela.table}>
              <thead>
                <tr>
                  <th className={tabela.th}>Produto</th><th className={tabela.thR}>Entradas</th><th className={tabela.thR}>Saídas</th>
                  <th className={tabela.thR}>Saldo</th><th className={tabela.thR}>Custo médio</th><th className={tabela.thR}>Valor</th>
                </tr>
              </thead>
              <tbody>
                {saldos.map((s) => (
                  <tr key={s.produto_id}>
                    <td className={tabela.td}>{s.descricao}</td>
                    <td className={tabela.tdR}>{qtd(s.qtd_entrada)}</td>
                    <td className={tabela.tdR}>{qtd(s.qtd_saida)}</td>
                    <td className={`${tabela.tdR} font-semibold`}>{qtd(s.saldo)} {s.unidade ?? ''}</td>
                    <td className={tabela.tdR}>{s.custo_medio == null ? '—' : formatarMoeda(s.custo_medio)}</td>
                    <td className={tabela.tdR}>{formatarMoeda(s.valor_estoque)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="space-y-4">
          <Cartao titulo="Transferir para obra">
            <TransferenciaForm produtos={comSaldo} obras={obras} hoje={hoje} />
          </Cartao>
          <Cartao titulo="Últimos movimentos">
            <ul className="space-y-2 text-sm">
              {movimentos.map((m) => (
                <li key={m.id} className="flex justify-between gap-2">
                  <span className="text-slate-700">
                    <span className={m.tipo === 'entrada' ? 'text-emerald-700' : 'text-red-700'}>{m.tipo === 'entrada' ? '▲' : '▼'}</span>{' '}
                    {qtd(m.quantidade)} × {m.descricao}{m.obra ? ` → ${m.obra}` : ''}
                  </span>
                  <span className="shrink-0 text-slate-500">{formatarDataBr(m.data)}</span>
                </li>
              ))}
            </ul>
          </Cartao>
        </div>
      </div>
    </Shell>
  );
}
