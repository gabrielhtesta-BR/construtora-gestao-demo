import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aplicarBaixa,
  custoMedio,
  gerarParcelas,
  mascararDocumento,
  percentualOrcamento,
  somarMeses,
} from '../calculos.ts';

test('gerarParcelas fecha o total em centavos', () => {
  const p = gerarParcelas(100, 3, '2026-01-10');
  assert.deepEqual(p.map((x) => x.valor), [33.34, 33.33, 33.33]);
  assert.equal(Math.round(p.reduce((s, x) => s + x.valor, 0) * 100), 10000);
  assert.deepEqual(p.map((x) => x.vencimento), ['2026-01-10', '2026-02-10', '2026-03-10']);
});

test('gerarParcelas à vista é uma parcela só', () => {
  assert.deepEqual(gerarParcelas(1450, 1, '2026-05-02'), [{ parcela: 1, vencimento: '2026-05-02', valor: 1450 }]);
});

test('gerarParcelas recusa quantidade inválida', () => {
  assert.throws(() => gerarParcelas(10, 0, '2026-01-01'));
  assert.throws(() => gerarParcelas(10, 1.5, '2026-01-01'));
});

test('somarMeses usa o último dia quando o mês é mais curto', () => {
  assert.equal(somarMeses('2026-01-31', 1), '2026-02-28');
  assert.equal(somarMeses('2024-01-31', 1), '2024-02-29');
  assert.equal(somarMeses('2026-11-15', 2), '2027-01-15');
});

test('aplicarBaixa parcial e depois total', () => {
  const primeira = aplicarBaixa({ valor: 1000, valorPago: 0 }, 400);
  assert.deepEqual(primeira, { valorPago: 400, status: 'parcial' });
  const segunda = aplicarBaixa({ valor: 1000, valorPago: primeira.valorPago }, 600);
  assert.deepEqual(segunda, { valorPago: 1000, status: 'pago' });
});

test('aplicarBaixa recusa pagar além do saldo ou valor zero', () => {
  assert.throws(() => aplicarBaixa({ valor: 100, valorPago: 50 }, 50.01));
  assert.throws(() => aplicarBaixa({ valor: 100, valorPago: 0 }, 0));
});

test('custoMedio ponderado pelas quantidades', () => {
  assert.equal(custoMedio([{ quantidade: 100, custoUnitario: 30 }, { quantidade: 50, custoUnitario: 36 }]), 32);
  assert.equal(custoMedio([]), 0);
});

test('percentualOrcamento', () => {
  assert.equal(percentualOrcamento(75000, 100000), 75);
  assert.equal(percentualOrcamento(1000, null), null);
});

test('mascararDocumento mostra só o final', () => {
  assert.equal(mascararDocumento('12345678901'), '***.***.***-01');
  assert.equal(mascararDocumento('12.345.678/0001-95'), '**.***.***/****-95');
  assert.equal(mascararDocumento(null), '—');
});
