'use client';

import React, { useState, useSyncExternalStore } from 'react';
import {
  browserPopupRedirectResolver,
  signInWithPopup,
} from 'firebase/auth';
import {
  Dumbbell,
  LogIn,
  AlertCircle,
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react';
import { auth, googleProvider } from '@/lib/firebase';
import firebaseConfig from '@/firebase-applet-config.json';

const emptySubscribe = () => () => {};

interface AuthErrorDetail {
  code: string;
  message: string;
  actionType?: 'authorize-domain' | 'enable-provider' | 'open-new-tab';
}

function mapFirebaseAuthError(err: unknown): AuthErrorDetail {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code: string }).code)
      : 'unknown';

  const rawMessage =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message: string }).message)
      : String(err);

  switch (code) {
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'A janela de login do Google foi fechada antes da conclusão.',
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'Uma nova solicitação de login cancelou a janela anterior. Tente novamente.',
      };
    case 'auth/popup-blocked':
      return {
        code,
        message:
          'O navegador bloqueou o pop-up de login. Permita pop-ups para este site ou abra o sistema em uma nova aba.',
        actionType: 'open-new-tab',
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message:
          'Este domínio ainda não está autorizado no Firebase Authentication. Adicione o domínio abaixo em Domínios Autorizados no console do Firebase.',
        actionType: 'authorize-domain',
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'O provedor de login com Google ainda não está ativado no Firebase Authentication deste projeto.',
        actionType: 'enable-provider',
      };
    case 'auth/web-storage-unsupported':
    case 'auth/internal-error':
      return {
        code,
        message:
          'O navegador restringiu o armazenamento ou a comunicação do pop-up dentro do painel. Abra o sistema em uma nova aba para entrar com o Google.',
        actionType: 'open-new-tab',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message:
          'Falha de conexão ao comunicar com o Google/Firebase. Verifique sua internet e tente novamente.',
      };
    default:
      return {
        code,
        message: rawMessage
          ? `Não foi possível entrar com o Google (${code}).`
          : 'Não foi possível entrar com o Google. Tente novamente em instantes.',
        actionType: 'open-new-tab',
      };
  }
}

export default function AuthScreen() {
  const [loading, setLoading] = useState(false);
  const [errorDetail, setErrorDetail] = useState<AuthErrorDetail | null>(null);
  const [logoError, setLogoError] = useState(false);
  const [copiedHost, setCopiedHost] = useState(false);

  const clientInfo = useSyncExternalStore(
    emptySubscribe,
    () => `${window.location.hostname}::${window.location.href}::${window.self !== window.top}`,
    () => ''
  );

  const [hostname, currentHref, inIframeFlag] = clientInfo
    ? clientInfo.split('::')
    : ['', '', 'false'];
  const isInIframe = inIframeFlag === 'true';

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorDetail(null);
    try {
      await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    } catch (err) {
      console.error('Firebase Google Auth error:', err);
      setErrorDetail(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCopyHostname = async () => {
    if (!hostname) return;
    try {
      await navigator.clipboard.writeText(hostname);
      setCopiedHost(true);
      window.setTimeout(() => setCopiedHost(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const authSettingsUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;
  const authProvidersUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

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

        {errorDetail && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-950/50 border border-red-800/70 text-xs text-red-200 space-y-2.5"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <p>{errorDetail.message}</p>
                <p className="font-mono text-[11px] text-red-300/80 break-all">
                  Código: {errorDetail.code}
                </p>
              </div>
            </div>

            {errorDetail.actionType === 'authorize-domain' && hostname && (
              <div className="pt-2 border-t border-red-800/50 space-y-2">
                <div className="flex items-center justify-between gap-2 bg-black/30 rounded px-2.5 py-1.5">
                  <span className="font-mono text-[11px] text-zinc-200 truncate">
                    {hostname}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyHostname}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#44D62C] hover:underline shrink-0"
                  >
                    {copiedHost ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
                <a
                  href={authSettingsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#44D62C] hover:underline"
                >
                  <span>Abrir Domínios Autorizados no Firebase</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            {errorDetail.actionType === 'enable-provider' && (
              <div className="pt-2 border-t border-red-800/50">
                <a
                  href={authProvidersUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#44D62C] hover:underline"
                >
                  <span>Ativar login Google no Firebase Console</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            {errorDetail.actionType === 'open-new-tab' && currentHref && (
              <div className="pt-2 border-t border-red-800/50">
                <a
                  href={currentHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#44D62C] hover:underline"
                >
                  <span>Abrir sistema em uma nova aba</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44D62C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#13161C]"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? 'Conectando...' : 'Entrar com Google'}</span>
          </button>

          {isInIframe && currentHref && (
            <a
              href={currentHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium bg-[#191D25] border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#44D62C]" />
              <span>Abrir em nova aba (recomendado para login Google)</span>
            </a>
          )}
        </div>

        <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-center gap-2 text-xs text-zinc-500">
          <ShieldCheck className="w-3.5 h-3.5 text-[#44D62C] shrink-0" />
          <span>Dados salvos na nuvem com acesso protegido por conta</span>
        </div>
      </div>
    </div>
  );
}
