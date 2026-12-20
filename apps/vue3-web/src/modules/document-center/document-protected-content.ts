import {upgradeDocumentTextBoxElements} from './document-text-box';
import {replaceFieldPlaceholdersInHtml} from './document-field-node';

export type DocumentProtectedSourceKind =
  | 'exam'
  | 'imaging'
  | 'knowledge'
  | 'menstrual-history'
  | 'nrs-face'
  | 'other'
  | 'permanent-dentition'
  | 'periodontal'
  | 'score'
  | 'template'
  | 'vitals';

export type ProtectedImportHtmlOptions = {
  id?: string;
  includeNote?: boolean;
  kind: DocumentProtectedSourceKind;
  label?: string;
  sourceId?: string | number;
};

export type ProtectTemplatePresetOptions = {
  templateId?: string | number;
};

export type DocumentTemplateTokenValues = Readonly<Record<string, null | number | string | undefined>>;

export type ComposeDocumentTemplateBodyOptions = ProtectTemplatePresetOptions;

const PROTECTION_VERSION = '1';
const COMPOSITION_VERSION = '1';
const TEMPLATE_TOKEN = /\{\{\s*([\w.]+)\s*\}\}/gi;
const EDITABLE_SELECTOR = [
  '[data-document-content-slot="true"]',
  '[data-document-editable="true"]',
  '[data-document-protected-note]',
  '[data-document-textbox]'
].join(',');
const TEMPLATE_INLINE_CONTROL_SELECTOR = [
  '[data-fillable-underline]',
  '[data-document-checkbox]',
  '[data-document-radio]',
  '[data-field-key]'
].join(',');
const CLINICAL_INLINE_CONTROL_SELECTOR = [
  '[data-document-textbox]',
  TEMPLATE_INLINE_CONTROL_SELECTOR
].join(',');
const TEMPLATE_CONTROL_ID_ATTRIBUTE = 'data-document-template-control-id';
const LEGACY_IMPORT_SELECTOR = [
  'figure[data-menstrual-history]',
  'figure[data-periodontal-chart]',
  'section[data-score-kind]',
  'section[data-score-record-id]',
  'section.document-score-record',
  'p[data-knowledge-base-id]'
].join(',');
const TABLE_STRUCTURE_TAGS = new Set(['COLGROUP', 'TBODY', 'TFOOT', 'THEAD', 'TR']);
const CONTENT_HOST_TAGS = new Set(['DD', 'DT', 'LI', 'TD', 'TH']);
const INLINE_CONTENT_HOST_TAGS = new Set(['DD', 'DT', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'P', 'TD', 'TH']);
const BLANK_EDITABLE_TAGS = new Set(['BLOCKQUOTE', 'DD', 'DIV', 'DT', 'LI', 'P', 'SECTION', 'TD', 'TH']);
const EDITABLE_TAIL_HEADING_TAGS = new Set(['H2', 'H3', 'H4', 'H5', 'H6']);
const INLINE_ENTRY_CLASS = 'document-inline-entry';
const INLINE_ENTRY_CONTENT_CLASS = 'document-inline-entry-content';
let generatedProtectedContentId = 0;

function escapeHtmlAttribute(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character] || character));
}

function safeIdentifier(value: unknown, fallback: string) {
  const normalized = String(value ?? '').trim().replace(/[^a-zA-Z0-9_.:-]+/g, '-').replace(/^-+|-+$/g, '');
  return normalized || fallback;
}

function sourceKind(value: unknown): DocumentProtectedSourceKind {
  const normalized = String(value || '').trim().toLowerCase();
  if (['exam', 'imaging', 'knowledge', 'menstrual-history', 'nrs-face', 'permanent-dentition', 'periodontal', 'score', 'template', 'vitals'].includes(normalized)) {
    return normalized as DocumentProtectedSourceKind;
  }
  return 'other';
}

function shortHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function nextProtectedId(kind: DocumentProtectedSourceKind, seed = '') {
  generatedProtectedContentId += 1;
  const suffix = seed ? shortHash(seed) : `${Date.now().toString(36)}-${generatedProtectedContentId.toString(36)}`;
  return `protected-${kind}-${suffix}`;
}

function protectedBlockAttributes(options: ProtectedImportHtmlOptions, protectedId: string) {
  const label = options.label?.trim();
  const sourceId = options.sourceId === undefined || options.sourceId === null ? '' : String(options.sourceId);
  return [
    'data-document-protected="import"',
    `data-document-protected-id="${escapeHtmlAttribute(protectedId)}"`,
    `data-document-source-kind="${escapeHtmlAttribute(options.kind)}"`,
    sourceId ? `data-document-source-id="${escapeHtmlAttribute(sourceId)}"` : '',
    label ? `data-document-protected-label="${escapeHtmlAttribute(label)}"` : '',
    `data-document-protection-version="${PROTECTION_VERSION}"`,
    'contenteditable="false"',
    'class="document-protected-block is-imported"'
  ].filter(Boolean).join(' ');
}

function protectedNoteHtml(protectedId: string, kind: DocumentProtectedSourceKind) {
  const escapedId = escapeHtmlAttribute(protectedId);
  return `<p data-document-protected-note="true" data-document-note-for="${escapedId}" data-document-source-kind="${escapeHtmlAttribute(kind)}" class="document-protected-note"><span data-document-note-label="true" contenteditable="false" class="document-protected-note-label">备注：</span><span data-document-note-content="true"></span></p>`;
}

function normalizedTokenValues(values: DocumentTemplateTokenValues) {
  return new Map(Object.entries(values).map(([key, value]) => [key.toLowerCase(), String(value ?? '')]));
}

function resolveTemplateTokens(source: string, values: Map<string, string>, contentHtml: string) {
  return source.replace(TEMPLATE_TOKEN, (placeholder, token: string) => {
    if (token.toLowerCase() === 'document.content') {
      return `<div data-document-content-slot="true" data-document-editable="true" contenteditable="true">${contentHtml}</div>`;
    }
    return values.has(token.toLowerCase()) ? values.get(token.toLowerCase())! : placeholder;
  });
}

function parsedBody(source: string) {
  if (typeof DOMParser === 'undefined') return undefined;
  return new DOMParser().parseFromString(source, 'text/html').body;
}

function composedTemplateRoot(body: HTMLElement, templateId: string) {
  const existing = Array.from(body.children).find(element => element.hasAttribute('data-document-composed-template')) as HTMLElement | undefined;
  const root = existing || body.ownerDocument.createElement('div');
  if (!existing) {
    root.append(...Array.from(body.childNodes));
    body.append(root);
  }
  root.setAttribute('data-document-composed-template', 'true');
  root.setAttribute('data-document-composition-version', COMPOSITION_VERSION);
  root.classList.add('document-composed-template');
  if (templateId) root.setAttribute('data-document-template-id', templateId);
  return root;
}

function ensureClinicalDocumentTail(body: HTMLElement, root: Element) {
  const last = body.lastElementChild;
  if (last && last !== root && last.tagName === 'P'
    && !last.hasAttribute('data-document-protected')
    && !last.hasAttribute('data-document-protected-note')) {
    let changed = false;
    if (last.getAttribute('data-document-editable') !== 'true') {
      last.setAttribute('data-document-editable', 'true');
      changed = true;
    }
    if (!last.classList.contains('document-clinical-tail')) {
      last.classList.add('document-clinical-tail');
      changed = true;
    }
    return changed;
  }

  const tail = body.ownerDocument.createElement('p');
  tail.setAttribute('data-document-editable', 'true');
  tail.setAttribute('contenteditable', 'true');
  tail.className = 'document-clinical-tail';
  body.append(tail);
  return true;
}

export function createProtectedImportHtml(source: string, options: ProtectedImportHtmlOptions) {
  const content = source.trim();
  if (!content) return '';
  const kind = sourceKind(options.kind);
  const requestedId = String(options.id ?? '').trim();
  const protectedId = safeIdentifier(requestedId, requestedId ? 'protected-import' : nextProtectedId(kind));
  const block = `<section ${protectedBlockAttributes({...options, kind}, protectedId)}>${content}</section>`;
  return options.includeNote === false ? block : `${block}${protectedNoteHtml(protectedId, kind)}`;
}

function meaningfulElement(element: Element) {
  if (element.matches('[data-document-editable="true"], [data-document-protected-note]')) return false;
  if (element.textContent?.trim()) return true;
  return element.matches('figure, hr, img, ol, svg, table, ul')
    || Boolean(element.querySelector('figure, hr, img, ol, svg, table, ul'));
}

function blankEditableElement(element: Element) {
  return BLANK_EDITABLE_TAGS.has(element.tagName) && !meaningfulElement(element);
}

function headingAllowsEditableTail(element: Element) {
  if (!EDITABLE_TAIL_HEADING_TAGS.has(element.tagName) || !meaningfulElement(element)) return false;
  if (element.closest(`.${INLINE_ENTRY_CLASS}`)) return false;
  const fixedField = String(element.getAttribute('data-template-fixed-field') || '').trim().toLowerCase();
  return fixedField !== 'document-title';
}

function containsEditableRegion(element: Element) {
  if (element.querySelector(EDITABLE_SELECTOR) || element.querySelector(TEMPLATE_INLINE_CONTROL_SELECTOR)) return true;
  if (Array.from(element.querySelectorAll('h2, h3, h4, h5, h6')).some(headingAllowsEditableTail)) return true;
  return Array.from(element.querySelectorAll('blockquote, dd, div, dt, li, p, section, td, th'))
    .some(blankEditableElement);
}

function protectionWrapper(
  ownerDocument: Document,
  options: {id: string; kind: DocumentProtectedSourceKind; label?: string; protection: 'import' | 'template'; sourceId?: string}
) {
  const wrapper = ownerDocument.createElement('section');
  wrapper.setAttribute('data-document-protected', options.protection);
  wrapper.setAttribute('data-document-protected-id', options.id);
  wrapper.setAttribute('data-document-source-kind', options.kind);
  wrapper.setAttribute('data-document-protection-version', PROTECTION_VERSION);
  wrapper.setAttribute('contenteditable', 'false');
  wrapper.className = `document-protected-block is-${options.protection}`;
  if (options.sourceId) wrapper.setAttribute('data-document-source-id', options.sourceId);
  if (options.label) wrapper.setAttribute('data-document-protected-label', options.label);
  return wrapper;
}

function inlineProtectionWrapper(
  ownerDocument: Document,
  options: {id: string; sourceId?: string}
) {
  const wrapper = ownerDocument.createElement('span');
  wrapper.setAttribute('data-document-protected', 'template');
  wrapper.setAttribute('data-document-protected-inline', 'true');
  wrapper.setAttribute('data-document-protected-id', options.id);
  wrapper.setAttribute('data-document-source-kind', 'template');
  wrapper.setAttribute('data-document-protection-version', PROTECTION_VERSION);
  wrapper.setAttribute('contenteditable', 'false');
  wrapper.className = 'document-protected-inline is-template';
  if (options.sourceId) wrapper.setAttribute('data-document-source-id', options.sourceId);
  return wrapper;
}

function protectElement(
  element: Element,
  options: {id: string; kind: DocumentProtectedSourceKind; label?: string; protection: 'import' | 'template'; sourceId?: string}
) {
  const wrapper = protectionWrapper(element.ownerDocument, options);
  element.replaceWith(wrapper);
  wrapper.append(element);
  return wrapper;
}

function protectElementContents(
  element: Element,
  options: {id: string; kind: DocumentProtectedSourceKind; protection: 'import' | 'template'; sourceId?: string}
) {
  const wrapper = protectionWrapper(element.ownerDocument, options);
  wrapper.append(...Array.from(element.childNodes));
  element.append(wrapper);
  return wrapper;
}

function protectInlineNode(node: ChildNode, templateId: string, path: string) {
  const ownerDocument = node.ownerDocument;
  if (!ownerDocument) return undefined;
  const wrapper = inlineProtectionWrapper(ownerDocument, {
    id: nextProtectedId('template', `${templateId}:${path}:${node.textContent || ''}`),
    sourceId: templateId
  });
  node.replaceWith(wrapper);
  wrapper.append(node);
  return wrapper;
}

function markEditable(element: Element) {
  element.setAttribute('data-document-editable', 'true');
  element.setAttribute('contenteditable', 'true');
}

function templateInlineControlKind(element: Element) {
  if (element.matches('[data-field-key]')) return 'field';
  if (element.matches('[data-fillable-underline]')) return 'fillable-underline';
  if (element.matches('[data-document-checkbox]')) return 'checkbox';
  if (element.matches('[data-document-radio]')) return 'radio';
  return '';
}

function markTemplateInlineControl(element: Element, templateId: string, path: string) {
  const kind = templateInlineControlKind(element);
  if (!kind) return false;
  const currentId = String(element.getAttribute(TEMPLATE_CONTROL_ID_ATTRIBUTE) || '').trim();
  const fallbackId = nextProtectedId('template', `${templateId}:${path}:${kind}`);
  element.setAttribute(TEMPLATE_CONTROL_ID_ATTRIBUTE, currentId ? safeIdentifier(currentId, fallbackId) : fallbackId);
  if (kind === 'fillable-underline') element.setAttribute('contenteditable', 'true');
  if (kind === 'field') element.setAttribute('contenteditable', 'false');
  return true;
}

function protectInlineTemplateTree(container: Element, templateId: string, path: string) {
  Array.from(container.childNodes).forEach((child, index) => {
    const childPath = `${path}.${index}`;
    if (child.nodeType === 3) {
      if (child.textContent) protectInlineNode(child, templateId, childPath);
      return;
    }
    if (child.nodeType !== 1) return;
    const element = child as Element;
    if (element.hasAttribute('data-document-protected') || element.hasAttribute('data-document-protected-note')) return;
    if (markTemplateInlineControl(element, templateId, childPath)) return;
    if (element.matches(EDITABLE_SELECTOR)) {
      markEditable(element);
      return;
    }
    if (element.querySelector(EDITABLE_SELECTOR) || element.querySelector(TEMPLATE_INLINE_CONTROL_SELECTOR)) {
      protectInlineTemplateTree(element, templateId, childPath);
      return;
    }
    protectInlineNode(element, templateId, childPath);
  });
}

function editableHeadingTail(ownerDocument: Document) {
  const paragraph = ownerDocument.createElement('p');
  paragraph.className = INLINE_ENTRY_CONTENT_CLASS;
  paragraph.setAttribute('style', 'min-width:8em;min-height:1.75em;margin:0;padding:0;');
  markEditable(paragraph);
  return paragraph;
}

function wrapProtectedHeadingWithEditableTail(wrapper: Element) {
  if (wrapper.closest(`.${INLINE_ENTRY_CLASS}`)) return wrapper.parentElement || wrapper;
  const row = wrapper.ownerDocument.createElement('section');
  row.className = INLINE_ENTRY_CLASS;
  row.setAttribute(
    'style',
    'display:grid;grid-template-columns:max-content minmax(8em,1fr);align-items:stretch;column-gap:12px;break-inside:avoid;'
  );
  wrapper.replaceWith(row);
  row.append(wrapper, editableHeadingTail(wrapper.ownerDocument));
  return row;
}

function upgradeProtectedHeadingRows(container: Element) {
  let upgraded = false;
  Array.from(container.querySelectorAll('[data-document-protected="template"]')).forEach(wrapper => {
    if (wrapper.closest(`.${INLINE_ENTRY_CLASS}`)) return;
    const meaningfulChildren = Array.from(wrapper.childNodes).filter(node => (
      node.nodeType === 1 || (node.nodeType === 3 && Boolean(node.textContent?.trim()))
    ));
    if (meaningfulChildren.length !== 1 || meaningfulChildren[0]?.nodeType !== 1) return;
    const heading = meaningfulChildren[0] as Element;
    if (!headingAllowsEditableTail(heading)) return;
    wrapProtectedHeadingWithEditableTail(wrapper);
    upgraded = true;
  });
  return upgraded;
}

function protectTemplateTree(container: Element, templateId: string, path = 'root') {
  Array.from(container.childNodes).forEach((child, index) => {
    const childPath = `${path}.${index}`;
    if (child.nodeType === 3) {
      if (!child.textContent?.trim()) return;
      const paragraph = container.ownerDocument.createElement('p');
      child.replaceWith(paragraph);
      paragraph.append(child);
      protectElement(paragraph, {
        id: nextProtectedId('template', `${templateId}:${childPath}:${paragraph.outerHTML}`),
        kind: 'template',
        protection: 'template',
        sourceId: templateId
      });
      return;
    }
    if (child.nodeType !== 1) return;
    const element = child as Element;
    if (element.hasAttribute('data-document-composed-template')) {
      protectTemplateTree(element, templateId, childPath);
      return;
    }
    if (element.hasAttribute('data-document-protected') || element.hasAttribute('data-document-protected-note')) return;
    if (markTemplateInlineControl(element, templateId, childPath)) return;
    if (element.matches(EDITABLE_SELECTOR)) {
      markEditable(element);
      return;
    }

    const hasEditableDescendant = containsEditableRegion(element);
    if (element.querySelector(CLINICAL_INLINE_CONTROL_SELECTOR) && INLINE_CONTENT_HOST_TAGS.has(element.tagName)) {
      element.classList.add('document-inline-field-row');
      protectInlineTemplateTree(element, templateId, childPath);
      return;
    }
    if (TABLE_STRUCTURE_TAGS.has(element.tagName) || hasEditableDescendant) {
      protectTemplateTree(element, templateId, childPath);
      return;
    }
    if (blankEditableElement(element)) {
      markEditable(element);
      return;
    }
    if (headingAllowsEditableTail(element)) {
      const wrapper = protectElement(element, {
        id: nextProtectedId('template', `${templateId}:${childPath}:${element.outerHTML}`),
        kind: 'template',
        protection: 'template',
        sourceId: templateId
      });
      wrapProtectedHeadingWithEditableTail(wrapper);
      return;
    }
    if (CONTENT_HOST_TAGS.has(element.tagName)) {
      protectElementContents(element, {
        id: nextProtectedId('template', `${templateId}:${childPath}:${element.innerHTML}`),
        kind: 'template',
        protection: 'template',
        sourceId: templateId
      });
      return;
    }
    if (!meaningfulElement(element)) return;
    protectElement(element, {
      id: nextProtectedId('template', `${templateId}:${childPath}:${element.outerHTML}`),
      kind: 'template',
      protection: 'template',
      sourceId: templateId
    });
  });
}

function composeResolvedTemplateBodyHtml(source: string, options: ComposeDocumentTemplateBodyOptions = {}) {
  const templateId = safeIdentifier(options.templateId, 'template');
  const upgraded = protectLegacyImportedContentHtml(replaceFieldPlaceholdersInHtml(source));
  const body = parsedBody(upgraded);
  if (!body) {
    return `<div data-document-composed-template="true" data-document-composition-version="${COMPOSITION_VERSION}" data-document-template-id="${escapeHtmlAttribute(templateId)}" class="document-composed-template">${upgraded}</div><p data-document-editable="true" class="document-clinical-tail"></p>`;
  }
  const root = composedTemplateRoot(body, templateId);
  upgradeDocumentTextBoxElements(root);
  upgradeProtectedHeadingRows(root);
  protectTemplateTree(root, templateId);
  ensureClinicalDocumentTail(body, root);
  return body.innerHTML;
}

export function isComposedDocumentTemplateHtml(source: string) {
  return /data-document-composed-template\s*=\s*["']true["']/i.test(source);
}

/** Migrates old composed headings without rewriting documents that are already current. */
export function upgradeComposedDocumentTemplateHtml(source: string) {
  if (!isComposedDocumentTemplateHtml(source)) return source;
  const body = parsedBody(source);
  if (!body) return source;
  const root = body.querySelector('[data-document-composed-template="true"]');
  if (!root) return source;
  const upgradedHeadings = upgradeProtectedHeadingRows(root);
  const addedTail = ensureClinicalDocumentTail(body, root);
  const converted = replaceFieldPlaceholdersInHtml(body.innerHTML);
  if (!upgradedHeadings && !addedTail && converted === body.innerHTML) return source;
  return converted;
}

export function isLegacyWholePageDocumentHtml(source: string) {
  if (!source.trim()) return false;
  if (isComposedDocumentTemplateHtml(source)) return true;
  const body = parsedBody(source);
  if (!body) {
    return /<(?:article|main)\b|data-template-fixed-field|data-document-protected\s*=\s*["']template["']/i.test(source);
  }
  if (body.querySelector('article, main, [data-template-fixed-field], [data-document-protected="template"]')) return true;
  if (body.querySelector(EDITABLE_SELECTOR) && body.querySelector('h1, h2, table')) return true;
  return body.children.length >= 4 && Boolean(body.querySelector('h1') && body.querySelector('hr') && body.querySelector('h2, h3'));
}

/** Resolves a template and clinical token values into one editable document body. */
export function composeDocumentTemplateBodyHtml(
  bodyHtml: string,
  tokenValues: DocumentTemplateTokenValues,
  options: ComposeDocumentTemplateBodyOptions = {}
) {
  const values = normalizedTokenValues(tokenValues);
  const currentContent = values.get('document.content') || '';
  if (isLegacyWholePageDocumentHtml(currentContent)) {
    return composeResolvedTemplateBodyHtml(currentContent, options);
  }
  const protectedContent = protectLegacyImportedContentHtml(currentContent);
  const resolved = resolveTemplateTokens(bodyHtml, values, protectedContent);
  return composeResolvedTemplateBodyHtml(resolved, options);
}

/** Adds composed-template semantics to a saved full-page document without rebuilding its content. */
export function upgradeLegacyWholePageDocumentHtml(
  source: string,
  options: ComposeDocumentTemplateBodyOptions = {}
) {
  return composeResolvedTemplateBodyHtml(source, options);
}

/** Locks non-empty template blocks while leaving blank or explicitly editable regions available for clinical input. */
export function protectTemplatePresetHtml(source: string, options: ProtectTemplatePresetOptions = {}) {
  const content = source.trim();
  if (!content) return source;
  const templateId = safeIdentifier(options.templateId, 'template');
  if (typeof DOMParser === 'undefined') {
    const id = nextProtectedId('template', `${templateId}:${content}`);
    return `<section data-document-protected="template" data-document-protected-id="${escapeHtmlAttribute(id)}" data-document-source-kind="template" data-document-source-id="${escapeHtmlAttribute(templateId)}" data-document-protection-version="${PROTECTION_VERSION}" contenteditable="false" class="document-protected-block is-template">${content}</section>`;
  }

  const parsed = new DOMParser().parseFromString(source, 'text/html');
  Array.from(parsed.body.childNodes).forEach((child, index) => {
    if (child.nodeType === 3) {
      if (!child.textContent?.trim()) return;
      const paragraph = parsed.createElement('p');
      child.replaceWith(paragraph);
      paragraph.append(child);
      protectElement(paragraph, {
        id: nextProtectedId('template', `${templateId}:${index}:${paragraph.outerHTML}`),
        kind: 'template',
        protection: 'template',
        sourceId: templateId
      });
      return;
    }
    if (child.nodeType !== 1) return;
    const element = child as Element;
    if (element.hasAttribute('data-document-protected') || !meaningfulElement(element)) return;
    protectElement(element, {
      id: nextProtectedId('template', `${templateId}:${index}:${element.outerHTML}`),
      kind: 'template',
      protection: 'template',
      sourceId: templateId
    });
  });
  return parsed.body.innerHTML;
}

function legacySourceKind(element: Element): DocumentProtectedSourceKind {
  if (element.matches('[data-menstrual-history]')) return 'menstrual-history';
  if (element.matches('[data-periodontal-chart]')) {
    return element.getAttribute('data-periodontal-chart-type') === 'permanent-dentition'
      ? 'permanent-dentition'
      : 'periodontal';
  }
  if (element.matches('[data-score-kind], [data-score-record-id], .document-score-record')) return 'score';
  if (element.matches('[data-knowledge-base-id]')) return 'knowledge';
  if (element.querySelector('img[data-image-kind="nrs-face"]')) return 'nrs-face';
  return sourceKind(element.getAttribute('data-document-import-kind'));
}

function legacySourceId(element: Element) {
  return element.getAttribute('data-score-record-id')
    || element.getAttribute('data-knowledge-option-id')
    || element.getAttribute('data-menstrual-history')?.slice(0, 32)
    || element.getAttribute('data-periodontal-chart')?.slice(0, 32)
    || '';
}

/** Upgrades saved HTML produced before protected import wrappers were introduced. */
export function protectLegacyImportedContentHtml(source: string) {
  if (!source.trim() || typeof DOMParser === 'undefined') return source;
  const parsed = new DOMParser().parseFromString(source, 'text/html');
  const candidates = new Set<Element>(parsed.body.querySelectorAll(LEGACY_IMPORT_SELECTOR));
  parsed.body.querySelectorAll('img[data-image-kind="nrs-face"]').forEach(image => {
    candidates.add(image.closest('p') || image);
  });

  Array.from(candidates).forEach((element, index) => {
    if (!element.isConnected || element.closest('[data-document-protected]')) return;
    const kind = legacySourceKind(element);
    const sourceId = legacySourceId(element);
    const protectedId = nextProtectedId(kind, `${sourceId}:${index}:${element.outerHTML}`);
    const wrapper = protectElement(element, {
      id: protectedId,
      kind,
      protection: 'import',
      sourceId
    });
    const next = wrapper.nextElementSibling;
    if (next?.hasAttribute('data-document-protected-note')) {
      next.setAttribute('data-document-note-for', protectedId);
      if (!next.hasAttribute('data-document-source-kind')) next.setAttribute('data-document-source-kind', kind);
      return;
    }
    wrapper.insertAdjacentHTML('afterend', protectedNoteHtml(protectedId, kind));
  });
  return parsed.body.innerHTML;
}
