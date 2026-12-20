import {Extension, Mark, Node as TiptapNode, mergeAttributes, type NodeViewRenderer} from '@tiptap/core';
import Highlight from '@tiptap/extension-highlight';
import {TableKit} from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import {Color, FontSize, LineHeight, TextStyle} from '@tiptap/extension-text-style';
import type {Node as ProseMirrorNode} from '@tiptap/pm/model';
import {NodeSelection, Plugin, PluginKey, type EditorState, type Transaction} from '@tiptap/pm/state';
import {Decoration, DecorationSet} from '@tiptap/pm/view';
import {decodeMenstrualHistoryPayload, renderMenstrualHistoryHtml} from './menstrual-history';
import {
  DEFAULT_PERIODONTAL_CONTENT_WIDTH_MM,
  decodePeriodontalChartPayload,
  renderPeriodontalChartHtml
} from './periodontal-chart';
import {
  createProtectedImportHtml,
  type DocumentProtectedSourceKind,
  type ProtectedImportHtmlOptions
} from './document-protected-content';
import {DOCUMENT_FIELD_NODE, DocumentFieldNode} from './document-field-node';
import {
  DOCUMENT_TEXT_BOX_CONTENT_STYLE,
  DOCUMENT_TEXT_BOX_FIELD_NODE,
  DOCUMENT_TEXT_BOX_HINT,
  DOCUMENT_TEXT_BOX_OUTER_STYLE
} from './document-text-box';

type DocumentChoiceAttributes = {
  checked?: boolean;
};

export type DocumentImageAttributes = {
  src: string;
  alt?: string;
  width?: number;
  height?: number;
  kind?: string;
  content?: string;
  format?: string;
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    documentCheckbox: {
      insertDocumentCheckbox: (attributes?: DocumentChoiceAttributes) => ReturnType;
      toggleDocumentCheckboxAt: (position: number) => ReturnType;
    };
    documentRadio: {
      insertDocumentRadio: () => ReturnType;
      selectDocumentRadioAt: (position: number) => ReturnType;
    };
    documentImage: {
      insertDocumentImage: (attributes: DocumentImageAttributes) => ReturnType;
    };
    documentProtectedContent: {
      insertDocumentProtectedContent: (html: string, options: ProtectedImportHtmlOptions) => ReturnType;
    };
  }
}

type DocumentChoiceKind = 'checkbox' | 'radio';

const DOCUMENT_CHOICE_STYLE = [
  'display: inline-block',
  'width: 1em',
  'height: 1em',
  'margin: 0 0.18em',
  'color: #1f2937',
  'font-size: 1.05em',
  'line-height: 1',
  'text-align: center',
  'vertical-align: -0.08em'
].join('; ');

function choiceSymbol(kind: DocumentChoiceKind, checked: boolean) {
  if (kind === 'checkbox') return checked ? '☑' : '☐';
  return checked ? '◉' : '○';
}

function choiceHtmlAttributes(kind: DocumentChoiceKind, checked: boolean) {
  const name = kind === 'checkbox' ? '复选框' : '单选框';
  return {
    [`data-document-${kind}`]: 'true',
    'data-checked': checked ? 'true' : 'false',
    'aria-checked': checked ? 'true' : 'false',
    'aria-label': `${checked ? '已选中' : '未选中'}${name}`,
    role: kind,
    class: `document-inline-${kind}`,
    contenteditable: 'false',
    style: DOCUMENT_CHOICE_STYLE
  };
}

function updateChoiceDom(dom: HTMLSpanElement, kind: DocumentChoiceKind, checked: boolean) {
  for (const [name, value] of Object.entries(choiceHtmlAttributes(kind, checked))) dom.setAttribute(name, value);
  dom.tabIndex = 0;
  dom.textContent = choiceSymbol(kind, checked);
}

function documentChoiceNodeView(kind: DocumentChoiceKind): NodeViewRenderer {
  return ({node, editor, getPos}) => {
    let currentNode = node;
    const dom = document.createElement('span');
    updateChoiceDom(dom, kind, Boolean(currentNode.attrs.checked));

    const activate = () => {
      if (!editor.isEditable || typeof getPos !== 'function') return;
      const position = getPos();
      if (typeof position !== 'number') return;
      if (kind === 'checkbox') editor.commands.toggleDocumentCheckboxAt(position);
      else editor.commands.selectDocumentRadioAt(position);
      editor.commands.focus(undefined, {scrollIntoView: false});
    };
    const onClick = (event: MouseEvent) => {
      event.preventDefault();
      activate();
    };
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== ' ' && event.key !== 'Enter') return;
      event.preventDefault();
      activate();
    };
    dom.addEventListener('click', onClick);
    dom.addEventListener('keydown', onKeydown);

    return {
      dom,
      update(updatedNode) {
        if (updatedNode.type !== currentNode.type) return false;
        currentNode = updatedNode;
        updateChoiceDom(dom, kind, Boolean(currentNode.attrs.checked));
        return true;
      },
      stopEvent: event => event.target === dom,
      ignoreMutation: () => true,
      destroy() {
        dom.removeEventListener('click', onClick);
        dom.removeEventListener('keydown', onKeydown);
      }
    };
  };
}

function parseChoiceChecked(element: HTMLElement) {
  return element.getAttribute('data-checked') === 'true' || element.getAttribute('aria-checked') === 'true';
}

function positiveImageDimension(value: unknown) {
  const dimension = Number(value);
  return Number.isFinite(dimension) && dimension > 0 ? Math.round(dimension) : undefined;
}

function parsedDataAttribute(element: HTMLElement, name: string) {
  return element.hasAttribute(name) ? element.getAttribute(name) : null;
}

function renderedDataAttribute(name: string, value: unknown) {
  return value === null || value === undefined ? {} : {[name]: String(value)};
}

function templateControlIdExtensionAttribute() {
  return {
    default: null,
    parseHTML: (element: HTMLElement) => parsedDataAttribute(element, TEMPLATE_CONTROL_ID_ATTRIBUTE),
    renderHTML: (attributes: Record<string, unknown>) => renderedDataAttribute(
      TEMPLATE_CONTROL_ID_ATTRIBUTE,
      attributes.templateControlId
    )
  };
}

const DOCUMENT_PROTECTED_NODE = 'documentProtectedBlock';
const DOCUMENT_PROTECTED_INLINE_NODE = 'documentProtectedInline';
const DOCUMENT_PROTECTED_NOTE_NODE = 'documentProtectedNote';
const DOCUMENT_CHECKBOX_NODE = 'documentCheckbox';
const DOCUMENT_RADIO_NODE = 'documentRadio';
const FILLABLE_UNDERLINE_MARK = 'fillableUnderline';
const TEMPLATE_CONTROL_ID_ATTRIBUTE = 'data-document-template-control-id';
const protectedContentGuardKey = new PluginKey('documentProtectedContentGuard');
const protectedContentSelectionKey = new PluginKey('documentProtectedContentSelection');

type DocumentFormattingExtensionOptions = {
  preserveTemplateStructure?: boolean;
  protectTemplateFields?: boolean;
};

type ProtectedNodeSnapshot = {
  id: string;
  kind: 'content' | 'note';
  node?: ProseMirrorNode;
  parentShell?: string;
  shell?: string;
};

const templateSkeletonAttributeNames = [
  'composedTemplate', 'documentContentSlot', 'documentEditable', 'htmlClass', 'htmlId', 'htmlStyle',
  'templateFixedField', 'templateRoot', 'tag'
] as const;

function parentStructureShell(parent: ProseMirrorNode | null) {
  if (!parent) return '';
  const attrs: Record<string, unknown> = {};
  templateSkeletonAttributeNames.forEach(name => {
    const value = parent.attrs[name];
    if (value !== undefined && value !== null && value !== '') attrs[name] = value;
  });
  return JSON.stringify({type: parent.type.name, attrs});
}

function normalizedTemplateControlId(value: unknown) {
  return String(value || '').trim();
}

function fillableUnderlineControlMark(node: ProseMirrorNode) {
  return node.marks.find(mark => (
    mark.type.name === FILLABLE_UNDERLINE_MARK
    && normalizedTemplateControlId(mark.attrs.templateControlId)
  ));
}

function templateChoiceControlId(node: ProseMirrorNode | null | undefined) {
  if (node?.type.name !== DOCUMENT_CHECKBOX_NODE && node?.type.name !== DOCUMENT_RADIO_NODE) return '';
  return normalizedTemplateControlId(node.attrs.templateControlId);
}

function fixedTemplateChoiceShell(node: ProseMirrorNode, controlId: string) {
  const attrs = {...node.attrs};
  delete attrs.checked;
  return {type: node.type.name, controlId, attrs};
}

function fixedTemplateFillableShell(node: ProseMirrorNode, controlId: string) {
  return {
    type: FILLABLE_UNDERLINE_MARK,
    controlId,
    marks: node.marks.map(mark => mark.toJSON())
  };
}

function fixedTemplateNodeShell(node: ProseMirrorNode): Record<string, unknown> {
  if (node.type.name === DOCUMENT_FIELD_NODE) {
    return {type: node.type.name, fieldKey: String(node.attrs.fieldKey || '')};
  }
  const choiceControlId = templateChoiceControlId(node);
  if (choiceControlId) return fixedTemplateChoiceShell(node, choiceControlId);
  const fillableControlMark = node.isText ? fillableUnderlineControlMark(node) : undefined;
  if (fillableControlMark) {
    return fixedTemplateFillableShell(node, normalizedTemplateControlId(fillableControlMark.attrs.templateControlId));
  }
  const attrs = {...node.attrs};
  if (node.type.name === DOCUMENT_TEXT_BOX_FIELD_NODE
    || node.type.name === DOCUMENT_PROTECTED_NOTE_NODE
    || String(node.attrs.documentEditable || '') === 'true'
    || String(node.attrs.documentContentSlot || '') === 'true') {
    return {type: node.type.name, attrs};
  }
  if (node.isText) return node.toJSON();
  const content: Record<string, unknown>[] = [];
  node.forEach(child => content.push(fixedTemplateNodeShell(child)));
  return {type: node.type.name, attrs, content};
}

function protectedNodeSnapshots(documentNode: ProseMirrorNode, protectTemplateFields = false) {
  const snapshots: ProtectedNodeSnapshot[] = [];
  documentNode.descendants((node, _position, parent) => {
    if (node.type.name === DOCUMENT_PROTECTED_NODE || node.type.name === DOCUMENT_PROTECTED_INLINE_NODE) {
      snapshots.push({
        id: `protected:${String(node.attrs.protectedId || '')}`,
        kind: 'content',
        node,
        parentShell: parentStructureShell(parent)
      });
      return false;
    }
    if (node.type.name === DOCUMENT_PROTECTED_NOTE_NODE) {
      snapshots.push({
        id: `note:${String(node.attrs.protectedId || '')}`,
        kind: 'note',
        parentShell: parentStructureShell(parent),
        shell: JSON.stringify({protectedId: node.attrs.protectedId || '', sourceKind: node.attrs.sourceKind || 'other'})
      });
      return false;
    }
    const fixedField = protectTemplateFields ? String(node.attrs.templateFixedField || '') : '';
    if (fixedField) snapshots.push({
      id: `template:${fixedField}`,
      kind: 'content',
      parentShell: parentStructureShell(parent),
      shell: JSON.stringify(fixedTemplateNodeShell(node))
    });
    return true;
  });
  return snapshots;
}

function templateSkeletonNode(node: ProseMirrorNode, root = false, inEditable = false): Record<string, unknown> | undefined {
  if (node.type.name === DOCUMENT_PROTECTED_NODE || node.type.name === DOCUMENT_PROTECTED_INLINE_NODE) {
    if (node.attrs.protection !== 'template') return undefined;
    return {type: node.type.name, protectedId: String(node.attrs.protectedId || '')};
  }
  if (node.type.name === DOCUMENT_TEXT_BOX_FIELD_NODE) {
    return {type: node.type.name, placeholder: String(node.attrs.placeholder || DOCUMENT_TEXT_BOX_HINT)};
  }
  if (node.type.name === DOCUMENT_FIELD_NODE) {
    return inEditable ? undefined : {type: node.type.name, fieldKey: String(node.attrs.fieldKey || '')};
  }
  const choiceControlId = templateChoiceControlId(node);
  if (choiceControlId) return {type: node.type.name, controlId: choiceControlId};
  const fillableControlMark = node.isText ? fillableUnderlineControlMark(node) : undefined;
  if (fillableControlMark) {
    return {
      type: FILLABLE_UNDERLINE_MARK,
      controlId: normalizedTemplateControlId(fillableControlMark.attrs.templateControlId)
    };
  }
  if (node.type.name === DOCUMENT_PROTECTED_NOTE_NODE) return undefined;

  const attrs: Record<string, unknown> = {};
  templateSkeletonAttributeNames.forEach(name => {
    const value = node.attrs[name];
    if (value !== undefined && value !== null && value !== '') attrs[name] = value;
  });
  const childInEditable = inEditable
    || String(node.attrs.documentEditable || '') === 'true'
    || String(node.attrs.documentContentSlot || '') === 'true';
  const children: Record<string, unknown>[] = [];
  node.forEach(child => {
    const snapshot = templateSkeletonNode(child, false, childInEditable);
    if (!snapshot) return;
    const previous = children[children.length - 1];
    if (snapshot.type === FILLABLE_UNDERLINE_MARK
      && previous?.type === FILLABLE_UNDERLINE_MARK
      && snapshot.controlId === previous.controlId) return;
    children.push(snapshot);
  });
  if (!root && !Object.keys(attrs).length && !children.length) return undefined;
  return {type: node.type.name, attrs, children};
}

function templateSkeleton(documentNode: ProseMirrorNode) {
  const composedRoots: Record<string, unknown>[] = [];
  documentNode.forEach(node => {
    if (!String(node.attrs.composedTemplate || '').trim() && !String(node.attrs.templateRoot || '').trim()) return;
    const snapshot = templateSkeletonNode(node, true);
    if (snapshot) composedRoots.push(snapshot);
  });
  return JSON.stringify(composedRoots.length ? composedRoots : templateSkeletonNode(documentNode, true));
}

function protectedImportNotesAreValid(node: ProseMirrorNode): boolean {
  const children: ProseMirrorNode[] = [];
  node.forEach(child => children.push(child));
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]!;
    if (child.type.name === DOCUMENT_PROTECTED_NODE && child.attrs.protection === 'import') {
      const note = children[index + 1];
      if (note?.type.name !== DOCUMENT_PROTECTED_NOTE_NODE || note.attrs.protectedId !== child.attrs.protectedId) return false;
    }
    if (child.type.name === DOCUMENT_PROTECTED_NOTE_NODE) {
      const protectedBlock = children[index - 1];
      if (protectedBlock?.type.name !== DOCUMENT_PROTECTED_NODE || protectedBlock.attrs.protectedId !== child.attrs.protectedId) return false;
    }
    if (child.type.name !== DOCUMENT_PROTECTED_NODE && !protectedImportNotesAreValid(child)) return false;
  }
  return true;
}

function composedTemplateEnd(documentNode: ProseMirrorNode) {
  let boundary = -1;
  documentNode.forEach((node, offset) => {
    if (boundary >= 0) return;
    if (String(node.attrs.composedTemplate || '').trim() || String(node.attrs.templateRoot || '').trim()) {
      boundary = offset + node.nodeSize;
    }
  });
  return boundary;
}

function templateFillableOwnerAt(documentNode: ProseMirrorNode, position: number) {
  const clampedPosition = Math.max(0, Math.min(position, documentNode.content.size));
  const directNode = documentNode.nodeAt(clampedPosition);
  if (directNode?.isText) {
    const directMark = fillableUnderlineControlMark(directNode);
    const directControlId = normalizedTemplateControlId(directMark?.attrs.templateControlId);
    return directControlId ? `fillable:${directControlId}` : '';
  }
  const resolved = documentNode.resolve(clampedPosition);
  const candidates = [
    ...resolved.marks(),
    ...(resolved.nodeAfter?.marks || []),
    ...(resolved.nodeBefore?.marks || [])
  ];
  const mark = candidates.find(candidate => (
    candidate.type.name === FILLABLE_UNDERLINE_MARK
    && normalizedTemplateControlId(candidate.attrs.templateControlId)
  ));
  const controlId = normalizedTemplateControlId(mark?.attrs.templateControlId);
  return controlId ? `fillable:${controlId}` : '';
}

function templateChoiceOwnerAt(documentNode: ProseMirrorNode, position: number) {
  const node = documentNode.nodeAt(Math.max(0, Math.min(position, documentNode.content.size)));
  const controlId = templateChoiceControlId(node);
  return controlId ? `choice:${controlId}` : '';
}

function clinicalEditOwnerAt(documentNode: ProseMirrorNode, position: number) {
  const clamped = Math.max(0, Math.min(position, documentNode.content.size));
  const direct = documentNode.nodeAt(clamped);
  if (direct?.type.name === DOCUMENT_FIELD_NODE) {
    // Template-embedded fields are backfilled in place (own owner, even
    // inside a protected block); clinically inserted fields belong to the
    // surrounding editable region so insert/delete stay ordinary edits.
    const resolvedField = documentNode.resolve(clamped);
    for (let depth = resolvedField.depth; depth >= 1; depth -= 1) {
      const ancestor = resolvedField.node(depth);
      if (String(ancestor.attrs.documentEditable || '') === 'true'
        || String(ancestor.attrs.documentContentSlot || '') === 'true') {
        return `editable:${resolvedField.before(depth)}`;
      }
      if (ancestor.type.name === DOCUMENT_PROTECTED_NODE
        || ancestor.type.name === DOCUMENT_PROTECTED_INLINE_NODE
        || String(ancestor.attrs.composedTemplate || '').trim()
        || String(ancestor.attrs.templateRoot || '').trim()) {
        return `field:${String(direct.attrs.fieldKey || '')}`;
      }
    }
    return `field:${String(direct.attrs.fieldKey || '')}`;
  }
  const templateControlOwner = templateChoiceOwnerAt(documentNode, position)
    || templateFillableOwnerAt(documentNode, position);
  if (templateControlOwner) return templateControlOwner;
  const resolved = documentNode.resolve(Math.max(0, Math.min(position, documentNode.content.size)));
  for (let depth = resolved.depth; depth >= 1; depth -= 1) {
    const node = resolved.node(depth);
    const nodePosition = resolved.before(depth);
    if (node.type.name === DOCUMENT_PROTECTED_NODE || node.type.name === DOCUMENT_PROTECTED_INLINE_NODE) return undefined;
    if (node.type.name === DOCUMENT_PROTECTED_NOTE_NODE) return `note:${nodePosition}`;
    if (node.type.name === DOCUMENT_TEXT_BOX_FIELD_NODE) return `textbox:${nodePosition}`;
    if (String(node.attrs.documentEditable || '') === 'true' || String(node.attrs.documentContentSlot || '') === 'true') {
      return `editable:${nodePosition}`;
    }
    if (String(node.attrs.composedTemplate || '').trim() || String(node.attrs.templateRoot || '').trim()) return undefined;
  }

  const templateEnd = composedTemplateEnd(documentNode);
  if (templateEnd < 0) return 'document';
  return position >= templateEnd ? 'template-tail' : undefined;
}

export function documentPositionIsClinicalEditable(documentNode: ProseMirrorNode, position: number) {
  return Boolean(clinicalEditOwnerAt(documentNode, position));
}

export function documentSelectionIsClinicalEditable(documentNode: ProseMirrorNode, from: number, to: number) {
  const start = Math.max(0, Math.min(from, to, documentNode.content.size));
  const end = Math.max(start, Math.min(Math.max(from, to), documentNode.content.size));
  const startOwner = clinicalEditOwnerAt(documentNode, start);
  const endOwner = clinicalEditOwnerAt(documentNode, end > start ? end - 1 : start);
  return Boolean(startOwner && startOwner === endOwner);
}

function clinicalTransactionOwnersAreCompatible(startOwner: string | undefined, endOwner: string | undefined) {
  if (!startOwner || !endOwner) return false;
  if (startOwner === endOwner) return true;
  return startOwner.startsWith('choice:') && endOwner.startsWith('choice:');
}

function templateTransactionChangesStayEditable(transaction: Transaction, state: EditorState) {
  const start = state.doc.content.findDiffStart(transaction.doc.content);
  if (start === null) return true;
  const end = state.doc.content.findDiffEnd(transaction.doc.content);
  const oldEnd = end?.a ?? start;
  const newEnd = end?.b ?? start;
  const oldStartOwner = clinicalEditOwnerAt(state.doc, start);
  const oldEndOwner = clinicalEditOwnerAt(state.doc, oldEnd > start ? oldEnd - 1 : start);
  const newStartOwner = clinicalEditOwnerAt(transaction.doc, start);
  const newEndOwner = clinicalEditOwnerAt(transaction.doc, newEnd > start ? newEnd - 1 : start);
  return clinicalTransactionOwnersAreCompatible(oldStartOwner, oldEndOwner)
    && clinicalTransactionOwnersAreCompatible(newStartOwner, newEndOwner)
    && oldStartOwner === newStartOwner
    && oldEndOwner === newEndOwner;
}

function protectedCompareKey(node: ProseMirrorNode): string {
  const normalize = (value: unknown): unknown => {
    if (!value || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(normalize);
    const row = {...(value as Record<string, unknown>)};
    if (row.type === DOCUMENT_FIELD_NODE && row.attrs && typeof row.attrs === 'object') {
      const attrs = {...(row.attrs as Record<string, unknown>)};
      delete attrs.display;
      delete attrs.label;
      delete attrs.fieldType;
      row.attrs = attrs;
    }
    if (Array.isArray(row.content)) row.content = row.content.map(normalize);
    return row;
  };
  return JSON.stringify(normalize(node.toJSON()));
}

export function documentTransactionPreservesProtectedContent(
  transaction: Transaction,
  state: EditorState,
  protectTemplateFields = false
) {
  if (!transaction.docChanged || transaction.getMeta('preventUpdate') === true) return true;
  if (protectTemplateFields && !templateTransactionChangesStayEditable(transaction, state)) return false;
  const previous = protectedNodeSnapshots(state.doc, protectTemplateFields);
  const protectedIds = new Set(previous.map(entry => entry.id));
  const next = protectedNodeSnapshots(transaction.doc, protectTemplateFields).filter(entry => protectedIds.has(entry.id));
  if (next.length !== previous.length) return false;
  const protectedContentMatches = previous.every((entry, index) => {
    const nextEntry = next[index];
    if (!nextEntry || entry.id !== nextEntry.id || entry.kind !== nextEntry.kind) return false;
    if (entry.parentShell !== nextEntry.parentShell || entry.shell !== nextEntry.shell) return false;
    if (entry.kind === 'note' || entry.shell) return true;
    return Boolean(entry.node && nextEntry.node
      && protectedCompareKey(entry.node) === protectedCompareKey(nextEntry.node));
  });
  if (!protectedContentMatches) return false;
  if (protectTemplateFields && templateSkeleton(state.doc) !== templateSkeleton(transaction.doc)) return false;
  return protectedImportNotesAreValid(transaction.doc);
}

function protectedTemplateField(node: ProseMirrorNode | null | undefined) {
  return Boolean(node?.attrs.templateFixedField);
}

function selectionTouchesProtectedContent(
  state: EditorState,
  direction: 'backward' | 'forward',
  protectTemplateFields = false
) {
  const {selection} = state;
  if (selection instanceof NodeSelection && (
    selection.node.type.name === DOCUMENT_PROTECTED_NODE
    || selection.node.type.name === DOCUMENT_PROTECTED_INLINE_NODE
    || (protectTemplateFields && protectedTemplateField(selection.node))
  )) return true;
  if (!selection.empty) {
    let touchesProtected = false;
    state.doc.nodesBetween(selection.from, selection.to, node => {
      if (node.type.name === DOCUMENT_PROTECTED_NODE || node.type.name === DOCUMENT_PROTECTED_INLINE_NODE || (protectTemplateFields && protectedTemplateField(node))) {
        touchesProtected = true;
        return false;
      }
      return true;
    });
    return touchesProtected;
  }
  const adjacent = direction === 'backward' ? selection.$from.nodeBefore : selection.$from.nodeAfter;
  return adjacent?.type.name === DOCUMENT_PROTECTED_NODE
    || adjacent?.type.name === DOCUMENT_PROTECTED_INLINE_NODE
    || (protectTemplateFields && protectedTemplateField(adjacent));
}

function parsedHtmlAttribute(element: HTMLElement, name: string) {
  return element.getAttribute(name);
}

function renderedHtmlAttribute(name: string, value: unknown) {
  const normalized = String(value ?? '').trim();
  return normalized ? {[name]: normalized} : {};
}

const templateStructureAttributes = {
  templateFixedField: {
    default: null,
    parseHTML: (element: HTMLElement) => parsedHtmlAttribute(element, 'data-template-fixed-field'),
    renderHTML: (attributes: Record<string, unknown>) => renderedHtmlAttribute(
      'data-template-fixed-field',
      attributes.templateFixedField
    )
  },
  documentEditable: {
    default: null,
    parseHTML: (element: HTMLElement) => parsedHtmlAttribute(element, 'data-document-editable'),
    renderHTML: (attributes: Record<string, unknown>) => renderedHtmlAttribute(
      'data-document-editable',
      attributes.documentEditable
    )
  },
  documentContentSlot: {
    default: null,
    parseHTML: (element: HTMLElement) => parsedHtmlAttribute(element, 'data-document-content-slot'),
    renderHTML: (attributes: Record<string, unknown>) => renderedHtmlAttribute(
      'data-document-content-slot',
      attributes.documentContentSlot
    )
  },
  documentHeaderContent: {
    default: null,
    parseHTML: (element: HTMLElement) => parsedHtmlAttribute(element, 'data-document-header-content'),
    renderHTML: (attributes: Record<string, unknown>) => renderedHtmlAttribute(
      'data-document-header-content',
      attributes.documentHeaderContent
    )
  },
  documentFooterContent: {
    default: null,
    parseHTML: (element: HTMLElement) => parsedHtmlAttribute(element, 'data-document-footer-content'),
    renderHTML: (attributes: Record<string, unknown>) => renderedHtmlAttribute(
      'data-document-footer-content',
      attributes.documentFooterContent
    )
  },
  htmlClass: {
    default: null,
    parseHTML: (element: HTMLElement) => parsedHtmlAttribute(element, 'class'),
    renderHTML: (attributes: Record<string, unknown>) => renderedHtmlAttribute('class', attributes.htmlClass)
  },
  htmlStyle: {
    default: null,
    parseHTML: (element: HTMLElement) => parsedHtmlAttribute(element, 'style'),
    renderHTML: (attributes: Record<string, unknown>) => renderedHtmlAttribute('style', attributes.htmlStyle)
  },
  htmlId: {
    default: null,
    parseHTML: (element: HTMLElement) => parsedHtmlAttribute(element, 'id'),
    renderHTML: (attributes: Record<string, unknown>) => renderedHtmlAttribute('id', attributes.htmlId)
  }
};

export const DocumentTemplateStructureAttributes = Extension.create({
  name: 'documentTemplateStructureAttributes',

  addGlobalAttributes() {
    return [{
      types: [
        'blockquote', 'bulletList', 'heading', 'horizontalRule', 'listItem', 'orderedList', 'paragraph',
        'table', 'tableCell', 'tableHeader', 'tableRow'
      ],
      attributes: templateStructureAttributes
    }];
  }
});

const templateContainerTags = ['article', 'div', 'footer', 'header', 'main', 'section'] as const;

export const DocumentTemplateContainerNode = TiptapNode.create({
  name: 'documentTemplateContainer',
  group: 'block',
  content: 'block*',
  defining: true,
  isolating: false,

  addAttributes() {
    return {
      tag: {default: 'div', rendered: false},
      ...templateStructureAttributes,
      composedTemplate: {
        default: null,
        parseHTML: element => parsedHtmlAttribute(element, 'data-document-composed-template'),
        renderHTML: attributes => renderedHtmlAttribute(
          'data-document-composed-template',
          attributes.composedTemplate
        )
      },
      templateRoot: {
        default: null,
        parseHTML: element => parsedHtmlAttribute(element, 'data-document-template-root'),
        renderHTML: attributes => renderedHtmlAttribute('data-document-template-root', attributes.templateRoot)
      }
    };
  },

  parseHTML() {
    return templateContainerTags.map(tag => ({
      tag: tag === 'section'
        ? 'section:not([data-document-protected])'
        : tag === 'div'
          ? 'div[data-document-composed-template], div[data-document-template-root], div[data-document-editable], div[data-template-fixed-field], div[data-document-header-content], div[data-document-footer-content]'
          : tag,
      getAttrs: () => ({tag})
    }));
  },

  renderHTML({node, HTMLAttributes}) {
    const tag = templateContainerTags.includes(node.attrs.tag) ? node.attrs.tag : 'div';
    return [tag, mergeAttributes(HTMLAttributes), 0];
  }
});

export const documentFontSizes = [
  {label: '初号', value: '42pt'},
  {label: '小初', value: '36pt'},
  {label: '一号', value: '26pt'},
  {label: '小一', value: '24pt'},
  {label: '二号', value: '22pt'},
  {label: '小二', value: '18pt'},
  {label: '三号', value: '16pt'},
  {label: '小三', value: '15pt'},
  {label: '四号', value: '14pt'},
  {label: '小四', value: '12pt'},
  {label: '五号', value: '10.5pt'},
  {label: '小五', value: '9pt'},
  {label: '六号', value: '7.5pt'},
  {label: '小六', value: '6.5pt'},
  {label: '七号', value: '5.5pt'},
  {label: '八号', value: '5pt'}
] as const;

export const documentLineHeights = [
  {label: '单倍', value: '1'},
  {label: '1.25 倍', value: '1.25'},
  {label: '1.5 倍', value: '1.5'},
  {label: '1.75 倍', value: '1.75'},
  {label: '2 倍', value: '2'}
] as const;

export const FillableUnderline = Mark.create({
  name: FILLABLE_UNDERLINE_MARK,
  inclusive: true,
  spanning: true,

  addAttributes() {
    return {templateControlId: templateControlIdExtensionAttribute()};
  },

  parseHTML() {
    return [{tag: 'span[data-fillable-underline]'}];
  },

  renderHTML({HTMLAttributes}) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-fillable-underline': 'true',
        class: 'document-fillable-underline'
      }),
      0
    ];
  }
});

export const DocumentTextBoxFieldNode = TiptapNode.create({
  name: DOCUMENT_TEXT_BOX_FIELD_NODE,
  priority: 1000,
  group: 'inline',
  inline: true,
  content: 'text*',
  defining: true,
  isolating: true,
  selectable: true,

  addAttributes() {
    return {
      placeholder: {
        default: DOCUMENT_TEXT_BOX_HINT,
        parseHTML: element => element.getAttribute('data-document-textbox-placeholder') || DOCUMENT_TEXT_BOX_HINT,
        renderHTML: attributes => ({
          'data-document-textbox-placeholder': String(attributes.placeholder || DOCUMENT_TEXT_BOX_HINT)
        })
      }
    };
  },

  parseHTML() {
    return [{
      tag: 'span[data-document-textbox-field="true"]',
      contentElement: (element: HTMLElement) => (
        element.querySelector<HTMLElement>('[data-document-textbox-content]') || element
      )
    }];
  },

  renderHTML({HTMLAttributes}) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-document-textbox': 'true',
        'data-document-textbox-field': 'true',
        class: 'document-inline-textbox',
        style: DOCUMENT_TEXT_BOX_OUTER_STYLE
      }),
      ['span', {
        'data-document-textbox-bracket': 'true',
        'aria-hidden': 'true',
        contenteditable: 'false',
        style: 'color:#1677ff;flex:0 0 auto'
      }, '['],
      ['span', {
        'data-document-textbox-content': 'true',
        'data-document-textbox-placeholder': DOCUMENT_TEXT_BOX_HINT,
        class: 'document-inline-textbox-content',
        style: DOCUMENT_TEXT_BOX_CONTENT_STYLE
      }, 0],
      ['span', {
        'data-document-textbox-bracket': 'true',
        'aria-hidden': 'true',
        contenteditable: 'false',
        style: 'color:#1677ff;flex:0 0 auto'
      }, ']']
    ];
  },

  renderText({node}) {
    return `[${node.textContent || String(node.attrs.placeholder || DOCUMENT_TEXT_BOX_HINT)}]`;
  }
});

export const DocumentTextBoxMark = Mark.create({
  name: 'documentTextBox',
  inclusive: true,
  spanning: true,

  parseHTML() {
    return [{tag: 'span[data-document-textbox]:not([data-document-textbox-field="true"])'}];
  },

  renderHTML({HTMLAttributes}) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-document-textbox': 'true',
        class: 'document-inline-textbox',
        style: DOCUMENT_TEXT_BOX_OUTER_STYLE
      }),
      0
    ];
  }
});

export const DocumentKnowledgeParagraphAttributes = Extension.create({
  name: 'documentKnowledgeParagraphAttributes',

  addGlobalAttributes() {
    return [{
      types: ['paragraph'],
      attributes: {
        knowledgeBaseId: {
          default: null,
          parseHTML: element => parsedDataAttribute(element, 'data-knowledge-base-id'),
          renderHTML: attributes => renderedDataAttribute('data-knowledge-base-id', attributes.knowledgeBaseId)
        },
        knowledgeNodeId: {
          default: null,
          parseHTML: element => parsedDataAttribute(element, 'data-knowledge-node-id'),
          renderHTML: attributes => renderedDataAttribute('data-knowledge-node-id', attributes.knowledgeNodeId)
        },
        knowledgeOptionId: {
          default: null,
          parseHTML: element => parsedDataAttribute(element, 'data-knowledge-option-id'),
          renderHTML: attributes => renderedDataAttribute('data-knowledge-option-id', attributes.knowledgeOptionId)
        },
        knowledgeOptionValue: {
          default: null,
          parseHTML: element => parsedDataAttribute(element, 'data-knowledge-option-value'),
          renderHTML: attributes => renderedDataAttribute('data-knowledge-option-value', attributes.knowledgeOptionValue)
        }
      }
    }];
  }
});

function parsedProtectionKind(element: HTMLElement) {
  return element.getAttribute('data-document-protected') === 'template' ? 'template' : 'import';
}

function parsedProtectedSourceKind(element: HTMLElement): DocumentProtectedSourceKind {
  const kind = element.getAttribute('data-document-source-kind') || '';
  return ['exam', 'imaging', 'knowledge', 'menstrual-history', 'nrs-face', 'permanent-dentition', 'periodontal', 'score', 'template', 'vitals'].includes(kind)
    ? kind as DocumentProtectedSourceKind
    : 'other';
}

export const DocumentProtectedBlockNode = TiptapNode.create({
  name: DOCUMENT_PROTECTED_NODE,
  group: 'block',
  content: 'block+',
  atom: true,
  defining: true,
  isolating: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      protection: {
        default: 'import',
        parseHTML: parsedProtectionKind,
        renderHTML: attributes => ({'data-document-protected': attributes.protection === 'template' ? 'template' : 'import'})
      },
      protectedId: {
        default: '',
        parseHTML: element => element.getAttribute('data-document-protected-id') || '',
        renderHTML: attributes => renderedDataAttribute('data-document-protected-id', attributes.protectedId)
      },
      sourceKind: {
        default: 'other',
        parseHTML: parsedProtectedSourceKind,
        renderHTML: attributes => renderedDataAttribute('data-document-source-kind', attributes.sourceKind)
      },
      sourceId: {
        default: null,
        parseHTML: element => parsedDataAttribute(element, 'data-document-source-id'),
        renderHTML: attributes => renderedDataAttribute('data-document-source-id', attributes.sourceId)
      },
      label: {
        default: null,
        parseHTML: element => parsedDataAttribute(element, 'data-document-protected-label'),
        renderHTML: attributes => renderedDataAttribute('data-document-protected-label', attributes.label)
      }
    };
  },

  parseHTML() {
    return [
      {tag: 'section[data-document-protected]'},
      {tag: 'div[data-document-protected]'}
    ];
  },

  renderHTML({node, HTMLAttributes}) {
    const protection = node.attrs.protection === 'template' ? 'template' : 'import';
    const label = String(node.attrs.label || (protection === 'template' ? '模板固定内容' : '导入内容'));
    return [
      'section',
      mergeAttributes(HTMLAttributes, {
        'data-document-protection-version': '1',
        'aria-label': `${label}，只读`,
        class: `document-protected-block is-${protection}`,
        contenteditable: 'false'
      }),
      0
    ];
  },

  renderText({node}) {
    return node.textContent;
  },

  addCommands() {
    return {
      insertDocumentProtectedContent: (html, options) => ({commands}) => {
        const protectedHtml = createProtectedImportHtml(html, options);
        return Boolean(protectedHtml) && commands.insertContent(protectedHtml);
      }
    };
  },

  addKeyboardShortcuts() {
    return {
      Backspace: () => selectionTouchesProtectedContent(this.editor.state, 'backward'),
      Delete: () => selectionTouchesProtectedContent(this.editor.state, 'forward'),
      'Mod-Backspace': () => selectionTouchesProtectedContent(this.editor.state, 'backward'),
      'Mod-Delete': () => selectionTouchesProtectedContent(this.editor.state, 'forward')
    };
  }
});

export const DocumentProtectedInlineNode = TiptapNode.create({
  name: DOCUMENT_PROTECTED_INLINE_NODE,
  group: 'inline',
  inline: true,
  content: 'inline+',
  atom: true,
  defining: true,
  isolating: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      protection: {
        default: 'template',
        parseHTML: parsedProtectionKind,
        renderHTML: () => ({'data-document-protected': 'template'})
      },
      protectedId: {
        default: '',
        parseHTML: element => element.getAttribute('data-document-protected-id') || '',
        renderHTML: attributes => renderedDataAttribute('data-document-protected-id', attributes.protectedId)
      },
      sourceKind: {
        default: 'template',
        parseHTML: parsedProtectedSourceKind,
        renderHTML: attributes => renderedDataAttribute('data-document-source-kind', attributes.sourceKind)
      },
      sourceId: {
        default: null,
        parseHTML: element => parsedDataAttribute(element, 'data-document-source-id'),
        renderHTML: attributes => renderedDataAttribute('data-document-source-id', attributes.sourceId)
      }
    };
  },

  parseHTML() {
    return [{tag: 'span[data-document-protected-inline]'}];
  },

  renderHTML({HTMLAttributes}) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-document-protection-version': '1',
        'data-document-protected-inline': 'true',
        'aria-label': '模板固定内容，只读',
        class: 'document-protected-inline is-template',
        contenteditable: 'false'
      }),
      0
    ];
  },

  renderText({node}) {
    return node.textContent;
  }
});

export const DocumentProtectedNoteNode = TiptapNode.create({
  name: DOCUMENT_PROTECTED_NOTE_NODE,
  priority: 1000,
  group: 'block',
  content: 'inline*',
  defining: true,

  addAttributes() {
    return {
      protectedId: {
        default: '',
        parseHTML: element => element.getAttribute('data-document-note-for') || '',
        renderHTML: attributes => renderedDataAttribute('data-document-note-for', attributes.protectedId)
      },
      sourceKind: {
        default: 'other',
        parseHTML: parsedProtectedSourceKind,
        renderHTML: attributes => renderedDataAttribute('data-document-source-kind', attributes.sourceKind)
      }
    };
  },

  parseHTML() {
    return [
      {tag: 'p[data-document-protected-note]', contentElement: '[data-document-note-content]', priority: 1000},
      {tag: 'div[data-document-protected-note]', contentElement: '[data-document-note-content]', priority: 1000}
    ];
  },

  renderHTML({HTMLAttributes}) {
    return [
      'p',
      mergeAttributes(HTMLAttributes, {
        'data-document-protected-note': 'true',
        class: 'document-protected-note'
      }),
      ['span', {
        'data-document-note-label': 'true',
        class: 'document-protected-note-label',
        contenteditable: 'false'
      }, '备注：'],
      ['span', {'data-document-note-content': 'true', class: 'document-protected-note-content'}, 0]
    ];
  },

  renderText({node}) {
    return `备注：${node.textContent}`;
  }
});

function selectionHighlightableNode(node: ProseMirrorNode, protectTemplateFields: boolean) {
  return node.type.name === DOCUMENT_PROTECTED_NODE
    || node.type.name === DOCUMENT_PROTECTED_INLINE_NODE
    || node.type.name === DOCUMENT_TEXT_BOX_FIELD_NODE
    || (protectTemplateFields && protectedTemplateField(node));
}

export function documentSelectionHighlightRange(state: EditorState, protectTemplateFields = true) {
  const {selection} = state;
  if (selection instanceof NodeSelection && selectionHighlightableNode(selection.node, protectTemplateFields)) {
    return {from: selection.from, to: selection.to};
  }
  const resolved = selection.$from;
  for (let depth = resolved.depth; depth >= 1; depth -= 1) {
    const node = resolved.node(depth);
    if (node.type.name === DOCUMENT_PROTECTED_NOTE_NODE) return undefined;
    if (!selectionHighlightableNode(node, protectTemplateFields)) continue;
    const from = resolved.before(depth);
    return {from, to: from + node.nodeSize};
  }
  return undefined;
}

function documentSelectionDecorations(state: EditorState, protectTemplateFields: boolean) {
  const range = documentSelectionHighlightRange(state, protectTemplateFields);
  if (!range) return DecorationSet.empty;
  return DecorationSet.create(state.doc, [Decoration.node(range.from, range.to, {
    class: 'is-document-selection-highlight'
  })]);
}

export const DocumentProtectedContentGuard = Extension.create<{protectTemplateFields: boolean}>({
  name: 'documentProtectedContentGuard',

  addOptions() {
    return {protectTemplateFields: false};
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: protectedContentGuardKey,
        filterTransaction: (transaction, state) => documentTransactionPreservesProtectedContent(
          transaction,
          state,
          this.options.protectTemplateFields
        )
      }),
      new Plugin({
        key: protectedContentSelectionKey,
        props: {decorations: state => documentSelectionDecorations(state, this.options.protectTemplateFields)}
      })
    ];
  },

  addKeyboardShortcuts() {
    const shortcuts: Record<string, () => boolean> = {};
    if (!this.options.protectTemplateFields) return shortcuts;
    Object.assign(shortcuts, {
      Backspace: () => selectionTouchesProtectedContent(this.editor.state, 'backward', true),
      Delete: () => selectionTouchesProtectedContent(this.editor.state, 'forward', true),
      'Mod-Backspace': () => selectionTouchesProtectedContent(this.editor.state, 'backward', true),
      'Mod-Delete': () => selectionTouchesProtectedContent(this.editor.state, 'forward', true)
    });
    return shortcuts;
  }
});

export const DocumentCheckboxNode = TiptapNode.create({
  name: DOCUMENT_CHECKBOX_NODE,
  group: 'inline',
  inline: true,
  atom: true,
  selectable: false,

  addAttributes() {
    return {
      templateControlId: templateControlIdExtensionAttribute(),
      checked: {
        default: false,
        parseHTML: parseChoiceChecked,
        renderHTML: attributes => ({'data-checked': attributes.checked ? 'true' : 'false'})
      }
    };
  },

  parseHTML() {
    return [{tag: 'span[data-document-checkbox]'}];
  },

  renderHTML({node, HTMLAttributes}) {
    const checked = Boolean(node.attrs.checked);
    return ['span', mergeAttributes(HTMLAttributes, choiceHtmlAttributes('checkbox', checked)), choiceSymbol('checkbox', checked)];
  },

  renderText({node}) {
    return choiceSymbol('checkbox', Boolean(node.attrs.checked));
  },

  addCommands() {
    return {
      insertDocumentCheckbox: (attributes = {}) => ({commands}) => commands.insertContent({
        type: this.name,
        attrs: {checked: Boolean(attributes.checked)}
      }),
      toggleDocumentCheckboxAt: position => ({state, dispatch}) => {
        const node = state.doc.nodeAt(position);
        if (node?.type.name !== this.name) return false;
        if (dispatch) {
          dispatch(state.tr.setNodeMarkup(position, undefined, {
            ...node.attrs,
            checked: !Boolean(node.attrs.checked)
          }));
        }
        return true;
      }
    };
  },

  addNodeView() {
    return documentChoiceNodeView('checkbox');
  }
});

export const DocumentRadioNode = TiptapNode.create({
  name: DOCUMENT_RADIO_NODE,
  group: 'inline',
  inline: true,
  atom: true,
  selectable: false,

  addAttributes() {
    return {
      templateControlId: templateControlIdExtensionAttribute(),
      checked: {
        default: false,
        parseHTML: parseChoiceChecked,
        renderHTML: attributes => ({'data-checked': attributes.checked ? 'true' : 'false'})
      }
    };
  },

  parseHTML() {
    return [{tag: 'span[data-document-radio]'}];
  },

  renderHTML({node, HTMLAttributes}) {
    const checked = Boolean(node.attrs.checked);
    return ['span', mergeAttributes(HTMLAttributes, choiceHtmlAttributes('radio', checked)), choiceSymbol('radio', checked)];
  },

  renderText({node}) {
    return choiceSymbol('radio', Boolean(node.attrs.checked));
  },

  addCommands() {
    return {
      insertDocumentRadio: () => ({commands}) => commands.insertContent({type: this.name}),
      selectDocumentRadioAt: position => ({state, dispatch}) => {
        const selectedNode = state.doc.nodeAt(position);
        if (selectedNode?.type.name !== this.name) return false;

        const resolvedPosition = state.doc.resolve(position);
        const parent = resolvedPosition.parent;
        const parentStart = resolvedPosition.start();
        const transaction = state.tr;
        let changed = !Boolean(selectedNode.attrs.checked);

        if (parent.type.name === 'paragraph') {
          parent.forEach((node, offset) => {
            const nodePosition = parentStart + offset;
            if (nodePosition === position || node.type.name !== this.name || !node.attrs.checked) return;
            transaction.setNodeMarkup(nodePosition, undefined, {...node.attrs, checked: false});
            changed = true;
          });
        }
        if (!selectedNode.attrs.checked) {
          transaction.setNodeMarkup(position, undefined, {...selectedNode.attrs, checked: true});
        }
        if (dispatch && changed) dispatch(transaction);
        return true;
      }
    };
  },

  addNodeView() {
    return documentChoiceNodeView('radio');
  }
});

export const DocumentImageNode = TiptapNode.create({
  name: 'documentImage',
  group: 'inline',
  inline: true,
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: {
        default: '',
        parseHTML: element => element.getAttribute('src') || ''
      },
      alt: {
        default: '',
        parseHTML: element => element.getAttribute('alt') || ''
      },
      width: {
        default: undefined,
        parseHTML: element => positiveImageDimension(element.getAttribute('width')),
        renderHTML: attributes => positiveImageDimension(attributes.width) ? {width: positiveImageDimension(attributes.width)} : {}
      },
      height: {
        default: undefined,
        parseHTML: element => positiveImageDimension(element.getAttribute('height')),
        renderHTML: attributes => positiveImageDimension(attributes.height) ? {height: positiveImageDimension(attributes.height)} : {}
      },
      kind: {
        default: 'image',
        parseHTML: element => element.getAttribute('data-image-kind') || 'image',
        rendered: false
      },
      content: {
        default: '',
        parseHTML: element => element.getAttribute('data-image-content') || '',
        rendered: false
      },
      format: {
        default: '',
        parseHTML: element => element.getAttribute('data-barcode-format') || '',
        rendered: false
      }
    };
  },

  parseHTML() {
    return [{tag: 'img'}];
  },

  renderHTML({node, HTMLAttributes}) {
    const kind = String(node.attrs.kind || 'image').replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'image';
    const content = String(node.attrs.content || '');
    const format = String(node.attrs.format || '');
    return ['img', mergeAttributes(HTMLAttributes, {
      'data-document-image': 'true',
      'data-image-kind': kind,
      ...(content ? {'data-image-content': content} : {}),
      ...(format ? {'data-barcode-format': format} : {}),
      class: `document-inline-image is-${kind}`,
      style: 'display:inline-block;max-width:100%;height:auto;object-fit:contain;vertical-align:middle'
    })];
  },

  addCommands() {
    return {
      insertDocumentImage: attributes => ({commands}) => {
        if (!attributes.src?.trim()) return false;
        return commands.insertContent({
          type: this.name,
          attrs: {
            ...attributes,
            width: positiveImageDimension(attributes.width),
            height: positiveImageDimension(attributes.height)
          }
        });
      }
    };
  }
});

export const PeriodontalChartNode = TiptapNode.create({
  name: 'periodontalChart',
  group: 'block',
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      payload: {
        default: '',
        parseHTML: element => element.getAttribute('data-periodontal-chart') || '',
        renderHTML: attributes => attributes.payload ? {
          'data-periodontal-chart': attributes.payload,
          'data-schema-version': '1'
        } : {}
      },
      contentWidthMm: {
        default: DEFAULT_PERIODONTAL_CONTENT_WIDTH_MM,
        parseHTML: element => {
          const value = Number(element.getAttribute('data-periodontal-content-width-mm'));
          return Number.isFinite(value) && value > 0 ? value : DEFAULT_PERIODONTAL_CONTENT_WIDTH_MM;
        },
        renderHTML: attributes => ({
          'data-periodontal-content-width-mm': attributes.contentWidthMm
        })
      }
    };
  },

  parseHTML() {
    return [{tag: 'figure[data-periodontal-chart]'}];
  },

  renderHTML({node}) {
    const payload = decodePeriodontalChartPayload(String(node.attrs.payload || ''));
    const parsed = new DOMParser().parseFromString(renderPeriodontalChartHtml(payload, {
      contentWidthMm: Number(node.attrs.contentWidthMm)
    }), 'text/html');
    return parsed.body.firstElementChild as HTMLElement;
  },

  renderText({node}) {
    const payload = decodePeriodontalChartPayload(String(node.attrs.payload || ''));
    return payload.chartType === 'permanent-dentition' ? '恒牙牙位图' : '牙周图';
  }
});

export const MenstrualHistoryNode = TiptapNode.create({
  name: 'menstrualHistory',
  group: 'block',
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      payload: {
        default: '',
        parseHTML: element => element.getAttribute('data-menstrual-history') || '',
        renderHTML: attributes => attributes.payload ? {
          'data-menstrual-history': attributes.payload,
          'data-schema-version': '1'
        } : {}
      }
    };
  },

  parseHTML() {
    return [{tag: 'figure[data-menstrual-history]'}];
  },

  renderHTML({node}) {
    const payload = decodeMenstrualHistoryPayload(String(node.attrs.payload || ''));
    const parsed = new DOMParser().parseFromString(renderMenstrualHistoryHtml(payload), 'text/html');
    return parsed.body.firstElementChild as HTMLElement;
  },

  renderText() {
    return '月经史';
  }
});

export function createDocumentFormattingExtensions(options: DocumentFormattingExtensionOptions = {}) {
  const extensions = [
    TextStyle,
    Color.configure({types: ['textStyle']}),
    FontSize.configure({types: ['textStyle']}),
    LineHeight.configure({types: ['textStyle']}),
    TextAlign.configure({types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right']}),
    Highlight.configure({multicolor: true}),
    TableKit.configure({table: {resizable: true}}),
    FillableUnderline,
    DocumentTextBoxMark,
    DocumentTextBoxFieldNode,
    DocumentKnowledgeParagraphAttributes,
    ...(options.preserveTemplateStructure ? [DocumentTemplateStructureAttributes, DocumentTemplateContainerNode] : []),
    DocumentProtectedBlockNode,
    DocumentProtectedInlineNode,
    DocumentProtectedNoteNode,
    DocumentProtectedContentGuard.configure({protectTemplateFields: options.protectTemplateFields === true}),
    DocumentCheckboxNode,
    DocumentRadioNode,
    DocumentFieldNode,
    DocumentImageNode,
    PeriodontalChartNode,
    MenstrualHistoryNode
  ];
  return extensions;
}
