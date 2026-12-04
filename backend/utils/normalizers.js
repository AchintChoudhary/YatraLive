/**
 * Normalize and validate an Indian 10-digit mobile number to E.164 (+91XXXXXXXXXX).
 * Returns null if invalid.
 */
export function normalizeIndianMobile(raw) {
  if (typeof raw !== 'string') return null;
  let cleaned = raw.replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('+91')) {
    cleaned = cleaned.slice(3);
  } else if (cleaned.startsWith('91') && cleaned.length === 12) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.startsWith('0') && cleaned.length === 11) {
    cleaned = cleaned.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(cleaned)) {
    return null;
  }
  return `+91${cleaned}`;
}

/**
 * Normalize and validate Indian vehicle registration numbers:
 * - Standard state format: e.g., MP09AB1234, DL1CAB1234, MH12A1234, KA01F1234
 * - BH series format: e.g., 22BH1234AA
 * Returns normalized uppercase string without spaces/hyphens, or null if invalid.
 */
export function normalizeIndianRegistration(raw) {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\s-]/g, '').toUpperCase();
  const standardRegex = /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/;
  const bhSeriesRegex = /^\d{2}BH\d{4}[A-Z]{1,2}$/;

  if (!standardRegex.test(cleaned) && !bhSeriesRegex.test(cleaned)) {
    return null;
  }
  return cleaned;
}
