import {computed, nextTick, reactive, ref, shallowRef, useId, type ComputedRef, type Ref} from 'vue';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import {Editor} from '@tiptap/vue-3';
import {ElMessage, ElMessageBox} from 'element-plus';
import {getDocument, listDocuments, saveDocument, type DocumentCenterContext, type DocumentRecord, type DocumentStatus, type DocumentTemplate} from '../document-center-api';
import {createDocumentFormattingExtensions, documentSelectionIsClinicalEditable} from '../document-editor-extensions';
import {composeDocumentTemplateBodyHtml, isComposedDocumentTemplateHtml, isLegacyWholePageDocumentHtml, protectLegacyImportedContentHtml, upgradeComposedDocumentTemplateHtml, upgradeLegacyWholePageDocumentHtml} from '../document-protected-content';
import {normalizeDocumentEditorHtml} from '../document-rendering';
import {periodontalChartScaleForContentWidth} from '../periodontal-chart';
import {createTemplateDesignerCss, DOCUMENT_FOOTER_HEIGHT_MM, DOCUMENT_HEADER_HEIGHT_MM, measureTemplatePagination, resolveTemplatePaperLayout} from '../template-paper-layout';
import {errorText, escapeHtml, resolveTemplateFragment, sanitizeTemplateHtml, type DocumentDraft, type PatientContext, type Props, type ViewKey} from './document-platform-shared';

type Deps = {
  context: ComputedRef<DocumentCenterContext>; props: Props; patientContext: ComputedRef<PatientContext>;
  templates: Ref<DocumentTemplate[]>;
  activeView: Ref<ViewKey>; setView: (value: ViewKey) => void;
  serviceError: Ref<string>; isLoading: Ref<boolean>; isSaving: Ref<boolean>;
  templatePageGapPx: number;
};

export function useDocumentEditor(deps: Deps) {
  const {context, props, patientContext, templates, activeView, setView, serviceError, isLoading, isSaving, templatePageGapPx} = deps;
const documents = ref<DocumentRecord[]>([]);
const selectedDocumentId = ref<number>();
const documentKeyword = ref('');
const documentStatus = ref<DocumentStatus | ''>('');
const templateSwitching = ref(false);
const readonlyDrawerVisible = ref(false);
const readonlyLoading = ref(false);
const readonlyDocument = ref<DocumentRecord>();
const editor = shallowRef<Editor | null>(null);
const editorToolbarRevision = ref(0);
const editorShellHtml = ref('<div data-document-editor-slot></div>');
const editorShellRevision = ref(0);
const editorShellHost = ref<HTMLElement>();
const editorContentTarget = shallowRef<HTMLElement | null>(null);
const documentEditorScopeId = `document-editor-${useId().replaceAll(':', '')}`;
const documentPageCount = ref(1);
const isDirty = ref(false);
const documentDraft = reactive<DocumentDraft>({templateId: 0, title: '', patientName: '', visitNo: '', contentHtml: ''});
const readyDocuments = computed(() => documents.value.filter(item => item.status === 'FINAL' || item.status === 'READY').length);
const hasUnsavedDocument = computed(() => !selectedDocumentId.value && documentDraft.templateId > 0);
const editorCanMutate = computed(() => {
  void editorToolbarRevision.value;
  const instance = editor.value;
  if (!instance) return false;
  return documentSelectionIsClinicalEditable(
    instance.state.doc,
    instance.state.selection.from,
    instance.state.selection.to
  );
});
const selectedDocumentTemplate = computed(() => templates.value.find(template => template.id === documentDraft.templateId));
const draftDocumentLabel = computed(() => documentDraft.title?.trim() || selectedDocumentTemplate.value?.name || '新建草稿');
const readonlyTemplate = computed(() => templates.value.find(template => template.id === readonlyDocument.value?.templateId));
const documentPaperLayout = computed(() => resolveTemplatePaperLayout(
  selectedDocumentTemplate.value?.paperSize || 'A4',
  selectedDocumentTemplate.value?.orientation || 'PORTRAIT',
  selectedDocumentTemplate.value?.margins || {top: 16, right: 16, bottom: 16, left: 16}
));
const documentHeaderHeightMm = computed(() => selectedDocumentTemplate.value?.headerHtml?.trim() ? DOCUMENT_HEADER_HEIGHT_MM : 0);
const documentFooterHeightMm = computed(() => selectedDocumentTemplate.value?.footerHtml?.trim() ? DOCUMENT_FOOTER_HEIGHT_MM : 0);
const documentPageNumbers = computed(() => Array.from({length: documentPageCount.value}, (_, index) => index + 1));
const documentPaperStyle = computed(() => ({
  '--periodontal-chart-scale': periodontalChartScaleForContentWidth(documentPaperLayout.value.contentWidthMm),
  '--document-paper-width': `${documentPaperLayout.value.widthMm}mm`,
  '--document-paper-height': `${documentPaperLayout.value.heightMm}mm`,
  '--document-content-width': `${documentPaperLayout.value.contentWidthMm}mm`,
  '--document-content-height': `${Math.max(1, documentPaperLayout.value.contentHeightMm - documentHeaderHeightMm.value - documentFooterHeightMm.value)}mm`,
  '--document-margin-top': `${documentPaperLayout.value.margins.top}mm`,
  '--document-margin-right': `${documentPaperLayout.value.margins.right}mm`,
  '--document-margin-bottom': `${documentPaperLayout.value.margins.bottom}mm`,
  '--document-margin-left': `${documentPaperLayout.value.margins.left}mm`,
  '--document-header-height': `${documentHeaderHeightMm.value}mm`,
  '--document-footer-height': `${documentFooterHeightMm.value}mm`,
  '--document-body-top': `${documentPaperLayout.value.margins.top + documentHeaderHeightMm.value}mm`,
  '--document-page-gap': `${templatePageGapPx}px`,
  '--document-flow-gap': `calc(${documentPaperLayout.value.margins.right + documentPaperLayout.value.margins.left}mm + ${templatePageGapPx}px)`,
  '--document-deck-width': `calc(${documentPaperLayout.value.widthMm * documentPageCount.value}mm + ${templatePageGapPx * (documentPageCount.value - 1)}px)`
}));
const documentTemplateOptions = computed(() => templates.value.filter(template => (
  (template.status === 'PUBLISHED' && template.enabled !== false) || template.id === documentDraft.templateId
)));
function documentTitleForTemplate(template: DocumentTemplate) {
  const patientName = patientContext.value.patientName.trim();
  return patientName ? `${template.name} - ${patientName}` : template.name;
}
function templateValueMap(template: DocumentTemplate, contentHtml = '<p></p>') {
  const values: Record<string, string> = {
    'patient.name': escapeHtml(String(documentDraft.patientName || patientContext.value.patientName || '患者姓名')),
    'patient.visitNo': escapeHtml(String(documentDraft.visitNo || patientContext.value.visitNo || '待填写')),
    'document.title': escapeHtml(String(documentDraft.title || documentTitleForTemplate(template))),
    'document.date': escapeHtml(new Date().toLocaleDateString('zh-CN')),
    'document.content': contentHtml,
    'doctor.name': escapeHtml(String(props.user?.empName || props.user?.userName || '当前医生')),
    'hospital.name': escapeHtml(String(props.user?.hospitalName || '院区名称'))
  };
  return values;
}
const documentTemplateValues = computed(() => selectedDocumentTemplate.value
  ? templateValueMap(selectedDocumentTemplate.value)
  : {
      'patient.name': escapeHtml(String(documentDraft.patientName || patientContext.value.patientName || '患者姓名')),
      'patient.visitNo': escapeHtml(String(documentDraft.visitNo || patientContext.value.visitNo || '待填写')),
      'document.title': escapeHtml(String(documentDraft.title || '文书标题')),
      'document.date': escapeHtml(new Date().toLocaleDateString('zh-CN')),
      'document.content': '<p></p>',
      'doctor.name': escapeHtml(String(props.user?.empName || props.user?.userName || '当前医生')),
      'hospital.name': escapeHtml(String(props.user?.hospitalName || '院区名称'))
    });
const documentHeaderPreviewHtml = computed(() => resolveTemplateFragment(selectedDocumentTemplate.value?.headerHtml || '', documentTemplateValues.value));
const documentFooterPreviewHtml = computed(() => resolveTemplateFragment(selectedDocumentTemplate.value?.footerHtml || '', documentTemplateValues.value));
function documentTemplateBodyHtml(template: DocumentTemplate) {
  const sanitized = sanitizeTemplateHtml(template.bodyHtml || '');
  const parsed = new DOMParser().parseFromString(sanitized, 'text/html');
  const hasVisibleStructure = Boolean(parsed.body.textContent?.trim() || parsed.body.querySelector('table, img, hr, ul, ol'));
  return hasVisibleStructure
    ? sanitized
    : `<article><h2 data-template-fixed-field="document-title">${escapeHtml(template.name)}</h2><div>{{document.content}}</div></article>`;
}
function contentFromTemplate(template: DocumentTemplate, contentHtml = '<p></p>') {
  return composeDocumentTemplateBodyHtml(
    documentTemplateBodyHtml(template),
    templateValueMap(template, contentHtml),
    {templateId: template.id}
  );
}
function normalizeStoredDocumentContent(detail: DocumentRecord) {
  const source = String(detail.contentHtml || '<p></p>');
  if (isComposedDocumentTemplateHtml(source)) {
    const contentHtml = upgradeComposedDocumentTemplateHtml(source);
    return {contentHtml, upgraded: contentHtml !== source};
  }

  const template = templates.value.find(item => item.id === detail.templateId);
  const contentHtml = isLegacyWholePageDocumentHtml(source)
    ? upgradeLegacyWholePageDocumentHtml(source, {templateId: detail.templateId})
    : template
      ? contentFromTemplate(template, source)
      : protectLegacyImportedContentHtml(source);
  return {contentHtml, upgraded: contentHtml !== source};
}
function refreshDocumentEditorShell() {
  editorContentTarget.value = null;
  const slot = '<div data-document-editor-slot></div>';
  editorShellHtml.value = slot;
  editorShellRevision.value += 1;
  documentPageCount.value = 1;
  void nextTick(() => {
    editorContentTarget.value = editorShellHost.value?.querySelector<HTMLElement>('[data-document-editor-slot]') || null;
    refreshDocumentEditorPrintStyles();
    void nextTick(() => {
      reconnectDocumentPaginationObserver();
      scheduleDocumentPagination();
    });
  });
}
async function applyTemplateSelection(value: number) {
  const templateId = Number(value || 0);
  if (!templateId || templateId === documentDraft.templateId || templateSwitching.value) return;
  const item = templates.value.find(template => template.id === templateId);
  if (!item) {
    ElMessage.error('所选模板不在当前模板目录中，请刷新后重试。');
    return;
  }
  if (selectedDocumentId.value) {
    templateSwitching.value = true;
    try {
      await ElMessageBox.confirm(
        `更换为“${item.name}”会清空当前正文，并按新模板重新生成；已有备注和导入内容也会被移除。确定继续吗？`,
        '更换文书模板',
        {type: 'warning', confirmButtonText: '确认更换', cancelButtonText: '保留当前模板'}
      );
    } catch {
      return;
    } finally {
      templateSwitching.value = false;
    }
  }
  documentDraft.templateId = item.id;
  documentDraft.templateCode = item.code;
  documentDraft.templateVersion = item.version;
  documentDraft.title = documentTitleForTemplate(item);
  documentDraft.contentHtml = contentFromTemplate(item);
  documentDraft.fieldValues = {};
  documentDraft.signedAt = undefined;
  if (editor.value) editor.value.commands.setContent(documentDraft.contentHtml, {emitUpdate: false});
  refreshDocumentEditorShell();
  isDirty.value = true;
  void nextTick(() => editor.value?.commands.focus('end'));
  ElMessage.success(selectedDocumentId.value ? `已按“${item.name}”重建文书，请保存确认更改` : `已载入模板“${item.name}”`);
}
async function loadDocuments() {
  try {
    const result = await listDocuments(context.value, {
      keyword: documentKeyword.value,
      status: documentStatus.value || undefined,
      patientId: patientContext.value.patientId,
      visitNo: patientContext.value.visitNo || undefined
    });
    documents.value = result.rows;
  } catch (error) { serviceError.value = errorText(error, '文书列表接口不可用'); }
}
let documentPaginationFrame = 0;
let documentResizeObserver: ResizeObserver | undefined;
let documentEditorStyleElement: HTMLStyleElement | undefined;
function documentPaginationHost() {
  const editorDom = editor.value?.view.dom as HTMLElement | undefined;
  return editorDom?.isConnected ? editorDom : editorShellHost.value;
}
function reconnectDocumentPaginationObserver() {
  documentResizeObserver?.disconnect();
  documentResizeObserver = undefined;
  const host = documentPaginationHost();
  if (host && typeof ResizeObserver !== 'undefined') {
    documentResizeObserver = new ResizeObserver(scheduleDocumentPagination);
    documentResizeObserver.observe(host);
  }
}
function updateDocumentPagination() {
  documentPaginationFrame = 0;
  const host = documentPaginationHost();
  if (!host || activeView.value !== 'editor') return;
  if (!documentPaperLayout.value.isContentAreaValid) {
    documentPageCount.value = 1;
    return;
  }
  if ((selectedDocumentTemplate.value?.paperSize || 'A4') === 'LABEL') {
    documentPageCount.value = 1;
    return;
  }
  documentPageCount.value = measureTemplatePagination(host).pageCount;
}
function scheduleDocumentPagination() {
  if (typeof window === 'undefined') return;
  if (documentPaginationFrame) window.cancelAnimationFrame(documentPaginationFrame);
  documentPaginationFrame = window.requestAnimationFrame(() => {
    documentPaginationFrame = window.requestAnimationFrame(updateDocumentPagination);
  });
}
function refreshDocumentEditorPrintStyles() {
  if (!documentEditorStyleElement) return;
  const scopeSelector = `[data-document-editor-scope="${documentEditorScopeId}"]`;
  documentEditorStyleElement.textContent = createTemplateDesignerCss(selectedDocumentTemplate.value?.printCss || '', scopeSelector);
  void document.fonts.ready.then(scheduleDocumentPagination);
}

async function createDocumentDraft(showMessage: boolean) {
  const currentTemplate = templates.value.find(item => item.id === documentDraft.templateId && item.status === 'PUBLISHED' && item.enabled !== false);
  const template = currentTemplate || templates.value.find(item => item.status === 'PUBLISHED' && item.enabled !== false);
  if (!template) { ElMessage.warning('请先在模板中心接入一个已发布模板。'); setView('templates'); return; }
  selectedDocumentId.value = undefined;
  Object.assign(documentDraft, {
    id: undefined,
    templateId: template.id,
    templateCode: template.code,
    templateVersion: template.version,
    title: documentTitleForTemplate(template),
    patientId: patientContext.value.patientId,
    patientName: patientContext.value.patientName,
    visitNo: patientContext.value.visitNo,
    status: 'DRAFT',
    fieldValues: {},
    signedAt: undefined
  });
  documentDraft.contentHtml = contentFromTemplate(template);
  setView('editor');
  isDirty.value = true;
  await nextTick();
  mountEditor(documentDraft.contentHtml);
  await nextTick();
  editor.value?.commands.focus('end');
  if (showMessage) ElMessage.success(`已按“${template.name}”创建新草稿`);
}
async function startNewDocument() {
  await createDocumentDraft(true);
}
async function ensureEditorReady() {
  if (activeView.value !== 'editor') return;
  if (editor.value) {
    refreshDocumentEditorShell();
    return;
  }
  if (documentDraft.templateId) {
    mountEditor(documentDraft.contentHtml);
    return;
  }
  if (documents.value[0]) {
    await selectDocument(documents.value[0]);
    return;
  }
  await createDocumentDraft(false);
}
function focusUnsavedDocument() {
  setView('editor');
  void nextTick(() => editor.value?.commands.focus('end'));
}
function focusDocumentEditorSurface(event: MouseEvent) {
  if ((event.target as Element | null)?.closest?.('.ProseMirror')) return;
  editor.value?.commands.focus('end');
}
async function selectDocument(row: DocumentRecord) {
  selectedDocumentId.value = row.id; isLoading.value = true; serviceError.value = '';
  try {
    const detail = await getDocument(context.value, row.id);
    Object.assign(documentDraft, detail);
    const normalized = normalizeStoredDocumentContent(detail);
    documentDraft.contentHtml = normalized.contentHtml;
    setView('editor');
    isDirty.value = normalized.upgraded;
    await nextTick();
    mountEditor(normalized.contentHtml);
  }
  catch (error) { serviceError.value = errorText(error, '文书详情加载失败'); } finally { isLoading.value = false; }
}
async function openReadonlyDocument(row: DocumentRecord) {
  readonlyDrawerVisible.value = true;
  readonlyLoading.value = true;
  readonlyDocument.value = undefined;
  try {
    readonlyDocument.value = await getDocument(context.value, row.id);
  } catch (error) {
    readonlyDrawerVisible.value = false;
    serviceError.value = errorText(error, '文书只读详情加载失败');
  } finally {
    readonlyLoading.value = false;
  }
}
function mountEditor(content: string) {
  editor.value?.destroy();
  const source = content || '<p></p>';
  editor.value = new Editor({
    extensions: [
      StarterKit.configure({heading: {levels: [1, 2, 3, 4]}}),
      Placeholder.configure({placeholder: '在这里编写文书内容，模板变量由模板中心定义。'}),
      ...createDocumentFormattingExtensions({
        preserveTemplateStructure: true,
        protectTemplateFields: true
      })
    ],
    content: normalizeDocumentEditorHtml(
      isComposedDocumentTemplateHtml(source) ? source : protectLegacyImportedContentHtml(source)
    ),
    onUpdate: ({editor: instance}) => {
      documentDraft.contentHtml = instance.getHTML();
      isDirty.value = true;
      editorToolbarRevision.value += 1;
      scheduleDocumentPagination();
    },
    onSelectionUpdate: () => { editorToolbarRevision.value += 1; },
    onTransaction: () => { editorToolbarRevision.value += 1; }
  });
  editorToolbarRevision.value += 1;
  refreshDocumentEditorShell();
}
function markDocumentDirty() {
  if (activeView.value === 'editor' && documentDraft.templateId) isDirty.value = true;
}
async function persistCurrentDocument() {
  if (!documentDraft.templateId) { ElMessage.warning('请先选择文书模板。'); return undefined; }
  if (isSaving.value) return undefined;
  isSaving.value = true;
  serviceError.value = '';
  try {
    const result = await saveDocument(context.value, documentDraft);
    Object.assign(documentDraft, result);
    selectedDocumentId.value = result.id;
    isDirty.value = false;
    await loadDocuments();
    return result;
  } catch (error) {
    serviceError.value = errorText(error, '文书保存失败');
    return undefined;
  } finally {
    isSaving.value = false;
  }
}
function isPatientDocument() {
  return Boolean(documentDraft.patientId || documentDraft.patientName?.trim() || documentDraft.visitNo?.trim());
}
function mountDocumentEditorStyles() {
  documentEditorStyleElement = document.createElement('style');
  documentEditorStyleElement.dataset.documentEditorStyle = documentEditorScopeId;
  document.head.append(documentEditorStyleElement);
  refreshDocumentEditorPrintStyles();
}
function disposeDocumentEditor() {
  editor.value?.destroy();
  documentResizeObserver?.disconnect();
  documentEditorStyleElement?.remove();
  documentEditorStyleElement = undefined;
  if (documentPaginationFrame) window.cancelAnimationFrame(documentPaginationFrame);
}
function observeEditorShellHost() {
  void nextTick(() => {
    reconnectDocumentPaginationObserver();
    scheduleDocumentPagination();
  });
}
  return {documents, selectedDocumentId, documentKeyword, documentStatus, templateSwitching,
    readonlyDrawerVisible, readonlyLoading, readonlyDocument, editor, editorToolbarRevision,
    editorShellHtml, editorShellRevision, editorShellHost, editorContentTarget, documentEditorScopeId, documentPageCount,
    isDirty, documentDraft, readyDocuments, hasUnsavedDocument, editorCanMutate, selectedDocumentTemplate, draftDocumentLabel,
    readonlyTemplate, documentPaperLayout, documentHeaderHeightMm, documentFooterHeightMm, documentPageNumbers, documentPaperStyle,
    documentTemplateOptions, documentTitleForTemplate, templateValueMap, documentTemplateValues, documentHeaderPreviewHtml,
    documentFooterPreviewHtml, contentFromTemplate, refreshDocumentEditorShell, applyTemplateSelection, loadDocuments,
    scheduleDocumentPagination, refreshDocumentEditorPrintStyles, createDocumentDraft, startNewDocument, ensureEditorReady,
    focusUnsavedDocument, focusDocumentEditorSurface, selectDocument, openReadonlyDocument, mountEditor, markDocumentDirty,
    persistCurrentDocument, isPatientDocument, mountDocumentEditorStyles, disposeDocumentEditor, observeEditorShellHost};
}
