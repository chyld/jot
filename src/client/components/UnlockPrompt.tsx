// Inline password prompt shown when clicking the lock icon on a read-only note,
// spreadsheet, or whiteboard. Unlocks only the current item after verifying the user's password.
import { useEffect, useRef, useState } from 'react';

export function UnlockPrompt(props: {
  label?: string;
  onUnlock: (password: string) => Promise<void>;
  onCancel: () => void;
}) {
  const what = props.label ?? 'note';
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('Enter your password.');
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await props.onUnlock(password);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not unlock this ${what}.`);
      setPassword('');
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="readonly-confirm unlock-confirm"
      role="group"
      aria-label="Unlock read-only"
      onSubmit={(e) => void submit(e)}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !busy) props.onCancel();
      }}
    >
      <label htmlFor="unlock-note-password">Enter your password to unlock this {what}:</label>
      <input
        ref={inputRef}
        id="unlock-note-password"
        type="password"
        className="unlock-password-input"
        aria-label="Password"
        autoComplete="current-password"
        value={password}
        disabled={busy}
        onChange={(e) => {
          setPassword(e.target.value);
          if (error) setError(null);
        }}
      />
      <button type="submit" className="btn btn-sm btn-primary" disabled={busy}>
        {busy ? 'Unlocking…' : 'Unlock'}
      </button>
      <button type="button" className="btn btn-sm" disabled={busy} onClick={props.onCancel}>
        Cancel
      </button>
      {error && (
        <span role="alert" className="unlock-error">
          {error}
        </span>
      )}
    </form>
  );
}
