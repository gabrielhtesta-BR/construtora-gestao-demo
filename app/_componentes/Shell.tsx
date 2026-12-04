import Link from 'next/link';
import { redirect } from 'next/navigation';
import { verificarUsuario } from '@/lib/authUsuario';
import { Marca } from '@/app/Marca';
import { SairBotao } from '@/app/painel/SairBotao';

const MENU = [
  { href: '/painel', rotulo: 'Painel' },
  { href: '/obras', rotulo: 'Obras' },
  { href: '/notas', rotulo: 'Notas' },
  { href: '/contas', rotulo: 'Contas' },
  { href: '/estoque', rotulo: 'Estoque' },
  { href: '/cadastros', rotulo: 'Cadastros' },
];

/** Exige login; sem sessão, manda para /login. */
export async function exigirUsuario() {
  const usuario = await verificarUsuario();
  if (!usuario) redirect('/login');
  return usuario;
}

/** Moldura das páginas internas: marca, menu e conteúdo. */
export async function Shell({
  ativo,
  titulo,
  subtitulo,
  acoes,
  children,
}: {
  ativo: string;
  titulo: string;
  subtitulo?: string;
  acoes?: React.ReactNode;
  children: React.ReactNode;
}) {
  const usuario = await exigirUsuario();
  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/painel">
            <Marca tamanho="sm" />
          </Link>
          <nav className="flex flex-wrap gap-1 text-sm">
            {MENU.map((m) => (
              <Link
                key={m.href}
                href={m.href}
                className={`rounded-lg px-3 py-1.5 ${
                  ativo === m.href ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {m.rotulo}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3 text-sm text-slate-500">
            <span className="hidden sm:inline">{usuario.nome ?? usuario.email}</span>
            <SairBotao />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">{titulo}</h1>
            {subtitulo && <p className="mt-1 text-sm text-slate-500">{subtitulo}</p>}
          </div>
          {acoes}
        </div>
        {children}
      </main>
    </div>
  );
}

export function Cartao({ titulo, children, className = '' }: { titulo?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>
      {titulo && <h2 className="mb-3 text-sm font-semibold text-slate-700">{titulo}</h2>}
      {children}
    </section>
  );
}

export function Kpi({ rotulo, valor, detalhe, tom = 'slate' }: { rotulo: string; valor: string; detalhe?: string; tom?: 'slate' | 'red' | 'green' | 'amber' }) {
  const cor = { slate: 'text-slate-800', red: 'text-red-700', green: 'text-emerald-700', amber: 'text-amber-700' }[tom];
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{rotulo}</p>
      <p className={`mt-1 text-2xl font-bold ${cor}`}>{valor}</p>
      {detalhe && <p className="mt-0.5 text-xs text-slate-500">{detalhe}</p>}
    </div>
  );
}

export function Selo({ texto, tom }: { texto: string; tom: 'red' | 'green' | 'amber' | 'slate' | 'blue' }) {
  const cls = {
    red: 'bg-red-100 text-red-700',
    green: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-800',
    slate: 'bg-slate-100 text-slate-600',
    blue: 'bg-blue-100 text-blue-700',
  }[tom];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{texto}</span>;
}

export { tabela, campo, botao, botaoSec } from './estilos';
