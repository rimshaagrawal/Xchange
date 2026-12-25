import { useEffect, useRef } from 'react';
import type { Environment } from './weather';

// Low-resolution canvas keeps every shape aligned to a pixel grid.
export function PixelEnvironment({ environment, preview = false, animated = true }: { environment: Environment; preview?: boolean; animated?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, width = 0, height = 0, last = 0, elapsed = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.ceil(rect.width / 3)); height = Math.max(1, Math.ceil(rect.height / 3));
      canvas.width = width; canvas.height = height;
      draw(0);
    };
    const box = (color: string, x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = color; ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
    };
    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      const t = time / 1000;
      const night = environment === 'clear-night';
      const storm = environment === 'thunderstorm';
      if (preview) {
        box(night ? '#26334d' : storm ? '#536176' : environment === 'snow' ? '#aebfca' :
          environment === 'fog' ? '#bbc6c0' : environment === 'rain' ? '#859aaa' :
          environment === 'cloudy' ? '#aab9bf' : '#a8c991', 0, 0, width, height);
        box('#547343', 0, height * .83, width, height * .17);
        for (let x = 0; x < width; x += 7) box('#749253', x, height * .81 - (x % 3), 7, 3);
      }
      if (environment === 'sunny') {
        ctx.globalAlpha = preview ? .65 : .16;
        for (let i = 0; i < 8; i++) {
          const x = width - 18 - i * 15;
          for (let y = 0; y < Math.min(height, 80); y += 5) box('#f6d983', x - y * .7, y, 5 + i, 5);
        }
        for (let i = 0; i < 18; i++) box('#edcb6e', (i * 53 + t * 2) % width, (i * 29 + Math.sin(t + i) * 3 + height) % height, 2, 2);
        ctx.globalAlpha = 1;
      }
      if (night) {
        ctx.globalAlpha = preview ? .85 : .24;
        for (let i = 0; i < 45; i++) box('#e2e6c6', (i * 71 + 13) % width, (i * 37 + 9) % height, i % 5 === 0 ? 2 : 1, 2);
        box('#e9e6c1', width - 23, 7, 8, 8); box('#e9e6c1', width - 25, 9, 12, 4);
        ctx.globalAlpha = 1;
      }
      if (['sunny', 'cloudy', 'rain', 'thunderstorm', 'clear-night', 'snow'].includes(environment)) {
        ctx.globalAlpha = preview ? .7 : .13;
        for (let i = 0; i < 5; i++) {
          const x = ((i * width / 4 + t * (1 + i * .15)) % (width + 30)) - 30;
          const y = 5 + (i * 13) % Math.max(12, height * .35);
          const c = storm ? '#394456' : night ? '#677289' : '#e0e5d9';
          box(c, x, y + 3, 24, 4); box(c, x + 4, y, 13, 5); box(c, x + 15, y + 1, 6, 4);
        }
        ctx.globalAlpha = 1;
      }
      if (environment === 'snow' || environment === 'rain' || storm) {
        const snow = environment === 'snow';
        ctx.globalAlpha = preview ? .8 : .22;
        const count = preview ? 42 : storm ? 85 : 55;
        for (let i = 0; i < count; i++) {
          const speed = (snow ? 5 : 35) + (i % 5) * (snow ? 2 : 8);
          const y = (i * 31 + t * speed) % height;
          const x = ((i * 47 + (snow ? Math.sin(t + i) * 5 : -y * .3)) % width + width) % width;
          box(snow ? '#e9f3ef' : '#7eabc2', x, y, snow ? 1 + i % 3 : 1, snow ? 1 + i % 3 : 4 + i % 3);
        }
        ctx.globalAlpha = 1;
      }
      if (environment === 'fog') {
        ctx.globalAlpha = preview ? .45 : .15;
        for (let i = 0; i < 8; i++) {
          const y = (i * height / 8) % height;
          const x = (Math.sin(t / 12 + i) * 8);
          box('#e0e5d9', x, y, width + 5, 3 + i % 3);
          box('#e0e5d9', x + 8, y + 3, width * .65, 3);
        }
        ctx.globalAlpha = 1;
      }
      if (storm && t > 0 && t % 24 > 22.8) {
        // A small cloud highlight, with no full-screen flash.
        ctx.globalAlpha = preview ? .35 : .08;
        box('#c2b5df', width * .72, 4, 7, 3); ctx.globalAlpha = 1;
      }
    };
    const tick = (now: number) => {
      if (document.hidden || reduced.matches) return;
      if (!last) last = now;
      if (now - last >= 50) { elapsed += now - last; last = now; draw(elapsed); }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame); last = 0;
      if (animated && !document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
      else draw(elapsed);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas); resize(); sync();
    document.addEventListener('visibilitychange', sync); reduced.addEventListener('change', sync);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); document.removeEventListener('visibilitychange', sync); reduced.removeEventListener('change', sync); };
  }, [environment, preview, animated]);
  return <canvas ref={ref} className={preview ? 'world-pixel-preview' : 'world-pixel-background'} aria-hidden="true" />;
}
