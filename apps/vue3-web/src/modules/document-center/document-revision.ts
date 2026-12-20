import {sanitizeDocumentHtml} from './document-rendering';

export {sanitizeDocumentHtml};

// Revision-trace rendering for stored document HTML.
// Version snapshots and revised documents are server-returned HTML: never
// inject them raw — render through sanitizeDocumentHtml (allowlist in
// document-rendering, keeps field nodes and ins/del traces). diffDocumentHtml
// produces a word/character level ins/del trace between two snapshots for
// the revision view (HmEditor-style 痕迹展示).

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[character] || character));
}

/** Visible text blocks of a snapshot, one entry per block element line. */
export function documentTextBlocks(html: string): string[] {
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, '\n').split('\n').map(line => line.trim()).filter(Boolean);
  }
  const parsed = new DOMParser().parseFromString(sanitizeDocumentHtml(html), 'text/html');
  const blocks: string[] = [];
  const blockSelector = 'p, h1, h2, h3, h4, li, tr, blockquote';
  const elements = parsed.body.querySelectorAll(blockSelector);
  if (!elements.length) {
    const text = (parsed.body.textContent || '').trim();
    return text ? text.split(/\n+/).map(line => line.trim()).filter(Boolean) : [];
  }
  elements.forEach(element => {
    // Skip containers whose block children will be visited themselves.
    if (element.querySelector(blockSelector) && element.tagName !== 'TR') return;
    const text = (element.textContent || '').replace(/\s+/g, ' ').trim();
    if (text) blocks.push(text);
  });
  return blocks;
}

function tokenize(text: string): string[] {
  // CJK characters are single tokens; latin/digit runs stay together so the
  // trace reads like a clinical revision, not a character soup.
  return text.match(/[A-Za-z0-9]+(?:[._/-][A-Za-z0-9]+)*|\s+|./g) || [];
}

type DiffOp = {kind: 'same' | 'ins' | 'del'; text: string};

function diffTokens(before: string[], after: string[]): DiffOp[] {
  const maxCells = 400_000;
  if (before.length * after.length > maxCells) {
    // Oversized snapshot: degrade to whole-block replace instead of hanging.
    return [
      ...(before.length ? [{kind: 'del' as const, text: before.join('')}] : []),
      ...(after.length ? [{kind: 'ins' as const, text: after.join('')}] : [])
    ];
  }
  const rows = before.length + 1;
  const cols = after.length + 1;
  const dp = new Uint32Array(rows * cols);
  for (let i = before.length - 1; i >= 0; i -= 1) {
    for (let j = after.length - 1; j >= 0; j -= 1) {
      dp[i * cols + j] = before[i] === after[j]
        ? dp[(i + 1) * cols + j + 1] + 1
        : Math.max(dp[(i + 1) * cols + j], dp[i * cols + j + 1]);
    }
  }
  const ops: DiffOp[] = [];
  const push = (kind: DiffOp['kind'], text: string) => {
    const last = ops[ops.length - 1];
    if (last && last.kind === kind) last.text += text;
    else ops.push({kind, text});
  };
  let i = 0;
  let j = 0;
  while (i < before.length && j < after.length) {
    if (before[i] === after[j]) { push('same', before[i]); i += 1; j += 1; }
    else if (dp[(i + 1) * cols + j] >= dp[i * cols + j + 1]) { push('del', before[i]); i += 1; }
    else { push('ins', after[j]); j += 1; }
  }
  while (i < before.length) { push('del', before[i]); i += 1; }
  while (j < after.length) { push('ins', after[j]); j += 1; }
  return ops;
}

/**
 * Revision trace HTML: unchanged text plain, additions in <ins class=
 * "emr-revision-ins">, removals in <del class="emr-revision-del">.
 * Block structure is flattened to paragraphs — this is a reading view for
 * 痕迹, not a print rendering.
 */
export function diffDocumentHtml(beforeHtml: string, afterHtml: string): string {
  const beforeBlocks = documentTextBlocks(beforeHtml);
  const afterBlocks = documentTextBlocks(afterHtml);
  const ops = diffTokens(
    tokenize(beforeBlocks.join('\n')),
    tokenize(afterBlocks.join('\n'))
  );
  const html = ops.map(op => {
    const text = escapeHtml(op.text).replace(/\n/g, '</p><p>');
    if (op.kind === 'ins') return `<ins class="emr-revision-ins">${text}</ins>`;
    if (op.kind === 'del') return `<del class="emr-revision-del">${text}</del>`;
    return text;
  }).join('');
  return `<p>${html}</p>`;
}

export function hasRevisionTraces(html: string) {
  return /<(ins|del)\b/i.test(html);
}
