import { createContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { configureSound, playSound, readSoundPreference, unlockSound } from './soundManager';
import './sound.css';

const SoundContext = createContext({ enabled: false, toggle: () => {} });

export function SoundProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(readSoundPreference);
  const seenNotifications = useRef(new Set<string | number>());
  useEffect(() => {
    configureSound(enabled);
    const gesture = () => unlockSound();
    const storage = (event: StorageEvent) => {
      if (event.key === 'xchange-sound-enabled' || event.key === null) setEnabled(readSoundPreference());
    };
    const click = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest('.tabs button, .category-tabs button, .settings-nav button, [role="tab"]')) playSound('tabSelect');
      else if (event.target.closest('.button-primary, .button-dark')) playSound('uiClick');
    };
    const notifications = (event: Event) => {
      const ids: unknown = (event as CustomEvent).detail;
      if (!Array.isArray(ids)) return;
      let fresh = false;
      for (const id of ids) {
        if ((typeof id === 'string' || typeof id === 'number') && !seenNotifications.current.has(id)) {
          seenNotifications.current.add(id); fresh = true;
        }
      }
      if (fresh) playSound('notification');
    };
    window.addEventListener('pointerdown', gesture, true);
    window.addEventListener('keydown', gesture, true);
    window.addEventListener('storage', storage);
    window.addEventListener('xchange-notifications-received', notifications);
    document.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('pointerdown', gesture, true);
      window.removeEventListener('keydown', gesture, true);
      window.removeEventListener('storage', storage);
      window.removeEventListener('xchange-notifications-received', notifications);
      document.removeEventListener('click', click, true);
    };
  }, [enabled]);

  const toggle = () => {
    const next = !enabled;
    configureSound(next, true);
    setEnabled(next);
    if (next) { unlockSound(); playSound('uiClick'); }
  };
  return <SoundContext.Provider value={{ enabled, toggle }}>{children}</SoundContext.Provider>;
}

export function SoundToggle({ className = '' }: { className?: string }) {
  return <SoundContext.Consumer>{({ enabled, toggle }) => <button type="button"
    className={`sound-toggle ${enabled ? 'sound-toggle--on' : ''} ${className}`}
    aria-label={enabled ? 'Turn sound off' : 'Turn sound on'} aria-pressed={enabled}
    title={enabled ? 'Turn sound off' : 'Turn sound on'} onClick={toggle}>
    <span key={String(enabled)}>{enabled ? <Volume2 size={18} /> : <VolumeX size={18} />}</span>
  </button>}</SoundContext.Consumer>;
}
