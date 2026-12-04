import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { verificarUsuario } from '@/lib/authUsuario';
import { baixaSchema, primeiroErro } from '@/lib/validacao';
import { aplicarBaixa } from '@/lib/calculos';

/** Baixa total ou parcial de um título. Trava a linha para evitar baixa dupla. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await verificarUsuario())) return NextResponse.json({ erro: 'não autenticado' }, { status: 401 });
  const { id } = await params;
  const parse = baixaSchema.safeParse(await req.json().catch(() => null));
  if (!parse.success) return NextResponse.json({ erro: primeiroErro(parse.error) }, { status: 400 });
  const b = parse.data;

  const cliente = await pool.connect();
  try {
    await cliente.query('begin');
    const { rows: [t] } = await cliente.query<{ valor: string; valor_pago: string }>(
      'select valor, valor_pago from titulo where id = $1 for update', [id]
    );
    if (!t) {
      await cliente.query('rollback');
      return NextResponse.json({ erro: 'título não encontrado' }, { status: 404 });
    }
    let novo;
    try {
      novo = aplicarBaixa({ valor: Number(t.valor), valorPago: Number(t.valor_pago) }, b.valor);
    } catch (e) {
      await cliente.query('rollback');
      return NextResponse.json({ erro: (e as Error).message }, { status: 400 });
    }
    await cliente.query(
      `update titulo set valor_pago = $2, status = $3, data_pagamento = $4,
              conta_bancaria_id = coalesce($5, conta_bancaria_id)
       where id = $1`,
      [id, novo.valorPago, novo.status, b.data, b.contaBancariaId]
    );
    await cliente.query('commit');
    return NextResponse.json(novo);
  } catch (e) {
    await cliente.query('rollback');
    console.error('erro na baixa', e);
    return NextResponse.json({ erro: 'não foi possível registrar a baixa' }, { status: 500 });
  } finally {
    cliente.release();
  }
}
