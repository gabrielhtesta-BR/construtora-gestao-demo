import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { verificarUsuario } from '@/lib/authUsuario';
import { novaNotaSchema, primeiroErro } from '@/lib/validacao';
import { gerarParcelas } from '@/lib/calculos';
import { totalItem } from '@/lib/formato';

/** Lança uma nota completa: cabeçalho, itens, títulos (parcelas) e entrada em estoque. */
export async function POST(req: Request) {
  if (!(await verificarUsuario())) return NextResponse.json({ erro: 'não autenticado' }, { status: 401 });

  const parse = novaNotaSchema.safeParse(await req.json().catch(() => null));
  if (!parse.success) return NextResponse.json({ erro: primeiroErro(parse.error) }, { status: 400 });
  const n = parse.data;

  const total = Math.round(
    n.itens.reduce((s, i) => s + totalItem({ quantidade: i.quantidade, precoUnitario: i.precoUnitario, desconto: i.desconto }), 0) * 100
  ) / 100;
  if (total <= 0) return NextResponse.json({ erro: 'o total da nota precisa ser maior que zero' }, { status: 400 });

  const cliente = await pool.connect();
  try {
    await cliente.query('begin');
    const { rows: [nota] } = await cliente.query<{ id: string }>(
      `insert into nota (fornecedor_id, numero, data, tipo_mov, destino, obra_id, categoria_id, centro_pagador_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
      [n.fornecedorId, n.numero, n.data, n.tipoMov, n.destino, n.destino === 'obra' ? n.obraId : null, n.categoriaId, n.centroPagadorId]
    );

    for (const item of n.itens) {
      const descricao = item.produto.replace(/\s+/g, ' ').trim().toUpperCase();
      const { rows: [produto] } = await cliente.query<{ id: string }>(
        `insert into produto (descricao, unidade) values ($1, 'UN')
         on conflict (descricao) do update set descricao = excluded.descricao returning id`,
        [descricao]
      );
      const { rows: [ni] } = await cliente.query<{ id: string; total: number }>(
        `insert into nota_item (nota_id, produto_id, etapa_id, quantidade, preco_unitario, desconto)
         values ($1, $2, $3, $4, $5, $6) returning id, total`,
        [nota.id, produto.id, item.etapaId, item.quantidade, item.precoUnitario, item.desconto]
      );
      if (n.destino === 'estoque') {
        await cliente.query(
          `insert into movimento_estoque (produto_id, data, tipo, quantidade, custo_unitario, nota_item_id)
           values ($1, $2, 'entrada', $3, $4, $5)`,
          [produto.id, n.data, item.quantidade, Number(ni.total) / item.quantidade, ni.id]
        );
      }
    }

    const parcelas = gerarParcelas(total, n.parcelas, n.pagoAVista ? n.data : n.primeiroVencimento);
    for (const p of parcelas) {
      await cliente.query(
        `insert into titulo (nota_id, parcela, vencimento, valor, valor_pago, status, forma_pagamento, conta_bancaria_id, data_pagamento)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [nota.id, p.parcela, p.vencimento, p.valor, n.pagoAVista ? p.valor : 0, n.pagoAVista ? 'pago' : 'aberto',
          n.formaPagamento, n.contaBancariaId, n.pagoAVista ? n.data : null]
      );
    }
    await cliente.query('commit');
    return NextResponse.json({ id: nota.id, total, parcelas: parcelas.length }, { status: 201 });
  } catch (e) {
    await cliente.query('rollback');
    console.error('erro ao lançar nota', e);
    return NextResponse.json({ erro: 'não foi possível salvar a nota' }, { status: 500 });
  } finally {
    cliente.release();
  }
}
