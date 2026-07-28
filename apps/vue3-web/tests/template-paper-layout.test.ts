import assert from 'node:assert/strict';
import test from 'node:test';
import {
  flowPageCountFromScrollWidth,
  paginationRectOverflowsColumn,
  pseudoContentIsRendered,
  resolveTemplatePaperLayout,
  synchronizeTemplatePageCss
} from '../src/modules/document-center/template-paper-layout.ts';

test('A3 and A4 paper layouts retain their physical dimensions', () => {
  const a4 = resolveTemplatePaperLayout('A4', 'PORTRAIT', {top: 16, right: 16, bottom: 16, left: 16});
  const a3Landscape = resolveTemplatePaperLayout('A3', 'LANDSCAPE', {top: 10, right: 12, bottom: 14, left: 16});

  assert.deepEqual([a4.widthMm, a4.heightMm, a4.contentWidthMm, a4.contentHeightMm], [210, 297, 178, 265]);
  assert.deepEqual(
    [a3Landscape.widthMm, a3Landscape.heightMm, a3Landscape.contentWidthMm, a3Landscape.contentHeightMm],
    [420, 297, 392, 273]
  );
});

test('controlled print CSS scales periodontal sheets to the printable paper width', () => {
  const a4 = resolveTemplatePaperLayout('A4', 'PORTRAIT', {top: 16, right: 16, bottom: 16, left: 16});
  const a3 = resolveTemplatePaperLayout('A3', 'PORTRAIT', {top: 16, right: 16, bottom: 16, left: 16});
  const a4Css = synchronizeTemplatePageCss('', 'A4', 'PORTRAIT', a4);
  const a3Css = synchronizeTemplatePageCss('', 'A3', 'PORTRAIT', a3);

  assert.match(a4Css, /figure\[data-periodontal-chart-type="periodontal"\]/);
  assert.match(a4Css, /width: 1100px !important/);
  assert.match(a4Css, /zoom: 0\.6115962777380101 !important/);
  assert.match(a3Css, /zoom: 0\.910522548317824 !important/);
});

test('pagination recovers page count from the actual multicolumn flow width', () => {
  const columnWidth = 672;
  const columnGap = 140;

  assert.equal(flowPageCountFromScrollWidth(672, columnWidth, columnGap), 1);
  assert.equal(flowPageCountFromScrollWidth(674, columnWidth, columnGap), 1);
  assert.equal(flowPageCountFromScrollWidth(1484, columnWidth, columnGap), 2);
  assert.equal(flowPageCountFromScrollWidth(2296, columnWidth, columnGap), 3);
  assert.equal(flowPageCountFromScrollWidth(1600, columnWidth, columnGap), 1);
  assert.equal(flowPageCountFromScrollWidth(3100, columnWidth, columnGap), 1);
  assert.equal(flowPageCountFromScrollWidth(Number.NaN, columnWidth, columnGap), 1);
});

test('pagination distinguishes column fragments from a single element spanning page widths', () => {
  const columnWidth = 672;
  const columnGap = 140;

  assert.equal(paginationRectOverflowsColumn(0, 672, 0, columnWidth, columnGap), false);
  assert.equal(paginationRectOverflowsColumn(812, 672, 0, columnWidth, columnGap), false);
  assert.equal(paginationRectOverflowsColumn(0, 1484, 0, columnWidth, columnGap), true);
  assert.equal(paginationRectOverflowsColumn(700, 40, 0, columnWidth, columnGap), true);
});

test('pagination treats generated pseudo content as rendered overflow evidence', () => {
  assert.equal(pseudoContentIsRendered('none'), false);
  assert.equal(pseudoContentIsRendered('normal'), false);
  assert.equal(pseudoContentIsRendered('""'), false);
  assert.equal(pseudoContentIsRendered("''"), false);
  assert.equal(pseudoContentIsRendered('"打印标题"'), true);
  assert.equal(pseudoContentIsRendered('counter(page)'), true);
});
