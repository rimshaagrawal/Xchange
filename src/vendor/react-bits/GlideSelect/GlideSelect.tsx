'use client';

import React, { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

import './GlideSelect.css';

export interface GlideSelectOption {
  value: string;
  label: ReactNode;
  tag?: string;
  disabled?: boolean;
}

export interface GlideSelectProps {
  options?: (string | GlideSelectOption)[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, option: GlideSelectOption) => void;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string;
  showTags?: boolean;
  accentColor?: string;
  surfaceColor?: string;
  highlightColor?: string;
  textColor?: string;
  size?: 'sm' | 'md' | 'lg';
  radius?: number;
  menuWidth?: number;
  placement?: 'top' | 'bottom';
  align?: 'left' | 'right';
  popDuration?: number;
  glideDuration?: number;
  rememberPosition?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  ariaLabelledby?: string;
  ariaDescribedby?: string;
  id?: string;
  className?: string;
}

type Phase = 'closed' | 'open' | 'closing';

const SIZES: Record<string, { chip: number; row: number; font: number }> = {
  sm: { chip: 32, row: 28, font: 12 },
  md: { chip: 38, row: 34, font: 13 },
  lg: { chip: 44, row: 40, font: 14 }
};
const GAP = 1;
const MENU_GAP = 6;
const DEFAULT_OPTIONS: (string | GlideSelectOption)[] = ['One', 'Two', 'Three'];

const norm = (o: string | GlideSelectOption): GlideSelectOption => (typeof o === 'string' ? { value: o, label: o } : o);
const textOf = (it: GlideSelectOption) => (typeof it.label === 'string' ? it.label : it.value);
const typeaheadIndex = (items: GlideSelectOption[], from: number, ch: string) => {
  const c = ch.toLowerCase();
  const n = items.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (textOf(items[i]).toLowerCase().startsWith(c)) return i;
  }
  return from;
};

const GlideSelect: React.FC<GlideSelectProps> = ({
  options = DEFAULT_OPTIONS,
  value,
  defaultValue,
  onChange,
  onOpenChange,
  placeholder = 'Select…',
  showTags = true,
  accentColor = '#f5f5f5',
  surfaceColor = '#1c1c1f',
  highlightColor = '#303033',
  textColor = '#f5f5f5',
  size = 'md',
  radius = 12,
  menuWidth = 176,
  placement = 'bottom',
  align = 'left',
  popDuration = 180,
  glideDuration = 220,
  rememberPosition = true,
  disabled = false,
  ariaLabel = 'Select',
  ariaLabelledby,
  ariaDescribedby,
  id: triggerId,
  className = ''
}) => {
  const items = options.map(norm);
  const [inner, setInner] = useState(defaultValue ?? '');
  const current = value ?? inner;
  const selected = items.findIndex(it => it.value === current);
  const [phase, setPhase] = useState<Phase>('closed');
  const [active, setActive] = useState<number | null>(null);
  const [side, setSide] = useState<'top' | 'bottom'>(placement);
  const [menuPosition, setMenuPosition] = useState<CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const instant = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const id = useId();
  const S = SIZES[size] ?? SIZES.md;
  const step = S.row + GAP;
  const popOut = Math.round((popDuration * 2) / 3);

  useLayoutEffect(() => {
    if (phase !== 'open') return;
    const el = menuRef.current;
    const root = rootRef.current;
    if (!el || !root) return;
    const position = () => {
      const r = root.getBoundingClientRect();
      const list = el.querySelector<HTMLElement>('.glide-select__list');
      const desired = Math.min(320, (list?.scrollHeight || items.length * step) + 10);
      const below = window.innerHeight - r.bottom - MENU_GAP - 8;
      const above = r.top - MENU_GAP - 8;
      const nextSide = placement === 'top'
        ? (above >= desired || above >= below ? 'top' : 'bottom')
        : (below >= desired || below >= above ? 'bottom' : 'top');
      const maxHeight = Math.max(48, Math.min(320, nextSide === 'top' ? above : below));
      const width = Math.min(window.innerWidth - 16, Math.max(r.width, menuWidth));
      setSide(nextSide);
      setMenuPosition({ position: 'fixed', width, minWidth: 0, maxHeight, '--gs-available': `${maxHeight - 10}px`,
        left: Math.max(8, Math.min(window.innerWidth - width - 8, align === 'right' ? r.right - width : r.left)),
        top: nextSide === 'bottom' ? r.bottom + MENU_GAP : Math.max(8, r.top - Math.min(desired, maxHeight) - MENU_GAP),
        bottom: 'auto', right: 'auto', zIndex: 10001 } as CSSProperties);
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    el.style.transitionDuration = instant.current ? '0ms' : '';
    el.dataset.state = 'closed';
    void el.offsetHeight;
    el.dataset.state = 'open';
    const p = pillRef.current;
    if (p) {
      p.style.transition = 'none';
      const row = el.querySelector<HTMLElement>(`[data-index="${Math.max(0, selected)}"]`);
      p.style.transform = `translateY(${row?.offsetTop ?? 0}px)`;
      if (row) p.style.height = `${row.offsetHeight}px`;
      p.style.opacity = '0';
      void p.offsetHeight;
      p.style.transition = '';
    }
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useLayoutEffect(() => {
    const p = pillRef.current;
    if (!p || phase !== 'open') return;
    if (active === null) {
      p.style.opacity = '0';
      return;
    }
    const jump = instant.current || p.style.opacity !== '1';
    p.style.transitionDuration = jump ? '0ms, 150ms' : '';
    const list = menuRef.current?.querySelector<HTMLElement>('.glide-select__list');
    const row = list?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    p.style.transform = `translateY(${row?.offsetTop ?? active * step}px)`;
    if (row) p.style.height = `${row.offsetHeight}px`;
    p.style.opacity = '1';
    if (list && row) {
      if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
      else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
    }
    instant.current = false;
  }, [active, phase, step]);

  const open = (viaKey: boolean) => {
    if (disabled || !items.length) return;
    clearTimeout(closeTimer.current);
    instant.current = viaKey;
    setActive(selected >= 0 ? selected : viaKey ? 0 : null);
    setPhase('open');
    onOpenChange?.(true);
  };
  const close = (mode: 'instant' | 'pop') => {
    if (phase === 'open') onOpenChange?.(false);
    setActive(null);
    clearTimeout(closeTimer.current);
    const el = menuRef.current;
    if (mode === 'instant' || !el) {
      setPhase('closed');
      return;
    }
    el.style.transitionDuration = '';
    el.dataset.state = 'closed';
    setPhase('closing');
    closeTimer.current = setTimeout(() => setPhase('closed'), popOut + 20);
  };
  const pick = (i: number, viaKey: boolean) => {
    const it = items[i];
    if (!it || it.disabled) {
      close('instant');
      return;
    }
    if (it.value !== current) {
      if (value === undefined) setInner(it.value);
      onChange?.(it.value, it);
      if (!viaKey && rootRef.current) rootRef.current.dataset.swap = '';
    }
    close(viaKey ? 'instant' : 'pop');
    triggerRef.current?.focus({ preventScroll: true });
  };

  const onTriggerKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const k = e.key;
    const n = items.length;
    const cur = active ?? Math.max(0, selected);
    if (phase !== 'open') {
      if (k === 'Enter' || k === ' ' || k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        open(true);
      }
      return;
    }
    const go = (i: number) => {
      e.preventDefault();
      instant.current = true;
      const direction = i < cur ? -1 : 1;
      let next = Math.min(n - 1, Math.max(0, i));
      while (items[next]?.disabled && next + direction >= 0 && next + direction < n) next += direction;
      if (!items[next]?.disabled) setActive(next);
    };
    if (k === 'ArrowDown' || k === 'ArrowUp') go(active === null ? cur : cur + (k === 'ArrowDown' ? 1 : -1));
    else if (k === 'Home' || k === 'End') go(k === 'Home' ? 0 : n - 1);
    else if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      pick(cur, true);
    } else if (k === 'Escape' || k === 'Tab') {
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); }
      close('instant');
    } else if (k.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) go(typeaheadIndex(items, cur, k));
  };

  useEffect(() => {
    if (phase === 'closed') return undefined;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node) && !menuRef.current?.contains(e.target as Node)) close('pop');
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => {
    if (disabled && phase !== 'closed') close('instant');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled]);
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const onListOver = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-index]');
    if (!row) return;
    const i = Number(row.dataset.index);
    if (i !== active && !items[i]?.disabled) setActive(i);
  };

  const origin = `${side === 'bottom' ? 'top' : 'bottom'} ${align}`;
  const variables = {
    '--gs-accent': accentColor, '--gs-surface': surfaceColor, '--gs-highlight': highlightColor,
    '--gs-text': textColor, '--gs-radius': `${radius}px`, '--gs-inner-radius': `${Math.max(3, radius - 4)}px`,
    '--gs-chip': `${S.chip}px`, '--gs-row': `${S.row}px`, '--gs-font': `${S.font}px`,
    '--gs-menu-w': `${menuWidth}px`, '--gs-pop': `${popDuration}ms`, '--gs-pop-out': `${popOut}ms`,
    '--gs-glide': `${glideDuration}ms`, '--gs-origin': origin
  } as CSSProperties;
  return (
    <div
      ref={rootRef}
      className={`glide-select${className ? ` ${className}` : ''}`}
      data-size={size}
      data-disabled={disabled ? '' : undefined}
      style={variables}
      onAnimationEnd={e => {
        if (e.animationName === 'gs-swap' && rootRef.current) delete rootRef.current.dataset.swap;
      }}
    >
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={phase === 'open'}
        aria-controls={`${id}-list`}
        aria-activedescendant={active !== null ? `${id}-${active}` : undefined}
        aria-label={ariaLabelledby ? undefined : ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-describedby={ariaDescribedby}
        disabled={disabled}
        className="glide-select__trigger"
        onClick={e => {
          if (phase === 'open') close(e.detail === 0 ? 'instant' : 'pop');
          else open(e.detail === 0);
        }}
        onKeyDown={onTriggerKey}
      >
        <span className="glide-select__label" key={current} data-empty={selected < 0 ? '' : undefined}>
          {selected >= 0 ? items[selected].label : placeholder}
        </span>
        <span className="glide-select__chevron" aria-hidden="true">
          <ChevronDown size={15} strokeWidth={2} />
        </span>
      </button>
      {phase !== 'closed' ? createPortal(
        <div ref={menuRef} className="glide-select__menu xchange-select-menu" style={{ ...variables, ...menuPosition }} data-state="open" data-side={side} data-align={align}>
          <div
            id={`${id}-list`}
            role="listbox"
            aria-label={ariaLabel}
            className="glide-select__list"
            data-live={active !== null ? '' : undefined}
            onPointerOver={onListOver}
            onPointerLeave={() => { if (!rememberPosition) setActive(null); }}
            onMouseDown={event => { if ((event.target as HTMLElement).closest('[data-index]')) event.preventDefault(); }}
          >
            <span ref={pillRef} className="glide-select__pill" aria-hidden="true" />
            {items.map((it, i) => (
              <div
                key={it.value}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === selected}
                aria-disabled={it.disabled || undefined}
                onClick={() => { if (!it.disabled) pick(i, false); }}
                data-index={i}
                className="glide-select__option"
              >
                <span className="glide-select__name">{it.label}</span>
                {showTags && it.tag ? <span className="glide-select__tag">{it.tag}</span> : null}
                <span className="glide-select__check" data-on={i === selected ? '' : undefined} aria-hidden="true">
                  <Check size={15} strokeWidth={2.4} />
                </span>
              </div>
            ))}
          </div>
        </div>, document.body
      ) : null}
    </div>
  );
};

export default GlideSelect;

