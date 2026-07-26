import assert from 'node:assert/strict';
import test from 'node:test';
import {Editor} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import {
  createDocumentFormattingExtensions,
  DocumentCheckboxNode,
  DocumentImageNode,
  DocumentKnowledgeParagraphAttributes,
  DocumentProtectedBlockNode,
  DocumentProtectedContentGuard,
  DocumentProtectedNoteNode,
  DocumentRadioNode,
  DocumentTextBoxMark
} from '../src/modules/document-center/document-editor-extensions.ts';
import {
  createProtectedImportHtml,
  protectTemplatePresetHtml
} from '../src/modules/document-center/document-protected-content.ts';

test('document editor registers highlighting, tables, and periodontal chart nodes', () => {
  const extensions = createDocumentFormattingExtensions();
  const byName = new Map(extensions.map(extension => [extension.name, extension]));

  assert.equal(byName.has('highlight'), true);
  assert.equal(byName.get('highlight')?.options.multicolor, true);
  assert.equal(byName.has('tableKit'), true);
  assert.equal(byName.has('documentCheckbox'), true);
  assert.equal(byName.has('documentRadio'), true);
  assert.equal(byName.has('documentImage'), true);
  assert.equal(byName.has('documentTextBox'), true);
  assert.equal(byName.has('documentKnowledgeParagraphAttributes'), true);
  assert.equal(byName.has('documentProtectedBlock'), true);
  assert.equal(byName.has('documentProtectedNote'), true);
  assert.equal(byName.has('documentProtectedContentGuard'), true);
  assert.equal(byName.has('periodontalChart'), true);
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
    const original = editor.getJSON().content?.[0];
    const guard = editor.state.plugins.find(plugin => plugin.key.startsWith('documentProtectedContentGuard'));
    if (!guard) throw new Error(editor.state.plugins.map(plugin => plugin.key).join(', '));
    assert.equal(editor.commands.setNodeSelection(0), true);
    assert.equal(guard.spec.filterTransaction?.(editor.state.tr.deleteSelection(), editor.state), false);
    assert.equal(editor.commands.deleteSelection(), true);
    assert.deepEqual(editor.getJSON().content?.[0], original);

    assert.equal(editor.commands.setTextSelection({from: 2, to: 4}), true);
    assert.equal(editor.commands.insertContent({type: 'text', text: '修改'}), true);
    assert.equal(editor.state.doc.firstChild?.textContent, '急诊首次病程记录');

    assert.equal(editor.commands.setTextSelection({from: 2, to: 4}), true);
    assert.equal(editor.commands.toggleBold(), true);
    assert.equal(editor.state.doc.firstChild?.firstChild?.firstChild?.marks.length, 0);
  } finally {
    editor.destroy();
  }

  assert.equal(DocumentProtectedBlockNode.name, 'documentProtectedBlock');
  assert.equal(DocumentProtectedContentGuard.name, 'documentProtectedContentGuard');
});

test('notes after protected imports remain editable and printable', () => {
  const editor = createProtectedContentEditor();
  try {
    const protectedBlock = editor.state.doc.firstChild;
    assert.ok(protectedBlock);
    const notePosition = protectedBlock.nodeSize;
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

test('silent setContent can replace a loaded document without disabling user protection', () => {
  const editor = createProtectedContentEditor();
  try {
    assert.equal(editor.commands.setContent({
      type: 'doc',
      content: [{type: 'paragraph', content: [{type: 'text', text: '另一份文书'}]}]
    }, {emitUpdate: false}), true);
    assert.equal(editor.state.doc.firstChild?.type.name, 'paragraph');
    assert.equal(editor.state.doc.textContent, '另一份文书');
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

test('document text boxes keep editable text inside visible brackets without a border', () => {
  const editor = new Editor({
    extensions: [StarterKit, ...createDocumentFormattingExtensions()],
    content: {type: 'doc', content: [{type: 'paragraph'}]}
  });
  try {
    assert.equal(editor.commands.insertContent([
      {type: 'text', text: '【'},
      {type: 'text', text: '患者自述', marks: [{type: 'documentTextBox'}]},
      {type: 'text', text: '】'}
    ]), true);
    const content = editor.getJSON().content?.[0]?.content;
    assert.deepEqual(content?.map(node => node.text), ['【', '患者自述', '】']);
    assert.equal(content?.[1]?.marks?.[0]?.type, 'documentTextBox');
  } finally {
    editor.destroy();
  }

  const renderTextBox = DocumentTextBoxMark.config.renderHTML;
  assert.ok(renderTextBox);
  const textBoxSpec = renderTextBox.call(DocumentTextBoxMark, {HTMLAttributes: {}} as never) as unknown[];
  const attributes = textBoxSpec[1] as Record<string, string>;
  assert.equal(textBoxSpec[0], 'span');
  assert.equal(attributes['data-document-textbox'], 'true');
  assert.equal(attributes.class, 'document-inline-textbox');
  assert.match(attributes.style, /(?:^|;)border:0(?:;|$)/);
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
