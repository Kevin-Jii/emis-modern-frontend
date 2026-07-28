import assert from 'node:assert/strict';
import test from 'node:test';
import {Editor} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import {DOMParser as ProseMirrorDOMParser, DOMSerializer as ProseMirrorDOMSerializer} from '@tiptap/pm/model';
import {DOMParser as LinkedomDOMParser} from 'linkedom';
import {
  createDocumentFormattingExtensions,
  documentPositionIsClinicalEditable,
  documentSelectionIsClinicalEditable,
  documentSelectionHighlightRange,
  documentTransactionPreservesProtectedContent,
  DocumentCheckboxNode,
  DocumentImageNode,
  DocumentKnowledgeParagraphAttributes,
  MenstrualHistoryNode,
  PeriodontalChartNode,
  DocumentProtectedBlockNode,
  DocumentProtectedContentGuard,
  DocumentProtectedInlineNode,
  DocumentProtectedNoteNode,
  DocumentRadioNode,
  DocumentTemplateContainerNode,
  DocumentTemplateStructureAttributes,
  DocumentTextBoxFieldNode,
  DocumentTextBoxMark
} from '../src/modules/document-center/document-editor-extensions.ts';
import {
  createDocumentTextBoxContent,
  DOCUMENT_TEXT_BOX_HINT,
  DOCUMENT_TEXT_BOX_INNER_WIDTH
} from '../src/modules/document-center/document-text-box.ts';
import {createMenstrualHistoryPayload, renderMenstrualHistoryHtml} from '../src/modules/document-center/menstrual-history.ts';
import {createPeriodontalChartPayload, renderPeriodontalChartHtml} from '../src/modules/document-center/periodontal-chart.ts';
import {
  composeDocumentTemplateBodyHtml,
  createProtectedImportHtml,
  isLegacyWholePageDocumentHtml,
  protectLegacyImportedContentHtml,
  protectTemplatePresetHtml,
  upgradeComposedDocumentTemplateHtml,
  upgradeLegacyWholePageDocumentHtml
} from '../src/modules/document-center/document-protected-content.ts';
import {normalizeDocumentEditorHtml, sanitizeDocumentHtml} from '../src/modules/document-center/document-rendering.ts';

class BrowserLikeDOMParser {
  parseFromString(source: string, mimeType: DOMParserSupportedType) {
    return new LinkedomDOMParser().parseFromString(
      `<!doctype html><html><head></head><body>${source}</body></html>`,
      mimeType
    ) as unknown as Document;
  }
}

Object.defineProperty(globalThis, 'DOMParser', {configurable: true, value: BrowserLikeDOMParser});

function parsedTestBody(source: string) {
  return new BrowserLikeDOMParser().parseFromString(source, 'text/html').body;
}

test('document editor registers highlighting, tables, and medical expression nodes', () => {
  const extensions = createDocumentFormattingExtensions();
  const byName = new Map(extensions.map(extension => [extension.name, extension]));

  assert.equal(byName.has('highlight'), true);
  assert.equal(byName.get('highlight')?.options.multicolor, true);
  assert.equal(byName.has('tableKit'), true);
  assert.equal(byName.has('documentCheckbox'), true);
  assert.equal(byName.has('documentRadio'), true);
  assert.equal(byName.has('documentImage'), true);
  assert.equal(byName.has('documentTextBox'), true);
  assert.equal(byName.has('documentTextBoxField'), true);
  assert.equal(byName.has('documentKnowledgeParagraphAttributes'), true);
  assert.equal(byName.has('documentProtectedBlock'), true);
  assert.equal(byName.has('documentProtectedInline'), true);
  assert.equal(byName.has('documentProtectedNote'), true);
  assert.equal(byName.has('documentProtectedContentGuard'), true);
  assert.equal(byName.has('periodontalChart'), true);
  assert.equal(byName.has('menstrualHistory'), true);
});

test('medical expression nodes round trip menstrual history and permanent dentition metadata', () => {
  const menstrual = createMenstrualHistoryPayload({
    top: '13岁',
    left: '5天',
    right: '28天',
    bottom: '2026-07-27'
  });
  const permanentDentition = createPeriodontalChartPayload({18: ['P', 'B']}, ['18'], 'permanent-dentition');
  const editor = new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {type: 'doc', content: [{type: 'paragraph'}]}
  });
  try {
    const parsed = ProseMirrorDOMParser.fromSchema(editor.schema).parse(parsedTestBody(
      `${renderMenstrualHistoryHtml(menstrual)}${renderPeriodontalChartHtml(permanentDentition)}`
    ));
    assert.equal(parsed.child(0).type.name, 'menstrualHistory');
    assert.equal(parsed.child(1).type.name, 'periodontalChart');
    assert.match(String(parsed.child(0).attrs.payload || ''), /^[A-Za-z0-9+/]+={0,2}$/);
    assert.match(String(parsed.child(1).attrs.payload || ''), /permanent-dentition/);
  } finally {
    editor.destroy();
  }

  const renderMenstrual = MenstrualHistoryNode.config.renderText;
  const renderDental = PeriodontalChartNode.config.renderText;
  assert.ok(renderMenstrual);
  assert.ok(renderDental);
  assert.equal(renderMenstrual.call(MenstrualHistoryNode, {node: {attrs: {payload: ''}}} as never), '月经史');
  assert.equal(renderDental.call(PeriodontalChartNode, {
    node: {attrs: {payload: encodeURIComponent(JSON.stringify(permanentDentition))}}
  } as never), '恒牙牙位图');
});

test('periodontal nodes preserve the printable paper width through editor serialization', () => {
  const payload = createPeriodontalChartPayload({}, [], 'periodontal');
  const editor = new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {type: 'doc', content: [{type: 'paragraph'}]}
  });
  try {
    const parsed = ProseMirrorDOMParser.fromSchema(editor.schema).parse(parsedTestBody(
      renderPeriodontalChartHtml(payload, {contentWidthMm: 265})
    ));
    assert.equal(parsed.child(0).type.name, 'periodontalChart');
    assert.equal(parsed.child(0).attrs.contentWidthMm, 265);
    assert.equal(editor.commands.setContent(parsed.toJSON()), true);

    const outputDocument = new BrowserLikeDOMParser().parseFromString('', 'text/html');
    const container = outputDocument.createElement('div');
    container.appendChild(ProseMirrorDOMSerializer.fromSchema(editor.schema).serializeFragment(
      editor.state.doc.content,
      {document: outputDocument}
    ));
    assert.match(container.innerHTML, /data-periodontal-content-width-mm="265"/);
    assert.match(container.innerHTML, /zoom:var\(--periodontal-chart-scale,0\.910522548317824\)/);
  } finally {
    editor.destroy();
  }
});

test('medical expression imports keep dedicated protection kinds and editable notes', () => {
  const menstrual = renderMenstrualHistoryHtml(createMenstrualHistoryPayload({top: '13岁'}));
  const permanentDentition = renderPeriodontalChartHtml(
    createPeriodontalChartPayload({11: ['M']}, ['11'], 'permanent-dentition')
  );
  const upgraded = protectLegacyImportedContentHtml(`${menstrual}${permanentDentition}`);
  const body = parsedTestBody(upgraded);
  const protectedBlocks = Array.from(body.querySelectorAll('[data-document-protected="import"]'));
  const notes = Array.from(body.querySelectorAll('[data-document-protected-note]'));

  assert.deepEqual(protectedBlocks.map(item => item.getAttribute('data-document-source-kind')), [
    'menstrual-history',
    'permanent-dentition'
  ]);
  assert.equal(notes.length, 2);
  assert.equal(notes.every(note => note.querySelector('[data-document-note-content]') !== null), true);
});

test('protected import HTML persists source metadata and a printable editable note', () => {
  const html = createProtectedImportHtml('<h3>生命体征</h3><p>体温 36.8 ℃</p>', {
    id: 'vital-20260727-1',
    kind: 'vitals',
    label: '生命体征',
    sourceId: 'record-42'
  });

  assert.match(html, /data-document-protected="import"/);
  assert.match(html, /data-document-protected-id="vital-20260727-1"/);
  assert.match(html, /data-document-source-kind="vitals"/);
  assert.match(html, /data-document-source-id="record-42"/);
  assert.match(html, /contenteditable="false"/);
  assert.match(html, /data-document-protected-note="true"/);
  assert.match(html, /data-document-note-for="vital-20260727-1"/);
  assert.match(html, /data-document-note-content="true"/);
  assert.match(html, />备注：<\/span>/);
});

test('template preset HTML is marked as protected content with a stable template source', () => {
  const source = '<h1>急诊首次病程记录</h1><p>患者：张三</p>';
  const html = protectTemplatePresetHtml(source, {templateId: 'emergency-first-course'});

  assert.match(html, /data-document-protected="template"/);
  assert.match(html, /data-document-source-kind="template"/);
  assert.match(html, /data-document-source-id="emergency-first-course"/);
  assert.match(html, /data-document-protected-id="protected-template-/);
  assert.match(html, /contenteditable="false"/);
});

test('composed template bodies lock fixed article children but keep the clinical slot editable', () => {
  const imported = createProtectedImportHtml('<section><h3>检查检验</h3><p>血红蛋白 126 g/L</p></section>', {
    id: 'exam-42',
    kind: 'exam',
    sourceId: 'report-42'
  });
  const html = composeDocumentTemplateBodyHtml(
    '<article><h1 data-template-fixed-field="title">{{document.title}}</h1><p data-template-fixed-field="patient">患者：{{patient.name}}</p><div>{{document.content}}</div><p data-template-fixed-field="doctor">医师：{{doctor.name}}</p></article>',
    {
      'document.content': `<p>患者咳嗽三天</p>${imported}`,
      'document.title': '急诊首次病程记录',
      'doctor.name': '张医生',
      'patient.name': '李患者'
    },
    {templateId: 'first-course'}
  );
  const body = parsedTestBody(html);
  const root = body.querySelector('[data-document-composed-template="true"]');
  const article = body.querySelector('article');
  const contentSlot = body.querySelector('[data-document-content-slot="true"]');

  assert.ok(root);
  assert.equal(root.getAttribute('data-document-template-id'), 'first-course');
  assert.ok(article);
  assert.equal(article.closest('[data-document-protected]'), null);
  assert.equal(article.querySelector('h1')?.closest('[data-document-protected]')?.getAttribute('data-document-protected'), 'template');
  assert.equal(article.querySelector('[data-template-fixed-field="patient"]')?.closest('[data-document-protected]')?.getAttribute('data-document-protected'), 'template');
  assert.equal(article.querySelector('[data-template-fixed-field="doctor"]')?.closest('[data-document-protected]')?.getAttribute('data-document-protected'), 'template');
  assert.ok(contentSlot);
  assert.equal(contentSlot.getAttribute('data-document-editable'), 'true');
  assert.equal(contentSlot.closest('[data-document-protected]'), null);
  assert.equal(contentSlot.textContent?.includes('患者咳嗽三天'), true);
  assert.equal(contentSlot.querySelectorAll('[data-document-protected="import"]').length, 1);
  assert.equal(contentSlot.querySelectorAll('[data-document-protected-note]').length, 1);
  assert.equal(html.includes('{{'), false);
});

test('clinical templates keep fixed inline labels locked while text boxes and the trailing area stay editable', () => {
  const html = composeDocumentTemplateBodyHtml(
    '<article><p data-template-fixed-field="contact-phone"><strong>联系电话：</strong>【<span data-document-textbox>请输入文本</span>】</p></article>',
    {},
    {templateId: 'inline-contact'}
  );
  const body = parsedTestBody(html);
  const field = body.querySelector('[data-document-textbox]');
  const tail = body.querySelector('p.document-clinical-tail[data-document-editable="true"]');

  assert.ok(field, 'the composed template should retain the text box');
  assert.equal(field.closest('[data-document-protected]'), null);
  assert.ok(body.querySelectorAll('[data-document-protected-inline="true"]').length >= 1, 'fixed inline labels should be protected');
  assert.ok(tail, 'the composed template should append an editable tail');

  const parserEditor = new Editor({
    extensions: [
      StarterKit,
      ...createDocumentFormattingExtensions({preserveTemplateStructure: true, protectTemplateFields: true})
    ],
    content: {type: 'doc', content: [{type: 'paragraph'}]}
  });
  const parsed = ProseMirrorDOMParser.fromSchema(parserEditor.schema).parse(parsedTestBody(normalizeDocumentEditorHtml(html)));
  parserEditor.destroy();
  const editor = new Editor({
    extensions: [
      StarterKit,
      ...createDocumentFormattingExtensions({preserveTemplateStructure: true, protectTemplateFields: true})
    ],
    content: parsed.toJSON()
  });
  try {
    let fieldPosition = -1;
    let fieldSize = 0;
    let fieldTextLength = 0;
    let fixedInlineTextPosition = -1;
    let rootPosition = -1;
    let rootSize = 0;
    let tailPosition = -1;
    editor.state.doc.descendants((node, position) => {
      if (node.type.name === 'documentTextBoxField') {
        fieldPosition = position;
        fieldSize = node.nodeSize;
        fieldTextLength = node.textContent.length;
      }
      if (node.type.name === 'documentProtectedInline' && fixedInlineTextPosition < 0) {
        fixedInlineTextPosition = position + 1;
      }
      if (node.type.name === 'documentTemplateContainer' && node.attrs.composedTemplate) {
        rootPosition = position;
        rootSize = node.nodeSize;
      }
      if (node.type.name === 'paragraph' && String(node.attrs.htmlClass || '').includes('document-clinical-tail')) {
        tailPosition = position;
      }
    });

    assert.ok(fieldPosition >= 0, 'the parsed editor should contain the text box field node');
    assert.ok(fixedInlineTextPosition >= 0, 'the parsed editor should contain a protected inline label');
    assert.ok(rootPosition >= 0, 'the parsed editor should contain the composed root');
    assert.ok(tailPosition >= 0, 'the parsed editor should preserve the editable tail');
    assert.equal(documentPositionIsClinicalEditable(editor.state.doc, fieldPosition + 1), true, 'text box content should be editable');
    assert.equal(documentSelectionIsClinicalEditable(
      editor.state.doc,
      fieldPosition + 1,
      fieldPosition + 1 + fieldTextLength
    ), true, 'a selection inside one text box should be editable');
    assert.equal(documentSelectionIsClinicalEditable(
      editor.state.doc,
      fixedInlineTextPosition,
      fieldPosition + 1
    ), false, 'a selection crossing fixed template content should stay locked');
    assert.equal(documentPositionIsClinicalEditable(editor.state.doc, rootPosition + rootSize - 1), false);
    assert.equal(documentPositionIsClinicalEditable(editor.state.doc, rootPosition + rootSize), true, 'positions after the template should be editable');
    assert.equal(documentPositionIsClinicalEditable(editor.state.doc, tailPosition + 1), true, 'the tail paragraph should be editable');

    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.insertText('13920631008', fieldPosition + 1, fieldPosition + 1 + fieldTextLength),
      editor.state,
      true
    ), true, 'text box content changes should pass the protection guard');
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.delete(fieldPosition, fieldPosition + fieldSize),
      editor.state,
      true
    ), false);
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.insertText('修改', fixedInlineTextPosition, fixedInlineTextPosition + 1),
      editor.state,
      true
    ), false);

    const insertedParagraph = editor.schema.nodes.paragraph?.create(undefined, editor.schema.text('额外内容'));
    assert.ok(insertedParagraph);
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.insert(rootPosition + rootSize - 1, insertedParagraph),
      editor.state,
      true
    ), false);
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.insertText('模板后可填写', tailPosition + 1),
      editor.state,
      true
    ), true, 'tail paragraph changes should pass the protection guard');
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.split(tailPosition + 1),
      editor.state,
      true
    ), true, 'the trailing editable area should allow creating another paragraph');
  } finally {
    editor.destroy();
  }

  assert.equal(DocumentProtectedInlineNode.name, 'documentProtectedInline');
  assert.equal(DocumentTextBoxFieldNode.name, 'documentTextBoxField');
});

test('template fillable controls keep their clinical shells while values remain editable', () => {
  const html = composeDocumentTemplateBodyHtml(`
    <article>
      <p data-template-fixed-field="allergy">过敏史：<span data-fillable-underline="true">填写内容</span></p>
      <p data-template-fixed-field="consent">知情选择：<span data-document-checkbox="true" data-checked="false">☐</span> 同意 <span data-document-checkbox="true" data-checked="false">☐</span> 拒绝</p>
      <p data-template-fixed-field="sex">性别：<span data-document-radio="true" data-checked="true">◉</span> 男 <span data-document-radio="true" data-checked="false">○</span> 女</p>
    </article>
  `, {}, {templateId: 'clinical-controls'});
  const body = parsedTestBody(html);
  const fillableElement = body.querySelector('[data-fillable-underline]');
  const choiceElements = Array.from(body.querySelectorAll('[data-document-checkbox], [data-document-radio]'));

  assert.ok(fillableElement?.getAttribute('data-document-template-control-id'));
  assert.equal(fillableElement?.getAttribute('contenteditable'), 'true');
  assert.equal(fillableElement?.closest('[data-document-protected]'), null);
  assert.equal(choiceElements.length, 4);
  assert.equal(choiceElements.every(element => Boolean(element.getAttribute('data-document-template-control-id'))), true);
  assert.equal(choiceElements.every(element => element.closest('[data-document-protected]') === null), true);
  assert.ok(body.querySelectorAll('[data-document-protected-inline="true"]').length >= 4);

  const parserEditor = new Editor({
    extensions: [
      StarterKit,
      ...createDocumentFormattingExtensions({preserveTemplateStructure: true, protectTemplateFields: true})
    ],
    content: {type: 'doc', content: [{type: 'paragraph'}]}
  });
  const parsed = ProseMirrorDOMParser.fromSchema(parserEditor.schema).parse(
    parsedTestBody(normalizeDocumentEditorHtml(html))
  );
  parserEditor.destroy();
  const editor = new Editor({
    extensions: [
      StarterKit,
      ...createDocumentFormattingExtensions({preserveTemplateStructure: true, protectTemplateFields: true})
    ],
    content: parsed.toJSON()
  });

  try {
    let fillablePosition = -1;
    let fillableLength = 0;
    let fillableNode: ReturnType<typeof editor.state.doc.nodeAt>;
    let fixedInlineTextPosition = -1;
    let tailPosition = -1;
    const checkboxPositions: number[] = [];
    const radioPositions: number[] = [];
    editor.state.doc.descendants((node, position) => {
      const fillableMark = node.marks.find(mark => (
        mark.type.name === 'fillableUnderline' && Boolean(mark.attrs.templateControlId)
      ));
      if (node.isText && fillableMark && fillablePosition < 0) {
        fillablePosition = position;
        fillableLength = node.nodeSize;
        fillableNode = node;
      }
      if (node.type.name === 'documentProtectedInline' && fixedInlineTextPosition < 0) {
        fixedInlineTextPosition = position + 1;
      }
      if (node.type.name === 'documentCheckbox') checkboxPositions.push(position);
      if (node.type.name === 'documentRadio') radioPositions.push(position);
      if (node.type.name === 'paragraph' && String(node.attrs.htmlClass || '').includes('document-clinical-tail')) {
        tailPosition = position;
      }
    });

    assert.ok(fillablePosition >= 0);
    assert.ok(fillableNode);
    assert.ok(fixedInlineTextPosition >= 0);
    assert.ok(tailPosition >= 0);
    assert.equal(checkboxPositions.length, 2);
    assert.equal(radioPositions.length, 2);
    assert.equal(documentPositionIsClinicalEditable(editor.state.doc, fillablePosition + 1), true);
    assert.equal(documentPositionIsClinicalEditable(editor.state.doc, checkboxPositions[0]!), true);
    assert.equal(documentPositionIsClinicalEditable(editor.state.doc, radioPositions[0]!), true);
    assert.equal(documentSelectionIsClinicalEditable(
      editor.state.doc,
      fillablePosition,
      fillablePosition + fillableLength
    ), true);
    assert.equal(documentSelectionIsClinicalEditable(
      editor.state.doc,
      checkboxPositions[0]!,
      checkboxPositions[1]! + 1
    ), false, 'different template choices do not form one editable toolbar selection');

    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.insertText('青霉素', fillablePosition, fillablePosition + fillableLength),
      editor.state,
      true
    ), true, 'fillable text changes should pass the protection guard');
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.delete(fillablePosition, fillablePosition + fillableLength),
      editor.state,
      true
    ), false, 'the fillable shell cannot be deleted');
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.removeMark(
        fillablePosition,
        fillablePosition + fillableLength,
        editor.schema.marks.fillableUnderline
      ),
      editor.state,
      true
    ), false, 'the fillable underline cannot be removed');
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.insert(fillablePosition + fillableLength, editor.schema.text('越界文字')),
      editor.state,
      true
    ), false, 'new text at the boundary must remain inside the fillable control');
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.insertText('修改', fixedInlineTextPosition, fixedInlineTextPosition + 1),
      editor.state,
      true
    ), false, 'fixed template labels remain immutable');

    const movedFillable = editor.state.tr.delete(fillablePosition, fillablePosition + fillableLength);
    movedFillable.insert(movedFillable.mapping.map(tailPosition + 1), fillableNode!);
    assert.equal(documentTransactionPreservesProtectedContent(
      movedFillable,
      editor.state,
      true
    ), false, 'the fillable control cannot move out of its template position');

    const checkboxPosition = checkboxPositions[0]!;
    const checkbox = editor.state.doc.nodeAt(checkboxPosition);
    assert.ok(checkbox);
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.setNodeMarkup(checkboxPosition, undefined, {...checkbox.attrs, checked: true}),
      editor.state,
      true
    ), true, 'template checkbox checked state may change');
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.delete(checkboxPosition, checkboxPosition + checkbox.nodeSize),
      editor.state,
      true
    ), false, 'template checkbox cannot be deleted');

    const replacementRadio = editor.schema.nodes.documentRadio?.create({
      checked: Boolean(checkbox.attrs.checked),
      templateControlId: checkbox.attrs.templateControlId
    });
    assert.ok(replacementRadio);
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.replaceWith(checkboxPosition, checkboxPosition + checkbox.nodeSize, replacementRadio),
      editor.state,
      true
    ), false, 'template checkbox type cannot change');

    const movedCheckbox = editor.state.tr.delete(checkboxPosition, checkboxPosition + checkbox.nodeSize);
    movedCheckbox.insert(movedCheckbox.mapping.map(tailPosition + 1), checkbox);
    assert.equal(documentTransactionPreservesProtectedContent(
      movedCheckbox,
      editor.state,
      true
    ), false, 'template checkbox cannot move out of its template position');

    const firstRadio = editor.state.doc.nodeAt(radioPositions[0]!);
    assert.ok(firstRadio);
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.delete(radioPositions[0]!, radioPositions[0]! + firstRadio.nodeSize),
      editor.state,
      true
    ), false, 'template radio cannot be deleted');

    assert.equal(editor.commands.toggleDocumentCheckboxAt(checkboxPosition), true);
    assert.equal(editor.state.doc.nodeAt(checkboxPosition)?.attrs.checked, true);
    assert.equal(editor.commands.selectDocumentRadioAt(radioPositions[1]!), true);
    assert.equal(editor.state.doc.nodeAt(radioPositions[0]!)?.attrs.checked, false);
    assert.equal(editor.state.doc.nodeAt(radioPositions[1]!)?.attrs.checked, true);

    editor.view.dispatch(editor.state.tr.insertText(
      '青霉素',
      fillablePosition,
      fillablePosition + fillableLength
    ));
    assert.equal(editor.state.doc.textBetween(fillablePosition, fillablePosition + 3), '青霉素');
  } finally {
    editor.destroy();
  }
});

test('composed table templates protect fixed cells without locking blank or explicit editable cells', () => {
  const html = composeDocumentTemplateBodyHtml(
    '<table><tbody><tr><th>项目</th><td data-document-editable="true"><p>允许填写</p></td></tr><tr><th>备注</th><td><p><br></p></td></tr></tbody></table>',
    {},
    {templateId: 'table-template'}
  );
  const body = parsedTestBody(html);
  const table = body.querySelector('table');
  const fixedHeaders = Array.from(body.querySelectorAll('th'));
  const explicitEditable = body.querySelector('td[data-document-editable="true"]');
  const blankParagraph = body.querySelector('td p[data-document-editable="true"]');

  assert.ok(table);
  assert.equal(table.closest('[data-document-protected]'), null);
  assert.equal(fixedHeaders.length, 2);
  assert.equal(fixedHeaders.every(header => Boolean(header.querySelector('[data-document-protected="template"]'))), true);
  assert.ok(explicitEditable);
  assert.equal(explicitEditable.closest('[data-document-protected]'), null);
  assert.ok(blankParagraph);
  assert.equal(blankParagraph.closest('[data-document-protected]'), null);
});

test('legacy full-page documents upgrade in place and retain imported blocks and their notes', () => {
  const legacy = '<article><h1>旧病程标题</h1><p>患者：李患者</p><div data-document-editable="true"><p>既往填写内容</p><section class="document-score-record" data-score-record-id="score-7"><h3>Braden 评分</h3><p>18 分</p></section><p data-document-protected-note="true"><span data-document-note-label="true">备注：</span><span data-document-note-content="true">原评分备注</span></p></div><p>医师：张医生</p></article>';
  assert.equal(isLegacyWholePageDocumentHtml(legacy), true);

  const html = composeDocumentTemplateBodyHtml(
    '<article><h1>{{document.title}}</h1><div>{{document.content}}</div></article>',
    {'document.content': legacy, 'document.title': '不应重新嵌套的新标题'},
    {templateId: 'legacy-first-course'}
  );
  const body = parsedTestBody(html);

  assert.equal(body.querySelectorAll('[data-document-composed-template="true"]').length, 1);
  assert.equal(body.textContent?.includes('旧病程标题'), true);
  assert.equal(body.textContent?.includes('不应重新嵌套的新标题'), false);
  assert.equal(body.querySelectorAll('[data-document-protected="import"]').length, 1);
  assert.equal(body.querySelectorAll('[data-document-protected-note]').length, 1);
  assert.equal(body.textContent?.includes('原评分备注'), true);
  assert.equal(body.querySelector('[data-document-editable="true"]')?.textContent?.includes('既往填写内容'), true);

  const upgradedAgain = upgradeLegacyWholePageDocumentHtml(html, {templateId: 'legacy-first-course'});
  const upgradedBody = parsedTestBody(upgradedAgain);
  assert.equal(upgradedBody.querySelectorAll('[data-document-composed-template="true"]').length, 1);
  assert.equal(upgradedBody.querySelectorAll('[data-document-protected="import"]').length, 1);
  assert.equal(upgradedBody.querySelectorAll('[data-document-protected-note]').length, 1);
  assert.equal(upgradedBody.textContent?.includes('原评分备注'), true);
});

test('legacy page blank blocks remain editable instead of causing the whole article to be locked', () => {
  const html = upgradeLegacyWholePageDocumentHtml(
    '<article><h1>首次病程</h1><h2>主诉</h2><p><br></p><hr><p>记录医师：张医生</p></article>',
    {templateId: 'blank-course'}
  );
  const body = parsedTestBody(html);
  const article = body.querySelector('article');
  const blankParagraph = body.querySelector('p[data-document-editable="true"]');

  assert.ok(article);
  assert.equal(article.closest('[data-document-protected]'), null);
  assert.ok(blankParagraph);
  assert.equal(blankParagraph.closest('[data-document-protected]'), null);
  assert.equal(article.querySelector('h1')?.closest('[data-document-protected]')?.getAttribute('data-document-protected'), 'template');
  assert.equal(article.querySelector('h2')?.closest('[data-document-protected]')?.getAttribute('data-document-protected'), 'template');
});

test('protected section headings keep a same-row editable tail without changing adjacent lists', () => {
  const html = composeDocumentTemplateBodyHtml(
    '<article><h2 data-template-fixed-field="auxiliary-exam">辅助检查</h2><ol start="3"><li>血常规</li><li>影像检查</li></ol></article>',
    {},
    {templateId: 'section-heading-entry'}
  );
  const body = parsedTestBody(html);
  const row = body.querySelector('.document-inline-entry');
  const heading = row?.querySelector('h2');
  const editableTail = row?.querySelector('p.document-inline-entry-content[data-document-editable="true"]');
  const orderedList = body.querySelector('ol');

  assert.ok(row);
  assert.ok(heading);
  assert.equal(heading.textContent, '辅助检查');
  assert.equal(heading.closest('[data-document-protected="template"]')?.parentElement, row);
  assert.ok(editableTail);
  assert.equal(editableTail.getAttribute('contenteditable'), 'true');
  assert.equal(editableTail.closest('[data-document-protected]'), null);
  assert.ok(orderedList);
  assert.equal(orderedList.getAttribute('start'), '3');
  assert.deepEqual(Array.from(orderedList.children).map(item => item.textContent), ['血常规', '影像检查']);
  assert.equal(orderedList.closest('[data-document-protected="template"]') !== null, true);

  const parserEditor = new Editor({
    extensions: [
      StarterKit,
      ...createDocumentFormattingExtensions({preserveTemplateStructure: true, protectTemplateFields: true})
    ],
    content: {type: 'doc', content: [{type: 'paragraph'}]}
  });
  const parsed = ProseMirrorDOMParser.fromSchema(parserEditor.schema).parse(body);
  parserEditor.destroy();

  const editor = new Editor({
    extensions: [
      StarterKit,
      ...createDocumentFormattingExtensions({preserveTemplateStructure: true, protectTemplateFields: true})
    ],
    content: parsed.toJSON()
  });
  try {
    let editablePosition = -1;
    let headingTextPosition = -1;
    let listBefore: ReturnType<ProseMirrorNode['toJSON']> | undefined;
    editor.state.doc.descendants((node, position) => {
      if (node.type.name === 'paragraph' && node.attrs.documentEditable === 'true' && String(node.attrs.htmlClass || '').includes('document-inline-entry-content')) {
        editablePosition = position;
      }
      if (node.isText && node.text === '辅助检查') headingTextPosition = position;
      if (node.type.name === 'orderedList') listBefore = node.toJSON();
    });
    assert.ok(editablePosition >= 0);
    assert.ok(headingTextPosition >= 0);
    assert.ok(listBefore);
    assert.equal(
      documentTransactionPreservesProtectedContent(
        editor.state.tr.insertText('修改', headingTextPosition, headingTextPosition + 2),
        editor.state,
        true
      ),
      false
    );
    assert.equal(editor.commands.setTextSelection(editablePosition + 1), true);
    assert.equal(editor.commands.insertContent({type: 'text', text: '未见明显异常'}), true);

    let editableText = '';
    let headingText = '';
    let listAfter: ReturnType<ProseMirrorNode['toJSON']> | undefined;
    editor.state.doc.descendants(node => {
      if (node.type.name === 'paragraph' && node.attrs.documentEditable === 'true' && String(node.attrs.htmlClass || '').includes('document-inline-entry-content')) {
        editableText = node.textContent;
      }
      if (node.type.name === 'heading' && node.attrs.templateFixedField === 'auxiliary-exam') headingText = node.textContent;
      if (node.type.name === 'orderedList') listAfter = node.toJSON();
    });
    assert.equal(editableText, '未见明显异常');
    assert.equal(headingText, '辅助检查');
    assert.deepEqual(listAfter, listBefore);
  } finally {
    editor.destroy();
  }
});

test('saved composed documents upgrade whole-row protected headings only once', () => {
  const legacy = '<div data-document-composed-template="true" data-document-template-id="legacy-heading"><article><section data-document-protected="template" data-document-protected-id="legacy-auxiliary" data-document-source-kind="template" contenteditable="false"><h2 data-template-fixed-field="auxiliary-exam">辅助检查</h2></section><p data-document-editable="true">原有正文</p></article></div>';
  const upgraded = upgradeComposedDocumentTemplateHtml(legacy);
  const upgradedAgain = upgradeComposedDocumentTemplateHtml(upgraded);
  const body = parsedTestBody(upgradedAgain);

  assert.notEqual(upgraded, legacy);
  assert.equal(upgradedAgain, upgraded);
  assert.equal(body.querySelectorAll('.document-inline-entry').length, 1);
  assert.equal(body.querySelectorAll('.document-inline-entry-content[data-document-editable="true"]').length, 1);
  assert.equal(body.querySelector('.document-inline-entry h2')?.textContent, '辅助检查');
  assert.equal(body.querySelector('.document-inline-entry h2')?.closest('[data-document-protected="template"]')?.getAttribute('data-document-protected-id'), 'legacy-auxiliary');
  assert.equal(body.textContent?.includes('原有正文'), true);
});

function createProtectedContentEditor() {
  return new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {
      type: 'doc',
      content: [
        {
          type: 'documentProtectedBlock',
          attrs: {
            protection: 'template',
            protectedId: 'template-title',
            sourceKind: 'template',
            sourceId: 'template-1',
            label: '固定标题'
          },
          content: [{type: 'heading', attrs: {level: 1}, content: [{type: 'text', text: '急诊首次病程记录'}]}]
        },
        {
          type: 'documentProtectedNote',
          attrs: {protectedId: 'template-title', sourceKind: 'template'}
        },
        {type: 'paragraph', content: [{type: 'text', text: '可编辑正文'}]}
      ]
    }
  });
}

test('protected template blocks reject deletion, text changes, and formatting changes', () => {
  const editor = createProtectedContentEditor();
  try {
    assert.equal(editor.commands.setNodeSelection(0), true);
    assert.equal(documentTransactionPreservesProtectedContent(editor.state.tr.deleteSelection(), editor.state), false);

    assert.equal(editor.commands.setTextSelection({from: 2, to: 4}), true);
    assert.equal(documentTransactionPreservesProtectedContent(editor.state.tr.insertText('修改', 2, 4), editor.state), false);

    const bold = editor.schema.marks.bold?.create();
    assert.ok(bold);
    assert.equal(documentTransactionPreservesProtectedContent(editor.state.tr.addMark(2, 4, bold), editor.state), false);
    assert.equal(editor.state.doc.firstChild?.textContent, '急诊首次病程记录');
  } finally {
    editor.destroy();
  }

  assert.equal(DocumentProtectedBlockNode.name, 'documentProtectedBlock');
  assert.equal(DocumentProtectedContentGuard.name, 'documentProtectedContentGuard');
});

test('template structure survives visual editor HTML round trips', () => {
  const editor = new Editor({
    extensions: [
      StarterKit,
      ...createDocumentFormattingExtensions({preserveTemplateStructure: true})
    ],
    content: {
      type: 'doc',
      content: [{
        type: 'documentTemplateContainer',
        attrs: {
          tag: 'article',
          htmlId: 'medical-record',
          htmlClass: 'record-layout',
          htmlStyle: 'display:grid',
          templateRoot: 'true'
        },
        content: [
          {
            type: 'heading',
            attrs: {level: 1, templateFixedField: 'document-title', htmlStyle: 'text-align:center'},
            content: [{type: 'text', text: '{{document.title}}'}]
          },
          {
            type: 'documentTemplateContainer',
            attrs: {tag: 'div', documentEditable: 'true', documentContentSlot: 'true'},
            content: [{type: 'paragraph'}]
          }
        ]
      }]
    }
  });
  try {
    const container = editor.state.doc.firstChild;
    assert.ok(container);
    assert.equal(container.type.name, 'documentTemplateContainer');
    assert.equal(container.attrs.tag, 'article');
    assert.equal(container.attrs.htmlId, 'medical-record');
    assert.equal(container.attrs.htmlClass, 'record-layout');
    assert.equal(container.attrs.htmlStyle, 'display:grid');
    assert.equal(container.attrs.templateRoot, 'true');
    assert.equal(container.child(0).attrs.templateFixedField, 'document-title');
    assert.equal(container.child(1).attrs.documentEditable, 'true');
    assert.equal(container.child(1).attrs.documentContentSlot, 'true');

    const renderContainer = container.type.spec.toDOM;
    assert.ok(renderContainer);
    const containerSpec = renderContainer(container) as unknown[];
    assert.equal(containerSpec[0], 'article');
    assert.equal((containerSpec[1] as Record<string, string>)['data-document-template-root'], 'true');

    const heading = container.child(0);
    const renderHeading = heading.type.spec.toDOM;
    assert.ok(renderHeading);
    const headingSpec = renderHeading(heading) as unknown[];
    assert.equal((headingSpec[1] as Record<string, string>)['data-template-fixed-field'], 'document-title');
    const editable = container.child(1);
    const renderEditable = editable.type.spec.toDOM;
    assert.ok(renderEditable);
    const editableSpec = renderEditable(editable) as unknown[];
    assert.equal((editableSpec[1] as Record<string, string>)['data-document-content-slot'], 'true');
  } finally {
    editor.destroy();
  }

  assert.equal(DocumentTemplateContainerNode.name, 'documentTemplateContainer');
  assert.equal(DocumentTemplateStructureAttributes.name, 'documentTemplateStructureAttributes');
});

test('template header and footer containers survive shared editor round trips', () => {
  const source = '<div data-document-header-content="true" style="height:100%"><p>{{hospital.name}}</p></div><div data-document-footer-content="true" style="text-align:center"><p>{{page.number}} / {{page.count}}</p></div>';
  const editor = new Editor({
    extensions: [
      StarterKit,
      ...createDocumentFormattingExtensions({preserveTemplateStructure: true})
    ],
    content: {type: 'doc', content: []}
  });
  try {
    const parsed = ProseMirrorDOMParser.fromSchema(editor.schema).parse(parsedTestBody(source));
    assert.equal(editor.commands.setContent(parsed.toJSON()), true);
    const outputDocument = new BrowserLikeDOMParser().parseFromString('', 'text/html');
    const container = outputDocument.createElement('div');
    container.appendChild(ProseMirrorDOMSerializer.fromSchema(editor.schema).serializeFragment(
      editor.state.doc.content,
      {document: outputDocument}
    ));
    const html = container.innerHTML;
    const body = parsedTestBody(html);
    const header = body.querySelector<HTMLElement>('[data-document-header-content="true"]');
    const footer = body.querySelector<HTMLElement>('[data-document-footer-content="true"]');
    assert.ok(header);
    assert.ok(footer);
    assert.match(header.getAttribute('style') || '', /height:\s*100%/);
    assert.match(footer.getAttribute('style') || '', /text-align:\s*center/);
    assert.match(html, /\{\{hospital\.name\}\}/);
    assert.match(html, /\{\{page\.number\}\} \/ \{\{page\.count\}\}/);
  } finally {
    editor.destroy();
  }
});

test('clinical editor protects fixed template fields while leaving editable regions writable', () => {
  const editor = new Editor({
    extensions: [
      StarterKit,
      ...createDocumentFormattingExtensions({
        preserveTemplateStructure: true,
        protectTemplateFields: true
      })
    ],
    content: {
      type: 'doc',
      content: [{
        type: 'documentTemplateContainer',
        attrs: {tag: 'section', composedTemplate: 'template-1'},
        content: [
          {
            type: 'heading',
            attrs: {level: 1, templateFixedField: 'document-title'},
            content: [{type: 'text', text: '固定标题'}]
          },
          {
            type: 'documentTemplateContainer',
            attrs: {tag: 'div', documentEditable: 'true', documentContentSlot: 'true'},
            content: [{type: 'paragraph', content: [{type: 'text', text: '可编辑正文'}]}]
          }
        ]
      }]
    }
  });
  try {
    let headingPosition = -1;
    let editableContainerPosition = -1;
    let editableContainerSize = 0;
    let editableTextPosition = -1;
    editor.state.doc.descendants((node, position) => {
      if (node.type.name === 'heading') headingPosition = position;
      if (node.type.name === 'documentTemplateContainer' && node.attrs.documentContentSlot === 'true') {
        editableContainerPosition = position;
        editableContainerSize = node.nodeSize;
      }
      if (node.isText && node.text === '可编辑正文') editableTextPosition = position;
    });
    assert.ok(headingPosition >= 0);
    assert.ok(editableContainerPosition >= 0);
    assert.ok(editableTextPosition >= 0);

    const fixedTextPosition = headingPosition + 1;
    assert.equal(
      documentTransactionPreservesProtectedContent(
        editor.state.tr.insertText('修改', fixedTextPosition, fixedTextPosition + 2),
        editor.state,
        true
      ),
      false
    );
    assert.equal(
      documentTransactionPreservesProtectedContent(
        editor.state.tr.insertText('已填写', editableTextPosition, editableTextPosition + 5),
        editor.state,
        true
      ),
      true
    );
    assert.equal(
      documentTransactionPreservesProtectedContent(
        editor.state.tr.delete(editableContainerPosition, editableContainerPosition + editableContainerSize),
        editor.state,
        true
      ),
      false
    );
  } finally {
    editor.destroy();
  }
});

test('notes after protected imports remain editable and printable', () => {
  const editor = createProtectedContentEditor();
  try {
    const protectedBlock = editor.state.doc.firstChild;
    assert.ok(protectedBlock);
    const notePosition = protectedBlock.nodeSize;
    const note = editor.state.doc.child(1);
    assert.equal(
      documentTransactionPreservesProtectedContent(
        editor.state.tr.delete(notePosition, notePosition + note.nodeSize),
        editor.state
      ),
      false
    );
    assert.equal(editor.commands.setTextSelection(notePosition + 1), true);
    assert.equal(editor.commands.insertContent({type: 'text', text: '患者已知晓'}), true);
    assert.equal(editor.state.doc.child(1).textContent, '患者已知晓');
    assert.equal(editor.state.doc.firstChild?.textContent, '急诊首次病程记录');
  } finally {
    editor.destroy();
  }

  const renderNote = DocumentProtectedNoteNode.config.renderHTML;
  assert.ok(renderNote);
  const noteSpec = renderNote.call(DocumentProtectedNoteNode, {HTMLAttributes: {}} as never) as unknown[];
  assert.equal(noteSpec[0], 'p');
  assert.equal((noteSpec[1] as Record<string, string>)['data-document-protected-note'], 'true');
  assert.equal((noteSpec[2] as unknown[])[2], '备注：');
  assert.equal((noteSpec[3] as unknown[])[2], 0);
});

test('selection highlighting targets protected content and text boxes but not editable import notes', () => {
  const editor = new Editor({
    extensions: [
      StarterKit,
      ...createDocumentFormattingExtensions({preserveTemplateStructure: true, protectTemplateFields: true})
    ],
    content: {
      type: 'doc',
      content: [
        {
          type: 'documentProtectedBlock',
          attrs: {protection: 'import', protectedId: 'exam-highlight', sourceKind: 'exam'},
          content: [{type: 'paragraph', content: [{type: 'text', text: '检查结果'}]}]
        },
        {type: 'documentProtectedNote', attrs: {protectedId: 'exam-highlight', sourceKind: 'exam'}},
        {type: 'paragraph', content: [createDocumentTextBoxContent()]},
        {
          type: 'heading',
          attrs: {level: 2, templateFixedField: 'fixed-highlight'},
          content: [{type: 'text', text: '固定标题'}]
        }
      ]
    }
  });
  try {
    const protectedBlock = editor.state.doc.firstChild;
    assert.ok(protectedBlock);
    assert.equal(editor.commands.setNodeSelection(0), true);
    assert.deepEqual(documentSelectionHighlightRange(editor.state, true), {from: 0, to: protectedBlock.nodeSize});

    let notePosition = -1;
    let fieldPosition = -1;
    let fieldSize = 0;
    let fixedHeadingPosition = -1;
    let fixedHeadingSize = 0;
    editor.state.doc.descendants((node, position) => {
      if (node.type.name === 'documentProtectedNote') notePosition = position;
      if (node.type.name === 'documentTextBoxField') {
        fieldPosition = position;
        fieldSize = node.nodeSize;
      }
      if (node.type.name === 'heading' && node.attrs.templateFixedField === 'fixed-highlight') {
        fixedHeadingPosition = position;
        fixedHeadingSize = node.nodeSize;
      }
    });
    assert.ok(notePosition >= 0);
    assert.ok(fieldPosition >= 0);
    assert.ok(fixedHeadingPosition >= 0);

    assert.equal(editor.commands.setTextSelection(notePosition + 1), true);
    assert.equal(documentSelectionHighlightRange(editor.state, true), undefined);
    assert.equal(editor.commands.setTextSelection(fieldPosition + 1), true);
    assert.deepEqual(documentSelectionHighlightRange(editor.state, true), {
      from: fieldPosition,
      to: fieldPosition + fieldSize
    });
    assert.equal(editor.commands.setTextSelection(fixedHeadingPosition + 1), true);
    assert.deepEqual(documentSelectionHighlightRange(editor.state, true), {
      from: fixedHeadingPosition,
      to: fixedHeadingPosition + fixedHeadingSize
    });
  } finally {
    editor.destroy();
  }
});

test('protected import HTML keeps an editable note when parsed by the clinical editor', () => {
  const html = createProtectedImportHtml('<p>血红蛋白 126 g/L</p>', {
    id: 'exam-note-round-trip',
    kind: 'exam',
    sourceId: 'report-42'
  });
  const editor = new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {type: 'doc', content: [{type: 'paragraph'}]}
  });
  try {
    const parsed = ProseMirrorDOMParser.fromSchema(editor.schema).parse(parsedTestBody(html));
    const childTypes = Array.from({length: parsed.childCount}, (_, index) => parsed.child(index).type.name);
    assert.deepEqual(childTypes, ['documentProtectedBlock', 'documentProtectedNote']);
    assert.equal(parsed.child(0).attrs.protectedId, 'exam-note-round-trip');
    assert.equal(parsed.child(1).attrs.protectedId, 'exam-note-round-trip');
    assert.equal(parsed.child(1).attrs.sourceKind, 'exam');
  } finally {
    editor.destroy();
  }
});

test('protected imports cannot be moved under a different parent while their note text remains editable', () => {
  const editor = new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {
      type: 'doc',
      content: [
        {
          type: 'documentProtectedBlock',
          attrs: {protection: 'import', protectedId: 'exam-parent', sourceKind: 'exam'},
          content: [{type: 'paragraph', content: [{type: 'text', text: '血红蛋白 126 g/L'}]}]
        },
        {type: 'documentProtectedNote', attrs: {protectedId: 'exam-parent', sourceKind: 'exam'}},
        {type: 'paragraph'}
      ]
    }
  });
  try {
    const protectedBlock = editor.state.doc.child(0);
    const note = editor.state.doc.child(1);
    const blockquote = editor.schema.nodes.blockquote?.create(undefined, [protectedBlock, note]);
    assert.ok(blockquote);
    const wrapped = editor.state.tr.replaceWith(0, protectedBlock.nodeSize + note.nodeSize, blockquote);
    assert.equal(documentTransactionPreservesProtectedContent(wrapped, editor.state), false);

    const notePosition = protectedBlock.nodeSize;
    assert.equal(documentTransactionPreservesProtectedContent(
      editor.state.tr.insertText('患者已知晓', notePosition + 1),
      editor.state
    ), true);
  } finally {
    editor.destroy();
  }
});

test('silent content replacement can load another document without disabling user protection', () => {
  const editor = createProtectedContentEditor();
  try {
    const paragraph = editor.schema.nodes.paragraph?.create(undefined, editor.schema.text('另一份文书'));
    assert.ok(paragraph);
    const transaction = editor.state.tr
      .replaceWith(0, editor.state.doc.content.size, paragraph)
      .setMeta('preventUpdate', true);
    assert.equal(documentTransactionPreservesProtectedContent(transaction, editor.state), true);
  } finally {
    editor.destroy();
  }
});

test('knowledge paragraphs preserve dictionary metadata through editor parsing and rendering', () => {
  const metadata = {
    knowledgeBaseId: '7',
    knowledgeNodeId: '31',
    knowledgeOptionId: '108',
    knowledgeOptionValue: 'ICD-10:A00'
  };
  const editor = new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {
      type: 'doc',
      content: [{type: 'paragraph', attrs: metadata, content: [{type: 'text', text: '霍乱'}]}]
    }
  });
  try {
    const paragraph = editor.state.doc.firstChild;
    assert.ok(paragraph);
    assert.equal(paragraph.attrs.knowledgeBaseId, metadata.knowledgeBaseId);
    assert.equal(paragraph.attrs.knowledgeNodeId, metadata.knowledgeNodeId);
    assert.equal(paragraph.attrs.knowledgeOptionId, metadata.knowledgeOptionId);
    assert.equal(paragraph.attrs.knowledgeOptionValue, metadata.knowledgeOptionValue);

    const renderParagraph = editor.schema.nodes.paragraph?.spec.toDOM;
    assert.ok(renderParagraph);
    const paragraphSpec = renderParagraph(paragraph) as unknown[];
    const htmlAttributes = paragraphSpec[1] as Record<string, string>;
    assert.equal(htmlAttributes['data-knowledge-base-id'], metadata.knowledgeBaseId);
    assert.equal(htmlAttributes['data-knowledge-node-id'], metadata.knowledgeNodeId);
    assert.equal(htmlAttributes['data-knowledge-option-id'], metadata.knowledgeOptionId);
    assert.equal(htmlAttributes['data-knowledge-option-value'], metadata.knowledgeOptionValue);

    const parseParagraph = editor.schema.nodes.paragraph?.spec.parseDOM?.find(rule => 'tag' in rule && rule.tag === 'p');
    assert.ok(parseParagraph && typeof parseParagraph.getAttrs === 'function');
    const sourceAttributes = new Map<string, string>([
      ['data-knowledge-base-id', metadata.knowledgeBaseId],
      ['data-knowledge-node-id', metadata.knowledgeNodeId],
      ['data-knowledge-option-id', metadata.knowledgeOptionId],
      ['data-knowledge-option-value', metadata.knowledgeOptionValue]
    ]);
    const parsedAttributes = parseParagraph.getAttrs({
      style: {textAlign: ''},
      hasAttribute: (name: string) => sourceAttributes.has(name),
      getAttribute: (name: string) => sourceAttributes.get(name) ?? null
    } as unknown as HTMLElement) as Record<string, unknown>;
    assert.equal(parsedAttributes.knowledgeBaseId, metadata.knowledgeBaseId);
    assert.equal(parsedAttributes.knowledgeNodeId, metadata.knowledgeNodeId);
    assert.equal(parsedAttributes.knowledgeOptionId, metadata.knowledgeOptionId);
    assert.equal(parsedAttributes.knowledgeOptionValue, metadata.knowledgeOptionValue);
  } finally {
    editor.destroy();
  }

  assert.equal(DocumentKnowledgeParagraphAttributes.name, 'documentKnowledgeParagraphAttributes');
});

test('document text boxes render blue ASCII brackets with a six-character editable field', () => {
  const editor = new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {type: 'doc', content: [{type: 'paragraph'}]}
  });
  try {
    assert.equal(editor.commands.insertContent(createDocumentTextBoxContent()), true);
    const content = editor.getJSON().content?.[0]?.content;
    assert.equal(content?.length, 1);
    assert.equal(content?.[0]?.type, 'documentTextBoxField');
    assert.equal(content?.[0]?.content?.[0]?.text, DOCUMENT_TEXT_BOX_HINT);
  } finally {
    editor.destroy();
  }

  const renderTextBox = DocumentTextBoxFieldNode.config.renderHTML;
  assert.ok(renderTextBox);
  const textBoxSpec = renderTextBox.call(DocumentTextBoxFieldNode, {HTMLAttributes: {}} as never) as unknown[];
  const attributes = textBoxSpec[1] as Record<string, string>;
  assert.equal(textBoxSpec[0], 'span');
  assert.equal(attributes['data-document-textbox'], 'true');
  assert.equal(attributes['data-document-textbox-field'], 'true');
  assert.equal(attributes.class, 'document-inline-textbox');
  assert.match(attributes.style, /color:#1677ff/);
  assert.equal((textBoxSpec[2] as unknown[])[2], '[');
  assert.equal((textBoxSpec[4] as unknown[])[2], ']');
  assert.match(String((textBoxSpec[3] as unknown[])[1] && ((textBoxSpec[3] as unknown[])[1] as Record<string, string>).style), new RegExp(`min-width:${DOCUMENT_TEXT_BOX_INNER_WIDTH}`));

  const renderLegacyMark = DocumentTextBoxMark.config.renderHTML;
  assert.ok(renderLegacyMark);
  const legacySpec = renderLegacyMark.call(DocumentTextBoxMark, {HTMLAttributes: {}} as never) as unknown[];
  assert.match(String((legacySpec[1] as Record<string, string>).style), /color:#1677ff/);
});

test('legacy Chinese-bracket text boxes upgrade before editing and readonly rendering', () => {
  const legacy = '<p>联系电话：【<span data-document-textbox>请输入文本</span>】</p>';
  const normalized = normalizeDocumentEditorHtml(legacy);
  const sanitized = sanitizeDocumentHtml(legacy);

  for (const html of [normalized, sanitized]) {
    const body = parsedTestBody(html);
    const field = body.querySelector('[data-document-textbox-field="true"]');
    const content = field?.querySelector('[data-document-textbox-content]');
    assert.ok(field);
    assert.equal(body.textContent?.includes('【'), false);
    assert.equal(body.textContent?.includes('】'), false);
    assert.equal(field.querySelector('[data-document-textbox-bracket]')?.textContent, '[');
    assert.equal(field.querySelectorAll('[data-document-textbox-bracket]')[1]?.textContent, ']');
    assert.equal(content?.textContent, DOCUMENT_TEXT_BOX_HINT);
    assert.match(content?.getAttribute('style') || '', /min-width:\s*6em/);
    assert.match(field.getAttribute('style') || '', /color:\s*#1677ff/);
  }
});

test('document editor inserts a headed table with the requested dimensions', () => {
  const editor = new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {type: 'doc', content: [{type: 'paragraph'}]}
  });
  try {
    assert.equal(editor.chain().insertTable({rows: 3, cols: 4, withHeaderRow: true}).run(), true);
    const table = editor.getJSON().content?.[0];
    assert.equal(table?.type, 'table');
    assert.equal(table?.content?.length, 3);
    assert.equal(table?.content?.[0]?.content?.length, 4);
    assert.equal(table?.content?.[0]?.content?.every(cell => cell.type === 'tableHeader'), true);
    assert.equal(table?.content?.[1]?.content?.every(cell => cell.type === 'tableCell'), true);
  } finally {
    editor.destroy();
  }
});

test('document checkbox insertion and toggling persist checked state', () => {
  const editor = new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {type: 'doc', content: [{type: 'paragraph'}]}
  });
  try {
    assert.equal(editor.commands.insertDocumentCheckbox(), true);
    let checkboxPosition = -1;
    editor.state.doc.descendants((node, position) => {
      if (node.type.name === 'documentCheckbox') checkboxPosition = position;
    });
    assert.notEqual(checkboxPosition, -1);
    assert.equal(editor.state.doc.nodeAt(checkboxPosition)?.attrs.checked, false);
    assert.equal(editor.commands.toggleDocumentCheckboxAt(checkboxPosition), true);
    assert.equal(editor.state.doc.nodeAt(checkboxPosition)?.attrs.checked, true);
  } finally {
    editor.destroy();
  }
});

test('document radio selection is mutually exclusive within its paragraph', () => {
  const editor = new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {type: 'documentRadio', attrs: {checked: true}},
            {type: 'text', text: ' A '},
            {type: 'documentRadio', attrs: {checked: false}}
          ]
        },
        {type: 'paragraph', content: [{type: 'documentRadio', attrs: {checked: true}}]}
      ]
    }
  });
  try {
    const positions: number[] = [];
    editor.state.doc.descendants((node, position) => {
      if (node.type.name === 'documentRadio') positions.push(position);
    });
    assert.equal(positions.length, 3);
    assert.equal(editor.commands.selectDocumentRadioAt(positions[1]!), true);
    assert.equal(editor.state.doc.nodeAt(positions[0]!)?.attrs.checked, false);
    assert.equal(editor.state.doc.nodeAt(positions[1]!)?.attrs.checked, true);
    assert.equal(editor.state.doc.nodeAt(positions[2]!)?.attrs.checked, true);
  } finally {
    editor.destroy();
  }
});

test('document choices render as printable spans without input elements', () => {
  const checkboxRender = DocumentCheckboxNode.config.renderHTML;
  const radioRender = DocumentRadioNode.config.renderHTML;
  assert.ok(checkboxRender);
  assert.ok(radioRender);

  const checkboxSpec = checkboxRender.call(DocumentCheckboxNode, {
    node: {attrs: {checked: true}},
    HTMLAttributes: {}
  } as never) as unknown[];
  const radioSpec = radioRender.call(DocumentRadioNode, {
    node: {attrs: {checked: false}},
    HTMLAttributes: {}
  } as never) as unknown[];

  assert.equal(checkboxSpec[0], 'span');
  assert.equal((checkboxSpec[1] as Record<string, string>)['data-document-checkbox'], 'true');
  assert.equal((checkboxSpec[1] as Record<string, string>)['aria-checked'], 'true');
  assert.equal(checkboxSpec[2], '☑');
  assert.equal(radioSpec[0], 'span');
  assert.equal((radioSpec[1] as Record<string, string>)['data-document-radio'], 'true');
  assert.equal(radioSpec[2], '○');
  assert.equal(JSON.stringify([checkboxSpec, radioSpec]).includes('input'), false);
});

test('document images preserve printable metadata and base64 sources', () => {
  const attributes = {
    src: 'data:image/png;base64,AA==',
    alt: '二维码',
    width: 180,
    height: 180,
    kind: 'qrcode',
    content: 'patient:42',
    format: ''
  };
  const editor = new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {type: 'doc', content: [{type: 'paragraph'}]}
  });
  try {
    assert.equal(editor.commands.insertDocumentImage(attributes), true);
    const image = editor.getJSON().content?.[0]?.content?.[0];
    assert.equal(image?.type, 'documentImage');
    assert.deepEqual({...image?.attrs}, attributes);
  } finally {
    editor.destroy();
  }

  const renderImage = DocumentImageNode.config.renderHTML;
  assert.ok(renderImage);
  const imageSpec = renderImage.call(DocumentImageNode, {
    node: {attrs: attributes},
    HTMLAttributes: {src: attributes.src, alt: attributes.alt, width: attributes.width, height: attributes.height}
  } as never) as unknown[];
  const htmlAttributes = imageSpec[1] as Record<string, string>;
  assert.equal(imageSpec[0], 'img');
  assert.equal(htmlAttributes.src, attributes.src);
  assert.equal(htmlAttributes['data-document-image'], 'true');
  assert.equal(htmlAttributes['data-image-kind'], 'qrcode');
  assert.equal(htmlAttributes['data-image-content'], 'patient:42');
});
