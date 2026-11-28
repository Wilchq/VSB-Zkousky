import { useState } from 'react';
import { useDialogStore } from '../store/dialog';
import { Modal } from './Modal';
import { buttonClass, inputClass } from './styles';

/** Vykresluje potvrzovací dialogy vyvolané přes confirmDialog(). */
export function ConfirmHost() {
  const pending = useDialogStore((s) => s.pending);
  const close = useDialogStore((s) => s.close);
  if (!pending) return null;
  return <ConfirmBody key={pending.title + (pending.message ?? '')} onClose={close} {...pending} />;
}

function ConfirmBody({
  title,
  message,
  confirmLabel = 'Potvrdit',
  cancelLabel = 'Zrušit',
  danger,
  requireText,
  onClose,
}: {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  requireText?: string;
  onClose: (result: boolean) => void;
}) {
  const [typed, setTyped] = useState('');
  const canConfirm = !requireText || typed.trim() === requireText;
  return (
    <Modal open title={title} onClose={() => onClose(false)} role="alertdialog">
      {message && <p className="whitespace-pre-line text-muted">{message}</p>}
      {requireText && (
        <label className="mt-4 block">
          <span className="mb-1.5 block text-sm">
            Pro potvrzení napiš <strong>{requireText}</strong>
          </span>
          <input className={inputClass} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </label>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" className={buttonClass('secondary')} onClick={() => onClose(false)} autoFocus>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={buttonClass(danger ? 'danger' : 'primary')}
          disabled={!canConfirm}
          onClick={() => onClose(true)}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
