import {
  BackupPayload,
  COMMISSION_RATE,
  CommissionPayoutsMap,
  MonthlyGoalsMap,
  Sale,
  Seller,
} from '@/types/finance';
import { getTodayISO, roundCurrency } from '@/lib/format';

const STORAGE_KEYS = {
  SELLERS: 'fibershop_sellers_v1',
  SALES: 'fibershop_sales_v1',
  GOALS: 'fibershop_goals_v1',
  PAYOUTS: 'fibershop_payouts_v1',
  INITIALIZED: 'fibershop_initialized_v1',
} as const;

function buildSeedData(): {
  sellers: Seller[];
  sales: Sale[];
  goals: MonthlyGoalsMap;
  payouts: CommissionPayoutsMap;
} {
  const today = getTodayISO();
  const [yearStr, monthStr] = today.split('-');
  const ym = `${yearStr}-${monthStr}`;
  const nowIso = new Date().toISOString();

  const sellers: Seller[] = [
    {
      id: 'sel_lucas',
      name: 'Lucas Andrade',
      status: 'ativo',
      createdAt: nowIso,
    },
    {
      id: 'sel_mariana',
      name: 'Mariana Costa',
      status: 'ativo',
      createdAt: nowIso,
    },
    {
      id: 'sel_rafael',
      name: 'Rafael Oliveira',
      status: 'ativo',
      createdAt: nowIso,
    },
  ];

  const makeSale = (
    id: string,
    date: string,
    productName: string,
    quantity: number,
    unitPrice: number,
    discountMode: 'currency' | 'percent',
    discountInput: number,
    paymentMethod: Sale['paymentMethod'],
    seller: Seller,
    notes?: string
  ): Sale => {
    const grossTotal = roundCurrency(quantity * unitPrice);
    const discountAmount =
      discountMode === 'percent'
        ? roundCurrency(grossTotal * (Math.min(100, discountInput) / 100))
        : roundCurrency(Math.min(grossTotal, discountInput));
    const finalTotal = roundCurrency(Math.max(0, grossTotal - discountAmount));
    const commissionAmount = roundCurrency(finalTotal * COMMISSION_RATE);

    return {
      id,
      date,
      productName,
      quantity,
      unitPrice,
      grossTotal,
      discountMode,
      discountInput,
      discountAmount,
      finalTotal,
      paymentMethod,
      sellerId: seller.id,
      sellerName: seller.name,
      commissionRate: COMMISSION_RATE,
      commissionAmount,
      notes,
      createdAt: nowIso,
    };
  };

  const currentDay = Math.min(28, Math.max(5, Number(today.split('-')[2]) || 15));
  const d = (offset: number) => String(Math.max(1, currentDay - offset)).padStart(2, '0');

  // Previous month YYYY-MM for natural month-over-month baseline
  const curMonthNum = Number(monthStr);
  const curYearNum = Number(yearStr);
  const prevMonthNum = curMonthNum === 1 ? 12 : curMonthNum - 1;
  const prevYearNum = curMonthNum === 1 ? curYearNum - 1 : curYearNum;
  const prevYm = `${prevYearNum}-${String(prevMonthNum).padStart(2, '0')}`;

  const sales: Sale[] = [
    makeSale(
      'sale_seed_1',
      `${ym}-${d(0)}`,
      'Whey Protein Isolado 900g',
      2,
      219.9,
      'percent',
      5,
      'Pix',
      sellers[0],
      'Cliente retirou na loja'
    ),
    makeSale(
      'sale_seed_2',
      `${ym}-${d(1)}`,
      'Creatina Monohidratada 300g',
      3,
      94.9,
      'currency',
      15,
      'Cartão de Crédito',
      sellers[1],
      'Parcelado em 2x'
    ),
    makeSale(
      'sale_seed_3',
      `${ym}-${d(2)}`,
      'Pré-Treino Haze 300g',
      1,
      139.9,
      'currency',
      0,
      'Cartão de Débito',
      sellers[2]
    ),
    makeSale(
      'sale_seed_4',
      `${ym}-${d(3)}`,
      'Pasta de Amendoim Integral 1kg',
      2,
      44.9,
      'currency',
      4.8,
      'Dinheiro',
      sellers[0]
    ),
    makeSale(
      'sale_seed_5',
      `${ym}-${d(4)}`,
      'BCAA Recovery 240g + Coqueteleira',
      1,
      118.0,
      'percent',
      10,
      'Pix',
      sellers[1]
    ),
    // Previous month reference sales
    makeSale(
      'sale_seed_prev_1',
      `${prevYm}-12`,
      'Whey Protein Isolado 900g',
      2,
      219.9,
      'currency',
      20,
      'Pix',
      sellers[0]
    ),
    makeSale(
      'sale_seed_prev_2',
      `${prevYm}-18`,
      'Creatina Monohidratada 300g',
      2,
      94.9,
      'currency',
      0,
      'Cartão de Crédito',
      sellers[1]
    ),
    makeSale(
      'sale_seed_prev_3',
      `${prevYm}-24`,
      'Pré-Treino Haze 300g',
      2,
      139.9,
      'percent',
      5,
      'Cartão de Débito',
      sellers[2]
    ),
  ];

  const goals: MonthlyGoalsMap = {
    [ym]: {
      storeGoal: 5000,
      sellerGoals: {},
    },
  };

  const payouts: CommissionPayoutsMap = {
    [`${prevYm}::sel_lucas`]: { paid: true, paidAt: `${ym}-02` },
    [`${prevYm}::sel_mariana`]: { paid: true, paidAt: `${ym}-02` },
    [`${prevYm}::sel_rafael`]: { paid: true, paidAt: `${ym}-02` },
  };

  return { sellers, sales, goals, payouts };
}

export interface InitialStoreData {
  sellers: Seller[];
  sales: Sale[];
  goals: MonthlyGoalsMap;
  payouts: CommissionPayoutsMap;
}

export function buildInitialSeedData(): InitialStoreData {
  return buildSeedData();
}

export function readExistingLocalDataIfAny(): InitialStoreData | null {
  if (typeof window === 'undefined') return null;
  try {
    const rawSellers = window.localStorage.getItem(STORAGE_KEYS.SELLERS);
    const rawSales = window.localStorage.getItem(STORAGE_KEYS.SALES);
    const rawGoals = window.localStorage.getItem(STORAGE_KEYS.GOALS);
    const rawPayouts = window.localStorage.getItem(STORAGE_KEYS.PAYOUTS);

    const sellers: Seller[] = rawSellers ? JSON.parse(rawSellers) : [];
    const sales: Sale[] = rawSales ? JSON.parse(rawSales) : [];
    const goals: MonthlyGoalsMap = rawGoals ? JSON.parse(rawGoals) : {};
    const payouts: CommissionPayoutsMap = rawPayouts ? JSON.parse(rawPayouts) : {};

    const validSellers = Array.isArray(sellers) ? sellers : [];
    const validSales = Array.isArray(sales) ? sales : [];

    if (validSellers.length === 0 && validSales.length === 0) {
      return null;
    }

    return {
      sellers: validSellers,
      sales: validSales,
      goals: goals && typeof goals === 'object' ? goals : {},
      payouts: payouts && typeof payouts === 'object' ? payouts : {},
    };
  } catch {
    return null;
  }
}

export function loadInitialData(): InitialStoreData {
  if (typeof window === 'undefined') {
    return { sellers: [], sales: [], goals: {}, payouts: {} };
  }

  try {
    const isInitialized = window.localStorage.getItem(STORAGE_KEYS.INITIALIZED);

    if (!isInitialized) {
      const seed = buildSeedData();
      window.localStorage.setItem(STORAGE_KEYS.SELLERS, JSON.stringify(seed.sellers));
      window.localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(seed.sales));
      window.localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(seed.goals));
      window.localStorage.setItem(STORAGE_KEYS.PAYOUTS, JSON.stringify(seed.payouts));
      window.localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
      return seed;
    }

    const rawSellers = window.localStorage.getItem(STORAGE_KEYS.SELLERS);
    const rawSales = window.localStorage.getItem(STORAGE_KEYS.SALES);
    const rawGoals = window.localStorage.getItem(STORAGE_KEYS.GOALS);
    const rawPayouts = window.localStorage.getItem(STORAGE_KEYS.PAYOUTS);

    const sellers: Seller[] = rawSellers ? JSON.parse(rawSellers) : [];
    const sales: Sale[] = rawSales ? JSON.parse(rawSales) : [];
    const goals: MonthlyGoalsMap = rawGoals ? JSON.parse(rawGoals) : {};
    const payouts: CommissionPayoutsMap = rawPayouts ? JSON.parse(rawPayouts) : {};

    return {
      sellers: Array.isArray(sellers) ? sellers : [],
      sales: Array.isArray(sales) ? sales : [],
      goals: goals && typeof goals === 'object' ? goals : {},
      payouts: payouts && typeof payouts === 'object' ? payouts : {},
    };
  } catch {
    return { sellers: [], sales: [], goals: {}, payouts: {} };
  }
}

export function saveSellers(sellers: Seller[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.SELLERS, JSON.stringify(sellers));
    window.localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  } catch {
    // Ignore quota errors gracefully
  }
}

export function saveSales(sales: Sale[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(sales));
    window.localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  } catch {
    // Ignore quota errors gracefully
  }
}

export function saveGoals(goals: MonthlyGoalsMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(goals));
    window.localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  } catch {
    // Ignore quota errors gracefully
  }
}

export function savePayouts(payouts: CommissionPayoutsMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.PAYOUTS, JSON.stringify(payouts));
    window.localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  } catch {
    // Ignore quota errors gracefully
  }
}

export function buildBackupPayload(data: InitialStoreData): BackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    store: 'Fiber Shop Suplementos',
    sellers: data.sellers,
    sales: data.sales,
    goals: data.goals,
    payouts: data.payouts,
  };
}

export function parseBackupJSON(rawText: string): InitialStoreData | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<BackupPayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.sellers) || !Array.isArray(parsed.sales)) {
      return null;
    }

    const validSellers = parsed.sellers.filter(
      (s): s is Seller =>
        Boolean(s && typeof s.id === 'string' && typeof s.name === 'string')
    );

    const validSales = parsed.sales.filter(
      (s): s is Sale =>
        Boolean(
          s &&
            typeof s.id === 'string' &&
            typeof s.date === 'string' &&
            typeof s.productName === 'string' &&
            typeof s.finalTotal === 'number'
        )
    );

    return {
      sellers: validSellers,
      sales: validSales,
      goals: parsed.goals && typeof parsed.goals === 'object' ? parsed.goals : {},
      payouts:
        parsed.payouts && typeof parsed.payouts === 'object' ? parsed.payouts : {},
    };
  } catch {
    return null;
  }
}
