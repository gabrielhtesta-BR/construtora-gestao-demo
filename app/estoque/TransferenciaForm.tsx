'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { botao, campo } from '@/app/_componentes/estilos';

export function TransferenciaForm({ produtos, obras, hoje }: {
  produtos: { id: string; nome: string; saldo: number }[]; obras: { id: string; nome: string }[]; hoje: string;
}) {
  const router = useRouter();
  const [f, setF] = useState({ produtoId: '', obraId: '', quantidade: '', data: hoje });
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const saldo = produtos.find((p) => p.id === f.produtoId)?.saldo;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    setEnviando(true);
    const resp = await fetch('/api/estoque/transferencia', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f),
    });
    const corpo = await resp.json().catch(() => ({}));
    setEnviando(false);
    if (!resp.ok) return setMsg({ ok: false, texto: corpo.erro ?? 'Erro na transferência' });
    setMsg({ ok: true, texto: 'Transferido. O custo já aparece na obra.' });
    setF({ ...f, quantidade: '' });
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className="space-y-2 text-sm">
      <select required className={campo} value={f.produtoId} onChange={(e) => setF({ ...f, produtoId: e.target.value })} aria-label="Produto">
        <option value="">Produto…</option>
        {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
      </select>
      <select required className={campo} value={f.obraId} onChange={(e) => setF({ ...f, obraId: e.target.value })} aria-label="Obra">
        <option value="">Obra…</option>
        {obras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
      </select>
      <div className="flex gap-2">
        <input type="number" step="any" min="0" max={saldo} required placeholder={saldo != null ? `até ${saldo}` : 'Qtd.'} className={campo}
          value={f.quantidade} onChange={(e) => setF({ ...f, quantidade: e.target.value })} aria-label="Quantidade" />
        <input type="date" required className={campo} value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} aria-label="Data" />
      </div>
      <button className={`${botao} w-full`} disabled={enviando}>{enviando ? 'Transferindo…' : 'Transferir'}</button>
      {msg && <p className={msg.ok ? 'text-emerald-700' : 'text-red-700'}>{msg.texto}</p>}
    </form>
  );
}
