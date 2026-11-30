export type PaymentMethod =
  | 'Pix'
  | 'Cartão de Crédito'
  | 'Cartão de Débito'
  | 'Dinheiro';

export type SellerStatus = 'ativo' | 'inativo';

export type DiscountMode = 'currency' | 'percent';

export type PriceInputMode = 'unit' | 'gross';

export type TabId = 'dashboard' | 'nova-venda' | 'historico' | 'vendedores';

export interface Seller {
  id: string;
  name: string;
  status: SellerStatus;
  createdAt: string;
}

export interface Sale {
  id: string;
  date: string; // YYYY-MM-DD
  productName: string;
  quantity: number;
  unitPrice: number; // R$
  grossTotal: number; // quantity * unitPrice
  discountMode: DiscountMode;
  discountInput: number; // raw input (either R$ or %)
  discountAmount: number; // effective R$ discount
  finalTotal: number; // grossTotal - discountAmount
  paymentMethod: PaymentMethod;
  sellerId: string;
  sellerName: string; // snapshot so historical records stay intact
  commissionRate: number; // 0.05 (5%)
  commissionAmount: number; // roundCurrency(finalTotal * 0.05)
  notes?: string;
  createdAt: string;
}

export interface PeriodFilter {
  month: number; // 1 - 12
  year: number;
}

export interface SellerCommissionSummary {
  sellerId: string;
  sellerName: string;
  status: SellerStatus | 'removido';
  salesCount: number;
  totalSold: number;
  commissionTotal: number;
}

export interface MonthlyGoalConfig {
  storeGoal: number;
  sellerGoals: Record<string, number>;
}

export type MonthlyGoalsMap = Record<string, MonthlyGoalConfig>; // keyed by YYYY-MM

export interface CommissionPayout {
  paid: boolean;
  paidAt: string | null; // YYYY-MM-DD
}

export type CommissionPayoutsMap = Record<string, CommissionPayout>; // keyed by `${YYYY-MM}::${sellerId}`

export interface ProductSuggestionItem {
  name: string;
  lastUnitPrice: number;
  count: number;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  store: string;
  sellers: Seller[];
  sales: Sale[];
  goals: MonthlyGoalsMap;
  payouts: CommissionPayoutsMap;
}

export const COMMISSION_RATE = 0.05;

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Pix',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Dinheiro',
];
