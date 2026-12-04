import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baixaSchema, fornecedorSchema, novaNotaSchema, transferenciaSchema } from '../validacao.ts';

const base = {
  fornecedorId: '', numero: '123', data: '2022-03-10', tipoMov: 'saida', destino: 'estoque', obraId: '',
  categoriaId: '', centroPagadorId: '', parcelas: '2', primeiroVencimento: '2022-04-10', formaPagamento: 'BOLETO',
  contaBancariaId: '', pagoAVista: false,
  itens: [{ produto: 'cimento cp-ii 50kg', etapaId: '', quantidade: '10', precoUnitario: '32.5', desconto: '0' }],
};

test('nota válida: campos vazios viram null e números são convertidos', () => {
  const r = novaNotaSchema.parse(base);
  assert.equal(r.fornecedorId, null);
  assert.equal(r.parcelas, 2);
  assert.equal(r.itens[0].quantidade, 10);
});

test('nota para obra exige a obra', () => {
  const r = novaNotaSchema.safeParse({ ...base, destino: 'obra' });
  assert.equal(r.success, false);
});

test('pagamento à vista não aceita mais de uma parcela', () => {
  assert.equal(novaNotaSchema.safeParse({ ...base, pagoAVista: true }).success, false);
  assert.equal(novaNotaSchema.safeParse({ ...base, pagoAVista: true, parcelas: 1 }).success, true);
});

test('item com quantidade zero é recusado', () => {
  const r = novaNotaSchema.safeParse({ ...base, itens: [{ ...base.itens[0], quantidade: '0' }] });
  assert.equal(r.success, false);
});

test('baixa e transferência exigem valores positivos', () => {
  assert.equal(baixaSchema.safeParse({ valor: '0', data: '2022-01-01' }).success, false);
  assert.equal(baixaSchema.safeParse({ valor: '10.5', data: '2022-01-01', contaBancariaId: '' }).success, true);
  assert.equal(transferenciaSchema.safeParse({ produtoId: 'x', obraId: 'y', quantidade: 1, data: '2022-01-01' }).success, false);
});

test('documento do fornecedor: só dígitos, 11 ou 14', () => {
  assert.equal(fornecedorSchema.parse({ nome: 'Fulano', tipo: 'PF', documento: '123.456.789-09' }).documento, '12345678909');
  assert.equal(fornecedorSchema.safeParse({ nome: 'Fulano', tipo: 'PF', documento: '123' }).success, false);
  assert.equal(fornecedorSchema.parse({ nome: 'Empresa', tipo: 'PJ', documento: '' }).documento, null);
});

test('campo opcional ausente vira null', () => {
  const r = baixaSchema.parse({ valor: 10, data: '2022-01-01' });
  assert.equal(r.contaBancariaId, null);
});
