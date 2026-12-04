import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataIsoParaExcel, montarPlanilha } from '../excel.ts';

test('dataIsoParaExcel mantém o dia em UTC', () => {
  assert.equal(dataIsoParaExcel('2026-03-01').toISOString(), '2026-03-01T00:00:00.000Z');
});

test('montarPlanilha cria aba com cabeçalho e valores tipados', () => {
  const wb = montarPlanilha([
    {
      nome: 'Contas a pagar',
      colunas: [
        { titulo: 'Fornecedor', campo: 'fornecedor' },
        { titulo: 'Vencimento', campo: 'vencimento', tipo: 'data' },
        { titulo: 'Valor', campo: 'valor', tipo: 'moeda' },
      ],
      linhas: [{ fornecedor: 'Fornecedor 001', vencimento: '2026-02-10', valor: '150.25' }],
    },
  ]);
  const folha = wb.getWorksheet('Contas a pagar');
  assert.ok(folha);
  assert.equal(folha.getRow(1).getCell(1).value, 'Fornecedor');
  assert.equal(folha.getRow(2).getCell(3).value, 150.25);
  assert.ok(folha.getRow(2).getCell(2).value instanceof Date);
});
