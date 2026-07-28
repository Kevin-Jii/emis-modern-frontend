export const DOCUMENT_TEXT_BOX_HINT = '请输入内容';
export const DOCUMENT_TEXT_BOX_FIELD_NODE = 'documentTextBoxField';
export const DOCUMENT_TEXT_BOX_INNER_WIDTH = '6em';

export const DOCUMENT_TEXT_BOX_OUTER_STYLE = [
  'display:inline-flex',
  'align-items:baseline',
  'color:#1677ff',
  'border:0',
  'background:transparent',
  'vertical-align:baseline',
  'line-height:inherit'
].join(';');

export const DOCUMENT_TEXT_BOX_CONTENT_STYLE = [
  'display:inline-block',
  `min-width:${DOCUMENT_TEXT_BOX_INNER_WIDTH}`,
  'color:#1677ff',
  'text-align:center',
  'white-space:pre-wrap'
].join(';');

export function createDocumentTextBoxContent(text = DOCUMENT_TEXT_BOX_HINT) {
  const content = String(text || DOCUMENT_TEXT_BOX_HINT);
  return {
    type: DOCUMENT_TEXT_BOX_FIELD_NODE,
    attrs: {placeholder: DOCUMENT_TEXT_BOX_HINT},
    content: [{type: 'text', text: content}]
  };
}

function removeAdjacentBracket(node: ChildNode | null, side: 'end' | 'start') {
  if (!node) return;
  if (node.nodeType === 1) {
    const value = node.textContent || '';
    const bracketPattern = side === 'end' ? /^[【\[]$/ : /^[】\]]$/;
    if (bracketPattern.test(value.trim())) node.remove();
    return;
  }
  if (node.nodeType !== 3) return;
  const value = node.textContent || '';
  const bracketPattern = side === 'end' ? /[【\[]$/ : /^[】\]]/;
  const normalized = value.replace(bracketPattern, '');
  if (normalized) node.textContent = normalized;
  else node.remove();
}

function textBoxBracket(ownerDocument: Document, value: '[' | ']') {
  const bracket = ownerDocument.createElement('span');
  bracket.setAttribute('data-document-textbox-bracket', 'true');
  bracket.setAttribute('aria-hidden', 'true');
  bracket.setAttribute('contenteditable', 'false');
  bracket.setAttribute('style', 'color:#1677ff;flex:0 0 auto');
  bracket.textContent = value;
  return bracket;
}

/** Upgrades legacy `【<span data-document-textbox>...</span>】` fields in saved HTML. */
export function upgradeDocumentTextBoxElements(root: ParentNode) {
  let upgraded = false;
  Array.from(root.querySelectorAll<HTMLElement>('span[data-document-textbox]')).forEach(field => {
    const currentContent = field.querySelector<HTMLElement>(':scope > [data-document-textbox-content]');
    if (field.getAttribute('data-document-textbox-field') === 'true' && currentContent) return;

    removeAdjacentBracket(field.previousSibling, 'end');
    removeAdjacentBracket(field.nextSibling, 'start');

    const ownerDocument = field.ownerDocument;
    const content = ownerDocument.createElement('span');
    content.setAttribute('data-document-textbox-content', 'true');
    content.setAttribute('data-document-textbox-placeholder', DOCUMENT_TEXT_BOX_HINT);
    content.setAttribute('style', DOCUMENT_TEXT_BOX_CONTENT_STYLE);
    const originalNodes = Array.from(field.childNodes);
    if (field.textContent?.trim() === '请输入文本') {
      content.textContent = DOCUMENT_TEXT_BOX_HINT;
    } else if (originalNodes.length) {
      content.append(...originalNodes);
    } else {
      content.textContent = DOCUMENT_TEXT_BOX_HINT;
    }

    field.replaceChildren(
      textBoxBracket(ownerDocument, '['),
      content,
      textBoxBracket(ownerDocument, ']')
    );
    field.setAttribute('data-document-textbox', 'true');
    field.setAttribute('data-document-textbox-field', 'true');
    field.setAttribute('data-document-textbox-placeholder', DOCUMENT_TEXT_BOX_HINT);
    field.setAttribute('style', DOCUMENT_TEXT_BOX_OUTER_STYLE);
    field.classList.add('document-inline-textbox');
    upgraded = true;
  });
  return upgraded;
}
