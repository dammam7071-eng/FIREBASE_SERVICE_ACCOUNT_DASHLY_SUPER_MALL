/**
 * Zero-dependency ISO/IEC 15417 Code-128B Barcode Encoder & SVG Renderer
 * Produces real, industry-standard 1D barcodes scannable by USB/Bluetooth laser
 * scanners and mobile camera scanners for warehouse shelf/box stickers.
 */

// Official Code 128 bar/space width patterns for symbol values 0..106
// Values 0..105 have 6 alternating bar/space widths (sum = 11 modules).
// Value 106 (STOP) has 7 alternating widths (sum = 13 modules).
const CODE128_PATTERNS: string[] = [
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

const START_CODE_B = 104;
const STOP_CODE = 106;

export interface EncodedCode128Bar {
  x: number;
  width: number;
}

export interface EncodedCode128Result {
  value: string;
  totalModules: number;
  quietZoneModules: number;
  bars: EncodedCode128Bar[];
}

/**
 * Encodes an ASCII string (codes 32..126) into Code-128B bars with quiet zones.
 */
export function encodeCode128B(rawValue: string): EncodedCode128Result {
  const cleanValue = (rawValue || 'DSH-1001')
    .trim()
    .replace(/[^\x20-\x7E]/g, '')
    .slice(0, 48) || 'DSH-1001';

  const codes: number[] = [START_CODE_B];
  let checksum = START_CODE_B;

  for (let i = 0; i < cleanValue.length; i++) {
    const codeVal = cleanValue.charCodeAt(i) - 32;
    const bounded = codeVal >= 0 && codeVal <= 94 ? codeVal : 16; // fallback '0'
    codes.push(bounded);
    checksum += bounded * (i + 1);
  }

  codes.push(checksum % 103);
  codes.push(STOP_CODE);

  const quietZoneModules = 10;
  let cursor = quietZoneModules;
  const bars: EncodedCode128Bar[] = [];

  for (const sym of codes) {
    const pattern = CODE128_PATTERNS[sym];
    if (!pattern) continue;
    for (let idx = 0; idx < pattern.length; idx++) {
      const w = parseInt(pattern[idx], 10);
      const isBar = idx % 2 === 0;
      if (isBar) {
        bars.push({ x: cursor, width: w });
      }
      cursor += w;
    }
  }

  const totalModules = cursor + quietZoneModules;
  return {
    value: cleanValue,
    totalModules,
    quietZoneModules,
    bars,
  };
}

/**
 * Extracts a bold, human-friendly 3-to-4 digit short number from any product
 * barcode (branded EAN-13 like 8901030841045 -> "1045", or Dashly DSH-1045 -> "1045",
 * or BC-115 -> "115") so Packing Boys can visually match the box before scanning.
 */
export function extractProductShortNumber(barcode: string): string {
  const digits = (barcode || '').replace(/\D/g, '');
  if (digits.length >= 4) return digits.slice(-4);
  if (digits.length > 0) return digits;
  const alnum = (barcode || '0000').replace(/[^A-Za-z0-9]/g, '');
  return alnum.slice(-4).toUpperCase() || '0000';
}

/**
 * Builds a standalone SVG string for Canvas / PNG export of a Code-128B barcode.
 */
export function buildCode128SvgString(value: string, heightPx = 56, barWidthPx = 2): string {
  const encoded = encodeCode128B(value);
  const svgWidth = encoded.totalModules * barWidthPx;
  const rects = encoded.bars
    .map(
      (b) =>
        `<rect x="${b.x * barWidthPx}" y="0" width="${b.width * barWidthPx}" height="${heightPx}" fill="#000000"/>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${heightPx}" viewBox="0 0 ${svgWidth} ${heightPx}"><rect width="100%" height="100%" fill="#ffffff"/>${rects}</svg>`;
}
