// The editor toolbar, left to right as in the reference screenshots:
//  1 Styles  2 Font  3 Size  4 Text colour, highlight  5 B I U S code link  [style buttons]
//  6 Heading  7 List  8 Insert  9 Undo, redo, clear formatting, show invisibles, show empty lines
// plus table controls (cursor in a table) and photo controls (photo selected).
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import {
  Baseline,
  Bold,
  ChevronDown,
  Code,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Pilcrow,
  Plus,
  Quote,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Underline,
  Undo2,
  Heading,
  SeparatorHorizontal,
  FileDown,
  Lock,
  LockOpen,
  RemoveFormatting,
} from 'lucide-react';
import { buttonColor, type ButtonSlot, type StyleButton } from '../../shared/buttons';
import { DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE, MAX_FONT_SIZE, MIN_FONT_SIZE } from '../../shared/constants';
import { findPalette, PALETTE } from '../../shared/palette';
import type { Style } from '../../shared/styles';
import type { Font } from '../../shared/types';
import { Dropdown, MenuItem, ToolButton, ToolbarDisabled } from '../components/Dropdown';
import { UnlockPrompt } from '../components/UnlockPrompt';
import { clearFormatting } from './clear';
import { emptyLinesOn, setEmptyLines } from './emptyLines';
import { invisiblesOn, setInvisibles } from './invisibles';
import { currentFormat, matchingStyle, quoteFamily, applyStyle, styleMatchesFormat, uniformFormat, type CurrentFormat } from './stamp';
import { PhotoControls } from './PhotoControls';
import { TableControls } from './TableControls';

const ICON = 18;

/** How a style looks in previews (dropdown and style cards). */
export function stylePreviewCss(s: Pick<Style, 'fontFamily' | 'size' | 'bold' | 'italic' | 'underline' | 'strike' | 'textColor' | 'highlight'>, maxSize = 30): React.CSSProperties {
  const deco = [s.underline ? 'underline' : '', s.strike ? 'line-through' : ''].filter(Boolean).join(' ');
  return {
    fontFamily: `${quoteFamily(s.fontFamily)}, ${DEFAULT_FONT_FAMILY}, sans-serif`,
    fontSize: `${Math.min(s.size, maxSize)}px`,
    fontWeight: s.bold ? 700 : 400,
    fontStyle: s.italic ? 'italic' : 'normal',
    textDecoration: deco || 'none',
    color: findPalette(s.textColor)?.text,
    backgroundColor: findPalette(s.highlight)?.highlight,
  };
}

// ---------------------------------------------------------------- 1. Styles

export function StylesDropdown(props: { editor: Editor; styles: Style[]; onSaveSelection: () => void; onManage: () => void }) {
  const fmt = useEditorState({ editor: props.editor, selector: ({ editor }) => currentFormat(editor) }) as CurrentFormat;
  const match = matchingStyle(fmt, props.styles);
  const custom = props.styles.filter((s) => !s.isDefault);
  const defaults = props.styles.filter((s) => s.isDefault);
  const renderItem = (s: Style, close: () => void) => (
    <MenuItem
      key={s.id}
      label={s.name}
      active={match?.id === s.id}
      onSelect={() => {
        applyStyle(props.editor, s);
        close();
      }}
    >
      <span className="style-preview" style={stylePreviewCss(s)}>
        {s.name}
      </span>
    </MenuItem>
  );
  return (
    <Dropdown
      label="Styles"
      className="tb-select tb-styles"
      menuClassName="menu-styles"
      button={
        <>
          <span className="tb-select-text">{match ? match.name : 'Styles'}</span>
          <ChevronDown size={14} />
        </>
      }
    >
      {(close) => (
        <>
          <div className="menu-scroll">
            <div className="menu-group-label">Your styles</div>
            {custom.length === 0 ? <div className="menu-empty">No custom styles yet</div> : custom.map((s) => renderItem(s, close))}
            {defaults.length > 0 && (
              <>
                <div className="menu-sep" role="separator" />
                <div className="menu-group-label">Default styles</div>
                {defaults.map((s) => renderItem(s, close))}
              </>
            )}
          </div>
          <div className="menu-sep" />
          <MenuItem
            onSelect={() => {
              close();
              props.onSaveSelection();
            }}
          >
            Save selection as style…
          </MenuItem>
          <MenuItem
            onSelect={() => {
              close();
              props.onManage();
            }}
          >
            Manage styles…
          </MenuItem>
        </>
      )}
    </Dropdown>
  );
}

// ---------------------------------------------------------------- 2. Font

export function FontDropdown(props: { editor: Editor; fonts: Font[]; onBrowse: () => void }) {
  const family = useEditorState({ editor: props.editor, selector: ({ editor }) => currentFormat(editor).fontFamily }) as string | null;
  const active = props.fonts.filter((f) => !f.archived);
  const custom = active.filter((f) => !f.isDefault);
  const defaults = active.filter((f) => f.isDefault);
  const shown = family ?? DEFAULT_FONT_FAMILY;
  const renderFont = (f: Font, close: () => void) => (
    <MenuItem
      key={f.id}
      label={f.family}
      title={f.family}
      active={f.family === shown}
      style={{ fontFamily: `${quoteFamily(f.family)}, sans-serif` }}
      onSelect={() => {
        props.editor.chain().focus().setFontFamily(quoteFamily(f.family)).run();
        close();
      }}
    >
      {f.family}
    </MenuItem>
  );
  return (
    <Dropdown
      label="Font"
      className="tb-select tb-font"
      menuClassName="menu-fonts"
      button={
        <>
          <span className="tb-select-text">{shown}</span>
          <ChevronDown size={14} />
        </>
      }
    >
      {(close) => (
        <>
          <div className="menu-scroll">
            <div className="menu-group-label">Your fonts</div>
            {custom.length === 0 ? (
              <div className="menu-empty">No custom fonts yet</div>
            ) : (
              <div className="menu-fonts-grid">{custom.map((f) => renderFont(f, close))}</div>
            )}
            {defaults.length > 0 && (
              <>
                <div className="menu-sep" role="separator" />
                <div className="menu-group-label">Default fonts</div>
                <div className="menu-fonts-grid">{defaults.map((f) => renderFont(f, close))}</div>
              </>
            )}
          </div>
          <div className="menu-sep" />
          <MenuItem
            onSelect={() => {
              close();
              props.onBrowse();
            }}
          >
            Browse fonts…
          </MenuItem>
        </>
      )}
    </Dropdown>
  );
}

// ---------------------------------------------------------------- 3. Size

export const clampSize = (n: number) => Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, Math.round(n)));

export function FontSizeControl(props: { editor: Editor }) {
  const size = useEditorState({ editor: props.editor, selector: ({ editor }) => currentFormat(editor).size }) as number | null;
  const current = size ?? DEFAULT_FONT_SIZE;
  const off = useContext(ToolbarDisabled);
  const [text, setText] = useState(String(current));
  useEffect(() => setText(String(current)), [current]);
  const apply = (n: number) => {
    if (!Number.isFinite(n)) {
      setText(String(current));
      return;
    }
    const v = clampSize(n);
    setText(String(v));
    props.editor.chain().focus().setFontSize(`${v}px`).run();
  };
  return (
    <div className="tb-group tb-size">
      <ToolButton label="Decrease font size" onClick={() => apply(current - 1)} disabled={current <= MIN_FONT_SIZE}>
        <Minus size={ICON} />
      </ToolButton>
      <input
        className="tb-size-input"
        aria-label="Font size"
        disabled={off}
        inputMode="numeric"
        value={text}
        onChange={(e) => setText(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            apply(parseInt(text, 10));
          }
        }}
        onBlur={() => {
          if (text !== String(current)) apply(parseInt(text, 10));
        }}
      />
      <ToolButton label="Increase font size" onClick={() => apply(current + 1)} disabled={current >= MAX_FONT_SIZE}>
        <Plus size={ICON} />
      </ToolButton>
    </div>
  );
}

// ---------------------------------------------------------------- 4. Colours

/** One colour in a picker: a swatch only, named for screen readers and on hover. */
function Swatch(props: { label: string; color?: string; none?: boolean; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={props.selected}
      aria-label={props.label}
      title={props.label}
      className={`swatch-item ${props.none ? 'swatch-none' : ''} ${props.selected ? 'is-selected' : ''}`}
      style={props.color ? { background: props.color } : undefined}
      onMouseDown={(e) => e.preventDefault()}
      onClick={props.onSelect}
    />
  );
}

export function TextColorDropdown(props: { editor: Editor }) {
  const color = useEditorState({ editor: props.editor, selector: ({ editor }) => currentFormat(editor).textColor }) as string | null;
  return (
    <Dropdown
      label="Text colour"
      menuClassName="menu-swatches"
      button={
        <span className="color-btn">
          <Baseline size={ICON} />
          <span className="color-bar" style={{ background: findPalette(color)?.text ?? 'transparent' }} />
        </span>
      }
    >
      {(close) => (
        <div className="swatch-grid">
          <Swatch
            label="Default text colour"
            none
            selected={color === null}
            onSelect={() => {
              props.editor.chain().focus().unsetColor().run();
              close();
            }}
          />
          {PALETTE.map((p) => (
            <Swatch
              key={p.name}
              label={`Text colour ${p.name}`}
              color={p.text}
              selected={color === p.name}
              onSelect={() => {
                props.editor.chain().focus().setColor(p.text).run();
                close();
              }}
            />
          ))}
        </div>
      )}
    </Dropdown>
  );
}

export function HighlightDropdown(props: { editor: Editor }) {
  const color = useEditorState({ editor: props.editor, selector: ({ editor }) => currentFormat(editor).highlight }) as string | null;
  return (
    <Dropdown
      label="Highlight colour"
      menuClassName="menu-swatches"
      button={
        <span className="color-btn">
          <Highlighter size={ICON} />
          <span className="color-bar" style={{ background: findPalette(color)?.highlight ?? 'transparent' }} />
        </span>
      }
    >
      {(close) => (
        <div className="swatch-grid">
          <Swatch
            label="No highlight"
            none
            selected={color === null}
            onSelect={() => {
              props.editor.chain().focus().unsetHighlight().run();
              close();
            }}
          />
          {PALETTE.map((p) => (
            <Swatch
              key={p.name}
              label={`Highlight ${p.name}`}
              color={p.highlight}
              selected={color === p.name}
              onSelect={() => {
                props.editor.chain().focus().setHighlight({ color: p.highlight }).run();
                close();
              }}
            />
          ))}
        </div>
      )}
    </Dropdown>
  );
}

// ---------------------------------------------------------------- 5. Marks and link

export function normalizeLink(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  if (/^(https?:\/\/|mailto:)/i.test(v)) return v;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null; // other schemes (javascript:, data:, ...) are refused
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `mailto:${v}`;
  return `https://${v}`;
}

const DEFAULT_LINK_URL = 'https://google.com';

export function LinkButton(props: { editor: Editor }) {
  const state = useEditorState({
    editor: props.editor,
    selector: ({ editor }) => ({ active: editor.isActive('link'), href: (editor.getAttributes('link').href as string) ?? '' }),
  }) as { active: boolean; href: string };
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);
  const apply = () => {
    const href = normalizeLink(value);
    if (!href) {
      setError('Enter a web or email address.');
      return;
    }
    props.editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    setOpen(false);
  };
  return (
    <div className="dropdown" ref={ref}>
      <ToolButton
        label="Link"
        active={state.active}
        onClick={() => {
          setValue(state.href || DEFAULT_LINK_URL);
          setError(null);
          setOpen((o) => !o);
        }}
      >
        <LinkIcon size={ICON} />
      </ToolButton>
      {open && (
        <div className="menu link-popover" role="dialog" aria-label="Link">
          <input
            autoFocus
            aria-label="Link address"
            placeholder="https://example.com"
            value={value}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                apply();
              } else if (e.key === 'Escape') setOpen(false);
            }}
          />
          <div className="link-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={apply}>
              Apply
            </button>
            {state.active && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  props.editor.chain().focus().extendMarkRange('link').unsetLink().run();
                  setOpen(false);
                }}
              >
                Remove link
              </button>
            )}
          </div>
          {error && (
            <div role="alert" className="form-error">
              {error}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MarkButtons(props: { editor: Editor }) {
  const s = useEditorState({
    editor: props.editor,
    selector: ({ editor }) => ({
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
      strike: editor.isActive('strike'),
      code: editor.isActive('code'),
    }),
  }) as Record<string, boolean>;
  const c = () => props.editor.chain().focus();
  return (
    <div className="tb-group">
      <ToolButton label="Bold" active={s.bold} onClick={() => c().toggleBold().run()}>
        <Bold size={ICON} />
      </ToolButton>
      <ToolButton label="Italic" active={s.italic} onClick={() => c().toggleItalic().run()}>
        <Italic size={ICON} />
      </ToolButton>
      <ToolButton label="Underline" active={s.underline} onClick={() => c().toggleUnderline().run()}>
        <Underline size={ICON} />
      </ToolButton>
      <ToolButton label="Strikethrough" active={s.strike} onClick={() => c().toggleStrike().run()}>
        <Strikethrough size={ICON} />
      </ToolButton>
      <ToolButton label="Inline code" active={s.code} onClick={() => c().toggleCode().run()}>
        <Code size={ICON} />
      </ToolButton>
      <LinkButton editor={props.editor} />
    </div>
  );
}

// ---------------------------------------------------------------- style buttons

const STYLE_TOOLTIP_DELAY_MS = 150;
const STYLE_TOOLTIP_MARGIN = 8;

/** Bound, shown style buttons (1–10, in slot order). Underlined in their own colour when in use. */
export function StyleButtonGroup(props: { editor: Editor; items: Array<{ slot: ButtonSlot; style: Style }> }) {
  const fmt = useEditorState({ editor: props.editor, selector: ({ editor }) => uniformFormat(editor) }) as CurrentFormat | null;
  const off = useContext(ToolbarDisabled);
  const [tipSlot, setTipSlot] = useState<ButtonSlot | null>(null);
  const timerRef = useRef<number | null>(null);
  const ignoreMouseUntil = useRef(0);
  const tipRef = useRef<HTMLDivElement>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hide = useCallback(() => {
    clearTimer();
    setTipSlot(null);
  }, [clearTimer]);

  const scheduleShow = useCallback(
    (slot: ButtonSlot) => {
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        setTipSlot(slot);
      }, STYLE_TOOLTIP_DELAY_MS);
    },
    [clearTimer],
  );

  useEffect(() => () => clearTimer(), [clearTimer]);
  useEffect(() => {
    if (off) hide();
  }, [off, hide]);

  useEffect(() => {
    if (tipSlot === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [tipSlot, hide]);

  const activeTip = !off && tipSlot !== null ? (props.items.find((it) => it.slot === tipSlot) ?? null) : null;

  // Keep the tooltip inside both the viewport and .main (which clips horizontal overflow).
  useLayoutEffect(() => {
    const el = tipRef.current;
    if (!el || !activeTip) return;
    const adjust = () => {
      el.style.setProperty('--tip-shift', '0px');
      const r = el.getBoundingClientRect();
      if (r.width === 0) return;
      const clip = el.closest('.main')?.getBoundingClientRect();
      const minLeft = Math.max(STYLE_TOOLTIP_MARGIN, clip ? clip.left + STYLE_TOOLTIP_MARGIN : STYLE_TOOLTIP_MARGIN);
      const maxRight = Math.min(window.innerWidth - STYLE_TOOLTIP_MARGIN, clip ? clip.right - STYLE_TOOLTIP_MARGIN : window.innerWidth - STYLE_TOOLTIP_MARGIN);
      let shift = 0;
      if (r.right > maxRight) shift = maxRight - r.right;
      if (r.left + shift < minLeft) shift = minLeft - r.left;
      el.style.setProperty('--tip-shift', `${Math.round(shift)}px`);
    };
    adjust();
    window.addEventListener('resize', adjust);
    return () => window.removeEventListener('resize', adjust);
  }, [activeTip?.slot, activeTip?.style]);

  return (
    <div
      className="tb-group tb-style-buttons"
      role="group"
      aria-label="Style buttons"
      onTouchStart={() => {
        ignoreMouseUntil.current = Date.now() + 700;
        hide();
      }}
    >
      {props.items.map(({ slot, style }) => {
        const inUse = fmt !== null && styleMatchesFormat(fmt, style);
        const showTip = activeTip?.slot === slot;
        return (
          <span key={slot} className="tb-style-item">
            <button
              type="button"
              className={`tb-style-btn${inUse ? ' is-in-use' : ''}`}
              aria-label={`Style button ${slot}: ${style.name}`}
              aria-pressed={inUse}
              disabled={off}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => {
                if (off || Date.now() < ignoreMouseUntil.current) return;
                scheduleShow(slot);
              }}
              onMouseLeave={hide}
              onFocus={() => {
                if (off || Date.now() < ignoreMouseUntil.current) return;
                clearTimer();
                setTipSlot(slot);
              }}
              onBlur={hide}
              onKeyDown={(e) => {
                if (e.key === 'Escape') hide();
              }}
              onClick={() => {
                hide();
                applyStyle(props.editor, style);
              }}
            >
              <span className="style-chip" style={{ '--chip-color': buttonColor(slot) } as React.CSSProperties} aria-hidden="true">
                {slot}
              </span>
            </button>
            {showTip && (
              <div ref={tipRef} role="tooltip" className="style-tooltip">
                <span className="style-tooltip-name">{style.name}</span>
                <span className="style-tooltip-sample" style={stylePreviewCss(style)}>
                  Sample
                </span>
              </div>
            )}
          </span>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- 6-8. Heading, list, insert

export function HeadingDropdown(props: { editor: Editor }) {
  const level = useEditorState({
    editor: props.editor,
    selector: ({ editor }) => ([1, 2, 3] as const).find((l) => editor.isActive('heading', { level: l })) ?? 0,
  }) as number;
  const c = () => props.editor.chain().focus();
  return (
    <Dropdown
      label="Heading"
      button={
        <>
          {level ? <span className="tb-h">H{level}</span> : <Heading size={ICON} />}
          <ChevronDown size={12} />
        </>
      }
    >
      {(close) => (
        <>
          <MenuItem active={level === 0} onSelect={() => (c().setParagraph().run(), close())}>
            <Pilcrow size={16} /> Normal text
          </MenuItem>
          {([1, 2, 3] as const).map((l) => (
            <MenuItem key={l} active={level === l} onSelect={() => (c().setHeading({ level: l }).run(), close())}>
              <span className="menu-h">H{l}</span> Heading {l}
            </MenuItem>
          ))}
        </>
      )}
    </Dropdown>
  );
}

export function ListDropdown(props: { editor: Editor }) {
  const s = useEditorState({
    editor: props.editor,
    selector: ({ editor }) => ({ bullet: editor.isActive('bulletList'), ordered: editor.isActive('orderedList'), task: editor.isActive('taskList') }),
  }) as Record<string, boolean>;
  const c = () => props.editor.chain().focus();
  return (
    <Dropdown
      label="List"
      button={
        <>
          <List size={ICON} />
          <ChevronDown size={12} />
        </>
      }
    >
      {(close) => (
        <>
          <MenuItem active={s.bullet} onSelect={() => (c().toggleBulletList().run(), close())}>
            <List size={16} /> Bullet list
          </MenuItem>
          <MenuItem active={s.ordered} onSelect={() => (c().toggleOrderedList().run(), close())}>
            <ListOrdered size={16} /> Numbered list
          </MenuItem>
          <MenuItem active={s.task} onSelect={() => (c().toggleTaskList().run(), close())}>
            <ListChecks size={16} /> Task list
          </MenuItem>
        </>
      )}
    </Dropdown>
  );
}

export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/gif,image/webp';

export function InsertDropdown(props: { editor: Editor; onPickImage: (file: File) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const c = () => props.editor.chain().focus();
  return (
    <>
      <Dropdown
        label="Insert"
        align="right"
        button={
          <>
            <Plus size={ICON} />
            <ChevronDown size={12} />
          </>
        }
      >
        {(close) => (
          <>
            <MenuItem onSelect={() => (c().setHorizontalRule().run(), close())}>
              <SeparatorHorizontal size={16} /> Horizontal line
            </MenuItem>
            <MenuItem onSelect={() => (c().toggleBlockquote().run(), close())}>
              <Quote size={16} /> Block quote
            </MenuItem>
            <MenuItem onSelect={() => (c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), close())}>
              <TableIcon size={16} /> Table
            </MenuItem>
            <MenuItem
              onSelect={() => {
                close();
                fileRef.current?.click();
              }}
            >
              <ImageIcon size={16} /> Image
            </MenuItem>
          </>
        )}
      </Dropdown>
      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_ACCEPT}
        hidden
        data-testid="image-file-input"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) props.onPickImage(file);
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------- 9. Undo / redo

function UndoRedo(props: { editor: Editor }) {
  const s = useEditorState({
    editor: props.editor,
    selector: ({ editor }) => ({ undo: editor.can().undo(), redo: editor.can().redo() }),
  }) as { undo: boolean; redo: boolean };
  return (
    <div className="tb-group">
      <ToolButton label="Undo" disabled={!s.undo} onClick={() => props.editor.chain().focus().undo().run()}>
        <Undo2 size={ICON} />
      </ToolButton>
      <ToolButton label="Redo" disabled={!s.redo} onClick={() => props.editor.chain().focus().redo().run()}>
        <Redo2 size={ICON} />
      </ToolButton>
    </div>
  );
}

// ---------------------------------------------------------------- the toolbar

export interface ToolbarProps {
  editor: Editor;
  styles: Style[];
  fonts: Font[];
  buttons?: StyleButton[];
  onSaveSelectionAsStyle: () => void;
  onManageStyles: () => void;
  onBrowseFonts: () => void;
  onPickImage: (file: File) => void;
  /** The note is read-only: every control is switched off. */
  readOnly?: boolean;
  /** Shows the read-only toggle at the end; called after the in-page confirmation. */
  onMakeReadOnly?: () => Promise<void> | void;
  /** Called with the user's password to unlock a read-only note. */
  onUnlock?: (password: string) => Promise<void>;
  /** Shows Save as PDF (just left of the lock): opens the browser's print dialog for the note. */
  onSaveAsPdf?: () => void;
  /** On narrow/phone screens, whether the collapsible toolbar is currently expanded. */
  mobileOpen?: boolean;
}

/** Shows spaces, tabs and line ends. It changes nothing, so it stays enabled on read-only notes. */
function InvisiblesToggle(props: { editor: Editor }) {
  const on = useEditorState({ editor: props.editor, selector: ({ editor }) => invisiblesOn(editor) }) as boolean;
  return (
    <ToolButton label="Show spaces, tabs and line ends" active={on} alwaysEnabled onClick={() => setInvisibles(props.editor, !on)}>
      <Pilcrow size={ICON} />
    </ToolButton>
  );
}

/** Shows a dot beside each empty line. Like the pilcrow, it changes nothing, so it stays enabled on read-only notes. */
function EmptyLinesToggle(props: { editor: Editor }) {
  const on = useEditorState({ editor: props.editor, selector: ({ editor }) => emptyLinesOn(editor) }) as boolean;
  return (
    <ToolButton label="Show empty lines" active={on} alwaysEnabled onClick={() => setEmptyLines(props.editor, !on)}>
      <svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
        <circle cx="4" cy="12" r="1.6" fill="currentColor" stroke="none" />
        <path d="M9 6h12M9 12h12M9 18h12" />
      </svg>
    </ToolButton>
  );
}

/** The lock at the end of the toolbar. Turning it on asks once more; clicking while locked prompts for the password to unlock. */
function ReadOnlyToggle(props: { readOnly: boolean; canUnlock: boolean; onRequest: () => void }) {
  const label = props.readOnly ? (props.canUnlock ? 'Unlock read-only' : 'Read-only') : 'Make read-only';
  const title = props.readOnly ? (props.canUnlock ? 'Read-only — click to unlock with your password' : 'Read-only') : 'Make read-only';
  return (
    <button
      type="button"
      className={`tb-btn tb-lock ${props.readOnly ? 'is-active' : ''}`}
      aria-label={label}
      title={title}
      aria-pressed={props.readOnly}
      disabled={props.readOnly && !props.canUnlock}
      onMouseDown={(e) => e.preventDefault()}
      onClick={props.onRequest}
    >
      {props.readOnly ? <Lock size={ICON} /> : <LockOpen size={ICON} />}
    </button>
  );
}

function ReadOnlyConfirm(props: { onConfirm: () => Promise<void> | void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="readonly-confirm" role="group" aria-label="Make read-only">
      <span>
        Make this note read-only? Once read-only, nothing about the note can be changed and it cannot be deleted until you unlock it with your
        password.
      </span>
      <button
        type="button"
        className="btn btn-sm btn-danger"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await props.onConfirm();
          } finally {
            setBusy(false);
          }
        }}
      >
        Confirm: make read-only
      </button>
      <button type="button" className="btn btn-sm" disabled={busy} onClick={props.onCancel}>
        Cancel
      </button>
    </div>
  );
}

export function Toolbar(props: ToolbarProps) {
  const { editor } = props;
  const readOnly = !!props.readOnly;
  const [confirming, setConfirming] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  useEffect(() => {
    setConfirming(false);
    setUnlocking(false);
  }, [readOnly]);
  const ctx = useEditorState({
    editor,
    selector: ({ editor }) => ({ inTable: editor.isActive('table'), photo: editor.isActive('image') }),
  }) as { inTable: boolean; photo: boolean };
  const stylesById = new Map(props.styles.map((s) => [s.id, s]));
  const visibleButtons = (props.buttons ?? [])
    .filter((b) => !b.hidden && b.styleId !== null && stylesById.has(b.styleId))
    .sort((a, b) => a.slot - b.slot)
    .map((b) => ({ slot: b.slot, style: stylesById.get(b.styleId!)! }));
  return (
    <ToolbarDisabled.Provider value={readOnly}>
    <div className={`toolbar-wrap${props.mobileOpen ? ' is-mobile-open' : ''}`}>
      <div className="toolbar" role="toolbar" aria-label="Formatting">
        <StylesDropdown editor={editor} styles={props.styles} onSaveSelection={props.onSaveSelectionAsStyle} onManage={props.onManageStyles} />
        <span className="tb-sep" />
        <FontDropdown editor={editor} fonts={props.fonts} onBrowse={props.onBrowseFonts} />
        <span className="tb-sep" />
        <FontSizeControl editor={editor} />
        <span className="tb-sep" />
        <div className="tb-group">
          <TextColorDropdown editor={editor} />
          <HighlightDropdown editor={editor} />
        </div>
        <span className="tb-sep" />
        <MarkButtons editor={editor} />
        {visibleButtons.length > 0 && (
          <>
            <span className="tb-sep" />
            <StyleButtonGroup editor={editor} items={visibleButtons} />
          </>
        )}
        <span className="tb-sep" />
        <div className="tb-group">
          <HeadingDropdown editor={editor} />
          <ListDropdown editor={editor} />
          <InsertDropdown editor={editor} onPickImage={props.onPickImage} />
        </div>
        <span className="tb-sep" />
        <UndoRedo editor={editor} />
        <span className="tb-sep" />
        <div className="tb-group">
          <ToolButton label="Clear formatting" onClick={() => clearFormatting(editor)}>
            <RemoveFormatting size={ICON} />
          </ToolButton>
          <InvisiblesToggle editor={editor} />
          <EmptyLinesToggle editor={editor} />
        </div>
        {props.onSaveAsPdf && (
          <>
            <span className="tb-sep" />
            {/* Changes nothing, so it works on read-only notes too. */}
            <ToolButton label="Save as PDF" alwaysEnabled onClick={props.onSaveAsPdf}>
              <FileDown size={ICON} />
            </ToolButton>
          </>
        )}
        {(props.onMakeReadOnly || props.onUnlock) && (
          <>
            <span className="tb-sep" />
            <ReadOnlyToggle
              readOnly={readOnly}
              canUnlock={Boolean(props.onUnlock)}
              onRequest={() => {
                if (readOnly) {
                  if (props.onUnlock) setUnlocking((v) => !v);
                } else if (props.onMakeReadOnly) {
                  setConfirming(true);
                }
              }}
            />
          </>
        )}
      </div>
      {confirming && !readOnly && props.onMakeReadOnly && (
        <ReadOnlyConfirm
          onConfirm={async () => {
            await props.onMakeReadOnly!();
            setConfirming(false);
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
      {unlocking && readOnly && props.onUnlock && (
        <UnlockPrompt
          label="note"
          onUnlock={async (password) => {
            await props.onUnlock!(password);
            setUnlocking(false);
          }}
          onCancel={() => setUnlocking(false)}
        />
      )}
      {!readOnly && ctx.inTable && <TableControls editor={editor} />}
      {!readOnly && ctx.photo && <PhotoControls editor={editor} />}
    </div>
    </ToolbarDisabled.Provider>
  );
}
