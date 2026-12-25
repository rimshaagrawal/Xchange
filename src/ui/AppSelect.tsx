import { Children, isValidElement, useId, useLayoutEffect, useRef, useState, type SelectHTMLAttributes, type OptionHTMLAttributes } from 'react';
import GlideSelect, { type GlideSelectOption } from '@/vendor/react-bits/GlideSelect/GlideSelect';
import './select.css';
import { playSound } from '@/audio/soundManager';

/** Keeps the native form value and existing change handlers while presenting Glide Select. */
export function AppSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { children, value, defaultValue, onChange, className, id, disabled, multiple, size,
    'aria-label': ariaLabel, 'aria-labelledby': labelledBy, 'aria-describedby': describedBy, ...nativeProps } = props;
  const generated = useId();
  const triggerId = id || `select-${generated}`;
  const root = useRef<HTMLSpanElement>(null);
  const native = useRef<HTMLSelectElement>(null);
  const [labelId, setLabelId] = useState<string>();
  const options: GlideSelectOption[] = [];
  let simple = true;
  Children.forEach(children, child => {
    if (!isValidElement<OptionHTMLAttributes<HTMLOptionElement>>(child) || child.type !== 'option') {
      if (child !== null && child !== false) simple = false;
      return;
    }
    const label = Children.toArray(child.props.children).join('');
    options.push({ value: String(child.props.value ?? label), label, disabled: child.props.disabled });
  });
  const [inner, setInner] = useState(() => String(defaultValue ?? options.find(option => !option.disabled)?.value ?? ''));
  const current = value === undefined ? inner : String(value);

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const associated = Array.from(document.querySelectorAll('label')).find(label => label.htmlFor === triggerId);
    const previous = element.previousElementSibling;
    const label = associated || element.closest('label') || (previous instanceof HTMLLabelElement ? previous : null);
    if (!label) return;
    const oldId = label.id;
    const oldFor = label.htmlFor;
    if (!label.id) label.id = `select-label-${generated}`;
    if (!label.htmlFor) label.htmlFor = triggerId;
    setLabelId(label.id);
    return () => { if (!oldId) label.removeAttribute('id'); if (!oldFor) label.removeAttribute('for'); };
  }, [generated, triggerId]);

  useLayoutEffect(() => {
    const form = native.current?.form;
    if (!form || value !== undefined) return;
    const reset = () => setInner(String(defaultValue ?? options.find(option => !option.disabled)?.value ?? ''));
    form.addEventListener('reset', reset);
    return () => form.removeEventListener('reset', reset);
  });

  if (!simple || multiple || (size !== undefined && size > 1)) return <select {...props} />;

  return <span ref={root} className={`app-select ${className === 'field' ? 'app-select--field' : ''} ${className && className !== 'field' ? className : ''}`}>
    <GlideSelect options={options} value={current} disabled={disabled} id={triggerId}
      ariaLabel={ariaLabel || 'Select option'} ariaLabelledby={labelledBy || (!ariaLabel ? labelId : undefined)}
      ariaDescribedby={describedBy} accentColor="#396442" surfaceColor="#f4eddb"
      highlightColor="#d4e2b9" textColor="#304832" radius={6} size="md" menuWidth={340}
      onOpenChange={open => playSound(open ? 'menuOpen' : 'menuClose')}
      onChange={next => {
        playSound('tabSelect');
        const select = native.current;
        if (!select) return;
        select.value = next;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }} />
    <select ref={native} {...nativeProps} hidden tabIndex={-1} aria-hidden="true" disabled={disabled}
      value={current} onChange={event => {
        if (value === undefined) setInner(event.currentTarget.value);
        onChange?.(event);
      }}>{children}</select>
  </span>;
}
