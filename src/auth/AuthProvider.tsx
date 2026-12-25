import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { getApprovedCollegeDomains, validateCollegeEmail } from '@/lib/collegeEmail';

type AuthState = {
  session: Session | null;
  ready: boolean;
  verified: boolean;
  recovery: boolean;
  error: string;
  demo: boolean;
  enterDemo: () => void;
  exitDemo: () => void;
  finishRecovery: () => void;
};

const AuthContext = createContext<AuthState | null>(null);
const recoveryKey = 'xchange-password-recovery';
const demoKey = 'xchange-demo-session';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const [demo, setDemo] = useState(() => sessionStorage.getItem(demoKey) === '1');
  const [recovery, setRecovery] = useState(() => sessionStorage.getItem(recoveryKey) === '1');

  useEffect(() => {
    let active = true;
    let generation = 0;
    async function applySession(next: Session | null) {
      const current = ++generation;
      if (!active) return;
      setSession(next);
      if (next) {
        sessionStorage.removeItem(demoKey);
        setDemo(false);
      }
      setVerified(false);
      setError('');
      if (!next?.user.email || !next.user.email_confirmed_at) {
        setReady(true);
        return;
      }
      setReady(false);
      try {
        const domains = await getApprovedCollegeDomains();
        if (!active || current !== generation) return;
        const issue = validateCollegeEmail(next.user.email, domains);
        if (issue) { setError(issue); return; }
        const { error: profileError } = await supabase.rpc('xchange_ensure_profile');
        if (!active || current !== generation) return;
        if (profileError) throw new Error('Your profile could not be prepared. Contact the administrator.');
        setVerified(true);
      } catch (cause) {
        if (active && current === generation) setError(cause instanceof Error ? cause.message : 'Verification failed.');
      } finally {
        if (active && current === generation) setReady(true);
      }
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') {
        sessionStorage.setItem(recoveryKey, '1');
        setRecovery(true);
      }
      // Supabase auth callbacks must not await another Supabase request.
      window.setTimeout(() => { if (active) void applySession(next); }, 0);
    });
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active || generation > 0) return;
      if (sessionError) { setError(sessionError.message); setReady(true); }
      else void applySession(data.session);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  function finishRecovery() {
    sessionStorage.removeItem(recoveryKey);
    setRecovery(false);
  }
  function enterDemo() {
    if (session) return;
    sessionStorage.setItem(demoKey, '1');
    setDemo(true);
  }
  function exitDemo() {
    sessionStorage.removeItem(demoKey);
    setDemo(false);
  }
  return <AuthContext.Provider value={{ session, ready, verified, recovery, error, demo, enterDemo, exitDemo, finishRecovery }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider is required');
  return context;
}
