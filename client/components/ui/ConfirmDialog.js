'use client';

import { useEffect, useId, useRef } from 'react';
import { BUTTON } from '@/lib/styles';
import { t } from '@/lib/i18n';

// Native <dialog>: focus trapping and Escape come with it.
export default function ConfirmDialog({ open, title, children, confirmLabel, busy, onConfirm, onClose }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      className="m-auto w-[min(26rem,92vw)] rounded-card bg-surface/85 backdrop-blur-xl p-6 text-ink shadow-card backdrop:bg-navy/30 backdrop:backdrop-blur-sm"
    >
      <h2 id={titleId} className="font-display text-xl font-semibold text-navy">
        {title}
      </h2>
      <div className="mt-2 text-sm leading-relaxed">{children}</div>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" className={BUTTON.secondary} onClick={onClose}>
          {t('Keep it')}
        </button>
        <button type="button" className={BUTTON.danger} onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
