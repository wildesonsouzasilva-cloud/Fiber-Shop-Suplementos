import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CommissionPayoutsMap,
  PeriodFilter,
  Sale,
  SellerCommissionSummary,
} from '@/types/finance';
import { PeriodKPIs, getPeriodKey } from '@/lib/finance-utils';
import {
  formatBRL,
  formatDateBR,
  formatDateTimeNowBR,
  getPeriodLabel,
  roundCurrency,
} from '@/lib/format';

interface LogoData {
  dataUrl: string;
  aspectRatio: number;
}

async function loadBrandLogo(): Promise<LogoData | null> {
  if (typeof window === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 600;
        canvas.height = img.naturalHeight || 200;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          aspectRatio: canvas.width / Math.max(1, canvas.height),
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = '/assets/aistudio/FIBER_SHOP_LOGOTIPO_PNG_04_3120d6c4.png';
  });
}

function drawPDFHeader(params: {
  doc: jsPDF;
  logo: LogoData | null;
  subtitle: string;
  metaLine: string;
  margin: number;
}) {
  const { doc, logo, subtitle, metaLine, margin } = params;
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(17, 20, 26);
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setFillColor(68, 214, 44);
  doc.rect(0, 0, pageWidth, 2.2, 'F');

  let textStartX = margin;
  if (logo) {
    const boxH = 18;
    const boxW = Math.min(48, boxH * logo.aspectRatio + 4);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, 8, boxW, boxH, 2, 2, 'F');
    const imgH = boxH - 4;
    const imgW = imgH * logo.aspectRatio;
    const imgX = margin + (boxW - imgW) / 2;
    doc.addImage(logo.dataUrl, 'PNG', imgX, 10, imgW, imgH);
    textStartX = margin + boxW + 6;
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('Fiber Shop Suplementos', textStartX, 14.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(196, 204, 214);
  doc.text(subtitle, textStartX, 20.5);
  doc.text(metaLine, textStartX, 26);
}

export async function generateMonthlyReportPDF(params: {
  period: PeriodFilter;
  kpis: PeriodKPIs;
  sellerSummaries: SellerCommissionSummary[];
  sales: Sale[];
  payouts?: CommissionPayoutsMap;
  storeGoal?: number;
}): Promise<void> {
  const { period, kpis, sellerSummaries, sales, payouts = {}, storeGoal = 0 } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const periodKey = getPeriodKey(period);
  const periodLabel = getPeriodLabel(period.month, period.year);
  const emissionText = formatDateTimeNowBR();
  const logo = await loadBrandLogo();

  drawPDFHeader({
    doc,
    logo,
    subtitle: 'Relatório Financeiro Mensal — Fluxo de Caixa e Comissões (5%)',
    metaLine: `Referência: ${periodLabel}   |   Emissão: ${emissionText}`,
    margin,
  });

  // Section 1: KPI Summary Cards
  let cursorY = 42;
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Resumo Financeiro do Período', margin, cursorY);

  if (storeGoal > 0) {
    const pct = ((kpis.netRevenue / storeGoal) * 100).toFixed(1).replace('.', ',');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Meta do mês: ${formatBRL(storeGoal)} (${pct}% atingido)`,
      pageWidth - margin,
      cursorY,
      { align: 'right' }
    );
  }

  cursorY += 4;
  const cardGap = 4;
  const cardWidth = (contentWidth - cardGap * 3) / 4;
  const cardHeight = 20;

  const kpiCards = [
    {
      label: 'Faturamento Líquido',
      value: formatBRL(kpis.netRevenue),
      highlight: true,
    },
    {
      label: 'Número de Vendas',
      value: `${kpis.salesCount} ${kpis.salesCount === 1 ? 'venda' : 'vendas'}`,
      highlight: false,
    },
    {
      label: 'Descontos Concedidos',
      value: formatBRL(kpis.totalDiscounts),
      highlight: false,
    },
    {
      label: 'Comissões Totais (5%)',
      value: formatBRL(kpis.totalCommissions),
      highlight: false,
    },
  ];

  kpiCards.forEach((card, idx) => {
    const x = margin + idx * (cardWidth + cardGap);
    if (card.highlight) {
      doc.setFillColor(240, 253, 244);
      doc.setDrawColor(68, 214, 44);
    } else {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
    }
    doc.roundedRect(x, cursorY, cardWidth, cardHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 3.5, cursorY + 7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(
      card.highlight ? 22 : 15,
      card.highlight ? 128 : 23,
      card.highlight ? 61 : 42
    );
    doc.text(card.value, x + 3.5, cursorY + 14.8);
  });

  cursorY += cardHeight + 10;

  // Section 2: Seller Commission Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('Apuração de Comissões por Vendedor (Taxa Fixa 5%)', margin, cursorY);

  const sellersWithSalesOrActive = sellerSummaries.filter(
    (s) => s.salesCount > 0 || s.status === 'ativo'
  );

  autoTable(doc, {
    startY: cursorY + 3,
    margin: { left: margin, right: margin },
    head: [['Vendedor', 'Qtd. Vendas', 'Total Vendido', 'Comissão (5%)', 'Acerto']],
    body:
      sellersWithSalesOrActive.length > 0
        ? sellersWithSalesOrActive.map((s) => {
            const payout = payouts[`${periodKey}::${s.sellerId}`];
            const payoutLabel =
              s.commissionTotal <= 0
                ? 'Sem saldo'
                : payout?.paid
                  ? `Pago (${payout.paidAt ? formatDateBR(payout.paidAt) : 'OK'})`
                  : 'Pendente';
            return [
              s.sellerName,
              String(s.salesCount),
              formatBRL(s.totalSold),
              formatBRL(s.commissionTotal),
              payoutLabel,
            ];
          })
        : [['Nenhum vendedor registrado no período', '0', 'R$ 0,00', 'R$ 0,00', '—']],
    foot: [
      [
        'Total Geral',
        String(kpis.salesCount),
        formatBRL(kpis.netRevenue),
        formatBRL(kpis.totalCommissions),
        '',
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [24, 28, 36],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 2.6,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    columnStyles: {
      1: { halign: 'right', cellWidth: 24 },
      2: { halign: 'right', cellWidth: 32 },
      3: { halign: 'right', cellWidth: 32, fontStyle: 'bold' },
      4: { halign: 'center', cellWidth: 34 },
    },
  });

  const docWithTable = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  const afterSellerY = docWithTable.lastAutoTable?.finalY ?? cursorY + 35;

  // Section 3: Complete Sales Table
  let salesTitleY = afterSellerY + 10;
  if (salesTitleY > pageHeight - 40) {
    doc.addPage();
    salesTitleY = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('Detalhamento Completo de Vendas do Período', margin, salesTitleY);

  autoTable(doc, {
    startY: salesTitleY + 3,
    margin: { left: margin, right: margin },
    head: [
      [
        'Data',
        'Produto',
        'Qtd',
        'Original',
        'Desconto',
        'Valor Final',
        'Pagamento',
        'Vendedor',
        'Comissão',
      ],
    ],
    body:
      sales.length > 0
        ? sales.map((sale) => [
            formatDateBR(sale.date),
            sale.notes ? `${sale.productName}\n(${sale.notes})` : sale.productName,
            String(sale.quantity),
            formatBRL(sale.grossTotal),
            sale.discountAmount > 0 ? `- ${formatBRL(sale.discountAmount)}` : 'R$ 0,00',
            formatBRL(sale.finalTotal),
            sale.paymentMethod,
            sale.sellerName,
            formatBRL(sale.commissionAmount),
          ])
        : [
            [
              '—',
              'Nenhuma venda registrada neste período',
              '0',
              'R$ 0,00',
              'R$ 0,00',
              'R$ 0,00',
              '—',
              '—',
              'R$ 0,00',
            ],
          ],
    foot:
      sales.length > 0
        ? [
            [
              'Totais',
              `${sales.length} ${sales.length === 1 ? 'venda' : 'vendas'}`,
              String(sales.reduce((acc, s) => acc + s.quantity, 0)),
              formatBRL(kpis.grossRevenue),
              `- ${formatBRL(kpis.totalDiscounts)}`,
              formatBRL(kpis.netRevenue),
              '',
              '',
              formatBRL(kpis.totalCommissions),
            ],
          ]
        : undefined,
    theme: 'striped',
    headStyles: {
      fillColor: [24, 28, 36],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    styles: {
      fontSize: 7.5,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      overflow: 'linebreak',
    },
    columnStyles: {
      0: { cellWidth: 19 },
      1: { cellWidth: 37 },
      2: { halign: 'right', cellWidth: 10 },
      3: { halign: 'right', cellWidth: 21 },
      4: { halign: 'right', cellWidth: 21 },
      5: { halign: 'right', cellWidth: 22, fontStyle: 'bold' },
      6: { cellWidth: 22 },
      7: { cellWidth: 24 },
      8: { halign: 'right', cellWidth: 20 },
    },
  });

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 145);
    doc.text(
      `Fiber Shop Suplementos · Controle Financeiro Mensal (${periodLabel})`,
      margin,
      pageHeight - 8
    );
    doc.text(
      `Página ${i} de ${totalPages}`,
      pageWidth - margin,
      pageHeight - 8,
      { align: 'right' }
    );
  }

  const mm = String(period.month).padStart(2, '0');
  doc.save(`FiberShop_Relatorio_${mm}_${period.year}.pdf`);
}

export async function generateSellerStatementPDF(params: {
  period: PeriodFilter;
  sellerSummary: SellerCommissionSummary;
  sellerSales: Sale[];
  payout?: { paid: boolean; paidAt: string | null };
}): Promise<void> {
  const { period, sellerSummary, sellerSales, payout } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const periodLabel = getPeriodLabel(period.month, period.year);
  const emissionText = formatDateTimeNowBR();
  const logo = await loadBrandLogo();

  drawPDFHeader({
    doc,
    logo,
    subtitle: `Extrato Individual de Comissão (5%) — ${sellerSummary.sellerName}`,
    metaLine: `Referência: ${periodLabel}   |   Emissão: ${emissionText}`,
    margin,
  });

  let cursorY = 42;
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Resumo do Vendedor no Período', margin, cursorY);

  const payoutStatusText =
    sellerSummary.commissionTotal <= 0
      ? 'Sem comissão a pagar'
      : payout?.paid
        ? `Pago em ${payout.paidAt ? formatDateBR(payout.paidAt) : '—'}`
        : 'Pagamento pendente';

  cursorY += 4;
  const cardGap = 4;
  const cardWidth = (contentWidth - cardGap * 3) / 4;
  const cardHeight = 20;

  const cards = [
    { label: 'Vendas Realizadas', value: `${sellerSummary.salesCount}`, highlight: false },
    { label: 'Total Vendido', value: formatBRL(sellerSummary.totalSold), highlight: false },
    {
      label: 'Comissão (5%)',
      value: formatBRL(sellerSummary.commissionTotal),
      highlight: true,
    },
    { label: 'Status do Acerto', value: payoutStatusText, highlight: false },
  ];

  cards.forEach((card, idx) => {
    const x = margin + idx * (cardWidth + cardGap);
    if (card.highlight) {
      doc.setFillColor(240, 253, 244);
      doc.setDrawColor(68, 214, 44);
    } else {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
    }
    doc.roundedRect(x, cursorY, cardWidth, cardHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 3.5, cursorY + 7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(idx === 3 ? 8.8 : 10.5);
    doc.setTextColor(
      card.highlight ? 22 : 15,
      card.highlight ? 128 : 23,
      card.highlight ? 61 : 42
    );
    doc.text(card.value, x + 3.5, cursorY + 14.8);
  });

  cursorY += cardHeight + 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('Vendas Comissionadas no Período', margin, cursorY);

  const totalGross = roundCurrency(
    sellerSales.reduce((acc, s) => acc + s.grossTotal, 0)
  );
  const totalDiscount = roundCurrency(
    sellerSales.reduce((acc, s) => acc + s.discountAmount, 0)
  );

  autoTable(doc, {
    startY: cursorY + 3,
    margin: { left: margin, right: margin },
    head: [
      ['Data', 'Produto', 'Qtd', 'Original', 'Desconto', 'Valor Final', 'Pagamento', 'Comissão'],
    ],
    body:
      sellerSales.length > 0
        ? sellerSales.map((sale) => [
            formatDateBR(sale.date),
            sale.notes ? `${sale.productName}\n(${sale.notes})` : sale.productName,
            String(sale.quantity),
            formatBRL(sale.grossTotal),
            sale.discountAmount > 0 ? `- ${formatBRL(sale.discountAmount)}` : 'R$ 0,00',
            formatBRL(sale.finalTotal),
            sale.paymentMethod,
            formatBRL(sale.commissionAmount),
          ])
        : [['—', 'Nenhuma venda registrada no período', '0', 'R$ 0,00', 'R$ 0,00', 'R$ 0,00', '—', 'R$ 0,00']],
    foot:
      sellerSales.length > 0
        ? [
            [
              'Totais',
              `${sellerSales.length} ${sellerSales.length === 1 ? 'venda' : 'vendas'}`,
              String(sellerSales.reduce((acc, s) => acc + s.quantity, 0)),
              formatBRL(totalGross),
              `- ${formatBRL(totalDiscount)}`,
              formatBRL(sellerSummary.totalSold),
              '',
              formatBRL(sellerSummary.commissionTotal),
            ],
          ]
        : undefined,
    theme: 'striped',
    headStyles: {
      fillColor: [24, 28, 36],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8,
    },
    styles: {
      fontSize: 8,
      cellPadding: 2.4,
      textColor: [30, 41, 59],
      overflow: 'linebreak',
    },
    columnStyles: {
      0: { cellWidth: 21 },
      1: { cellWidth: 46 },
      2: { halign: 'right', cellWidth: 11 },
      3: { halign: 'right', cellWidth: 22 },
      4: { halign: 'right', cellWidth: 22 },
      5: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
      6: { cellWidth: 26 },
      7: { halign: 'right', cellWidth: 22, fontStyle: 'bold' },
    },
  });

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 145);
    doc.text(
      `Fiber Shop Suplementos · Extrato de Comissão — ${sellerSummary.sellerName} (${periodLabel})`,
      margin,
      pageHeight - 8
    );
    doc.text(
      `Página ${i} de ${totalPages}`,
      pageWidth - margin,
      pageHeight - 8,
      { align: 'right' }
    );
  }

  const mm = String(period.month).padStart(2, '0');
  const safeSlug = sellerSummary.sellerName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  doc.save(`FiberShop_Comissao_${safeSlug}_${mm}_${period.year}.pdf`);
}
