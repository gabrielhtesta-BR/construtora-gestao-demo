'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { botao, campo } from '@/app/_componentes/estilos';

export function NovoFornecedor() {
  const router = useRouter();
  const [f, setF] = useState({ nome: '', tipo: 'PJ', documento: '' });
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    const resp = await fetch('/api/fornecedores', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f),
    });
    const corpo = await resp.json().catch(() => ({}));
    if (!resp.ok) return setMsg({ ok: false, texto: corpo.erro ?? 'Erro ao salvar' });
    setMsg({ ok: true, texto: 'Fornecedor cadastrado.' });
    setF({ nome: '', tipo: 'PJ', documento: '' });
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className="space-y-2 text-sm">
      <input required minLength={2} placeholder="Nome / razão social" className={campo} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
      <div className="flex gap-2">
        <select className={`${campo} w-24`} value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })} aria-label="Tipo">
          <option>PJ</option><option>PF</option>
        </select>
        <input placeholder={f.tipo === 'PJ' ? 'CNPJ' : 'CPF'} className={campo} value={f.documento} onChange={(e) => setF({ ...f, documento: e.target.value })} />
      </div>
      <button className={`${botao} w-full`}>Salvar</button>
      {msg && <p className={msg.ok ? 'text-emerald-700' : 'text-red-700'}>{msg.texto}</p>}
    </form>
  );
}
