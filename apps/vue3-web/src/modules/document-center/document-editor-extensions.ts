import {Extension, Mark, Node as TiptapNode, mergeAttributes, type NodeViewRenderer} from '@tiptap/core';
import Highlight from '@tiptap/extension-highlight';
import {TableKit} from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import {Color, FontSize, LineHeight, TextStyle} from '@tiptap/extension-text-style';
import type {Node as ProseMirrorNode} from '@tiptap/pm/model';
import {NodeSelection, Plugin, PluginKey, type EditorState, type Transaction} from '@tiptap/pm/state';
import {decodeMenstrualHistoryPayload, renderMenstrualHistoryHtml} from './menstrual-history';
import {decodePeriodontalChartPayload, renderPeriodontalChartHtml} from './periodontal-chart';
import {
  createProtectedImportHtml,
  type DocumentProtectedSourceKind,
  type ProtectedImportHtmlOptions
} from './document-protected-content';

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

const DOCUMENT_PROTECTED_NODE = 'documentProtectedBlock';
const DOCUMENT_PROTECTED_NOTE_NODE = 'documentProtectedNote';
const protectedContentGuardKey = new PluginKey('documentProtectedContentGuard');

type DocumentFormattingExtensionOptions = {
  preserveTemplateStructure?: boolean;
  protectTemplateFields?: boolean;
};

type ProtectedNodeSnapshot = {
  id: string;
  kind: 'content' | 'note';
  node?: ProseMirrorNode;
  shell?: string;
};

function protectedNodeSnapshots(documentNode: ProseMirrorNode, protectTemplateFields = false) {
  const snapshots: ProtectedNodeSnapshot[] = [];
  documentNode.descendants(node => {
    if (node.type.name === DOCUMENT_PROTECTED_NODE) {
      snapshots.push({id: `protected:${String(node.attrs.protectedId || '')}`, kind: 'content', node});
      return false;
    }
    if (node.type.name === DOCUMENT_PROTECTED_NOTE_NODE) {
      snapshots.push({
        id: `note:${String(node.attrs.protectedId || '')}`,
        kind: 'note',
        shell: JSON.stringify({protectedId: node.attrs.protectedId || '', sourceKind: node.attrs.sourceKind || 'other'})
      });
      return false;
    }
    const fixedField = protectTemplateFields ? String(node.attrs.templateFixedField || '') : '';
    if (fixedField) snapshots.push({id: `template:${fixedField}`, kind: 'content', node});
    return true;
  });
  return snapshots;
}

const templateSkeletonAttributeNames = [
  'composedTemplate', 'documentContentSlot', 'documentEditable', 'htmlClass', 'htmlId', 'htmlStyle',
  'templateFixedField', 'templateRoot', 'tag'
] as const;

function templateSkeletonNode(node: ProseMirrorNode, root = false): Record<string, unknown> | undefined {
  if (node.type.name === DOCUMENT_PROTECTED_NODE) {
    if (node.attrs.protection !== 'template') return undefined;
    return {type: node.type.name, protectedId: String(node.attrs.protectedId || '')};
  }
  if (node.type.name === DOCUMENT_PROTECTED_NOTE_NODE) return undefined;

  const attrs: Record<string, unknown> = {};
  templateSkeletonAttributeNames.forEach(name => {
    const value = node.attrs[name];
    if (value !== undefined && value !== null && value !== '') attrs[name] = value;
  });
  const children: Record<string, unknown>[] = [];
  node.forEach(child => {
    const snapshot = templateSkeletonNode(child);
    if (snapshot) children.push(snapshot);
  });
  if (!root && !Object.keys(attrs).length && !children.length) return undefined;
  return {type: node.type.name, attrs, children};
}

function templateSkeleton(documentNode: ProseMirrorNode) {
  return JSON.stringify(templateSkeletonNode(documentNode, true));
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

export function documentTransactionPreservesProtectedContent(
  transaction: Transaction,
  state: EditorState,
  protectTemplateFields = false
) {
  if (!transaction.docChanged || transaction.getMeta('preventUpdate') === true) return true;
  const previous = protectedNodeSnapshots(state.doc, protectTemplateFields);
  const protectedIds = new Set(previous.map(entry => entry.id));
  const next = protectedNodeSnapshots(transaction.doc, protectTemplateFields).filter(entry => protectedIds.has(entry.id));
  if (next.length !== previous.length) return false;
  const protectedContentMatches = previous.every((entry, index) => {
    const nextEntry = next[index];
    if (!nextEntry || entry.id !== nextEntry.id || entry.kind !== nextEntry.kind) return false;
    if (entry.kind === 'note') return entry.shell === nextEntry.shell;
    return Boolean(entry.node && nextEntry.node && entry.node.eq(nextEntry.node));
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
    || selection.node.type.name === DOCUMENT_PROTECTED_NOTE_NODE
    || (protectTemplateFields && protectedTemplateField(selection.node))
  )) return true;
  if (!selection.empty) {
    let touchesProtected = false;
    state.doc.nodesBetween(selection.from, selection.to, node => {
      if (node.type.name === DOCUMENT_PROTECTED_NODE || node.type.name === DOCUMENT_PROTECTED_NOTE_NODE || (protectTemplateFields && protectedTemplateField(node))) {
        touchesProtected = true;
        return false;
      }
      return true;
    });
    return touchesProtected;
  }
  const adjacent = direction === 'backward' ? selection.$from.nodeBefore : selection.$from.nodeAfter;
  return adjacent?.type.name === DOCUMENT_PROTECTED_NODE
    || adjacent?.type.name === DOCUMENT_PROTECTED_NOTE_NODE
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
          ? 'div[data-document-composed-template], div[data-document-template-root], div[data-document-editable], div[data-template-fixed-field]'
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
  name: 'fillableUnderline',
  inclusive: true,
  spanning: true,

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

export const DocumentTextBoxMark = Mark.create({
  name: 'documentTextBox',
  inclusive: true,
  spanning: true,

  parseHTML() {
    return [{tag: 'span[data-document-textbox]'}];
  },

  renderHTML({HTMLAttributes}) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-document-textbox': 'true',
        class: 'document-inline-textbox',
        style: 'border:0;outline:0;background:transparent'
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

export const DocumentProtectedContentGuard = Extension.create<{protectTemplateFields: boolean}>({
  name: 'documentProtectedContentGuard',

  addOptions() {
    return {protectTemplateFields: false};
  },

  addProseMirrorPlugins() {
    return [new Plugin({
      key: protectedContentGuardKey,
      filterTransaction: (transaction, state) => documentTransactionPreservesProtectedContent(
        transaction,
        state,
        this.options.protectTemplateFields
      )
    })];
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
  name: 'documentCheckbox',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: false,

  addAttributes() {
    return {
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
  name: 'documentRadio',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: false,

  addAttributes() {
    return {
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
      }
    };
  },

  parseHTML() {
    return [{tag: 'figure[data-periodontal-chart]'}];
  },

  renderHTML({node}) {
    const payload = decodePeriodontalChartPayload(String(node.attrs.payload || ''));
    const parsed = new DOMParser().parseFromString(renderPeriodontalChartHtml(payload), 'text/html');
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
    DocumentKnowledgeParagraphAttributes,
    DocumentProtectedBlockNode,
    DocumentProtectedNoteNode,
    DocumentProtectedContentGuard.configure({protectTemplateFields: options.protectTemplateFields === true}),
    DocumentCheckboxNode,
    DocumentRadioNode,
    DocumentImageNode,
    PeriodontalChartNode,
    MenstrualHistoryNode
  ];
  if (options.preserveTemplateStructure) {
    extensions.splice(11, 0, DocumentTemplateStructureAttributes, DocumentTemplateContainerNode);
  }
  return extensions;
}
