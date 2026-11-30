'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Minus,
  Plus,
  UserPlus,
  AlertCircle,
  Zap,
} from 'lucide-react';
import {
  COMMISSION_RATE,
  DiscountMode,
  PAYMENT_METHODS,
  PaymentMethod,
  PriceInputMode,
  ProductSuggestionItem,
  Sale,
  Seller,
} from '@/types/finance';
import { calculateSalePreview } from '@/lib/finance-utils';
import {
  formatBRL,
  formatCurrencyInputFromDigits,
  formatDateBR,
  getTodayISO,
  numberToInputBR,
  parseDecimalBR,
  roundCurrency,
} from '@/lib/format';

export interface SaleSubmitPayload {
  date: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  grossTotal: number;
  discountMode: DiscountMode;
  discountInput: number;
  discountAmount: number;
  finalTotal: number;
  paymentMethod: PaymentMethod;
  sellerId: string;
  sellerName: string;
  commissionRate: number;
  commissionAmount: number;
  notes?: string;
}

interface SaleFormProps {
  sellers: Seller[];
  productSuggestions: ProductSuggestionItem[];
  initialSale?: Sale | null;
  onSubmit: (payload: SaleSubmitPayload) => void;
  onCancel?: () => void;
  onGoToSellers?: () => void;
}

export default function SaleForm({
  sellers,
  productSuggestions,
  initialSale,
  onSubmit,
  onCancel,
  onGoToSellers,
}: SaleFormProps) {
  const activeSellers = useMemo(
    () => sellers.filter((s) => s.status === 'ativo'),
    [sellers]
  );

  const selectableSellers = useMemo(() => {
    if (!initialSale) return activeSellers;
    const existsInActive = activeSellers.some((s) => s.id === initialSale.sellerId);
    if (existsInActive) return activeSellers;
    const originalSeller = sellers.find((s) => s.id === initialSale.sellerId);
    if (originalSeller) return [...activeSellers, originalSeller];
    return activeSellers;
  }, [activeSellers, initialSale, sellers]);

  const [date, setDate] = useState<string>(initialSale?.date ?? getTodayISO());
  const [productName, setProductName] = useState<string>(
    initialSale?.productName ?? ''
  );
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [quantity, setQuantity] = useState<number>(initialSale?.quantity ?? 1);

  const [priceInputMode, setPriceInputMode] = useState<PriceInputMode>('unit');
  const [priceRaw, setPriceRaw] = useState<string>(
    initialSale ? numberToInputBR(initialSale.unitPrice) : ''
  );

  const [discountMode, setDiscountMode] = useState<DiscountMode>(
    initialSale?.discountMode ?? 'currency'
  );
  const [discountRaw, setDiscountRaw] = useState<string>(() => {
    if (!initialSale || initialSale.discountInput <= 0) return '';
    if (initialSale.discountMode === 'percent') {
      return String(initialSale.discountInput).replace('.', ',');
    }
    return numberToInputBR(initialSale.discountInput);
  });

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialSale?.paymentMethod ?? 'Pix'
  );

  const [sellerId, setSellerId] = useState<string>(() => {
    if (initialSale?.sellerId) return initialSale.sellerId;
    return activeSellers[0]?.id ?? '';
  });

  const [notes, setNotes] = useState<string>(initialSale?.notes ?? '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const parsedPriceInput = parseDecimalBR(priceRaw);
  const effectiveUnitPrice =
    priceInputMode === 'unit'
      ? parsedPriceInput
      : quantity > 0
        ? roundCurrency(parsedPriceInput / quantity)
        : 0;

  const parsedDiscountInput =
    discountMode === 'percent'
      ? Math.min(100, Math.max(0, parseDecimalBR(discountRaw)))
      : parseDecimalBR(discountRaw);

  const preview = calculateSalePreview({
    quantity,
    unitPrice: effectiveUnitPrice,
    discountMode,
    discountInput: parsedDiscountInput,
  });

  const filteredSuggestions = useMemo(() => {
    const query = productName.trim().toLocaleLowerCase('pt-BR');
    if (!query) return productSuggestions.slice(0, 6);
    return productSuggestions
      .filter((item) => item.name.toLocaleLowerCase('pt-BR').includes(query))
      .slice(0, 6);
  }, [productName, productSuggestions]);

  const topShortcuts = useMemo(
    () => productSuggestions.slice(0, 4),
    [productSuggestions]
  );

  const selectedSeller =
    selectableSellers.find((s) => s.id === sellerId) ??
    (initialSale && initialSale.sellerId === sellerId
      ? { id: initialSale.sellerId, name: initialSale.sellerName, status: 'inativo' as const }
      : undefined);

  const handleSelectProductSuggestion = (item: ProductSuggestionItem) => {
    setProductName(item.name);
    setPriceInputMode('unit');
    if (item.lastUnitPrice > 0) {
      setPriceRaw(numberToInputBR(item.lastUnitPrice));
    }
    setShowSuggestions(false);
    if (errorMsg) setErrorMsg(null);
  };

  const handlePriceInputChange = (val: string) => {
    setPriceRaw(formatCurrencyInputFromDigits(val));
    if (errorMsg) setErrorMsg(null);
  };

  const handlePriceModeSwitch = (nextMode: PriceInputMode) => {
    if (nextMode === priceInputMode) return;
    if (nextMode === 'gross') {
      const currentGross = roundCurrency(parsedPriceInput * quantity);
      setPriceRaw(numberToInputBR(currentGross));
    } else {
      const currentUnit = quantity > 0 ? roundCurrency(parsedPriceInput / quantity) : 0;
      setPriceRaw(numberToInputBR(currentUnit));
    }
    setPriceInputMode(nextMode);
  };

  const handleDiscountModeSwitch = (nextMode: DiscountMode) => {
    if (nextMode === discountMode) return;
    setDiscountMode(nextMode);
    setDiscountRaw('');
  };

  const handleDiscountChange = (val: string) => {
    if (discountMode === 'currency') {
      setDiscountRaw(formatCurrencyInputFromDigits(val));
    } else {
      const cleaned = val.replace(/[^\d.,]/g, '');
      setDiscountRaw(cleaned);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!date) {
      setErrorMsg('Informe a data da venda.');
      return;
    }
    if (!productName.trim()) {
      setErrorMsg('Informe o nome do produto.');
      return;
    }
    if (quantity < 1) {
      setErrorMsg('A quantidade mínima é 1 unidade.');
      return;
    }
    if (preview.grossTotal <= 0) {
      setErrorMsg('Informe um valor válido maior que R$ 0,00.');
      return;
    }
    if (!sellerId || !selectedSeller) {
      setErrorMsg('Selecione um vendedor ativo para registrar a comissão.');
      return;
    }

    onSubmit({
      date,
      productName: productName.trim(),
      quantity: preview.quantity,
      unitPrice: preview.unitPrice,
      grossTotal: preview.grossTotal,
      discountMode,
      discountInput: parsedDiscountInput,
      discountAmount: preview.discountAmount,
      finalTotal: preview.finalTotal,
      paymentMethod,
      sellerId: selectedSeller.id,
      sellerName: selectedSeller.name,
      commissionRate: COMMISSION_RATE,
      commissionAmount: preview.commissionAmount,
      notes: notes.trim() || undefined,
    });

    if (!initialSale) {
      setProductName('');
      setQuantity(1);
      setPriceRaw('');
      setDiscountRaw('');
      setNotes('');
      setErrorMsg(null);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Left 2 Columns: POS Form Fields */}
      <div className="lg:col-span-2 bg-[#13161C] border border-zinc-800/80 rounded-xl p-5 sm:p-6 space-y-5">
        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2.5 p-3.5 rounded-lg bg-red-950/50 border border-red-800/70 text-sm text-red-200"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {activeSellers.length === 0 && !initialSale && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-amber-950/35 border border-amber-800/60 text-sm text-amber-200">
            <div>
              <p className="font-medium">Nenhum vendedor ativo encontrado.</p>
              <p className="text-xs text-amber-300/80 mt-0.5">
                Cadastre ou ative um vendedor para liberar o lançamento de vendas.
              </p>
            </div>
            {onGoToSellers && (
              <button
                type="button"
                onClick={onGoToSellers}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Ir para Vendedores</span>
              </button>
            )}
          </div>
        )}

        {/* Quick Product Shortcuts */}
        {!initialSale && topShortcuts.length > 0 && (
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-2">
              <Zap className="w-3.5 h-3.5 text-[#44D62C]" />
              <span>Atalhos rápidos (preenche produto e último preço)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {topShortcuts.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => handleSelectProductSuggestion(item)}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#191D25] border border-zinc-800 hover:border-[#44D62C]/60 text-left transition-colors"
                >
                  <span className="text-xs font-medium text-zinc-200 truncate">
                    {item.name}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#44D62C] shrink-0">
                    {formatBRL(item.lastUnitPrice)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Row 1: Date & Seller */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="sale-date"
              className="block text-xs font-medium text-zinc-300 mb-1.5"
            >
              Data da venda <span className="text-zinc-500">({formatDateBR(date)})</span>
            </label>
            <input
              id="sale-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg bg-[#191D25] border border-zinc-800 text-sm font-mono tabular-nums text-zinc-100 focus:outline-none focus:border-[#44D62C] focus:ring-1 focus:ring-[#44D62C]"
            />
          </div>

          <div>
            <label
              htmlFor="sale-seller"
              className="block text-xs font-medium text-zinc-300 mb-1.5"
            >
              Vendedor (comissão 5%)
            </label>
            <select
              id="sale-seller"
              required
              value={sellerId}
              onChange={(e) => {
                setSellerId(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              className="w-full h-11 px-3.5 rounded-lg bg-[#191D25] border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-[#44D62C] focus:ring-1 focus:ring-[#44D62C]"
            >
              {selectableSellers.length === 0 ? (
                <option value="">Nenhum vendedor ativo</option>
              ) : (
                selectableSellers.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#13161C]">
                    {s.name}
                    {s.status === 'inativo' ? ' (Inativo)' : ''}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Row 2: Product Name with Autocomplete + Last Price */}
        <div className="relative">
          <label
            htmlFor="sale-product"
            className="block text-xs font-medium text-zinc-300 mb-1.5"
          >
            Nome do produto
          </label>
          <input
            id="sale-product"
            type="text"
            required
            autoComplete="off"
            placeholder="Ex.: Whey Protein Isolado 900g, Creatina 300g..."
            value={productName}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
            onChange={(e) => {
              setProductName(e.target.value);
              setShowSuggestions(true);
              if (errorMsg) setErrorMsg(null);
            }}
            className="w-full h-11 px-3.5 rounded-lg bg-[#191D25] border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#44D62C] focus:ring-1 focus:ring-[#44D62C]"
          />

          {showSuggestions && filteredSuggestions.length > 0 && (
            <div className="absolute z-30 left-0 right-0 mt-1.5 bg-[#191D25] border border-zinc-700 rounded-lg shadow-xl overflow-hidden">
              <div className="px-3 py-1.5 text-[11px] font-medium text-zinc-400 border-b border-zinc-800 flex items-center justify-between">
                <span>Sugestões de produtos recentes</span>
                <span>Último preço</span>
              </div>
              <ul className="max-h-48 overflow-y-auto divide-y divide-zinc-800/60">
                {filteredSuggestions.map((suggestion) => (
                  <li key={suggestion.name}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectProductSuggestion(suggestion);
                      }}
                      className="w-full flex items-center justify-between gap-3 text-left px-3.5 py-2.5 text-sm text-zinc-200 hover:bg-[#44D62C]/12 hover:text-[#44D62C] transition-colors"
                    >
                      <span className="truncate">{suggestion.name}</span>
                      <span className="font-mono tabular-nums text-xs text-zinc-400 shrink-0">
                        {formatBRL(suggestion.lastUnitPrice)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Row 3: Quantity, Price & Discount */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Quantity */}
          <div>
            <label
              htmlFor="sale-qty"
              className="block text-xs font-medium text-zinc-300 mb-1.5"
            >
              Quantidade
            </label>
            <div className="flex items-center h-11 rounded-lg bg-[#191D25] border border-zinc-800 overflow-hidden">
              <button
                type="button"
                aria-label="Diminuir quantidade"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-11 h-full flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                id="sale-qty"
                type="number"
                min={1}
                step={1}
                required
                value={quantity}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  setQuantity(Number.isFinite(val) && val >= 1 ? val : 1);
                }}
                className="w-full h-full bg-transparent text-center text-sm font-mono tabular-nums font-medium text-zinc-100 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Aumentar quantidade"
                onClick={() => setQuantity((q) => q + 1)}
                className="w-11 h-full flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Unit or Gross Value (R$) */}
          <div>
            <div className="flex items-center justify-between mb-1.5 gap-2">
              <label
                htmlFor="sale-price"
                className="text-xs font-medium text-zinc-300 whitespace-nowrap"
              >
                {priceInputMode === 'unit' ? 'Valor Unitário' : 'Total Bruto'}
              </label>
              <div className="inline-flex rounded-md bg-[#191D25] border border-zinc-800 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => handlePriceModeSwitch('unit')}
                  className={`px-1.5 py-0.5 rounded transition-colors whitespace-nowrap ${
                    priceInputMode === 'unit'
                      ? 'bg-zinc-700 text-white font-medium'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Unit.
                </button>
                <button
                  type="button"
                  onClick={() => handlePriceModeSwitch('gross')}
                  className={`px-1.5 py-0.5 rounded transition-colors whitespace-nowrap ${
                    priceInputMode === 'gross'
                      ? 'bg-zinc-700 text-white font-medium'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Bruto
                </button>
              </div>
            </div>
            <div className="relative flex items-center h-11 rounded-lg bg-[#191D25] border border-zinc-800 focus-within:border-[#44D62C] focus-within:ring-1 focus-within:ring-[#44D62C]">
              <span className="pl-3.5 pr-1.5 text-xs font-mono text-zinc-400 select-none">
                R$
              </span>
              <input
                id="sale-price"
                type="text"
                inputMode="numeric"
                required
                placeholder="0,00"
                value={priceRaw}
                onChange={(e) => handlePriceInputChange(e.target.value)}
                className="w-full h-full pr-3.5 bg-transparent text-sm font-mono tabular-nums text-zinc-100 placeholder:text-zinc-600 focus:outline-none text-right"
              />
            </div>
          </div>

          {/* Discount (R$ or %) */}
          <div>
            <div className="flex items-center justify-between mb-1.5 gap-2">
              <label
                htmlFor="sale-discount"
                className="text-xs font-medium text-zinc-300 whitespace-nowrap"
              >
                Desconto
              </label>
              <div className="inline-flex rounded-md bg-[#191D25] border border-zinc-800 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleDiscountModeSwitch('currency')}
                  className={`px-1.5 py-0.5 rounded transition-colors whitespace-nowrap ${
                    discountMode === 'currency'
                      ? 'bg-zinc-700 text-white font-medium'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  R$
                </button>
                <button
                  type="button"
                  onClick={() => handleDiscountModeSwitch('percent')}
                  className={`px-1.5 py-0.5 rounded transition-colors whitespace-nowrap ${
                    discountMode === 'percent'
                      ? 'bg-zinc-700 text-white font-medium'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  %
                </button>
              </div>
            </div>
            <div className="relative flex items-center h-11 rounded-lg bg-[#191D25] border border-zinc-800 focus-within:border-[#44D62C] focus-within:ring-1 focus-within:ring-[#44D62C]">
              <span className="pl-3.5 pr-1.5 text-xs font-mono text-zinc-400 select-none">
                {discountMode === 'currency' ? 'R$' : '%'}
              </span>
              <input
                id="sale-discount"
                type="text"
                inputMode="decimal"
                placeholder={discountMode === 'currency' ? '0,00' : '0'}
                value={discountRaw}
                onChange={(e) => handleDiscountChange(e.target.value)}
                className="w-full h-full pr-3.5 bg-transparent text-sm font-mono tabular-nums text-zinc-100 placeholder:text-zinc-600 focus:outline-none text-right"
              />
            </div>
          </div>
        </div>

        {/* Row 4: Payment Method */}
        <div>
          <span className="block text-xs font-medium text-zinc-300 mb-2">
            Forma de pagamento
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {PAYMENT_METHODS.map((method) => {
              const isSelected = paymentMethod === method;
              return (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`min-h-[44px] px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors text-center whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#44D62C]/14 border-[#44D62C] text-[#44D62C]'
                      : 'bg-[#191D25] border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                  }`}
                >
                  {method}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 5: Optional Observation */}
        <div>
          <label
            htmlFor="sale-notes"
            className="block text-xs font-medium text-zinc-300 mb-1.5"
          >
            Observação <span className="text-zinc-500">(opcional)</span>
          </label>
          <input
            id="sale-notes"
            type="text"
            maxLength={120}
            placeholder="Ex.: Cliente João, parcelado em 3x, entrega motoboy..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full h-10 px-3.5 rounded-lg bg-[#191D25] border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#44D62C] focus:ring-1 focus:ring-[#44D62C]"
          />
        </div>
      </div>

      {/* Right Column: Live Calculation Summary */}
      <aside className="bg-[#13161C] border border-zinc-800/80 rounded-xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Resumo da Venda
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Conferência em tempo real antes de salvar
          </p>
        </div>

        <dl className="space-y-3 text-sm border-t border-b border-zinc-800/80 py-4">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-zinc-400">Valor unitário</dt>
            <dd className="font-mono tabular-nums text-zinc-200">
              {formatBRL(preview.unitPrice)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3">
            <dt className="text-zinc-400">
              Subtotal bruto ({preview.quantity}x)
            </dt>
            <dd className="font-mono tabular-nums text-zinc-200">
              {formatBRL(preview.grossTotal)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3">
            <dt className="text-zinc-400">
              Desconto{' '}
              {discountMode === 'percent' && parsedDiscountInput > 0
                ? `(${parsedDiscountInput.toFixed(1).replace('.', ',')}%)`
                : ''}
            </dt>
            <dd className="font-mono tabular-nums text-amber-400">
              {preview.discountAmount > 0
                ? `- ${formatBRL(preview.discountAmount)}`
                : 'R$ 0,00'}
            </dd>
          </div>

          <div className="pt-3 border-t border-zinc-800/80 flex items-baseline justify-between gap-3">
            <dt className="font-semibold text-zinc-100">Valor Final</dt>
            <dd className="text-2xl font-bold font-mono tabular-nums text-[#44D62C]">
              {formatBRL(preview.finalTotal)}
            </dd>
          </div>
        </dl>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Vendedor selecionado</span>
            <span className="text-zinc-200 font-medium truncate max-w-[160px]">
              {selectedSeller?.name ?? 'Não selecionado'}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-zinc-400">Comissão gerada (5%)</span>
            <span className="font-mono tabular-nums font-semibold text-zinc-100">
              {formatBRL(preview.commissionAmount)}
            </span>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="submit"
            disabled={selectableSellers.length === 0}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44D62C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#13161C]"
          >
            <Check className="w-4 h-4" />
            <span>{initialSale ? 'Salvar Alterações' : 'Registrar Venda'}</span>
          </button>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-medium text-zinc-300 bg-[#191D25] border border-zinc-800 hover:bg-zinc-800 transition-colors"
            >
              Cancelar
            </button>
          )}
        </div>
      </aside>
    </form>
  );
}
