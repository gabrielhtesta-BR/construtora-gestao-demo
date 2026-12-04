import Link from 'next/link';
import { query } from '@/lib/db';
import { formatarDataBr, formatarMoeda } from '@/lib/formato';
import { Selo, Shell, botao, campo, tabela } from '@/app/_componentes/Shell';

export const dynamic = 'force-dynamic';

const DESTINO = { obra: 'Obra', estoque: 'Estoque', despesa: 'Despesa' } as const;
const MOV = { saida: 'Saída', entrada: 'Entrada', retirada: 'Retirada' } as const;

export default async function PaginaNotas({ searchParams }: { searchParams: Promise<{ q?: string; mov?: string }> }) {
  const { q = '', mov = '' } = await searchParams;
  const notas = await query<{
    id: string; data: string; numero: string | null; fornecedor: string | null; tipo_mov: keyof typeof MOV;
    destino: keyof typeof DESTINO; obra: string | null; itens: number; total: number; status: string;
  }>(`
    select n.id, n.data, n.numero, f.nome as fornecedor, n.tipo_mov, n.destino, o.codigo as obra,
           count(i.id)::int as itens, sum(i.total) as total,
           (select case when bool_and(t.status = 'pago') then 'pago' when bool_or(t.valor_pago > 0) then 'parcial' else 'aberto' end
              from titulo t where t.nota_id = n.id) as status
    from nota n
    join nota_item i on i.nota_id = n.id
    left join fornecedor f on f.id = n.fornecedor_id
    left join obra o on o.id = n.obra_id
    where ($1 = '' or f.nome ilike '%' || $1 || '%' or n.numero = $1)
      and ($2 = '' or n.tipo_mov = $2)
    group by n.id, f.nome, o.codigo
    order by n.data desc, n.criado_em desc
    limit 100`, [q.trim(), mov]);

  return (
    <Shell
      ativo="/notas"
      titulo="Notas"
      subtitulo="Últimos 100 lançamentos (compras, recebimentos e retiradas)"
      acoes={<Link href="/notas/nova" className={botao}>+ Lançar nota</Link>}
    >
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Fornecedor ou nº da NF" className={`${campo} max-w-xs`} />
        <select name="mov" defaultValue={mov} className={`${campo} max-w-[12rem]`}>
          <option value="">Todos os movimentos</option>
          <option value="saida">Saída</option>
          <option value="entrada">Entrada</option>
          <option value="retirada">Retirada</option>
        </select>
        <button className={botao}>Filtrar</button>
      </form>
      <div className={tabela.wrap}>
        <table className={tabela.table}>
          <thead>
            <tr>
              <th className={tabela.th}>Data</th><th className={tabela.th}>NF</th><th className={tabela.th}>Fornecedor</th>
              <th className={tabela.th}>Movimento</th><th className={tabela.th}>Destino</th>
              <th className={tabela.thR}>Itens</th><th className={tabela.thR}>Total</th><th className={tabela.th}>Pagamento</th>
            </tr>
          </thead>
          <tbody>
            {notas.map((n) => (
              <tr key={n.id} className="hover:bg-slate-50">
                <td className={tabela.td}>{formatarDataBr(n.data)}</td>
                <td className={tabela.td}>{n.numero ?? '—'}</td>
                <td className={tabela.td}>{n.fornecedor ?? '—'}</td>
                <td className={tabela.td}>{MOV[n.tipo_mov]}</td>
                <td className={tabela.td}>{DESTINO[n.destino]}{n.obra ? ` · ${n.obra}` : ''}</td>
                <td className={tabela.tdR}>{n.itens}</td>
                <td className={tabela.tdR}>{formatarMoeda(n.total)}</td>
                <td className={tabela.td}>
                  {n.status === 'pago' ? <Selo texto="Pago" tom="green" /> : n.status === 'parcial' ? <Selo texto="Parcial" tom="amber" /> : <Selo texto="Em aberto" tom="red" />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
