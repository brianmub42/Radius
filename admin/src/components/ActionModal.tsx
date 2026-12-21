import React, { useState, useEffect } from 'react';

export interface ModalField {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'textarea';
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
}

export function ActionModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  confirmVariant = 'primary',
  fields = [],
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  confirmVariant?: 'primary' | 'approve' | 'reject';
  fields?: ModalField[];
  onCancel: () => void;
  onConfirm: (values: Record<string, string>) => Promise<void> | void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      const initial: Record<string, string> = {};
      for (const f of fields) {
        initial[f.key] = f.defaultValue ?? '';
      }
      setValues(initial);
      setSubmitting(false);
    }
  }, [open, fields]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onConfirm(values);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          {description && (
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: fields.length ? '1rem' : 0 }}>
              {description}
            </p>
          )}
          {fields.map((f) => (
            <div key={f.key} className="field" style={{ marginBottom: '0.85rem' }}>
              <label>{f.label}</label>
              {f.type === 'textarea' ? (
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder={f.placeholder}
                  value={values[f.key] ?? ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  required={f.required !== false}
                />
              ) : (
                <input
                  className="input"
                  type={f.type || 'text'}
                  step={f.type === 'number' ? 'any' : undefined}
                  placeholder={f.placeholder}
                  value={values[f.key] ?? ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  required={f.required !== false}
                />
              )}
            </div>
          ))}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
          <button
            type="submit"
            className={`btn btn-sm ${confirmVariant === 'approve' ? 'btn-approve' : confirmVariant === 'reject' ? 'btn-reject' : 'btn-primary'}`}
            disabled={submitting}
          >
            {submitting ? 'Applying...' : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
