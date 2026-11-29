import { ThermalPaperWidth } from '../types';

export const THERMAL_PRINT_SETTINGS_STORAGE_KEY = 'jacs_thermal_print_settings';

export interface ThermalPrintSettings {
  paperWidth: ThermalPaperWidth;
  autoPrintAfterSale: boolean;
}

const DEFAULT_THERMAL_PRINT_SETTINGS: ThermalPrintSettings = {
  paperWidth: '80mm',
  autoPrintAfterSale: false,
};

export function loadThermalPrintSettings(fallbackProfile?: {
  thermalPaperWidth?: ThermalPaperWidth;
  autoPrintReceiptAfterSale?: boolean;
}): ThermalPrintSettings {
  let stored: Partial<ThermalPrintSettings> | null = null;
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem(THERMAL_PRINT_SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          stored = parsed;
        }
      }
    }
  } catch {
    stored = null;
  }

  const profileWidth =
    fallbackProfile?.thermalPaperWidth === '58mm' || fallbackProfile?.thermalPaperWidth === '80mm'
      ? fallbackProfile.thermalPaperWidth
      : undefined;
  const storedWidth =
    stored?.paperWidth === '58mm' || stored?.paperWidth === '80mm'
      ? stored.paperWidth
      : undefined;

  const paperWidth: ThermalPaperWidth =
    profileWidth ?? storedWidth ?? DEFAULT_THERMAL_PRINT_SETTINGS.paperWidth;

  const autoPrintAfterSale: boolean =
    typeof fallbackProfile?.autoPrintReceiptAfterSale === 'boolean'
      ? fallbackProfile.autoPrintReceiptAfterSale
      : typeof stored?.autoPrintAfterSale === 'boolean'
        ? stored.autoPrintAfterSale
        : DEFAULT_THERMAL_PRINT_SETTINGS.autoPrintAfterSale;

  return { paperWidth, autoPrintAfterSale };
}

export function saveThermalPrintSettings(settings: Partial<ThermalPrintSettings>): ThermalPrintSettings {
  const current = loadThermalPrintSettings();
  const next: ThermalPrintSettings = {
    paperWidth:
      settings.paperWidth === '58mm' || settings.paperWidth === '80mm'
        ? settings.paperWidth
        : current.paperWidth,
    autoPrintAfterSale:
      typeof settings.autoPrintAfterSale === 'boolean'
        ? settings.autoPrintAfterSale
        : current.autoPrintAfterSale,
  };
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THERMAL_PRINT_SETTINGS_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('jacs_thermal_print_settings_updated', { detail: next }));
    }
  } catch {
    // ignore storage quota error
  }
  return next;
}

// ============================================================================
// ISO/IEC 15417 CODE 128B BARCODE ENCODER (100% SCANNABLE BY LASER/CMOS)
// ============================================================================
// Complete 107 Code128 symbol patterns (values 0..106)
// Each entry represents alternating bar/space widths (sum = 11, Stop = 13)
const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

export interface EncodedBarcodeBar {
  x: number;
  width: number;
}

export interface EncodedCode128Result {
  bars: EncodedBarcodeBar[];
  totalModules: number;
  sanitizedValue: string;
}

/**
 * Encodes any printable ASCII string (32..126) into a valid ISO/IEC 15417 Code 128B barcode
 * complete with Start-B (104), Modulo-103 checksum, Stop (106), and 10-module quiet zones.
 */
export function encodeCode128B(rawValue: string): EncodedCode128Result {
  const cleaned = String(rawValue || '00000000')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .slice(0, 32) || '00000000';

  const START_B = 104;
  const STOP = 106;
  const codes: number[] = [START_B];
  let checksum = START_B;

  for (let i = 0; i < cleaned.length; i++) {
    const codeValue = Math.max(0, Math.min(94, cleaned.charCodeAt(i) - 32));
    codes.push(codeValue);
    checksum += codeValue * (i + 1);
  }

  codes.push(checksum % 103);
  codes.push(STOP);

  const quietZone = 10;
  let cursor = quietZone;
  const bars: EncodedBarcodeBar[] = [];

  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code] || CODE128_PATTERNS[0];
    for (let idx = 0; idx < pattern.length; idx++) {
      const moduleWidth = Number(pattern[idx]);
      const isBar = idx % 2 === 0;
      if (isBar) {
        bars.push({ x: cursor, width: moduleWidth });
      }
      cursor += moduleWidth;
    }
  }

  return {
    bars,
    totalModules: cursor + quietZone,
    sanitizedValue: cleaned,
  };
}

/**
 * Triggers window.print() while cleanly injecting a temporary `@page` rule and body print mode
 * so only the targeted print portal renders with zero stray margins or extra blank pages.
 */
export function triggerScopedPrint(
  mode: 'thermal-58mm' | 'thermal-80mm' | 'shelf-a4',
  onAfterPrint?: () => void
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const existingStyle = document.getElementById('jacs-dynamic-page-print-style');
  if (existingStyle) existingStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'jacs-dynamic-page-print-style';
  if (mode === 'thermal-58mm') {
    styleEl.textContent = `
      @page { size: 58mm auto; margin: 0 !important; }
      @media print {
        html, body { width: 58mm !important; margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
      }
    `;
  } else if (mode === 'thermal-80mm') {
    styleEl.textContent = `
      @page { size: 80mm auto; margin: 0 !important; }
      @media print {
        html, body { width: 80mm !important; margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
      }
    `;
  } else {
    styleEl.textContent = `
      @page { size: A4 portrait; margin: 6mm !important; }
      @media print {
        html, body { width: 210mm !important; margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
      }
    `;
  }
  document.head.appendChild(styleEl);

  const prevMode = document.body.getAttribute('data-jacs-print-mode');
  document.body.setAttribute('data-jacs-print-mode', mode);

  const cleanup = () => {
    if (prevMode) {
      document.body.setAttribute('data-jacs-print-mode', prevMode);
    } else {
      document.body.removeAttribute('data-jacs-print-mode');
    }
    const injected = document.getElementById('jacs-dynamic-page-print-style');
    if (injected) injected.remove();
    window.removeEventListener('afterprint', cleanup);
    onAfterPrint?.();
  };

  window.addEventListener('afterprint', cleanup);

  // Give browser 60ms to apply portal styles before opening system print dialog
  window.setTimeout(() => {
    window.print();
    // Fallback cleanup in case afterprint doesn't fire in certain embedded browsers
    window.setTimeout(() => {
      if (document.body.getAttribute('data-jacs-print-mode') === mode) {
        cleanup();
      }
    }, 1500);
  }, 60);
}
