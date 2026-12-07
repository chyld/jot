// The table node: Tiptap's Table extended with an outer border size (1-10 px, default 1)
// and outer border colour (one of the 10 Vivid palette border colours, default Jet), stored
// on the table node in the note. Inner cell grid lines stay the default 1 px subtle grey.
//
// Two Tiptap / CSS details are handled here:
//  - Tables render with border-collapse: separate so the 1 px outer border is never hidden
//    by a 1 px inner cell border and thick (up to 10 px) borders never overhang or clip.
//    A ProseMirror decoration plugin marks the cells touching the actual right and bottom
//    edges (via TableMap, so merged cells with rowspan/colspan stay exact) so inner cell
//    grid lines never double up against the outer border.
//  - With resizable: true, Tiptap uses TableView, whose update() ignores attribute changes
//    by returning false and recreating the DOM. JotTableView updates the CSS variables and
//    data attributes in place so border edits show live without disrupting cursor or scroll.
import { findParentNodeClosestToPos, type Editor } from '@tiptap/core';
import { Table, TableView, updateColumns } from '@tiptap/extension-table';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { TableMap } from '@tiptap/pm/tables';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import {
  DEFAULT_TABLE_BORDER_COLOR,
  DEFAULT_TABLE_BORDER_WIDTH,
  MAX_TABLE_BORDER_WIDTH,
  MIN_TABLE_BORDER_WIDTH,
} from '../../shared/constants';
import { borderColorHex, findPalette } from '../../shared/palette';

export function clampTableBorderWidth(value: unknown): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(n)) return DEFAULT_TABLE_BORDER_WIDTH;
  return Math.round(Math.min(MAX_TABLE_BORDER_WIDTH, Math.max(MIN_TABLE_BORDER_WIDTH, n)));
}

export function normalizeTableBorderColor(value: unknown): string {
  return findPalette(value)?.name ?? DEFAULT_TABLE_BORDER_COLOR;
}

const tableEdgeKey = new PluginKey<DecorationSet>('jotTableEdge');

function tableEdgeDecorations(doc: ProseMirrorNode): DecorationSet {
  const decos: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== 'table') return;
    const map = TableMap.get(node);
    if (map.width === 0 || map.height === 0) return;
    const right = new Set<number>();
    const bottom = new Set<number>();
    for (let r = 0; r < map.height; r++) {
      right.add(map.map[r * map.width + (map.width - 1)]);
    }
    for (let c = 0; c < map.width; c++) {
      bottom.add(map.map[(map.height - 1) * map.width + c]);
    }
    const edgeOffsets = new Set<number>([...right, ...bottom]);
    for (const offset of edgeOffsets) {
      const cell = node.nodeAt(offset);
      if (!cell) continue;
      const classes: string[] = [];
      if (right.has(offset)) classes.push('jot-edge-right');
      if (bottom.has(offset)) classes.push('jot-edge-bottom');
      const from = pos + 1 + offset;
      decos.push(Decoration.node(from, from + cell.nodeSize, { class: classes.join(' ') }));
    }
  });
  return DecorationSet.create(doc, decos);
}

function tableEdgePlugin() {
  return new Plugin<DecorationSet>({
    key: tableEdgeKey,
    state: {
      init: (_, state) => tableEdgeDecorations(state.doc),
      apply: (tr, set, _oldState, newState) => (tr.docChanged ? tableEdgeDecorations(newState.doc) : set),
    },
    props: {
      decorations(state) {
        return tableEdgeKey.getState(state);
      },
    },
  });
}

class JotTableView extends TableView {
  constructor(node: ProseMirrorNode, cellMinWidth: number, ...rest: unknown[]) {
    super(node, cellMinWidth);
    // Apply any non-style HTML attributes passed by Tiptap's addNodeView, matching TableView.
    const htmlAttrs = rest[1] as Record<string, unknown> | undefined;
    if (htmlAttrs) {
      for (const [key, value] of Object.entries(htmlAttrs)) {
        if (value !== undefined && value !== null && key !== 'style') {
          this.table.setAttribute(key, String(value));
        }
      }
    }
    this.applyBorder(node);
  }

  private applyBorder(node: ProseMirrorNode) {
    const width = clampTableBorderWidth(node.attrs.borderWidth);
    const color = normalizeTableBorderColor(node.attrs.borderColor);
    const hex = borderColorHex(color) ?? borderColorHex(DEFAULT_TABLE_BORDER_COLOR)!;
    this.table.dataset.borderWidth = String(width);
    this.table.dataset.borderColor = color;
    this.table.style.setProperty('--table-border-width', `${width}px`);
    this.table.style.setProperty('--table-border-color', hex);
  }

  update(node: ProseMirrorNode): boolean {
    if (node.type !== this.node.type) return false;
    this.node = node;
    updateColumns(node, this.colgroup, this.table, this.cellMinWidth);
    this.applyBorder(node);
    return true;
  }
}

export function getActiveTableBorder(editor: Editor): { borderWidth: number; borderColor: string } {
  const table = findParentNodeClosestToPos(editor.state.selection.$from, (n) => n.type.name === 'table');
  const attrs = table?.node.attrs ?? editor.getAttributes('table');
  return {
    borderWidth: clampTableBorderWidth(attrs.borderWidth),
    borderColor: normalizeTableBorderColor(attrs.borderColor),
  };
}

export function setTableBorder(editor: Editor, patch: { borderWidth?: number; borderColor?: string }): boolean {
  if (!editor.isEditable) return false;
  return editor
    .chain()
    .focus()
    .command(({ state, tr, dispatch }) => {
      const table = findParentNodeClosestToPos(state.selection.$from, (n) => n.type.name === 'table');
      if (!table) return false;
      const next = { ...table.node.attrs };
      if (patch.borderWidth !== undefined) next.borderWidth = clampTableBorderWidth(patch.borderWidth);
      if (patch.borderColor !== undefined) next.borderColor = normalizeTableBorderColor(patch.borderColor);
      if (next.borderWidth === table.node.attrs.borderWidth && next.borderColor === table.node.attrs.borderColor) {
        return true;
      }
      if (dispatch) {
        tr.setNodeMarkup(table.pos, undefined, next);
      }
      return true;
    })
    .run();
}

export const JotTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      borderWidth: {
        default: DEFAULT_TABLE_BORDER_WIDTH,
        parseHTML: (el) => clampTableBorderWidth(el.getAttribute('data-border-width')),
        renderHTML: (a) => ({ 'data-border-width': String(clampTableBorderWidth(a.borderWidth)) }),
      },
      borderColor: {
        default: DEFAULT_TABLE_BORDER_COLOR,
        parseHTML: (el) => normalizeTableBorderColor(el.getAttribute('data-border-color')),
        renderHTML: (a) => ({ 'data-border-color': normalizeTableBorderColor(a.borderColor) }),
      },
    };
  },

  addProseMirrorPlugins() {
    return [...(this.parent?.() ?? []), tableEdgePlugin()];
  },
}).configure({ resizable: true, cellMinWidth: 50, View: JotTableView });
