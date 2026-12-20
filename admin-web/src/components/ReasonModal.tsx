import React, { useEffect, useState } from 'react';

interface Props {
  open: boolean;
  title: string;
  description: string;
  defaultReason: string;
  confirmLabel: string;
  confirmTone?: 'primary' | 'warn' | 'danger';
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

export const ReasonModal: React.FC<Props> = ({
  open,
  title,
  description,
  defaultReason,
  confirmLabel,
  confirmTone = 'primary',
  onCancel,
  onConfirm,
}) => {
  const [reason, setReason] = useState(defaultReason);

  useEffect(() => {
    setReason(defaultReason);
  }, [defaultReason, open]);

  if (!open) return null;

  const btnClass =
    confirmTone === 'danger' ? 'btn-danger' : confirmTone === 'warn' ? 'btn-warn' : 'btn-primary';

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h3 className="card-title" style={{ marginBottom: 6 }}>
          {title}
        </h3>
        <p className="muted" style={{ marginBottom: 14 }}>
          {description}
        </p>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
          Institutional Audit Reason (logged to admin_audit_logs)
        </label>
        <textarea
          className="input"
          style={{ width: '100%', minHeight: 80, marginBottom: 16, fontFamily: 'inherit' }}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${btnClass}`}
            disabled={reason.trim().length < 3}
            onClick={() => onConfirm(reason.trim())}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
