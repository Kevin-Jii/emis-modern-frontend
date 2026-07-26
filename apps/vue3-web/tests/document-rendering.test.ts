import assert from 'node:assert/strict';
import test from 'node:test';
import {hasComposedDocumentTemplateRoot} from '../src/modules/document-center/document-rendering.ts';

test('composed document marker is accepted only on the first root element', () => {
  assert.equal(hasComposedDocumentTemplateRoot(
    '<!-- editor metadata --><article data-document-composed-template="template-1"><p>正文</p></article>'
  ), true);
  assert.equal(hasComposedDocumentTemplateRoot(
    '<article><section data-document-composed-template="template-1">嵌套标记</section></article>'
  ), false);
  assert.equal(hasComposedDocumentTemplateRoot('<article><p>普通正文</p></article>'), false);
});
