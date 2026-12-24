import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Globe2,
  Mail,
  Play,
  ShieldCheck,
  ThumbsUp,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { Avatar, Badge, Button, Card } from '@/components';

export const ALLOWED_COLLEGE_DOMAINS = [
  'northbridge.edu',
  'college.edu',
  'iitd.ac.in',
  'stanford.edu',
  'mit.edu',
  'berkeley.edu',
] as const;

export const DEMO_OTP_CODE = '482910';

export function checkCollegeDomain(email: string): { valid: boolean; domain: string } {
  const parts = email.trim().toLowerCase().split('@');
  const domain = parts.length === 2 ? parts[1] : '';
  const valid =
    Boolean(domain) &&
    (ALLOWED_COLLEGE_DOMAINS.some((allowed) => domain === allowed || domain.endsWith(`.${allowed}`)) ||
      domain.endsWith('.edu') ||
      domain.endsWith('.ac.in'));
  return { valid, domain };
}

export function CollegeOtpVerification({
  email,
  onVerified,
  onBack,
}: {
  email: string;
  onVerified: () => void;
  onBack: () => void;
}) {
  const domainCheck = useMemo(() => checkCollegeDomain(email), [email]);
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);

  const code = digits.join('');

  const handleDigitChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '').slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    setError('');
    if (clean && index < 5) {
      const nextInput = document.getElementById(`otp-digit-${index + 1}`);
      nextInput?.focus();
    }
  };

  const handleVerify = () => {
    if (code.length < 6) {
      setError('Enter all 6 digits of your verification code.');
      return;
    }
    if (code !== DEMO_OTP_CODE) {
      setError(`Invalid code. For this demo, use ${DEMO_OTP_CODE}.`);
      return;
    }
    onVerified();
  };

  return (
    <div className="verification-card otp-card">
      <div className="verification-icon"><Mail size={22} /></div>
      <h3>Verify your college email</h3>
      <p>
        We sent a 6-digit OTP to <strong>{email || 'you@northbridge.edu'}</strong>.
      </p>
      <div className={`domain-status-pill ${domainCheck.valid ? 'valid' : 'invalid'}`}>
        {domainCheck.valid ? <ShieldCheck size={14} /> : <X size={14} />}
        <span>
          {domainCheck.valid
            ? `Allowlisted domain: ${domainCheck.domain}`
            : `Domain not in allowlist: ${domainCheck.domain || 'unknown'}`}
        </span>
      </div>
      <div className="otp-inputs" role="group" aria-label="6-digit OTP">
        {digits.map((digit, index) => (
          <input
            key={index}
            id={`otp-digit-${index}`}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={digit}
            onChange={(e) => handleDigitChange(index, e.target.value)}
            aria-label={`Digit ${index + 1}`}
          />
        ))}
      </div>
      <div className="otp-demo-hint">
        Demo code: <code>{DEMO_OTP_CODE}</code>{' '}
        <button type="button" onClick={() => setDigits(DEMO_OTP_CODE.split(''))}>Auto-fill</button>
      </div>
      {error && <p className="otp-error">{error}</p>}
      <div className="otp-actions">
        <Button onClick={handleVerify}>Verify & continue <CheckCircle2 size={15} /></Button>
        <div className="otp-footer-links">
          <button type="button" onClick={() => setResent(true)}>
            {resent ? 'OTP resent ✓' : 'Resend code'}
          </button>
          <button type="button" onClick={onBack}>Change email</button>
        </div>
      </div>
    </div>
  );
}

export function DomainAllowlistCard({ email }: { email: string }) {
  const { valid, domain } = checkCollegeDomain(email);
  return (
    <Card className="feature-subcard">
      <div className="card-heading">
        <div>
          <span className="card-eyebrow">Verification status</span>
          <h3>College domain allowlist</h3>
        </div>
        <Badge tone={valid ? 'cream' : 'pink'} dot>
          {valid ? 'Verified campus' : 'Pending check'}
        </Badge>
      </div>
      <p className="muted-copy">
        Signed in as <strong>{email}</strong> ({domain || 'unknown domain'}).
      </p>
      <div className="allowlist-chips">
        {ALLOWED_COLLEGE_DOMAINS.map((allowed) => (
          <span key={allowed} className={`allowlist-chip ${domain === allowed ? 'current' : ''}`}>
            {domain === allowed && <Check size={12} />} @{allowed}
          </span>
        ))}
      </div>
    </Card>
  );
}

const ALL_LANGUAGES = ['English', 'Hindi', 'Spanish', 'French', 'German', 'Mandarin', 'Tamil', 'Bengali', 'Japanese'];
const LANG_KEY = 'xchange-language-prefs';

export function LanguagePreferenceCard() {
  const [selected, setSelected] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LANG_KEY);
      return raw ? JSON.parse(raw) : ['English', 'Hindi'];
    } catch {
      return ['English', 'Hindi'];
    }
  });
  const [saved, setSaved] = useState(false);

  const toggle = (lang: string) => {
    const next = selected.includes(lang)
      ? selected.length > 1
        ? selected.filter((item) => item !== lang)
        : selected
      : [...selected, lang];
    setSelected(next);
    setSaved(true);
    try {
      localStorage.setItem(LANG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <Card className="feature-subcard">
      <div className="card-heading">
        <div>
          <span className="card-eyebrow">Communication</span>
          <h3>Language preferences</h3>
        </div>
        <Globe2 size={18} />
      </div>
      <p className="muted-copy">Choose the languages you’re comfortable teaching or learning in.</p>
      <div className="language-chips">
        {ALL_LANGUAGES.map((lang) => {
          const active = selected.includes(lang);
          return (
            <button
              key={lang}
              type="button"
              className={`language-chip ${active ? 'active' : ''}`}
              onClick={() => toggle(lang)}
            >
              {active && <Check size={12} />} {lang}
            </button>
          );
        })}
      </div>
      {saved && <small className="saved-inline"><Check size={12} /> Saved ({selected.join(', ')})</small>}
    </Card>
  );
}

const VIDEO_KEY_PREFIX = 'xchange-intro-video-';

export function IntroVideoCard({ studentId, name, own }: { studentId: number; name: string; own: boolean }) {
  const storageKey = `${VIDEO_KEY_PREFIX}${studentId}`;
  const [videoTitle, setVideoTitle] = useState<string>(() => {
    try {
      return localStorage.getItem(storageKey) || '';
    } catch {
      return '';
    }
  });
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [playing, setPlaying] = useState(false);

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPreviewUrl(URL.createObjectURL(file));
    setVideoTitle(file.name);
    setPlaying(false);
    try {
      localStorage.setItem(storageKey, file.name);
    } catch {
      // ignore
    }
  };

  return (
    <Card className="feature-subcard intro-video-card">
      <div className="card-heading">
        <div>
          <span className="card-eyebrow">Introduction</span>
          <h3>{own ? 'Your 60-second intro video' : `Meet ${name.split(' ')[0]}`}</h3>
        </div>
        <Video size={18} />
      </div>
      {previewUrl ? (
        <video className="intro-video-player" src={previewUrl} controls />
      ) : playing ? (
        <div className="intro-video-placeholder playing">
          <Play size={22} />
          <strong>Playing demo intro for {name}</strong>
          <span>“Hey! I love breaking down concepts step by step with real examples.”</span>
          <Button size="sm" variant="outline" onClick={() => setPlaying(false)}>Stop preview</Button>
        </div>
      ) : (
        <div className="intro-video-placeholder">
          <button type="button" className="video-play-btn" onClick={() => setPlaying(true)} aria-label="Play intro video">
            <Play size={20} />
          </button>
          <div>
            <strong>{videoTitle || `${name.split(' ')[0]}’s teaching style · 0:48`}</strong>
            <span>Short clip introducing what they teach and how sessions run.</span>
          </div>
        </div>
      )}
      {own && (
        <label className="upload-video-btn">
          <Upload size={14} />
          <span>{videoTitle ? 'Replace intro video' : 'Upload intro video (MP4/WebM)'}</span>
          <input type="file" accept="video/mp4,video/webm" onChange={handleFile} hidden />
        </label>
      )}
    </Card>
  );
}

const ENDORSE_KEY_PREFIX = 'xchange-endorsements-';

export function SkillEndorsementsCard({
  studentId,
  skills,
  own,
}: {
  studentId: number;
  skills: string[];
  own: boolean;
}) {
  const storageKey = `${ENDORSE_KEY_PREFIX}${studentId}`;
  const [endorsed, setEndorsed] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const toggleEndorse = (skill: string) => {
    const next = endorsed.includes(skill)
      ? endorsed.filter((item) => item !== skill)
      : [...endorsed, skill];
    setEndorsed(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <Card className="feature-subcard">
      <div className="card-heading">
        <div>
          <span className="card-eyebrow">Peer proof</span>
          <h3>Skill endorsements</h3>
        </div>
        <Badge tone="cream">{skills.length} skills</Badge>
      </div>
      <div className="endorsement-list">
        {skills.map((skill, idx) => {
          const baseCount = 6 + ((studentId * 3 + idx * 5) % 14);
          const isEndorsed = endorsed.includes(skill);
          const count = baseCount + (isEndorsed ? 1 : 0);
          return (
            <div className="endorsement-row" key={skill}>
              <div className="endorsement-info">
                <strong>{skill}</strong>
                <div className="endorsement-meta">
                  <div className="endorsement-avatars">
                    <Avatar initials="AM" tone="cream" size="sm" />
                    <Avatar initials="MS" tone="pink" size="sm" />
                  </div>
                  <span>{count} students endorsed</span>
                </div>
              </div>
              {!own && (
                <Button
                  size="sm"
                  variant={isEndorsed ? 'soft' : 'outline'}
                  onClick={() => toggleEndorse(skill)}
                >
                  <ThumbsUp size={13} /> {isEndorsed ? 'Endorsed' : 'Endorse'}
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
