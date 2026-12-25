import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Moon, Sun } from 'lucide-react';
import { useWorld } from '@/world/WorldContext';

function findTargets(): HTMLElement[] {
  const targets: HTMLElement[] = [];
  document.querySelectorAll<HTMLElement>('.world-settings-trigger').forEach((trigger) => {
    if (trigger.closest('.world-settings-panel')) return;
    const landing = trigger.closest<HTMLElement>('.landing-nav');
    const auth = trigger.closest<HTMLElement>('.auth-shell');
    let target: HTMLElement | null = null;
    if (landing) target = landing;
    else if (auth) target = auth.querySelector<HTMLElement>('.auth-form-side') ?? trigger.parentElement;
    else target = trigger.parentElement;
    if (target && !targets.includes(target)) targets.push(target);
  });
  return targets;
}

export function ThemeToggle() {
  const { preferences, update } = useWorld();
  const [targets, setTargets] = useState<HTMLElement[]>([]);
  const [version, setVersion] = useState(0);
  const [systemDark, setSystemDark] = useState<boolean>(() => (
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  ));

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemDark(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    let scheduled = false;
    const sync = () => {
      scheduled = false;
      const next = findTargets();
      const missing = next.some((target) => !target.querySelector(':scope > .theme-toggle'));
      setTargets((previous) => (previous.length === next.length && previous.every((item, index) => item === next[index]) ? previous : next));
      if (missing) setVersion((value) => value + 1);
    };
    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(sync);
    };
    sync();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const effectiveTheme = preferences.theme === 'system' ? (systemDark ? 'dark' : 'light') : preferences.theme;
  const dark = effectiveTheme === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <>
      {targets.map((target, index) => createPortal(
        <button
          key={`${version}-${index}`}
          type="button"
          className="theme-toggle"
          aria-label={label}
          aria-pressed={dark}
          title={label}
          onClick={() => update({ theme: dark ? 'light' : 'dark' })}
        >
          <span>{dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}</span>
        </button>,
        target,
      ))}
    </>
  );
}
