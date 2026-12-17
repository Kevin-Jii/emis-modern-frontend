import {nextTick, reactive, ref, type Ref, type ShallowRef} from 'vue';
import {ElMessage} from 'element-plus';
import type {Editor} from '@tiptap/vue-3';
import {NodeSelection} from '@tiptap/pm/state';
import type {DocumentRecord} from '../document-center-api';
import type {DocumentBarcodeInsertPayload} from '../DocumentBarcodeDialog.vue';
import type {DocumentQrCodeInsertPayload} from '../DocumentQrCodeDialog.vue';
import type {DocumentSignatureInsertPayload} from '../DocumentSignatureDialog.vue';
import type {MenstrualHistoryInsertPayload} from '../MenstrualHistoryDialog.vue';
import {documentPositionIsClinicalEditable, type DocumentImageAttributes} from '../document-editor-extensions';
import {createDocumentTextBoxContent, DOCUMENT_TEXT_BOX_HINT} from '../document-text-box';
import {createProtectedImportHtml, type DocumentProtectedSourceKind} from '../document-protected-content';
import {renderMenstrualHistoryHtml} from '../menstrual-history';
import type {PeriodontalChartMode} from '../periodontal-chart';
import type {DocumentTableOptions, EditorInsertTarget, TemplateDesignerRegion} from './document-platform-shared';

type Deps = {
  editor: ShallowRef<Editor | null>; templateEditor: ShallowRef<Editor | null>; templateEditorRevision: Ref<number>;
  documentDraft: Partial<DocumentRecord> & {templateId: number; contentHtml: string}; isDirty: Ref<boolean>;
  templateDesignerRegion: Ref<TemplateDesignerRegion>;
  scheduleDocumentPagination: () => void; scheduleTemplatePagination: () => void;
  setTemplateRegionHtml: (region: TemplateDesignerRegion, html: string) => void; synchronizeTemplatePrintCss: () => void;
};

export function useEditorInsertions(deps: Deps) {
  const {editor, templateEditor, templateEditorRevision, documentDraft, isDirty, templateDesignerRegion,
    scheduleDocumentPagination, scheduleTemplatePagination, setTemplateRegionHtml, synchronizeTemplatePrintCss} = deps;
  let protectedImportInstanceSequence = 0;

const contextMenu = reactive({visible: false, x: 0, y: 0, insertPos: 0});
const contextMenuElement = ref<HTMLElement>();
const periodontalDrawerVisible = ref(false);
const periodontalInsertTarget = ref<EditorInsertTarget>('document');
const periodontalChartMode = ref<PeriodontalChartMode>('periodontal');
const menstrualHistoryDialogVisible = ref(false);
const menstrualHistoryInsertTarget = ref<EditorInsertTarget>('document');
function nextProtectedImportInstanceId(kind: DocumentProtectedSourceKind) {
  protectedImportInstanceSequence += 1;
  return `${kind}-${Date.now().toString(36)}-${protectedImportInstanceSequence.toString(36)}`;
}
function documentPositionIsEditable(instance: Editor, position: number) {
  return documentPositionIsClinicalEditable(instance.state.doc, position);
}
function closeContextMenu() {
  contextMenu.visible = false;
}
function finishEditorInsertion(message: string) {
  const instance = editor.value;
  if (!instance) return;
  documentDraft.contentHtml = instance.getHTML();
  isDirty.value = true;
  scheduleDocumentPagination();
  ElMessage.success(message);
}
function insertDocumentDate(text: string) {
  const instance = editor.value;
  if (!instance || !text.trim()) return;
  if (!instance.chain().focus().insertContent(text).run()) return;
  finishEditorInsertion('日期已插入');
}
function insertDocumentTextBox() {
  const instance = editor.value;
  if (!instance) return;
  const {from, to} = instance.state.selection;
  const selectedText = from === to ? '' : instance.state.doc.textBetween(from, to, ' ').trim();
  const innerText = selectedText || DOCUMENT_TEXT_BOX_HINT;
  const inserted = instance.chain().focus().insertContent(createDocumentTextBoxContent(innerText)).run();
  if (!inserted) return;
  instance.commands.setTextSelection({from: from + 1, to: from + 1 + innerText.length});
  finishEditorInsertion('文本框已插入，可直接输入内容');
}
function insertDocumentCheckbox() {
  const instance = editor.value;
  if (!instance) return;
  if (!instance.chain().focus().insertDocumentCheckbox().insertContent(' ').run()) return;
  finishEditorInsertion('复选框已插入');
}
function insertDocumentRadio() {
  const instance = editor.value;
  if (!instance) return;
  if (!instance.chain().focus().insertDocumentRadio().insertContent(' ').run()) return;
  finishEditorInsertion('单选框已插入');
}
function insertDocumentImage(attributes: DocumentImageAttributes, message: string) {
  const instance = editor.value;
  if (!instance) return;
  const inserted = instance.chain().focus().insertDocumentImage(attributes).insertContent(' ').run();
  if (!inserted) {
    ElMessage.error('当前插入位置不可用，请将光标放在正文段落中。');
    return;
  }
  finishEditorInsertion(message);
}
function insertDocumentQrCode(payload: DocumentQrCodeInsertPayload) {
  insertDocumentImage({...payload, kind: 'qrcode'}, '二维码已插入');
}
function insertDocumentBarcode(payload: DocumentBarcodeInsertPayload) {
  insertDocumentImage({...payload, kind: 'barcode'}, '条形码已插入');
}
function insertDocumentSignature(payload: DocumentSignatureInsertPayload) {
  const width = Math.min(260, payload.width);
  const height = Math.max(1, Math.round(payload.height * width / payload.width));
  insertDocumentImage({...payload, width, height, kind: 'signature'}, '手写签名已插入');
}
function finishTemplateInsertion(message: string) {
  const instance = templateEditor.value;
  if (!instance) return;
  setTemplateRegionHtml(templateDesignerRegion.value, instance.getHTML());
  templateEditorRevision.value += 1;
  synchronizeTemplatePrintCss();
  scheduleTemplatePagination();
  ElMessage.success(message);
}
function insertTemplateDate(text: string) {
  const instance = templateEditor.value;
  if (!instance || !text.trim() || !instance.chain().focus().insertContent(text).run()) return;
  finishTemplateInsertion('日期已插入模板');
}
function insertTemplateTextBox() {
  const instance = templateEditor.value;
  if (!instance) return;
  const {from, to} = instance.state.selection;
  const selectedText = from === to ? '' : instance.state.doc.textBetween(from, to, ' ').trim();
  const innerText = selectedText || DOCUMENT_TEXT_BOX_HINT;
  if (!instance.chain().focus().insertContent(createDocumentTextBoxContent(innerText)).run()) return;
  instance.commands.setTextSelection({from: from + 1, to: from + 1 + innerText.length});
  finishTemplateInsertion('文本框已插入模板');
}
function insertTemplateCheckbox() {
  if (!templateEditor.value?.chain().focus().insertDocumentCheckbox().insertContent(' ').run()) return;
  finishTemplateInsertion('复选框已插入模板');
}
function insertTemplateRadio() {
  if (!templateEditor.value?.chain().focus().insertDocumentRadio().insertContent(' ').run()) return;
  finishTemplateInsertion('单选框已插入模板');
}
function insertTemplateImage(attributes: DocumentImageAttributes, message: string) {
  if (!templateEditor.value?.chain().focus().insertDocumentImage(attributes).insertContent(' ').run()) {
    ElMessage.error('当前模板插入位置不可用，请把光标放在正文段落中。');
    return;
  }
  finishTemplateInsertion(message);
}
function insertTemplateQrCode(payload: DocumentQrCodeInsertPayload) {
  insertTemplateImage({...payload, kind: 'qrcode'}, '二维码已插入模板');
}
function insertTemplateBarcode(payload: DocumentBarcodeInsertPayload) {
  insertTemplateImage({...payload, kind: 'barcode'}, '条形码已插入模板');
}
function insertTemplateSignature(payload: DocumentSignatureInsertPayload) {
  const width = Math.min(260, payload.width);
  const height = Math.max(1, Math.round(payload.height * width / payload.width));
  insertTemplateImage({...payload, width, height, kind: 'signature'}, '手写签名已插入模板');
}
function insertDocumentTableAtPosition(options: DocumentTableOptions, position?: number) {
  const instance = editor.value;
  if (!instance) return;
  const chain = instance.chain().focus();
  if (position !== undefined) {
    const maxPosition = instance.state.doc.content.size;
    chain.setTextSelection(Math.max(1, Math.min(position, maxPosition)));
  }
  const inserted = chain.insertTable(options).run();
  if (!inserted) {
    ElMessage.error('当前插入位置不可用，请将光标放在正文段落中。');
    return;
  }
  documentDraft.contentHtml = instance.getHTML();
  isDirty.value = true;
  scheduleDocumentPagination();
  ElMessage.success(`已插入 ${options.rows}×${options.cols} 表格`);
}
function insertDocumentTable(options: DocumentTableOptions) {
  insertDocumentTableAtPosition(options);
}
function insertTemplateTable(options: DocumentTableOptions) {
  if (!templateEditor.value?.chain().focus().insertTable(options).run()) {
    ElMessage.error('当前模板插入位置不可用，请把光标放在正文段落中。');
    return;
  }
  finishTemplateInsertion(`已在模板中插入 ${options.rows}×${options.cols} 表格`);
}
function insertDocumentTableFromContextMenu() {
  const position = contextMenu.insertPos;
  closeContextMenu();
  insertDocumentTableAtPosition({rows: 3, cols: 3, withHeaderRow: true}, position);
}
function openPeriodontalChart(target: EditorInsertTarget = 'document', mode: PeriodontalChartMode = 'periodontal') {
  closeContextMenu();
  periodontalInsertTarget.value = target;
  periodontalChartMode.value = mode;
  periodontalDrawerVisible.value = true;
}
function openPeriodontalChartAtSelection() {
  const instance = editor.value;
  if (!instance) return;
  contextMenu.insertPos = instance.state.selection.from;
  openPeriodontalChart('document', 'periodontal');
}
function openPermanentDentitionChartAtSelection() {
  const instance = editor.value;
  if (!instance) return;
  contextMenu.insertPos = instance.state.selection.from;
  openPeriodontalChart('document', 'permanent-dentition');
}
function openTemplatePeriodontalChart() {
  if (!templateEditor.value) return;
  openPeriodontalChart('template', 'periodontal');
}
function openTemplatePermanentDentitionChart() {
  if (!templateEditor.value) return;
  openPeriodontalChart('template', 'permanent-dentition');
}
function insertStructuredDocumentBlock(options: {
  documentMessage: string;
  html: string;
  kind: DocumentProtectedSourceKind;
  label: string;
  target: EditorInsertTarget;
  templateMessage: string;
}) {
  const target = options.target;
  const instance = target === 'template' ? templateEditor.value : editor.value;
  if (!instance) return;
  const content = target === 'template'
    ? options.html
    : createProtectedImportHtml(options.html, {kind: options.kind, label: options.label});
  const chain = instance.chain().focus();
  if (target === 'document') {
    const maxPosition = instance.state.doc.content.size;
    const position = Math.max(1, Math.min(contextMenu.insertPos, maxPosition));
    if (!documentPositionIsEditable(instance, position)) {
      ElMessage.error('当前插入位置已不在可填写正文中，请重新选择。');
      return;
    }
    chain.setTextSelection(position);
  }
  const inserted = chain.insertContent(content).run();
  if (!inserted) {
    ElMessage.error(target === 'template' ? '当前模板插入位置不可用。' : '当前插入位置不可用，请在正文中重新右键选择。');
    return;
  }
  if (target === 'template') finishTemplateInsertion(options.templateMessage);
  else finishEditorInsertion(options.documentMessage);
}
function insertPeriodontalChart(html: string) {
  const isPermanentDentition = periodontalChartMode.value === 'permanent-dentition';
  const label = isPermanentDentition ? '恒牙牙位图' : '牙周图';
  insertStructuredDocumentBlock({
    documentMessage: `${label}已作为只读内容插入，可在下方填写备注`,
    html,
    kind: isPermanentDentition ? 'permanent-dentition' : 'periodontal',
    label,
    target: periodontalInsertTarget.value,
    templateMessage: `${label}已插入模板`
  });
}
function openMenstrualHistory(target: EditorInsertTarget = 'document') {
  closeContextMenu();
  menstrualHistoryInsertTarget.value = target;
  menstrualHistoryDialogVisible.value = true;
}
function openMenstrualHistoryAtSelection() {
  const instance = editor.value;
  if (!instance) return;
  contextMenu.insertPos = instance.state.selection.from;
  openMenstrualHistory('document');
}
function openTemplateMenstrualHistory() {
  if (!templateEditor.value) return;
  openMenstrualHistory('template');
}
function insertMenstrualHistory(payload: MenstrualHistoryInsertPayload) {
  insertStructuredDocumentBlock({
    documentMessage: '月经史已作为只读内容插入，可在下方填写备注',
    html: renderMenstrualHistoryHtml(payload),
    kind: 'menstrual-history',
    label: '月经史',
    target: menstrualHistoryInsertTarget.value,
    templateMessage: '月经史已插入模板'
  });
}
function openDocumentContextMenu(event: MouseEvent) {
  const instance = editor.value;
  const target = event.target;
  if (!instance || !(target instanceof Element) || !target.closest('.ProseMirror')) return;
  if (target.closest('[data-document-protected], [data-document-protected-note]')) return;
  const position = instance.view.posAtCoords({left: event.clientX, top: event.clientY});
  if (!position || !documentPositionIsEditable(instance, position.pos)) return;
  event.preventDefault();
  event.stopPropagation();
  instance.chain().focus().setTextSelection(position.pos).run();
  contextMenu.insertPos = position.pos;
  contextMenu.x = Math.max(8, Math.min(event.clientX, window.innerWidth - 210));
  contextMenu.y = Math.max(8, Math.min(event.clientY, window.innerHeight - 304));
  contextMenu.visible = true;
  void nextTick(() => contextMenuElement.value?.querySelector<HTMLButtonElement>('button')?.focus());
}
function openDocumentKeyboardContextMenu(event: KeyboardEvent) {
  if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
  const instance = editor.value;
  if (!instance) return;
  const selectedNode = instance.state.selection instanceof NodeSelection ? instance.state.selection.node : undefined;
  if (selectedNode?.type.name === 'documentProtectedBlock' || selectedNode?.type.name === 'documentProtectedNote') return;
  const position = instance.state.selection.from;
  if (!documentPositionIsEditable(instance, position)) return;
  event.preventDefault();
  const coordinates = instance.view.coordsAtPos(position);
  contextMenu.insertPos = position;
  contextMenu.x = Math.max(8, Math.min(coordinates.left, window.innerWidth - 210));
  contextMenu.y = Math.max(8, Math.min(coordinates.bottom, window.innerHeight - 304));
  contextMenu.visible = true;
  void nextTick(() => contextMenuElement.value?.querySelector<HTMLButtonElement>('button')?.focus());
}
function navigateContextMenu(event: KeyboardEvent) {
  const buttons = Array.from(contextMenuElement.value?.querySelectorAll<HTMLButtonElement>('button') || []);
  if (!buttons.length) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closeContextMenu();
    editor.value?.commands.focus();
    return;
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const currentIndex = Math.max(0, buttons.indexOf(document.activeElement as HTMLButtonElement));
  const nextIndex = event.key === 'Home'
    ? 0
    : event.key === 'End'
      ? buttons.length - 1
      : (currentIndex + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
  buttons[nextIndex]?.focus();
}
function handleContextMenuPointerDown(event: PointerEvent) {
  if (!contextMenu.visible || contextMenuElement.value?.contains(event.target as Node)) return;
  closeContextMenu();
}
function handleContextMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeContextMenu();
}
  return {contextMenu, contextMenuElement, periodontalDrawerVisible, periodontalInsertTarget, periodontalChartMode, menstrualHistoryDialogVisible, menstrualHistoryInsertTarget, nextProtectedImportInstanceId, documentPositionIsEditable, closeContextMenu, finishEditorInsertion, insertDocumentDate, insertDocumentTextBox, insertDocumentCheckbox, insertDocumentRadio, insertDocumentImage, insertDocumentQrCode, insertDocumentBarcode, insertDocumentSignature, finishTemplateInsertion, insertTemplateDate, insertTemplateTextBox, insertTemplateCheckbox, insertTemplateRadio, insertTemplateImage, insertTemplateQrCode, insertTemplateBarcode, insertTemplateSignature, insertDocumentTable, insertTemplateTable, insertDocumentTableFromContextMenu, openPeriodontalChart, openPeriodontalChartAtSelection, openPermanentDentitionChartAtSelection, openTemplatePeriodontalChart, openTemplatePermanentDentitionChart, insertPeriodontalChart, openMenstrualHistory, openMenstrualHistoryAtSelection, openTemplateMenstrualHistory, insertMenstrualHistory, openDocumentContextMenu, openDocumentKeyboardContextMenu, navigateContextMenu, handleContextMenuPointerDown, handleContextMenuKeydown};
}
