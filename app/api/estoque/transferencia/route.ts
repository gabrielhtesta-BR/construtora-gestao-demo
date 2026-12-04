import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { verificarUsuario } from '@/lib/authUsuario';
import { primeiroErro, transferenciaSchema } from '@/lib/validacao';

/** Saída do estoque para uma obra, valorada pelo custo médio atual. */
export async function POST(req: Request) {
  if (!(await verificarUsuario())) return NextResponse.json({ erro: 'não autenticado' }, { status: 401 });
  const parse = transferenciaSchema.safeParse(await req.json().catch(() => null));
  if (!parse.success) return NextResponse.json({ erro: primeiroErro(parse.error) }, { status: 400 });
  const t = parse.data;

  const cliente = await pool.connect();
  try {
    await cliente.query('begin');
    // Trava o produto para duas transferências simultâneas não passarem do saldo.
    await cliente.query('select id from produto where id = $1 for update', [t.produtoId]);
    const { rows: [s] } = await cliente.query<{ saldo: string; custo_medio: string | null }>(
      'select saldo, custo_medio from v_saldo_estoque where produto_id = $1', [t.produtoId]
    );
    const saldo = Number(s?.saldo ?? 0);
    if (t.quantidade > saldo + 1e-9) {
      await cliente.query('rollback');
      return NextResponse.json({ erro: `saldo insuficiente (disponível: ${saldo})` }, { status: 400 });
    }
    await cliente.query(
      `insert into movimento_estoque (produto_id, data, tipo, quantidade, custo_unitario, obra_id)
       values ($1, $2, 'saida', $3, $4, $5)`,
      [t.produtoId, t.data, t.quantidade, Number(s?.custo_medio ?? 0), t.obraId]
    );
    await cliente.query('commit');
    return NextResponse.json({ ok: true, custoUnitario: Number(s?.custo_medio ?? 0) }, { status: 201 });
  } catch (e) {
    await cliente.query('rollback');
    console.error('erro na transferência', e);
    return NextResponse.json({ erro: 'não foi possível transferir' }, { status: 500 });
  } finally {
    cliente.release();
  }
}
