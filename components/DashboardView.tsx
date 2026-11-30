'use client';

import React, { useState } from 'react';
import {
  FileDown,
  Plus,
  ArrowRight,
  Users,
  ReceiptText,
  Target,
  CheckCircle2,
  Clock,
  FileText,
  TrendingUp,
  TrendingDown,
  X,
} from 'lucide-react';
import {
  CommissionPayoutsMap,
  MonthlyGoalConfig,
  PAYMENT_METHODS,
  PeriodFilter,
  Sale,
  Seller,
  SellerCommissionSummary,
  TabId,
} from '@/types/finance';
import {
  PeriodKPIs,
  computeDeltaPercent,
  getPeriodKey,
} from '@/lib/finance-utils';
import {
  formatBRL,
  formatCurrencyInputFromDigits,
  formatDateBR,
  getPeriodLabel,
  numberToInputBR,
  parseDecimalBR,
} from '@/lib/format';

interface DashboardViewProps {
  period: PeriodFilter;
  kpis: PeriodKPIs;
  prevKPIs: PeriodKPIs;
  sellerSummaries: SellerCommissionSummary[];
  periodSales: Sale[];
  sellers: Seller[];
  goalConfig: MonthlyGoalConfig;
  payouts: CommissionPayoutsMap;
  onUpdateGoal: (nextGoal: MonthlyGoalConfig) => void;
  onTogglePayout: (sellerId: string) => void;
  onExportPDF: () => Promise<void>;
  onExportSellerPDF: (summary: SellerCommissionSummary) => Promise<void>;
  onNavigate: (tab: TabId) => void;
}

function DeltaLabel({ delta }: { delta: number | null }) {
  if (delta === null) {
    return (
      <span className="text-zinc-500">Sem base no mês anterior</span>
    );
  }
  const positive = delta >= 0;
  const formatted = `${positive ? '+' : ''}${delta.toFixed(1).replace('.', ',')}%`;
  return (
    <span
      className={`inline-flex items-center gap-1 font-mono tabular-nums ${
        positive ? 'text-[#44D62C]' : 'text-amber-400'
      }`}
    >
      {positive ? (
        <TrendingUp className="w-3 h-3 shrink-0" />
      ) : (
        <TrendingDown className="w-3 h-3 shrink-0" />
      )}
      <span>{formatted} vs mês anterior</span>
    </span>
  );
}

export default function DashboardView({
  period,
  kpis,
  prevKPIs,
  sellerSummaries,
  periodSales,
  sellers,
  goalConfig,
  payouts,
  onUpdateGoal,
  onTogglePayout,
  onExportPDF,
  onExportSellerPDF,
  onNavigate,
}: DashboardViewProps) {
  const [exporting, setExporting] = useState(false);
  const [exportingSellerId, setExportingSellerId] = useState<string | null>(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);

  const [storeGoalRaw, setStoreGoalRaw] = useState('');
  const [sellerGoalsRaw, setSellerGoalsRaw] = useState<Record<string, string>>({});

  const periodKey = getPeriodKey(period);
  const periodLabel = getPeriodLabel(period.month, period.year);

  const handlePDFClick = async () => {
    setExporting(true);
    try {
      await onExportPDF();
    } finally {
      setExporting(false);
    }
  };

  const handleSellerPDFClick = async (summary: SellerCommissionSummary) => {
    setExportingSellerId(summary.sellerId);
    try {
      await onExportSellerPDF(summary);
    } finally {
      setExportingSellerId(null);
    }
  };

  const openGoalModal = () => {
    setStoreGoalRaw(numberToInputBR(goalConfig.storeGoal));
    const nextSellerGoals: Record<string, string> = {};
    for (const seller of sellers) {
      if (seller.status === 'ativo') {
        const existing = goalConfig.sellerGoals?.[seller.id] ?? 0;
        nextSellerGoals[seller.id] = existing > 0 ? numberToInputBR(existing) : '';
      }
    }
    setSellerGoalsRaw(nextSellerGoals);
    setGoalModalOpen(true);
  };

  const handleSaveGoals = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedStore = parseDecimalBR(storeGoalRaw);
    const parsedSellers: Record<string, number> = {};
    for (const [id, rawVal] of Object.entries(sellerGoalsRaw)) {
      const val = parseDecimalBR(rawVal);
      if (val > 0) {
        parsedSellers[id] = val;
      }
    }
    onUpdateGoal({
      storeGoal: parsedStore,
      sellerGoals: parsedSellers,
    });
    setGoalModalOpen(false);
  };

  const revenueDelta = computeDeltaPercent(kpis.netRevenue, prevKPIs.netRevenue);
  const countDelta = computeDeltaPercent(kpis.salesCount, prevKPIs.salesCount);
  const commissionDelta = computeDeltaPercent(
    kpis.totalCommissions,
    prevKPIs.totalCommissions
  );

  const storeGoal = goalConfig.storeGoal || 0;
  const goalProgress =
    storeGoal > 0 ? Math.min(100, (kpis.netRevenue / storeGoal) * 100) : 0;
  const goalPercentLabel =
    storeGoal > 0
      ? ((kpis.netRevenue / storeGoal) * 100).toFixed(1).replace('.', ',')
      : '0,0';
  const remainingToGoal = Math.max(0, storeGoal - kpis.netRevenue);

  const paymentBreakdown = PAYMENT_METHODS.map((method) => {
    const matching = periodSales.filter((s) => s.paymentMethod === method);
    const total = matching.reduce((acc, s) => acc + s.finalTotal, 0);
    const share = kpis.netRevenue > 0 ? (total / kpis.netRevenue) * 100 : 0;
    return {
      method,
      count: matching.length,
      total,
      share,
    };
  });

  const recentSales = periodSales.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100 text-balance">
            Painel Financeiro
          </h1>
          <p className="text-sm text-zinc-400 mt-0.5">
            Competência de <span className="text-zinc-200 font-medium">{periodLabel}</span>
            <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
            Comissão fixa de 5% sobre o valor líquido
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handlePDFClick}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-[#191D25] text-zinc-100 border border-zinc-700/80 hover:border-zinc-600 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44D62C]"
          >
            <FileDown className="w-4 h-4 text-[#44D62C]" />
            <span>{exporting ? 'Gerando PDF...' : 'Baixar Relatório em PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('nova-venda')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44D62C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0D10]"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Venda</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#13161C] border border-zinc-800/80 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-400">
            Total de Vendas do Mês
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#44D62C]">
            {formatBRL(kpis.netRevenue)}
          </p>
          <div className="mt-2 text-xs">
            <DeltaLabel delta={revenueDelta} />
          </div>
        </div>

        <div className="bg-[#13161C] border border-zinc-800/80 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-400">
            Número de Vendas
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-zinc-100">
            {kpis.salesCount}
          </p>
          <div className="mt-2 text-xs flex items-center justify-between gap-2">
            <span className="text-zinc-500 font-mono tabular-nums">
              Ticket: {formatBRL(kpis.averageTicket)}
            </span>
            <DeltaLabel delta={countDelta} />
          </div>
        </div>

        <div className="bg-[#13161C] border border-zinc-800/80 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-400">
            Total de Descontos Concedidos
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-400">
            {formatBRL(kpis.totalDiscounts)}
          </p>
          <p className="mt-2 text-xs text-zinc-500 font-mono tabular-nums">
            Bruto: {formatBRL(kpis.grossRevenue)}
          </p>
        </div>

        <div className="bg-[#13161C] border border-zinc-800/80 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-400">
            Comissões Totais a Pagar
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-zinc-100">
            {formatBRL(kpis.totalCommissions)}
          </p>
          <div className="mt-2 text-xs">
            <DeltaLabel delta={commissionDelta} />
          </div>
        </div>
      </div>

      {/* Monthly Store Goal Progress Bar */}
      <section className="bg-[#13161C] border border-zinc-800/80 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Target className="w-4 h-4 text-[#44D62C] shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Meta Mensal da Loja ({periodLabel})
              </h2>
              {storeGoal > 0 ? (
                <p className="text-xs text-zinc-400 mt-0.5 font-mono tabular-nums">
                  Realizado: {formatBRL(kpis.netRevenue)} de {formatBRL(storeGoal)}
                  <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
                  {remainingToGoal > 0
                    ? `Faltam ${formatBRL(remainingToGoal)}`
                    : 'Meta mensal atingida'}
                </p>
              ) : (
                <p className="text-xs text-zinc-400 mt-0.5">
                  Nenhuma meta definida para {periodLabel}.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            {storeGoal > 0 && (
              <span className="text-lg font-bold font-mono tabular-nums text-[#44D62C]">
                {goalPercentLabel}%
              </span>
            )}
            <button
              type="button"
              onClick={openGoalModal}
              className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#191D25] border border-zinc-800 text-zinc-200 hover:border-zinc-700 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
            >
              {storeGoal > 0 ? 'Ajustar Metas' : 'Definir Meta'}
            </button>
          </div>
        </div>

        {storeGoal > 0 && (
          <div className="mt-4 h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-[#44D62C] rounded-full transition-all duration-300"
              style={{ width: `${goalProgress}%` }}
            />
          </div>
        )}
      </section>

      {/* Main Content Split: Seller Commissions Table + Payment Methods */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Resumo de Comissão por Vendedor */}
        <section className="xl:col-span-2 bg-[#13161C] border border-zinc-800/80 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-800/80 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Resumo de Comissão por Vendedor
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Comissões (5%), controle de pagamento e extrato individual em PDF
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('vendedores')}
              className="text-xs font-medium text-zinc-400 hover:text-[#44D62C] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Gerenciar Equipe</span>
            </button>
          </div>

          {sellerSummaries.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-zinc-400">
                Nenhum vendedor cadastrado ou venda registrada neste período.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('vendedores')}
                className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors"
              >
                Cadastrar Vendedor
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800/80 text-[12px] font-medium text-zinc-400 bg-[#161A22]">
                    <th className="py-3 px-5">Vendedor</th>
                    <th className="py-3 px-3 text-right">Vendas</th>
                    <th className="py-3 px-4 text-right">Total Vendido</th>
                    <th className="py-3 px-4 text-right">Comissão (5%)</th>
                    <th className="py-3 px-4">Pagamento</th>
                    <th className="py-3 px-4 text-right">Extrato</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-sm">
                  {sellerSummaries.map((item) => {
                    const share =
                      kpis.netRevenue > 0
                        ? ((item.totalSold / kpis.netRevenue) * 100)
                            .toFixed(1)
                            .replace('.', ',')
                        : '0,0';
                    const sellerGoal = goalConfig.sellerGoals?.[item.sellerId] ?? 0;
                    const sellerGoalPct =
                      sellerGoal > 0
                        ? ((item.totalSold / sellerGoal) * 100)
                            .toFixed(0)
                        : null;

                    const payout = payouts[`${periodKey}::${item.sellerId}`];
                    const isPaid = Boolean(payout?.paid);

                    return (
                      <tr
                        key={item.sellerId}
                        className="hover:bg-zinc-800/30 transition-colors"
                      >
                        <td className="py-3 px-5 font-medium text-zinc-100">
                          <div>{item.sellerName}</div>
                          <div className="text-[11px] text-zinc-500 font-mono tabular-nums">
                            {share}% da loja
                            {sellerGoalPct !== null && (
                              <>
                                <span className="mx-1.5" aria-hidden="true">·</span>
                                Meta {sellerGoalPct}% ({formatBRL(sellerGoal)})
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-300">
                          {item.salesCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-200 whitespace-nowrap">
                          {formatBRL(item.totalSold)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#44D62C] whitespace-nowrap">
                          {formatBRL(item.commissionTotal)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {item.commissionTotal <= 0 ? (
                            <span className="text-xs text-zinc-500">Sem saldo</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onTogglePayout(item.sellerId)}
                              title={
                                isPaid
                                  ? 'Clique para reabrir como pendente'
                                  : 'Clique para marcar comissão como paga'
                              }
                              className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                                isPaid
                                  ? 'text-[#44D62C] hover:text-[#68E354]'
                                  : 'text-amber-400 hover:text-amber-300'
                              }`}
                            >
                              {isPaid ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    Pago{' '}
                                    {payout?.paidAt
                                      ? `(${formatDateBR(payout.paidAt)})`
                                      : ''}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Clock className="w-3.5 h-3.5 shrink-0" />
                                  <span>Marcar como Pago</span>
                                </>
                              )}
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleSellerPDFClick(item)}
                            disabled={exportingSellerId === item.sellerId}
                            title={`Baixar extrato em PDF de ${item.sellerName}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#191D25] border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors disabled:opacity-50"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#44D62C]" />
                            <span>
                              {exportingSellerId === item.sellerId ? '...' : 'PDF'}
                            </span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-zinc-700/80 bg-[#161A22] text-sm font-semibold">
                    <td className="py-3 px-5 text-zinc-200">Total do Período</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-200">
                      {kpis.salesCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-100 whitespace-nowrap">
                      {formatBRL(kpis.netRevenue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#44D62C] whitespace-nowrap">
                      {formatBRL(kpis.totalCommissions)}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>

        {/* Formas de Pagamento */}
        <section className="bg-[#13161C] border border-zinc-800/80 rounded-xl p-5">
          <h2 className="text-base font-semibold text-zinc-100">
            Formas de Pagamento
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Distribuição do faturamento líquido
          </p>

          <div className="mt-5 space-y-4">
            {paymentBreakdown.map((item) => (
              <div key={item.method} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-zinc-200">{item.method}</span>
                  <span className="font-mono tabular-nums text-zinc-100 font-medium">
                    {formatBRL(item.total)}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-[#44D62C] rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, item.share)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-zinc-500 font-mono tabular-nums">
                  <span>
                    {item.count} {item.count === 1 ? 'venda' : 'vendas'}
                  </span>
                  <span>{item.share.toFixed(1).replace('.', ',')}%</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Últimas Vendas do Período */}
      <section className="bg-[#13161C] border border-zinc-800/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800/80 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              Últimos Lançamentos do Período
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Mostrando até 5 vendas mais recentes de {periodLabel}
            </p>
          </div>
          {periodSales.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('historico')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#44D62C] hover:text-[#60E34A] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Ver Histórico Completo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {recentSales.length === 0 ? (
          <div className="p-10 text-center">
            <ReceiptText className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-zinc-200">
              Nenhuma venda registrada em {periodLabel}
            </p>
            <p className="text-xs text-zinc-400 mt-1">
              Lance uma venda na frente de caixa para acompanhar faturamento e comissões.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('nova-venda')}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Primeira Venda</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800/80 text-[12px] font-medium text-zinc-400 bg-[#161A22]">
                  <th className="py-3 px-5">Data</th>
                  <th className="py-3 px-4">Produto</th>
                  <th className="py-3 px-4 text-right">Qtd</th>
                  <th className="py-3 px-4">Pagamento</th>
                  <th className="py-3 px-4">Vendedor</th>
                  <th className="py-3 px-4 text-right">Valor Final</th>
                  <th className="py-3 px-5 text-right">Comissão (5%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-sm">
                {recentSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-zinc-800/30 transition-colors">
                    <td className="py-3 px-5 font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                      {formatDateBR(sale.date)}
                    </td>
                    <td className="py-3 px-4 font-medium text-zinc-100">
                      <div>{sale.productName}</div>
                      {sale.notes && (
                        <div className="text-xs text-zinc-500 font-normal">
                          {sale.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-300">
                      {sale.quantity}
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-300 whitespace-nowrap">
                      {sale.paymentMethod}
                    </td>
                    <td className="py-3 px-4 text-zinc-300 whitespace-nowrap">
                      {sale.sellerName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-zinc-100 whitespace-nowrap">
                      {formatBRL(sale.finalTotal)}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-[#44D62C] whitespace-nowrap">
                      {formatBRL(sale.commissionAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Goals Configuration Modal */}
      {goalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="goals-modal-title"
        >
          <div className="w-full max-w-lg bg-[#13161C] border border-zinc-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 id="goals-modal-title" className="text-lg font-semibold text-zinc-100">
                  Metas de {periodLabel}
                </h2>
                <p className="text-xs text-zinc-400">
                  Defina a meta mensal da loja e metas individuais opcionais
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                aria-label="Fechar"
                className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGoals} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              <div>
                <label
                  htmlFor="store-goal-input"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Meta de faturamento da loja (R$)
                </label>
                <div className="relative flex items-center h-11 rounded-lg bg-[#191D25] border border-zinc-800 focus-within:border-[#44D62C] focus-within:ring-1 focus-within:ring-[#44D62C]">
                  <span className="pl-3.5 pr-1.5 text-xs font-mono text-zinc-400">
                    R$
                  </span>
                  <input
                    id="store-goal-input"
                    type="text"
                    inputMode="numeric"
                    placeholder="0,00"
                    value={storeGoalRaw}
                    onChange={(e) =>
                      setStoreGoalRaw(formatCurrencyInputFromDigits(e.target.value))
                    }
                    className="w-full h-full pr-3.5 bg-transparent text-sm font-mono tabular-nums text-zinc-100 placeholder:text-zinc-600 focus:outline-none text-right"
                  />
                </div>
              </div>

              {sellers.some((s) => s.status === 'ativo') && (
                <div className="space-y-3 pt-2 border-t border-zinc-800/80">
                  <p className="text-xs font-medium text-zinc-300">
                    Metas individuais por vendedor (opcional)
                  </p>
                  <div className="space-y-2.5">
                    {sellers
                      .filter((s) => s.status === 'ativo')
                      .map((seller) => (
                        <div
                          key={seller.id}
                          className="flex items-center justify-between gap-3"
                        >
                          <label
                            htmlFor={`goal-${seller.id}`}
                            className="text-sm text-zinc-300 truncate flex-1"
                          >
                            {seller.name}
                          </label>
                          <div className="w-40 relative flex items-center h-9 rounded-lg bg-[#191D25] border border-zinc-800 focus-within:border-[#44D62C]">
                            <span className="pl-2.5 pr-1 text-[11px] font-mono text-zinc-400">
                              R$
                            </span>
                            <input
                              id={`goal-${seller.id}`}
                              type="text"
                              inputMode="numeric"
                              placeholder="0,00"
                              value={sellerGoalsRaw[seller.id] ?? ''}
                              onChange={(e) =>
                                setSellerGoalsRaw((prev) => ({
                                  ...prev,
                                  [seller.id]: formatCurrencyInputFromDigits(
                                    e.target.value
                                  ),
                                }))
                              }
                              className="w-full h-full pr-2.5 bg-transparent text-xs font-mono tabular-nums text-zinc-100 placeholder:text-zinc-600 focus:outline-none text-right"
                            />
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg text-sm font-medium text-zinc-300 bg-[#191D25] border border-zinc-800 hover:bg-zinc-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors"
                >
                  Salvar Metas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
