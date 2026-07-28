import type {DocumentRecord, DocumentTemplate} from './document-center-api';
import {upgradeDocumentTextBoxElements} from './document-text-box';

export type DocumentTemplateWithRegions = DocumentTemplate;

export type ReadonlyDocumentRegions = {
  bodyHtml: string;
  headerHtml: string;
  footerHtml: string;
};

const CONTENT_TOKEN = /\{\{\s*document\.content\s*\}\}/i;
const CONTENT_TOKENS = /\{\{\s*document\.content\s*\}\}/gi;
const TEMPLATE_TOKEN = /\{\{\s*([\w.]+)\s*\}\}/g;
const DROP_CONTENT_TAGS = new Set([
  'base', 'button', 'embed', 'form', 'iframe', 'input', 'link', 'meta', 'object', 'option', 'script', 'select',
  'style', 'template', 'textarea'
]);
const ALLOWED_TAGS = new Set([
  'a', 'article', 'b', 'blockquote', 'br', 'caption', 'code', 'col', 'colgroup', 'dd', 'del', 'div', 'dl', 'dt',
  'em', 'figcaption', 'figure', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'i', 'img',
  'ins', 'li', 'main', 'mark', 'ol', 'p', 'path', 'pre', 's', 'section', 'small', 'span', 'strike', 'strong', 'sub',
  'sup', 'svg', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'u', 'ul', 'g'
]);
const GLOBAL_ATTRIBUTES = new Set(['class', 'dir', 'id', 'lang', 'role', 'style', 'title']);
const ELEMENT_ATTRIBUTES: Record<string, Set<string>> = {
  col: new Set(['span', 'width']),
  img: new Set(['alt', 'height', 'loading', 'src', 'width']),
  ol: new Set(['reversed', 'start', 'type']),
  path: new Set(['d', 'fill', 'fill-rule', 'stroke', 'stroke-linecap', 'stroke-linejoin', 'stroke-width']),
  svg: new Set(['focusable', 'height', 'preserveaspectratio', 'viewbox', 'width']),
  g: new Set(['transform']),
  td: new Set(['colspan', 'headers', 'rowspan']),
  th: new Set(['abbr', 'colspan', 'headers', 'rowspan', 'scope']),
  ul: new Set(['type'])
};
const ALLOWED_STYLE_PROPERTIES = new Set([
  'align-content', 'align-items', 'align-self', 'aspect-ratio', 'background-color', 'border', 'border-block',
  'border-block-end', 'border-block-start', 'border-bottom', 'border-collapse', 'border-color', 'border-inline',
  'border-inline-end', 'border-inline-start', 'border-left', 'border-radius', 'border-right', 'border-spacing',
  'border-style', 'border-top', 'border-width', 'box-sizing', 'break-after', 'break-before', 'break-inside', 'clear',
  'color', 'column-count', 'column-gap', 'column-width', 'display', 'flex', 'flex-basis', 'flex-direction', 'flex-flow',
  'flex-grow', 'flex-shrink', 'flex-wrap', 'float', 'font', 'font-family', 'font-size', 'font-stretch', 'font-style',
  'font-variant', 'font-weight', 'gap', 'grid', 'grid-area', 'grid-auto-columns', 'grid-auto-flow', 'grid-auto-rows',
  'grid-column', 'grid-column-end', 'grid-column-start', 'grid-row', 'grid-row-end', 'grid-row-start',
  'grid-template', 'grid-template-areas', 'grid-template-columns', 'grid-template-rows', 'height', 'hyphens',
  'justify-content', 'justify-items', 'justify-self', 'letter-spacing', 'line-height', 'list-style', 'list-style-position',
  'list-style-type', 'margin', 'margin-block', 'margin-block-end', 'margin-block-start', 'margin-bottom', 'margin-inline',
  'margin-inline-end', 'margin-inline-start', 'margin-left', 'margin-right', 'margin-top', 'max-height', 'max-width',
  'min-height', 'min-width', 'object-fit', 'orphans', 'overflow', 'overflow-wrap', 'overflow-x', 'overflow-y', 'padding',
  'padding-block', 'padding-block-end', 'padding-block-start', 'padding-bottom', 'padding-inline', 'padding-inline-end',
  'padding-inline-start', 'padding-left', 'padding-right', 'padding-top', 'page-break-after', 'page-break-before',
  'page-break-inside', 'table-layout', 'text-align', 'text-decoration', 'text-decoration-color', 'text-decoration-line',
  'text-decoration-style', 'text-indent', 'text-transform', 'vertical-align', 'white-space', 'widows', 'width',
  'word-break', 'word-spacing'
]);
const UNSAFE_STYLE_VALUE = /(?:expression\s*\(|javascript\s*:|vbscript\s*:|@import|behavior\s*:|-moz-binding|url\s*\()/i;
const SAFE_IMAGE_SOURCE = /^(?:(?:https?:)?\/\/|\/|\.\.?\/|blob:|data:image\/(?:png|jpe?g|gif|webp);base64,)/i;

function escapeHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character] || character));
}

function documentDate(value?: string) {
  if (!value) return new Date().toLocaleDateString('zh-CN');
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value.slice(0, 10) : date.toLocaleDateString('zh-CN');
}

function tokenValues(
  documentRecord: DocumentRecord,
  template: DocumentTemplateWithRegions,
  hospitalName: string,
  doctorName: string
) {
  return new Map<string, string>([
    ['document.id', escapeHtml(documentRecord.id)],
    ['document.title', escapeHtml(documentRecord.title)],
    ['document.date', escapeHtml(documentDate(documentRecord.updatedAt))],
    ['document.version', escapeHtml(documentRecord.version)],
    ['patient.name', escapeHtml(documentRecord.patientName)],
    ['patient.visitno', escapeHtml(documentRecord.visitNo)],
    ['doctor.name', escapeHtml(doctorName || documentRecord.updatedBy)],
    ['hospital.name', escapeHtml(hospitalName)],
    ['template.name', escapeHtml(template.name)]
  ]);
}

function resolveTokens(source: string, values: Map<string, string>) {
  return source.replace(TEMPLATE_TOKEN, (placeholder, token: string) => (
    token.toLowerCase() === 'document.content' ? placeholder : values.get(token.toLowerCase()) ?? placeholder
  ));
}

function sanitizeInlineStyle(source: string, ownerDocument: globalThis.Document) {
  const probe = ownerDocument.createElement('span');
  probe.style.cssText = source;
  const declarations: string[] = [];
  for (let index = 0; index < probe.style.length; index += 1) {
    const indexedStyle = probe.style as CSSStyleDeclaration & Record<number, string>;
    const property = (typeof probe.style.item === 'function' ? probe.style.item(index) : indexedStyle[index] || '').toLowerCase();
    const value = probe.style.getPropertyValue(property).trim();
    if (!ALLOWED_STYLE_PROPERTIES.has(property) || !value || UNSAFE_STYLE_VALUE.test(value)) continue;
    const priority = typeof probe.style.getPropertyPriority === 'function' ? probe.style.getPropertyPriority(property) : '';
    declarations.push(`${property}: ${value}${priority ? ' !important' : ''}`);
  }
  return declarations.join('; ');
}

function allowedAttribute(tagName: string, name: string) {
  return GLOBAL_ATTRIBUTES.has(name)
    || name.startsWith('aria-')
    || name.startsWith('data-')
    || ELEMENT_ATTRIBUTES[tagName]?.has(name) === true;
}

export function sanitizeDocumentHtml(source: string) {
  if (!source.trim() || typeof DOMParser === 'undefined') return '';
  const parsed = new DOMParser().parseFromString(source, 'text/html');
  upgradeDocumentTextBoxElements(parsed.body);
  for (const node of Array.from(parsed.body.querySelectorAll<HTMLElement>('*'))) {
    const tagName = node.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tagName)) {
      if (DROP_CONTENT_TAGS.has(tagName)) node.remove();
      else node.replaceWith(...Array.from(node.childNodes));
      continue;
    }
    for (const attribute of Array.from(node.attributes)) {
      const name = attribute.name.toLowerCase();
      if (!allowedAttribute(tagName, name)) {
        node.removeAttribute(attribute.name);
        continue;
      }
      if (name === 'style') {
        const style = sanitizeInlineStyle(attribute.value, parsed);
        if (style) node.setAttribute('style', style);
        else node.removeAttribute('style');
      }
      if ((name === 'fill' || name === 'stroke') && UNSAFE_STYLE_VALUE.test(attribute.value)) {
        node.removeAttribute(attribute.name);
      }
      if (tagName === 'img' && name === 'src' && !SAFE_IMAGE_SOURCE.test(attribute.value.trim())) {
        node.removeAttribute(attribute.name);
      }
    }
    if (tagName === 'a') {
      node.removeAttribute('href');
      node.removeAttribute('target');
      node.removeAttribute('rel');
    }
  }
  return parsed.body.innerHTML;
}

export function normalizeDocumentEditorHtml(source: string) {
  if (!source.trim() || typeof DOMParser === 'undefined') return source;
  const parsed = new DOMParser().parseFromString(source, 'text/html');
  upgradeDocumentTextBoxElements(parsed.body);
  for (const paragraph of Array.from(parsed.body.querySelectorAll('p'))) {
    const meaningfulNodes = Array.from(paragraph.childNodes).filter(node => (
      node.nodeType !== 8 && (node.nodeType !== 3 || Boolean(node.textContent?.trim()))
    ));
    if (meaningfulNodes.length !== 1) continue;
    const onlyNode = meaningfulNodes[0];
    if (onlyNode?.nodeType === 1 && (onlyNode as Element).tagName === 'BR') paragraph.replaceChildren();
  }
  return parsed.body.innerHTML;
}

export function hasComposedDocumentTemplateRoot(source: string) {
  const content = source.trim();
  if (!content) return false;
  if (typeof DOMParser === 'undefined') {
    return /^\s*(?:<!--[\s\S]*?-->\s*)*<[a-z][^>]*\sdata-document-composed-template(?:\s*=|\s|>)/i.test(source);
  }
  const parsed = new DOMParser().parseFromString(source, 'text/html');
  for (const child of Array.from(parsed.body.childNodes)) {
    if (child.nodeType === 8 || (child.nodeType === 3 && !child.textContent?.trim())) continue;
    return child.nodeType === 1 && (child as Element).hasAttribute('data-document-composed-template');
  }
  return false;
}

export function renderReadonlyDocumentRegions(input: {
  document: DocumentRecord;
  template: DocumentTemplateWithRegions;
  hospitalName?: string;
  doctorName?: string;
}): ReadonlyDocumentRegions {
  const values = tokenValues(input.document, input.template, input.hospitalName || '', input.doctorName || '');
  const content = sanitizeDocumentHtml(resolveTokens(input.document.contentHtml || '', values).replace(CONTENT_TOKENS, ''));
  const templateBody = resolveTokens(input.template.bodyHtml || '', values);
  let bodyHtml = content;
  if (!hasComposedDocumentTemplateRoot(content) && CONTENT_TOKEN.test(templateBody)) {
    let inserted = false;
    const composed = templateBody.replace(CONTENT_TOKENS, () => {
      if (inserted) return '';
      inserted = true;
      return content;
    });
    bodyHtml = sanitizeDocumentHtml(composed);
  }
  return {
    bodyHtml,
    headerHtml: sanitizeDocumentHtml(resolveTokens(input.template.headerHtml || '', values).replace(CONTENT_TOKENS, '')),
    footerHtml: sanitizeDocumentHtml(resolveTokens(input.template.footerHtml || '', values).replace(CONTENT_TOKENS, ''))
  };
}

export function renderPageTokens(source: string, pageNumber: number, pageCount: number) {
  return source
    .replace(/\{\{\s*page\.number\s*\}\}/gi, String(pageNumber))
    .replace(/\{\{\s*page\.count\s*\}\}/gi, String(pageCount));
}
