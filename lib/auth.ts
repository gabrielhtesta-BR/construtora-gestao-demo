import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { queryOne } from '@/lib/db';

interface UsuarioRow {
  id: string;
  email: string;
  senha_hash: string;
  nome: string | null;
}

export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt' },
  pages: { signIn: '/login' },
  providers: [
    CredentialsProvider({
      name: 'Credenciais',
      credentials: {
        email: { label: 'E-mail', type: 'email' },
        senha: { label: 'Senha', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.senha) return null;

        const usuario = await queryOne<UsuarioRow>(
          'select id, email, senha_hash, nome from usuario where email = $1',
          [credentials.email.toLowerCase().trim()]
        );
        if (!usuario) return null;

        // O seed gera o hash com pgcrypto (crypt + gen_salt('bf')), prefixo $2a$,
        // que o bcryptjs aceita.
        const senhaValida = await bcrypt.compare(credentials.senha, usuario.senha_hash);
        if (!senhaValida) return null;

        return { id: usuario.id, email: usuario.email, nome: usuario.nome };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.nome = user.nome;
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.sub!;
      session.user.nome = token.nome;
      return session;
    },
  },
};
