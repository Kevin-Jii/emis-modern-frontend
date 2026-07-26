<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, useId, watch} from 'vue';
import {useRoute} from 'vue-router';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import {Editor, EditorContent} from '@tiptap/vue-3';
import type {AuthUser} from '@emis/shared-store';
import {EmisDrawer} from '@emis/ui-vue';
import {ElAlert, ElButton, ElCheckbox, ElCheckboxGroup, ElEmpty, ElInput, ElMessage, ElMessageBox, ElOption, ElSelect, ElSkeleton} from 'element-plus';
import {Check, Clock, Delete, Document, EditPen, Files, Lock, Plus, Printer, Refresh, Search, View} from '@element-plus/icons-vue';
import {
  DocumentCenterApiError, getDocument, getRenderJob, getRenderJobFile, listDocuments, listPatientExamResults,
  listPatientVitalSigns, listProjectRoles, listRenderJobs, listTemplates, publishTemplate,
  renderDocument, saveDocument, saveTemplate, updateTemplatePermissions,
  type DocumentCenterContext, type DocumentCenterRole, type DocumentTemplatePermission, type DocumentRecord,
  type DocumentStatus, type DocumentTemplate, type PaperSize, type PatientExamResult, type PatientVitalSign,
  type RenderJob, type TemplateStatus
} from './document-center-api';
import {createTemplateDesignerCss, measureTemplatePagination, resolveTemplatePaperLayout, synchronizeTemplatePageCss} from './template-paper-layout';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null; embedded?: boolean};
type ViewKey = 'workspace' | 'editor' | 'templates' | 'rendering';
type TemplateDesignerMode = 'visual' | 'code';
type PermissionAction = 'create' | 'delete' | 'update' | 'query' | 'import' | 'export';
type PatientImportKind = 'vitals' | 'exam' | 'imaging';
type PatientImportItem = {id: string; title: string; meta: string; summary: string; html: string};
const permissionOptions: Array<{key: PermissionAction; label: string; bit: number}> = [
  {key: 'create', label: '增', bit: 1},
  {key: 'delete', label: '删', bit: 3},
  {key: 'update', label: '改', bit: 2},
  {key: 'query', label: '查', bit: 0},
  {key: 'import', label: '导入', bit: 5},
  {key: 'export', label: '导出', bit: 4}
];
const props = defineProps<Props>();
const route = useRoute();
const context = computed<DocumentCenterContext>(() => ({apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken}));
const patientContext = computed(() => {
  const patientId = Number(route.query.patientId || 0);
  const emgSeq = String(route.query.emgSeq || '').trim();
  return {
    patientId: Number.isInteger(patientId) && patientId > 0 ? patientId : undefined,
    emgSeq: /^\d+$/.test(emgSeq) && !/^0+$/.test(emgSeq) ? emgSeq : undefined,
    patientName: String(route.query.patientName || '').trim(),
    visitNo: String(route.query.vstCad || '').trim()
  };
});
const hasPatientContext = computed(() => Boolean(
  patientContext.value.patientId || patientContext.value.emgSeq || patientContext.value.patientName || patientContext.value.visitNo
));
function viewForPath(path: string): ViewKey {
  const normalized = decodeURIComponent(path).toLowerCase().replaceAll('_', '-');
  if (/print-?jobs?|render(?:ing)?|archive/.test(normalized)) return 'rendering';
  if (/template/.test(normalized)) return 'templates';
  if (/documents?\/records?|clinical-?documents?|document-?printing/.test(normalized)) return 'editor';
  return 'workspace';
}
const activeView = ref<ViewKey>(viewForPath(route.path));
const templates = ref<DocumentTemplate[]>([]);
const documents = ref<DocumentRecord[]>([]);
const renderJobs = ref<RenderJob[]>([]);
const selectedTemplateId = ref<number>();
const selectedDocumentId = ref<number>();
const templateKeyword = ref('');
const documentKeyword = ref('');
const templateStatus = ref<TemplateStatus | ''>('');
const documentStatus = ref<DocumentStatus | ''>('');
const isLoading = ref(false);
const isSaving = ref(false);
const isRendering = ref(false);
const serviceError = ref('');
const permissionDrawerVisible = ref(false);
const permissionSaving = ref(false);
const permissionError = ref('');
const roleLoading = ref(false);
const roleError = ref('');
const roles = ref<DocumentCenterRole[]>([]);
const templatePermissions = ref<DocumentTemplatePermission[]>([]);
const permissionRoleId = ref<number>();
const permissionActions = ref<PermissionAction[]>([]);
const permissionBaseMask = ref('0000000');
const contextMenu = reactive({visible: false, x: 0, y: 0, insertPos: 0});
const contextMenuElement = ref<HTMLElement>();
const importDrawerVisible = ref(false);
const importLoading = ref(false);
const importError = ref('');
const importKind = ref<PatientImportKind>('vitals');
const importItems = ref<PatientImportItem[]>([]);
const selectedImportIds = ref<string[]>([]);
const importSourceKey = ref('');
let roleRequestSequence = 0;
let importRequestSequence = 0;
const pdfUrl = ref('');
const pdfObjectUrl = ref('');
const previewJobId = ref<string>();
const editor = shallowRef<Editor | null>(null);
const editorShellHtml = ref('<div data-document-editor-slot></div>');
const editorShellRevision = ref(0);
const editorShellHost = ref<HTMLElement>();
const editorContentTarget = shallowRef<HTMLElement | null>(null);
const templateDesignerMode = ref<TemplateDesignerMode>('visual');
const templateDesignerHtml = ref('');
const templateDesignerRevision = ref(0);
const templateVisualHost = ref<HTMLElement>();
const templateDesignerScopeId = `document-template-${useId().replaceAll(':', '')}`;
const templatePageCount = ref(1);
const templatePaginationIssue = ref('');
const templatePageGapPx = 20;
const isDirty = ref(false);
const documentDraft = reactive<Partial<DocumentRecord> & {templateId: number; contentHtml: string}>({templateId: 0, title: '', patientName: '', visitNo: '', contentHtml: ''});
const templateDraft = reactive<Omit<Partial<DocumentTemplate>, 'margins'> & Pick<DocumentTemplate, 'code' | 'name' | 'paperSize' | 'orientation' | 'margins' | 'bodyHtml' | 'printCss'>>({code: '', name: '', paperSize: 'A4', orientation: 'PORTRAIT', margins: {top: 16, right: 16, bottom: 16, left: 16}, bodyHtml: '', printCss: ''});
const publishedTemplates = computed(() => templates.value.filter(item => item.status === 'PUBLISHED').length);
const readyDocuments = computed(() => documents.value.filter(item => item.status === 'FINAL' || item.status === 'READY').length);
const previewJob = computed(() => renderJobs.value.find(job => String(job.id) === previewJobId.value));
const hasUnsavedDocument = computed(() => !selectedDocumentId.value && documentDraft.templateId > 0);
const selectedDocumentTemplate = computed(() => templates.value.find(template => template.id === documentDraft.templateId));
const draftDocumentLabel = computed(() => documentDraft.title?.trim() || selectedDocumentTemplate.value?.name || '新建草稿');
const templatePaperLayout = computed(() => resolveTemplatePaperLayout(
  templateDraft.paperSize,
  templateDraft.orientation,
  templateDraft.margins
));
const templatePageNumbers = computed(() => Array.from({length: templatePageCount.value}, (_, index) => index + 1));
const templatePaperStyle = computed(() => ({
  '--template-paper-width': `${templatePaperLayout.value.widthMm}mm`,
  '--template-paper-height': `${templatePaperLayout.value.heightMm}mm`,
  '--template-content-width': `${templatePaperLayout.value.contentWidthMm}mm`,
  '--template-content-height': `${templatePaperLayout.value.contentHeightMm}mm`,
  '--template-margin-top': `${templatePaperLayout.value.margins.top}mm`,
  '--template-margin-right': `${templatePaperLayout.value.margins.right}mm`,
  '--template-margin-bottom': `${templatePaperLayout.value.margins.bottom}mm`,
  '--template-margin-left': `${templatePaperLayout.value.margins.left}mm`,
  '--template-page-gap': `${templatePageGapPx}px`,
  '--template-flow-gap': `calc(${templatePaperLayout.value.margins.right + templatePaperLayout.value.margins.left}mm + ${templatePageGapPx}px)`,
  '--template-deck-width': `calc(${templatePaperLayout.value.widthMm * templatePageCount.value}mm + ${templatePageGapPx * (templatePageCount.value - 1)}px)`
}));
const filteredTemplates = computed(() => {
  const keyword = templateKeyword.value.trim().toLowerCase();
  return templates.value.filter(template => (
    (!templateStatus.value || template.status === templateStatus.value)
    && (!keyword || template.name.toLowerCase().includes(keyword) || template.code.toLowerCase().includes(keyword))
  ));
});
const documentTemplateOptions = computed(() => templates.value.filter(template => (
  template.status === 'PUBLISHED' || template.id === documentDraft.templateId
)));
const permissionMaskPreview = computed(() => permissionMaskForActions(permissionBaseMask.value, permissionActions.value));
const permissionRoleOptions = computed(() => roles.value.filter(role => (
  role.status === '0' || templatePermissions.value.some(permission => permission.roleId === role.roleId)
)));
const missingPermissionRoles = computed(() => templatePermissions.value.filter(permission => (
  !roles.value.some(role => role.roleId === permission.roleId)
)));
const importDrawerTitle = computed(() => ({vitals: '导入生命体征', exam: '导入检查检验', imaging: '导入影像检查'}[importKind.value]));
function errorText(error: unknown, fallback: string) { return error instanceof DocumentCenterApiError ? error.message : error instanceof Error ? error.message : fallback; }
function statusLabel(status: TemplateStatus | DocumentStatus) { return {DRAFT: '草稿', PUBLISHED: '已发布', ARCHIVED: '已归档', FINAL: '已定稿', VOID: '已作废', RENDERING: '渲染中', READY: '可打印'}[status] || status; }
function statusClass(status: string) { return 'is-' + status.toLowerCase(); }
function paperLabel(size: PaperSize) { return {A3: 'A3', A4: 'A4', LABEL: '标签纸'}[size]; }
function formatDate(value?: string) { return value ? value.replace('T', ' ').slice(0, 16) : '未记录'; }
function setView(value: ViewKey) { activeView.value = value; }
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character] || character));
}
function normalizedPermissionMask(value?: string) {
  const mask = String(value || '').trim();
  return (/^[01]{4,64}$/.test(mask) ? mask : '0000000').padStart(7, '0');
}
function permissionActionsFromMask(mask: string) {
  const normalized = normalizedPermissionMask(mask);
  return permissionOptions.filter(option => normalized.at(-1 - option.bit) === '1').map(option => option.key);
}
function permissionMaskForActions(baseMask: string, actions: PermissionAction[]) {
  const characters = normalizedPermissionMask(baseMask).split('');
  const enabled = new Set(actions);
  permissionOptions.forEach(option => {
    characters[characters.length - 1 - option.bit] = enabled.has(option.key) ? '1' : '0';
  });
  return characters.join('');
}
function roleLabel(roleId: number) {
  const role = roles.value.find(item => item.roleId === roleId);
  return role ? `${role.roleName || '未命名角色'}${role.roleKey ? ` · ${role.roleKey}` : ''}${role.status === '0' ? '' : '（停用）'}` : `角色 #${roleId}`;
}
function selectPermissionRole(value?: number) {
  permissionRoleId.value = value;
  const existing = templatePermissions.value.find(item => item.roleId === value);
  permissionBaseMask.value = normalizedPermissionMask(existing?.permissionMask);
  permissionActions.value = permissionActionsFromMask(permissionBaseMask.value);
}
async function loadRoles() {
  const sequence = ++roleRequestSequence;
  const projectId = props.projectId;
  roleLoading.value = true;
  roleError.value = '';
  try {
    const result = await listProjectRoles(context.value);
    if (sequence !== roleRequestSequence || props.projectId !== projectId) return;
    roles.value = result;
  } catch (error) {
    if (sequence !== roleRequestSequence || props.projectId !== projectId) return;
    roles.value = [];
    roleError.value = errorText(error, '角色列表加载失败');
  } finally {
    if (sequence === roleRequestSequence) roleLoading.value = false;
  }
}
async function openPermissionDrawer() {
  if (!selectedTemplateId.value) {
    ElMessage.warning('请先保存并选择一个模板。');
    return;
  }
  permissionDrawerVisible.value = true;
  permissionError.value = '';
  if (!roles.value.length) await loadRoles();
  const firstRoleId = templatePermissions.value[0]?.roleId || roles.value.find(role => role.status === '0')?.roleId;
  selectPermissionRole(firstRoleId);
}
function documentTitleForTemplate(template: DocumentTemplate) {
  const patientName = patientContext.value.patientName.trim();
  return patientName ? `${template.name} - ${patientName}` : template.name;
}
function templateValueMap(template: DocumentTemplate) {
  const values: Record<string, string> = {
    'patient.name': escapeHtml(String(documentDraft.patientName || patientContext.value.patientName || '患者姓名')),
    'patient.visitNo': escapeHtml(String(documentDraft.visitNo || patientContext.value.visitNo || '待填写')),
    'document.title': escapeHtml(String(documentDraft.title || documentTitleForTemplate(template))),
    'document.date': escapeHtml(new Date().toLocaleDateString('zh-CN')),
    'document.content': '<p></p>',
    'doctor.name': escapeHtml(String(props.user?.empName || props.user?.userName || '当前医生'))
  };
  return values;
}
function templateHasContentSlot(template: DocumentTemplate) {
  return /\{\{\s*document\.content\s*\}\}/i.test(template.bodyHtml);
}
function initialContentFromTemplate(template: DocumentTemplate) {
  if (templateHasContentSlot(template)) return '<p></p>';
  const values = templateValueMap(template);
  const resolved = template.bodyHtml.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (placeholder, token: string) => values[token] ?? placeholder);
  const sanitized = sanitizeTemplateHtml(resolved);
  const parsed = new DOMParser().parseFromString(sanitized, 'text/html');
  const hasVisibleStructure = Boolean(parsed.body.textContent?.trim() || parsed.body.querySelector('table, img, hr, ul, ol'));
  return hasVisibleStructure ? sanitized : `<h2>${escapeHtml(template.name)}</h2><p></p>`;
}
function refreshDocumentEditorShell() {
  editorContentTarget.value = null;
  const template = templates.value.find(item => item.id === documentDraft.templateId);
  const slot = '<div data-document-editor-slot></div>';
  if (!template || !templateHasContentSlot(template)) {
    editorShellHtml.value = slot;
  } else {
    const values = templateValueMap(template);
    const withSlot = template.bodyHtml.replace(/\{\{\s*document\.content\s*\}\}/gi, slot);
    const rendered = withSlot.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (placeholder, token: string) => values[token] ?? placeholder);
    editorShellHtml.value = sanitizeTemplateHtml(rendered);
  }
  editorShellRevision.value += 1;
  void nextTick(() => {
    editorContentTarget.value = editorShellHost.value?.querySelector<HTMLElement>('[data-document-editor-slot]') || null;
  });
}
function applyTemplateSelection(value: number) {
  documentDraft.templateId = value;
  const item = templates.value.find(template => template.id === value);
  if (!item) return;
  documentDraft.templateCode = item.code;
  documentDraft.templateVersion = item.version;
  if (!selectedDocumentId.value) {
    documentDraft.title = documentTitleForTemplate(item);
    documentDraft.contentHtml = initialContentFromTemplate(item);
    if (editor.value) editor.value.commands.setContent(documentDraft.contentHtml, {emitUpdate: false});
    refreshDocumentEditorShell();
    isDirty.value = true;
    void nextTick(() => editor.value?.commands.focus('end'));
    ElMessage.success(`已载入模板“${item.name}”`);
  }
}
async function loadTemplates() {
  try {
    const result = await listTemplates(context.value);
    templates.value = result.rows;
    const selected = result.rows.find(template => template.id === selectedTemplateId.value);
    if (selected) setTemplateDraft(selected);
    else if (result.rows[0]) setTemplateDraft(result.rows[0]);
  } catch (error) { serviceError.value = errorText(error, '模板中心接口不可用'); }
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
async function loadRenderJobs() {
  try {
    const result = await listRenderJobs(context.value);
    renderJobs.value = result.rows;
  } catch (error) { serviceError.value = errorText(error, '渲染任务接口不可用'); }
}
async function loadAll() {
  isLoading.value = true;
  serviceError.value = '';
  await Promise.all([loadTemplates(), loadDocuments(), loadRenderJobs()]);
  isLoading.value = false;
  if (activeView.value === 'editor' && hasPatientContext.value && route.query.mode === 'edit') {
    if (documents.value[0]) await selectDocument(documents.value[0]);
    else await createDocumentDraft(false);
    return;
  }
  if (activeView.value === 'editor') await ensureEditorReady();
}
let templatePaginationFrame = 0;
let templateResizeObserver: ResizeObserver | undefined;
let templateDesignerStyleElement: HTMLStyleElement | undefined;
function updateTemplatePagination() {
  templatePaginationFrame = 0;
  const host = templateVisualHost.value;
  if (!host || templateDesignerMode.value !== 'visual') return;
  if (!templatePaperLayout.value.isContentAreaValid) {
    templatePageCount.value = 1;
    templatePaginationIssue.value = '页边距已占满纸张，请减小左右或上下边距。';
    return;
  }
  if (templateDraft.paperSize === 'LABEL') {
    templatePageCount.value = 1;
    templatePaginationIssue.value = host.scrollHeight > host.clientHeight + 2 || host.scrollWidth > host.clientWidth + 2
      ? '标签纸内容已超出单页可打印区域，请缩减内容或调整页边距。'
      : '';
    return;
  }
  const measurement = measureTemplatePagination(host);
  if (measurement.pageCount !== templatePageCount.value) templatePageCount.value = measurement.pageCount;
  templatePaginationIssue.value = measurement.isPageLimitReached
    ? '模板超过 100 页，已停止继续生成页面，请拆分模板后再保存。'
    : measurement.hasVerticalOverflow
      ? '存在高于单页的表格行或图像块，无法自动拆页，请缩小该内容。'
      : measurement.hasHorizontalOverflow
        ? '存在超出纸张宽度的内容，请调整表格列宽或元素尺寸。'
        : '';
}
function scheduleTemplatePagination() {
  if (typeof window === 'undefined') return;
  if (templatePaginationFrame) window.cancelAnimationFrame(templatePaginationFrame);
  templatePaginationFrame = window.requestAnimationFrame(() => {
    templatePaginationFrame = window.requestAnimationFrame(updateTemplatePagination);
  });
}
function synchronizeTemplatePrintCss() {
  const layout = templatePaperLayout.value;
  Object.assign(templateDraft.margins, layout.margins);
  const synchronized = synchronizeTemplatePageCss(
    templateDraft.printCss,
    templateDraft.paperSize,
    templateDraft.orientation,
    layout
  );
  if (synchronized !== templateDraft.printCss) templateDraft.printCss = synchronized;
}
function refreshTemplateDesignerPrintStyles() {
  if (!templateDesignerStyleElement) return;
  const scopeSelector = `[data-template-designer-scope="${templateDesignerScopeId}"] .template-visual-host`;
  templateDesignerStyleElement.textContent = createTemplateDesignerCss(templateDraft.printCss, scopeSelector);
  void document.fonts.ready.then(scheduleTemplatePagination);
}
function focusTemplateDesigner(event: MouseEvent) {
  const host = templateVisualHost.value;
  if (!host || host.contains(event.target as Node)) return;
  host.focus();
  const range = document.createRange();
  range.selectNodeContents(host);
  range.collapse(false);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}
function refreshTemplateDesigner(source = templateDraft.bodyHtml) {
  templateDesignerHtml.value = sanitizeTemplateHtml(source || '<p></p>');
  templatePageCount.value = 1;
  templatePaginationIssue.value = '';
  templateDesignerRevision.value += 1;
  void nextTick(scheduleTemplatePagination);
}
function setTemplateDraft(template: DocumentTemplate) {
  selectedTemplateId.value = template.id;
  Object.assign(templateDraft, {
    id: template.id,
    projectId: template.projectId,
    code: template.code,
    name: template.name,
    description: template.description,
    version: template.version,
    status: template.status,
    paperSize: template.paperSize,
    orientation: template.orientation,
    margins: template.margins,
    bodyHtml: template.bodyHtml,
    printCss: template.printCss,
    updatedAt: template.updatedAt,
    updatedBy: template.updatedBy
  });
  synchronizeTemplatePrintCss();
  templatePermissions.value = (template.permissions || []).map(permission => ({...permission}));
  if (permissionRoleId.value) selectPermissionRole(permissionRoleId.value);
  refreshTemplateDesigner(template.bodyHtml);
}
function startNewTemplate() {
  selectedTemplateId.value = undefined;
  Object.assign(templateDraft, {id: undefined, projectId: undefined, code: '', name: '', description: '', version: undefined, status: undefined, paperSize: 'A4', orientation: 'PORTRAIT', margins: {top: 16, right: 16, bottom: 16, left: 16}, bodyHtml: '<article><h1>{{document.title}}</h1><p>患者：{{patient.name}}　就诊号：{{patient.visitNo}}</p><hr><h2>文书内容</h2><div>{{document.content}}</div><p>医师：{{doctor.name}}　日期：{{document.date}}</p></article>', printCss: 'body { font-family: serif; font-size: 14px; line-height: 1.7; }\nh1 { text-align: center; font-size: 22px; }', updatedAt: undefined, updatedBy: undefined});
  synchronizeTemplatePrintCss();
  templatePermissions.value = [];
  selectPermissionRole(undefined);
  templateDesignerMode.value = 'visual';
  refreshTemplateDesigner();
  setView('templates');
  ElMessage.success('已创建一个可视化模板草稿');
}
async function createDocumentDraft(showMessage: boolean) {
  const currentTemplate = templates.value.find(item => item.id === documentDraft.templateId && item.status === 'PUBLISHED');
  const template = currentTemplate || templates.value.find(item => item.status === 'PUBLISHED');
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
    status: 'DRAFT'
  });
  documentDraft.contentHtml = initialContentFromTemplate(template);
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
async function selectDocument(row: DocumentRecord) {
  selectedDocumentId.value = row.id; isLoading.value = true; serviceError.value = '';
  try { const detail = await getDocument(context.value, row.id); Object.assign(documentDraft, detail); setView('editor'); isDirty.value = false; await nextTick(); mountEditor(detail.contentHtml); }
  catch (error) { serviceError.value = errorText(error, '文书详情加载失败'); } finally { isLoading.value = false; }
}
function mountEditor(content: string) {
  editor.value?.destroy();
  editor.value = new Editor({extensions: [StarterKit, Placeholder.configure({placeholder: '在这里编写文书内容，模板变量由模板中心定义。'})], content: content || '<p></p>', onUpdate: ({editor: instance}) => { documentDraft.contentHtml = instance.getHTML(); isDirty.value = true; }});
  refreshDocumentEditorShell();
}
function toggleMark(mark: 'bold' | 'italic' | 'bulletList' | 'orderedList') {
  if (!editor.value) return;
  const chain = editor.value.chain().focus();
  if (mark === 'bold') chain.toggleBold().run();
  if (mark === 'italic') chain.toggleItalic().run();
  if (mark === 'bulletList') chain.toggleBulletList().run();
  if (mark === 'orderedList') chain.toggleOrderedList().run();
}
function insertToken(token: string) { editor.value?.chain().focus().insertContent('{{' + token + '}}').run(); documentDraft.contentHtml = editor.value?.getHTML() || documentDraft.contentHtml; isDirty.value = true; }
function closeContextMenu() {
  contextMenu.visible = false;
}
function openDocumentContextMenu(event: MouseEvent) {
  const instance = editor.value;
  const target = event.target;
  if (!instance || !patientContext.value.emgSeq || !(target instanceof Element) || !target.closest('.ProseMirror')) return;
  const position = instance.view.posAtCoords({left: event.clientX, top: event.clientY});
  if (!position) return;
  event.preventDefault();
  event.stopPropagation();
  instance.chain().focus().setTextSelection(position.pos).run();
  contextMenu.insertPos = position.pos;
  contextMenu.x = Math.max(8, Math.min(event.clientX, window.innerWidth - 210));
  contextMenu.y = Math.max(8, Math.min(event.clientY, window.innerHeight - 142));
  contextMenu.visible = true;
  void nextTick(() => contextMenuElement.value?.querySelector<HTMLButtonElement>('button')?.focus());
}
function openDocumentKeyboardContextMenu(event: KeyboardEvent) {
  if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
  const instance = editor.value;
  if (!instance || !patientContext.value.emgSeq) return;
  event.preventDefault();
  const position = instance.state.selection.from;
  const coordinates = instance.view.coordsAtPos(position);
  contextMenu.insertPos = position;
  contextMenu.x = Math.max(8, Math.min(coordinates.left, window.innerWidth - 210));
  contextMenu.y = Math.max(8, Math.min(coordinates.bottom, window.innerHeight - 142));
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
function recordValue(record: Record<string, unknown>, ...keys: string[]) {
  const sources = [record, record.fields].filter((value): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value)));
  for (const source of sources) {
    for (const key of keys) {
      const direct = source[key];
      if (direct !== undefined && direct !== null && String(direct).trim()) return String(direct).trim();
      const matchedKey = Object.keys(source).find(candidate => candidate.toLowerCase() === key.toLowerCase());
      const matched = matchedKey ? source[matchedKey] : undefined;
      if (matched !== undefined && matched !== null && String(matched).trim()) return String(matched).trim();
    }
  }
  return '';
}
function vitalImportItem(record: PatientVitalSign, index: number): PatientImportItem {
  const time = recordValue(record, 'recordedAt', 'occurredAt', 'recordTime', 'recorded_at');
  const temperature = recordValue(record, 'temperature', 'tmpNbr', 'tiwen', 'cstTemp');
  const pulse = recordValue(record, 'pulse', 'maibo', 'cstMaibo');
  const heartRate = recordValue(record, 'heartRate', 'heart_rate', 'hrtRte');
  const breathing = recordValue(record, 'respiratoryRate', 'breathing', 'breNbr', 'cstHxpv');
  const systolic = recordValue(record, 'systolicPressure', 'systolic', 'sbpupNbr', 'cstSsy');
  const diastolic = recordValue(record, 'diastolicPressure', 'diastolic', 'sbpdownNbr', 'cstSzy');
  const oxygen = recordValue(record, 'oxygenSaturation', 'oxygen', 'oxyNbr', 'xy', 'cstXy');
  const pain = recordValue(record, 'painScore', 'nrs', 'nrsSco');
  const intake = recordValue(record, 'intake');
  const output = recordValue(record, 'output');
  const weight = recordValue(record, 'weight');
  const source = recordValue(record, 'source');
  const values = [
    temperature && `体温 ${temperature} ℃`,
    pulse && `脉搏 ${pulse} 次/分`,
    heartRate && `心率 ${heartRate} 次/分`,
    breathing && `呼吸 ${breathing} 次/分`,
    (systolic || diastolic) && `血压 ${systolic || '-'}/${diastolic || '-'} mmHg`,
    oxygen && `血氧 ${oxygen}%`,
    pain && `疼痛 ${pain} 分`,
    intake && `入量 ${intake} ml`,
    output && `出量 ${output} ml`,
    weight && `体重 ${weight} kg`
  ].filter((value): value is string => Boolean(value));
  const summary = values.join('；') || '未记录具体数值';
  const meta = [time || '时间未记录', source].filter(Boolean).join(' · ');
  return {
    id: `vital-${time || 'unknown'}-${index}`,
    title: time ? `生命体征 · ${time}` : `生命体征 #${index + 1}`,
    meta,
    summary,
    html: `<h3>生命体征</h3><p><strong>记录时间：</strong>${escapeHtml(time || '未记录')}</p><p>${escapeHtml(summary)}</p>`
  };
}
function examImportItem(record: PatientExamResult, index: number, kind: 'exam' | 'imaging'): PatientImportItem {
  const reportNo = recordValue(record, 'SERIALNO', 'businessNo', 'recordId', 'accessionNo');
  const name = recordValue(record, 'JIANYANTC', 'JIANCHAXM', 'XIANGMUMC', 'itemName', 'examName') || '未命名报告';
  const time = recordValue(record, 'JIANYANSJ', 'JCSJ', 'occurredAt', 'reportTime');
  const result = recordValue(record, 'JIEGUOZ', 'result', 'resultValue', 'JIANCHAJG', 'findings', 'impression', 'diagnosis');
  const unit = recordValue(record, 'JIEGUODW', 'unit');
  const lower = recordValue(record, 'XIAXIAN', 'lowerLimit');
  const upper = recordValue(record, 'SHANGXIAN', 'upperLimit');
  const doctor = recordValue(record, 'YISHENGXM', 'doctorName');
  const reference = lower || upper ? `${lower || '-'} - ${upper || '-'}` : '';
  const resultText = [result, unit].filter(Boolean).join(' ') || '未记录结果';
  const details = [
    reportNo && `<strong>报告序号：</strong>${escapeHtml(reportNo)}`,
    time && `<strong>报告时间：</strong>${escapeHtml(time)}`,
    doctor && `<strong>报告医生：</strong>${escapeHtml(doctor)}`
  ].filter(Boolean).join('　');
  const referenceHtml = reference ? `<p><strong>参考范围：</strong>${escapeHtml(reference)}</p>` : '';
  const heading = kind === 'imaging' ? '影像检查' : '检查检验';
  return {
    id: `${kind}-${reportNo || record.recordId || index}-${index}`,
    title: name,
    meta: [time || '时间未记录', reportNo && `报告 ${reportNo}`].filter(Boolean).join(' · '),
    summary: [resultText, reference && `参考 ${reference}`].filter(Boolean).join('；'),
    html: `<h3>${heading}：${escapeHtml(name)}</h3>${details ? `<p>${details}</p>` : ''}<p><strong>结果：</strong>${escapeHtml(resultText)}</p>${referenceHtml}`
  };
}
function isLikelyImaging(record: PatientExamResult) {
  const explicit = recordValue(record, 'modality', 'studyUID', 'accessionNo', 'pacsUrl', 'imageUrl', 'imagingType');
  if (explicit) return true;
  const name = recordValue(record, 'JIANCHAXM', 'JIANYANTC', 'XIANGMUMC', 'itemName', 'examName');
  return /(\b(?:CT|MRI?|DR)\b|X线|X光|超声|彩超|放射|影像|核磁|造影)/i.test(name);
}
function currentImportSourceKey() {
  return [
    props.projectId,
    patientContext.value.emgSeq || '',
    patientContext.value.patientId || '',
    patientContext.value.visitNo,
    selectedDocumentId.value || `draft:${documentDraft.templateId}`
  ].join('|');
}
function invalidatePatientImport() {
  importRequestSequence += 1;
  importDrawerVisible.value = false;
  importSourceKey.value = '';
  importItems.value = [];
  selectedImportIds.value = [];
}
async function openPatientImport(kind: PatientImportKind) {
  closeContextMenu();
  const emgSeq = patientContext.value.emgSeq;
  if (!emgSeq) {
    ElMessage.warning('当前文书缺少患者 emgSeq，无法导入患者数据。');
    return;
  }
  const sequence = ++importRequestSequence;
  const sourceKey = currentImportSourceKey();
  importKind.value = kind;
  importSourceKey.value = sourceKey;
  importDrawerVisible.value = true;
  importLoading.value = true;
  importError.value = '';
  importItems.value = [];
  selectedImportIds.value = [];
  try {
    let items: PatientImportItem[];
    if (kind === 'vitals') {
      items = (await listPatientVitalSigns(context.value, emgSeq)).map(vitalImportItem);
    } else {
      const rows = await listPatientExamResults(context.value, emgSeq);
      const visibleRows = kind === 'imaging' ? rows.filter(isLikelyImaging) : rows.filter(row => !isLikelyImaging(row));
      items = visibleRows.map((row, index) => examImportItem(row, index, kind));
    }
    if (sequence !== importRequestSequence || sourceKey !== currentImportSourceKey() || !importDrawerVisible.value) return;
    importItems.value = items;
  } catch (error) {
    if (sequence !== importRequestSequence || sourceKey !== currentImportSourceKey()) return;
    importError.value = errorText(error, `${importDrawerTitle.value}失败`);
  } finally {
    if (sequence === importRequestSequence) importLoading.value = false;
  }
}
function insertSelectedPatientData() {
  if (!importSourceKey.value || importSourceKey.value !== currentImportSourceKey()) {
    invalidatePatientImport();
    ElMessage.error('患者或文书已切换，请重新选择导入数据。');
    return;
  }
  const instance = editor.value;
  const selected = new Set(selectedImportIds.value);
  const items = importItems.value.filter(item => selected.has(item.id));
  if (!instance || !items.length) {
    ElMessage.warning('请至少选择一条记录。');
    return;
  }
  const maxPosition = instance.state.doc.content.size;
  const position = Math.max(1, Math.min(contextMenu.insertPos, maxPosition));
  const inserted = instance.chain().focus().setTextSelection(position).insertContent(items.map(item => item.html).join('')).run();
  if (!inserted) {
    ElMessage.error('当前插入位置不可用，请在正文中重新右键选择。');
    return;
  }
  documentDraft.contentHtml = instance.getHTML();
  isDirty.value = true;
  importDrawerVisible.value = false;
  ElMessage.success(`已插入 ${items.length} 条患者记录`);
}
function syncTemplateVisualHtml(event?: Event) {
  if (templateDesignerMode.value !== 'visual') return;
  const host = event?.currentTarget instanceof HTMLElement ? event.currentTarget : templateVisualHost.value;
  if (host) {
    templateDraft.bodyHtml = host.innerHTML;
    scheduleTemplatePagination();
  }
}
function setTemplateDesignerMode(mode: TemplateDesignerMode) {
  if (mode === templateDesignerMode.value) return;
  if (templateDesignerMode.value === 'visual') syncTemplateVisualHtml();
  templateDesignerMode.value = mode;
  if (mode === 'visual') {
    templateDraft.bodyHtml = sanitizeTemplateHtml(templateDraft.bodyHtml || '<p></p>');
    refreshTemplateDesigner();
  }
}
function formatTemplate(command: 'bold' | 'italic' | 'formatBlock', value?: string) {
  if (templateDesignerMode.value !== 'visual') return;
  templateVisualHost.value?.focus();
  document.execCommand(command, false, value);
  syncTemplateVisualHtml();
}
function insertTemplateToken(token: string) {
  if (templateDesignerMode.value === 'visual') {
    templateVisualHost.value?.focus();
    document.execCommand('insertText', false, `{{${token}}}`);
    syncTemplateVisualHtml();
    return;
  }
  templateDraft.bodyHtml += `{{${token}}}`;
}
async function saveCurrentDocument() {
  if (!documentDraft.templateId) { ElMessage.warning('请先选择文书模板。'); return; }
  isSaving.value = true; serviceError.value = '';
  try { const result = await saveDocument(context.value, documentDraft); Object.assign(documentDraft, result); selectedDocumentId.value = result.id; isDirty.value = false; await loadDocuments(); ElMessage.success('文书草稿已保存'); }
  catch (error) { serviceError.value = errorText(error, '文书保存失败'); } finally { isSaving.value = false; }
}
async function renderCurrentDocument() {
  if (!documentDraft.id) await saveCurrentDocument();
  if (!documentDraft.id) return;
  isRendering.value = true; serviceError.value = '';
  try { const job = await renderDocument(context.value, documentDraft.id); renderJobs.value = [job, ...renderJobs.value.filter(item => item.id !== job.id)]; setView('rendering'); await pollRenderJob(String(job.id)); }
  catch (error) { serviceError.value = errorText(error, 'PDF 渲染任务提交失败'); await loadRenderJobs(); } finally { isRendering.value = false; }
}
async function pollRenderJob(jobId: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const job = await getRenderJob(context.value, jobId); renderJobs.value = [job, ...renderJobs.value.filter(item => item.id !== job.id)];
    if (job.status === 'SUCCEEDED') { if (job.hasOutput) await loadPdfPreview(job); ElMessage.success('PDF 已生成'); return; }
    if (job.status === 'FAILED') throw new Error(job.errorMessage || 'PDF 渲染失败');
    await new Promise(resolve => window.setTimeout(resolve, 1000));
  }
  throw new Error('PDF 渲染超时，请在渲染归档中查看任务状态。');
}
async function saveCurrentTemplate() {
  syncTemplateVisualHtml();
  synchronizeTemplatePrintCss();
  if (!templatePaperLayout.value.isContentAreaValid) { ElMessage.warning('页边距已占满纸张，请先减小页边距。'); return; }
  if (templateDesignerMode.value === 'visual') {
    updateTemplatePagination();
    if (templatePaginationIssue.value) { ElMessage.warning(templatePaginationIssue.value); return; }
  }
  if (!templateDraft.code?.trim() || !templateDraft.name?.trim()) { ElMessage.warning('请填写模板编码和模板名称。'); return; }
  isSaving.value = true; serviceError.value = '';
  try {
    const result = await saveTemplate(context.value, templateDraft);
    setTemplateDraft(result);
    await loadTemplates();
    ElMessage.success('模板已保存为新版本草稿');
  }
  catch (error) { serviceError.value = errorText(error, '模板保存失败'); } finally { isSaving.value = false; }
}
async function publishCurrentTemplate() {
  if (!selectedTemplateId.value) { ElMessage.warning('请先选择已保存的模板。'); return; }
  try { const result = await publishTemplate(context.value, selectedTemplateId.value, Number(templateDraft.version || 1)); setTemplateDraft(result); await loadTemplates(); ElMessage.success('模板版本已发布'); }
  catch (error) { serviceError.value = errorText(error, '模板发布失败'); }
}
function applySavedPermissions(permissions: DocumentTemplatePermission[]) {
  const saved = permissions.map(permission => ({...permission}));
  templatePermissions.value = saved;
  templateDraft.permissions = saved;
  const index = templates.value.findIndex(template => template.id === selectedTemplateId.value);
  if (index >= 0) templates.value[index] = {...templates.value[index], permissions: saved};
}
async function persistPermissions(permissions: DocumentTemplatePermission[], successMessage: string) {
  if (!selectedTemplateId.value) return false;
  permissionSaving.value = true;
  permissionError.value = '';
  try {
    const saved = await updateTemplatePermissions(context.value, selectedTemplateId.value, permissions);
    applySavedPermissions(saved);
    ElMessage.success(successMessage);
    return true;
  } catch (error) {
    permissionError.value = errorText(error, '模板权限保存失败');
    ElMessage.error(permissionError.value);
    return false;
  } finally {
    permissionSaving.value = false;
  }
}
async function savePermissions() {
  if (!selectedTemplateId.value) { ElMessage.warning('请先选择已保存的模板。'); return; }
  if (!permissionRoleId.value) { ElMessage.warning('请选择角色。'); return; }
  const nextPermission = {roleId: permissionRoleId.value, permissionMask: permissionMaskPreview.value};
  const nextPermissions = [
    ...templatePermissions.value.filter(permission => permission.roleId !== nextPermission.roleId),
    nextPermission
  ].sort((left, right) => left.roleId - right.roleId);
  if (await persistPermissions(nextPermissions, '模板权限已保存')) {
    selectPermissionRole(nextPermission.roleId);
  }
}
async function removePermission(roleId: number) {
  try {
    await ElMessageBox.confirm(`确认移除“${roleLabel(roleId)}”的模板权限？`, '移除角色权限', {
      type: 'warning',
      confirmButtonText: '移除',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  const nextPermissions = templatePermissions.value.filter(permission => permission.roleId !== roleId);
  if (!await persistPermissions(nextPermissions, '角色权限已移除')) return;
  selectPermissionRole(nextPermissions[0]?.roleId || roles.value.find(role => role.status === '0')?.roleId);
}
function openPrintWindow(title: string) {
  const popup = window.open('about:blank', '_blank', 'popup');
  if (!popup) {
    ElMessage.error('浏览器阻止了打印窗口，请允许弹出窗口后重试');
    return null;
  }
  popup.opener = null;
  popup.document.open();
  popup.document.write('<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"></head><body></body></html>');
  popup.document.close();
  popup.document.title = title;
  return popup;
}
function sanitizeTemplateHtml(source: string) {
  const parsed = new DOMParser().parseFromString(source, 'text/html');
  parsed.querySelectorAll('script, style, link, iframe, object, embed, base, meta[http-equiv]').forEach(node => node.remove());
  parsed.querySelectorAll<HTMLElement>('*').forEach(node => {
    for (const attribute of Array.from(node.attributes)) {
      const value = attribute.value.trim().toLowerCase();
      if (attribute.name.toLowerCase().startsWith('on') || ((attribute.name === 'src' || attribute.name === 'href' || attribute.name === 'xlink:href') && value.startsWith('javascript:'))) {
        node.removeAttribute(attribute.name);
      }
    }
  });
  return parsed.body.innerHTML;
}
function templatePreviewHtml() {
  const sampleValues: Record<string, string> = {
    'patient.name': escapeHtml(patientContext.value.patientName || '示例患者'),
    'patient.visitNo': escapeHtml(patientContext.value.visitNo || 'V202607250001'),
    'document.title': escapeHtml(templateDraft.name.trim() || '文书标题'),
    'document.date': escapeHtml(new Date().toLocaleDateString('zh-CN')),
    'document.content': '<p>这是模板试打内容，用于核对纸张、页边距和排版。</p>',
    'doctor.name': escapeHtml(String(props.user?.empName || props.user?.userName || '示例医生'))
  };
  const rendered = templateDraft.bodyHtml.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (placeholder, token: string) => sampleValues[token] ?? placeholder);
  return sanitizeTemplateHtml(rendered);
}
function scheduleTemplatePrint(popup: Window) {
  const images = Array.from(popup.document.images).map(image => image.complete
    ? Promise.resolve()
    : new Promise<void>(resolve => {
      image.addEventListener('load', () => resolve(), {once: true});
      image.addEventListener('error', () => resolve(), {once: true});
    }));
  const assetsReady = Promise.all([popup.document.fonts.ready, ...images]);
  const timeout = new Promise<void>(resolve => window.setTimeout(resolve, 2500));
  void Promise.race([assetsReady, timeout]).then(() => popup.setTimeout(() => {
    if (popup.closed) return;
    popup.focus();
    popup.print();
  }, 100));
}
function printCurrentTemplate() {
  syncTemplateVisualHtml();
  synchronizeTemplatePrintCss();
  if (!templatePaperLayout.value.isContentAreaValid) {
    ElMessage.warning('页边距已占满纸张，请先减小页边距。');
    return;
  }
  if (!templateDraft.bodyHtml.trim()) {
    ElMessage.warning('请先填写打印 HTML 模板');
    return;
  }
  const popup = openPrintWindow(`${templateDraft.name.trim() || '未命名模板'} - 模板试打`);
  if (!popup) return;
  const style = popup.document.createElement('style');
  style.textContent = `html, body { margin: 0; background: #fff; color: #000; } ${templateDraft.printCss || ''}`;
  popup.document.head.append(style);
  const surface = popup.document.createElement('main');
  surface.innerHTML = templatePreviewHtml();
  popup.document.body.append(surface);
  scheduleTemplatePrint(popup);
}
async function loadPdfPreview(job: RenderJob) {
  if (!job.hasOutput) throw new Error(job.errorMessage || 'PDF 产物尚未生成');
  const blob = await getRenderJobFile(context.value, job.id);
  if (pdfObjectUrl.value) URL.revokeObjectURL(pdfObjectUrl.value);
  pdfObjectUrl.value = URL.createObjectURL(blob);
  pdfUrl.value = pdfObjectUrl.value;
  previewJobId.value = String(job.id);
  return blob;
}
async function previewPdf(job: RenderJob) {
  try { await loadPdfPreview(job); }
  catch (error) { serviceError.value = errorText(error, 'PDF 文件读取失败'); }
}
function mountPdfPrintHost(popup: Window, blob: Blob, job: RenderJob) {
  const objectUrl = URL.createObjectURL(blob);
  const documentTitle = documents.value.find(item => item.id === job.documentId)?.title || `文书 #${job.documentId}`;
  popup.document.title = `${documentTitle} - 打印`;
  const style = popup.document.createElement('style');
  style.textContent = 'html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#eef2f4;font:14px sans-serif}.print-toolbar{display:flex;height:48px;align-items:center;justify-content:space-between;padding:0 16px;color:#324451;background:#fff;border-bottom:1px solid #dbe3e7;box-sizing:border-box}.print-toolbar button{height:32px;padding:0 14px;border:0;color:#fff;background:#1779ad;cursor:pointer;font:inherit}.print-frame{display:block;width:100%;height:calc(100% - 49px);border:0;background:#fff}@media print{.print-toolbar{display:none}.print-frame{height:100%}}';
  popup.document.head.append(style);
  const toolbar = popup.document.createElement('div');
  toolbar.className = 'print-toolbar';
  const status = popup.document.createElement('span');
  status.textContent = 'PDF 正在加载，完成后将自动打开打印对话框';
  const button = popup.document.createElement('button');
  button.type = 'button';
  button.textContent = '打印';
  toolbar.append(status, button);
  const frame = popup.document.createElement('iframe');
  frame.className = 'print-frame';
  frame.title = `${documentTitle} PDF`;
  popup.document.body.append(toolbar, frame);
  const requestPrint = () => {
    if (popup.closed || !frame.contentWindow) return;
    try {
      status.textContent = '打印对话框已打开；若未显示，请点击右侧“打印”';
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } catch {
      status.textContent = '浏览器未能自动打开打印，请点击右侧“打印”重试';
    }
  };
  button.addEventListener('click', requestPrint);
  frame.addEventListener('load', () => popup.setTimeout(requestPrint, 300), {once: true});
  popup.addEventListener('beforeunload', () => URL.revokeObjectURL(objectUrl), {once: true});
  frame.src = objectUrl;
}
async function printPdf(job: RenderJob) {
  const popup = openPrintWindow(`文书 #${job.documentId} - 打印`);
  if (!popup) return;
  const loading = popup.document.createElement('p');
  loading.style.cssText = 'padding:24px;font:14px sans-serif;color:#526572';
  loading.textContent = '正在读取 PDF 文件...';
  popup.document.body.append(loading);
  try {
    const blob = await loadPdfPreview(job);
    if (popup.closed) return;
    popup.document.body.replaceChildren();
    mountPdfPrintHost(popup, blob, job);
  }
  catch (error) { popup.close(); serviceError.value = errorText(error, 'PDF 文件读取失败'); }
}
watch(templateVisualHost, host => {
  templateResizeObserver?.disconnect();
  templateResizeObserver = undefined;
  if (host && typeof ResizeObserver !== 'undefined') {
    templateResizeObserver = new ResizeObserver(scheduleTemplatePagination);
    templateResizeObserver.observe(host);
  }
  scheduleTemplatePagination();
});
watch(() => templateDraft.printCss, () => {
  refreshTemplateDesignerPrintStyles();
  void nextTick(scheduleTemplatePagination);
});
watch(() => [
  templateDraft.paperSize,
  templateDraft.orientation,
  templateDraft.margins.top,
  templateDraft.margins.right,
  templateDraft.margins.bottom,
  templateDraft.margins.left
], () => {
  synchronizeTemplatePrintCss();
  void nextTick(scheduleTemplatePagination);
});
watch(() => [props.projectId, props.accessToken], () => {
  roleRequestSequence += 1;
  roles.value = [];
  roleLoading.value = false;
  roleError.value = '';
  permissionError.value = '';
  permissionDrawerVisible.value = false;
  invalidatePatientImport();
  void loadAll();
});
watch(() => [route.query.patientId, route.query.emgSeq, route.query.patientName, route.query.vstCad, route.query.mode], () => {
  invalidatePatientImport();
  closeContextMenu();
  void loadAll();
});
watch(importDrawerVisible, value => {
  if (!value && importSourceKey.value) {
    importRequestSequence += 1;
    importSourceKey.value = '';
  }
});
watch(() => route.path, path => { activeView.value = viewForPath(path); });
watch(() => [documentDraft.title, documentDraft.patientName, documentDraft.visitNo], () => {
  if (activeView.value === 'editor' && documentDraft.templateId) refreshDocumentEditorShell();
});
watch(() => activeView.value, value => {
  closeContextMenu();
  if (value !== 'editor') invalidatePatientImport();
  if (value === 'editor') void ensureEditorReady();
  if (value === 'rendering') void loadRenderJobs();
});
onMounted(() => {
  templateDesignerStyleElement = document.createElement('style');
  templateDesignerStyleElement.dataset.templateDesignerStyle = templateDesignerScopeId;
  document.head.append(templateDesignerStyleElement);
  refreshTemplateDesignerPrintStyles();
  void loadAll();
  void document.fonts.ready.then(scheduleTemplatePagination);
  document.addEventListener('pointerdown', handleContextMenuPointerDown);
  document.addEventListener('keydown', handleContextMenuKeydown);
  window.addEventListener('scroll', closeContextMenu, true);
  window.addEventListener('resize', closeContextMenu);
  window.addEventListener('resize', scheduleTemplatePagination);
});
onBeforeUnmount(() => {
  editor.value?.destroy();
  templateResizeObserver?.disconnect();
  templateDesignerStyleElement?.remove();
  templateDesignerStyleElement = undefined;
  if (templatePaginationFrame) window.cancelAnimationFrame(templatePaginationFrame);
  if (pdfObjectUrl.value) URL.revokeObjectURL(pdfObjectUrl.value);
  document.removeEventListener('pointerdown', handleContextMenuPointerDown);
  document.removeEventListener('keydown', handleContextMenuKeydown);
  window.removeEventListener('scroll', closeContextMenu, true);
  window.removeEventListener('resize', closeContextMenu);
  window.removeEventListener('resize', scheduleTemplatePagination);
});
</script>

<template>
  <section class="document-platform-page" :class="{embedded: props.embedded}">
    <aside v-if="!props.embedded" class="document-platform-sidebar">
      <div class="document-platform-brand"><span class="brand-mark"><Document /></span><div><strong>文书中心</strong><small>Document Platform</small></div></div>
      <nav class="document-platform-nav" aria-label="文书中心导航">
        <button type="button" :class="{active: activeView === 'workspace'}" @click="setView('workspace')"><View /><span>工作台</span></button>
        <button type="button" :class="{active: activeView === 'editor'}" @click="setView('editor')"><EditPen /><span>文书编辑</span></button>
        <button type="button" :class="{active: activeView === 'templates'}" @click="setView('templates')"><Files /><span>模板中心</span></button>
        <button type="button" :class="{active: activeView === 'rendering'}" @click="setView('rendering')"><Printer /><span>渲染与归档</span></button>
      </nav>
      <div class="document-platform-sidebar-footer"><span class="service-dot" :class="{online: !serviceError}"></span><span>{{ serviceError ? '服务不可用' : '项目级文书服务' }}</span></div>
    </aside>
    <main class="document-platform-main">
      <header class="document-platform-toolbar">
        <div class="toolbar-context"><span class="toolbar-kicker">DOCUMENT CENTER</span><strong>{{ activeView === 'templates' ? '模板中心' : activeView === 'rendering' ? '渲染与归档' : activeView === 'editor' ? '文书编辑' : '文书工作台' }}</strong></div>
        <div class="toolbar-actions">
          <div v-if="activeView === 'templates'" class="toolbar-template-filters">
            <ElInput v-model="templateKeyword" clearable placeholder="搜索模板名称或编码" :prefix-icon="Search" />
            <ElSelect v-model="templateStatus" clearable placeholder="全部状态"><ElOption label="草稿" value="DRAFT" /><ElOption label="已发布" value="PUBLISHED" /><ElOption label="已归档" value="ARCHIVED" /></ElSelect>
          </div>
          <ElButton text :icon="Refresh" :loading="isLoading" @click="loadAll">刷新</ElButton>
          <ElButton v-if="activeView === 'templates'" text :icon="Lock" :disabled="!selectedTemplateId" @click="openPermissionDrawer">权限设置</ElButton>
          <ElButton v-if="activeView === 'templates'" type="primary" :icon="Plus" @click="startNewTemplate">新建模板</ElButton>
          <ElButton v-else type="primary" :icon="Plus" @click="startNewDocument">新建文书</ElButton>
        </div>
      </header>
      <ElAlert v-if="serviceError" class="document-platform-alert" type="warning" :closable="false" show-icon :title="serviceError" />
      <ElSkeleton v-if="isLoading && !templates.length && !documents.length" class="document-platform-skeleton" :rows="8" animated />
      <section v-else-if="activeView === 'workspace'" class="platform-view workspace-view"><div class="summary-strip"><div><span>模板总数</span><strong>{{ templates.length }}</strong><small>项目级模板</small></div><div><span>已发布模板</span><strong>{{ publishedTemplates }}</strong><small>可用于新建文书</small></div><div><span>近期文书</span><strong>{{ documents.length }}</strong><small>按项目隔离</small></div><div><span>可打印文书</span><strong>{{ readyDocuments }}</strong><small>已有 PDF 产物</small></div></div><div class="workspace-grid"><section class="platform-panel"><div class="panel-heading"><div><h2>最近文书</h2><span>编辑、渲染和归档都由文书服务记录。</span></div><ElButton text @click="setView('editor')">进入编辑器</ElButton></div><ElEmpty v-if="!documents.length" description="文书服务尚未返回记录" /><div v-else class="document-list"><button v-for="row in documents.slice(0, 8)" :key="row.id" class="document-row" type="button" @click="selectDocument(row)"><span class="document-row-icon"><Document /></span><span class="document-row-copy"><strong>{{ row.title || '未命名文书' }}</strong><small>{{ row.patientName || '未关联患者' }} · {{ row.templateCode }} · {{ formatDate(row.updatedAt) }}</small></span><span class="status-badge" :class="statusClass(row.status)">{{ statusLabel(row.status) }}</span></button></div></section><section class="platform-panel"><div class="panel-heading"><div><h2>模板目录</h2><span>独立维护打印 HTML 与 CSS。</span></div><ElButton text @click="setView('templates')">管理模板</ElButton></div><ElEmpty v-if="!templates.length" description="模板服务尚未返回模板" /><div v-else class="template-list"><button v-for="template in templates.slice(0, 6)" :key="template.id" type="button" class="template-row" @click="setTemplateDraft(template); setView('templates')"><span><strong>{{ template.name }}</strong><small>{{ template.code }} · {{ paperLabel(template.paperSize) }}</small></span><span class="status-badge" :class="statusClass(template.status)">{{ statusLabel(template.status) }}</span></button></div></section></div></section>
      <section v-else-if="activeView === 'editor'" class="platform-view editor-view">
        <aside class="editor-document-list">
          <div class="section-toolbar"><strong>文书列表</strong><ElButton text :icon="Plus" aria-label="新建文书" title="新建文书" @click="startNewDocument" /></div>
          <ElInput v-model="documentKeyword" clearable placeholder="搜索文书" :prefix-icon="Search" @keyup.enter="loadDocuments" />
          <div class="editor-list-scroll">
            <ElEmpty v-if="!documents.length && !hasUnsavedDocument" description="暂无文书记录" />
            <button v-if="hasUnsavedDocument" type="button" class="editor-document-row active unsaved" @click="focusUnsavedDocument">
              <strong>{{ draftDocumentLabel }}</strong><span>{{ documentDraft.patientName || '未关联患者' }}</span><small>未保存 · {{ selectedDocumentTemplate?.name || '模板草稿' }}</small>
            </button>
            <button v-for="row in documents" :key="row.id" type="button" class="editor-document-row" :class="{active: selectedDocumentId === row.id}" @click="selectDocument(row)"><strong>{{ row.title || '未命名文书' }}</strong><span>{{ row.patientName || '未关联患者' }}</span><small>{{ formatDate(row.updatedAt) }}</small></button>
          </div>
        </aside>
        <section class="editor-canvas-panel">
          <div class="editor-toolbar"><div class="editor-toolbar-group"><ElButton text :class="{pressed: editor?.isActive('bold')}" @click="toggleMark('bold')"><b>B</b></ElButton><ElButton text :class="{pressed: editor?.isActive('italic')}" @click="toggleMark('italic')"><i>I</i></ElButton><ElButton text @click="toggleMark('bulletList')">列表</ElButton><ElButton text @click="toggleMark('orderedList')">编号</ElButton></div><div class="editor-toolbar-group"><span v-if="isDirty" class="dirty-indicator">未保存</span><ElButton type="primary" :loading="isSaving" :disabled="!documentDraft.templateId" @click="saveCurrentDocument">保存草稿</ElButton><ElButton :loading="isRendering" :disabled="!documentDraft.id" @click="renderCurrentDocument">生成 PDF</ElButton></div></div>
          <div class="editor-host" @contextmenu="openDocumentContextMenu" @keydown="openDocumentKeyboardContextMenu">
            <div :key="editorShellRevision" ref="editorShellHost" class="editor-template-shell" v-html="editorShellHtml"></div>
            <Teleport v-if="editor && editorContentTarget" :to="editorContentTarget"><EditorContent :editor="editor" /></Teleport>
          </div>
        </section>
        <aside class="editor-inspector"><div class="inspector-section"><div class="inspector-heading"><strong>文书属性</strong><span>保存到项目文书库</span></div><label>文书标题<ElInput v-model="documentDraft.title" placeholder="例如：入院护理评估单" /></label><label>患者姓名<ElInput v-model="documentDraft.patientName" placeholder="可选" /></label><label>就诊号<ElInput v-model="documentDraft.visitNo" placeholder="可选" /></label><label>使用模板<ElSelect v-model="documentDraft.templateId" placeholder="选择模板" @change="applyTemplateSelection"><ElOption v-for="template in documentTemplateOptions" :key="template.id" :label="template.name + ' v' + template.version" :value="template.id" /></ElSelect></label></div><div class="inspector-section"><div class="inspector-heading"><strong>插入变量</strong><span>由模板契约定义</span></div><div class="token-grid"><button v-for="token in ['patient.name', 'patient.visitNo', 'document.title', 'document.date', 'doctor.name']" :key="token" type="button" @click="insertToken(token)">{{ token }}</button></div></div><div class="inspector-section inspector-note"><Lock /><span>正文由渲染服务套用模板 CSS，正式打印只输出服务端生成的 PDF。</span></div></aside>
      </section>
      <section v-else-if="activeView === 'templates'" class="platform-view template-view">
        <div class="template-center-grid">
          <section class="template-catalog"><div class="catalog-heading"><strong>模板目录</strong><span>{{ filteredTemplates.length }} 个模板</span></div><ElEmpty v-if="!filteredTemplates.length" :description="templates.length ? '没有匹配的模板' : '模板接口未返回数据'" /><button v-for="template in filteredTemplates" :key="template.id" type="button" class="catalog-item" :class="{active: selectedTemplateId === template.id}" @click="setTemplateDraft(template)"><span><strong>{{ template.name }}</strong><small>{{ template.code }} · v{{ template.version }}</small></span><span class="status-badge" :class="statusClass(template.status)">{{ statusLabel(template.status) }}</span></button></section>
          <section class="template-detail">
            <div class="detail-toolbar"><div><strong>{{ templateDraft.name || '新建模板' }}</strong><span>版本由后端保存并递增</span></div><div><ElButton :icon="Printer" :disabled="!templateDraft.bodyHtml.trim()" @click="printCurrentTemplate">试打模板</ElButton><ElButton :disabled="!selectedTemplateId" @click="publishCurrentTemplate">发布版本</ElButton><ElButton type="primary" :loading="isSaving" @click="saveCurrentTemplate">保存模板</ElButton></div></div>
            <div class="template-form-grid">
              <label>模板编码<ElInput v-model="templateDraft.code" placeholder="例如 admission-assessment" /></label><label>模板名称<ElInput v-model="templateDraft.name" placeholder="例如 入院护理评估单" /></label><label>纸张<ElSelect v-model="templateDraft.paperSize"><ElOption label="A4" value="A4" /><ElOption label="A3" value="A3" /><ElOption label="标签纸" value="LABEL" /></ElSelect></label><label>方向<ElSelect v-model="templateDraft.orientation"><ElOption label="纵向" value="PORTRAIT" /><ElOption label="横向" value="LANDSCAPE" /></ElSelect></label>
              <label>上边距（mm）<ElInput v-model.number="templateDraft.margins.top" type="number" min="0" max="100" /></label><label>右边距（mm）<ElInput v-model.number="templateDraft.margins.right" type="number" min="0" max="100" /></label><label>下边距（mm）<ElInput v-model.number="templateDraft.margins.bottom" type="number" min="0" max="100" /></label><label>左边距（mm）<ElInput v-model.number="templateDraft.margins.left" type="number" min="0" max="100" /></label>
            </div>
            <div class="template-designer-heading"><strong>模板正文</strong><div class="designer-mode-switch" role="tablist" aria-label="模板编辑模式"><button type="button" role="tab" :aria-selected="templateDesignerMode === 'visual'" :class="{active: templateDesignerMode === 'visual'}" @click="setTemplateDesignerMode('visual')">可视化设计</button><button type="button" role="tab" :aria-selected="templateDesignerMode === 'code'" :class="{active: templateDesignerMode === 'code'}" @click="setTemplateDesignerMode('code')">HTML / CSS</button></div></div>
            <div v-if="templateDesignerMode === 'visual'" class="template-visual-designer">
              <div class="template-designer-toolbar">
                <div><button type="button" title="粗体" @mousedown.prevent="formatTemplate('bold')"><b>B</b></button><button type="button" title="斜体" @mousedown.prevent="formatTemplate('italic')"><i>I</i></button><button type="button" title="一级标题" @mousedown.prevent="formatTemplate('formatBlock', 'h1')">H1</button><button type="button" title="二级标题" @mousedown.prevent="formatTemplate('formatBlock', 'h2')">H2</button><button type="button" title="正文" @mousedown.prevent="formatTemplate('formatBlock', 'p')">正文</button></div>
                <div class="template-token-tools"><button v-for="token in ['patient.name', 'patient.visitNo', 'document.title', 'document.content', 'document.date', 'doctor.name']" :key="token" type="button" @mousedown.prevent="insertTemplateToken(token)">{{ token }}</button></div>
              </div>
              <ElAlert v-if="templatePaginationIssue" class="template-pagination-alert" :title="templatePaginationIssue" type="warning" :closable="false" show-icon />
              <div class="template-paper-stage">
                <div class="template-page-deck" :class="[`is-${templateDraft.paperSize.toLowerCase()}`, `is-${templateDraft.orientation.toLowerCase()}`]" :data-template-designer-scope="templateDesignerScopeId" :style="templatePaperStyle" @mousedown="focusTemplateDesigner">
                  <div class="template-paper-sheets" aria-hidden="true">
                    <section v-for="pageNumber in templatePageNumbers" :key="pageNumber" class="template-paper"><span>{{ paperLabel(templateDraft.paperSize) }} · {{ pageNumber }}/{{ templatePageCount }}</span></section>
                  </div>
                  <div :key="templateDesignerRevision" ref="templateVisualHost" class="template-visual-host" contenteditable="true" role="textbox" aria-label="模板正文" aria-multiline="true" spellcheck="false" @input="syncTemplateVisualHtml" @blur="syncTemplateVisualHtml" @load.capture="scheduleTemplatePagination" @error.capture="scheduleTemplatePagination" v-html="templateDesignerHtml"></div>
                </div>
              </div>
            </div>
            <div v-else class="template-code-grid"><label><span>打印 HTML 模板</span><textarea v-model="templateDraft.bodyHtml" spellcheck="false" placeholder="由模板中心维护独立 HTML"></textarea></label><label><span>打印 CSS</span><textarea v-model="templateDraft.printCss" spellcheck="false" placeholder="@page { size: A4 portrait; }"></textarea></label></div>
          </section>
        </div>
      </section>
      <section v-else class="platform-view rendering-view"><div class="rendering-toolbar"><div><strong>渲染与归档</strong><span>Go 渲染服务负责生成 PDF；浏览器加载真实 PDF 后打开打印对话框。</span></div><ElButton :icon="Refresh" @click="loadRenderJobs">刷新任务</ElButton></div><div class="rendering-grid"><section class="rendering-jobs"><ElEmpty v-if="!renderJobs.length" description="暂无渲染任务" /><div v-for="job in renderJobs" :key="job.id" class="render-job-row" :class="{active: previewJobId === String(job.id)}" @click="void previewPdf(job)"><span class="job-icon"><Check v-if="job.status === 'SUCCEEDED'" /><Clock v-else /></span><span><strong>文书 #{{ job.documentId }}</strong><small>{{ formatDate(job.createdAt) }} · {{ job.status === 'SUCCEEDED' ? 'PDF 已生成' : job.status === 'FAILED' ? job.errorMessage : '等待渲染服务处理' }}</small></span><ElButton v-if="job.hasOutput" text :icon="Printer" @click.stop="printPdf(job)">打印</ElButton></div></section><section class="pdf-preview-panel"><div class="panel-heading"><div><h2>PDF 预览</h2><span>预览文件来自渲染服务</span></div><ElButton v-if="previewJob?.hasOutput" type="primary" :icon="Printer" @click="printPdf(previewJob)">打印 PDF</ElButton></div><iframe v-if="pdfUrl" :src="pdfUrl" title="文书 PDF 预览"></iframe><ElEmpty v-else description="选择一个已完成的渲染任务查看 PDF" /></section></div></section>
    </main>

    <EmisDrawer v-model="permissionDrawerVisible" title="模板权限" size="min(460px, 94vw)" append-to-body destroy-on-close>
      <div class="permission-drawer-content">
        <ElAlert v-if="roleError" :title="roleError" type="warning" :closable="false" show-icon />
        <ElAlert v-if="permissionError" :title="permissionError" type="error" :closable="false" show-icon />
        <div v-if="roleError" class="drawer-retry"><ElButton :icon="Refresh" :loading="roleLoading" @click="loadRoles">重新加载角色</ElButton></div>
        <label class="drawer-field">
          <span>角色</span>
          <ElSelect :model-value="permissionRoleId" filterable :loading="roleLoading" placeholder="选择项目角色" @update:model-value="selectPermissionRole">
            <ElOption v-for="role in permissionRoleOptions" :key="role.roleId" :label="roleLabel(role.roleId)" :value="role.roleId" :disabled="role.status !== '0'" />
            <ElOption v-for="permission in missingPermissionRoles" :key="`missing-${permission.roleId}`" :label="roleLabel(permission.roleId)" :value="permission.roleId" disabled />
          </ElSelect>
        </label>
        <div class="drawer-field">
          <span>操作权限</span>
          <ElCheckboxGroup v-model="permissionActions" class="permission-checkboxes">
            <ElCheckbox v-for="option in permissionOptions" :key="option.key" :value="option.key">{{ option.label }}</ElCheckbox>
          </ElCheckboxGroup>
        </div>
        <div class="permission-mask-preview"><span>权限掩码</span><code>{{ permissionMaskPreview }}</code></div>
        <div v-if="templatePermissions.length" class="saved-permissions">
          <span class="saved-permissions-label">已配置角色</span>
          <div v-for="permission in templatePermissions" :key="permission.roleId" class="saved-permission-row" :class="{active: permissionRoleId === permission.roleId}">
            <button type="button" class="saved-permission-select" @click="selectPermissionRole(permission.roleId)"><span>{{ roleLabel(permission.roleId) }}</span><code>{{ normalizedPermissionMask(permission.permissionMask) }}</code></button>
            <ElButton text type="danger" :icon="Delete" title="移除该角色权限" aria-label="移除该角色权限" :loading="permissionSaving" @click="removePermission(permission.roleId)" />
          </div>
        </div>
      </div>
      <template #footer><div class="drawer-footer"><ElButton @click="permissionDrawerVisible = false">取消</ElButton><ElButton type="primary" :loading="permissionSaving" :disabled="!permissionRoleId" @click="savePermissions">保存权限</ElButton></div></template>
    </EmisDrawer>

    <EmisDrawer v-model="importDrawerVisible" :title="importDrawerTitle" size="min(620px, 96vw)" append-to-body destroy-on-close>
      <ElSkeleton v-if="importLoading" :rows="6" animated />
      <ElAlert v-else-if="importError" :title="importError" type="warning" :closable="false" show-icon />
      <ElEmpty v-else-if="!importItems.length" :description="importKind === 'imaging' ? '暂无可识别的影像检查记录' : '暂无可导入记录'" />
      <ElCheckboxGroup v-else v-model="selectedImportIds" class="patient-import-list">
        <ElCheckbox v-for="item in importItems" :key="item.id" :value="item.id" class="patient-import-item">
          <span class="patient-import-copy"><strong>{{ item.title }}</strong><small>{{ item.meta }}</small><span>{{ item.summary }}</span></span>
        </ElCheckbox>
      </ElCheckboxGroup>
      <template #footer><div class="drawer-footer"><ElButton @click="importDrawerVisible = false">取消</ElButton><ElButton type="primary" :disabled="!selectedImportIds.length" @click="insertSelectedPatientData">插入所选（{{ selectedImportIds.length }}）</ElButton></div></template>
    </EmisDrawer>

    <Teleport to="body">
      <div v-if="contextMenu.visible" ref="contextMenuElement" class="document-context-menu" :style="{left: `${contextMenu.x}px`, top: `${contextMenu.y}px`}" role="menu" aria-label="导入患者数据" @contextmenu.prevent @pointerdown.stop @keydown="navigateContextMenu">
        <button type="button" role="menuitem" @click="openPatientImport('vitals')"><Clock /><span>导入生命体征</span></button>
        <button type="button" role="menuitem" @click="openPatientImport('exam')"><Search /><span>导入检查检验</span></button>
        <button type="button" role="menuitem" @click="openPatientImport('imaging')"><View /><span>导入影像检查</span></button>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.document-platform-page { display: grid; min-height: 100%; grid-template-columns: 218px minmax(0, 1fr); color: #1e2a36; background: #f4f6f8; }.document-platform-sidebar { display: flex; min-width: 0; flex-direction: column; border-right: 1px solid #dfe5ea; background: #fbfcfd; }.document-platform-brand { display: flex; align-items: center; gap: 10px; min-height: 68px; padding: 0 18px; border-bottom: 1px solid #e5eaee; }.brand-mark { display: grid; width: 30px; height: 30px; place-items: center; color: #fff; background: #1779ad; border-radius: 6px; }.brand-mark svg { width: 17px; }.document-platform-brand strong, .document-platform-brand small { display: block; }.document-platform-brand small { margin-top: 3px; color: #78909c; font-size: 10px; letter-spacing: .04em; }.document-platform-nav { display: grid; gap: 3px; padding: 16px 10px; }.document-platform-nav button { display: flex; align-items: center; gap: 10px; min-height: 38px; padding: 0 12px; border: 0; color: #526271; background: transparent; cursor: pointer; text-align: left; font: inherit; font-size: 13px; }.document-platform-nav button svg { width: 16px; }.document-platform-nav button:hover { color: #1b6f98; background: #edf5f8; }.document-platform-nav button.active { color: #126a91; background: #e5f1f5; font-weight: 650; }.document-platform-sidebar-footer { display: flex; align-items: center; gap: 7px; margin-top: auto; padding: 16px; border-top: 1px solid #e5eaee; color: #83919c; font-size: 11px; }.service-dot { width: 7px; height: 7px; border-radius: 50%; background: #cf923e; }.service-dot.online { background: #4d9b78; }
.document-platform-page.embedded { grid-template-columns: minmax(0, 1fr); }
.document-platform-main { min-width: 0; min-height: 100%; overflow: auto; }.document-platform-toolbar { display: flex; min-height: 68px; align-items: center; justify-content: space-between; gap: 16px; padding: 0 24px; border-bottom: 1px solid #dfe5ea; background: #fff; }.toolbar-context { display: flex; align-items: baseline; gap: 11px; }.toolbar-kicker { color: #7d909d; font-size: 10px; letter-spacing: .1em; }.toolbar-context strong { font-size: 18px; font-weight: 650; }.toolbar-actions { display: flex; gap: 8px; }.document-platform-alert { margin: 14px 24px 0; }.document-platform-skeleton { margin: 22px 24px; }.platform-view { padding: 22px 24px 28px; }.summary-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border: 1px solid #dfe5ea; background: #fff; }.summary-strip > div { min-height: 108px; padding: 17px 18px; border-right: 1px solid #e5eaee; }.summary-strip > div:last-child { border-right: 0; }.summary-strip span, .summary-strip small { display: block; color: #71818d; font-size: 12px; }.summary-strip strong { display: block; margin: 10px 0 4px; color: #1b6f98; font-size: 25px; font-weight: 650; }.workspace-grid, .rendering-grid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(300px, .65fr); gap: 14px; margin-top: 18px; }.platform-panel, .editor-document-list, .editor-canvas-panel, .editor-inspector, .rendering-jobs, .pdf-preview-panel { min-width: 0; border: 1px solid #dfe5ea; background: #fff; }.panel-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 16px 18px 12px; border-bottom: 1px solid #e5eaee; }.panel-heading h2 { margin: 0; font-size: 15px; }.panel-heading span, .panel-heading > div > span { display: block; margin-top: 4px; color: #778894; font-size: 12px; }.document-list, .template-list { padding: 7px 10px; }.document-row, .template-row, .catalog-item { display: flex; width: 100%; align-items: center; gap: 10px; min-height: 58px; padding: 8px; border: 0; border-bottom: 1px solid #eef1f3; color: inherit; background: #fff; cursor: pointer; text-align: left; font: inherit; }.document-row:hover, .template-row:hover, .catalog-item:hover { background: #f7fafb; }.document-row-icon { display: grid; width: 28px; height: 28px; place-items: center; color: #1779ad; background: #edf5f8; border-radius: 4px; }.document-row-copy, .template-row > span:first-child, .catalog-item > span:first-child { min-width: 0; flex: 1; }.document-row-copy strong, .document-row-copy small, .template-row strong, .template-row small, .catalog-item strong, .catalog-item small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.document-row-copy strong, .template-row strong, .catalog-item strong { font-size: 13px; }.document-row-copy small, .template-row small, .catalog-item small { margin-top: 4px; color: #7b8b96; font-size: 11px; }.status-badge { flex: 0 0 auto; padding: 3px 6px; border: 1px solid #d7e0e5; color: #71818d; font-size: 11px; }.status-badge.is-published, .status-badge.is-ready, .status-badge.is-succeeded { border-color: #b7dbc6; color: #327d5a; background: #f1faf4; }.status-badge.is-draft, .status-badge.is-rendering, .status-badge.is-running { border-color: #ead1a9; color: #966b25; background: #fff9ec; }.status-badge.is-archived, .status-badge.is-failed { border-color: #e4c1c1; color: #a65d5d; background: #fff7f7; }
.editor-view { display: grid; min-height: calc(100vh - 68px); grid-template-columns: 218px minmax(420px, 1fr) 260px; gap: 14px; }.section-toolbar, .editor-toolbar, .detail-toolbar, .rendering-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; }.section-toolbar { min-height: 48px; padding: 0 12px; border-bottom: 1px solid #e5eaee; }.editor-document-list > .el-input { width: calc(100% - 20px); margin: 10px; }.editor-list-scroll { max-height: calc(100vh - 210px); overflow: auto; }.editor-document-row { display: block; width: 100%; padding: 11px 12px; border: 0; border-bottom: 1px solid #eef1f3; background: #fff; color: #364654; cursor: pointer; text-align: left; }.editor-document-row:hover { background: #f7fafb; }.editor-document-row.active { background: #eaf4f7; box-shadow: inset 3px 0 #1779ad; }.editor-document-row strong, .editor-document-row span, .editor-document-row small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.editor-document-row span, .editor-document-row small { margin-top: 4px; color: #7a8994; font-size: 11px; }.editor-toolbar { min-height: 48px; padding: 0 12px; border-bottom: 1px solid #e5eaee; }.editor-toolbar-group { display: flex; align-items: center; gap: 2px; }.editor-toolbar .pressed { color: #126a91; background: #eaf4f7; }.dirty-indicator { margin-right: 8px; color: #a36e25; font-size: 11px; }.editor-host { min-height: 600px; padding: 34px 44px 80px; background: #fff; }.editor-host :deep(.ProseMirror) { min-height: 520px; outline: none; color: #273845; font-family: Georgia, 'Times New Roman', serif; font-size: 15px; line-height: 1.75; }.editor-host :deep(.ProseMirror h1) { margin: 0 0 20px; font-size: 24px; }.editor-host :deep(.ProseMirror h2) { margin: 22px 0 10px; font-size: 19px; }.editor-host :deep(.ProseMirror ul), .editor-host :deep(.ProseMirror ol) { padding-left: 24px; }.editor-inspector { overflow: auto; }.inspector-section { padding: 16px; border-bottom: 1px solid #e5eaee; }.inspector-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 13px; }.inspector-heading span { color: #87949d; font-size: 11px; }.inspector-section label { display: grid; gap: 6px; margin-bottom: 12px; color: #556673; font-size: 12px; }.token-grid { display: flex; flex-wrap: wrap; gap: 6px; }.token-grid button { padding: 5px 7px; border: 1px solid #d8e2e7; color: #246b89; background: #f5fafb; cursor: pointer; font: inherit; font-size: 11px; }.inspector-note { display: flex; gap: 8px; color: #80909b; font-size: 11px; line-height: 1.55; }.inspector-note svg { width: 14px; flex: 0 0 auto; }
.rendering-toolbar { align-items: center; }.template-center-grid { display: grid; min-height: 650px; grid-template-columns: 280px minmax(0, 1fr); border: 1px solid #dfe5ea; background: #fff; }.template-catalog { border-right: 1px solid #dfe5ea; }.catalog-heading { display: flex; justify-content: space-between; padding: 16px; border-bottom: 1px solid #e5eaee; }.catalog-heading span { color: #82919b; font-size: 11px; }.catalog-item { justify-content: space-between; }.catalog-item.active { color: #126a91; background: #eaf4f7; box-shadow: inset 3px 0 #1779ad; }.template-detail { min-width: 0; padding-bottom: 20px; }.detail-toolbar { padding: 15px 18px; border-bottom: 1px solid #e5eaee; }.detail-toolbar > div:last-child { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }.detail-toolbar > div:last-child .el-button + .el-button { margin-left: 0; }.detail-toolbar strong, .detail-toolbar span { display: block; }.detail-toolbar span { margin-top: 4px; color: #83919c; font-size: 11px; }.template-form-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; padding: 18px; }.template-form-grid label, .template-code-grid label { display: grid; gap: 6px; color: #566774; font-size: 12px; }.template-code-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 0 18px 18px; }.template-code-grid textarea { min-height: 260px; padding: 10px; border: 1px solid #d8e2e7; color: #334552; background: #fbfcfd; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.55; resize: vertical; }.rendering-toolbar { padding-bottom: 16px; border-bottom: 1px solid #dfe5ea; }.rendering-toolbar strong, .rendering-toolbar span { display: block; }.rendering-toolbar span { margin-top: 4px; color: #7c8c96; font-size: 12px; }.render-job-row { display: flex; align-items: center; gap: 10px; min-height: 68px; padding: 10px 14px; border-bottom: 1px solid #eef1f3; background: #fff; color: #334552; cursor: pointer; }.render-job-row:hover, .render-job-row.active { background: #f5fafb; }.render-job-row > span:nth-child(2) { min-width: 0; flex: 1; }.render-job-row strong, .render-job-row small { display: block; }.render-job-row small { margin-top: 4px; color: #82919b; font-size: 11px; }.job-icon { display: grid; width: 26px; height: 26px; place-items: center; color: #327d5a; background: #f1faf4; border-radius: 4px; }.job-icon svg { width: 14px; }.pdf-preview-panel iframe { display: block; width: calc(100% - 28px); height: 650px; margin: 14px; border: 1px solid #dfe5ea; background: #eef2f4; }.pdf-preview-panel > .el-empty { min-height: 440px; }
.editor-document-row.unsaved small { color: #966b25; }.editor-template-shell { min-height: 520px; color: #273845; font-family: Georgia, 'Times New Roman', serif; font-size: 15px; line-height: 1.75; }.editor-template-shell :deep(h1) { margin: 0 0 20px; font-size: 24px; text-align: center; }.editor-template-shell :deep(h2) { margin: 22px 0 10px; font-size: 19px; }.editor-template-shell :deep(table) { width: 100%; border-collapse: collapse; }.editor-template-shell :deep(th), .editor-template-shell :deep(td) { padding: 6px; border: 1px solid #9eabb3; vertical-align: top; }.editor-template-shell :deep([data-document-editor-slot]) { min-height: 160px; }.editor-host :deep(.is-editor-empty:first-child::before) { height: 0; float: left; color: #a3adb5; content: attr(data-placeholder); pointer-events: none; }
.template-designer-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 18px 12px; }.designer-mode-switch { display: inline-flex; border: 1px solid #ccd8df; border-radius: 4px; overflow: hidden; }.designer-mode-switch button { min-height: 32px; padding: 0 12px; border: 0; border-right: 1px solid #ccd8df; color: #5c6c77; background: #fff; cursor: pointer; font: inherit; font-size: 12px; }.designer-mode-switch button:last-child { border-right: 0; }.designer-mode-switch button.active { color: #fff; background: #1779ad; }.template-visual-designer { margin: 0 18px 18px; border: 1px solid #d8e2e7; }.template-designer-toolbar { display: flex; min-height: 48px; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 9px; border-bottom: 1px solid #d8e2e7; background: #f8fafb; }.template-designer-toolbar > div { display: flex; flex-wrap: wrap; gap: 4px; }.template-designer-toolbar button { min-width: 32px; min-height: 30px; padding: 0 8px; border: 1px solid #d6e0e5; border-radius: 3px; color: #40515d; background: #fff; cursor: pointer; font: inherit; font-size: 11px; }.template-designer-toolbar button:hover { border-color: #8cb8cb; color: #126a91; background: #f1f8fa; }.template-token-tools { justify-content: flex-end; }.template-token-tools button { color: #246b89; background: #f5fafb; }.template-paper-stage { min-height: 680px; padding: 24px; overflow: auto; background: #edf1f3; }.template-code-grid { padding-top: 0; }
.document-platform-toolbar { min-height: 58px; padding: 6px 16px; }.toolbar-actions { min-width: 0; align-items: center; flex-wrap: wrap; justify-content: flex-end; }.toolbar-actions .el-button + .el-button { margin-left: 0; }.toolbar-template-filters { display: flex; min-width: 320px; align-items: center; gap: 8px; }.toolbar-template-filters .el-input { width: 220px; }.toolbar-template-filters .el-select { width: 126px; }.template-view { padding: 12px 16px 18px; }.template-center-grid { min-height: 580px; grid-template-columns: 244px minmax(0, 1fr); }.catalog-heading { padding: 12px; }.catalog-item { min-height: 52px; padding: 7px 10px; }.template-detail { padding-bottom: 12px; }.detail-toolbar { padding: 10px 12px; }.template-form-grid { gap: 9px 10px; padding: 12px; }.template-designer-heading { padding: 0 12px 9px; }.template-visual-designer { margin: 0 12px 12px; }.template-designer-toolbar { min-height: 42px; padding: 5px 7px; }.template-paper-stage { min-height: 560px; padding: 16px; }.template-code-grid { gap: 10px; padding: 0 12px 12px; }.editor-host :deep(.ProseMirror h3) { margin: 18px 0 8px; font-size: 16px; }
.template-paper-stage { padding: 16px 16px 36px; }
.template-pagination-alert { margin: 8px; }
.template-page-deck { position: relative; width: var(--template-deck-width); min-width: var(--template-paper-width); height: var(--template-paper-height); margin: 0 auto; }
.template-paper-sheets { position: absolute; inset: 0; display: flex; gap: var(--template-page-gap); pointer-events: none; }
.template-paper { position: relative; display: block; width: var(--template-paper-width); min-width: 0; height: var(--template-paper-height); flex: 0 0 auto; aspect-ratio: auto; margin: 0; padding: 0; background: #fff; box-shadow: 0 2px 8px rgb(35 54 66 / 14%); }
.template-paper span { position: absolute; right: 0; bottom: -22px; color: #60727e; font-family: system-ui, sans-serif; font-size: 11px; letter-spacing: 0; white-space: nowrap; }
.template-page-deck:focus-within .template-paper { box-shadow: 0 0 0 2px rgb(23 121 173 / 22%), 0 2px 8px rgb(35 54 66 / 14%); }
.template-visual-host { position: absolute; z-index: 1; top: var(--template-margin-top); left: var(--template-margin-left); width: var(--template-content-width); min-width: 0; height: var(--template-content-height); min-height: 0; padding: 0; column-width: var(--template-content-width); column-gap: var(--template-flow-gap); column-fill: auto; overflow: visible; outline: none; background: transparent; overflow-wrap: anywhere; }
.template-page-deck.is-label .template-visual-host { column-width: auto; column-gap: normal; overflow: auto; }
.template-visual-host:focus { box-shadow: none; }
:where(.template-visual-host) { color: #263844; font-family: Georgia, 'Times New Roman', serif; font-size: 14px; line-height: 1.7; }
:where(.template-visual-host) :deep(h1) { margin: 0 0 20px; font-size: 22px; text-align: center; break-after: avoid-column; }
:where(.template-visual-host) :deep(h2) { margin: 20px 0 10px; font-size: 18px; break-after: avoid-column; }
:where(.template-visual-host) :deep(p) { orphans: 2; widows: 2; }
:where(.template-visual-host) :deep(img) { width: auto; max-width: 100%; max-height: var(--template-content-height); object-fit: contain; break-inside: avoid; }
:where(.template-visual-host) :deep(table) { width: 100%; max-width: 100%; border-collapse: collapse; break-inside: auto; }
:where(.template-visual-host) :deep(thead) { display: table-header-group; }
:where(.template-visual-host) :deep(th), :where(.template-visual-host) :deep(td) { min-width: 36px; padding: 6px; border: 1px solid #9eabb3; vertical-align: top; }
:where(.template-visual-host) :deep(tr), :where(.template-visual-host) :deep(figure), :where(.template-visual-host) :deep(hr) { break-inside: avoid; }
:where(.template-visual-host) :deep(pre) { max-width: 100%; white-space: pre-wrap; overflow-wrap: anywhere; }
.permission-drawer-content { display: grid; gap: 18px; }.drawer-retry { display: flex; justify-content: flex-end; margin-top: -10px; }.drawer-field { display: grid; gap: 8px; color: #526572; font-size: 12px; }.drawer-field > .el-select { width: 100%; }.permission-checkboxes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }.permission-checkboxes .el-checkbox { min-height: 34px; margin-right: 0; padding: 0 10px; border: 1px solid #dce4e8; background: #fff; }.permission-mask-preview { display: flex; min-height: 48px; align-items: center; justify-content: space-between; padding: 0 12px; border: 1px solid #dce4e8; background: #f7f9fa; color: #526572; font-size: 12px; }.permission-mask-preview code, .saved-permissions code { color: #126a91; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; }.saved-permissions { display: grid; gap: 6px; }.saved-permissions-label { margin-bottom: 2px; color: #526572; font-size: 12px; }.saved-permission-row { display: grid; min-height: 42px; grid-template-columns: minmax(0, 1fr) 38px; border: 1px solid #e1e7ea; background: #fff; }.saved-permission-row:hover, .saved-permission-row.active { border-color: #8cb8cb; background: #f1f8fa; }.saved-permission-select { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 10px; padding: 0 10px; border: 0; color: #40515d; background: transparent; cursor: pointer; text-align: left; font: inherit; font-size: 12px; }.saved-permission-select span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.saved-permission-row.active .saved-permission-select { color: #126a91; }.saved-permission-row > .el-button { width: 38px; height: 40px; margin: 0; }.drawer-footer { display: flex; justify-content: flex-end; gap: 8px; }.drawer-footer .el-button + .el-button { margin-left: 0; }
.patient-import-list { display: grid; gap: 8px; }.patient-import-item { width: 100%; height: auto; min-height: 72px; align-items: flex-start; margin-right: 0; padding: 11px 12px; border: 1px solid #dfe5ea; background: #fff; }.patient-import-item:hover { border-color: #9dbfce; background: #f7fafb; }.patient-import-item :deep(.el-checkbox__input) { margin-top: 4px; }.patient-import-item :deep(.el-checkbox__label) { min-width: 0; flex: 1; white-space: normal; }.patient-import-copy, .patient-import-copy strong, .patient-import-copy small, .patient-import-copy > span { display: block; }.patient-import-copy strong { color: #2d3f4c; font-size: 13px; }.patient-import-copy small { margin-top: 3px; color: #84919a; font-size: 11px; }.patient-import-copy > span { margin-top: 6px; color: #596b77; font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.document-context-menu { position: fixed; z-index: 4000; width: 196px; padding: 5px; border: 1px solid #d7e0e5; background: #fff; box-shadow: 0 8px 24px rgb(29 49 61 / 18%); }.document-context-menu button { display: flex; width: 100%; min-height: 38px; align-items: center; gap: 9px; padding: 0 10px; border: 0; color: #354955; background: transparent; cursor: pointer; text-align: left; font: inherit; font-size: 12px; }.document-context-menu button:hover, .document-context-menu button:focus-visible { color: #126a91; background: #edf5f8; outline: none; }.document-context-menu svg { width: 15px; height: 15px; flex: 0 0 auto; }
@media (max-width: 1150px) { .editor-view { grid-template-columns: 190px minmax(360px, 1fr); }.editor-inspector { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(3, 1fr); }.inspector-section { border-right: 1px solid #e5eaee; } }
@media (max-width: 850px) { .document-platform-page { grid-template-columns: 1fr; }.document-platform-sidebar { border-right: 0; border-bottom: 1px solid #dfe5ea; }.document-platform-nav { display: flex; overflow-x: auto; padding: 8px; }.document-platform-sidebar-footer { display: none; }.summary-strip { grid-template-columns: repeat(2, 1fr); }.summary-strip > div:nth-child(2) { border-right: 0; }.summary-strip > div:nth-child(n + 3) { border-top: 1px solid #e5eaee; }.workspace-grid, .rendering-grid, .template-center-grid { grid-template-columns: 1fr; }.template-catalog { border-right: 0; border-bottom: 1px solid #dfe5ea; }.editor-view { display: block; min-height: auto; }.editor-document-list, .editor-canvas-panel { margin-bottom: 14px; }.editor-list-scroll { max-height: 260px; }.editor-inspector { display: block; }.editor-host { padding: 24px 20px 60px; }.template-form-grid { grid-template-columns: repeat(2, 1fr); }.template-code-grid { grid-template-columns: 1fr; } }
@media (max-width: 560px) { .document-platform-toolbar, .platform-view { padding-right: 14px; padding-left: 14px; }.document-platform-toolbar { align-items: flex-start; flex-direction: column; padding-top: 12px; padding-bottom: 12px; }.toolbar-actions { width: 100%; }.toolbar-actions .el-button { flex: 1; }.summary-strip { grid-template-columns: 1fr; }.summary-strip > div { border-right: 0; border-bottom: 1px solid #e5eaee; }.summary-strip > div:last-child { border-bottom: 0; }.template-form-grid { grid-template-columns: 1fr; }.detail-toolbar { align-items: flex-start; flex-direction: column; }.detail-toolbar > div:last-child { width: 100%; justify-content: flex-start; }.detail-toolbar .el-button { flex: 1 1 auto; }.pdf-preview-panel iframe { height: 480px; } }
@media (max-width: 1050px) { .document-platform-toolbar { align-items: flex-start; flex-direction: column; }.toolbar-actions { width: 100%; justify-content: flex-start; }.toolbar-template-filters { flex: 1 1 auto; }.template-paper-stage { min-height: 480px; } }
@media (max-width: 620px) { .toolbar-template-filters { display: grid; width: 100%; min-width: 0; flex: 1 1 100%; grid-template-columns: minmax(0, 1fr) 118px; }.toolbar-template-filters .el-input, .toolbar-template-filters .el-select { width: 100%; }.toolbar-actions .el-button { flex: 0 1 auto; }.permission-checkboxes { grid-template-columns: repeat(2, minmax(0, 1fr)); }.template-paper { min-width: 400px; } }
.template-paper { min-width: 0; }
</style>
