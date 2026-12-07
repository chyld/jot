// Shown when the cursor is in a table: Tiptap's standard table commands, plus the
// outer border size (1-10 px) and border colour (one of the 10 palette border colours).
// (Column resize is built into the table itself: drag a column border.)
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { MAX_TABLE_BORDER_WIDTH, MIN_TABLE_BORDER_WIDTH } from '../../shared/constants';
import { PALETTE } from '../../shared/palette';
import { getActiveTableBorder, setTableBorder } from './table';

const COMMANDS = [
  ['Add column before', 'addColumnBefore'],
  ['Add column after', 'addColumnAfter'],
  ['Delete column', 'deleteColumn'],
  ['Add row before', 'addRowBefore'],
  ['Add row after', 'addRowAfter'],
  ['Delete row', 'deleteRow'],
  ['Header row', 'toggleHeaderRow'],
  ['Header column', 'toggleHeaderColumn'],
  ['Merge cells', 'mergeCells'],
  ['Split cell', 'splitCell'],
  ['Delete table', 'deleteTable'],
] as const;

export function TableControls(props: { editor: Editor }) {
  const { editor } = props;
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      can: Object.fromEntries(COMMANDS.map(([, cmd]) => [cmd, (editor.can() as any)[cmd]()])) as Record<string, boolean>,
      border: getActiveTableBorder(editor),
    }),
  });
  const keep = (e: React.MouseEvent) => e.preventDefault();
  return (
    <div className="context-bar" role="toolbar" aria-label="Table">
      <span className="context-title">Table</span>
      {COMMANDS.map(([label, cmd]) => (
        <button
          key={cmd}
          type="button"
          className={`ctx-btn ${cmd === 'deleteTable' ? 'ctx-danger' : ''}`}
          disabled={!state.can[cmd]}
          onMouseDown={keep}
          onClick={() => (editor.chain().focus() as any)[cmd]().run()}
        >
          {label}
        </button>
      ))}

      <span className="ctx-divider" />
      <label className="ctx-label" htmlFor="table-border-size">
        Border
      </label>
      <select
        id="table-border-size"
        className="ctx-input"
        aria-label="Border size"
        value={state.border.borderWidth}
        onChange={(e) => setTableBorder(editor, { borderWidth: parseInt(e.target.value, 10) })}
      >
        {Array.from({ length: MAX_TABLE_BORDER_WIDTH - MIN_TABLE_BORDER_WIDTH + 1 }, (_, i) => i + MIN_TABLE_BORDER_WIDTH).map((n) => (
          <option key={n} value={n}>
            {`${n} px`}
          </option>
        ))}
      </select>

      <span className="ctx-divider" />
      <span className="ctx-label">Colour</span>
      <div className="ctx-swatches" role="group" aria-label="Border colour">
        {PALETTE.map((p) => {
          const selected = state.border.borderColor === p.name;
          return (
            <button
              key={p.name}
              type="button"
              className={`ctx-swatch ${selected ? 'is-selected' : ''}`}
              style={{ background: p.border }}
              aria-label={`Border colour ${p.name}`}
              aria-pressed={selected}
              title={p.name}
              onMouseDown={keep}
              onClick={() => setTableBorder(editor, { borderColor: p.name })}
            />
          );
        })}
      </div>
    </div>
  );
}
