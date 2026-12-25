import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { Button, Kicker, Logo } from '@/components';
import { supabase } from '@/lib/supabase';
import { normalizeEmail } from '@/lib/collegeEmail';
import { requestPasswordReset, resendSignupCode, signInCollege, signUpCollege, updatePassword, verifySignupCode } from '@/auth/authGateway';
import { useAuth } from '@/auth/AuthProvider';
import { WorldSettingsButton } from '@/world/WorldSettings';
import './auth.css';

type Mode = 'login' | 'signup' | 'verify' | 'forgot' | 'reset';
const pendingKey = 'xchange-pending-signup-email';
const cooldownKey = 'xchange-otp-resend-after';
const nextKey = 'xchange-auth-next';

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export function AuthPage({ mode, navigate, embedded = false }: { mode: Mode; navigate: (path: string) => void; embedded?: boolean }) {
  const auth = useAuth();
  const [email, setEmail] = useState(() => mode === 'verify' ? sessionStorage.getItem(pendingKey) || '' : '');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState<string[]>(Array(6).fill(''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(Date.now);
  const [resendAfter, setResendAfter] = useState(() => Number(sessionStorage.getItem(cooldownKey)) || 0);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const seconds = Math.max(0, Math.ceil((resendAfter - now) / 1000));

  useEffect(() => {
    if (mode !== 'verify') return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [mode]);

  useEffect(() => {
    if (!auth.ready || !auth.verified || auth.recovery || mode === 'reset' || mode === 'forgot') return;
    const next = sessionStorage.getItem(nextKey);
    sessionStorage.removeItem(nextKey);
    sessionStorage.removeItem(pendingKey);
    sessionStorage.removeItem(cooldownKey);
    navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');
  }, [auth.ready, auth.verified, auth.recovery, mode, navigate]);

  function startCooldown() {
    const until = Date.now() + 60000;
    sessionStorage.setItem(cooldownKey, String(until));
    setResendAfter(until);
    setNow(Date.now());
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(''); setNotice(''); setBusy(true);
    try {
      if (mode === 'reset') {
        if (!auth.session || !auth.recovery) throw new Error('Open the password reset link from your email first.');
        const { error: updateError } = await updatePassword(password);
        if (updateError) throw updateError;
        auth.finishRecovery();
        setNotice('Password updated. You can now continue.');
        navigate('/dashboard');
      } else if (mode === 'verify') {
        if (!email || code.join('').length !== 6) throw new Error('Enter the six-digit code from your email.');
        const { error: verifyError } = await verifySignupCode(email, code.join(''));
        if (verifyError) {
          if (verifyError.status === 429) throw new Error('Too many attempts. Please wait before trying again.');
          throw new Error('Invalid or expired code. Try again or request a new code.');
        }
        setNotice('Email verified. Opening your workspace…');
      } else {
        const normalized = normalizeEmail(email);
        if (mode === 'signup') {
          const { data, error: signupError } = await signUpCollege(normalized, password, name);
          if (signupError) throw signupError;
          if (data.session) {
            await supabase.auth.signOut();
            throw new Error('Email confirmation must be enabled in Supabase. Contact the administrator.');
          }
          sessionStorage.setItem(pendingKey, normalized);
          startCooldown();
          navigate('/verify-email');
        } else if (mode === 'login') {
          const { error: loginError } = await signInCollege(normalized, password);
          if (loginError?.message.toLowerCase().includes('email not confirmed')) {
            sessionStorage.setItem(pendingKey, normalized);
            navigate('/verify-email');
          } else if (loginError) throw loginError;
        } else {
          const { error: resetError } = await requestPasswordReset(normalized, window.location.origin + '/reset-password');
          if (resetError) throw resetError;
          setNotice('If an account exists, a password reset link has been sent.');
        }
      }
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function resend() {
    if (busy || seconds > 0 || !email) return;
    setBusy(true); setError(''); setNotice('');
    try {
      // Start the cooldown even on failure to prevent repeated requests.
      startCooldown();
      const { error: resendError } = await resendSignupCode(email);
      if (resendError) throw resendError;
      setNotice('A new verification code has been sent.');
      setCode(Array(6).fill(''));
      inputs.current[0]?.focus();
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  function fillCode(index: number, value: string) {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length >= 6) index = 0;
    const digits = cleaned.slice(0, 6 - index);
    setCode(previous => {
      const next = [...previous];
      if (!digits) next[index] = '';
      else [...digits].forEach((digit, offset) => { next[index + offset] = digit; });
      return next;
    });
    setError('');
    if (digits) inputs.current[Math.min(index + digits.length, 5)]?.focus();
  }

  const titles: Record<Mode, string> = {
    login: 'Good to see you again.', signup: 'Make your first swap.',
    verify: 'Verify your college email.', forgot: 'Reset your password.', reset: 'Choose a new password.'
  };
  return <div className="auth-shell">
    {!embedded && <WorldSettingsButton />}
    <div className="auth-visual">
      <div className="auth-visual-top"><Logo light /><span>For students, by students.</span></div>
      <div className="auth-visual-copy"><Kicker>Campus is full of teachers</Kicker>
        <h1>Bring your next <em>breakthrough</em> closer.</h1><p>One good conversation can change how you see a problem.</p>
      </div>
    </div>
    <div className="auth-form-side">
      <button className="back-button" onClick={() => navigate(mode === 'verify' || mode === 'forgot' || mode === 'reset' ? '/login' : '/')}><ArrowLeft size={16} /> Back</button>
      <div className="auth-form-wrap">
        <div className="mobile-auth-logo"><Logo /></div>
        <Kicker>{mode === 'verify' ? 'Email verification' : mode === 'signup' ? 'Start your profile' : 'Account access'}</Kicker>
        <h1>{titles[mode]}</h1>
        <p className="auth-sub">{mode === 'verify' ? `Enter the six-digit code sent to ${email || 'your college email'}.` :
          mode === 'signup' ? 'Use your approved college email to join Xchange.' :
          mode === 'forgot' ? 'We’ll email you a secure password reset link.' :
          mode === 'reset' ? 'Enter a new password for your account.' : 'Log in with your college email and password.'}</p>
        {auth.error && <p className="otp-error" role="alert">{auth.error}</p>}
        <form className="auth-form" onSubmit={submit}>
          {(mode === 'login' || mode === 'signup' || mode === 'forgot') && <>
            <label className="field-label" htmlFor="auth-email">College email</label>
            <input id="auth-email" className="field" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
          </>}
          {mode === 'signup' && <>
            <label className="field-label" htmlFor="auth-name">Your name</label>
            <input id="auth-name" className="field" autoComplete="name" required value={name} onChange={e => setName(e.target.value)} />
          </>}
          {(mode === 'login' || mode === 'signup' || mode === 'reset') && <>
            <label className="field-label" htmlFor="auth-password">Password</label>
            <input id="auth-password" className="field" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={mode === 'login' ? undefined : 8} required value={password} onChange={e => setPassword(e.target.value)} />
          </>}
          {mode === 'verify' && <div className="otp-inputs" role="group" aria-label="Six-digit verification code">
            {code.map((digit, index) => <input key={index} ref={element => { inputs.current[index] = element; }}
              aria-label={`Code digit ${index + 1}`} inputMode="numeric" autoComplete={index === 0 ? 'one-time-code' : 'off'}
              value={digit} onFocus={e => e.target.select()} onChange={e => fillCode(index, e.target.value)}
              onPaste={e => { e.preventDefault(); fillCode(index, e.clipboardData.getData('text')); }}
              onKeyDown={e => { if (e.key === 'Backspace' && !digit && index > 0) inputs.current[index - 1]?.focus(); }} />)}
          </div>}
          {error && <p className="otp-error" role="alert">{error}</p>}
          {notice && <p className="auth-feedback" role="status">{notice}</p>}
          <Button type="submit" size="lg" disabled={busy || (mode === 'verify' && (!email || code.join('').length !== 6)) ||
            (mode === 'reset' && (!auth.session || !auth.recovery))}>
            {busy ? 'Please wait…' : mode === 'verify' ? 'Verify email' : mode === 'signup' ? 'Create account' :
              mode === 'forgot' ? 'Send reset link' : mode === 'reset' ? 'Update password' : 'Log in'} <ArrowRight size={16} />
          </Button>
        </form>
        {(mode === 'signup' || mode === 'login') && !auth.session && <div className="auth-demo-option">
          <div className="auth-divider"><span>or</span></div>
          <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => {
            auth.enterDemo();
            sessionStorage.removeItem(nextKey);
            navigate('/dashboard');
          }}>Continue with demo account</Button>
          <p className="auth-note">Explore the local demo workspace without an email.</p>
        </div>}
        {mode === 'verify' && <div className="otp-footer-links">
          <button type="button" disabled={busy || seconds > 0 || !email} onClick={resend}>{seconds ? `Resend in ${seconds}s` : 'Resend code'}</button>
          <button type="button" onClick={() => navigate('/signup')}>Change email</button>
        </div>}
        {mode === 'login' && <p className="auth-switch"><button onClick={() => navigate('/forgot-password')}>Forgot password?</button></p>}
        {mode === 'reset' && auth.recovery && <p className="auth-switch"><button onClick={async () => {
          const { error: signoutError } = await supabase.auth.signOut();
          if (signoutError) { setError(signoutError.message); return; }
          auth.finishRecovery(); navigate('/login');
        }}>Cancel reset</button></p>}
        {auth.session && !auth.verified && !auth.recovery && <p className="auth-switch"><button onClick={async () => {
          const { error: signoutError } = await supabase.auth.signOut();
          if (signoutError) setError(signoutError.message);
        }}>Sign out and try another account</button></p>}
        {(mode === 'login' || mode === 'signup') && <p className="auth-switch">
          {mode === 'login' ? 'New to Xchange? ' : 'Already have an account? '}
          <button onClick={() => navigate(mode === 'login' ? '/signup' : '/login')}>{mode === 'login' ? 'Create an account' : 'Log in'}</button>
        </p>}
        <p className="auth-note"><ShieldCheck size={14} /> Secure college email verification</p>
      </div>
    </div>
  </div>;
}
