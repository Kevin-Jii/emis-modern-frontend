export type DocumentProtectedSourceKind =
  | 'exam'
  | 'imaging'
  | 'knowledge'
  | 'nrs-face'
  | 'other'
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

const PROTECTION_VERSION = '1';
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
  if (['exam', 'imaging', 'knowledge', 'nrs-face', 'periodontal', 'score', 'template', 'vitals'].includes(normalized)) {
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

export function createProtectedImportHtml(source: string, options: ProtectedImportHtmlOptions) {
  const content = source.trim();
  if (!content) return '';
  const kind = sourceKind(options.kind);
  const protectedId = safeIdentifier(options.id, nextProtectedId(kind));
  const block = `<section ${protectedBlockAttributes({...options, kind}, protectedId)}>${content}</section>`;
  return options.includeNote === false ? block : `${block}${protectedNoteHtml(protectedId, kind)}`;
}

function meaningfulElement(element: Element) {
  if (element.matches('[data-document-editable="true"], [data-document-protected-note]')) return false;
  if (element.textContent?.trim()) return true;
  return Boolean(element.querySelector('figure, hr, img, ol, svg, table, ul'));
}

function protectElement(
  element: Element,
  options: {id: string; kind: DocumentProtectedSourceKind; label?: string; protection: 'import' | 'template'; sourceId?: string}
) {
  const ownerDocument = element.ownerDocument;
  const wrapper = ownerDocument.createElement('section');
  wrapper.setAttribute('data-document-protected', options.protection);
  wrapper.setAttribute('data-document-protected-id', options.id);
  wrapper.setAttribute('data-document-source-kind', options.kind);
  wrapper.setAttribute('data-document-protection-version', PROTECTION_VERSION);
  wrapper.setAttribute('contenteditable', 'false');
  wrapper.className = `document-protected-block is-${options.protection}`;
  if (options.sourceId) wrapper.setAttribute('data-document-source-id', options.sourceId);
  if (options.label) wrapper.setAttribute('data-document-protected-label', options.label);
  element.replaceWith(wrapper);
  wrapper.append(element);
  return wrapper;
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
    if (!(child instanceof Element) || child.hasAttribute('data-document-protected') || !meaningfulElement(child)) return;
    protectElement(child, {
      id: nextProtectedId('template', `${templateId}:${index}:${child.outerHTML}`),
      kind: 'template',
      protection: 'template',
      sourceId: templateId
    });
  });
  return parsed.body.innerHTML;
}

function legacySourceKind(element: Element): DocumentProtectedSourceKind {
  if (element.matches('[data-periodontal-chart]')) return 'periodontal';
  if (element.matches('[data-score-kind], [data-score-record-id], .document-score-record')) return 'score';
  if (element.matches('[data-knowledge-base-id]')) return 'knowledge';
  if (element.querySelector('img[data-image-kind="nrs-face"]')) return 'nrs-face';
  return sourceKind(element.getAttribute('data-document-import-kind'));
}

function legacySourceId(element: Element) {
  return element.getAttribute('data-score-record-id')
    || element.getAttribute('data-knowledge-option-id')
    || element.getAttribute('data-periodontal-chart')?.slice(0, 32)
    || '';
}

/** Upgrades saved HTML produced before protected import wrappers were introduced. */
export function protectLegacyImportedContentHtml(source: string) {
  if (!source.trim() || typeof DOMParser === 'undefined') return source;
  const parsed = new DOMParser().parseFromString(source, 'text/html');
  const candidates = new Set<Element>(parsed.body.querySelectorAll([
    'figure[data-periodontal-chart]',
    'section[data-score-kind]',
    'section[data-score-record-id]',
    'section.document-score-record',
    'p[data-knowledge-base-id]'
  ].join(',')));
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
    if (next?.matches(`[data-document-protected-note][data-document-note-for="${CSS.escape(protectedId)}"]`)) return;
    wrapper.insertAdjacentHTML('afterend', protectedNoteHtml(protectedId, kind));
  });
  return parsed.body.innerHTML;
}
