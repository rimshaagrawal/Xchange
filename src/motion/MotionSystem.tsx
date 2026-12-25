import { useEffect, useRef, useState, type ReactNode } from 'react';
import TargetCursor from '@/vendor/react-bits/TargetCursor/TargetCursor';
import { MotionContext, useMotionPreferences, type MotionPreferences } from './preferences';
import './motion.css';

export function MotionProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<MotionPreferences>(() => ({
    motion: typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    finePointer: typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
  }));
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setPreferences({ motion: !reduced.matches, finePointer: fine.matches });
    update();
    reduced.addEventListener('change', update);
    fine.addEventListener('change', update);
    return () => {
      reduced.removeEventListener('change', update);
      fine.removeEventListener('change', update);
    };
  }, []);
  return <MotionContext.Provider value={preferences}>
    {children}
    {preferences.motion && preferences.finePointer && <TargetCursor
      targetSelector="button:not(:disabled), a[href]"
      cursorColor="#704552" cursorColorOnTarget="#496b42" size={18}
      cornerSize={9} thickness={2} padding={3} dotSize={0}
      hideDefaultCursor={false} showLabel={false} clickEffect={false}
      spinDuration={0} blendMode="normal"
    />}
  </MotionContext.Provider>;
}

export function Reveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { motion } = useMotionPreferences();
  useEffect(() => {
    const element = ref.current;
    if (!element || !motion || !('IntersectionObserver' in window)) return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    element.classList.add('motion-reveal-pending');
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        element.classList.remove('motion-reveal-pending');
        element.classList.add('motion-reveal-entered');
        observer.disconnect();
      }
    }, { threshold: 0.05 });
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.classList.remove('motion-reveal-pending', 'motion-reveal-entered');
    };
  }, [motion]);
  return <div ref={ref}>{children}</div>;
}

export function AnimatedNumber({ value }: { value: number }) {
  const { motion } = useMotionPreferences();
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);
  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (!motion || from === value) { setDisplay(value); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 450);
      setDisplay(Math.round(from + (value - from) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, motion]);
  return <span aria-label={String(value)}>{display}</span>;
}
