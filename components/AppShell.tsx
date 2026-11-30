'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { User, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  CheckCircle2,
  Dumbbell,
  X,
  HardDriveDownload,
  Download,
  Upload,
  AlertCircle,
  CloudUpload,
  LogOut,
  Sparkles,
} from 'lucide-react';
import {
  CommissionPayoutsMap,
  MonthlyGoalConfig,
  MonthlyGoalsMap,
  PeriodFilter,
  Sale,
  Seller,
  SellerCommissionSummary,
  SellerStatus,
  TabId,
} from '@/types/finance';
import {
  generateId,
  getCurrentYearMonth,
  getPeriodLabel,
  getTodayISO,
} from '@/lib/format';
import {
  InitialStoreData,
  buildBackupPayload,
  buildInitialSeedData,
  parseBackupJSON,
  readExistingLocalDataIfAny,
} from '@/lib/storage';
import {
  computePeriodKPIs,
  computeSellerCommissions,
  exportPeriodSalesCSV,
  filterSalesByPeriod,
  getPeriodKey,
  getPreviousPeriod,
  getProductSuggestions,
} from '@/lib/finance-utils';
import {
  generateMonthlyReportPDF,
  generateSellerStatementPDF,
} from '@/lib/pdf-export';
import { auth, testConnection } from '@/lib/firebase';
import {
  createSaleInFirestore,
  createSellerInFirestore,
  deleteSaleInFirestore,
  deleteSellerInFirestore,
  migrateDataToFirestore,
  saveMonthlyGoalsInFirestore,
  subscribeUserGoals,
  subscribeUserPayouts,
  subscribeUserSales,
  subscribeUserSellerGoals,
  subscribeUserSellers,
  togglePayoutInFirestore,
  updateSaleInFirestore,
  updateSellerInFirestore,
  upsertUserProfile,
} from '@/lib/firestore-service';
import AuthScreen from '@/components/AuthScreen';
import Sidebar from '@/components/Sidebar';
import PeriodSelector from '@/components/PeriodSelector';
import DashboardView from '@/components/DashboardView';
import SaleForm, { SaleSubmitPayload } from '@/components/SaleForm';
import SalesHistoryView from '@/components/SalesHistoryView';
import SellersView from '@/components/SellersView';

const TAB_TITLES: Record<TabId, string> = {
  dashboard: 'Dashboard',
  'nova-venda': 'Nova Venda',
  historico: 'Histórico de Vendas',
  vendedores: 'Vendedores',
};

export default function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [period, setPeriod] = useState<PeriodFilter>(getCurrentYearMonth);

  const [sellers, setSellers] = useState<Seller[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [storeGoalsByPeriod, setStoreGoalsByPeriod] = useState<
    Record<string, number>
  >({});
  const [sellerGoalsByPeriod, setSellerGoalsByPeriod] = useState<
    Record<string, Record<string, number>>
  >({});
  const [payouts, setPayouts] = useState<CommissionPayoutsMap>({});

  const [toast, setToast] = useState<string | null>(null);
  const [mobileLogoError, setMobileLogoError] = useState(false);

  // Migration / seed helpers when cloud workspace is empty
  const [localMigrationData, setLocalMigrationData] =
    useState<InitialStoreData | null>(null);
  const [migrationDismissed, setMigrationDismissed] = useState(false);
  const [migrating, setMigrating] = useState(false);

  // Backup modal state
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<InitialStoreData | null>(
    null
  );
  const [restoring, setRestoring] = useState(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // If a Firestore listener or write threw a structured error, surface to ErrorBoundary
  if (firestoreError) {
    throw firestoreError;
  }

  useEffect(() => {
    void testConnection();
    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudReady(false);
        setSellers([]);
        setSales([]);
        setStoreGoalsByPeriod({});
        setSellerGoalsByPeriod({});
        setPayouts({});
      } else {
        setLocalMigrationData(readExistingLocalDataIfAny());
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    const loadedFlags = {
      sellers: false,
      sales: false,
      goals: false,
      sellerGoals: false,
      payouts: false,
    };

    const markLoaded = (key: keyof typeof loadedFlags) => {
      loadedFlags[key] = true;
      if (
        !cancelled &&
        loadedFlags.sellers &&
        loadedFlags.sales &&
        loadedFlags.goals &&
        loadedFlags.sellerGoals &&
        loadedFlags.payouts
      ) {
        setCloudReady(true);
      }
    };

    const onListenerError = (err: unknown) => {
      if (cancelled) return;
      setFirestoreError(
        err instanceof Error ? err : new Error(String(err))
      );
    };

    upsertUserProfile(user).catch(onListenerError);

    const unsubSellers = subscribeUserSellers(
      user.uid,
      (list) => {
        if (cancelled) return;
        setSellers(list);
        markLoaded('sellers');
      },
      onListenerError
    );

    const unsubSales = subscribeUserSales(
      user.uid,
      (list) => {
        if (cancelled) return;
        setSales(list);
        markLoaded('sales');
      },
      onListenerError
    );

    const unsubGoals = subscribeUserGoals(
      user.uid,
      (map) => {
        if (cancelled) return;
        setStoreGoalsByPeriod(map);
        markLoaded('goals');
      },
      onListenerError
    );

    const unsubSellerGoals = subscribeUserSellerGoals(
      user.uid,
      (map) => {
        if (cancelled) return;
        setSellerGoalsByPeriod(map);
        markLoaded('sellerGoals');
      },
      onListenerError
    );

    const unsubPayouts = subscribeUserPayouts(
      user.uid,
      (map) => {
        if (cancelled) return;
        setPayouts(map);
        markLoaded('payouts');
      },
      onListenerError
    );

    return () => {
      cancelled = true;
      unsubSellers();
      unsubSales();
      unsubGoals();
      unsubSellerGoals();
      unsubPayouts();
    };
  }, [user]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  const goals: MonthlyGoalsMap = useMemo(() => {
    const combined: MonthlyGoalsMap = {};
    const keys = new Set([
      ...Object.keys(storeGoalsByPeriod),
      ...Object.keys(sellerGoalsByPeriod),
    ]);
    for (const k of keys) {
      combined[k] = {
        storeGoal: storeGoalsByPeriod[k] ?? 0,
        sellerGoals: sellerGoalsByPeriod[k] ?? {},
      };
    }
    return combined;
  }, [storeGoalsByPeriod, sellerGoalsByPeriod]);

  const periodKey = useMemo(() => getPeriodKey(period), [period]);

  const periodSales = useMemo(
    () => filterSalesByPeriod(sales, period),
    [sales, period]
  );

  const prevPeriodSales = useMemo(
    () => filterSalesByPeriod(sales, getPreviousPeriod(period)),
    [sales, period]
  );

  const kpis = useMemo(() => computePeriodKPIs(periodSales), [periodSales]);
  const prevKPIs = useMemo(
    () => computePeriodKPIs(prevPeriodSales),
    [prevPeriodSales]
  );

  const sellerSummaries = useMemo(
    () => computeSellerCommissions(periodSales, sellers),
    [periodSales, sellers]
  );

  const productSuggestions = useMemo(
    () => getProductSuggestions(sales),
    [sales]
  );

  const currentGoalConfig: MonthlyGoalConfig = useMemo(
    () => goals[periodKey] ?? { storeGoal: 0, sellerGoals: {} },
    [goals, periodKey]
  );

  const handleAddSale = async (payload: SaleSubmitPayload) => {
    if (!user) return;
    const saleId = generateId('sale');
    await createSaleInFirestore(user.uid, saleId, payload).catch((err) => {
      setFirestoreError(err instanceof Error ? err : new Error(String(err)));
    });

    const [yearStr, monthStr] = payload.date.split('-');
    const saleYear = Number.parseInt(yearStr, 10);
    const saleMonth = Number.parseInt(monthStr, 10);
    if (
      Number.isFinite(saleYear) &&
      Number.isFinite(saleMonth) &&
      (saleYear !== period.year || saleMonth !== period.month)
    ) {
      setPeriod({ month: saleMonth, year: saleYear });
    }

    showToast(`Venda de ${payload.productName} salva no Firebase.`);
  };

  const handleUpdateSale = async (saleId: string, payload: SaleSubmitPayload) => {
    if (!user) return;
    await updateSaleInFirestore(user.uid, saleId, payload).catch((err) => {
      setFirestoreError(err instanceof Error ? err : new Error(String(err)));
    });
    showToast('Venda atualizada no Firebase.');
  };

  const handleDeleteSale = async (saleId: string) => {
    await deleteSaleInFirestore(saleId).catch((err) => {
      setFirestoreError(err instanceof Error ? err : new Error(String(err)));
    });
    showToast('Venda removida do Firebase.');
  };

  const handleAddSeller = async (name: string, status: SellerStatus) => {
    if (!user) return;
    const sellerId = generateId('sel');
    await createSellerInFirestore(user.uid, sellerId, name, status).catch(
      (err) => {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      }
    );
    showToast(`Vendedor ${name} salvo no Firebase.`);
  };

  const handleUpdateSeller = async (
    id: string,
    name: string,
    status: SellerStatus
  ) => {
    const trimmed = name.trim();
    const saleIdsToRename = sales
      .filter((s) => s.sellerId === id && s.sellerName !== trimmed)
      .map((s) => s.id);

    await updateSellerInFirestore(id, trimmed, status, saleIdsToRename).catch(
      (err) => {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      }
    );
    showToast(`Cadastro de ${trimmed} atualizado.`);
  };

  const handleDeleteSeller = async (id: string) => {
    const target = sellers.find((s) => s.id === id);
    await deleteSellerInFirestore(id).catch((err) => {
      setFirestoreError(err instanceof Error ? err : new Error(String(err)));
    });
    if (target) {
      showToast(`Vendedor ${target.name} excluído.`);
    }
  };

  const handleUpdateGoal = async (nextGoal: MonthlyGoalConfig) => {
    if (!user) return;
    const prevSellerIds = Object.keys(currentGoalConfig.sellerGoals ?? {});
    await saveMonthlyGoalsInFirestore(
      user.uid,
      periodKey,
      nextGoal.storeGoal,
      nextGoal.sellerGoals ?? {},
      prevSellerIds
    ).catch((err) => {
      setFirestoreError(err instanceof Error ? err : new Error(String(err)));
    });
    showToast(`Metas de ${getPeriodLabel(period.month, period.year)} salvas.`);
  };

  const handleTogglePayout = async (sellerId: string) => {
    if (!user) return;
    const payoutKey = `${periodKey}::${sellerId}`;
    const current = payouts[payoutKey];
    const nextPaid = !current?.paid;
    const paidAt = nextPaid ? getTodayISO() : null;

    await togglePayoutInFirestore(
      user.uid,
      periodKey,
      sellerId,
      nextPaid,
      paidAt
    ).catch((err) => {
      setFirestoreError(err instanceof Error ? err : new Error(String(err)));
    });

    showToast(
      nextPaid
        ? 'Comissão marcada como paga.'
        : 'Comissão reaberta como pendente.'
    );
  };

  const handleExportPDF = async () => {
    await generateMonthlyReportPDF({
      period,
      kpis,
      sellerSummaries,
      sales: periodSales,
      payouts,
      storeGoal: currentGoalConfig.storeGoal,
    });
    showToast(
      `Relatório de ${getPeriodLabel(period.month, period.year)} baixado em PDF.`
    );
  };

  const handleExportSellerPDF = async (summary: SellerCommissionSummary) => {
    const sellerSales = periodSales.filter((s) => s.sellerId === summary.sellerId);
    const payout = payouts[`${periodKey}::${summary.sellerId}`];
    await generateSellerStatementPDF({
      period,
      sellerSummary: summary,
      sellerSales,
      payout,
    });
    showToast(`Extrato de ${summary.sellerName} baixado em PDF.`);
  };

  const handleExportCSV = () => {
    exportPeriodSalesCSV(period, periodSales);
    showToast(
      `Planilha CSV de ${getPeriodLabel(period.month, period.year)} baixada.`
    );
  };

  const handleDownloadBackup = () => {
    const payload = buildBackupPayload({ sellers, sales, goals, payouts });
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FiberShop_Backup_${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Arquivo de backup exportado com sucesso.');
  };

  const handleBackupFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupError(null);
    try {
      const text = await file.text();
      const parsed = parseBackupJSON(text);
      if (!parsed) {
        setBackupError(
          'Arquivo inválido. Selecione um backup JSON gerado pela Fiber Shop Suplementos.'
        );
        setPendingRestore(null);
      } else {
        setPendingRestore(parsed);
      }
    } catch {
      setBackupError('Não foi possível ler o arquivo selecionado.');
      setPendingRestore(null);
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore || !user) return;
    setRestoring(true);
    try {
      await migrateDataToFirestore(user.uid, pendingRestore);
      setPendingRestore(null);
      setBackupModalOpen(false);
      showToast('Backup importado para o Firebase com sucesso.');
    } catch (err) {
      setFirestoreError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setRestoring(false);
    }
  };

  const handleMigrateLocalData = async (sourceData: InitialStoreData) => {
    if (!user) return;
    setMigrating(true);
    try {
      await migrateDataToFirestore(user.uid, sourceData);
      setMigrationDismissed(true);
      showToast('Dados sincronizados com o Firebase.');
    } catch (err) {
      setFirestoreError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setMigrating(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0D10] flex items-center justify-center p-6">
        <div className="space-y-3 w-64 animate-pulse">
          <div className="h-10 bg-zinc-800/70 rounded-lg" />
          <div className="h-4 bg-zinc-800/50 rounded w-3/4 mx-auto" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const showEmptyWorkspacePrompt =
    cloudReady &&
    !migrationDismissed &&
    sellers.length === 0 &&
    sales.length === 0;

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F4F4F6] flex flex-col lg:flex-row">
      <Sidebar
        activeTab={activeTab}
        userEmail={user.email}
        userName={user.displayName}
        onSelectTab={setActiveTab}
        onOpenBackupModal={() => {
          setPendingRestore(null);
          setBackupError(null);
          setBackupModalOpen(true);
        }}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-[#0B0D10]/90 backdrop-blur-md border-b border-zinc-800/80 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="lg:hidden bg-white rounded-md px-2 py-1 flex items-center justify-center shrink-0">
                  {!mobileLogoError ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src="/assets/aistudio/FIBER_SHOP_LOGOTIPO_PNG_04_3120d6c4.png"
                      alt="Fiber Shop Suplementos"
                      referrerPolicy="no-referrer"
                      onError={() => setMobileLogoError(true)}
                      className="h-6 w-auto object-contain"
                    />
                  ) : (
                    <Dumbbell className="w-4 h-4 text-[#2E9E1B]" />
                  )}
                </div>

                <div className="flex items-center gap-2 text-sm whitespace-nowrap">
                  <span className="font-semibold text-zinc-100">
                    Fiber Shop Suplementos
                  </span>
                  <span className="text-zinc-600" aria-hidden="true">
                    /
                  </span>
                  <span className="text-zinc-400">{TAB_TITLES[activeTab]}</span>
                </div>
              </div>

              <div className="lg:hidden flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingRestore(null);
                    setBackupError(null);
                    setBackupModalOpen(true);
                  }}
                  aria-label="Backup e Dados"
                  title="Backup e Dados"
                  className="h-9 w-9 flex items-center justify-center rounded-lg bg-[#191D25] border border-zinc-800 text-zinc-300"
                >
                  <HardDriveDownload className="w-4 h-4 text-[#44D62C]" />
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sair da conta"
                  title="Sair da conta"
                  className="h-9 w-9 flex items-center justify-center rounded-lg bg-[#191D25] border border-zinc-800 text-zinc-300"
                >
                  <LogOut className="w-4 h-4 text-zinc-400" />
                </button>
              </div>
            </div>

            <PeriodSelector period={period} onChange={setPeriod} />
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <div className="max-w-7xl mx-auto space-y-6">
            {showEmptyWorkspacePrompt && (
              <div className="bg-[#13161C] border border-[#44D62C]/40 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  {localMigrationData ? (
                    <CloudUpload className="w-5 h-5 text-[#44D62C] shrink-0 mt-0.5" />
                  ) : (
                    <Sparkles className="w-5 h-5 text-[#44D62C] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-zinc-100">
                      {localMigrationData
                        ? 'Dados locais encontrados neste navegador'
                        : 'Sua conta Firebase está pronta'}
                    </p>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {localMigrationData
                        ? `Deseja enviar as ${localMigrationData.sales.length} vendas e ${localMigrationData.sellers.length} vendedores salvos localmente para o Firebase?`
                        : 'Cadastre seus vendedores na aba Vendedores ou carregue dados de exemplo para testar o fluxo.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                  {localMigrationData ? (
                    <button
                      type="button"
                      disabled={migrating}
                      onClick={() => handleMigrateLocalData(localMigrationData)}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      {migrating ? 'Enviando...' : 'Importar para o Firebase'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={migrating}
                      onClick={() => handleMigrateLocalData(buildInitialSeedData())}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      {migrating ? 'Carregando...' : 'Carregar Dados de Exemplo'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMigrationDismissed(true)}
                    className="px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200"
                  >
                    Dispensar
                  </button>
                </div>
              </div>
            )}

            {!cloudReady ? (
              <div className="space-y-6 animate-pulse">
                <div className="h-9 w-64 bg-zinc-800/70 rounded-lg" />
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-28 bg-[#13161C] border border-zinc-800/80 rounded-xl"
                    />
                  ))}
                </div>
                <div className="h-72 bg-[#13161C] border border-zinc-800/80 rounded-xl" />
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                >
                  {activeTab === 'dashboard' && (
                    <DashboardView
                      period={period}
                      kpis={kpis}
                      prevKPIs={prevKPIs}
                      sellerSummaries={sellerSummaries}
                      periodSales={periodSales}
                      sellers={sellers}
                      goalConfig={currentGoalConfig}
                      payouts={payouts}
                      onUpdateGoal={handleUpdateGoal}
                      onTogglePayout={handleTogglePayout}
                      onExportPDF={handleExportPDF}
                      onExportSellerPDF={handleExportSellerPDF}
                      onNavigate={setActiveTab}
                    />
                  )}

                  {activeTab === 'nova-venda' && (
                    <div className="space-y-6">
                      <div>
                        <h1 className="text-2xl font-bold tracking-tight text-zinc-100 text-balance">
                          Registro de Venda
                        </h1>
                        <p className="text-sm text-zinc-400 mt-0.5">
                          Frente de caixa rápida com cálculo automático de valor líquido e comissão de 5%
                        </p>
                      </div>
                      <SaleForm
                        sellers={sellers}
                        productSuggestions={productSuggestions}
                        onSubmit={handleAddSale}
                        onGoToSellers={() => setActiveTab('vendedores')}
                      />
                    </div>
                  )}

                  {activeTab === 'historico' && (
                    <SalesHistoryView
                      period={period}
                      periodSales={periodSales}
                      sellers={sellers}
                      productSuggestions={productSuggestions}
                      onUpdateSale={handleUpdateSale}
                      onDeleteSale={handleDeleteSale}
                      onExportPDF={handleExportPDF}
                      onExportCSV={handleExportCSV}
                      onNavigate={setActiveTab}
                    />
                  )}

                  {activeTab === 'vendedores' && (
                    <SellersView
                      sellers={sellers}
                      periodSales={periodSales}
                      period={period}
                      onAddSeller={handleAddSeller}
                      onUpdateSeller={handleUpdateSeller}
                      onDeleteSeller={handleDeleteSeller}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </main>
      </div>

      {/* Backup & Restore Modal */}
      {backupModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="backup-modal-title"
        >
          <div className="w-full max-w-lg bg-[#13161C] border border-zinc-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2
                  id="backup-modal-title"
                  className="text-lg font-semibold text-zinc-100"
                >
                  Backup e Restauração (Firebase)
                </h2>
                <p className="text-xs text-zinc-400">
                  Exporte uma cópia em JSON ou importe dados diretamente para o Firebase
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBackupModalOpen(false)}
                aria-label="Fechar"
                className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex items-center justify-between text-xs text-zinc-400 border-b border-zinc-800/80 pb-4">
                <span>Registros sincronizados na conta</span>
                <span className="font-mono tabular-nums text-zinc-200">
                  {sales.length} vendas · {sellers.length} vendedores
                </span>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar Backup Completo (JSON)</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleBackupFileSelected}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-[#191D25] border border-zinc-800 text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800 transition-colors"
                >
                  <Upload className="w-4 h-4 text-[#44D62C]" />
                  <span>Importar Arquivo de Backup (JSON)</span>
                </button>
              </div>

              {backupError && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-red-950/50 border border-red-800/70 text-xs text-red-200">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{backupError}</span>
                </div>
              )}

              {pendingRestore && (
                <div className="p-4 rounded-lg bg-[#191D25] border border-[#44D62C]/50 space-y-3">
                  <p className="text-sm font-medium text-zinc-100">
                    Backup pronto para envio ao Firebase
                  </p>
                  <p className="text-xs text-zinc-400 font-mono tabular-nums">
                    Contém {pendingRestore.sales.length} vendas e{' '}
                    {pendingRestore.sellers.length} vendedores. Os registros serão
                    gravados no Firestore da sua conta.
                  </p>
                  <div className="flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPendingRestore(null)}
                      disabled={restoring}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={handleConfirmRestore}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors disabled:opacity-50"
                    >
                      {restoring ? 'Importando...' : 'Confirmar Importação'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 flex items-center gap-2.5 bg-[#191D25] border border-[#44D62C]/50 text-zinc-100 px-4 py-3 rounded-lg shadow-xl text-sm max-w-sm"
          >
            <CheckCircle2 className="w-4 h-4 text-[#44D62C] shrink-0" />
            <span className="flex-1">{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Fechar aviso"
              className="text-zinc-400 hover:text-zinc-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
