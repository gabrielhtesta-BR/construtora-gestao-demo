'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { gerarParcelas } from '@/lib/calculos';
import { formatarDataBr, formatarMoeda, totalItem } from '@/lib/formato';
import { botao, botaoSec, campo } from '@/app/_componentes/estilos';

type Op = { id: string; nome: string };
interface Item { produto: string; etapaId: string; quantidade: string; precoUnitario: string; desconto: string }

const itemVazio = (): Item => ({ produto: '', etapaId: '', quantidade: '1', precoUnitario: '', desconto: '0' });
const FORMAS = ['PIX', 'BOLETO', 'CARTÃO DE DÉBITO', 'CARTÃO DE CRÉDITO', 'TRANSFERÊNCIA', 'CHEQUE', 'DINHEIRO'];

function Rotulo({ texto, children }: { texto: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700">{texto}</span>
      {children}
    </label>
  );
}

export function FormNota(props: {
  hoje: string; fornecedores: Op[]; obras: Op[]; categorias: Op[]; etapas: Op[]; pagadores: Op[]; contas: Op[]; produtos: string[];
}) {
  const router = useRouter();
  const [cab, setCab] = useState({
    fornecedorId: '', numero: '', data: props.hoje, tipoMov: 'saida', destino: 'obra', obraId: '', categoriaId: '',
    centroPagadorId: props.pagadores.find((p) => p.nome === 'Construtora')?.id ?? '',
  });
  const [itens, setItens] = useState<Item[]>([itemVazio()]);
  const [pag, setPag] = useState({ pagoAVista: false, parcelas: '1', primeiroVencimento: props.hoje, formaPagamento: 'PIX', contaBancariaId: '' });
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const total = useMemo(
    () => itens.reduce((s, i) => s + totalItem({ quantidade: Number(i.quantidade) || 0, precoUnitario: Number(i.precoUnitario) || 0, desconto: Number(i.desconto) || 0 }), 0),
    [itens]
  );
  const previa = useMemo(() => {
    const n = Number(pag.parcelas);
    if (total <= 0 || !Number.isInteger(n) || n < 1 || n > 60) return [];
    return gerarParcelas(total, pag.pagoAVista ? 1 : n, pag.pagoAVista ? cab.data : pag.primeiroVencimento);
  }, [total, pag, cab.data]);

  const mudarItem = (i: number, campoItem: keyof Item, valor: string) =>
    setItens((lista) => lista.map((it, j) => (j === i ? { ...it, [campoItem]: valor } : it)));

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    const resp = await fetch('/api/notas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...cab, itens, ...pag, parcelas: pag.pagoAVista ? 1 : pag.parcelas }),
    });
    const corpo = await resp.json().catch(() => ({}));
    setEnviando(false);
    if (!resp.ok) {
      setErro(corpo.erro ?? 'Erro ao salvar');
      return;
    }
    router.push('/notas');
    router.refresh();
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-4">
        <Rotulo texto="Movimento">
          <select className={campo} value={cab.tipoMov} onChange={(e) => setCab({ ...cab, tipoMov: e.target.value })}>
            <option value="saida">Saída (compra/despesa)</option>
            <option value="entrada">Entrada (recebimento)</option>
            <option value="retirada">Retirada de sócio</option>
          </select>
        </Rotulo>
        <Rotulo texto="Fornecedor / favorecido">
          <select className={campo} value={cab.fornecedorId} onChange={(e) => setCab({ ...cab, fornecedorId: e.target.value })}>
            <option value="">—</option>
            {props.fornecedores.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
        </Rotulo>
        <Rotulo texto="Nº da NF">
          <input className={campo} value={cab.numero} onChange={(e) => setCab({ ...cab, numero: e.target.value })} />
        </Rotulo>
        <Rotulo texto="Data">
          <input type="date" required className={campo} value={cab.data} onChange={(e) => setCab({ ...cab, data: e.target.value })} />
        </Rotulo>
        <Rotulo texto="Destino">
          <select className={campo} value={cab.destino} onChange={(e) => setCab({ ...cab, destino: e.target.value })}>
            <option value="obra">Obra</option>
            <option value="estoque">Estoque</option>
            <option value="despesa">Despesa (escritório, veículos…)</option>
          </select>
        </Rotulo>
        {cab.destino === 'obra' && (
          <Rotulo texto="Obra">
            <select required className={campo} value={cab.obraId} onChange={(e) => setCab({ ...cab, obraId: e.target.value })}>
              <option value="">Escolha…</option>
              {props.obras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
            </select>
          </Rotulo>
        )}
        <Rotulo texto="Categoria">
          <select className={campo} value={cab.categoriaId} onChange={(e) => setCab({ ...cab, categoriaId: e.target.value })}>
            <option value="">—</option>
            {props.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </Rotulo>
        <Rotulo texto="Quem paga">
          <select className={campo} value={cab.centroPagadorId} onChange={(e) => setCab({ ...cab, centroPagadorId: e.target.value })}>
            <option value="">—</option>
            {props.pagadores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </Rotulo>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Itens</h2>
        <datalist id="produtos">{props.produtos.map((p) => <option key={p} value={p} />)}</datalist>
        <div className="space-y-2">
          {itens.map((it, i) => (
            <div key={i} className="grid items-end gap-2 md:grid-cols-[3fr_1.5fr_1fr_1fr_1fr_1fr_auto]">
              <Rotulo texto={i === 0 ? 'Produto / serviço' : ''}>
                <input list="produtos" required className={campo} value={it.produto} onChange={(e) => mudarItem(i, 'produto', e.target.value)} />
              </Rotulo>
              <Rotulo texto={i === 0 ? 'Etapa' : ''}>
                <select className={campo} value={it.etapaId} onChange={(e) => mudarItem(i, 'etapaId', e.target.value)}>
                  <option value="">—</option>
                  {props.etapas.map((et) => <option key={et.id} value={et.id}>{et.nome}</option>)}
                </select>
              </Rotulo>
              <Rotulo texto={i === 0 ? 'Qtd.' : ''}>
                <input type="number" step="any" min="0" required className={campo} value={it.quantidade} onChange={(e) => mudarItem(i, 'quantidade', e.target.value)} />
              </Rotulo>
              <Rotulo texto={i === 0 ? 'Preço un.' : ''}>
                <input type="number" step="0.01" min="0" required className={campo} value={it.precoUnitario} onChange={(e) => mudarItem(i, 'precoUnitario', e.target.value)} />
              </Rotulo>
              <Rotulo texto={i === 0 ? 'Desconto' : ''}>
                <input type="number" step="0.01" min="0" className={campo} value={it.desconto} onChange={(e) => mudarItem(i, 'desconto', e.target.value)} />
              </Rotulo>
              <div className="pb-2 text-right text-sm tabular-nums text-slate-700">
                {formatarMoeda(totalItem({ quantidade: Number(it.quantidade) || 0, precoUnitario: Number(it.precoUnitario) || 0, desconto: Number(it.desconto) || 0 }))}
              </div>
              <button type="button" className={`${botaoSec} mb-0.5`} disabled={itens.length === 1}
                onClick={() => setItens((l) => l.filter((_, j) => j !== i))} aria-label="Remover item">✕</button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <button type="button" className={botaoSec} onClick={() => setItens((l) => [...l, itemVazio()])}>+ Item</button>
          <p className="text-lg font-bold text-slate-800">Total: {formatarMoeda(total)}</p>
        </div>
      </section>

      <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-5">
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700 md:col-span-5">
          <input type="checkbox" checked={pag.pagoAVista} onChange={(e) => setPag({ ...pag, pagoAVista: e.target.checked })} />
          Pago à vista na data da nota
        </label>
        {!pag.pagoAVista && (
          <>
            <Rotulo texto="Parcelas">
              <input type="number" min="1" max="60" className={campo} value={pag.parcelas} onChange={(e) => setPag({ ...pag, parcelas: e.target.value })} />
            </Rotulo>
            <Rotulo texto="1º vencimento">
              <input type="date" className={campo} value={pag.primeiroVencimento} onChange={(e) => setPag({ ...pag, primeiroVencimento: e.target.value })} />
            </Rotulo>
          </>
        )}
        <Rotulo texto="Forma de pagamento">
          <select className={campo} value={pag.formaPagamento} onChange={(e) => setPag({ ...pag, formaPagamento: e.target.value })}>
            {FORMAS.map((f) => <option key={f}>{f}</option>)}
          </select>
        </Rotulo>
        <Rotulo texto="Conta">
          <select className={campo} value={pag.contaBancariaId} onChange={(e) => setPag({ ...pag, contaBancariaId: e.target.value })}>
            <option value="">—</option>
            {props.contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </Rotulo>
        {previa.length > 0 && (
          <div className="text-sm text-slate-600 md:col-span-5">
            {previa.map((p) => (
              <span key={p.parcela} className="mr-3 inline-block">
                {p.parcela}ª {formatarDataBr(p.vencimento)}: <strong>{formatarMoeda(p.valor)}</strong>
              </span>
            ))}
          </div>
        )}
      </section>

      {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={botaoSec} onClick={() => router.back()}>Cancelar</button>
        <button className={botao} disabled={enviando || total <= 0}>{enviando ? 'Salvando…' : 'Salvar nota'}</button>
      </div>
    </form>
  );
}
