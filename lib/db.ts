import { Pool, types, type QueryResultRow } from 'pg';

// O pg converte alguns tipos do Postgres para formas que o resto do código não
// espera. Ajustamos os parsers uma vez aqui, e não em cada query:
//
// - DATE vira `Date` do JS. Todo o app trata data como string 'AAAA-MM-DD'
//   (renderiza direto no JSX, faz .split('-'), compara com <=). Renderizar um
//   Date estoura "Objects are not valid as a React child", e converter para
//   Date local ainda embaralharia o fuso: '2026-07-21' viraria 20/07 21:00 em
//   America/Sao_Paulo. Mantemos a string crua do banco.
// - NUMERIC vira string (o pg preserva precisão arbitrária). Aqui numeric é
//   valor em reais (2 casas) ou quantidade (até 4 casas): cabe com folga em
//   double. Somas de dinheiro devem ser feitas no SQL, não em JS.
types.setTypeParser(types.builtins.DATE, (valor) => valor);
types.setTypeParser(types.builtins.NUMERIC, (valor) => Number.parseFloat(valor));

/**
 * Pool único de conexões Postgres (Neon). Reaproveitado entre invocações
 * serverless via global — evita esgotar conexões do Neon a cada requisição.
 */
declare global {
  var _pgPool: Pool | undefined;
}

const pool =
  global._pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

if (process.env.NODE_ENV !== 'production') {
  global._pgPool = pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const resultado = await pool.query<T>(text, params);
  return resultado.rows;
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<T | null> {
  const linhas = await query<T>(text, params);
  return linhas[0] ?? null;
}

export { pool };
