import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatarDataBr, formatarMoeda, totalItem } from '../formato.ts';

test('formatarDataBr não desloca o dia', () => {
  assert.equal(formatarDataBr('2026-01-01'), '01/01/2026');
  assert.equal(formatarDataBr('2025-12-31T00:00:00Z'), '31/12/2025');
});

test('formatarMoeda em BRL', () => {
  assert.equal(formatarMoeda(1234.5), 'R$ 1.234,50');
  assert.equal(formatarMoeda(0), 'R$ 0,00');
});

test('totalItem = quantidade * preço - desconto + juros', () => {
  assert.equal(totalItem({ quantidade: 3, precoUnitario: 10 }), 30);
  assert.equal(totalItem({ quantidade: 2.5, precoUnitario: 4.1, desconto: 1, juros: 0.35 }), 9.6);
});
