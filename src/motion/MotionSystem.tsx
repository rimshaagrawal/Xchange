import { useEffect, useRef, useState, type ReactNode } from 'react';
import TextCursor from '@/vendor/react-bits/TextCursor/TextCursor';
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
    {preferences.motion && preferences.finePointer && <TextCursor
      className="xchange-cursor-trail" text="▪" mode="chain" spacing={12} maxPoints={6}
      color="#55a66c" fontSize={15} fontWeight={700} fontFamily="monospace"
      followMouseDirection={false} randomFloat={false} hideCursor={false}
      shrink={0.75} fade={0.85} smoothing={0.3} removalInterval={25}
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
