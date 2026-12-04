import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { verificarUsuario } from '@/lib/authUsuario';
import { fornecedorSchema, primeiroErro } from '@/lib/validacao';

export async function POST(req: Request) {
  if (!(await verificarUsuario())) return NextResponse.json({ erro: 'não autenticado' }, { status: 401 });
  const parse = fornecedorSchema.safeParse(await req.json().catch(() => null));
  if (!parse.success) return NextResponse.json({ erro: primeiroErro(parse.error) }, { status: 400 });
  const f = parse.data;
  if (f.documento && (f.tipo === 'PF') !== (f.documento.length === 11)) {
    return NextResponse.json({ erro: f.tipo === 'PF' ? 'PF precisa de CPF (11 dígitos)' : 'PJ precisa de CNPJ (14 dígitos)' }, { status: 400 });
  }
  try {
    const [novo] = await query<{ id: string }>(
      'insert into fornecedor (nome, tipo, documento) values ($1, $2, $3) returning id',
      [f.nome.replace(/\s+/g, ' ').toUpperCase(), f.tipo, f.documento]
    );
    return NextResponse.json(novo, { status: 201 });
  } catch (e) {
    if ((e as { code?: string }).code === '23505') {
      return NextResponse.json({ erro: 'já existe fornecedor com esse nome ou documento' }, { status: 409 });
    }
    console.error('erro ao cadastrar fornecedor', e);
    return NextResponse.json({ erro: 'não foi possível salvar' }, { status: 500 });
  }
}
