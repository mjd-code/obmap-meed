import {
  Decoration,
  DecorationSet,
  EditorView,
  ViewPlugin,
  ViewUpdate,
  WidgetType,
} from "@codemirror/view";
import { RangeSetBuilder } from "@codemirror/state";
import { translate } from "@/global/i18n";
import { getPreferencesSnapshot } from "@/global/i18n/preferencesBridge";

const WIKILINK = /!?\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/g;
const TAG = /(^|\s)(#[\w/-]+)/g;

export interface LinkHandlers {
  onWikilinkClick?: (target: string) => void;
  onTagClick?: (tag: string) => void;
}

class WikilinkOpenChipWidget extends WidgetType {
  constructor(
    readonly target: string,
    readonly onOpen?: (target: string) => void,
  ) {
    super();
  }

  eq(other: WikilinkOpenChipWidget) {
    return other.target === this.target;
  }

  toDOM(): HTMLElement {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cm-wikilink-open-chip";
    btn.setAttribute("data-testid", "cm-wikilink-open-chip");
    const label = translate("editor.wikilinkOpenChip", getPreferencesSnapshot().locale);
    btn.textContent = `${label} ↗`;
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onOpen?.(this.target);
    });
    return btn;
  }

  ignoreEvent() {
    return true;
  }
}

/** Highlights `[[wikilinks]]` and `#tags`, makes them Ctrl/Cmd+clickable, and shows a 1-tap Open chip when cursor is inside. */
export function wikilinkExtension(handlers: LinkHandlers) {
  const plugin = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = this.build(view);
      }

      update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged || update.selectionSet) {
          this.decorations = this.build(update.view);
        }
      }

      build(view: EditorView): DecorationSet {
        const builder = new RangeSetBuilder<Decoration>();
        const sel = view.state.selection.main;

        for (const { from, to } of view.visibleRanges) {
          const text = view.state.sliceDoc(from, to);
          const marks: Array<{ from: number; to: number; deco: Decoration }> = [];

          WIKILINK.lastIndex = 0;
          let m: RegExpExecArray | null;
          while ((m = WIKILINK.exec(text))) {
            const mFrom = from + m.index;
            const mTo = mFrom + m[0].length;
            const target = m[1].trim();
            marks.push({
              from: mFrom,
              to: mTo,
              deco: Decoration.mark({
                class: "cm-md-wikilink",
                attributes: { "data-wikilink": target },
              }),
            });

            const cursorInside = sel.from >= mFrom && sel.to <= mTo;
            if (cursorInside && handlers.onWikilinkClick) {
              marks.push({
                from: mTo,
                to: mTo,
                deco: Decoration.widget({
                  widget: new WikilinkOpenChipWidget(target, handlers.onWikilinkClick),
                  side: 1,
                }),
              });
            }
          }

          TAG.lastIndex = 0;
          while ((m = TAG.exec(text))) {
            const start = from + m.index + m[1].length;
            marks.push({
              from: start,
              to: start + m[2].length,
              deco: Decoration.mark({
                class: "cm-md-tag",
                attributes: { "data-tag": m[2].slice(1) },
              }),
            });
          }

          marks.sort((a, b) => a.from - b.from || a.to - b.to);
          let last = -1;
          for (const mark of marks) {
            if (mark.from < last) continue;
            builder.add(mark.from, mark.to, mark.deco);
            last = mark.to;
          }
        }
        return builder.finish();
      }
    },
    { decorations: (v) => v.decorations }
  );

  const clickHandler = EditorView.domEventHandlers({
    mousedown(event) {
      const target = event.target as HTMLElement;
      if (!(event.metaKey || event.ctrlKey)) return false;

      const link = target.closest("[data-wikilink]") as HTMLElement | null;
      if (link && handlers.onWikilinkClick) {
        event.preventDefault();
        handlers.onWikilinkClick(link.getAttribute("data-wikilink") || "");
        return true;
      }

      const tag = target.closest("[data-tag]") as HTMLElement | null;
      if (tag && handlers.onTagClick) {
        event.preventDefault();
        handlers.onTagClick(tag.getAttribute("data-tag") || "");
        return true;
      }
      return false;
    },
  });

  return [plugin, clickHandler];
}
