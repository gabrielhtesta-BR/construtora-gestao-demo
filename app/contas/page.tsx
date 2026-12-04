import Link from 'next/link';
import { query, queryOne } from '@/lib/db';
import { formatarDataBr, formatarMoeda } from '@/lib/formato';
import { Kpi, Selo, Shell, botao, botaoSec, campo, tabela } from '@/app/_componentes/Shell';
import { BaixaBotao } from './BaixaBotao';

export const dynamic = 'force-dynamic';

const SITUACAO = {
  vencido: { texto: 'Vencido', tom: 'red' },
  vence_hoje: { texto: 'Vence hoje', tom: 'amber' },
  a_vencer: { texto: 'A vencer', tom: 'blue' },
  sem_vencimento: { texto: 'Sem vencimento', tom: 'slate' },
} as const;

export default async function PaginaContas({
  searchParams,
}: {
  searchParams: Promise<{ natureza?: string; situacao?: string; q?: string }>;
}) {
  const { natureza = 'pagar', situacao = '', q = '' } = await searchParams;
  const filtros = [natureza === 'receber' ? 'receber' : 'pagar', situacao, q.trim()];
  const where = `natureza = $1 and ($2 = '' or situacao = $2) and ($3 = '' or fornecedor ilike '%' || $3 || '%')`;

  const [resumo, titulos, contas] = await Promise.all([
    queryOne<{ total: number; vencido: number; qtd_vencido: number; prox30: number }>(
      `select coalesce(sum(saldo), 0) as total,
              coalesce(sum(saldo) filter (where situacao = 'vencido'), 0) as vencido,
              count(*) filter (where situacao = 'vencido')::int as qtd_vencido,
              coalesce(sum(saldo) filter (where dias_para_vencer between 0 and 30), 0) as prox30
       from v_contas_vencer where natureza = $1`,
      [filtros[0]]
    ),
    query<{
      titulo_id: string; fornecedor: string | null; nota_numero: string | null; obra_codigo: string | null; parcela: number;
      vencimento: string | null; valor: number; valor_pago: number; saldo: number; forma_pagamento: string | null;
      dias_atraso: number | null; situacao: keyof typeof SITUACAO;
    }>(`select * from v_contas_vencer where ${where} order by vencimento nulls last, fornecedor limit 200`, filtros),
    query<{ id: string; nome: string }>(`select id, banco || ' · ' || apelido as nome from conta_bancaria order by 2`),
  ]);
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const aba = (n: string) =>
    `rounded-lg px-3 py-1.5 text-sm ${filtros[0] === n ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 border border-slate-300'}`;

  return (
    <Shell ativo="/contas" titulo="Contas a pagar e a receber" subtitulo="Títulos em aberto ou pagos em parte; a baixa pode ser total ou parcial"
      acoes={<a href="/api/exportar" className={botaoSec}>Exportar Excel</a>}>
      <div className="mb-4 flex gap-2">
        <Link href="/contas?natureza=pagar" className={aba('pagar')}>A pagar</Link>
        <Link href="/contas?natureza=receber" className={aba('receber')}>A receber</Link>
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Kpi rotulo="Saldo em aberto" valor={formatarMoeda(resumo?.total ?? 0)} />
        <Kpi rotulo="Vencido" valor={formatarMoeda(resumo?.vencido ?? 0)} detalhe={`${resumo?.qtd_vencido ?? 0} títulos`} tom="red" />
        <Kpi rotulo="Vence em 30 dias" valor={formatarMoeda(resumo?.prox30 ?? 0)} tom="amber" />
      </div>
      <form className="mb-4 flex flex-wrap gap-2">
        <input type="hidden" name="natureza" value={filtros[0]} />
        <input name="q" defaultValue={q} placeholder="Fornecedor / cliente" className={`${campo} max-w-xs`} />
        <select name="situacao" defaultValue={situacao} className={`${campo} max-w-[12rem]`}>
          <option value="">Todas as situações</option>
          {Object.entries(SITUACAO).map(([k, v]) => <option key={k} value={k}>{v.texto}</option>)}
        </select>
        <button className={botao}>Filtrar</button>
      </form>
      <div className={tabela.wrap}>
        <table className={tabela.table}>
          <thead>
            <tr>
              <th className={tabela.th}>Vencimento</th><th className={tabela.th}>{filtros[0] === 'pagar' ? 'Fornecedor' : 'Cliente'}</th>
              <th className={tabela.th}>NF / parcela</th><th className={tabela.th}>Obra</th>
              <th className={tabela.thR}>Valor</th><th className={tabela.thR}>Pago</th><th className={tabela.thR}>Saldo</th>
              <th className={tabela.th}>Situação</th><th className={tabela.th}></th>
            </tr>
          </thead>
          <tbody>
            {titulos.map((t) => (
              <tr key={t.titulo_id} className={t.situacao === 'vencido' ? 'bg-red-50/50' : ''}>
                <td className={tabela.td}>{t.vencimento ? formatarDataBr(t.vencimento) : '—'}</td>
                <td className={tabela.td}>{t.fornecedor ?? '—'}</td>
                <td className={tabela.td}>{t.nota_numero ?? 's/ NF'} · {t.parcela}ª</td>
                <td className={tabela.td}>{t.obra_codigo ?? '—'}</td>
                <td className={tabela.tdR}>{formatarMoeda(t.valor)}</td>
                <td className={tabela.tdR}>{formatarMoeda(t.valor_pago)}</td>
                <td className={`${tabela.tdR} font-semibold`}>{formatarMoeda(t.saldo)}</td>
                <td className={tabela.td}>
                  <Selo texto={SITUACAO[t.situacao].texto + (t.dias_atraso ? ` · ${t.dias_atraso}d` : '')} tom={SITUACAO[t.situacao].tom} />
                </td>
                <td className={tabela.td}><BaixaBotao tituloId={t.titulo_id} saldo={Number(t.saldo)} hoje={hoje} contas={contas} /></td>
              </tr>
            ))}
            {titulos.length === 0 && (
              <tr><td colSpan={9} className={`${tabela.td} text-center text-slate-500`}>Nenhum título com esses filtros.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
