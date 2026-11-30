'use client';

import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Dumbbell, LogIn, AlertCircle, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '@/lib/firebase';

export default function AuthScreen() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('O login foi cancelado antes da conclusão.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg(
          'O navegador bloqueou a janela de login. Permita pop-ups para este site e tente novamente.'
        );
      } else {
        setErrorMsg(
          'Não foi possível entrar com o Google. Tente novamente em instantes.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F4F4F6] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-[#13161C] border border-zinc-800/80 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="bg-white rounded-lg px-4 py-3.5 flex items-center justify-center">
          {!logoError ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/assets/aistudio/FIBER_SHOP_LOGOTIPO_PNG_04_3120d6c4.png"
              alt="Fiber Shop Suplementos"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="h-12 w-auto object-contain"
            />
          ) : (
            <div className="flex items-center gap-2 text-zinc-950 font-bold text-lg">
              <Dumbbell className="w-5 h-5 text-[#2E9E1B]" />
              <span>Fiber Shop Suplementos</span>
            </div>
          )}
        </div>

        <div className="space-y-1.5 text-center">
          <h1 className="text-xl font-bold tracking-tight text-zinc-100 text-balance">
            Fiber Shop Sistema
          </h1>
          <p className="text-sm text-zinc-400">
            Controle financeiro, fluxo de caixa e comissões (5%) sincronizados no Firebase.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-950/50 border border-red-800/70 text-xs text-red-200"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44D62C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#13161C]"
        >
          <LogIn className="w-4 h-4" />
          <span>{loading ? 'Conectando...' : 'Entrar com Google'}</span>
        </button>

        <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-center gap-2 text-xs text-zinc-500">
          <ShieldCheck className="w-3.5 h-3.5 text-[#44D62C] shrink-0" />
          <span>Dados salvos na nuvem com acesso protegido por conta</span>
        </div>
      </div>
    </div>
  );
}
