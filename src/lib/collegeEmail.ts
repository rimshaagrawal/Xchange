import { supabase } from '@/lib/supabase';

const personalDomains = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'outlook.com', 'hotmail.com',
  'live.com', 'icloud.com', 'aol.com', 'proton.me', 'protonmail.com', 'mail.com'
]);

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateCollegeEmail(email: string, approved: readonly string[]): string | null {
  const normalized = normalizeEmail(email);
  const parts = normalized.split('@');
  if (normalized.length > 254 || parts.length !== 2 || !parts[0] ||
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(parts[0]) ||
    parts[0].startsWith('.') || parts[0].endsWith('.') || parts[0].includes('..') ||
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(parts[1])) {
    return 'Enter a valid college email address.';
  }
  if (personalDomains.has(parts[1]) || !approved.includes(parts[1])) {
    return 'This college email domain is not approved.';
  }
  return null;
}

export async function getApprovedCollegeDomains(): Promise<string[]> {
  const { data, error } = await supabase.rpc('xchange_approved_college_domains');
  if (error) throw new Error('College verification is unavailable. Please try again later.');
  return Array.isArray(data) ? data.filter((value): value is string => typeof value === 'string') : [];
}
