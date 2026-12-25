import { useState } from 'react';
import {
  Check,
  Globe2,
  Play,
  ThumbsUp,
  Upload,
  Video,
} from 'lucide-react';
import { Avatar, Badge, Button, Card } from '@/components';
import { playSound } from '@/audio/soundManager';

export { DomainAllowlistCard } from '@/auth/DomainAllowlistCard';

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
      playSound('success');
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
