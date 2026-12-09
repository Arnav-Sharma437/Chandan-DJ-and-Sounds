/**
 * Normalizes a 10-digit Indian mobile number (with optional leading 0 or +91) or E.164 phone number to E.164 (+91...).
 */
export function normalizePhoneToE164(raw: string): string | null {
  const cleaned = raw.replace(/[\s()-]/g, "");
  if (/^\+\d{10,15}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^\d{10}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  if (/^0\d{10}$/.test(cleaned)) {
    return `+91${cleaned.slice(1)}`;
  }
  if (/^91\d{10}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return null;
}

/**
 * Deterministically maps an E.164 mobile number to an internal Supabase Auth email
 * so Employees can sign in with Mobile Number + PIN without requiring a Phone/SMS provider.
 */
export function phoneToInternalAuthEmail(normalizedPhone: string): string {
  const digits = normalizedPhone.replace(/^\+/, "");
  return `emp.${digits}@staff.chandandjsounds.local`;
}
