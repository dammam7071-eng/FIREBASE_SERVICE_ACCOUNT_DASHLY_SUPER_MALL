/**
 * Dashly Super Mall — Client-Side Security & Credential Hardening Utilities
 *
 * Implements:
 * 1. RFC 2898 PBKDF2-HMAC-SHA256 salted password hashing (with CSPRNG 128-bit salts)
 *    and constant-time verification — zero plaintext passwords persisted in Firestore or localStorage.
 * 2. Weak / default password rejection.
 * 3. Cryptographically secure 4-digit OTP generation via Web Crypto CSPRNG.
 * 4. Strict raster image upload & URL validation (blocks SVG/HTML/JS injection vectors).
 * 5. Development-only logging guard so production consoles stay clean.
 */

const HASH_PREFIX = 'pbkdf2_sha256';
const DEFAULT_ITERATIONS = 10000;

export const NON_LOGIN_MARKERS = new Set([
  'NO_LOGIN',
  'GOOGLE_AUTH_ONLY',
  'PASSWORD_RESET_REQUIRED',
]);

const WEAK_PASSWORDS = new Set([
  'admin123',
  'dashly123',
  'rider123',
  'password',
  'password123',
  '1234',
  '12345',
  '123456',
  '12345678',
  '0000',
  '000000',
  'qwerty',
  'admin',
  'staff123',
]);

// FIPS 180-4 SHA-256 Round Constants
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const textEncoder = new TextEncoder();

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

function sha256Bytes(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

function hmacSha256(key: Uint8Array, msg: Uint8Array): Uint8Array {
  const blockSize = 64;
  let k = key;
  if (k.length > blockSize) {
    k = sha256Bytes(k);
  }
  const oKeyPad = new Uint8Array(blockSize + 32);
  const iKeyPad = new Uint8Array(blockSize + msg.length);

  for (let i = 0; i < blockSize; i++) {
    const kb = i < k.length ? k[i] : 0;
    oKeyPad[i] = kb ^ 0x5c;
    iKeyPad[i] = kb ^ 0x36;
  }
  iKeyPad.set(msg, blockSize);
  const innerHash = sha256Bytes(iKeyPad);
  oKeyPad.set(innerHash, blockSize);
  return sha256Bytes(oKeyPad);
}

function pbkdf2Sha256(password: string, salt: Uint8Array, iterations: number): Uint8Array {
  const passBytes = textEncoder.encode(password);
  const saltBlock = new Uint8Array(salt.length + 4);
  saltBlock.set(salt);
  saltBlock[salt.length + 3] = 1; // INT_32_BE(1)

  let u = hmacSha256(passBytes, saltBlock);
  const dk = new Uint8Array(u);

  for (let i = 1; i < iterations; i++) {
    u = hmacSha256(passBytes, u);
    for (let j = 0; j < 32; j++) {
      dk[j] ^= u[j];
    }
  }
  return dk;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function generateRandomSaltBytes(length = 16): Uint8Array {
  const buf = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < length; i++) {
      buf[i] = Math.floor(Math.random() * 256);
    }
  }
  return buf;
}

/**
 * Constant-time string comparison to prevent timing side-channels.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export function isNonLoginMarker(stored?: string | null): boolean {
  const clean = String(stored || '').trim();
  return !clean || NON_LOGIN_MARKERS.has(clean);
}

export function isHashedCredential(stored?: string | null): boolean {
  const clean = String(stored || '').trim();
  return clean.startsWith(`${HASH_PREFIX}$`);
}

/**
 * Checks whether a user-chosen password is weak or a known default credential.
 */
export function isWeakDefaultPassword(password: string): boolean {
  const clean = String(password || '').trim().toLowerCase();
  if (!clean) return true;
  return WEAK_PASSWORDS.has(clean);
}

/**
 * Validates password strength for new/reset staff & rider accounts.
 */
export function validateNewPassword(
  password: string,
  minLength = 6
): { valid: boolean; error?: string } {
  const clean = String(password || '').trim();
  if (clean.length < minLength) {
    return {
      valid: false,
      error: `सुरक्षा के लिए पासवर्ड कम से कम ${minLength} अक्षरों/अंकों का होना चाहिए।`,
    };
  }
  if (clean.length > 128) {
    return {
      valid: false,
      error: 'पासवर्ड 128 अक्षरों से अधिक नहीं हो सकता।',
    };
  }
  if (isWeakDefaultPassword(clean)) {
    return {
      valid: false,
      error: 'यह बहुत सामान्य/डिफ़ॉल्ट पासवर्ड है। कृपया कोई अनोखा व मज़बूत पासवर्ड चुनें।',
    };
  }
  return { valid: true };
}

/**
 * Hashes a plaintext password using PBKDF2-HMAC-SHA256 with a random 128-bit salt.
 * Output length is 117 chars, fitting cleanly within Firestore's 160-char rule limit.
 */
export function hashCredential(plainPassword: string): string {
  const clean = String(plainPassword || '').trim();
  if (!clean || isNonLoginMarker(clean) || isHashedCredential(clean)) {
    return clean;
  }
  const salt = generateRandomSaltBytes(16);
  const dk = pbkdf2Sha256(clean, salt, DEFAULT_ITERATIONS);
  return `${HASH_PREFIX}$${DEFAULT_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(dk)}`;
}

/**
 * Verifies a plaintext password against a stored PBKDF2 hash (or legacy plaintext for seamless upgrade).
 * Always rejects non-login markers like NO_LOGIN / GOOGLE_AUTH_ONLY / PASSWORD_RESET_REQUIRED.
 */
export function verifyCredential(plainInput: string, storedValue?: string | null): boolean {
  const input = String(plainInput || '');
  const stored = String(storedValue || '').trim();
  if (!input || !stored || isNonLoginMarker(stored)) {
    return false;
  }

  if (isHashedCredential(stored)) {
    const parts = stored.split('$');
    if (parts.length !== 4) return false;
    const iterations = Number(parts[1]);
    if (!Number.isFinite(iterations) || iterations < 1000 || iterations > 200000) {
      return false;
    }
    const saltBytes = hexToBytes(parts[2]);
    if (!saltBytes || saltBytes.length < 8) return false;
    const derivedHex = bytesToHex(pbkdf2Sha256(input, saltBytes, iterations));
    return timingSafeEqual(derivedHex, parts[3].toLowerCase());
  }

  // Legacy plaintext compatibility (caller auto-upgrades to PBKDF2 hash upon match)
  return timingSafeEqual(input, stored);
}

/**
 * Generates a cryptographically strong 4-digit delivery OTP (1000-9999).
 */
export function generateSecureOtp(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return String(1000 + (buf[0] % 9000));
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

/**
 * Strict raster image file validator (blocks SVG/HTML/executable uploads and oversized files).
 */
export function validateImageFile(
  file: File,
  maxSizeBytes = 5 * 1024 * 1024
): { valid: boolean; error?: string } {
  if (!file) {
    return { valid: false, error: 'कृपया एक वैध फोटो चुनें।' };
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase())) {
    return {
      valid: false,
      error: 'केवल JPG, PNG या WebP फोटो की अनुमति है (SVG या अन्य फाइलें सुरक्षित कारणों से अवरुद्ध हैं)।',
    };
  }
  if (file.name && !ALLOWED_IMAGE_EXTENSIONS.test(file.name)) {
    return {
      valid: false,
      error: 'अमान्य फाइल एक्सटेंशन — कृपया .jpg, .png या .webp फोटो अपलोड करें।',
    };
  }
  if (file.size <= 0 || file.size > maxSizeBytes) {
    const maxMb = (maxSizeBytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
    return {
      valid: false,
      error: `फोटो का साइज़ अधिकतम ${maxMb} MB तक होना चाहिए।`,
    };
  }
  return { valid: true };
}

/**
 * Validates that a data URL is strictly a safe raster image (JPEG/PNG/WebP/GIF) and within byte bounds.
 * Explicitly blocks data:image/svg+xml and data:text/html XSS vectors.
 */
export function isSafeRasterImageDataUrl(dataUrl: string, maxChars = 250000): boolean {
  const raw = String(dataUrl || '').trim();
  if (!raw || raw.length > maxChars) return false;
  return /^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-z0-9+/=]+$/i.test(raw);
}

/**
 * Masks sensitive OTPs and passwords before persisting notification logs to browser localStorage.
 */
export function maskSensitiveLogText(text: string): string {
  return String(text || '')
    .replace(/(पासवर्ड\s*[:\-]\s*)([^\s|।]+)/gi, '$1••••••')
    .replace(/(password\s*[:\-]\s*)([^\s|]+)/gi, '$1••••••')
    .replace(/(OTP\s*[:\-\[]\s*)(\d{4,6})/gi, '$1••••');
}

/**
 * Development-only logger — completely silent in production builds.
 */
export function devLog(...args: unknown[]): void {
  if (import.meta.env.DEV) {
    console.log(...args);
  }
}
