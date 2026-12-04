import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

/**
 * Confirma que a requisição vem de um usuário autenticado (NextAuth).
 * Sem RLS no Neon: toda página e rota protegida chama isto e redireciona/recusa
 * quando volta null.
 */
export async function verificarUsuario(): Promise<{
  userId: string;
  email: string | null;
  nome: string | null;
} | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;

  return {
    userId: session.user.id,
    email: session.user.email ?? null,
    nome: session.user.nome,
  };
}
