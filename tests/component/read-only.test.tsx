// @vitest-environment jsdom
// Type 7 (component): the read-only lock toggle at the end of the editor toolbar (in-page
// lock confirmation and password-protected unlock prompt), the disabled toolbar of a
// read-only note, and the read-only mark on note cards.
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toolbar } from '../../src/client/editor/Toolbar';
import { NoteCard } from '../../src/client/components/NoteCard';
import { FONTS, makeEditor, STYLES } from './setup';

function renderToolbar(readOnly: boolean, opts: { onUnlock?: (password: string) => Promise<void> } = {}) {
  const editor = makeEditor('<p>Hello world</p>');
  const onMakeReadOnly = vi.fn(async () => {});
  const onUnlock = opts.onUnlock;
  render(
    <Toolbar
      editor={editor}
      styles={STYLES}
      fonts={FONTS}
      onSaveSelectionAsStyle={vi.fn()}
      onManageStyles={vi.fn()}
      onBrowseFonts={vi.fn()}
      onPickImage={vi.fn()}
      readOnly={readOnly}
      onMakeReadOnly={onMakeReadOnly}
      onUnlock={onUnlock}
    />,
  );
  return { onMakeReadOnly, onUnlock, toolbar: screen.getByRole('toolbar', { name: 'Formatting' }) };
}

describe('read-only toggle', () => {
  it('is the last control of the toolbar', () => {
    const { toolbar } = renderToolbar(false);
    const buttons = within(toolbar).getAllByRole('button');
    expect(buttons.at(-1)!.getAttribute('aria-label')).toBe('Make read-only');
    expect(buttons.at(-1)!.getAttribute('aria-pressed')).toBe('false');
  });

  it('asks once more in the page, saying plainly what read-only means', async () => {
    const { onMakeReadOnly } = renderToolbar(false);
    await userEvent.click(screen.getByRole('button', { name: 'Make read-only' }));
    expect(onMakeReadOnly).not.toHaveBeenCalled();
    const confirm = screen.getByRole('group', { name: 'Make read-only' });
    expect(confirm.textContent).toMatch(/nothing about the note can be changed/i);
    expect(confirm.textContent).toMatch(/cannot be deleted/i);
    expect(confirm.textContent).toMatch(/unlock it with your password/i);
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('group', { name: 'Make read-only' })).toBeNull();
    expect(onMakeReadOnly).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Make read-only' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm: make read-only' }));
    expect(onMakeReadOnly).toHaveBeenCalledTimes(1);
  });

  it('on a read-only note: formatting controls stay disabled while the lock button opens the password unlock prompt', async () => {
    const onUnlock = vi.fn(async (pw: string) => {
      if (pw !== 'correct-pw') throw new Error('Wrong password.');
    });
    const { toolbar } = renderToolbar(true, { onUnlock });
    const buttons = within(toolbar).getAllByRole('button');
    for (const b of buttons) {
      const label = b.getAttribute('aria-label') ?? b.textContent ?? '';
      const allowed = label === 'Show spaces, tabs and line ends' || label === 'Show empty lines' || label === 'Unlock read-only';
      expect((b as HTMLButtonElement).disabled, label).toBe(!allowed);
    }
    expect(within(toolbar).getByRole('button', { name: 'Clear formatting' })).toBeTruthy();
    expect((within(toolbar).getByRole('textbox', { name: 'Font size' }) as HTMLInputElement).disabled).toBe(true);

    const lock = within(toolbar).getByRole('button', { name: 'Unlock read-only' });
    expect(lock.getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(lock);

    const prompt = screen.getByRole('group', { name: 'Unlock read-only' });
    const input = within(prompt).getByLabelText('Password') as HTMLInputElement;
    expect(document.activeElement).toBe(input);

    // Wrong password shows error and keeps prompt open.
    await userEvent.type(input, 'nope{Enter}');
    expect(onUnlock).toHaveBeenCalledWith('nope');
    expect(within(prompt).getByRole('alert').textContent).toBe('Wrong password.');
    expect(input.value).toBe('');

    // Right password unlocks and closes the prompt.
    await userEvent.type(input, 'correct-pw{Enter}');
    expect(onUnlock).toHaveBeenCalledWith('correct-pw');
    expect(screen.queryByRole('group', { name: 'Unlock read-only' })).toBeNull();
  });

  it('cancelling or pressing Escape closes the unlock prompt without calling onUnlock', async () => {
    const onUnlock = vi.fn(async () => {});
    const { toolbar } = renderToolbar(true, { onUnlock });
    await userEvent.click(within(toolbar).getByRole('button', { name: 'Unlock read-only' }));
    expect(screen.getByRole('group', { name: 'Unlock read-only' })).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: 'Unlock read-only' })).toBeNull();
    expect(onUnlock).not.toHaveBeenCalled();
  });
});

describe('note card', () => {
  const note = { id: 'n1', kind: 'doc' as const, title: 'Fixed', preview: '', tags: [], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', deletedAt: null, inbox: false, botName: null, section: 'default' };
  it('marks a read-only note', () => {
    render(<NoteCard note={{ ...note, readOnly: true }} now={new Date()} />);
    expect(screen.getByLabelText('Read-only')).toBeTruthy();
  });
  it('shows no mark on other notes', () => {
    render(<NoteCard note={{ ...note, readOnly: false }} now={new Date()} />);
    expect(screen.queryByLabelText('Read-only')).toBeNull();
  });
});
