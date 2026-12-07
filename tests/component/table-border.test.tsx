// @vitest-environment jsdom
// Type 7 (component): table outer border controls, live TableView updates, merged-cell edge
// decorations, undo/redo, CellSelection and serialization round-trips.
import { describe, expect, it } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CellSelection } from '@tiptap/pm/tables';
import { TableControls } from '../../src/client/editor/TableControls';
import { makeEditor } from './setup';

function cell(text: string, attrs?: Record<string, unknown>, header = false) {
  return {
    type: header ? 'tableHeader' : 'tableCell',
    ...(attrs ? { attrs } : {}),
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  };
}

function sampleTable(attrs?: Record<string, unknown>) {
  return {
    type: 'doc',
    content: [
      {
        type: 'table',
        ...(attrs ? { attrs } : {}),
        content: [
          { type: 'tableRow', content: [cell('A1', undefined, true), cell('B1', undefined, true)] },
          { type: 'tableRow', content: [cell('A2'), cell('B2')] },
        ],
      },
    ],
  };
}

function setup(attrs?: Record<string, unknown>) {
  const editor = makeEditor(sampleTable(attrs));
  // Put the cursor inside the first cell.
  let textPos = 0;
  editor.state.doc.descendants((n, pos) => {
    if (!textPos && n.isText) textPos = pos;
  });
  editor.commands.setTextSelection(textPos);
  render(<TableControls editor={editor} />);
  const tableEl = () => editor.view.dom.querySelector('table') as HTMLTableElement;
  const tableAttrs = () => editor.getJSON().content![0].attrs!;
  return { editor, tableEl, tableAttrs };
}

describe('TableControls border', () => {
  it('offers border sizes 1 to 10 px, defaulting to 1 px Jet, separated by dividers', async () => {
    const { tableEl, tableAttrs } = setup();
    const bar = screen.getByRole('toolbar', { name: 'Table' });
    expect(bar.querySelectorAll('.ctx-divider').length).toBe(2);

    const select = screen.getByRole('combobox', { name: 'Border size' }) as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(select.value).toBe('1');
    expect(tableAttrs()).toMatchObject({ borderWidth: 1, borderColor: 'Jet' });
    expect(tableEl().style.getPropertyValue('--table-border-width')).toBe('1px');
    expect(tableEl().style.getPropertyValue('--table-border-color')).toBe('#292929');
    expect(screen.getByRole('button', { name: 'Border colour Jet' }).getAttribute('aria-pressed')).toBe('true');

    // Update width live without recreating the <table> DOM node.
    const beforeEl = tableEl();
    await userEvent.selectOptions(select, '6');
    expect(tableEl()).toBe(beforeEl);
    expect(tableAttrs().borderWidth).toBe(6);
    expect(tableEl().style.getPropertyValue('--table-border-width')).toBe('6px');
    expect(tableEl().dataset.borderWidth).toBe('6');
  });

  it('offers exactly the 10 Vivid palette border colours as accessible swatches', async () => {
    const { tableEl, tableAttrs } = setup();
    const group = screen.getByRole('group', { name: 'Border colour' });
    expect(group.textContent).toBe('');
    const swatches = screen.getAllByRole('button', { name: /^Border colour / });
    expect(swatches.map((s) => s.getAttribute('aria-label')!.replace('Border colour ', ''))).toEqual([
      'Jet',
      'Crimson',
      'Tangerine',
      'Sunflower',
      'Lime',
      'Jade',
      'Cyan',
      'Electric',
      'Violet',
      'Magenta',
    ]);

    const beforeEl = tableEl();
    await userEvent.click(screen.getByRole('button', { name: 'Border colour Crimson' }));
    expect(tableEl()).toBe(beforeEl);
    expect(tableAttrs()).toMatchObject({ borderWidth: 1, borderColor: 'Crimson' });
    expect(tableEl().style.getPropertyValue('--table-border-color')).toBe('#F9103F');
    expect(tableEl().dataset.borderColor).toBe('Crimson');
    expect(screen.getByRole('button', { name: 'Border colour Crimson' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Border colour Jet' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('works with multi-cell CellSelection and supports undo/redo', async () => {
    const { editor, tableEl, tableAttrs } = setup();
    const cellPositions: number[] = [];
    editor.state.doc.descendants((n, pos) => {
      if (n.type.name === 'tableHeader' || n.type.name === 'tableCell') cellPositions.push(pos);
    });
    act(() => {
      const sel = CellSelection.create(editor.state.doc, cellPositions[0], cellPositions[3]);
      editor.view.dispatch(editor.state.tr.setSelection(sel));
    });

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Border size' }), '5');
    await userEvent.click(screen.getByRole('button', { name: 'Border colour Electric' }));
    expect(tableAttrs()).toMatchObject({ borderWidth: 5, borderColor: 'Electric' });
    expect(tableEl().style.getPropertyValue('--table-border-width')).toBe('5px');
    expect(tableEl().style.getPropertyValue('--table-border-color')).toBe('#0A47FF');

    act(() => {
      editor.commands.undo();
    });
    expect(tableAttrs()).toMatchObject({ borderWidth: 1, borderColor: 'Jet' });
    expect(tableEl().style.getPropertyValue('--table-border-width')).toBe('1px');
    expect(tableEl().style.getPropertyValue('--table-border-color')).toBe('#292929');

    act(() => {
      editor.commands.redo();
    });
    expect(tableAttrs()).toMatchObject({ borderWidth: 5, borderColor: 'Electric' });
    expect(tableEl().style.getPropertyValue('--table-border-width')).toBe('5px');
    expect(tableEl().style.getPropertyValue('--table-border-color')).toBe('#0A47FF');
  });

  it('keeps border attributes through JSON save/load and HTML parse/render', () => {
    const { editor } = setup({ borderWidth: 8, borderColor: 'Jade' });
    const json = editor.getJSON();
    const fromJson = makeEditor(json);
    expect(fromJson.getJSON().content![0].attrs).toMatchObject({ borderWidth: 8, borderColor: 'Jade' });

    const html = editor.getHTML();
    expect(html).toContain('data-border-width="8"');
    expect(html).toContain('data-border-color="Jade"');
    const fromHtml = makeEditor(html);
    expect(fromHtml.getJSON().content![0].attrs).toMatchObject({ borderWidth: 8, borderColor: 'Jade' });

    // Invalid HTML attributes fall back to safe clamped defaults.
    const badHtml = makeEditor('<table data-border-width="0" data-border-color="evil"><tbody><tr><td><p>X</p></td></tr></tbody></table>');
    expect(badHtml.getJSON().content![0].attrs).toMatchObject({ borderWidth: 1, borderColor: 'Jet' });
  });

  it('marks outer right and bottom edge cells accurately even with rowspan and colspan', () => {
    // Row 0: [A] [B (rowspan=2)]
    // Row 1: [C]  (covered by B)
    const editor = makeEditor({
      type: 'doc',
      content: [
        {
          type: 'table',
          content: [
            { type: 'tableRow', content: [cell('A'), cell('B', { rowspan: 2 })] },
            { type: 'tableRow', content: [cell('C')] },
          ],
        },
      ],
    });
    const cells = [...editor.view.dom.querySelectorAll('td')];
    const byText = (t: string) => cells.find((el) => el.textContent === t)!;

    // A is top-left (neither right nor bottom edge)
    expect(byText('A').classList.contains('jot-edge-right')).toBe(false);
    expect(byText('A').classList.contains('jot-edge-bottom')).toBe(false);
    // B spans the entire right edge down to the bottom edge
    expect(byText('B').classList.contains('jot-edge-right')).toBe(true);
    expect(byText('B').classList.contains('jot-edge-bottom')).toBe(true);
    // C is bottom-left: touches bottom edge, MUST keep its right divider against B
    expect(byText('C').classList.contains('jot-edge-right')).toBe(false);
    expect(byText('C').classList.contains('jot-edge-bottom')).toBe(true);
  });
});
