'use client';

import React, { useMemo, useState } from 'react';
import {
  FileDown,
  FileSpreadsheet,
  Pencil,
  Trash2,
  Search,
  X,
  Plus,
  ReceiptText,
} from 'lucide-react';
import {
  PAYMENT_METHODS,
  PaymentMethod,
  PeriodFilter,
  ProductSuggestionItem,
  Sale,
  Seller,
  TabId,
} from '@/types/finance';
import { formatBRL, formatDateBR, getPeriodLabel, roundCurrency } from '@/lib/format';
import SaleForm, { SaleSubmitPayload } from '@/components/SaleForm';

interface SalesHistoryViewProps {
  period: PeriodFilter;
  periodSales: Sale[];
  sellers: Seller[];
  productSuggestions: ProductSuggestionItem[];
  onUpdateSale: (saleId: string, payload: SaleSubmitPayload) => void;
  onDeleteSale: (saleId: string) => void;
  onExportPDF: () => Promise<void>;
  onExportCSV: () => void;
  onNavigate: (tab: TabId) => void;
}

export default function SalesHistoryView({
  period,
  periodSales,
  sellers,
  productSuggestions,
  onUpdateSale,
  onDeleteSale,
  onExportPDF,
  onExportCSV,
  onNavigate,
}: SalesHistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sellerFilter, setSellerFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [deletingSale, setDeletingSale] = useState<Sale | null>(null);
  const [exporting, setExporting] = useState(false);

  const periodLabel = getPeriodLabel(period.month, period.year);

  const sellerOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sellers) {
      map.set(s.id, s.name);
    }
    for (const sale of periodSales) {
      if (!map.has(sale.sellerId)) {
        map.set(sale.sellerId, sale.sellerName);
      }
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [sellers, periodSales]);

  const filteredSales = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('pt-BR');
    return periodSales.filter((sale) => {
      if (sellerFilter !== 'all' && sale.sellerId !== sellerFilter) return false;
      if (
        paymentFilter !== 'all' &&
        sale.paymentMethod !== (paymentFilter as PaymentMethod)
      ) {
        return false;
      }
      if (
        q &&
        !sale.productName.toLocaleLowerCase('pt-BR').includes(q) &&
        !sale.sellerName.toLocaleLowerCase('pt-BR').includes(q) &&
        !(sale.notes ?? '').toLocaleLowerCase('pt-BR').includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [periodSales, searchQuery, sellerFilter, paymentFilter]);

  const totals = useMemo(() => {
    return filteredSales.reduce(
      (acc, sale) => {
        acc.qty += sale.quantity;
        acc.gross = roundCurrency(acc.gross + sale.grossTotal);
        acc.discount = roundCurrency(acc.discount + sale.discountAmount);
        acc.final = roundCurrency(acc.final + sale.finalTotal);
        acc.commission = roundCurrency(acc.commission + sale.commissionAmount);
        return acc;
      },
      { qty: 0, gross: 0, discount: 0, final: 0, commission: 0 }
    );
  }, [filteredSales]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || sellerFilter !== 'all' || paymentFilter !== 'all';

  const handleExport = async () => {
    setExporting(true);
    try {
      await onExportPDF();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100 text-balance">
            Histórico de Vendas
          </h1>
          <p className="text-sm text-zinc-400 mt-0.5">
            Registros de <span className="text-zinc-200 font-medium">{periodLabel}</span>
            <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {filteredSales.length} {filteredSales.length === 1 ? 'venda exibida' : 'vendas exibidas'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={onExportCSV}
            disabled={periodSales.length === 0}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium bg-[#191D25] text-zinc-200 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#44D62C]" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44D62C]"
          >
            <FileDown className="w-4 h-4" />
            <span>{exporting ? 'Gerando PDF...' : 'Baixar Relatório em PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('nova-venda')}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium bg-[#191D25] text-zinc-100 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 text-[#44D62C]" />
            <span>Nova Venda</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#13161C] border border-zinc-800/80 rounded-xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por produto, vendedor ou observação..."
              aria-label="Buscar vendas"
              className="w-full h-10 pl-10 pr-3.5 rounded-lg bg-[#191D25] border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#44D62C]"
            />
          </div>

          <div>
            <select
              aria-label="Filtrar por vendedor"
              value={sellerFilter}
              onChange={(e) => setSellerFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#191D25] border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-[#44D62C]"
            >
              <option value="all" className="bg-[#13161C]">
                Todos os vendedores
              </option>
              {sellerOptions.map((s) => (
                <option key={s.id} value={s.id} className="bg-[#13161C]">
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filtrar por forma de pagamento"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#191D25] border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-[#44D62C]"
            >
              <option value="all" className="bg-[#13161C]">
                Todas as formas de pagamento
              </option>
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method} className="bg-[#13161C]">
                  {method}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSellerFilter('all');
                  setPaymentFilter('all');
                }}
                aria-label="Limpar filtros"
                title="Limpar filtros"
                className="h-10 px-3 rounded-lg bg-[#191D25] border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#13161C] border border-zinc-800/80 rounded-xl overflow-hidden">
        {filteredSales.length === 0 ? (
          <div className="p-12 text-center">
            <ReceiptText className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-zinc-200">
              {periodSales.length === 0
                ? `Nenhuma venda registrada em ${periodLabel}`
                : 'Nenhuma venda corresponde aos filtros selecionados'}
            </p>
            <p className="text-xs text-zinc-400 mt-1">
              {periodSales.length === 0
                ? 'Adicione uma nova venda ou selecione outro mês no filtro superior.'
                : 'Tente limpar os filtros para visualizar todas as vendas do mês.'}
            </p>
            {periodSales.length === 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('nova-venda')}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Nova Venda</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSellerFilter('all');
                  setPaymentFilter('all');
                }}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#191D25] border border-zinc-700 text-zinc-200 hover:bg-zinc-800 transition-colors"
              >
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800/80 text-[12px] font-medium text-zinc-400 bg-[#161A22]">
                  <th className="py-3 px-4 whitespace-nowrap">Data</th>
                  <th className="py-3 px-4">Produto</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Qtd</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Valor Original</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Desconto</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Valor Final</th>
                  <th className="py-3 px-4 whitespace-nowrap">Pagamento</th>
                  <th className="py-3 px-4 whitespace-nowrap">Vendedor</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Comissão (5%)</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-sm">
                {filteredSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-zinc-800/30 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                      {formatDateBR(sale.date)}
                    </td>
                    <td className="py-3 px-4 font-medium text-zinc-100 min-w-[180px]">
                      <div>{sale.productName}</div>
                      {sale.notes && (
                        <div className="text-xs text-zinc-500 font-normal">
                          {sale.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-300">
                      {sale.quantity}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                      {formatBRL(sale.grossTotal)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-400 whitespace-nowrap">
                      {sale.discountAmount > 0
                        ? `- ${formatBRL(sale.discountAmount)}`
                        : 'R$ 0,00'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-zinc-100 whitespace-nowrap">
                      {formatBRL(sale.finalTotal)}
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-300 whitespace-nowrap">
                      {sale.paymentMethod}
                    </td>
                    <td className="py-3 px-4 text-zinc-300 whitespace-nowrap">
                      {sale.sellerName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#44D62C] whitespace-nowrap">
                      {formatBRL(sale.commissionAmount)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingSale(sale)}
                          aria-label={`Editar venda ${sale.productName}`}
                          title="Editar venda"
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingSale(sale)}
                          aria-label={`Excluir venda ${sale.productName}`}
                          title="Excluir venda"
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-red-400 hover:bg-red-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-zinc-700/80 bg-[#161A22] text-sm font-semibold">
                  <td className="py-3 px-4 text-zinc-200" colSpan={2}>
                    Totais ({filteredSales.length}{' '}
                    {filteredSales.length === 1 ? 'registro' : 'registros'})
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-200">
                    {totals.qty}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                    {formatBRL(totals.gross)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-400 whitespace-nowrap">
                    {totals.discount > 0 ? `- ${formatBRL(totals.discount)}` : 'R$ 0,00'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-100 whitespace-nowrap">
                    {formatBRL(totals.final)}
                  </td>
                  <td className="py-3 px-4" colSpan={2} />
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#44D62C] whitespace-nowrap">
                    {formatBRL(totals.commission)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Edit Sale Modal */}
      {editingSale && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-sale-title"
        >
          <div className="w-full max-w-4xl bg-[#0B0D10] border border-zinc-800 rounded-xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 bg-[#13161C] border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 id="edit-sale-title" className="text-lg font-semibold text-zinc-100">
                  Editar Venda
                </h2>
                <p className="text-xs text-zinc-400">
                  Atualize os dados da venda; a comissão de 5% será recalculada automaticamente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSale(null)}
                aria-label="Fechar janela"
                className="h-9 w-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <SaleForm
                sellers={sellers}
                productSuggestions={productSuggestions}
                initialSale={editingSale}
                onSubmit={(payload) => {
                  onUpdateSale(editingSale.id, payload);
                  setEditingSale(null);
                }}
                onCancel={() => setEditingSale(null)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingSale && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-sale-title"
        >
          <div className="w-full max-w-md bg-[#13161C] border border-zinc-800 rounded-xl p-6 shadow-2xl">
            <h2 id="delete-sale-title" className="text-lg font-semibold text-zinc-100">
              Excluir lançamento de venda?
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Você está prestes a remover a venda de{' '}
              <span className="text-zinc-100 font-medium">{deletingSale.productName}</span>{' '}
              ({formatBRL(deletingSale.finalTotal)} em {formatDateBR(deletingSale.date)}). Essa ação
              não pode ser desfeita.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingSale(null)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-300 bg-[#191D25] border border-zinc-800 hover:bg-zinc-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSale(deletingSale.id);
                  setDeletingSale(null);
                }}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 text-white hover:bg-red-500 transition-colors"
              >
                Excluir Venda
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
