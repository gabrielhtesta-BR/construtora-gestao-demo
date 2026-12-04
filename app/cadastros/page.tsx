import Link from 'next/link';
import { query } from '@/lib/db';
import { formatarMoeda } from '@/lib/formato';
import { mascararDocumento } from '@/lib/calculos';
import { Cartao, Selo, Shell, botao, campo, tabela } from '@/app/_componentes/Shell';
import { NovoFornecedor } from './NovoFornecedor';

export const dynamic = 'force-dynamic';

const ABAS = [
  { id: 'fornecedores', rotulo: 'Fornecedores' },
  { id: 'produtos', rotulo: 'Produtos' },
  { id: 'classificacao', rotulo: 'Categorias e etapas' },
  { id: 'contas', rotulo: 'Contas e pagadores' },
];

export default async function PaginaCadastros({ searchParams }: { searchParams: Promise<{ aba?: string; q?: string }> }) {
  const { aba = 'fornecedores', q = '' } = await searchParams;
  const busca = q.trim();

  return (
    <Shell ativo="/cadastros" titulo="Cadastros" subtitulo="Documentos mascarados; todos os nomes e CPF/CNPJ são fictícios">
      <div className="mb-4 flex flex-wrap gap-2">
        {ABAS.map((a) => (
          <Link key={a.id} href={`/cadastros?aba=${a.id}`}
            className={`rounded-lg px-3 py-1.5 text-sm ${aba === a.id ? 'bg-slate-800 text-white' : 'border border-slate-300 bg-white text-slate-600'}`}>
            {a.rotulo}
          </Link>
        ))}
      </div>
      {aba === 'fornecedores' && <Fornecedores q={busca} />}
      {aba === 'produtos' && <Produtos q={busca} />}
      {aba === 'classificacao' && <Classificacao />}
      {aba === 'contas' && <Contas />}
    </Shell>
  );
}

function Busca({ aba, q, placeholder }: { aba: string; q: string; placeholder: string }) {
  return (
    <form className="mb-3 flex gap-2">
      <input type="hidden" name="aba" value={aba} />
      <input name="q" defaultValue={q} placeholder={placeholder} className={`${campo} max-w-xs`} />
      <button className={botao}>Buscar</button>
    </form>
  );
}

async function Fornecedores({ q }: { q: string }) {
  const lista = await query<{ id: string; nome: string; tipo: string | null; documento: string | null; notas: number; total: number }>(`
    select f.id, f.nome, f.tipo, f.documento, count(distinct n.id)::int as notas, coalesce(sum(i.total), 0) as total
    from fornecedor f left join nota n on n.fornecedor_id = f.id left join nota_item i on i.nota_id = n.id
    where $1 = '' or f.nome ilike '%' || $1 || '%'
    group by f.id order by total desc limit 150`, [q]);
  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <div>
        <Busca aba="fornecedores" q={q} placeholder="Nome do fornecedor" />
        <div className={tabela.wrap}>
          <table className={tabela.table}>
            <thead><tr>
              <th className={tabela.th}>Nome</th><th className={tabela.th}>Tipo</th><th className={tabela.th}>Documento</th>
              <th className={tabela.thR}>Notas</th><th className={tabela.thR}>Movimentado</th>
            </tr></thead>
            <tbody>
              {lista.map((f) => (
                <tr key={f.id}>
                  <td className={tabela.td}>{f.nome}</td>
                  <td className={tabela.td}>{f.tipo ? <Selo texto={f.tipo} tom={f.tipo === 'PJ' ? 'blue' : 'slate'} /> : '—'}</td>
                  <td className={`${tabela.td} font-mono text-xs`}>{mascararDocumento(f.documento)}</td>
                  <td className={tabela.tdR}>{f.notas}</td>
                  <td className={tabela.tdR}>{formatarMoeda(f.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Cartao titulo="Novo fornecedor"><NovoFornecedor /></Cartao>
    </div>
  );
}

async function Produtos({ q }: { q: string }) {
  const lista = await query<{ id: string; descricao: string; unidade: string | null; compras: number; total: number }>(`
    select p.id, p.descricao, p.unidade, count(i.id)::int as compras, coalesce(sum(i.total), 0) as total
    from produto p left join nota_item i on i.produto_id = p.id
    where $1 = '' or p.descricao ilike '%' || $1 || '%'
    group by p.id order by compras desc, p.descricao limit 150`, [q]);
  return (
    <div>
      <Busca aba="produtos" q={q} placeholder="Descrição" />
      <div className={tabela.wrap}>
        <table className={tabela.table}>
          <thead><tr>
            <th className={tabela.th}>Descrição</th><th className={tabela.th}>Unidade</th>
            <th className={tabela.thR}>Lançamentos</th><th className={tabela.thR}>Total</th>
          </tr></thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.id}>
                <td className={tabela.td}>{p.descricao}</td><td className={tabela.td}>{p.unidade ?? '—'}</td>
                <td className={tabela.tdR}>{p.compras}</td><td className={tabela.tdR}>{formatarMoeda(p.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function Classificacao() {
  const [categorias, etapas] = await Promise.all([
    query<{ nome: string; total: number }>(`
      select c.nome, coalesce(sum(i.total), 0) as total from categoria c
      left join nota n on n.categoria_id = c.id left join nota_item i on i.nota_id = n.id group by c.nome order by total desc`),
    query<{ nome: string; total: number }>(`
      select e.nome, coalesce(sum(i.total), 0) as total from etapa e
      left join nota_item i on i.etapa_id = e.id group by e.nome order by total desc`),
  ]);
  const Lista = ({ itens }: { itens: { nome: string; total: number }[] }) => (
    <ul className="divide-y divide-slate-100 text-sm">
      {itens.map((c) => (
        <li key={c.nome} className="flex justify-between py-1.5"><span>{c.nome}</span><span className="tabular-nums text-slate-600">{formatarMoeda(c.total)}</span></li>
      ))}
    </ul>
  );
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Cartao titulo={`Categorias (${categorias.length})`}><Lista itens={categorias} /></Cartao>
      <Cartao titulo={`Etapas da obra (${etapas.length})`}><Lista itens={etapas} /></Cartao>
    </div>
  );
}

async function Contas() {
  const [contas, pagadores, veiculos] = await Promise.all([
    query<{ banco: string; apelido: string; titulos: number }>(`
      select c.banco, c.apelido, count(t.id)::int as titulos from conta_bancaria c
      left join titulo t on t.conta_bancaria_id = c.id group by c.id order by c.banco, c.apelido`),
    query<{ nome: string }>('select nome from centro_pagador order by nome'),
    query<{ descricao: string }>('select descricao from veiculo order by descricao'),
  ]);
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Cartao titulo="Contas bancárias">
        <ul className="divide-y divide-slate-100 text-sm">
          {contas.map((c) => (
            <li key={c.banco + c.apelido} className="flex justify-between py-1.5"><span>{c.banco} · {c.apelido}</span><span className="text-slate-500">{c.titulos} títulos</span></li>
          ))}
        </ul>
      </Cartao>
      <Cartao titulo="Quem paga"><ul className="space-y-1 text-sm">{pagadores.map((p) => <li key={p.nome}>{p.nome}</li>)}</ul></Cartao>
      <Cartao titulo="Veículos"><ul className="space-y-1 text-sm">{veiculos.map((v) => <li key={v.descricao}>{v.descricao}</li>)}</ul></Cartao>
    </div>
  );
}
