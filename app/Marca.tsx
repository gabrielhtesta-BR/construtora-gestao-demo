/**
 * Identidade visual genérica da demonstração: moldura arredondada + monograma.
 */
export function Marca({ tamanho = 'md' }: { tamanho?: 'sm' | 'md' }) {
  const caixa = tamanho === 'sm' ? 'h-8 w-8 text-base' : 'h-11 w-11 text-xl';
  const texto = tamanho === 'sm' ? 'text-base' : 'text-2xl';

  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`flex ${caixa} shrink-0 items-center justify-center rounded-xl border-2 border-slate-800 bg-white font-sans font-bold text-amber-600`}
      >
        C
      </div>
      <span className={`${texto} font-sans font-bold text-slate-800`}>Construtora Demo</span>
    </div>
  );
}
