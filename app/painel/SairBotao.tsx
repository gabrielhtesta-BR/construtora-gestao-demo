'use client';

import { signOut } from 'next-auth/react';

/** Encerra a sessão de verdade (derruba o cookie), não só volta ao login. */
export function SairBotao() {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: '/login' })}
      className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
    >
      Sair
    </button>
  );
}
