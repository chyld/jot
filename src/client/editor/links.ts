// Opening links in a note, showing a floating URL tooltip on hover, and keeping
// Ctrl/Cmd+clicks from selecting whole blocks. Ctrl+click (Cmd+click on a Mac) opens the
// link in a new tab; a plain click places the cursor so the link text can be edited. In a
// read-only note (nothing to edit) a plain click opens it. Only http, https and mailto
// links open (the server's sanitiser keeps no others).
import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';

const SAFE = /^(https?:\/\/|mailto:)/i;
const VIEWPORT_GAP = 8;
const LINK_OFFSET = 6;

function linkHoverPlugin() {
  return new Plugin({
    view(editorView) {
      let currentLink: HTMLAnchorElement | null = null;
      let tip: HTMLDivElement | null = null;
      let urlEl: HTMLSpanElement | null = null;
      let hintEl: HTMLSpanElement | null = null;

      const hide = () => {
        currentLink = null;
        if (tip && tip.parentNode) tip.parentNode.removeChild(tip);
      };

      const ensureTip = () => {
        if (tip) return;
        tip = document.createElement('div');
        tip.className = 'link-tooltip';
        tip.setAttribute('role', 'tooltip');
        urlEl = document.createElement('span');
        urlEl.className = 'link-tooltip-url';
        hintEl = document.createElement('span');
        hintEl.className = 'link-tooltip-hint';
        tip.append(urlEl, hintEl);
      };

      const position = (a: HTMLAnchorElement) => {
        if (!tip) return;
        const rect = a.getBoundingClientRect();
        const tipRect = tip.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let left = rect.left + rect.width / 2 - tipRect.width / 2;
        left = Math.max(VIEWPORT_GAP, Math.min(left, vw - tipRect.width - VIEWPORT_GAP));
        let top = rect.bottom + LINK_OFFSET;
        if (top + tipRect.height > vh - VIEWPORT_GAP && rect.top - tipRect.height - LINK_OFFSET >= VIEWPORT_GAP) {
          top = rect.top - tipRect.height - LINK_OFFSET;
        }
        tip.style.left = `${Math.round(left)}px`;
        tip.style.top = `${Math.round(top)}px`;
      };

      const show = (a: HTMLAnchorElement) => {
        const href = (a.getAttribute('href') ?? '').trim();
        if (!href) {
          hide();
          return;
        }
        ensureTip();
        currentLink = a;
        urlEl!.textContent = href;
        hintEl!.textContent = editorView.editable ? 'Ctrl+click to open' : 'Click to open';
        if (!tip!.parentNode) document.body.appendChild(tip!);
        position(a);
      };

      const onMouseOver = (event: MouseEvent) => {
        const a = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
        if (!a || !editorView.dom.contains(a)) {
          if (currentLink) hide();
          return;
        }
        if (a !== currentLink) show(a);
      };

      const onMouseOut = (event: MouseEvent) => {
        if (!currentLink) return;
        const next = event.relatedTarget as Node | null;
        if (next && currentLink.contains(next)) return;
        hide();
      };

      const onScroll = () => {
        if (currentLink) hide();
      };

      editorView.dom.addEventListener('mouseover', onMouseOver);
      editorView.dom.addEventListener('mouseout', onMouseOut);
      editorView.dom.addEventListener('mousedown', hide);
      editorView.dom.addEventListener('keydown', hide);
      window.addEventListener('scroll', onScroll, true);

      return {
        update(view) {
          if (!currentLink) return;
          if (!currentLink.isConnected || !view.dom.contains(currentLink)) {
            hide();
          } else {
            show(currentLink);
          }
        },
        destroy() {
          hide();
          editorView.dom.removeEventListener('mouseover', onMouseOver);
          editorView.dom.removeEventListener('mouseout', onMouseOut);
          editorView.dom.removeEventListener('mousedown', hide);
          editorView.dom.removeEventListener('keydown', hide);
          window.removeEventListener('scroll', onScroll, true);
        },
      };
    },
  });
}

export const LinkOpener = Extension.create({
  name: 'linkOpener',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handleDOMEvents: {
            // Every Ctrl/Cmd+mousedown in a note is ours: ProseMirror would select the whole
            // enclosing block (its modifier-click node selection: a paragraph, heading, list
            // item, cell or quote), and the next keystroke would replace it. Taking the event
            // here leaves the selection exactly as it was; on a link, the click then opens it.
            mousedown(_view, event) {
              if (event.button !== 0 || !(event.ctrlKey || event.metaKey)) return false;
              event.preventDefault();
              return true;
            },
            click(view, event) {
              const a = (event.target as Element | null)?.closest?.('a[href]');
              if (!a || !view.dom.contains(a)) return false;
              event.preventDefault(); // never let the browser follow it by itself
              const open = !view.editable || event.ctrlKey || event.metaKey;
              const href = a.getAttribute('href') ?? '';
              if (open && SAFE.test(href.trim())) window.open(href, '_blank', 'noopener,noreferrer');
              return open;
            },
          },
        },
      }),
      linkHoverPlugin(),
    ];
  },
});
