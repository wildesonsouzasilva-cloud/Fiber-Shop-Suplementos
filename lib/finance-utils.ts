import {
  COMMISSION_RATE,
  PeriodFilter,
  ProductSuggestionItem,
  Sale,
  Seller,
  SellerCommissionSummary,
} from '@/types/finance';
import { formatDateBR, roundCurrency } from '@/lib/format';

export function getPeriodKey(period: PeriodFilter): string {
  return `${period.year}-${String(period.month).padStart(2, '0')}`;
}

export function getPreviousPeriod(period: PeriodFilter): PeriodFilter {
  if (period.month === 1) {
    return { month: 12, year: period.year - 1 };
  }
  return { month: period.month - 1, year: period.year };
}

export function filterSalesByPeriod(sales: Sale[], period: PeriodFilter): Sale[] {
  const prefix = getPeriodKey(period);
  return sales
    .filter((sale) => sale.date.startsWith(prefix))
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export interface PeriodKPIs {
  netRevenue: number;
  grossRevenue: number;
  salesCount: number;
  totalDiscounts: number;
  totalCommissions: number;
  averageTicket: number;
}

export function computePeriodKPIs(periodSales: Sale[]): PeriodKPIs {
  let netRevenue = 0;
  let grossRevenue = 0;
  let totalDiscounts = 0;
  let totalCommissions = 0;

  for (const sale of periodSales) {
    netRevenue += sale.finalTotal;
    grossRevenue += sale.grossTotal;
    totalDiscounts += sale.discountAmount;
    totalCommissions += sale.commissionAmount;
  }

  const salesCount = periodSales.length;
  netRevenue = roundCurrency(netRevenue);
  grossRevenue = roundCurrency(grossRevenue);
  totalDiscounts = roundCurrency(totalDiscounts);
  totalCommissions = roundCurrency(totalCommissions);
  const averageTicket = salesCount > 0 ? roundCurrency(netRevenue / salesCount) : 0;

  return {
    netRevenue,
    grossRevenue,
    salesCount,
    totalDiscounts,
    totalCommissions,
    averageTicket,
  };
}

export function computeDeltaPercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

export function computeSellerCommissions(
  periodSales: Sale[],
  sellers: Seller[]
): SellerCommissionSummary[] {
  const sellerMap = new Map<string, Seller>();
  for (const s of sellers) {
    sellerMap.set(s.id, s);
  }

  const aggMap = new Map<string, SellerCommissionSummary>();

  for (const seller of sellers) {
    if (seller.status === 'ativo') {
      aggMap.set(seller.id, {
        sellerId: seller.id,
        sellerName: seller.name,
        status: seller.status,
        salesCount: 0,
        totalSold: 0,
        commissionTotal: 0,
      });
    }
  }

  for (const sale of periodSales) {
    const existing = aggMap.get(sale.sellerId);
    const knownSeller = sellerMap.get(sale.sellerId);

    if (existing) {
      existing.salesCount += 1;
      existing.totalSold = roundCurrency(existing.totalSold + sale.finalTotal);
      existing.commissionTotal = roundCurrency(
        existing.commissionTotal + sale.commissionAmount
      );
      if (knownSeller) {
        existing.sellerName = knownSeller.name;
        existing.status = knownSeller.status;
      }
    } else {
      aggMap.set(sale.sellerId, {
        sellerId: sale.sellerId,
        sellerName: knownSeller ? knownSeller.name : sale.sellerName,
        status: knownSeller ? knownSeller.status : 'removido',
        salesCount: 1,
        totalSold: roundCurrency(sale.finalTotal),
        commissionTotal: roundCurrency(sale.commissionAmount),
      });
    }
  }

  return Array.from(aggMap.values()).sort((a, b) => {
    if (b.totalSold !== a.totalSold) return b.totalSold - a.totalSold;
    return a.sellerName.localeCompare(b.sellerName, 'pt-BR');
  });
}

export function getProductSuggestions(sales: Sale[]): ProductSuggestionItem[] {
  // Sort newest first so first encountered unitPrice is the most recent price practiced
  const ordered = [...sales].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt.localeCompare(a.createdAt);
  });

  const seen = new Map<string, ProductSuggestionItem>();
  for (const sale of ordered) {
    const trimmed = sale.productName.trim();
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase('pt-BR');
    const prev = seen.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      seen.set(key, {
        name: trimmed,
        lastUnitPrice: sale.unitPrice,
        count: 1,
      });
    }
  }

  return Array.from(seen.values()).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR')
  );
}

export function calculateSalePreview(params: {
  quantity: number;
  unitPrice: number;
  discountMode: 'currency' | 'percent';
  discountInput: number;
}) {
  const quantity = Math.max(1, Math.floor(params.quantity || 1));
  const unitPrice = roundCurrency(Math.max(0, params.unitPrice || 0));
  const grossTotal = roundCurrency(quantity * unitPrice);

  let discountAmount = 0;
  if (params.discountMode === 'percent') {
    const pct = Math.min(100, Math.max(0, params.discountInput || 0));
    discountAmount = roundCurrency(grossTotal * (pct / 100));
  } else {
    discountAmount = roundCurrency(
      Math.min(grossTotal, Math.max(0, params.discountInput || 0))
    );
  }

  const finalTotal = roundCurrency(Math.max(0, grossTotal - discountAmount));
  const commissionAmount = roundCurrency(finalTotal * COMMISSION_RATE);

  return {
    quantity,
    unitPrice,
    grossTotal,
    discountAmount,
    finalTotal,
    commissionAmount,
  };
}

function escapeCSVField(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

function formatNumberCSV(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

export function exportPeriodSalesCSV(period: PeriodFilter, sales: Sale[]): void {
  const headers = [
    'Data',
    'Produto',
    'Quantidade',
    'Valor Unitario (R$)',
    'Valor Original (R$)',
    'Desconto (R$)',
    'Valor Final (R$)',
    'Forma de Pagamento',
    'Vendedor',
    'Comissao 5% (R$)',
    'Observacao',
  ];

  const rows = sales.map((s) => [
    formatDateBR(s.date),
    s.productName,
    String(s.quantity),
    formatNumberCSV(s.unitPrice),
    formatNumberCSV(s.grossTotal),
    formatNumberCSV(s.discountAmount),
    formatNumberCSV(s.finalTotal),
    s.paymentMethod,
    s.sellerName,
    formatNumberCSV(s.commissionAmount),
    s.notes ?? '',
  ]);

  const csvLines = [
    headers.map(escapeCSVField).join(';'),
    ...rows.map((row) => row.map(escapeCSVField).join(';')),
  ];

  const csvContent = '\uFEFF' + csvLines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const mm = String(period.month).padStart(2, '0');
  link.href = url;
  link.download = `FiberShop_Vendas_${mm}_${period.year}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
