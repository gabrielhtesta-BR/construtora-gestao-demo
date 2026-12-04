/**
 * Exportação genérica para .xlsx (ExcelJS): uma aba por tabela, cabeçalho em
 * negrito congelado, colunas tipadas (texto, número, moeda BRL, data).
 * Sem células mescladas, para o Excel aceitar tabela dinâmica direto.
 */
import ExcelJS from 'exceljs';

export type TipoColuna = 'texto' | 'numero' | 'moeda' | 'data';

export interface ColunaExport<T> {
  titulo: string;
  campo: keyof T & string;
  tipo?: TipoColuna;
  largura?: number;
}

export interface AbaExport<T = Record<string, unknown>> {
  nome: string;
  colunas: ColunaExport<T>[];
  linhas: T[];
}

const FORMATO: Record<TipoColuna, string | undefined> = {
  texto: undefined,
  numero: '#,##0.00',
  moeda: '"R$" #,##0.00',
  data: 'dd/mm/yyyy',
};

/** 'AAAA-MM-DD' (como o lib/db.ts devolve DATE) -> Date em UTC, sem deslocar o dia. */
export function dataIsoParaExcel(iso: string): Date {
  const [ano, mes, dia] = iso.split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

function valorCelula(valor: unknown, tipo: TipoColuna): ExcelJS.CellValue {
  if (valor === null || valor === undefined || valor === '') return null;
  if (tipo === 'data' && typeof valor === 'string') return dataIsoParaExcel(valor);
  if ((tipo === 'numero' || tipo === 'moeda') && typeof valor === 'string') return Number(valor);
  return valor as ExcelJS.CellValue;
}

export function montarPlanilha(abas: AbaExport<any>[]): ExcelJS.Workbook {
  const planilha = new ExcelJS.Workbook();
  for (const aba of abas) {
    // Excel limita o nome da aba a 31 caracteres.
    const folha = planilha.addWorksheet(aba.nome.slice(0, 31), {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    folha.columns = aba.colunas.map((c) => ({
      header: c.titulo,
      key: c.campo,
      width: c.largura ?? Math.max(12, c.titulo.length + 2),
      style: { numFmt: FORMATO[c.tipo ?? 'texto'] },
    }));
    folha.getRow(1).font = { bold: true };
    for (const linha of aba.linhas) {
      const valores: Record<string, ExcelJS.CellValue> = {};
      for (const c of aba.colunas) valores[c.campo] = valorCelula(linha[c.campo], c.tipo ?? 'texto');
      folha.addRow(valores);
    }
  }
  return planilha;
}

export async function gerarExcel(abas: AbaExport<any>[]): Promise<ExcelJS.Buffer> {
  return montarPlanilha(abas).xlsx.writeBuffer();
}
