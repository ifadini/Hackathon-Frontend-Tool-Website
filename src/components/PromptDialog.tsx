import { useId, useState, type FormEvent } from 'react';
import { Modal } from './Modal';

interface PromptDialogProps {
  title: string;
  label: string;
  initialValue?: string;
  confirmLabel?: string;
  placeholder?: string;
  onSubmit(value: string): void;
  onCancel(): void;
}

/** Small single-input modal (e.g. name a palette). */
export function PromptDialog({ title, label, initialValue = '', confirmLabel = 'Save', placeholder, onSubmit, onCancel }: PromptDialogProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState('');
  const id = useId();
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const v = value.trim();
    if (!v) {
      setError('Please enter a name.');
      return;
    }
    onSubmit(v);
    onCancel();
  };
  return (
    <Modal
      title={title}
      onClose={onCancel}
      size="sm"
      footer={
        <>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => submit()}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="field">
        <label htmlFor={id}>{label}</label>
        <input
          id={id}
          className="input"
          value={value}
          placeholder={placeholder}
          maxLength={60}
          onChange={(e) => {
            setValue(e.target.value);
            setError('');
          }}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
        />
        {error && (
          <p className="field-error" id={`${id}-err`} role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
