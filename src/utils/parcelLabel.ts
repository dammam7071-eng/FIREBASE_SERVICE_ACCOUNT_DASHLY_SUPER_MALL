/**
 * Utility functions for Parcel Thermal Stickers, Short Codes & Privacy Masking
 * Supports DASHLY SUPER MALL logistics workflows matching physical thermal stickers
 * (QR Code + Giant 3-4 digit short code + Masked Order Details)
 */

export interface ParcelInfo {
  fullBarcode: string;
  shortCode: string;
  maskedBarcode: string;
  maskedOrderId: string;
}

/**
 * Extracts the prominent 3 or 4 digit short code from a parcel barcode or order ID.
 * E.g., 'PHB0772202703S' -> '703'
 *       'PHB2230650840S' -> '840'
 *       'PCK-849102'     -> '102'
 */
export function extractShortCode(parcelBarcode?: string, orderId?: string): string {
  if (parcelBarcode) {
    const clean = parcelBarcode.trim();
    // Check for trailing letter like 'S' in PHB0772202703S
    const stripped = clean.endsWith('S') || clean.endsWith('s') ? clean.slice(0, -1) : clean;
    // Extract last 3 digits
    const digitsOnly = stripped.replace(/\D/g, '');
    if (digitsOnly.length >= 3) {
      return digitsOnly.slice(-3);
    }
  }

  if (orderId) {
    const digits = orderId.replace(/\D/g, '');
    if (digits.length >= 3) {
      return digits.slice(-3);
    }
  }

  return '703'; // Default fallback
}

/**
 * Masks leading numbers of an Order ID, exposing only the trailing 3 or 4 digits.
 * E.g., 'ORD-85983375' -> 'ORD-•••••375'
 *       'NSAIB0079447050-R1' -> 'NSAIB••••••7050'
 */
export function maskOrderNumber(orderId: string, visibleDigits: number = 4): string {
  if (!orderId) return '';
  const clean = orderId.trim();

  // If order ends with suffix like -R1, preserve suffix or extract main digits
  const suffixMatch = clean.match(/(-\w+)$/);
  const suffix = suffixMatch ? suffixMatch[1] : '';
  const mainPart = suffix ? clean.slice(0, -suffix.length) : clean;

  const prefixMatch = mainPart.match(/^([A-Za-z]+[-_]?)/);
  const prefix = prefixMatch ? prefixMatch[1] : 'ORD-';
  const numericPart = mainPart.slice(prefix.length);

  if (numericPart.length <= visibleDigits) {
    return clean;
  }

  const masked = '••••••' + numericPart.slice(-visibleDigits);
  return `${prefix}${masked}${suffix}`;
}

/**
 * Masks parcel barcode for vendor view, e.g. 'PHB0772202703S' -> 'PHB••••••703'
 */
export function maskParcelBarcode(parcelBarcode: string): string {
  if (!parcelBarcode) return '';
  const shortCode = extractShortCode(parcelBarcode);
  const prefix = parcelBarcode.startsWith('PHB') ? 'PHB' : 'PKG';
  return `${prefix}••••••${shortCode}`;
}

/**
 * Generates an authentic logistics parcel barcode with guaranteed 3-digit shortcode
 * Format: PHB + 7 digits + 3 shortcode digits + S (e.g. PHB0772202703S)
 */
export function generateLogisticsBarcode(preferredShortCode?: string): {
  parcelBarcode: string;
  shortCode: string;
} {
  const shortCode =
    preferredShortCode && preferredShortCode.length === 3
      ? preferredShortCode
      : Math.floor(100 + Math.random() * 900).toString();
  const seedPrefix = Math.floor(1000000 + Math.random() * 9000000).toString();
  const parcelBarcode = `PHB${seedPrefix}${shortCode}S`;
  return { parcelBarcode, shortCode };
}
