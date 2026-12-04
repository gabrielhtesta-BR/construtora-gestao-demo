/** Regras de negócio puras (sem banco), cobertas por lib/__tests__/calculos.test.ts. */

export interface Parcela {
  parcela: number;
  vencimento: string; // AAAA-MM-DD
  valor: number;
}

/** Soma dias a uma data 'AAAA-MM-DD' sem passar pelo fuso local. */
export function somarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const data = new Date(Date.UTC(a, m - 1, d + dias));
  return data.toISOString().slice(0, 10);
}

/** Mesmo dia nos meses seguintes; se o mês não tem o dia (31/02), usa o último dia do mês. */
export function somarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(a, m - 1 + meses + 1, 0)).getUTCDate();
  const data = new Date(Date.UTC(a, m - 1 + meses, Math.min(d, ultimoDia)));
  return data.toISOString().slice(0, 10);
}

/**
 * Divide um valor em parcelas mensais. Trabalha em centavos para a soma das parcelas
 * fechar exatamente o total; a diferença de arredondamento vai para a primeira parcela.
 */
export function gerarParcelas(total: number, quantidade: number, primeiroVencimento: string): Parcela[] {
  if (!Number.isInteger(quantidade) || quantidade < 1) throw new Error('Quantidade de parcelas inválida');
  if (total < 0) throw new Error('Total negativo');
  const centavos = Math.round(total * 100);
  const base = Math.floor(centavos / quantidade);
  const resto = centavos - base * quantidade;
  return Array.from({ length: quantidade }, (_, i) => ({
    parcela: i + 1,
    vencimento: somarMeses(primeiroVencimento, i),
    valor: (base + (i === 0 ? resto : 0)) / 100,
  }));
}

export type StatusTitulo = 'aberto' | 'parcial' | 'pago';

/** Aplica um pagamento a um título. Não aceita pagar além do saldo. */
export function aplicarBaixa(
  titulo: { valor: number; valorPago: number },
  pagamento: number
): { valorPago: number; status: StatusTitulo } {
  if (pagamento <= 0) throw new Error('Pagamento deve ser maior que zero');
  const saldo = Math.round((titulo.valor - titulo.valorPago) * 100) / 100;
  if (pagamento > saldo + 0.001) throw new Error('Pagamento maior que o saldo do título');
  const valorPago = Math.round((titulo.valorPago + pagamento) * 100) / 100;
  return { valorPago, status: valorPago >= titulo.valor - 0.001 ? 'pago' : 'parcial' };
}

/** Custo médio ponderado das entradas (mesma regra da view v_saldo_estoque). */
export function custoMedio(entradas: { quantidade: number; custoUnitario: number }[]): number {
  const qtd = entradas.reduce((s, e) => s + e.quantidade, 0);
  if (qtd === 0) return 0;
  const valor = entradas.reduce((s, e) => s + e.quantidade * e.custoUnitario, 0);
  return Math.round((valor / qtd) * 10000) / 10000;
}

/** Percentual do orçamento já realizado; null quando não há orçamento. */
export function percentualOrcamento(realizado: number, orcamento: number | null): number | null {
  if (!orcamento) return null;
  return Math.round((realizado / orcamento) * 1000) / 10;
}

/** Mascara CPF/CNPJ para exibição: mostra só os 2 últimos dígitos. */
export function mascararDocumento(doc: string | null): string {
  if (!doc) return '—';
  const d = doc.replace(/\D/g, '');
  if (d.length === 11) return `***.***.***-${d.slice(-2)}`;
  if (d.length === 14) return `**.***.***/****-${d.slice(-2)}`;
  return '***';
}
