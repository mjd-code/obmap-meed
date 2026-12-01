import { StateField, EditorState } from "@codemirror/state";
import {
  parseFrontmatter,
  splitDocument,
  writeRawFrontmatter,
  replaceBody,
  writeFrontmatter,
  countWords,
  type FrontmatterInfo,
} from "@/global/utils/frontmatter";

export {
  parseFrontmatter,
  splitDocument,
  writeRawFrontmatter,
  replaceBody,
  writeFrontmatter,
  countWords,
  type FrontmatterInfo,
};

export const frontmatterField = StateField.define<FrontmatterInfo>({
  create: (state: EditorState) => parseFrontmatter(state.doc.toString()),
  update: (value, tr) =>
    tr.docChanged ? parseFrontmatter(tr.newDoc.toString()) : value,
});

export const wordCountField = StateField.define<number>({
  create: (state) => countWords(state.doc.toString()),
  update: (value, tr) =>
    tr.docChanged ? countWords(tr.newDoc.toString()) : value,
});
