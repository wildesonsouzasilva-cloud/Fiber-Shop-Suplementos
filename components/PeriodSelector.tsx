'use client';

import React from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { PeriodFilter } from '@/types/finance';
import { MONTH_NAMES_PT, getCurrentYearMonth } from '@/lib/format';

interface PeriodSelectorProps {
  period: PeriodFilter;
  onChange: (next: PeriodFilter) => void;
}

export default function PeriodSelector({ period, onChange }: PeriodSelectorProps) {
  const current = getCurrentYearMonth();
  const baseYear = current.year;
  const yearOptions = Array.from({ length: 7 }, (_, i) => baseYear - 4 + i);
  if (!yearOptions.includes(period.year)) {
    yearOptions.push(period.year);
    yearOptions.sort((a, b) => a - b);
  }

  const handlePrevMonth = () => {
    if (period.month === 1) {
      onChange({ month: 12, year: period.year - 1 });
    } else {
      onChange({ month: period.month - 1, year: period.year });
    }
  };

  const handleNextMonth = () => {
    if (period.month === 12) {
      onChange({ month: 1, year: period.year + 1 });
    } else {
      onChange({ month: period.month + 1, year: period.year });
    }
  };

  const isCurrentPeriod =
    period.month === current.month && period.year === current.year;

  return (
    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
      <div className="flex items-center bg-[#191D25] border border-zinc-800 rounded-lg p-1">
        <button
          type="button"
          onClick={handlePrevMonth}
          aria-label="Mês anterior"
          className="h-8 w-8 flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44D62C]"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 px-2">
          <Calendar className="w-3.5 h-3.5 text-[#44D62C] shrink-0 hidden sm:block" />
          <select
            aria-label="Selecionar mês"
            value={period.month}
            onChange={(e) =>
              onChange({ ...period, month: Number(e.target.value) })
            }
            className="bg-transparent text-sm font-medium text-zinc-100 focus:outline-none cursor-pointer pr-1"
          >
            {MONTH_NAMES_PT.map((name, index) => (
              <option key={name} value={index + 1} className="bg-[#13161C] text-zinc-100">
                {name}
              </option>
            ))}
          </select>

          <span className="text-zinc-600 select-none">/</span>

          <select
            aria-label="Selecionar ano"
            value={period.year}
            onChange={(e) =>
              onChange({ ...period, year: Number(e.target.value) })
            }
            className="bg-transparent text-sm font-mono tabular-nums font-medium text-zinc-100 focus:outline-none cursor-pointer"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr} className="bg-[#13161C] text-zinc-100">
                {yr}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          aria-label="Próximo mês"
          className="h-8 w-8 flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#44D62C]"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {!isCurrentPeriod && (
        <button
          type="button"
          onClick={() => onChange(current)}
          className="px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white bg-[#191D25] border border-zinc-800 rounded-lg hover:border-zinc-700 transition-colors whitespace-nowrap shrink-0"
        >
          Mês Atual
        </button>
      )}
    </div>
  );
}
