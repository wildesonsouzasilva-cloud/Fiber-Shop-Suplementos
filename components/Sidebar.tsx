'use client';

import React, { useState } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  History,
  Users,
  Dumbbell,
  HardDriveDownload,
  LogOut,
  Cloud,
} from 'lucide-react';
import { TabId } from '@/types/finance';

interface SidebarProps {
  activeTab: TabId;
  userEmail: string | null;
  userName: string | null;
  onSelectTab: (tab: TabId) => void;
  onOpenBackupModal: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: {
  id: TabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Painel', icon: LayoutDashboard },
  { id: 'nova-venda', label: 'Nova Venda', shortLabel: 'Vender', icon: PlusCircle },
  { id: 'historico', label: 'Histórico de Vendas', shortLabel: 'Histórico', icon: History },
  { id: 'vendedores', label: 'Vendedores', shortLabel: 'Equipe', icon: Users },
];

export default function Sidebar({
  activeTab,
  userEmail,
  userName,
  onSelectTab,
  onOpenBackupModal,
  onSignOut,
}: SidebarProps) {
  const [logoError, setLogoError] = useState(false);

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#13161C] border-r border-zinc-800/80 min-h-screen sticky top-0 h-screen">
        <div className="p-5 border-b border-zinc-800/80">
          <div className="bg-white rounded-lg px-3 py-2.5 flex items-center justify-center">
            {!logoError ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src="/assets/aistudio/FIBER_SHOP_LOGOTIPO_PNG_04_3120d6c4.png"
                alt="Fiber Shop Suplementos"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-10 w-auto object-contain"
              />
            ) : (
              <div className="flex items-center gap-2 text-zinc-950 font-bold tracking-tight">
                <Dumbbell className="w-5 h-5 text-[#2E9E1B]" />
                <span>Fiber Shop Suplementos</span>
              </div>
            )}
          </div>
          <p className="mt-3 text-xs text-zinc-400 font-medium tracking-wide">
            Fiber Shop Suplementos
          </p>
          <p className="text-[11px] text-zinc-500">
            Controle Financeiro &amp; Comissões
          </p>
        </div>

        <nav aria-label="Navegação principal" className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44D62C] ${
                  isActive
                    ? 'bg-[#44D62C]/12 text-[#44D62C]'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/50'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#44D62C]' : 'text-zinc-500'}`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-800/80 space-y-3">
          <div className="px-1 space-y-1">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-[#44D62C]" />
                <span>Firebase</span>
              </span>
              <span className="font-mono tabular-nums text-zinc-300 font-medium">
                5,0%
              </span>
            </div>
            {(userName || userEmail) && (
              <p
                className="text-[11px] text-zinc-500 truncate"
                title={userEmail ?? undefined}
              >
                {userName || userEmail}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenBackupModal}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-[#191D25] border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors"
            >
              <HardDriveDownload className="w-3.5 h-3.5 text-[#44D62C]" />
              <span>Backup</span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-[#191D25] border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 text-zinc-400" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação móvel"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#13161C]/95 backdrop-blur-md border-t border-zinc-800/90 px-2 py-1.5"
      >
        <div className="grid grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] py-1.5 px-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-[#44D62C] bg-[#44D62C]/10'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5 shrink-0" />
                <span className="truncate max-w-full">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
