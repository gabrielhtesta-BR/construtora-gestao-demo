'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { botao, botaoSec, campo } from '@/app/_componentes/estilos';

/** Baixa (total ou parcial) de um título, em linha na tabela. */
export function BaixaBotao({ tituloId, saldo, hoje, contas }: {
  tituloId: string; saldo: number; hoje: string; contas: { id: string; nome: string }[];
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [valor, setValor] = useState(saldo.toFixed(2));
  const [data, setData] = useState(hoje);
  const [conta, setConta] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    const resp = await fetch(`/api/titulos/${tituloId}/baixa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ valor, data, contaBancariaId: conta }),
    });
    const corpo = await resp.json().catch(() => ({}));
    setEnviando(false);
    if (!resp.ok) return setErro(corpo.erro ?? 'Erro na baixa');
    setAberto(false);
    router.refresh();
  }

  if (!aberto) return <button className={botaoSec} onClick={() => setAberto(true)}>Baixar</button>;
  return (
    <form onSubmit={enviar} className="flex min-w-[22rem] flex-wrap items-center gap-1">
      <input type="number" step="0.01" min="0.01" max={saldo} required className={`${campo} w-28`} value={valor} onChange={(e) => setValor(e.target.value)} aria-label="Valor pago" />
      <input type="date" required className={`${campo} w-36`} value={data} onChange={(e) => setData(e.target.value)} aria-label="Data do pagamento" />
      <select className={`${campo} w-40`} value={conta} onChange={(e) => setConta(e.target.value)} aria-label="Conta">
        <option value="">Conta…</option>
        {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select>
      <button className={botao} disabled={enviando}>OK</button>
      <button type="button" className={botaoSec} onClick={() => setAberto(false)}>✕</button>
      {erro && <p className="w-full text-xs text-red-700">{erro}</p>}
    </form>
  );
}
