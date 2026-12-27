'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { INPUT } from '@/lib/styles';
import { CheckIcon, ChevronIcon } from './Icons';
import { t } from '@/lib/i18n';

// A dropdown in the archive's own style, following the ARIA "select-only
// combobox" pattern: focus stays on the button while arrows move the highlight.
// `options` is [[value, text], ...].
export default function Select({
  label,
  hideLabel,
  labelClass = 'text-sm font-semibold',
  value,
  options,
  onChange,
  disabled,
  required,
  id,
  className = '',
}) {
  const fallback = useId();
  const buttonId = id ?? fallback;
  const listId = `${buttonId}-list`;
  const button = useRef(null);
  const typed = useRef({ text: '', timer: null });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [upward, setUpward] = useState(false);
  const [missing, setMissing] = useState(false);
  const selected = Math.max(0, options.findIndex(([option]) => option === value));
  const shown = open && !disabled;

  useEffect(() => {
    if (shown) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [shown, active, listId]);

  function show(index = selected) {
    const box = button.current.getBoundingClientRect();
    const below = window.innerHeight - box.bottom;
    setUpward(below < 300 && box.top > below);
    setActive(index);
    setOpen(true);
    // Safari does not focus a button on click, and closing relies on blur.
    button.current.focus();
  }

  function choose(index) {
    setOpen(false);
    setMissing(false);
    if (options[index][0] !== value) onChange(options[index][0]);
  }

  // Typing letters jumps to the next option that starts with them.
  function search(letter) {
    clearTimeout(typed.current.timer);
    typed.current.text += letter.toLowerCase();
    typed.current.timer = setTimeout(() => (typed.current.text = ''), 600);
    const from = shown ? active : selected;
    const skip = typed.current.text.length === 1 ? 1 : 0;
    for (let step = skip; step < options.length + skip; step += 1) {
      const index = (from + step) % options.length;
      if (String(options[index][1]).toLowerCase().startsWith(typed.current.text)) {
        if (shown) setActive(index);
        else show(index);
        return;
      }
    }
  }

  function keyDown(event) {
    const { key } = event;
    const last = options.length - 1;
    if (key.length === 1 && key !== ' ' && !event.metaKey && !event.ctrlKey && !event.altKey) {
      search(key);
    } else if (!shown) {
      if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) return;
      show();
    } else if (key === 'ArrowDown') setActive(Math.min(last, active + 1));
    else if (key === 'ArrowUp') setActive(Math.max(0, active - 1));
    else if (key === 'Home') setActive(0);
    else if (key === 'End') setActive(last);
    else if (key === 'Enter' || key === ' ') choose(active);
    else if (key === 'Escape') {
      // Close the list only, not a dialog or form around it.
      event.stopPropagation();
      setOpen(false);
    } else if (key === 'Tab') return choose(active);
    else return;
    event.preventDefault();
  }

  return (
    <div className={className}>
      <label id={`${buttonId}-label`} htmlFor={buttonId} className={hideLabel ? 'sr-only' : `mb-1 block ${labelClass}`}>
        {label}
      </label>
      <div className="relative">
        <button
          ref={button}
          id={buttonId}
          type="button"
          role="combobox"
          aria-expanded={shown}
          aria-controls={listId}
          aria-haspopup="listbox"
          aria-labelledby={`${buttonId}-label ${buttonId}-value`}
          aria-activedescendant={shown ? `${listId}-${active}` : undefined}
          aria-required={required || undefined}
          aria-invalid={missing || undefined}
          disabled={disabled}
          onClick={() => (shown ? setOpen(false) : show())}
          onKeyDown={keyDown}
          onBlur={() => setOpen(false)}
          className={`${INPUT} flex items-center justify-between gap-2 text-left aria-expanded:border-navy aria-invalid:border-danger`}
        >
          <span id={`${buttonId}-value`} className="truncate">
            {options[selected]?.[1]}
          </span>
          <ChevronIcon className={`size-4 shrink-0 text-ocean-ink transition-transform ${shown ? 'rotate-180' : ''}`} />
        </button>

        <ul
          id={listId}
          role="listbox"
          aria-labelledby={`${buttonId}-label`}
          // Keeps focus on the button while an option is clicked.
          onMouseDown={(event) => event.preventDefault()}
          hidden={!shown}
          className={`absolute left-0 z-50 max-h-64 w-max min-w-full max-w-[min(20rem,80vw)] overflow-y-auto rounded-input bg-surface/90 p-1 text-ink shadow-lift backdrop-blur-xl ${
            upward ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
        >
          {options.map(([option, text], index) => (
            <li
              key={option}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === selected}
              onClick={() => choose(index)}
              onMouseMove={() => setActive(index)}
              className={`flex cursor-pointer items-center justify-between gap-4 rounded-md px-3 py-2 text-sm font-normal ${
                index === active ? 'bg-sky' : ''
              } ${index === selected ? '!font-semibold text-navy' : ''}`}
            >
              {text}
              {index === selected && <CheckIcon className="size-4 shrink-0 text-coral" />}
            </li>
          ))}
        </ul>

        {required && (
          // Carries the browser's "required" check for the surrounding form.
          <select
            tabIndex={-1}
            aria-hidden="true"
            required
            disabled={disabled}
            value={value}
            onChange={() => {}}
            onInvalid={(event) => {
              event.preventDefault();
              setMissing(true);
              const form = event.target.form;
              if (form.querySelector('input:invalid, select:invalid, textarea:invalid') === event.target) {
                button.current.focus();
              }
            }}
            className="pointer-events-none absolute bottom-0 left-4 size-px opacity-0"
          >
            {options.map(([option]) => (
              <option key={option} value={option} />
            ))}
          </select>
        )}
      </div>
      {missing && !value && (
        <p role="alert" className="mt-1 text-xs font-semibold text-danger-ink">
          {t('Choose an option.')}
        </p>
      )}
    </div>
  );
}
