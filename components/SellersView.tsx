'use client';

import React, { useState } from 'react';
import {
  UserPlus,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  PauseCircle,
  Users,
} from 'lucide-react';
import {
  PeriodFilter,
  Sale,
  Seller,
  SellerStatus,
} from '@/types/finance';
import { formatBRL, getPeriodLabel, roundCurrency } from '@/lib/format';

interface SellersViewProps {
  sellers: Seller[];
  periodSales: Sale[];
  period: PeriodFilter;
  onAddSeller: (name: string, status: SellerStatus) => void;
  onUpdateSeller: (id: string, name: string, status: SellerStatus) => void;
  onDeleteSeller: (id: string) => void;
}

export default function SellersView({
  sellers,
  periodSales,
  period,
  onAddSeller,
  onUpdateSeller,
  onDeleteSeller,
}: SellersViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSeller, setEditingSeller] = useState<Seller | null>(null);
  const [deletingSeller, setDeletingSeller] = useState<Seller | null>(null);

  const [nameInput, setNameInput] = useState('');
  const [statusInput, setStatusInput] = useState<SellerStatus>('ativo');
  const [formError, setFormError] = useState<string | null>(null);

  const periodLabel = getPeriodLabel(period.month, period.year);

  const openCreateModal = () => {
    setEditingSeller(null);
    setNameInput('');
    setStatusInput('ativo');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (seller: Seller) => {
    setEditingSeller(seller);
    setNameInput(seller.name);
    setStatusInput(seller.status);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setFormError('Informe o nome completo do vendedor.');
      return;
    }

    if (editingSeller) {
      onUpdateSeller(editingSeller.id, trimmed, statusInput);
    } else {
      onAddSeller(trimmed, statusInput);
    }
    setModalOpen(false);
  };

  const getSellerPeriodStats = (sellerId: string) => {
    const sales = periodSales.filter((s) => s.sellerId === sellerId);
    const totalSold = roundCurrency(
      sales.reduce((acc, s) => acc + s.finalTotal, 0)
    );
    const commission = roundCurrency(
      sales.reduce((acc, s) => acc + s.commissionAmount, 0)
    );
    return { count: sales.length, totalSold, commission };
  };

  const activeCount = sellers.filter((s) => s.status === 'ativo').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100 text-balance">
            Cadastro e Gestão de Vendedores
          </h1>
          <p className="text-sm text-zinc-400 mt-0.5">
            Comissão fixa padrão de <span className="font-mono text-zinc-200 font-medium">5%</span> sobre o valor líquido
            <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {activeCount} {activeCount === 1 ? 'ativo' : 'ativos'} de {sellers.length}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44D62C]"
        >
          <UserPlus className="w-4 h-4" />
          <span>Novo Vendedor</span>
        </button>
      </div>

      {/* Sellers Table */}
      <div className="bg-[#13161C] border border-zinc-800/80 rounded-xl overflow-hidden">
        {sellers.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
            <p className="text-sm font-medium text-zinc-200">
              Nenhum vendedor cadastrado
            </p>
            <p className="text-xs text-zinc-400 mt-1">
              Cadastre os vendedores da Fiber Shop Suplementos para registrar vendas e calcular comissões.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>Cadastrar Primeiro Vendedor</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800/80 text-[12px] font-medium text-zinc-400 bg-[#161A22]">
                  <th className="py-3 px-5">Nome Completo</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Taxa</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    Vendas ({periodLabel})
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Total Vendido</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Comissão (5%)</th>
                  <th className="py-3 px-5 text-right whitespace-nowrap">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-sm">
                {sellers.map((seller) => {
                  const stats = getSellerPeriodStats(seller.id);
                  const isActive = seller.status === 'ativo';
                  return (
                    <tr key={seller.id} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="py-3.5 px-5 font-medium text-zinc-100">
                        {seller.name}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSeller(
                              seller.id,
                              seller.name,
                              isActive ? 'inativo' : 'ativo'
                            )
                          }
                          title="Clique para alternar status"
                          className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                            isActive
                              ? 'text-[#44D62C] hover:text-[#68E354]'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {isActive ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <PauseCircle className="w-3.5 h-3.5" />
                          )}
                          <span>{isActive ? 'Ativo' : 'Inativo'}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-300">
                        5,0%
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-300">
                        {stats.count}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-200 whitespace-nowrap">
                        {formatBRL(stats.totalSold)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#44D62C] whitespace-nowrap">
                        {formatBRL(stats.commission)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(seller)}
                            aria-label={`Editar ${seller.name}`}
                            title="Editar vendedor"
                            className="h-8 w-8 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingSeller(seller)}
                            aria-label={`Excluir ${seller.name}`}
                            title="Excluir vendedor"
                            className="h-8 w-8 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-red-400 hover:bg-red-950/40 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Seller Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="seller-modal-title"
        >
          <div className="w-full max-w-md bg-[#13161C] border border-zinc-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
              <h2 id="seller-modal-title" className="text-lg font-semibold text-zinc-100">
                {editingSeller ? 'Editar Vendedor' : 'Novo Vendedor'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fechar"
                className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5">
              {formError && (
                <p className="text-xs text-red-400 bg-red-950/40 border border-red-900/60 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}

              <div>
                <label
                  htmlFor="seller-name"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Nome completo
                </label>
                <input
                  id="seller-name"
                  type="text"
                  required
                  autoFocus
                  placeholder="Ex.: Fernanda Lima"
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#191D25] border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#44D62C] focus:ring-1 focus:ring-[#44D62C]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-zinc-300 mb-2">
                  Status do vendedor
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStatusInput('ativo')}
                    className={`min-h-[44px] px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                      statusInput === 'ativo'
                        ? 'bg-[#44D62C]/14 border-[#44D62C] text-[#44D62C]'
                        : 'bg-[#191D25] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    Ativo
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusInput('inativo')}
                    className={`min-h-[44px] px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                      statusInput === 'inativo'
                        ? 'bg-zinc-700/40 border-zinc-500 text-zinc-100'
                        : 'bg-[#191D25] border-zinc-800 text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    Inativo
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between py-2.5 px-3.5 rounded-lg bg-[#191D25] border border-zinc-800/80 text-xs">
                <span className="text-zinc-400">Taxa de comissão aplicada</span>
                <span className="font-mono tabular-nums font-semibold text-[#44D62C]">
                  5,0% (fixa)
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-lg text-sm font-medium text-zinc-300 bg-[#191D25] border border-zinc-800 hover:bg-zinc-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#44D62C] text-zinc-950 hover:bg-[#3BC425] transition-colors"
                >
                  {editingSeller ? 'Salvar Alterações' : 'Cadastrar Vendedor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Seller Confirmation Modal */}
      {deletingSeller && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-seller-title"
        >
          <div className="w-full max-w-md bg-[#13161C] border border-zinc-800 rounded-xl p-6 shadow-2xl">
            <h2 id="delete-seller-title" className="text-lg font-semibold text-zinc-100">
              Excluir vendedor?
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Tem certeza que deseja excluir{' '}
              <span className="text-zinc-100 font-medium">{deletingSeller.name}</span>?
              Vendas já registradas anteriormente manterão o nome no histórico para preservar os
              fechamentos mensais.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingSeller(null)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-300 bg-[#191D25] border border-zinc-800 hover:bg-zinc-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSeller(deletingSeller.id);
                  setDeletingSeller(null);
                }}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 text-white hover:bg-red-500 transition-colors"
              >
                Excluir Vendedor
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
