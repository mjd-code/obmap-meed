import { createRoot, type Root } from "react-dom/client";
import React from "react";
import { WidgetType, EditorView, Decoration, type DecorationSet } from "@codemirror/view";
import { StateField, RangeSetBuilder, EditorState, Facet } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";
import { InteractiveTable } from "@/domains/editor/components/EditorInteractiveTable";

export interface TablePreviewContext {
  definitionsMap?: Map<string, string>;
  onWikilinkClick?: (target: string) => void;
  onTagClick?: (tag: string) => void;
}

export type TablePreviewContextGetter = () => TablePreviewContext;

export const tablePreviewContextFacet = Facet.define<
  TablePreviewContextGetter,
  TablePreviewContextGetter
>({
  combine: (values) => values[values.length - 1] ?? (() => ({})),
});

interface HostedTableState {
  root: Root;
  ro: ResizeObserver | null;
  view: EditorView;
  rawMarkdown: string;
  fallbackFrom: number;
  fallbackTo: number;
  unmounted: boolean;
}

type HostedTableElement = HTMLDivElement & {
  __sidraTableState?: HostedTableState;
};

function renderHostedTable(host: HostedTableElement): void {
  const st = host.__sidraTableState;
  if (!st || st.unmounted) return;

  const getCtx = st.view.state.facet(tablePreviewContextFacet);
  const ctx = getCtx?.() ?? {};

  const handleChange = (newMarkdown: string) => {
    if (st.unmounted) return;
    let from = st.fallbackFrom;
    let to = st.fallbackTo;
    try {
      const domPos = st.view.posAtDOM(host);
      const tree = syntaxTree(st.view.state);
      let tableNode = tree.resolveInner(domPos, 1);
      while (tableNode && tableNode.name !== "Table" && tableNode.parent) {
        tableNode = tableNode.parent;
      }
      if (tableNode && tableNode.name === "Table") {
        from = tableNode.from;
        to = tableNode.to;
      }
    } catch {
      // Fallback to last known widget bounds when DOM pos lookup is mid-update
    }

    const clampedTo = Math.min(to, st.view.state.doc.length);
    const clampedFrom = Math.min(from, clampedTo);
    if (newMarkdown === st.view.state.sliceDoc(clampedFrom, clampedTo)) return;

    st.rawMarkdown = newMarkdown;
    st.view.dispatch({
      changes: { from: clampedFrom, to: clampedTo, insert: newMarkdown },
    });
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => st.view.requestMeasure());
    }
  };

  st.root.render(
    React.createElement(InteractiveTable, {
      initialMarkdown: st.rawMarkdown,
      readOnly: false,
      onChange: handleChange,
      definitionsMap: ctx.definitionsMap,
      onWikilinkClick: ctx.onWikilinkClick,
      onTagClick: ctx.onTagClick,
      className: "my-0",
    }),
  );
}

class ObsidianTableWidget extends WidgetType {
  constructor(
    readonly rawMarkdown: string,
    readonly from: number,
    readonly to: number,
  ) {
    super();
  }

  eq(other: ObsidianTableWidget): boolean {
    return (
      other.rawMarkdown === this.rawMarkdown &&
      other.from === this.from &&
      other.to === this.to
    );
  }

  get estimatedHeight(): number {
    const lineCount = (this.rawMarkdown.match(/\n/g) || []).length + 1;
    return 96 + lineCount * 36;
  }

  toDOM(view: EditorView): HTMLElement {
    const host = document.createElement("div") as HostedTableElement;
    host.className =
      "cm-table-widget-container py-2 w-full max-w-full not-prose relative box-border";
    host.style.contain = "inline-size";

    const root = createRoot(host);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(() => view.requestMeasure());
        }
      });
      ro.observe(host);
    }

    host.__sidraTableState = {
      root,
      ro,
      view,
      rawMarkdown: this.rawMarkdown,
      fallbackFrom: this.from,
      fallbackTo: this.to,
      unmounted: false,
    };

    renderHostedTable(host);
    return host;
  }

  updateDOM(dom: HTMLElement, view: EditorView): boolean {
    const host = dom as HostedTableElement;
    const st = host.__sidraTableState;
    if (!st || st.unmounted) return false;
    st.view = view;
    st.rawMarkdown = this.rawMarkdown;
    st.fallbackFrom = this.from;
    st.fallbackTo = this.to;
    renderHostedTable(host);
    return true;
  }

  destroy(dom: HTMLElement): void {
    const host = dom as HostedTableElement;
    const st = host.__sidraTableState;
    if (!st || st.unmounted) return;
    st.unmounted = true;
    st.ro?.disconnect();
    queueMicrotask(() => {
      st.root.unmount();
    });
  }

  ignoreEvent(): boolean {
    return true;
  }
}

function buildTableDecorations(state: EditorState): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();

  syntaxTree(state).iterate({
    from: 0,
    to: state.doc.length,
    enter: (node) => {
      if (node.name === "Table") {
        const rawMarkdown = state.sliceDoc(node.from, node.to);
        builder.add(
          node.from,
          node.to,
          Decoration.replace({
            widget: new ObsidianTableWidget(rawMarkdown, node.from, node.to),
            block: true,
          }),
        );
        return false;
      }
    },
  });

  return builder.finish();
}

export const tableLivePreviewField = StateField.define<DecorationSet>({
  create(state) {
    return buildTableDecorations(state);
  },
  update(decorations, tr) {
    if (tr.docChanged) {
      return buildTableDecorations(tr.state);
    }
    return decorations.map(tr.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

export function tableLivePreviewPlugin(getContext?: TablePreviewContextGetter) {
  return getContext
    ? [tablePreviewContextFacet.of(getContext), tableLivePreviewField]
    : [tableLivePreviewField];
}
