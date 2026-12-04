import type { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      nome: string | null;
    } & DefaultSession['user'];
  }

  interface User {
    id: string;
    nome: string | null;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    nome: string | null;
  }
}
