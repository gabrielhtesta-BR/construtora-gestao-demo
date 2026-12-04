/** Formatação pt-BR usada nas telas e relatórios. */

const MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatarMoeda(valor: number): string {
  // Intl usa espaço não separável entre "R$" e o número; normaliza para espaço comum.
  return MOEDA.format(valor).replace(/ /g, ' ');
}

/** 'AAAA-MM-DD' -> 'DD/MM/AAAA', sem passar por Date (evita deslocar o dia pelo fuso). */
export function formatarDataBr(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

/** Total de uma linha-item: mesma regra da coluna gerada nota_item.total. */
export function totalItem(item: {
  quantidade: number;
  precoUnitario: number;
  desconto?: number;
  juros?: number;
}): number {
  const bruto = item.quantidade * item.precoUnitario - (item.desconto ?? 0) + (item.juros ?? 0);
  return Math.round(bruto * 100) / 100;
}
