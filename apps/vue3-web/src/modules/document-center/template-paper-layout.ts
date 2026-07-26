import type {PaperOrientation, PaperSize} from './document-center-api';

export type TemplatePaperMargins = {top: number; right: number; bottom: number; left: number};

export type TemplatePaperLayout = {
  widthMm: number;
  heightMm: number;
  contentWidthMm: number;
  contentHeightMm: number;
  isContentAreaValid: boolean;
  margins: TemplatePaperMargins;
};

export type TemplatePaginationMeasurement = {
  pageCount: number;
  hasHorizontalOverflow: boolean;
  hasVerticalOverflow: boolean;
  isPageLimitReached: boolean;
};

const PAPER_DIMENSIONS: Record<PaperSize, {widthMm: number; heightMm: number}> = {
  A3: {widthMm: 297, heightMm: 420},
  A4: {widthMm: 210, heightMm: 297},
  LABEL: {widthMm: 100, heightMm: 150}
};
const CONTROLLED_PAGE_RULE_START = '/* EMIS_TEMPLATE_PAGE_RULE_START */';
const CONTROLLED_PAGE_RULE_END = '/* EMIS_TEMPLATE_PAGE_RULE_END */';
export const MAX_TEMPLATE_PAGE_COUNT = 100;
export const DOCUMENT_HEADER_HEIGHT_MM = 14;
export const DOCUMENT_FOOTER_HEIGHT_MM = 10;
const ROOT_LAYOUT_PROPERTIES = new Set([
  'color', 'direction', 'font', 'font-family', 'font-feature-settings', 'font-kerning', 'font-optical-sizing',
  'font-size', 'font-stretch', 'font-style', 'font-variant', 'font-variation-settings', 'font-weight', 'hyphens',
  'letter-spacing', 'line-height', 'tab-size', 'text-align', 'text-indent', 'text-rendering', 'text-transform',
  'text-wrap', 'white-space', 'word-break', 'word-spacing', 'writing-mode'
]);

function normalizeMargin(value: number) {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
}

export function resolveTemplatePaperLayout(
  paperSize: PaperSize,
  orientation: PaperOrientation,
  margins: TemplatePaperMargins
): TemplatePaperLayout {
  const base = PAPER_DIMENSIONS[paperSize];
  const rotate = orientation === 'LANDSCAPE';
  const widthMm = rotate ? base.heightMm : base.widthMm;
  const heightMm = rotate ? base.widthMm : base.heightMm;
  const normalizedMargins = {
    top: normalizeMargin(margins.top),
    right: normalizeMargin(margins.right),
    bottom: normalizeMargin(margins.bottom),
    left: normalizeMargin(margins.left)
  };
  const printableWidthMm = widthMm - normalizedMargins.left - normalizedMargins.right;
  const printableHeightMm = heightMm - normalizedMargins.top - normalizedMargins.bottom;
  return {
    widthMm,
    heightMm,
    contentWidthMm: Math.max(1, printableWidthMm),
    contentHeightMm: Math.max(1, printableHeightMm),
    isContentAreaValid: printableWidthMm > 0 && printableHeightMm > 0,
    margins: normalizedMargins
  };
}

export function measureTemplatePagination(host: HTMLElement): TemplatePaginationMeasurement {
  const hostRect = host.getBoundingClientRect();
  const columnWidth = hostRect.width;
  if (columnWidth <= 0) {
    return {pageCount: 1, hasHorizontalOverflow: false, hasVerticalOverflow: false, isPageLimitReached: false};
  }
  const view = host.ownerDocument.defaultView || window;
  const parsedGap = Number.parseFloat(view.getComputedStyle(host).columnGap);
  const columnGap = Number.isFinite(parsedGap) ? parsedGap : 0;
  const columnStride = columnWidth + columnGap;
  const positionCache = new WeakMap<Element, boolean>();
  const isVisuallyOutOfFlow = (element: Element): boolean => {
    if (element === host) return false;
    const cached = positionCache.get(element);
    if (cached !== undefined) return cached;
    const style = view.getComputedStyle(element);
    const parentOutOfFlow = element.parentElement ? isVisuallyOutOfFlow(element.parentElement) : false;
    const result = parentOutOfFlow || style.position === 'absolute' || style.position === 'fixed';
    positionCache.set(element, result);
    return result;
  };
  let detectedPageCount = 1;
  let hasVerticalOverflow = false;
  const inspectRect = (rect: DOMRect) => {
    if (rect.width <= 0 && rect.height <= 0) return;
    const horizontalOffset = Math.max(0, rect.left - hostRect.left + 0.5);
    detectedPageCount = Math.max(detectedPageCount, 1 + Math.floor(horizontalOffset / Math.max(1, columnStride)));
    if (rect.top < hostRect.top - 2 || rect.bottom > hostRect.bottom + 2) hasVerticalOverflow = true;
  };
  const range = host.ownerDocument.createRange();
  const walker = host.ownerDocument.createTreeWalker(host, 4);
  let textNode = walker.nextNode();
  while (textNode) {
    const parent = textNode.parentElement;
    if (!parent || !isVisuallyOutOfFlow(parent)) {
      range.selectNodeContents(textNode);
      Array.from(range.getClientRects()).forEach(inspectRect);
    }
    textNode = walker.nextNode();
  }
  // Element fragments cover empty height blocks, replaced elements and pseudo-element-driven layout.
  host.querySelectorAll('*').forEach(element => {
    if (isVisuallyOutOfFlow(element)) return;
    Array.from(element.getClientRects()).forEach(inspectRect);
  });
  const isPageLimitReached = detectedPageCount > MAX_TEMPLATE_PAGE_COUNT;
  const pageCount = Math.min(MAX_TEMPLATE_PAGE_COUNT, detectedPageCount);
  const expectedFlowWidth = pageCount * columnWidth + (pageCount - 1) * columnGap;
  return {
    pageCount,
    hasHorizontalOverflow: host.scrollWidth > expectedFlowWidth + 3,
    hasVerticalOverflow,
    isPageLimitReached
  };
}

function rootLayoutDeclarations(rule: CSSStyleRule) {
  const hasRootSelector = rule.selectorText.split(',').some(selector => (
    /^(?:(?:html|:root)\s+)?body$|^html$|^:root$/i.test(selector.trim())
  ));
  if (!hasRootSelector) return '';
  const declarations: string[] = [];
  for (let index = 0; index < rule.style.length; index += 1) {
    const property = rule.style.item(index);
    if (!property.startsWith('--') && !ROOT_LAYOUT_PROPERTIES.has(property)) continue;
    const priority = rule.style.getPropertyPriority(property);
    declarations.push(`${property}: ${rule.style.getPropertyValue(property)}${priority ? ` !${priority}` : ''};`);
  }
  return declarations.length ? `:scope { ${declarations.join(' ')} }` : '';
}

function designerRuleText(rules: CSSRuleList, globalRules: string[]): string {
  const output: string[] = [];
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSStyleRule) {
      output.push(rule.cssText);
      const rootDeclarations = rootLayoutDeclarations(rule);
      if (rootDeclarations) output.push(rootDeclarations);
      continue;
    }
    const ruleText = rule.cssText.trimStart();
    if (/^@(?:page|import|keyframes|property|counter-style)\b/i.test(ruleText)) continue;
    if (/^@font-face\b/i.test(ruleText)) {
      globalRules.push(rule.cssText);
      continue;
    }
    const nestedRules = 'cssRules' in rule ? (rule as CSSRule & {cssRules: CSSRuleList}).cssRules : undefined;
    if (!nestedRules) continue;
    const nestedText = designerRuleText(nestedRules, globalRules);
    if (!nestedText) continue;
    if (rule instanceof CSSMediaRule) {
      if (/\bnot\s+print\b/i.test(rule.conditionText)) continue;
      if (/(^|\W)print(\W|$)/i.test(rule.conditionText)) {
        output.push(nestedText);
      } else if (/(^|\W)screen(\W|$)/i.test(rule.conditionText)) {
        continue;
      } else {
        output.push(`@media ${rule.conditionText} { ${nestedText} }`);
      }
      continue;
    }
    const blockStart = rule.cssText.indexOf('{');
    if (blockStart > 0) output.push(`${rule.cssText.slice(0, blockStart).trim()} { ${nestedText} }`);
  }
  return output.join('\n');
}

export function createTemplateDesignerCss(css: string, scopeSelector: string) {
  if (typeof CSSStyleSheet === 'undefined' || !css.trim()) return '';
  const sheet = new CSSStyleSheet();
  try {
    sheet.replaceSync(css);
  } catch {
    return '';
  }
  const globalRules: string[] = [];
  const scopedRules = designerRuleText(sheet.cssRules, globalRules);
  return [
    ...globalRules,
    scopedRules ? `@scope (${scopeSelector}) {\n${scopedRules}\n}` : ''
  ].filter(Boolean).join('\n');
}

function pageSizeValue(paperSize: PaperSize, orientation: PaperOrientation, layout: TemplatePaperLayout) {
  if (paperSize === 'LABEL') return `${layout.widthMm}mm ${layout.heightMm}mm`;
  return `${paperSize} ${orientation === 'LANDSCAPE' ? 'landscape' : 'portrait'}`;
}

function removeControlledPageRules(css: string) {
  let remaining = css;
  let start = remaining.indexOf(CONTROLLED_PAGE_RULE_START);
  while (start >= 0) {
    const end = remaining.indexOf(CONTROLLED_PAGE_RULE_END, start + CONTROLLED_PAGE_RULE_START.length);
    if (end < 0) break;
    remaining = `${remaining.slice(0, start)}${remaining.slice(end + CONTROLLED_PAGE_RULE_END.length)}`;
    start = remaining.indexOf(CONTROLLED_PAGE_RULE_START);
  }
  return remaining.trimEnd();
}

export function synchronizeTemplatePageCss(
  css: string,
  paperSize: PaperSize,
  orientation: PaperOrientation,
  layout: TemplatePaperLayout,
  reserved: {headerMm?: number; footerMm?: number} = {}
) {
  const size = pageSizeValue(paperSize, orientation, layout);
  const {top, right, bottom, left} = layout.margins;
  const effectiveTop = top + Math.max(0, reserved.headerMm || 0);
  const effectiveBottom = bottom + Math.max(0, reserved.footerMm || 0);
  const margin = `${effectiveTop}mm ${right}mm ${effectiveBottom}mm ${left}mm`;
  const userCss = removeControlledPageRules(css);
  const controlledRule = `${CONTROLLED_PAGE_RULE_START}\n@page {\n  size: ${size} !important;\n  margin: ${margin} !important;\n}\n${CONTROLLED_PAGE_RULE_END}`;
  return userCss ? `${userCss}\n\n${controlledRule}` : controlledRule;
}
