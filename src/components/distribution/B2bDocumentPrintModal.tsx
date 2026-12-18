import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { jsPDF } from 'jspdf';
import {
  Printer,
  Download,
  Send,
  Mail,
  X,
  FileText,
  Receipt,
  CheckCircle2,
  Landmark,
  ShieldCheck,
} from 'lucide-react';
import {
  formatIDR,
  B2bSalesOrderRecord,
  DeliveryOrderRecord,
  FleetManifestRecord,
  B2bArInvoiceRecord,
  B2bPaymentGiroRecord,
  DistributorBankAccount,
  TradePromoScheme,
  B2bCoaAccount,
  B2bJournalEntry,
  FinancialSummary,
  B2bOutletMaster,
  PrincipalPoRecord,
  SalesReturnCnRecord,
} from '../../context/PureB2bContext';
import { useApp } from '../../context/AppContext';
import { DEFAULT_BUSINESS_PROFILE } from '../../data/initialData';
import { loadActiveBusinessProfileFromStorage } from '../../utils/businessDomainConfig';
import { BusinessEntityProfile } from '../../types';

export type B2bPrintDocKind =
  | 'SALES_ORDER'
  | 'PURCHASE_ORDER'
  | 'GOODS_RECEIPT'
  | 'DELIVERY_ORDER'
  | 'FLEET_MANIFEST'
  | 'AR_INVOICE'
  | 'PAYMENT_RECEIPT'
  | 'GIRO_PDC'
  | 'CREDIT_NOTE'
  | 'FINANCE_REPORT';

export type B2bPrintFormat = 'A4' | 'THERMAL';

export type B2bStampVariant = 'success' | 'danger' | 'warning' | 'info' | 'neutral';

export interface B2bDocTableSection {
  title?: string;
  headers: string[];
  alignments?: Array<'left' | 'right' | 'center'>;
  rows: string[][];
}

export interface ActivePrintEntityIdentity {
  companyName: string;
  subtitle: string;
  address: string;
  npwp: string;
  phone: string;
  email: string;
  logoUrl: string;
  bankSummary: string;
  directorName: string;
  stampLabel: string;
  footerNote: string;
}

export function resolveActivePrintEntity(
  profileOverride?: Partial<BusinessEntityProfile> | null
): ActivePrintEntityIdentity {
  const storedProfile =
    profileOverride && (profileOverride.name || profileOverride.businessName)
      ? profileOverride
      : loadActiveBusinessProfileFromStorage(DEFAULT_BUSINESS_PROFILE);

  const rawName = String(
    storedProfile?.name ||
      storedProfile?.businessName ||
      (storedProfile as any)?.companyName ||
      'PT Mitra Niaga Utama'
  ).trim();
  const cleanCompanyName =
    !rawName ||
    /jacs\s+enterprise/i.test(rawName) ||
    /pt\s+jacs/i.test(rawName) ||
    /indonesia\s+midi/i.test(rawName)
      ? 'PT Mitra Niaga Utama'
      : rawName;

  const rawSubtitle = String(storedProfile?.headerNote || '').trim();
  const cleanSubtitle =
    rawSubtitle && !/jacs\s+enterprise/i.test(rawSubtitle) && !/jacs\s+retailos/i.test(rawSubtitle)
      ? rawSubtitle
      : 'Divisi Operasional & Distribusi B2B Resmi';

  const address =
    String(storedProfile?.address || '').trim() ||
    'Jl. BERUA RAYA No. 1, Paccerakkang, Biringkanaya, Makassar 90245';
  const npwp =
    String(storedProfile?.npwp || storedProfile?.licenseNumber || '').trim() ||
    '02.884.129.4-805.000';
  const phone = String(storedProfile?.phone || '').trim() || '(0411) 510-8820';
  const rawEmail = String(storedProfile?.email || '').trim();
  const email =
    rawEmail && !/jacs-retailos|indonesiamidi/i.test(rawEmail)
      ? rawEmail
      : 'finance@mitraniaga.co.id';

  const rawLogo = String(storedProfile?.logoUrl || '').trim();
  const logoUrl =
    rawLogo && !rawLogo.includes('logo-jacs-enterprise')
      ? rawLogo
      : '';

  let bankSummary = '';
  if (storedProfile?.bankName && storedProfile?.bankAccountNumber) {
    bankSummary = `${storedProfile.bankName} ${storedProfile.bankAccountNumber} (a.n. ${
      storedProfile.bankAccountHolder || cleanCompanyName
    })`;
  } else if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      const b2bRaw = localStorage.getItem('jacs_pure_b2b_enterprise_store_v2');
      if (b2bRaw) {
        const parsed = JSON.parse(b2bRaw);
        const firstBank = Array.isArray(parsed?.distributorBanks)
          ? parsed.distributorBanks.find((b: any) => b?.isActive)
          : null;
        if (firstBank) {
          const holder =
            firstBank.accountHolder && !/jacs\s+enterprise/i.test(String(firstBank.accountHolder))
              ? String(firstBank.accountHolder)
              : cleanCompanyName;
          bankSummary = `${firstBank.bankName} ${firstBank.accountNumber} (a.n. ${holder})`;
        }
      }
    } catch {}
  }
  if (!bankSummary) {
    bankSummary = `Bank BCA 128-045-9910 (a.n. ${cleanCompanyName})`;
  }

  const directorName =
    String(storedProfile?.directorName || '').trim() || `Pimpinan ${cleanCompanyName}`;
  const stampLabel =
    String(storedProfile?.stampLabel || '').trim() || cleanCompanyName.toUpperCase();
  const rawFooter = String(storedProfile?.footerNote || '').trim();
  const footerNote =
    rawFooter && !/jacs\s+enterprise/i.test(rawFooter) && !/jacs\s+retailos/i.test(rawFooter)
      ? rawFooter
      : `Dokumen Operasional Resmi ${cleanCompanyName}`;

  return {
    companyName: cleanCompanyName,
    subtitle: cleanSubtitle,
    address,
    npwp,
    phone,
    email,
    logoUrl,
    bankSummary,
    directorName,
    stampLabel,
    footerNote,
  };
}

export interface B2bPrintableDocument {
  kind: B2bPrintDocKind;
  docTitle: string;
  docSubtitle?: string;
  docNumber: string;
  docDate: string;
  referenceNo?: string;
  statusStamp: string;
  stampVariant: B2bStampVariant;
  leftPartyTitle: string;
  leftPartyLines: string[];
  rightMetaLines: Array<{ label: string; value: string }>;
  tables: B2bDocTableSection[];
  summaryLines: Array<{ label: string; value: string; highlight?: boolean }>;
  bankHighlightTitle?: string;
  bankHighlightLines?: string[];
  notes?: string;
  signatures: Array<{ role: string; name: string }>;
  recipientPhone?: string;
  recipientEmail?: string;
  whatsappSummaryText: string;
  entityIdentity?: ActivePrintEntityIdentity;
}

function sanitizePhoneForWa(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

function triggerSafeExternalLink(url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function shareB2bDocumentWhatsApp(
  doc: B2bPrintableDocument,
  onNotify?: (msg: string, type?: 'success' | 'info') => void
) {
  try {
    navigator.clipboard?.writeText(doc.whatsappSummaryText);
  } catch {}
  const phone = sanitizePhoneForWa(doc.recipientPhone);
  const waUrl = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(doc.whatsappSummaryText)}`
    : `https://wa.me/?text=${encodeURIComponent(doc.whatsappSummaryText)}`;
  triggerSafeExternalLink(waUrl);
  onNotify?.(
    `Ringkasan ${doc.docTitle} (${doc.docNumber}) disalin & diarahkan ke WhatsApp.`,
    'success'
  );
}

export function shareB2bDocumentEmail(
  doc: B2bPrintableDocument,
  onNotify?: (msg: string, type?: 'success' | 'info') => void
) {
  const entity = doc.entityIdentity || resolveActivePrintEntity();
  try {
    navigator.clipboard?.writeText(doc.whatsappSummaryText);
  } catch {}
  const subject = `[${entity.companyName}] ${doc.docTitle} — ${doc.docNumber}`;
  const mailUrl = `mailto:${encodeURIComponent(doc.recipientEmail || '')}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(doc.whatsappSummaryText)}`;
  triggerSafeExternalLink(mailUrl);
  onNotify?.(
    `Draft email ${doc.docTitle} (${doc.docNumber}) disiapkan & teks disalin ke clipboard.`,
    'info'
  );
}

/**
 * Generates a real downloadable PDF using jsPDF (works inside iframes without popups).
 */
export function downloadB2bDocumentPdf(
  docData: B2bPrintableDocument,
  format: B2bPrintFormat = 'A4'
) {
  const entity = docData.entityIdentity || resolveActivePrintEntity();
  const isThermal = format === 'THERMAL';
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: isThermal ? [80, 240] : 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = isThermal ? 4 : 14;
  const contentWidth = pageWidth - margin * 2;
  let y = isThermal ? 7 : 15;

  const ensureSpace = (neededMm: number) => {
    if (!isThermal && y + neededMm > pageHeight - 16) {
      pdf.addPage();
      y = 16;
    }
  };

  // 1. Official Active Entity Letterhead
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(isThermal ? 9.5 : 14);
  pdf.setTextColor(15, 23, 42);
  pdf.text(entity.companyName, isThermal ? pageWidth / 2 : margin, y, {
    align: isThermal ? 'center' : 'left',
  });
  y += isThermal ? 4 : 5;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(isThermal ? 6.5 : 8);
  pdf.setTextColor(71, 85, 105);
  const fullHeaderDetail = `${entity.subtitle}\n${entity.address}\nTelp: ${entity.phone} • NPWP: ${entity.npwp}\nRek. Resmi: ${entity.bankSummary}`;
  const addrLines = pdf.splitTextToSize(
    isThermal ? `${entity.address}\nNPWP: ${entity.npwp}` : fullHeaderDetail,
    isThermal ? contentWidth : contentWidth - 46
  );
  pdf.text(addrLines, isThermal ? pageWidth / 2 : margin, y, {
    align: isThermal ? 'center' : 'left',
  });

  // Status Stamp Box (top right for A4, centered badge for thermal)
  if (!isThermal) {
    const stampColor: [number, number, number] =
      docData.stampVariant === 'success'
        ? [5, 150, 105]
        : docData.stampVariant === 'danger'
        ? [220, 38, 38]
        : docData.stampVariant === 'warning'
        ? [217, 119, 6]
        : [2, 132, 199];
    pdf.setDrawColor(...stampColor);
    pdf.setLineWidth(0.7);
    pdf.roundedRect(pageWidth - margin - 42, 11, 42, 12, 2, 2, 'S');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(...stampColor);
    pdf.text(docData.statusStamp.toUpperCase(), pageWidth - margin - 21, 18.2, {
      align: 'center',
    });
  }

  y += addrLines.length * (isThermal ? 3 : 3.8) + 2;
  pdf.setDrawColor(15, 23, 42);
  pdf.setLineWidth(0.5);
  pdf.line(margin, y, pageWidth - margin, y);
  y += isThermal ? 4 : 6;

  // 2. Document Title & Number
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(isThermal ? 9 : 12);
  pdf.setTextColor(15, 23, 42);
  pdf.text(docData.docTitle.toUpperCase(), isThermal ? pageWidth / 2 : margin, y, {
    align: isThermal ? 'center' : 'left',
  });
  if (!isThermal) {
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(10.5);
    pdf.setTextColor(8, 145, 178);
    pdf.text(docData.docNumber, pageWidth - margin, y, { align: 'right' });
  } else {
    y += 4;
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(8);
    pdf.text(`${docData.docNumber} | ${docData.statusStamp}`, pageWidth / 2, y, {
      align: 'center',
    });
  }
  y += isThermal ? 4 : 5;

  // 3. Party & Metadata block
  pdf.setFontSize(isThermal ? 7 : 8.5);
  if (isThermal) {
    pdf.setFont('helvetica', 'bold');
    pdf.text(`${docData.leftPartyTitle}:`, margin, y);
    y += 3.2;
    pdf.setFont('helvetica', 'normal');
    docData.leftPartyLines.forEach((line) => {
      const wrapped = pdf.splitTextToSize(line, contentWidth);
      pdf.text(wrapped, margin, y);
      y += wrapped.length * 3;
    });
    docData.rightMetaLines.forEach((m) => {
      pdf.text(`${m.label}: ${m.value}`, margin, y);
      y += 3;
    });
    y += 2;
  } else {
    const startBlockY = y;
    const colW = contentWidth / 2 - 4;
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(203, 213, 225);
    const leftCount = docData.leftPartyLines.length + 1;
    const rightCount = docData.rightMetaLines.length + 1;
    const boxH = Math.max(leftCount, rightCount) * 4.4 + 5;
    pdf.roundedRect(margin, startBlockY, contentWidth, boxH, 2, 2, 'FD');

    let ly = startBlockY + 5;
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(71, 85, 105);
    pdf.text(docData.leftPartyTitle.toUpperCase(), margin + 3, ly);
    ly += 4.3;
    pdf.setTextColor(15, 23, 42);
    docData.leftPartyLines.forEach((line, idx) => {
      pdf.setFont('helvetica', idx === 0 ? 'bold' : 'normal');
      const wrapped = pdf.splitTextToSize(line, colW);
      pdf.text(wrapped[0], margin + 3, ly);
      ly += 4.2;
    });

    let ry = startBlockY + 5;
    const rx = margin + colW + 8;
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(71, 85, 105);
    pdf.text('INFORMASI DOKUMEN', rx, ry);
    ry += 4.3;
    pdf.setTextColor(15, 23, 42);
    docData.rightMetaLines.forEach((m) => {
      pdf.setFont('helvetica', 'normal');
      pdf.text(`${m.label}:`, rx, ry);
      pdf.setFont('helvetica', 'bold');
      pdf.text(m.value, pageWidth - margin - 3, ry, { align: 'right' });
      ry += 4.2;
    });

    y = startBlockY + boxH + 5;
  }

  // 4. Tables
  docData.tables.forEach((table) => {
    ensureSpace(18);
    if (table.title) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(isThermal ? 7.5 : 9.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text(table.title, margin, y);
      y += isThermal ? 3.5 : 4.5;
    }

    const colCount = table.headers.length;
    const colWidths = table.headers.map((_, idx) => {
      if (colCount === 2) return idx === 0 ? contentWidth * 0.65 : contentWidth * 0.35;
      if (colCount === 3)
        return idx === 0 ? contentWidth * 0.48 : idx === 1 ? contentWidth * 0.24 : contentWidth * 0.28;
      if (colCount === 4)
        return idx === 0
          ? contentWidth * 0.4
          : idx === 1
          ? contentWidth * 0.16
          : idx === 2
          ? contentWidth * 0.22
          : contentWidth * 0.22;
      if (colCount === 5)
        return idx === 0
          ? contentWidth * 0.36
          : idx === 1
          ? contentWidth * 0.13
          : idx === 2
          ? contentWidth * 0.17
          : idx === 3
          ? contentWidth * 0.14
          : contentWidth * 0.2;
      return contentWidth / colCount;
    });

    // Header row
    pdf.setFillColor(15, 23, 42);
    pdf.rect(margin, y - 3.2, contentWidth, isThermal ? 4.5 : 6, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(isThermal ? 6 : 7.8);
    pdf.setTextColor(255, 255, 255);
    let cx = margin;
    table.headers.forEach((h, idx) => {
      const align = table.alignments?.[idx] || 'left';
      const tx = align === 'right' ? cx + colWidths[idx] - 1.5 : align === 'center' ? cx + colWidths[idx] / 2 : cx + 1.5;
      pdf.text(h, tx, y + (isThermal ? 0 : 0.8), { align });
      cx += colWidths[idx];
    });
    y += isThermal ? 3.8 : 5.6;

    // Body rows
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(isThermal ? 6 : 8);
    pdf.setTextColor(15, 23, 42);
    table.rows.forEach((row, rIdx) => {
      ensureSpace(7);
      if (rIdx % 2 === 1 && !isThermal) {
        pdf.setFillColor(248, 250, 252);
        pdf.rect(margin, y - 3.2, contentWidth, 5.4, 'F');
      }
      let rx = margin;
      row.forEach((cell, idx) => {
        const align = table.alignments?.[idx] || 'left';
        const tx =
          align === 'right'
            ? rx + colWidths[idx] - 1.5
            : align === 'center'
            ? rx + colWidths[idx] / 2
            : rx + 1.5;
        const trimmed = pdf.splitTextToSize(String(cell || ''), colWidths[idx] - 2.5)[0] || '';
        pdf.text(trimmed, tx, y + 0.5, { align });
        rx += colWidths[idx];
      });
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.15);
      pdf.line(margin, y + 2, pageWidth - margin, y + 2);
      y += isThermal ? 4 : 5.4;
    });
    y += 3;
  });

  // 5. Summary Lines
  if (docData.summaryLines.length > 0) {
    ensureSpace(docData.summaryLines.length * 5.5 + 8);
    const sumX = isThermal ? margin : pageWidth - margin - 82;
    const sumW = isThermal ? contentWidth : 82;
    docData.summaryLines.forEach((line) => {
      if (line.highlight) {
        pdf.setFillColor(224, 242, 254);
        pdf.rect(sumX, y - 3.5, sumW, 6.2, 'F');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(isThermal ? 7.5 : 9.5);
        pdf.setTextColor(12, 74, 110);
      } else {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(isThermal ? 6.8 : 8.5);
        pdf.setTextColor(30, 41, 59);
      }
      pdf.text(line.label, sumX + 2, y + 0.6);
      pdf.setFont('helvetica', 'bold');
      pdf.text(line.value, sumX + sumW - 2, y + 0.6, { align: 'right' });
      y += line.highlight ? 7 : 4.8;
    });
    y += 2;
  }

  // 6. Bank Accounts Highlight Box (Mandatory on AR Invoice & Payment/Giro)
  if (docData.bankHighlightLines && docData.bankHighlightLines.length > 0) {
    const bhH = docData.bankHighlightLines.length * (isThermal ? 3.4 : 4.4) + 8;
    ensureSpace(bhH + 6);
    pdf.setFillColor(236, 253, 245);
    pdf.setDrawColor(16, 185, 129);
    pdf.setLineWidth(0.35);
    pdf.roundedRect(margin, y, contentWidth, bhH, 2, 2, 'FD');
    y += 4.5;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(isThermal ? 6.8 : 8.5);
    pdf.setTextColor(6, 95, 70);
    pdf.text(docData.bankHighlightTitle || 'REKENING RESMI DISTRIBUTOR', margin + 3, y);
    y += 4.2;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(isThermal ? 6.2 : 8);
    pdf.setTextColor(15, 23, 42);
    docData.bankHighlightLines.forEach((bLine) => {
      const wrapped = pdf.splitTextToSize(bLine, contentWidth - 6);
      pdf.text(wrapped[0], margin + 3, y);
      y += isThermal ? 3.4 : 4.2;
    });
    y += 4;
  }

  // 7. Notes
  if (docData.notes) {
    ensureSpace(12);
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(isThermal ? 6.2 : 7.8);
    pdf.setTextColor(71, 85, 105);
    const noteWrapped = pdf.splitTextToSize(`Catatan: ${docData.notes}`, contentWidth);
    pdf.text(noteWrapped, margin, y);
    y += noteWrapped.length * 3.6 + 4;
  }

  // 8. Signature Columns & Store Stamp
  if (docData.signatures.length > 0 && !isThermal) {
    ensureSpace(32);
    y += 4;
    const sigW = contentWidth / docData.signatures.length;
    docData.signatures.forEach((sig, idx) => {
      const centerX = margin + sigW * idx + sigW / 2;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.2);
      pdf.setTextColor(71, 85, 105);
      pdf.text(sig.role, centerX, y, { align: 'center' });
      if (idx === docData.signatures.length - 1 || idx === 0) {
        pdf.setFontSize(6.5);
        pdf.setTextColor(14, 116, 144);
        pdf.text(`[STEMPEL: ${entity.stampLabel}]`, centerX, y + 9, { align: 'center' });
      }
      pdf.setDrawColor(148, 163, 184);
      pdf.line(centerX - 22, y + 16, centerX + 22, y + 16);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.2);
      pdf.setTextColor(15, 23, 42);
      pdf.text(sig.name, centerX, y + 20.5, { align: 'center' });
    });
    y += 26;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`${entity.footerNote} • NPWP: ${entity.npwp}`, margin, pageHeight - 8);
  } else if (isThermal) {
    y += 3;
    pdf.setFont('courier', 'normal');
    pdf.setFontSize(6.5);
    pdf.text(`--- Dokumen Resmi ${entity.companyName} ---`, pageWidth / 2, y, { align: 'center' });
  }

  const safeFilename = `${docData.docNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}_${format}.pdf`;
  pdf.save(safeFilename);
}

// ============================================================================
// DOCUMENT BUILDERS FOR ALL PURE B2B MODULES
// ============================================================================

export function buildSalesOrderPrintDoc(
  so: B2bSalesOrderRecord,
  outlet?: B2bOutletMaster
): B2bPrintableDocument {
  const entity = resolveActivePrintEntity();
  const stamp =
    so.status === 'CREDIT_LOCKED'
      ? 'CREDIT LOCK'
      : so.status === 'DRAFT'
      ? 'DRAFT'
      : so.status === 'COMPLETED'
      ? 'TERFAKTUR'
      : so.status === 'PROCESSING_DO'
      ? 'PROSES DO'
      : 'APPROVED';
  const variant: B2bStampVariant =
    so.status === 'CREDIT_LOCKED'
      ? 'danger'
      : so.status === 'DRAFT'
      ? 'neutral'
      : so.status === 'COMPLETED' || so.status === 'APPROVED'
      ? 'success'
      : 'info';

  return {
    kind: 'SALES_ORDER',
    docTitle: 'Sales Order (SO) B2B',
    docSubtitle: 'Dokumen Pesanan Resmi Distribusi Grosir',
    docNumber: so.soNumber,
    docDate: so.date,
    referenceNo: so.doNumber || so.outletCode,
    statusStamp: stamp,
    stampVariant: variant,
    leftPartyTitle: 'Kepada Outlet B2B',
    leftPartyLines: [
      `${so.outletName} (${so.outletCode})`,
      outlet ? outlet.address : so.routeName,
      `Tier Harga: ${so.priceTier} • TOP: ${so.top}`,
      outlet ? `PIC: ${outlet.ownerName} • Telp: ${outlet.phone}` : `Salesman: ${so.salesmanName}`,
    ],
    rightMetaLines: [
      { label: 'No. Sales Order', value: so.soNumber },
      { label: 'Tanggal Order', value: so.date },
      { label: 'Salesman / Rute', value: so.salesmanName },
      { label: 'Smart Credit Lock', value: so.creditLockStatus.replace('_', ' ') },
    ],
    tables: [
      {
        title: 'Rincian Item Pesanan B2B',
        headers: ['Produk & SKU', 'Qty', 'Harga Tier', 'Promo', 'Subtotal'],
        alignments: ['left', 'right', 'right', 'right', 'right'],
        rows: so.items.map((it) => [
          `${it.productName} (${it.sku})`,
          `${it.qty} ${it.uom}`,
          formatIDR(it.unitPrice),
          it.promoDiscountPct > 0 ? `-${it.promoDiscountPct}%` : '-',
          formatIDR(it.lineTotal),
        ]),
      },
    ],
    summaryLines: [
      { label: 'Subtotal Bruto', value: formatIDR(so.subtotal) },
      { label: 'Potongan Trade Promo', value: `-${formatIDR(so.promoDiscountAmount)}` },
      { label: 'PPN B2B (11%)', value: formatIDR(so.taxAmount) },
      { label: 'GRAND TOTAL SALES ORDER', value: formatIDR(so.totalAmount), highlight: true },
    ],
    notes: `${so.creditLockReason}${so.notes ? ` | ${so.notes}` : ''}`,
    signatures: [
      { role: 'Salesman B2B', name: so.salesmanName },
      { role: 'Credit Controller / Approval', name: so.overrideApprovedBy || 'Admin Kredit B2B' },
      { role: 'Outlet / Pemesan', name: outlet?.ownerName || so.outletName },
    ],
    recipientPhone: outlet?.phone,
    entityIdentity: entity,
    whatsappSummaryText: [
      `*SALES ORDER RESMI — ${entity.companyName}*`,
      `No. SO: ${so.soNumber} (${so.date})`,
      `Outlet: ${so.outletName} (${so.priceTier} • TOP ${so.top})`,
      `Status: *${stamp}*`,
      `Item: ${so.items.map((i) => `${i.productName} x${i.qty} ${i.uom}`).join(', ')}`,
      `Total Order: *${formatIDR(so.totalAmount)}*`,
      `Salesman: ${so.salesmanName}`,
    ].join('\n'),
  };
}

export function buildPrincipalPoPrintDoc(
  promo: TradePromoScheme
): B2bPrintableDocument {
  const entity = resolveActivePrintEntity();
  const docNo = `PO-PRN-${promo.code.replace('PRM-', '')}`;
  const stamp =
    promo.claimStatus === 'TERKLAIM'
      ? 'TERKLAIM'
      : promo.status === 'DRAFT'
      ? 'DRAFT'
      : 'AKTIF';
  return {
    kind: 'PURCHASE_ORDER',
    docTitle: 'Purchase Order (PO) & Klaim Prinsipal',
    docSubtitle: 'Pengajuan Alokasi Trade Promo & Klaim Rebate Pabrik',
    docNumber: docNo,
    docDate: '17 Des 2026',
    referenceNo: promo.code,
    statusStamp: stamp,
    stampVariant:
      promo.claimStatus === 'TERKLAIM'
        ? 'success'
        : promo.status === 'DRAFT'
        ? 'neutral'
        : 'info',
    leftPartyTitle: 'Kepada Prinsipal / Pabrik',
    leftPartyLines: [
      promo.principal,
      `Skema Promo: ${promo.name}`,
      `Cakupan SKU: ${promo.skuScope}`,
      `Tier Berlaku: ${promo.applicableTiers.join(', ')}`,
    ],
    rightMetaLines: [
      { label: 'No. PO / Klaim', value: docNo },
      { label: 'Kode Program', value: promo.code },
      { label: 'Periode Program', value: `${promo.startDate} - ${promo.endDate}` },
      { label: 'Porsi Klaim Pabrik', value: `${promo.principalSharePct}%` },
    ],
    tables: [
      {
        title: 'Detail Mekanisme & Realisasi Kuota Trade Promo',
        headers: ['Mekanisme & Aturan', 'Kuota Terpakai', 'Status Klaim', 'Nilai Klaim'],
        alignments: ['left', 'right', 'center', 'right'],
        rows: [
          [
            `${promo.mechanism}: ${promo.mechanismRule}`,
            `${promo.quotaUsed} / ${promo.quotaCap} ${promo.quotaUnit}`,
            promo.claimStatus,
            formatIDR(promo.claimValue),
          ],
        ],
      },
    ],
    summaryLines: [
      { label: 'Realisasi Kuota', value: `${promo.quotaUsed} ${promo.quotaUnit}` },
      { label: 'Share Klaim Prinsipal', value: `${promo.principalSharePct}%` },
      { label: 'TOTAL KLAIM / CREDIT NOTE PO', value: formatIDR(promo.claimValue), highlight: true },
    ],
    notes: promo.notes,
    signatures: [
      { role: 'Purchasing & Pricing Mgr', name: 'Hendra Wijaya' },
      { role: 'Finance Controller', name: `Finance ${entity.companyName}` },
      { role: 'Area Manager Prinsipal', name: promo.principal },
    ],
    entityIdentity: entity,
    whatsappSummaryText: [
      `*PO & KLAIM TRADE PROMO — ${entity.companyName}*`,
      `No. Dok: ${docNo} (Program: ${promo.code})`,
      `Prinsipal: ${promo.principal}`,
      `Skema: ${promo.name} (${promo.mechanism})`,
      `Kuota: ${promo.quotaUsed}/${promo.quotaCap} ${promo.quotaUnit}`,
      `Nilai Klaim: *${formatIDR(promo.claimValue)}* (${promo.claimStatus})`,
    ].join('\n'),
  };
}

export function buildSupplierPoPrintDoc(po: PrincipalPoRecord): B2bPrintableDocument {
  const entity = resolveActivePrintEntity();
  const isReceived = po.status === 'RECEIVED_GRN';
  return {
    kind: 'PURCHASE_ORDER',
    docTitle: 'Purchase Order (PO) Pembelian Prinsipal',
    docSubtitle: 'Pesanan Pembelian Barang Dagang B2B ke Prinsipal / Pabrik Resmi',
    docNumber: po.poNumber,
    docDate: po.date,
    referenceNo: po.grnNumber || 'INBOUND MAIN_WH',
    statusStamp: isReceived ? 'DITERIMA (GRN)' : 'ORDERED',
    stampVariant: isReceived ? 'success' : 'info',
    leftPartyTitle: 'Kepada Prinsipal / Supplier',
    leftPartyLines: [
      po.principalName,
      `Syarat Pembayaran (TOP): ${po.paymentTop}`,
      `Gudang Penerima: MAIN_WH — Gudang Induk KIMA Makassar`,
      po.supplierInvoiceRef ? `Ref SJ Pabrik: ${po.supplierInvoiceRef}` : '',
    ].filter(Boolean),
    rightMetaLines: [
      { label: 'No. PO Prinsipal', value: po.poNumber },
      { label: 'Tanggal PO', value: po.date },
      { label: 'Term Pembayaran', value: po.paymentTop },
      { label: 'Status Penerimaan', value: isReceived ? `GRN ${po.grnNumber}` : 'Menunggu Kedatangan' },
    ],
    tables: [
      {
        title: 'Daftar SKU Pesanan Pembelian & Target Batch FEFO',
        headers: ['SKU & Nama Produk', 'Qty', 'Harga Beli (DPP)', 'Est. Batch & ED', 'Subtotal'],
        alignments: ['left', 'right', 'right', 'left', 'right'],
        rows: po.items.map((it) => [
          `${it.productName} (${it.sku})`,
          `${it.qty} ${it.uom}`,
          formatIDR(it.buyPrice),
          `${it.estimatedBatchNo} (ED: ${it.estimatedExpiryDate})`,
          formatIDR(it.lineTotal),
        ]),
      },
    ],
    summaryLines: [
      { label: 'Subtotal Pembelian (DPP Netto — Akun 1301)', value: formatIDR(po.subtotal) },
      {
        label: po.includePpn ? 'PPN Masukan (11% — Akun 1401)' : 'PPN Masukan (Non-PKP / 0%)',
        value: formatIDR(po.taxAmount),
      },
      { label: 'TOTAL NILAI PO / UTANG USAHA (AP)', value: formatIDR(po.totalAmount), highlight: true },
    ],
    notes:
      po.notes ||
      `Harap sertakan Surat Jalan Pabrik dan informasi Nomor Batch serta Tanggal Kedaluwarsa (ED) saat pengiriman ke Gudang Utama MAIN_WH ${entity.companyName}.`,
    signatures: [
      { role: 'Purchasing Manager', name: 'Hendra Wijaya' },
      { role: 'Finance & Tax AP', name: `Finance ${entity.companyName}` },
      { role: 'Konfirmasi Prinsipal', name: po.principalName },
    ],
    entityIdentity: entity,
    whatsappSummaryText: [
      `*PURCHASE ORDER PRINSIPAL — ${entity.companyName}*`,
      `No. PO: ${po.poNumber} (${po.date})`,
      `Prinsipal: ${po.principalName}`,
      `Item: ${po.items.map((i) => `${i.productName} x${i.qty} ${i.uom}`).join(', ')}`,
      `Total PO: *${formatIDR(po.totalAmount)}* (TOP ${po.paymentTop})`,
      `Status: ${isReceived ? `Diterima (${po.grnNumber})` : 'ORDERED — Kirim ke MAIN_WH'}`,
    ].join('\n'),
  };
}

export function buildGrnPrintDoc(po: PrincipalPoRecord): B2bPrintableDocument {
  const entity = resolveActivePrintEntity();
  const grnNo = po.grnNumber || `GRN-${po.poNumber}`;
  return {
    kind: 'GOODS_RECEIPT',
    docTitle: 'Bukti Terima Barang (Goods Receipt Note / GRN)',
    docSubtitle: 'Berita Acara Penerimaan Fisik Gudang Induk MAIN_WH, Batch FEFO & Pencatatan AP',
    docNumber: grnNo,
    docDate: po.grnDate || po.date,
    referenceNo: po.poNumber,
    statusStamp: 'GRN VERIFIED',
    stampVariant: 'success',
    leftPartyTitle: 'Diterima Dari Prinsipal / Supplier',
    leftPartyLines: [
      po.principalName,
      `Referensi PO Prinsipal: ${po.poNumber}`,
      po.supplierInvoiceRef ? `No. Surat Jalan Supplier: ${po.supplierInvoiceRef}` : 'Surat Jalan Pabrik Terlampir',
      `Lokasi Gudang: MAIN_WH (Gudang Induk KIMA Makassar)`,
    ],
    rightMetaLines: [
      { label: 'No. Dokumen GRN', value: grnNo },
      { label: 'Tanggal Terima', value: po.grnDate || po.date },
      { label: 'Diterima Oleh', value: po.grnReceivedBy || 'Kepala Gudang MAIN_WH' },
      { label: 'Jurnal Finance GL', value: po.taxAmount > 0 ? 'Dr 1301 + 1401 / Cr 2101' : 'Dr 1301 / Cr 2101' },
    ],
    tables: [
      {
        title: 'Rincian Barang Diterima & Registrasi Batch FEFO Baru',
        headers: ['SKU & Nama Produk', 'Qty Masuk', 'Batch FEFO & ED (MAIN_WH)', 'HPP Beli', 'Nilai Persediaan'],
        alignments: ['left', 'right', 'left', 'right', 'right'],
        rows: po.items.map((it) => [
          `${it.productName} (${it.sku})`,
          `${it.qty} ${it.uom}`,
          `${it.estimatedBatchNo} (ED: ${it.estimatedExpiryDate})`,
          formatIDR(it.buyPrice),
          formatIDR(it.lineTotal),
        ]),
      },
    ],
    summaryLines: [
      { label: 'Nilai Persediaan Masuk (Dr 1301 MAIN_WH)', value: formatIDR(po.subtotal) },
      ...(po.taxAmount > 0
        ? [{ label: 'PPN Masukan 11% (Dr 1401 Pajak Dibayar Dimuka)', value: formatIDR(po.taxAmount) }]
        : []),
      { label: 'TOTAL UTANG USAHA PRINSIPAL (Cr 2101 AP)', value: formatIDR(po.totalAmount), highlight: true },
    ],
    notes:
      po.grnNotes ||
      'Barang telah diperiksa fisik, didaftarkan ke batch FEFO MAIN_WH, dan otomatis tercatat sebagai Utang Usaha (AP) di Finance GL.',
    signatures: [
      { role: 'Kepala Gudang (MAIN_WH)', name: po.grnReceivedBy || 'H. Rahmat' },
      { role: 'Admin Purchasing / QC', name: 'Hendra Wijaya' },
      { role: 'Akuntansi AP & GL', name: `Finance ${entity.companyName}` },
    ],
    entityIdentity: entity,
    whatsappSummaryText: [
      `*BUKTI TERIMA BARANG (GRN) — ${entity.companyName}*`,
      `No. GRN: ${grnNo} (Ref PO: ${po.poNumber})`,
      `Prinsipal: ${po.principalName}`,
      `Batch FEFO Baru (MAIN_WH): ${po.createdBatchNos?.join(', ') || po.items.map((i) => i.estimatedBatchNo).join(', ')}`,
      `Total Nilai AP: *${formatIDR(po.totalAmount)}* (Terposting Auto-GL)`,
      `Penerima: ${po.grnReceivedBy || 'Kepala Gudang MAIN_WH'}`,
    ].join('\n'),
  };
}

export function buildCreditNotePrintDoc(
  cn: SalesReturnCnRecord,
  outlet?: B2bOutletMaster
): B2bPrintableDocument {
  const entity = resolveActivePrintEntity();
  const reasonLabel =
    cn.conditionReason === 'RUSAK'
      ? 'Barang Rusak Fisik (Karantina QUARANTINE_WH)'
      : cn.conditionReason === 'EXPIRED'
      ? 'Mendekati / Lewat Kedaluwarsa (QUARANTINE_WH)'
      : 'Selisih Pengiriman / Penyesuaian Tagihan';

  return {
    kind: 'CREDIT_NOTE',
    docTitle: 'Nota Kredit Retur Penjualan (Credit Note / CN)',
    docSubtitle: 'Dokumen Pemotongan Piutang B2B / Saldo Deposit Outlet & Karantina Barang Retur',
    docNumber: cn.cnNumber,
    docDate: cn.date,
    referenceNo: `${cn.invoiceNo} / ${cn.doNumber}`,
    statusStamp: cn.quarantineMoved ? 'CN & KARANTINA WH' : 'CREDIT NOTE SAH',
    stampVariant: cn.conditionReason === 'SELISIH' ? 'info' : 'warning',
    leftPartyTitle: 'Diterbitkan Untuk Outlet B2B',
    leftPartyLines: [
      `${cn.outletName} (${cn.outletCode})`,
      outlet ? outlet.address : 'Pelanggan B2B Terdaftar',
      `Alasan Retur: ${reasonLabel}`,
      `Catatan: ${cn.reasonDetail}`,
    ],
    rightMetaLines: [
      { label: 'No. Credit Note', value: cn.cnNumber },
      { label: 'Tanggal CN', value: cn.date },
      { label: 'Ref Faktur AR', value: cn.invoiceNo },
      { label: 'Ref DO / SO', value: `${cn.doNumber} / ${cn.soNumber}` },
    ],
    tables: [
      {
        title: 'Rincian Item Barang Retur & Nilai Pengkreditan',
        headers: ['SKU & Nama Produk', 'Qty Retur', 'Batch Asal', 'Harga Satuan', 'Subtotal Retur'],
        alignments: ['left', 'right', 'left', 'right', 'right'],
        rows: cn.items.map((it) => [
          `${it.productName} (${it.sku})`,
          `${it.qtyReturned} ${it.uom}`,
          it.batchNo,
          formatIDR(it.unitPrice),
          formatIDR(it.lineReturnTotal),
        ]),
      },
    ],
    summaryLines: [
      { label: 'DPP Retur Penjualan (Dr 4102)', value: formatIDR(cn.dppReturnAmount) },
      ...(cn.ppnReturnAmount > 0
        ? [{ label: 'Koreksi PPN Keluaran 11% (Dr 2102)', value: formatIDR(cn.ppnReturnAmount) }]
        : []),
      {
        label: 'Potong Sisa Piutang Faktur AR (Cr 1201)',
        value: formatIDR(cn.appliedToArAmount),
      },
      ...(cn.outletDepositAmount > 0
        ? [
            {
              label: 'Saldo Deposit / Kredit Outlet (Cr 2103)',
              value: formatIDR(cn.outletDepositAmount),
            },
          ]
        : []),
      { label: 'TOTAL NILAI CREDIT NOTE (CN)', value: formatIDR(cn.totalCnAmount), highlight: true },
    ],
    notes: cn.quarantineMoved
      ? `Stok retur telah diterima di QUARANTINE_WH (${cn.quarantineBatchNos.join(
          ', '
        )}), Sisa Piutang & Credit Exposure outlet otomatis berkurang, dan jurnal Auto-GL (Dr 4102 + Dr 1302) terposting.`
      : 'Credit Note selisih penagihan telah memotong Sisa Piutang / mencatat deposit outlet & terposting Auto-GL Finance.',
    signatures: [
      { role: 'Admin Retur & AR', name: cn.createdBy },
      { role: 'QC Karantina (QUARANTINE_WH)', name: cn.quarantineMoved ? 'QC Gudang Retur' : 'Finance AR' },
      { role: 'Mengetahui Outlet', name: outlet?.ownerName || cn.outletName },
    ],
    recipientPhone: outlet?.phone,
    entityIdentity: entity,
    whatsappSummaryText: [
      `*NOTA KREDIT RETUR (CREDIT NOTE) — ${entity.companyName}*`,
      `No. CN: ${cn.cnNumber} (${cn.date})`,
      `Outlet: ${cn.outletName} (${cn.outletCode})`,
      `Ref Faktur / DO: ${cn.invoiceNo} / ${cn.doNumber}`,
      `Kondisi/Alasan: ${reasonLabel}`,
      `Total Credit Note: *${formatIDR(cn.totalCnAmount)}*`,
      cn.appliedToArAmount > 0
        ? `Potong Piutang Faktur: ${formatIDR(cn.appliedToArAmount)}`
        : `Saldo Deposit Outlet: ${formatIDR(cn.outletDepositAmount)}`,
    ].join('\n'),
  };
}

export function buildDeliveryOrderPrintDoc(
  d: DeliveryOrderRecord,
  outlet?: B2bOutletMaster
): B2bPrintableDocument {
  const entity = resolveActivePrintEntity();
  const stamp =
    d.status === 'DELIVERED_EPOD'
      ? 'DELIVERED e-POD'
      : d.status === 'ON_DELIVERY'
      ? 'ON DELIVERY'
      : d.status === 'LOADED'
      ? 'LOADED'
      : 'PICKING';
  return {
    kind: 'DELIVERY_ORDER',
    docTitle: 'Surat Jalan Resmi (Delivery Order)',
    docSubtitle: 'Bukti Serah Terima Barang Multi-Gudang FEFO',
    docNumber: d.doNumber,
    docDate: d.date,
    referenceNo: d.soNumber,
    statusStamp: stamp,
    stampVariant:
      d.status === 'DELIVERED_EPOD' ? 'success' : d.status === 'PICKING' ? 'warning' : 'info',
    leftPartyTitle: 'Alamat Pengiriman Outlet',
    leftPartyLines: [
      `${d.outletName} (${d.outletCode})`,
      outlet ? outlet.address : d.routeArea,
      outlet ? `Penerima/PIC: ${outlet.ownerName} • ${outlet.phone}` : `Zona Rute: ${d.routeArea}`,
      `Gudang Asal: ${d.warehouseSource} • Batch FEFO: ${d.batchPicked}`,
    ],
    rightMetaLines: [
      { label: 'No. Surat Jalan (DO)', value: d.doNumber },
      { label: 'Referensi SO', value: d.soNumber },
      { label: 'Manifest / Armada', value: `${d.manifestNo} (${d.vehiclePlate})` },
      { label: 'Sopir Pengantar', value: d.driverName },
    ],
    tables: [
      {
        title: 'Daftar Muatan Barang (Prioritas Batch FEFO)',
        headers: ['Produk & SKU', 'Batch FEFO', 'Qty Kirim', 'Nilai Muatan'],
        alignments: ['left', 'left', 'right', 'right'],
        rows: d.items.map((it) => [
          `${it.productName} (${it.sku})`,
          it.batchNo,
          `${it.qty} ${it.uom}`,
          formatIDR(it.qty * it.unitPrice),
        ]),
      },
    ],
    summaryLines: [
      { label: 'Total Muatan Fisik', value: `${d.totalKoli} Koli` },
      ...(d.shortShippedQty ? [{ label: 'Short-Ship / Kurang Kirim', value: `${d.shortShippedQty} Koli` }] : []),
      { label: 'TOTAL NILAI PENGIRIMAN', value: formatIDR(d.totalOrderValue), highlight: true },
    ],
    notes: d.epodReceiver
      ? `e-POD Diterima oleh ${d.epodReceiver} (${d.epodTimestamp || d.date}) • ${d.epodNotes || ''}`
      : 'Harap periksa jumlah koli, kondisi segel, dan tanggal kedaluwarsa batch FEFO sebelum menandatangani Surat Jalan.',
    signatures: [
      { role: 'Kepala Gudang', name: `Admin ${d.warehouseSource}` },
      { role: 'Sopir Armada', name: `${d.driverName} (${d.vehiclePlate})` },
      { role: 'Penerima Toko (Stempel)', name: d.epodReceiver || outlet?.ownerName || 'Penerima Outlet' },
    ],
    recipientPhone: outlet?.phone,
    entityIdentity: entity,
    whatsappSummaryText: [
      `*SURAT JALAN (DO) — ${entity.companyName}*`,
      `No. DO: ${d.doNumber} (Ref SO: ${d.soNumber})`,
      `Tujuan: ${d.outletName}`,
      `Armada: ${d.vehicleLabel} (${d.vehiclePlate}) — Sopir: ${d.driverName}`,
      `Muatan: ${d.totalKoli} Koli (${d.itemsSummary})`,
      `Batch FEFO: ${d.batchPicked} | Status: *${stamp}*`,
    ].join('\n'),
  };
}

export function buildFleetManifestPrintDoc(
  manifest: FleetManifestRecord,
  linkedDos: DeliveryOrderRecord[]
): B2bPrintableDocument {
  const entity = resolveActivePrintEntity();
  return {
    kind: 'FLEET_MANIFEST',
    docTitle: 'Manifest Muatan Armada Pengiriman',
    docSubtitle: 'Daftar Rute, Surat Jalan (DO) & Kapasitas Kendaraan',
    docNumber: manifest.manifestNo,
    docDate: manifest.date,
    statusStamp: manifest.status,
    stampVariant:
      manifest.status === 'COMPLETED' ? 'success' : manifest.status === 'IN_TRANSIT' ? 'info' : 'warning',
    leftPartyTitle: 'Identitas Armada & Driver',
    leftPartyLines: [
      `${manifest.vehicleLabel} — Nopol ${manifest.vehiclePlate}`,
      `Sopir / Driver: ${manifest.driverName}`,
      `Zona Rute Pengiriman: ${manifest.routeZone}`,
      `Mode Armada: ${manifest.mode === 'VAN_CANVASER' ? 'Van Kanvaser (VAN_WH)' : 'Truk Delivery B2B'}`,
    ],
    rightMetaLines: [
      { label: 'No. Manifest', value: manifest.manifestNo },
      { label: 'Tanggal Muat', value: manifest.date },
      { label: 'Jumlah DO', value: `${linkedDos.length} Surat Jalan` },
      { label: 'Muatan / Kapasitas', value: `${manifest.totalKoli} / ${manifest.capacityKoli} Koli` },
    ],
    tables: [
      {
        title: 'Daftar Surat Jalan (DO) Dalam Manifest',
        headers: ['No. DO / SO', 'Outlet Tujuan', 'Koli', 'Nilai DO', 'Status'],
        alignments: ['left', 'left', 'right', 'right', 'center'],
        rows:
          linkedDos.length > 0
            ? linkedDos.map((d) => [
                `${d.doNumber} (${d.soNumber})`,
                `${d.outletName} — ${d.routeArea}`,
                `${d.totalKoli}`,
                formatIDR(d.totalOrderValue),
                d.status,
              ])
            : [['-', 'Belum ada DO ditugaskan ke manifest ini', '0', 'Rp 0', '-']],
      },
    ],
    summaryLines: [
      { label: 'Total Surat Jalan (DO)', value: `${linkedDos.length} Dokumen` },
      { label: 'Total Muatan Fisik', value: `${manifest.totalKoli} / ${manifest.capacityKoli} Koli` },
      {
        label: 'TOTAL NILAI MUATAN ARMADA',
        value: formatIDR(linkedDos.reduce((s, d) => s + d.totalOrderValue, 0)),
        highlight: true,
      },
    ],
    notes: 'Sopir wajib mengambil foto e-POD & tanda tangan penerima di setiap titik outlet.',
    signatures: [
      { role: 'Dispatcher / Logistik', name: 'Koordinator Armada' },
      { role: 'Sopir Pengantar', name: manifest.driverName },
      { role: 'Security / Checker Gerbang', name: 'Pos Keluar Gudang' },
    ],
    entityIdentity: entity,
    whatsappSummaryText: [
      `*MANIFEST ARMADA — ${entity.companyName}*`,
      `No. Manifest: ${manifest.manifestNo} (${manifest.date})`,
      `Armada: ${manifest.vehicleLabel} (${manifest.vehiclePlate}) | Sopir: ${manifest.driverName}`,
      `Rute: ${manifest.routeZone} | Total Muatan: ${manifest.totalKoli} Koli (${linkedDos.length} DO)`,
    ].join('\n'),
  };
}

export function buildArInvoicePrintDoc(
  inv: B2bArInvoiceRecord,
  distributorBanks: DistributorBankAccount[],
  outlet?: B2bOutletMaster,
  linkedSo?: B2bSalesOrderRecord
): B2bPrintableDocument {
  const entity = resolveActivePrintEntity();
  const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
  const stamp =
    inv.status === 'LUNAS'
      ? 'LUNAS'
      : inv.status === 'OVERDUE'
      ? 'OVERDUE'
      : inv.status === 'PENDING_GIRO'
      ? 'PENDING GIRO'
      : 'BELUM LUNAS';

  const bankLines = distributorBanks
    .filter((b) => b.isActive)
    .map(
      (b) =>
        `• ${b.bankName}: No. Rek ${b.accountNumber} a.n. ${b.accountHolder} (${b.branchOrPurpose})`
    );

  return {
    kind: 'AR_INVOICE',
    docTitle: 'Faktur Penjualan B2B (Invoice AR)',
    docSubtitle: 'Tagihan Resmi Distribusi — Wajib Transfer ke Rekening Resmi Distributor',
    docNumber: inv.invoiceNo,
    docDate: inv.issueDate,
    referenceNo: `${inv.doNumber} / ${inv.soNumber}`,
    statusStamp: stamp,
    stampVariant:
      inv.status === 'LUNAS'
        ? 'success'
        : inv.status === 'OVERDUE'
        ? 'danger'
        : inv.status === 'PENDING_GIRO'
        ? 'warning'
        : 'info',
    leftPartyTitle: 'Ditagihkan Kepada (Outlet B2B)',
    leftPartyLines: [
      `${inv.outletName} (${inv.outletCode})`,
      outlet ? outlet.address : 'Pelanggan B2B Terdaftar',
      `Telp/WA: ${inv.outletPhone} • TOP: ${outlet?.top || '14 Hari'}`,
      outlet ? `Rek. Toko Terdaftar: ${outlet.bankName} ${outlet.bankAccountNumber}` : '',
    ].filter(Boolean),
    rightMetaLines: [
      { label: 'No. Faktur (INV)', value: inv.invoiceNo },
      { label: 'Tanggal Terbit', value: inv.issueDate },
      { label: 'Jatuh Tempo (TOP)', value: inv.dueDate },
      { label: 'Ref DO / SO', value: `${inv.doNumber} / ${inv.soNumber}` },
    ],
    tables: [
      {
        title: 'Rincian Penagihan Barang Terkirim',
        headers: ['Deskripsi Item / Referensi', 'Qty', 'Harga Satuan', 'Total Tagihan'],
        alignments: ['left', 'right', 'right', 'right'],
        rows:
          linkedSo && linkedSo.items.length > 0
            ? linkedSo.items.map((it) => [
                `${it.productName} (${it.sku})`,
                `${it.qty} ${it.uom}`,
                formatIDR(it.unitPrice),
                formatIDR(it.lineTotal),
              ])
            : [
                [
                  `Pengiriman Barang B2B sesuai ${inv.doNumber} (${inv.soNumber})`,
                  '1 Lot',
                  formatIDR(inv.totalAmount),
                  formatIDR(inv.totalAmount),
                ],
              ],
      },
    ],
    summaryLines: [
      ...(linkedSo && linkedSo.taxAmount > 0
        ? [
            {
              label: 'Dasar Pengenaan Pajak (DPP Netto — Akun 4101)',
              value: formatIDR(Math.max(0, inv.totalAmount - linkedSo.taxAmount)),
            },
            {
              label: 'PPN Keluaran (11% — Akun 2102)',
              value: formatIDR(linkedSo.taxAmount),
            },
          ]
        : []),
      { label: 'Total Nilai Faktur', value: formatIDR(inv.totalAmount) },
      { label: 'Sudah Dibayar / Kliring Cair', value: `-${formatIDR(inv.paidAmount)}` },
      { label: 'SISA TAGIHAN PIUTANG (AR)', value: formatIDR(remaining), highlight: true },
    ],
    bankHighlightTitle: `REKENING RESMI PENAMPUNG (${entity.companyName.toUpperCase()})`,
    bankHighlightLines: bankLines,
    notes:
      `Pembayaran dianggap sah hanya apabila dana telah diterima/cair pada Rekening Resmi di atas atau QRIS B2B resmi ${entity.companyName}.`,
    signatures: [
      { role: 'Admin Penagihan / AR', name: `Finance AR ${entity.companyName}` },
      { role: 'Kolektor / Salesman', name: linkedSo?.salesmanName || 'Kolektor B2B' },
      { role: 'Tanda Terima Faktur (Toko)', name: outlet?.ownerName || inv.outletName },
    ],
    recipientPhone: inv.outletPhone,
    entityIdentity: entity,
    whatsappSummaryText: [
      `*FAKTUR TAGIHAN RESMI — ${entity.companyName}*`,
      `No. Faktur: *${inv.invoiceNo}* (Ref: ${inv.doNumber})`,
      `Outlet: ${inv.outletName}`,
      `Jatuh Tempo: ${inv.dueDate} | Status: *${stamp}*`,
      `Total Tagihan: ${formatIDR(inv.totalAmount)}`,
      `Sisa Piutang: *${formatIDR(remaining)}*`,
      ``,
      `*Rekening Resmi Transfer (${entity.companyName}):*`,
      ...bankLines,
    ].join('\n'),
  };
}

export function buildPaymentOrGiroPrintDoc(
  p: B2bPaymentGiroRecord,
  outlet?: B2bOutletMaster
): B2bPrintableDocument {
  const entity = resolveActivePrintEntity();
  const isGiro = p.channel === 'GIRO_MUNDUR';
  const stamp =
    p.status === 'CAIR' ? 'LUNAS / CAIR' : p.status === 'BOUNCED' ? 'BOUNCED' : 'PENDING GIRO';

  return {
    kind: isGiro ? 'GIRO_PDC' : 'PAYMENT_RECEIPT',
    docTitle: isGiro
      ? 'Tanda Terima Bilyet Giro Mundur (PDC)'
      : 'Bukti Tanda Terima Pembayaran B2B',
    docSubtitle: isGiro
      ? 'Dokumen Penyerahan Bilyet Giro & Monitoring Kliring Bank'
      : 'Kwitansi Resmi Pelunasan Transfer / QRIS B2B',
    docNumber: p.refNumber,
    docDate: p.transactionDate,
    referenceNo: p.invoiceNo,
    statusStamp: stamp,
    stampVariant:
      p.status === 'CAIR' ? 'success' : p.status === 'BOUNCED' ? 'danger' : 'warning',
    leftPartyTitle: 'Diterima Dari Outlet B2B',
    leftPartyLines: [
      `${p.outletName} (${p.outletCode})`,
      `Bank Asal Toko: ${p.sourceBankName}`,
      `No. Rekening Toko: ${p.sourceAccountNumber}`,
      `Atas Nama Pemilik: ${p.sourceAccountHolder}`,
    ],
    rightMetaLines: [
      { label: 'No. Ref / Bilyet', value: p.refNumber },
      { label: 'Kanal Pembayaran', value: p.channel.replace('_', ' ') },
      { label: 'Tanggal Input', value: p.transactionDate },
      { label: isGiro ? 'Tgl Jatuh Tempo Cair' : 'Tanggal Settlement', value: p.maturityDate },
    ],
    tables: [
      {
        title: 'Rincian Alokasi Pelunasan Faktur',
        headers: ['No. Faktur AR', 'Kanal & Kolektor', 'Status Kliring', 'Nominal'],
        alignments: ['left', 'left', 'center', 'right'],
        rows: [
          [
            p.invoiceNo,
            `${p.channel.replace('_', ' ')} • ${p.collectorName}`,
            p.status,
            formatIDR(p.amount),
          ],
        ],
      },
    ],
    summaryLines: [
      {
        label: isGiro ? 'NOMINAL BILYET GIRO (PDC)' : 'TOTAL PEMBAYARAN DITERIMA',
        value: formatIDR(p.amount),
        highlight: true,
      },
    ],
    bankHighlightTitle: 'VERIFIKASI ALUR REKENING BANK (TOKO → DISTRIBUTOR RESMI)',
    bankHighlightLines: [
      `Rekening Asal Toko     : ${p.sourceBankName} • ${p.sourceAccountNumber} (a.n. ${p.sourceAccountHolder})`,
      `Rekening Tujuan Resmi  : ${p.destBankName} • ${p.destAccountNumber} (a.n. ${p.destAccountHolder})`,
    ],
    notes:
      p.notes ||
      (isGiro
        ? 'Bilyet giro baru mengurangi sisa piutang & membebaskan plafon kredit secara final setelah dana efektif cair di rekening distributor.'
        : 'Terima kasih atas pembayaran tepat waktu. Saldo piutang & plafon kredit outlet telah diperbarui otomatis.'),
    signatures: [
      { role: 'Penyerah / Pemilik Toko', name: p.sourceAccountHolder },
      { role: 'Kolektor / Penerima', name: p.collectorName },
      { role: 'Verifikasi Kasir & Bank', name: `Treasury ${entity.companyName}` },
    ],
    recipientPhone: outlet?.phone,
    entityIdentity: entity,
    whatsappSummaryText: [
      `*${isGiro ? 'TANDA TERIMA GIRO MUNDUR (PDC)' : 'BUKTI PEMBAYARAN RESMI'} — ${entity.companyName}*`,
      `No. Ref/Bilyet: *${p.refNumber}*`,
      `Faktur AR: ${p.invoiceNo} | Outlet: ${p.outletName}`,
      `Nominal: *${formatIDR(p.amount)}* | Status: *${stamp}*`,
      `Asal Rek Toko: ${p.sourceBankName} ${p.sourceAccountNumber} (${p.sourceAccountHolder})`,
      `Tujuan Resmi: ${p.destBankName} ${p.destAccountNumber} (${p.destAccountHolder})`,
    ].join('\n'),
  };
}

export function buildFinanceGlReportPrintDoc(
  journals: B2bJournalEntry[],
  coaAccounts: B2bCoaAccount[],
  summary: FinancialSummary,
  periodLabel: string
): B2bPrintableDocument {
  const entity = resolveActivePrintEntity();
  const reportNo = `GL-RPT-B2B-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;
  return {
    kind: 'FINANCE_REPORT',
    docTitle: 'Laporan Keuangan Resmi Finance GL B2B',
    docSubtitle: `Laba Rugi (P&L), Neraca, Ringkasan COA & Jurnal Umum — Periode ${periodLabel}`,
    docNumber: reportNo,
    docDate: '17 Des 2026',
    referenceNo: periodLabel,
    statusStamp: summary.isBalanced ? 'SEIMBANG 100%' : 'CEK BALANCE',
    stampVariant: summary.isBalanced ? 'success' : 'danger',
    leftPartyTitle: 'Entitas Pelaporan Keuangan',
    leftPartyLines: [
      `${entity.companyName} — ${entity.subtitle}`,
      `NPWP: ${entity.npwp} • Alamat: ${entity.address}`,
      `Standar Akuntansi: Double-Entry General Ledger (Periode: ${periodLabel})`,
      `Total Entri Jurnal Terposting: ${journals.filter((j) => j.status === 'POSTED').length} Jurnal`,
    ],
    rightMetaLines: [
      { label: 'No. Laporan GL', value: reportNo },
      { label: 'Tanggal Cetak', value: '17 Des 2026' },
      { label: 'Status Neraca', value: summary.isBalanced ? 'BALANCED' : 'UNBALANCED' },
      { label: 'Net Profit Margin', value: `${summary.netMarginPct.toFixed(1)}%` },
    ],
    tables: [
      {
        title: '1. Laporan Laba Rugi (Profit & Loss)',
        headers: ['Komponen Laba Rugi', 'Nominal (IDR)'],
        alignments: ['left', 'right'],
        rows: [
          ['Pendapatan Penjualan B2B Bruto (4101)', formatIDR(summary.grossRevenue)],
          ['Potongan Trade Promo & Retur (4102)', `-${formatIDR(summary.promoAndReturn)}`],
          ['Pendapatan Bersih B2B (Net Revenue)', formatIDR(summary.netRevenue)],
          ['Harga Pokok Penjualan / HPP FEFO (5101)', `-${formatIDR(summary.cogs)}`],
          ['Laba Kotor (Gross Profit)', formatIDR(summary.grossProfit)],
          ['Beban Armada, BBM & Pengiriman (6101)', `-${formatIDR(summary.fleetExpense)}`],
          ['Beban Gudang & Operasional Sales (6102)', `-${formatIDR(summary.opsExpense)}`],
          ['LABA BERSIH BERJALAN (NET PROFIT)', formatIDR(summary.netProfit)],
        ],
      },
      {
        title: '2. Ringkasan Posisi Neraca (Balance Sheet)',
        headers: ['Pos Neraca (Aset vs Liabilitas + Ekuitas)', 'Saldo (IDR)'],
        alignments: ['left', 'right'],
        rows: [
          ['ASET: Kas & 3 Rekening Bank Resmi Distributor', formatIDR(summary.cashAndBanks)],
          ['ASET: Piutang Usaha (AR) & Giro Mundur (PDC)', formatIDR(summary.totalArAndGiro)],
          ['ASET: Piutang Klaim Prinsipal & Rebate', formatIDR(summary.principalClaim)],
          ['ASET: Persediaan Barang Dagang Multi-Gudang', formatIDR(summary.totalInventory)],
          ['ASET: PPN Masukan (1401)', formatIDR(summary.ppnMasukan)],
          ['TOTAL ASET', formatIDR(summary.totalAssets)],
          ['LIABILITAS: Utang Prinsipal, PPN & Deposit CN', formatIDR(summary.totalLiabilities)],
          ['EKUITAS: Modal Disetor & Laba Ditahan', formatIDR(summary.baseEquity)],
          ['EKUITAS: Laba Bersih Periode Berjalan', formatIDR(summary.netProfit)],
          ['TOTAL LIABILITAS + EKUITAS', formatIDR(summary.totalLiabAndEquity)],
        ],
      },
      {
        title: '3. Ringkasan Saldo Chart of Accounts (COA)',
        headers: ['Kode', 'Nama Akun COA', 'Kategori', 'Saldo Berjalan'],
        alignments: ['left', 'left', 'center', 'right'],
        rows: coaAccounts.map((a) => [a.code, a.name, a.category, formatIDR(a.balance)]),
      },
      {
        title: `4. Jurnal Umum Terbaru (${Math.min(12, journals.length)} dari ${journals.length} Jurnal)`,
        headers: ['No. Jurnal / Tgl', 'Referensi & Deskripsi', 'Dr / Cr', 'Nominal', 'Status'],
        alignments: ['left', 'left', 'left', 'right', 'center'],
        rows: journals.slice(0, 12).map((j) => [
          `${j.journalNo} (${j.date})`,
          `${j.referenceNo}: ${j.description}`,
          `Dr ${j.debitAccountCode} / Cr ${j.creditAccountCode}`,
          formatIDR(j.amount),
          j.status,
        ]),
      },
    ],
    summaryLines: [
      { label: 'Total Pendapatan Bersih B2B', value: formatIDR(summary.netRevenue) },
      { label: 'Saldo Kas & Bank Resmi', value: formatIDR(summary.cashAndBanks) },
      { label: 'Total Aset = Liabilitas + Ekuitas', value: formatIDR(summary.totalAssets) },
      { label: 'LABA BERSIH BERJALAN', value: formatIDR(summary.netProfit), highlight: true },
    ],
    notes:
      `Laporan Keuangan resmi ${entity.companyName} dihasilkan langsung dari Buku Besar Double-Entry. Jurnal Posted dilindungi aturan Periode Tutup Buku (wajib Reversal Entry).`,
    signatures: [
      { role: 'Disiapkan Oleh (Accounting)', name: `Finance Controller ${entity.companyName}` },
      { role: 'Diperiksa Oleh (Audit)', name: 'Internal Audit Manager' },
      { role: 'Disetujui Oleh (Owner)', name: entity.directorName },
    ],
    entityIdentity: entity,
    whatsappSummaryText: [
      `*LAPORAN KEUANGAN FINANCE GL — ${entity.companyName}*`,
      `Periode: ${periodLabel} | Status Neraca: *${summary.isBalanced ? 'SEIMBANG 100%' : 'CEK BALANCE'}*`,
      `Omzet Bersih: ${formatIDR(summary.netRevenue)}`,
      `Laba Bersih: *${formatIDR(summary.netProfit)}* (${summary.netMarginPct.toFixed(1)}%)`,
      `Saldo Kas & Bank Resmi: ${formatIDR(summary.cashAndBanks)}`,
      `Total Piutang (AR + PDC): ${formatIDR(summary.totalArAndGiro)}`,
      `Total Aset: ${formatIDR(summary.totalAssets)}`,
    ].join('\n'),
  };
}

export function buildSingleJournalPrintDoc(
  j: B2bJournalEntry,
  coaAccounts: B2bCoaAccount[]
): B2bPrintableDocument {
  const entity = resolveActivePrintEntity();
  const coaName = (code: string) => {
    const found = coaAccounts.find((a) => a.code === code);
    return found ? `${found.code} — ${found.name}` : code;
  };
  return {
    kind: 'FINANCE_REPORT',
    docTitle: 'Voucher Jurnal Umum (General Ledger)',
    docSubtitle: `Bukti Pembukuan Double-Entry • Sumber ${j.sourceType}`,
    docNumber: j.journalNo,
    docDate: j.date,
    referenceNo: j.referenceNo,
    statusStamp: j.status,
    stampVariant: j.status === 'POSTED' ? 'success' : 'warning',
    leftPartyTitle: 'Detail Transaksi Pembukuan',
    leftPartyLines: [
      j.description,
      `Referensi Dokumen: ${j.referenceNo}`,
      `Dibuat Oleh: ${j.createdBy}`,
      `Periode Akuntansi: ${j.period}`,
    ],
    rightMetaLines: [
      { label: 'No. Jurnal', value: j.journalNo },
      { label: 'Tanggal Jurnal', value: j.date },
      { label: 'Sumber Modul', value: j.sourceType },
      { label: 'Status Posting', value: j.status },
    ],
    tables: [
      {
        title: 'Entri Double-Entry (Debit = Kredit)',
        headers: ['Akun COA', 'Posisi', 'Debit (IDR)', 'Kredit (IDR)'],
        alignments: ['left', 'center', 'right', 'right'],
        rows: [
          [coaName(j.debitAccountCode), 'DEBIT', formatIDR(j.amount), '-'],
          [coaName(j.creditAccountCode), 'KREDIT', '-', formatIDR(j.amount)],
        ],
      },
    ],
    summaryLines: [
      { label: 'Total Debit = Total Kredit', value: formatIDR(j.amount), highlight: true },
    ],
    notes: j.reversedByJournalNo
      ? `Jurnal ini telah dibalik melalui Jurnal Pembalik ${j.reversedByJournalNo}.`
      : 'Jurnal Posted tidak dapat dihapus; koreksi wajib menggunakan Jurnal Pembalik (Reversal Entry).',
    signatures: [
      { role: 'Pembuat Jurnal', name: j.createdBy },
      { role: 'Verifikasi Accounting', name: `Finance ${entity.companyName}` },
      { role: 'Persetujuan', name: entity.directorName },
    ],
    entityIdentity: entity,
    whatsappSummaryText: [
      `*VOUCHER JURNAL GL — ${entity.companyName}*`,
      `No. Jurnal: *${j.journalNo}* (${j.date}) | Status: *${j.status}*`,
      `Ref: ${j.referenceNo} — ${j.description}`,
      `Dr: ${coaName(j.debitAccountCode)}`,
      `Cr: ${coaName(j.creditAccountCode)}`,
      `Nominal: *${formatIDR(j.amount)}*`,
    ].join('\n'),
  };
}

// ============================================================================
// PRINT PREVIEW MODAL + DEDICATED PRINT PORTAL
// ============================================================================

interface B2bDocumentPrintModalProps {
  doc: B2bPrintableDocument | null;
  onClose: () => void;
  onNotify?: (msg: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

export const B2bDocumentPrintModal: React.FC<B2bDocumentPrintModalProps> = ({
  doc,
  onClose,
  onNotify,
}) => {
  const { businessProfile } = useApp();
  const [format, setFormat] = useState<B2bPrintFormat>('A4');

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const handleAfterPrint = () => {
      document.body.removeAttribute('data-jacs-print-mode');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.removeAttribute('data-jacs-print-mode');
    };
  }, []);

  if (!doc) return null;

  const activeEntity = resolveActivePrintEntity(businessProfile);
  const resolvedDoc: B2bPrintableDocument = {
    ...doc,
    entityIdentity: activeEntity,
  };

  const handlePhysicalPrint = () => {
    document.body.setAttribute('data-jacs-print-mode', format === 'A4' ? 'b2b-a4' : 'b2b-thermal');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.removeAttribute('data-jacs-print-mode');
      }, 1500);
    }, 80);
  };

  const handleDownloadPdf = () => {
    downloadB2bDocumentPdf(resolvedDoc, format);
    onNotify?.(`PDF resmi ${doc.docNumber} (${format}) berhasil diunduh.`, 'success');
  };

  const stampClasses =
    doc.stampVariant === 'success'
      ? 'border-emerald-600 text-emerald-700 bg-emerald-50'
      : doc.stampVariant === 'danger'
      ? 'border-rose-600 text-rose-700 bg-rose-50'
      : doc.stampVariant === 'warning'
      ? 'border-amber-600 text-amber-700 bg-amber-50'
      : doc.stampVariant === 'info'
      ? 'border-cyan-600 text-cyan-700 bg-cyan-50'
      : 'border-slate-500 text-slate-700 bg-slate-100';

  const renderPaperSheet = () => {
    if (format === 'THERMAL') {
      return (
        <div className="jacs-b2b-sheet-thermal w-[302px] mx-auto bg-white text-black font-mono text-[11px] leading-snug p-4 border border-slate-300 shadow-lg">
          <div className="text-center border-b border-dashed border-black pb-2 mb-2">
            <div className="font-bold text-xs uppercase">{activeEntity.companyName}</div>
            <div className="text-[9.5px]">{activeEntity.address}</div>
            <div className="text-[9px]">NPWP: {activeEntity.npwp} • Telp: {activeEntity.phone}</div>
            <div className="text-[8.5px]">Rek: {activeEntity.bankSummary}</div>
            <div className="mt-1 inline-block px-2 py-0.5 border border-black font-bold text-[10px]">
              {doc.docTitle.toUpperCase()}
            </div>
            <div className="mt-1 font-bold text-[11px]">{doc.docNumber}</div>
            <div className="text-[10px]">
              Tgl: {doc.docDate} • [{doc.statusStamp}]
            </div>
          </div>

          <div className="border-b border-dashed border-black pb-2 mb-2 text-[10px] space-y-0.5">
            <div className="font-bold uppercase">{doc.leftPartyTitle}:</div>
            {doc.leftPartyLines.map((l, idx) => (
              <div key={idx}>{l}</div>
            ))}
          </div>

          {doc.tables.map((tbl, tIdx) => (
            <div key={tIdx} className="border-b border-dashed border-black pb-2 mb-2 space-y-1">
              {tbl.title && <div className="font-bold uppercase text-[10px]">{tbl.title}</div>}
              {tbl.rows.map((row, rIdx) => (
                <div key={rIdx} className="text-[10px]">
                  <div className="font-bold">{row[0]}</div>
                  <div className="flex justify-between text-[9.5px]">
                    <span>{row.slice(1, -1).join(' | ')}</span>
                    <span className="font-bold">{row[row.length - 1]}</span>
                  </div>
                </div>
              ))}
            </div>
          ))}

          <div className="space-y-1 border-b border-dashed border-black pb-2 mb-2 text-[10.5px]">
            {doc.summaryLines.map((s, idx) => (
              <div
                key={idx}
                className={`flex justify-between ${s.highlight ? 'font-bold text-xs border-t border-black pt-1' : ''}`}
              >
                <span>{s.label}</span>
                <span>{s.value}</span>
              </div>
            ))}
          </div>

          {doc.bankHighlightLines && doc.bankHighlightLines.length > 0 && (
            <div className="border-b border-dashed border-black pb-2 mb-2 text-[9.5px] space-y-0.5">
              <div className="font-bold">{doc.bankHighlightTitle}</div>
              {doc.bankHighlightLines.map((b, i) => (
                <div key={i}>{b}</div>
              ))}
            </div>
          )}

          {doc.notes && <div className="text-[9.5px] italic mb-2">{doc.notes}</div>}
          <div className="text-center text-[9px] pt-1">
            *** Dokumen Resmi {activeEntity.companyName} ***
          </div>
        </div>
      );
    }

    // Official A4 Sheet
    return (
      <div className="jacs-b2b-sheet-a4 w-full max-w-[794px] mx-auto bg-white text-slate-900 p-8 border border-slate-300 shadow-xl rounded-sm">
        {/* Letterhead + Stamp */}
        <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div className="flex items-start gap-3">
            {activeEntity.logoUrl ? (
              <img
                src={activeEntity.logoUrl}
                alt={`${activeEntity.companyName} Logo`}
                className="w-14 h-14 object-contain rounded-lg border border-slate-200 bg-slate-50 p-1 shrink-0"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <div className="w-14 h-14 rounded-lg border-2 border-slate-900 bg-slate-900 text-white font-black text-xl flex items-center justify-center shrink-0">
                {activeEntity.companyName.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-slate-900 uppercase">
                {activeEntity.companyName}
              </h2>
              <p className="text-xs font-semibold text-slate-700">{activeEntity.subtitle}</p>
              <p className="text-[10.5px] text-slate-600 mt-0.5 max-w-md">
                {activeEntity.address} • Telp: {activeEntity.phone} • Email: {activeEntity.email}
              </p>
              <p className="text-[10px] font-mono text-slate-600 mt-0.5">
                NPWP: <strong>{activeEntity.npwp}</strong> • Rek. Resmi: <strong>{activeEntity.bankSummary}</strong>
              </p>
            </div>
          </div>

          <div className="text-right shrink-0 flex flex-col items-end gap-2">
            <div
              className={`px-3.5 py-1.5 rounded-md border-2 font-mono font-extrabold text-xs tracking-wider uppercase -rotate-2 ${stampClasses}`}
            >
              {doc.statusStamp}
            </div>
            <div className="font-mono text-xs font-bold text-cyan-700">{doc.docNumber}</div>
          </div>
        </div>

        {/* Document Title */}
        <div className="py-3 flex items-baseline justify-between gap-2">
          <div>
            <h1 className="text-base font-extrabold uppercase tracking-wide text-slate-900">
              {doc.docTitle}
            </h1>
            {doc.docSubtitle && <p className="text-[11px] text-slate-500">{doc.docSubtitle}</p>}
          </div>
          <div className="text-xs font-mono text-slate-600">Tanggal: {doc.docDate}</div>
        </div>

        {/* Party & Metadata Box */}
        <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs mb-5">
          <div className="space-y-1">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              {doc.leftPartyTitle}
            </div>
            {doc.leftPartyLines.map((line, i) => (
              <div key={i} className={i === 0 ? 'font-bold text-slate-900 text-[12.5px]' : 'text-slate-700'}>
                {line}
              </div>
            ))}
          </div>
          <div className="space-y-1.5 border-l border-slate-200 pl-4">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Informasi Dokumen
            </div>
            {doc.rightMetaLines.map((m, i) => (
              <div key={i} className="flex justify-between gap-2">
                <span className="text-slate-500">{m.label}:</span>
                <span className="font-mono font-bold text-slate-900 text-right">{m.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Tables */}
        <div className="space-y-5">
          {doc.tables.map((tbl, tIdx) => (
            <div key={tIdx} className="space-y-1.5">
              {tbl.title && (
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                  {tbl.title}
                </h3>
              )}
              <table className="w-full text-left border-collapse border border-slate-300 text-[11.5px]">
                <thead>
                  <tr className="bg-slate-900 text-white">
                    {tbl.headers.map((h, hIdx) => (
                      <th
                        key={hIdx}
                        className={`py-2 px-2.5 font-bold border border-slate-700 ${
                          tbl.alignments?.[hIdx] === 'right'
                            ? 'text-right'
                            : tbl.alignments?.[hIdx] === 'center'
                            ? 'text-center'
                            : 'text-left'
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tbl.rows.map((row, rIdx) => (
                    <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`py-2 px-2.5 border border-slate-200 text-slate-800 ${
                            tbl.alignments?.[cIdx] === 'right'
                              ? 'text-right font-mono font-semibold'
                              : tbl.alignments?.[cIdx] === 'center'
                              ? 'text-center font-semibold'
                              : 'text-left'
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>

        {/* Summary Box */}
        {doc.summaryLines.length > 0 && (
          <div className="mt-4 flex justify-end">
            <div className="w-full max-w-sm space-y-1.5 text-xs">
              {doc.summaryLines.map((s, idx) => (
                <div
                  key={idx}
                  className={`flex justify-between px-3 py-1.5 rounded-lg ${
                    s.highlight
                      ? 'bg-cyan-50 border border-cyan-300 text-cyan-950 font-extrabold text-sm'
                      : 'text-slate-700'
                  }`}
                >
                  <span>{s.label}</span>
                  <span className="font-mono font-bold">{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Official Distributor Bank Box */}
        {doc.bankHighlightLines && doc.bankHighlightLines.length > 0 && (
          <div className="mt-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs space-y-1">
            <div className="font-extrabold text-emerald-900 flex items-center gap-1.5">
              <Landmark className="w-4 h-4 text-emerald-700" />
              <span>{doc.bankHighlightTitle || 'REKENING RESMI DISTRIBUTOR'}</span>
            </div>
            {doc.bankHighlightLines.map((line, i) => (
              <div key={i} className="font-mono text-[11px] text-slate-800">
                {line}
              </div>
            ))}
          </div>
        )}

        {/* Notes */}
        {doc.notes && (
          <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 italic">
            <strong>Catatan Resmi:</strong> {doc.notes}
          </div>
        )}

        {/* Signatures + Store Stamp */}
        {doc.signatures.length > 0 && (
          <div
            className="mt-8 pt-4 border-t border-slate-200 grid gap-6 text-center text-xs"
            style={{ gridTemplateColumns: `repeat(${doc.signatures.length}, minmax(0, 1fr))` }}
          >
            {doc.signatures.map((sig, idx) => (
              <div key={idx} className="flex flex-col items-center relative">
                <div className="font-bold text-slate-600 text-[11px]">{sig.role}</div>
                <div className="h-14 flex items-center justify-center">
                  {idx === 0 && (
                    <span className="px-2.5 py-0.5 rounded border border-cyan-600/60 text-[9px] font-mono font-bold text-cyan-800 bg-cyan-50/70 -rotate-3 uppercase tracking-wider">
                      STEMPEL: {activeEntity.stampLabel}
                    </span>
                  )}
                </div>
                <div className="w-40 border-b border-slate-400" />
                <div className="font-bold text-slate-900 mt-1 text-[11.5px]">{sig.name}</div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
          <span>
            {activeEntity.footerNote} • {activeEntity.companyName} (NPWP {activeEntity.npwp})
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-600" /> Verified Official Document
          </span>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Modal Overlay */}
      <div
        className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-5xl max-h-[92vh] rounded-3xl bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Action Toolbar */}
          <div className="px-5 py-3.5 bg-slate-900 text-white border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
                <Printer className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-sm">{doc.docTitle}</div>
                <div className="font-mono text-[11px] text-cyan-300">
                  {doc.docNumber} • Stempel: {doc.statusStamp}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Format Toggle: A4 vs Thermal/Dot-Matrix */}
              <div className="flex items-center bg-slate-800 p-1 rounded-xl border border-slate-700 text-[11px]">
                <button
                  type="button"
                  onClick={() => setFormat('A4')}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer transition ${
                    format === 'A4' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" /> A4 Resmi
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('THERMAL')}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer transition ${
                    format === 'THERMAL'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" /> Thermal / Dot-Matrix
                </button>
              </div>

              <button
                type="button"
                onClick={handlePhysicalPrint}
                className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Cetak / Print
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                className="px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Download PDF
              </button>

              <button
                type="button"
                onClick={() => shareB2bDocumentWhatsApp(resolvedDoc, onNotify)}
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Kirim WA
              </button>

              <button
                type="button"
                onClick={() => shareB2bDocumentEmail(resolvedDoc, onNotify)}
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                title="Kirim via Email"
              >
                <Mail className="w-3.5 h-3.5" /> Email
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/80 text-white cursor-pointer"
                aria-label="Tutup Preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Paper Preview Area */}
          <div className="flex-1 overflow-y-auto p-6 bg-slate-200/80 dark:bg-slate-900/90">
            {renderPaperSheet()}
          </div>

          {/* Footer info */}
          <div className="px-5 py-2.5 bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              Siap cetak langsung (window.print @media print) atau unduh file PDF asli.
            </span>
            <span className="font-mono">Mode Aktif: {format === 'A4' ? 'A4 Portrait (210mm)' : 'Thermal / Dot-Matrix (80mm)'}</span>
          </div>
        </div>
      </div>

      {/* Dedicated Print Portal mounted directly on document.body for zero-clutter @media print */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="jacs-b2b-doc-print-portal" className="jacs-print-only-portal">
            {renderPaperSheet()}
          </div>,
          document.body
        )}
    </>
  );
};
