import assert from 'node:assert/strict';
import test from 'node:test';
import {Editor} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import {
  createDocumentFormattingExtensions,
  DocumentCheckboxNode,
  DocumentImageNode,
  DocumentRadioNode,
  DocumentTextBoxMark
} from '../src/modules/document-center/document-editor-extensions.ts';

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
  assert.equal(byName.has('periodontalChart'), true);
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
