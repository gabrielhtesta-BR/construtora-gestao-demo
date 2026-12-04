import { z } from 'zod';

// Mensagens padrão do Zod em português.
z.config(z.locales.pt());

const uuid = z.string().regex(/^[0-9a-f-]{36}$/i, 'id inválido');
const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida');
const opcional = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === '' || v === undefined ? null : v), s.nullable());

export const itemNotaSchema = z.object({
  produto: z.string().trim().min(1, 'informe o produto').max(200),
  etapaId: opcional(uuid),
  quantidade: z.coerce.number().positive('quantidade deve ser maior que zero'),
  precoUnitario: z.coerce.number().min(0),
  desconto: z.coerce.number().min(0).default(0),
});

export const novaNotaSchema = z
  .object({
    fornecedorId: opcional(uuid),
    numero: opcional(z.string().trim().max(40)),
    data: dataIso,
    tipoMov: z.enum(['saida', 'entrada', 'retirada']),
    destino: z.enum(['obra', 'estoque', 'despesa']),
    obraId: opcional(uuid),
    categoriaId: opcional(uuid),
    centroPagadorId: opcional(uuid),
    itens: z.array(itemNotaSchema).min(1, 'inclua ao menos um item').max(100),
    parcelas: z.coerce.number().int().min(1).max(60),
    primeiroVencimento: dataIso,
    formaPagamento: opcional(z.string().trim().max(40)),
    contaBancariaId: opcional(uuid),
    pagoAVista: z.boolean().default(false),
  })
  .refine((n) => n.destino !== 'obra' || n.obraId, { message: 'escolha a obra', path: ['obraId'] })
  .refine((n) => !(n.pagoAVista && n.parcelas > 1), { message: 'pagamento à vista tem uma parcela', path: ['parcelas'] });

export type NovaNota = z.infer<typeof novaNotaSchema>;

export const baixaSchema = z.object({
  valor: z.coerce.number().positive('valor deve ser maior que zero'),
  data: dataIso,
  contaBancariaId: opcional(uuid),
});

export const transferenciaSchema = z.object({
  produtoId: uuid,
  obraId: uuid,
  quantidade: z.coerce.number().positive('quantidade deve ser maior que zero'),
  data: dataIso,
});

export const fornecedorSchema = z.object({
  nome: z.string().trim().min(2).max(120),
  tipo: z.enum(['PF', 'PJ']),
  documento: opcional(z.string().transform((d) => d.replace(/\D/g, '')).refine((d) => d.length === 11 || d.length === 14, 'CPF ou CNPJ inválido')),
});

/** Primeira mensagem de erro do Zod, para devolver ao formulário. */
export function primeiroErro(erro: z.ZodError): string {
  const e = erro.issues[0];
  return e ? `${e.path.join('.') || 'dados'}: ${e.message}` : 'dados inválidos';
}
