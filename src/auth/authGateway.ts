import { supabase } from '@/lib/supabase';
import { getApprovedCollegeDomains, normalizeEmail, validateCollegeEmail } from '@/lib/collegeEmail';

async function approvedEmail(email: string) {
  const normalized = normalizeEmail(email);
  const issue = validateCollegeEmail(normalized, await getApprovedCollegeDomains());
  if (issue) throw new Error(issue);
  return normalized;
}

export async function signUpCollege(email: string, password: string, name: string) {
  return supabase.auth.signUp({
    email: await approvedEmail(email), password,
    options: { data: { name: name.trim(), full_name: name.trim() } }
  });
}

export async function signInCollege(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email: await approvedEmail(email), password });
}

export function verifySignupCode(email: string, token: string) {
  return supabase.auth.verifyOtp({ email: normalizeEmail(email), token, type: 'signup' });
}

export async function resendSignupCode(email: string) {
  return supabase.auth.resend({ email: await approvedEmail(email), type: 'signup' });
}

export async function requestPasswordReset(email: string, redirectTo: string) {
  return supabase.auth.resetPasswordForEmail(await approvedEmail(email), { redirectTo });
}

export function updatePassword(password: string) {
  return supabase.auth.updateUser({ password });
}
