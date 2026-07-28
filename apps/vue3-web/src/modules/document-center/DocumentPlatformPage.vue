<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, useId, watch} from 'vue';
import {onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter} from 'vue-router';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import {Editor, EditorContent} from '@tiptap/vue-3';
import {NodeSelection} from '@tiptap/pm/state';
import {listGradeRecords, type GradeformsMode, type GradeRecord} from '@emis/plugin-gradeforms/client';
import type {AuthUser} from '@emis/shared-store';
import {EmisDrawer} from '@emis/ui-vue';
import {ElAlert, ElButton, ElCheckbox, ElCheckboxGroup, ElEmpty, ElInput, ElInputNumber, ElMessage, ElMessageBox, ElOption, ElSelect, ElSkeleton, ElSwitch} from 'element-plus';
import {Back, Calendar, Check, Clock, Delete, Document, EditPen, Files, Grid, Lock, Plus, Printer, Refresh, Search, View} from '@element-plus/icons-vue';
import {
  DocumentCenterApiError, getDocument, getKnowledgeBaseNodes, getRenderJob, getRenderJobFile, getTemplate, listDocuments,
  listKnowledgeBaseLibraries, listPatientExamResults, listPatientVitalSigns, listProjectDepartments, listProjectRoles, listRenderJobs,
  listTemplates, publishTemplate,
  renderDocument, saveDocument, saveTemplate, updateTemplatePermissions,
  type DocumentCenterContext, type DocumentCenterDepartment, type DocumentCenterRole, type DocumentTemplatePermission, type DocumentRecord,
  type DocumentStatus, type DocumentTemplate, type KnowledgeBaseLibrary, type KnowledgeBaseNode, type PaperSize,
  type PatientExamResult, type PatientVitalSign, type RenderJob, type TemplateStatus
} from './document-center-api';
import DocumentEditorToolbar from './DocumentEditorToolbar.vue';
import type {DocumentBarcodeInsertPayload} from './DocumentBarcodeDialog.vue';
import DocumentKnowledgeImportDialog, {
  type DocumentKnowledgeItem,
  type DocumentKnowledgeKind,
  type DocumentKnowledgeSearchPayload
} from './DocumentKnowledgeImportDialog.vue';
import type {DocumentQrCodeInsertPayload} from './DocumentQrCodeDialog.vue';
import DocumentReadonlyView from './DocumentReadonlyView.vue';
import DocumentScoreImportDialog, {
  type DocumentNrsFaceInsertPayload,
  type DocumentScoreImportRecord
} from './DocumentScoreImportDialog.vue';
import type {DocumentSignatureInsertPayload} from './DocumentSignatureDialog.vue';
import MenstrualHistoryDialog, {type MenstrualHistoryInsertPayload} from './MenstrualHistoryDialog.vue';
import PeriodontalChartDrawer from './PeriodontalChartDrawer.vue';
import {
  createDocumentFormattingExtensions,
  documentPositionIsClinicalEditable,
  documentSelectionIsClinicalEditable,
  type DocumentImageAttributes
} from './document-editor-extensions';
import {createDocumentTextBoxContent, DOCUMENT_TEXT_BOX_HINT} from './document-text-box';
import {
  composeDocumentTemplateBodyHtml,
  createProtectedImportHtml,
  isComposedDocumentTemplateHtml,
  isLegacyWholePageDocumentHtml,
  protectLegacyImportedContentHtml,
  upgradeComposedDocumentTemplateHtml,
  upgradeLegacyWholePageDocumentHtml,
  type DocumentProtectedSourceKind
} from './document-protected-content';
import {normalizeDocumentEditorHtml, renderPageTokens, sanitizeDocumentHtml} from './document-rendering';
import {renderMenstrualHistoryHtml} from './menstrual-history';
import {
  periodontalChartScaleForContentWidth,
  type PeriodontalChartMode
} from './periodontal-chart';
import DocumentTemplateMaintenanceLayout from './DocumentTemplateMaintenanceLayout.vue';
import DocumentTemplateCreateDialog, {
  type DocumentTemplateCreateMetadata,
  type DocumentTemplateInfoMetadata,
  type DocumentTemplateInfoMode
} from './DocumentTemplateCreateDialog.vue';
import type {
  DocumentTemplateMaintenanceFilter,
  DocumentTemplateMaintenanceMode,
  DocumentTemplateMaintenanceQuery,
  DocumentTemplateMaintenanceRow,
  DocumentTemplateMaintenanceStatusChange
} from './document-template-maintenance';
import {allDefinitionFields, assessmentDefinitionMap, recordFields} from '../gradeforms/assessment-data';
import type {AssessmentDefinition, AssessmentField, AssessmentValue, AssessmentValues} from '../gradeforms/assessment-types';
import {
  getPreTriageDictionaries,
  getPreTriagePatientByEmgSeq,
  lookupPreTriagePatient,
  preTriageOptionLabel,
  preTriageOptionValue,
  type PreTriageDictionaryOption
} from '../pre-triage/pre-triage-api';
import {getNrsPainLevel, NRS_TYPE_OPTIONS} from '../pre-triage/pre-triage-nrs';
import {
  createTemplateDesignerCss, DOCUMENT_FOOTER_HEIGHT_MM, DOCUMENT_HEADER_HEIGHT_MM, measureTemplatePagination,
  resolveTemplatePaperLayout, synchronizeTemplatePageCss
} from './template-paper-layout';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null; embedded?: boolean; templateDesignerOnly?: boolean};
type ViewKey = 'workspace' | 'editor' | 'templates' | 'template-designer' | 'rendering';
type TemplateDesignerRegion = 'body' | 'header' | 'footer';
type EditorInsertTarget = 'document' | 'template';
type PermissionAction = 'create' | 'delete' | 'update' | 'query' | 'import' | 'export';
type PatientImportKind = 'vitals' | 'exam' | 'imaging';
type PatientImportItem = {id: string; title: string; meta: string; summary: string; html: string};
type DocumentTableOptions = {rows: number; cols: number; withHeaderRow: boolean};
type TemplateLoadOptions = {refreshCatalog?: boolean};
type TemplateSaveOptions = {updateRoute?: boolean; showSuccess?: boolean};
type TemplateDesignerRouteSnapshot = {
  path: string;
  fullPath: string;
  templateId: number;
  templateCode: string;
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
};
type TemplateInfoRequestSnapshot = {
  sequence: number;
  fullPath: string;
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
};
const UNSAVED_DOCUMENT_MESSAGE = '文书还未保存，确定要刷新页面吗？';
const UNSAVED_TEMPLATE_MESSAGE = '模板还未保存，确定要关闭吗？';
const DEFAULT_TEMPLATE_BODY_HTML = '<article><h1 data-template-fixed-field="document-title">{{document.title}}</h1><p data-template-fixed-field="patient-summary"><strong>患者：</strong>{{patient.name}}　<strong>就诊号：</strong>{{patient.visitNo}}　<strong>记录日期：</strong>{{document.date}}</p><hr><h2 data-template-fixed-field="chief-complaint">主诉</h2><div>{{document.content}}</div><hr><p data-template-fixed-field="author-summary"><strong>记录医师：</strong>{{doctor.name}}　<strong>记录时间：</strong>{{document.date}}</p></article>';
const DEFAULT_TEMPLATE_PRINT_CSS = 'body { font-family: serif; font-size: 14px; line-height: 1.7; }\nh1 { text-align: center; font-size: 22px; }';
const DEFAULT_TEMPLATE_PROTECTED_FIELDS = [
  {id: 'document-title', label: '文书标题', kind: 'template', source: 'bodyHtml', locked: true, allowRemarks: false},
  {id: 'patient-summary', label: '患者信息', kind: 'template', source: 'bodyHtml', locked: true, allowRemarks: false},
  {id: 'chief-complaint', label: '主诉', kind: 'template', source: 'bodyHtml', locked: true, allowRemarks: false},
  {id: 'author-summary', label: '记录医师与时间', kind: 'template', source: 'bodyHtml', locked: true, allowRemarks: false}
] satisfies DocumentTemplate['protectedFields'];
const SURGERY_KNOWLEDGE_PATTERN = /(?:手术|术式|手术编码|cm3|icd[-_ ]?9[-_ ]?pcs|operation|surgery|procedure)/i;
const DISEASE_KNOWLEDGE_PATTERN = /(?:疾病|诊断|病种|icd[-_ ]?10|disease|diagnos)/i;
const KNOWLEDGE_SEARCH_OPTION_LIMIT = 80;
const KNOWLEDGE_CATEGORY_RESULT_LIMIT = 160;
const GRADEFORM_MODES: GradeformsMode[] = ['braden', 'rating', 'sys-assess'];
const permissionOptions: Array<{key: PermissionAction; label: string; bit: number}> = [
  {key: 'create', label: '增', bit: 1},
  {key: 'delete', label: '删', bit: 3},
  {key: 'update', label: '改', bit: 2},
  {key: 'query', label: '查', bit: 0},
  {key: 'import', label: '导入', bit: 5},
  {key: 'export', label: '导出', bit: 4}
];
const templateRegionOptions: Array<{value: TemplateDesignerRegion; label: string}> = [
  {value: 'body', label: '正文'},
  {value: 'header', label: '页眉'},
  {value: 'footer', label: '页脚'}
];
const commonTemplateTypes = [
  '门急诊病历', '急诊留观记录', '会诊记录', '病案首页', '入院记录', '出院记录', '住院医嘱', '手术记录',
  '检查记录', '检验记录', '病理报告', '病程记录', '首次病程', '日常病程', '体温单', '护理记录',
  '评估量表', '知情同意书', '出院小结', '死亡记录', '行业规范标准', '其他'
] as const;
const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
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
  if (/templates?\/designer|template-designer/.test(normalized)) return 'template-designer';
  if (/template/.test(normalized)) return 'templates';
  if (/documents?\/records?|clinical-?documents?|document-?printing/.test(normalized)) return 'editor';
  return 'workspace';
}
const activeView = ref<ViewKey>(props.templateDesignerOnly ? 'template-designer' : viewForPath(route.path));
const templateDesignerActive = computed(() => props.templateDesignerOnly || activeView.value === 'template-designer');
const templates = ref<DocumentTemplate[]>([]);
const templateRows = ref<DocumentTemplate[]>([]);
const templateTotal = ref(0);
const templatePageNum = ref(1);
const templatePageSize = ref(10);
const templateFilterMode = ref<DocumentTemplateMaintenanceMode>('type');
const templateFilterKey = ref('all');
const selectedTemplateIds = ref<Array<string | number>>([]);
const statusChangingTemplateIds = ref<Array<string | number>>([]);
const departments = ref<DocumentCenterDepartment[]>([]);
const documents = ref<DocumentRecord[]>([]);
const renderJobs = ref<RenderJob[]>([]);
const selectedTemplateId = ref<number>();
const selectedDocumentId = ref<number>();
const templateKeyword = ref('');
const documentKeyword = ref('');
const documentStatus = ref<DocumentStatus | ''>('');
const isLoading = ref(false);
const isSaving = ref(false);
const templatePublishing = ref(false);
const isRendering = ref(false);
const templateSwitching = ref(false);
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
const templateCreateDialogVisible = ref(false);
const templateCreating = ref(false);
const templateCreateError = ref('');
const templateInfoDialogMode = ref<DocumentTemplateInfoMode>('create');
const templateInfoTarget = ref<DocumentTemplate>();
const templateInfoLoadingId = ref<number>();
const templateDirty = ref(false);
let componentMounted = false;
const contextMenu = reactive({visible: false, x: 0, y: 0, insertPos: 0});
const contextMenuElement = ref<HTMLElement>();
const periodontalDrawerVisible = ref(false);
const periodontalInsertTarget = ref<EditorInsertTarget>('document');
const periodontalChartMode = ref<PeriodontalChartMode>('periodontal');
const menstrualHistoryDialogVisible = ref(false);
const menstrualHistoryInsertTarget = ref<EditorInsertTarget>('document');
const readonlyDrawerVisible = ref(false);
const readonlyLoading = ref(false);
const readonlyDocument = ref<DocumentRecord>();
const importDrawerVisible = ref(false);
const importLoading = ref(false);
const importError = ref('');
const importKind = ref<PatientImportKind>('vitals');
const importItems = ref<PatientImportItem[]>([]);
const selectedImportIds = ref<string[]>([]);
const importSourceKey = ref('');
const knowledgeDialogVisible = ref(false);
const knowledgeInsertTarget = ref<EditorInsertTarget>('document');
const surgeryKnowledgeLoading = ref(false);
const diseaseKnowledgeLoading = ref(false);
const surgeryKnowledgeError = ref('');
const diseaseKnowledgeError = ref('');
const surgeryKnowledgeItems = ref<DocumentKnowledgeItem[]>([]);
const diseaseKnowledgeItems = ref<DocumentKnowledgeItem[]>([]);
let knowledgeSession = 0;
let surgeryKnowledgeRequestSequence = 0;
let diseaseKnowledgeRequestSequence = 0;
let knowledgeLibrariesCache: KnowledgeBaseLibrary[] | undefined;
let surgeryKnowledgeAbortController: AbortController | undefined;
let diseaseKnowledgeAbortController: AbortController | undefined;
const scoreDialogVisible = ref(false);
const scoreInsertTarget = ref<EditorInsertTarget>('document');
const scoreLoading = ref(false);
const scoreError = ref('');
const scoreImportRecords = ref<DocumentScoreImportRecord[]>([]);
let scoreRequestSequence = 0;
let roleRequestSequence = 0;
let importRequestSequence = 0;
let protectedImportInstanceSequence = 0;
let templateCatalogRequestSequence = 0;
let templatePageRequestSequence = 0;
let templateDesignerLoadSequence = 0;
let templateInfoLoadSequence = 0;
let templateInfoRequestSequence = 0;
const pdfUrl = ref('');
const pdfObjectUrl = ref('');
const previewJobId = ref<string>();
const editor = shallowRef<Editor | null>(null);
const editorToolbarRevision = ref(0);
const templateEditor = shallowRef<Editor | null>(null);
const templateEditorRevision = ref(0);
const editorShellHtml = ref('<div data-document-editor-slot></div>');
const editorShellRevision = ref(0);
const editorShellHost = ref<HTMLElement>();
const editorContentTarget = shallowRef<HTMLElement | null>(null);
const documentEditorScopeId = `document-editor-${useId().replaceAll(':', '')}`;
const documentPageCount = ref(1);
const templateDesignerRegion = ref<TemplateDesignerRegion>('body');
const templateVisualHost = ref<HTMLElement>();
const templateLogoInput = ref<HTMLInputElement>();
const templateDesignerScopeId = `document-template-${useId().replaceAll(':', '')}`;
const templatePageCount = ref(1);
const templatePaginationIssue = ref('');
const templatePageGapPx = 20;
const isDirty = ref(false);
const documentDraft = reactive<Partial<DocumentRecord> & {templateId: number; contentHtml: string}>({templateId: 0, title: '', patientName: '', visitNo: '', contentHtml: ''});
const templateDraft = reactive<Omit<Partial<DocumentTemplate>, 'margins'> & Pick<DocumentTemplate, 'code' | 'name' | 'paperSize' | 'orientation' | 'margins' | 'headerHtml' | 'footerHtml' | 'bodyHtml' | 'printCss'>>({
  code: '',
  name: '',
  templateType: '其他',
  departmentId: 0,
  departmentName: '',
  sortOrder: 0,
  enabled: true,
  protectedFields: [],
  paperSize: 'A4',
  orientation: 'PORTRAIT',
  margins: {top: 16, right: 16, bottom: 16, left: 16},
  headerHtml: '',
  footerHtml: '',
  bodyHtml: '',
  printCss: ''
});
const hasUnsavedChanges = computed(() => isDirty.value || (templateDesignerActive.value && templateDirty.value));
const publishedTemplates = computed(() => templates.value.filter(item => item.status === 'PUBLISHED').length);
const readyDocuments = computed(() => documents.value.filter(item => item.status === 'FINAL' || item.status === 'READY').length);
const previewJob = computed(() => renderJobs.value.find(job => String(job.id) === previewJobId.value));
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
const templateHeaderHeightMm = computed(() => templateDraft.headerHtml.trim() ? DOCUMENT_HEADER_HEIGHT_MM : 0);
const templateFooterHeightMm = computed(() => templateDraft.footerHtml.trim() ? DOCUMENT_FOOTER_HEIGHT_MM : 0);
const templatePaperLayout = computed(() => resolveTemplatePaperLayout(
  templateDraft.paperSize,
  templateDraft.orientation,
  templateDraft.margins
));
const templatePageNumbers = computed(() => Array.from({length: templatePageCount.value}, (_, index) => index + 1));
const templatePaperStyle = computed(() => ({
  '--periodontal-chart-scale': periodontalChartScaleForContentWidth(templatePaperLayout.value.contentWidthMm),
  '--template-paper-width': `${templatePaperLayout.value.widthMm}mm`,
  '--template-paper-height': `${templatePaperLayout.value.heightMm}mm`,
  '--template-content-width': `${templatePaperLayout.value.contentWidthMm}mm`,
  '--template-content-height': `${Math.max(1, templatePaperLayout.value.contentHeightMm - templateHeaderHeightMm.value - templateFooterHeightMm.value)}mm`,
  '--template-margin-top': `${templatePaperLayout.value.margins.top}mm`,
  '--template-margin-right': `${templatePaperLayout.value.margins.right}mm`,
  '--template-margin-bottom': `${templatePaperLayout.value.margins.bottom}mm`,
  '--template-margin-left': `${templatePaperLayout.value.margins.left}mm`,
  '--template-header-height': `${templateHeaderHeightMm.value}mm`,
  '--template-footer-height': `${templateFooterHeightMm.value}mm`,
  '--template-body-top': `${templatePaperLayout.value.margins.top + templateHeaderHeightMm.value}mm`,
  '--template-page-gap': `${templatePageGapPx}px`,
  '--template-flow-gap': `calc(${templatePaperLayout.value.margins.right + templatePaperLayout.value.margins.left}mm + ${templatePageGapPx}px)`,
  '--template-deck-width': `calc(${templatePaperLayout.value.widthMm * templatePageCount.value}mm + ${templatePageGapPx * (templatePageCount.value - 1)}px)`
}));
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
const templateMaintenanceRows = computed<DocumentTemplateMaintenanceRow[]>(() => templateRows.value);
const templateTypeOptions = computed(() => Array.from(new Set([
  ...commonTemplateTypes,
  ...templates.value.map(template => template.templateType?.trim()).filter((value): value is string => Boolean(value))
])));
const templateCategoryFilters = computed<DocumentTemplateMaintenanceFilter[]>(() => templateTypeOptions.value.map(type => ({
  key: type,
  label: type,
  count: templates.value.filter(template => (template.templateType?.trim() || '其他') === type).length
})));
const templateDepartmentFilters = computed<DocumentTemplateMaintenanceFilter[]>(() => {
  const byId = new Map<number, DocumentCenterDepartment>();
  departments.value.forEach(department => byId.set(department.departmentId, department));
  templates.value.forEach(template => {
    if (!template.departmentId || byId.has(template.departmentId)) return;
    byId.set(template.departmentId, {
      departmentId: template.departmentId,
      projectId: Number(props.projectId || 0),
      departmentName: template.departmentName || `科室 #${template.departmentId}`,
      departmentCode: '',
      parentId: 0,
      orderNum: 0,
      status: '0'
    });
  });
  return Array.from(byId.values())
    .filter(department => department.departmentId > 0 && department.status !== '1')
    .sort((left, right) => left.departmentName.localeCompare(right.departmentName, 'zh-CN'))
    .map(department => ({
      key: String(department.departmentId),
      label: department.departmentName,
      count: templates.value.filter(template => template.departmentId === department.departmentId).length
    }));
});
const documentTemplateOptions = computed(() => templates.value.filter(template => (
  (template.status === 'PUBLISHED' && template.enabled !== false) || template.id === documentDraft.templateId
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
function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (!hasUnsavedChanges.value) return;
  event.preventDefault();
  event.returnValue = templateDesignerActive.value && templateDirty.value ? UNSAVED_TEMPLATE_MESSAGE : UNSAVED_DOCUMENT_MESSAGE;
}
async function refreshAllWithConfirmation() {
  if (hasUnsavedChanges.value) {
    const templateIsDirty = templateDesignerActive.value && templateDirty.value;
    try {
      await ElMessageBox.confirm(templateIsDirty ? UNSAVED_TEMPLATE_MESSAGE : UNSAVED_DOCUMENT_MESSAGE, templateIsDirty ? '未保存模板' : '未保存文书', {
        type: 'warning',
        confirmButtonText: '仍然刷新',
        cancelButtonText: '继续编辑'
      });
    } catch {
      return;
    }
  }
  await loadAll();
}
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
function resolveTemplateFragment(source: string, values: Record<string, string>) {
  return sanitizeTemplateHtml(source.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (placeholder, token: string) => values[token] ?? placeholder));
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
const templateSampleValues = computed<Record<string, string>>(() => ({
  'patient.name': escapeHtml(patientContext.value.patientName || '示例患者'),
  'patient.visitNo': escapeHtml(patientContext.value.visitNo || 'V202607250001'),
  'document.title': escapeHtml(templateDraft.name.trim() || '文书标题'),
  'document.date': escapeHtml(new Date().toLocaleDateString('zh-CN')),
  'document.content': '<p>这是模板试打内容，用于核对纸张、页边距和排版。</p>',
  'doctor.name': escapeHtml(String(props.user?.empName || props.user?.userName || '示例医生')),
  'hospital.name': escapeHtml(String(props.user?.hospitalName || '院区名称'))
}));
const templateHeaderPreviewHtml = computed(() => resolveTemplateFragment(templateDraft.headerHtml, templateSampleValues.value));
const templateFooterPreviewHtml = computed(() => resolveTemplateFragment(templateDraft.footerHtml, templateSampleValues.value));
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
  if (editor.value) editor.value.commands.setContent(documentDraft.contentHtml, {emitUpdate: false});
  refreshDocumentEditorShell();
  isDirty.value = true;
  void nextTick(() => editor.value?.commands.focus('end'));
  ElMessage.success(selectedDocumentId.value ? `已按“${item.name}”重建文书，请保存确认更改` : `已载入模板“${item.name}”`);
}
function currentTemplateMaintenanceQuery(): DocumentTemplateMaintenanceQuery {
  return {
    mode: templateFilterMode.value,
    filterKey: templateFilterKey.value,
    keyword: templateKeyword.value.trim(),
    pageNum: templatePageNum.value,
    pageSize: templatePageSize.value
  };
}
function templateListRequest(query: DocumentTemplateMaintenanceQuery) {
  return {
    keyword: query.keyword || undefined,
    templateType: query.mode === 'type' && query.filterKey !== 'all' ? query.filterKey : undefined,
    departmentId: query.mode === 'department' && query.filterKey !== 'all' ? Number(query.filterKey) : undefined,
    pageNum: query.pageNum,
    pageSize: query.pageSize
  };
}
async function listCompleteTemplateCatalog(requestContext: DocumentCenterContext, sequence: number) {
  const firstPage = await listTemplates(requestContext, {pageNum: 1, pageSize: 100});
  if (sequence !== templateCatalogRequestSequence || !isRequestContextCurrent(requestContext)) return undefined;
  const rows = [...firstPage.rows];
  const pageSize = Math.max(1, Number(firstPage.pageSize) || 100);
  const totalPages = Math.max(1, Math.ceil(Math.max(firstPage.total, rows.length) / pageSize));
  for (let pageNum = 2; pageNum <= totalPages; pageNum += 1) {
    const page = await listTemplates(requestContext, {pageNum, pageSize});
    if (sequence !== templateCatalogRequestSequence || !isRequestContextCurrent(requestContext)) return undefined;
    rows.push(...page.rows);
  }
  return Array.from(new Map(rows.map(template => [template.id, template])).values());
}
async function loadTemplates(query = currentTemplateMaintenanceQuery(), options: TemplateLoadOptions = {}) {
  const refreshCatalog = options.refreshCatalog ?? true;
  const requestContext = {...context.value};
  const pageSequence = ++templatePageRequestSequence;
  const catalogSequence = refreshCatalog ? ++templateCatalogRequestSequence : 0;
  const [pageResult, catalogResult] = await Promise.allSettled([
    listTemplates(requestContext, templateListRequest(query)),
    refreshCatalog
      ? listCompleteTemplateCatalog(requestContext, catalogSequence)
      : Promise.resolve<DocumentTemplate[] | undefined>(undefined)
  ] as const);
  const contextIsCurrent = isRequestContextCurrent(requestContext);
  if (pageSequence === templatePageRequestSequence && contextIsCurrent) {
    if (pageResult.status === 'fulfilled') {
      const page = pageResult.value;
      templateRows.value = page.rows;
      templateTotal.value = page.total;
      templatePageNum.value = Math.max(1, page.pageNum || query.pageNum);
      templatePageSize.value = Math.max(1, page.pageSize || query.pageSize);
    } else {
      serviceError.value = errorText(pageResult.reason, '模板中心接口不可用');
    }
  }
  if (refreshCatalog && catalogSequence === templateCatalogRequestSequence && contextIsCurrent) {
    if (catalogResult.status === 'fulfilled' && catalogResult.value) {
      templates.value = catalogResult.value;
    } else if (catalogResult.status === 'rejected') {
      serviceError.value = errorText(catalogResult.reason, '模板目录加载不完整');
    }
  }
  return pageSequence;
}
async function requestDepartments(
  requestContext: DocumentCenterContext,
  fallback = {
    departmentId: Number(props.user?.deptId || 0),
    departmentName: String(props.user?.deptName || '').trim()
  }
) {
  try {
    return await listProjectDepartments(requestContext);
  } catch {
    return fallback.departmentId > 0 && fallback.departmentName
      ? [{
          departmentId: fallback.departmentId,
          projectId: Number(requestContext.projectId || 0),
          departmentName: fallback.departmentName,
          departmentCode: '',
          parentId: 0,
          orderNum: 0,
          status: '0'
        }]
      : [];
  }
}
async function loadDepartments() {
  const requestContext = {...context.value};
  const result = await requestDepartments(requestContext);
  if (isRequestContextCurrent(requestContext)) departments.value = result;
  return result;
}
async function handleTemplateMaintenanceQuery(query: DocumentTemplateMaintenanceQuery) {
  templateFilterMode.value = query.mode;
  templateFilterKey.value = query.filterKey;
  templateKeyword.value = query.keyword;
  templatePageNum.value = query.pageNum;
  templatePageSize.value = query.pageSize;
  isLoading.value = true;
  const request = loadTemplates(query, {refreshCatalog: false});
  const sequence = templatePageRequestSequence;
  await request;
  if (sequence === templatePageRequestSequence) isLoading.value = false;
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
function routeTemplateIdentity() {
  const templateId = Number(route.query.templateId || 0);
  const templateCode = String(route.query.templateCode || '').trim();
  if (!Number.isInteger(templateId) || templateId <= 0 || !templateCode) return undefined;
  return {templateId, templateCode};
}
async function loadTemplateDesignerPage(
  identity: ReturnType<typeof routeTemplateIdentity>,
  snapshot: TemplateDesignerRouteSnapshot,
  sequence: number
) {
  if (!identity) {
    if (sequence === templateDesignerLoadSequence && templateDesignerRouteMatches(snapshot)) {
      selectedTemplateId.value = undefined;
      serviceError.value = '模板设计器缺少有效的模板 ID 或模板编码，请从模板中心重新进入。';
    }
    return;
  }
  const requestContext = templateDesignerRequestContext(snapshot);
  const [template, loadedDepartments] = await Promise.all([
    getTemplate(requestContext, identity.templateId),
    requestDepartments(requestContext)
  ]);
  if (sequence !== templateDesignerLoadSequence || !templateDesignerRouteMatches(snapshot)) return;
  if (template.code !== identity.templateCode) {
    selectedTemplateId.value = undefined;
    throw new DocumentCenterApiError(409, 'TEMPLATE_IDENTITY_MISMATCH', '模板 ID 与模板编码不一致，请从模板中心重新进入。');
  }
  departments.value = loadedDepartments;
  setTemplateDraft(template);
}
async function loadAll() {
  isLoading.value = true;
  serviceError.value = '';
  if (templateDesignerActive.value) {
    const identity = routeTemplateIdentity();
    const snapshot = captureTemplateDesignerRouteSnapshot(
      identity?.templateId || Number(route.query.templateId || 0),
      identity?.templateCode || String(route.query.templateCode || '')
    );
    const sequence = ++templateDesignerLoadSequence;
    try {
      await loadTemplateDesignerPage(identity, snapshot, sequence);
    } catch (error) {
      if (sequence === templateDesignerLoadSequence && templateDesignerRouteMatches(snapshot)) {
        serviceError.value = errorText(error, '模板信息加载失败');
      }
    } finally {
      if (sequence === templateDesignerLoadSequence) isLoading.value = false;
    }
    return;
  }
  await Promise.all([loadTemplates(), loadDepartments(), loadDocuments(), loadRenderJobs()]);
  isLoading.value = false;
  if (activeView.value === 'editor' && hasPatientContext.value && route.query.mode === 'edit') {
    if (documents.value[0]) await selectDocument(documents.value[0]);
    else await createDocumentDraft(false);
    return;
  }
  if (activeView.value === 'editor') await ensureEditorReady();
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

let templatePaginationFrame = 0;
let templateResizeObserver: ResizeObserver | undefined;
let templateDesignerStyleElement: HTMLStyleElement | undefined;
function updateTemplatePagination() {
  templatePaginationFrame = 0;
  const host = templateDesignerRegion.value === 'body'
    ? templateEditor.value?.view.dom || templateVisualHost.value
    : templateVisualHost.value;
  if (!host) return;
  if (!templatePaperLayout.value.isContentAreaValid || templatePaperLayout.value.contentHeightMm <= templateHeaderHeightMm.value + templateFooterHeightMm.value) {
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
    layout,
    {headerMm: templateHeaderHeightMm.value, footerMm: templateFooterHeightMm.value}
  );
  if (synchronized !== templateDraft.printCss) templateDraft.printCss = synchronized;
}
function refreshTemplateDesignerPrintStyles() {
  if (!templateDesignerStyleElement) return;
  const scopeSelector = `[data-template-designer-scope="${templateDesignerScopeId}"]`;
  templateDesignerStyleElement.textContent = createTemplateDesignerCss(templateDraft.printCss, scopeSelector);
  void document.fonts.ready.then(scheduleTemplatePagination);
}
function templateRegionHtml(region = templateDesignerRegion.value) {
  if (region === 'header') return templateDraft.headerHtml;
  if (region === 'footer') return templateDraft.footerHtml;
  return templateDraft.bodyHtml;
}
function setTemplateRegionHtml(region: TemplateDesignerRegion, html: string) {
  if (region === 'header') templateDraft.headerHtml = html;
  else if (region === 'footer') templateDraft.footerHtml = html;
  else templateDraft.bodyHtml = html;
}
function templateRegionPlaceholder(region: TemplateDesignerRegion) {
  if (region === 'header') return '设计模板页眉，可插入院区名称、Logo 和模板变量。';
  if (region === 'footer') return '设计模板页脚，可插入院区名称、页码和模板变量。';
  return '设计模板正文；临床文书只能编辑 {{document.content}} 对应的正文区域。';
}
function focusTemplateDesigner(event: MouseEvent) {
  const host = templateEditor.value?.view.dom;
  if (!host || host.contains(event.target as Node)) return;
  templateEditor.value?.commands.focus('end');
}
function mountTemplateEditor(source: string) {
  const region = templateDesignerRegion.value;
  const content = normalizeDocumentEditorHtml(sanitizeTemplateHtml(source || '<p></p>'));
  templateEditor.value?.destroy();
  templateEditor.value = new Editor({
    extensions: [
      StarterKit.configure({heading: {levels: [1, 2, 3, 4]}}),
      Placeholder.configure({placeholder: templateRegionPlaceholder(region)}),
      ...createDocumentFormattingExtensions({preserveTemplateStructure: true})
    ],
    content,
    editable: true,
    onUpdate: ({editor: instance}) => {
      setTemplateRegionHtml(region, instance.getHTML());
      if (templateDesignerActive.value) templateDirty.value = true;
      templateEditorRevision.value += 1;
      synchronizeTemplatePrintCss();
      scheduleTemplatePagination();
    },
    onSelectionUpdate: () => { templateEditorRevision.value += 1; },
    onTransaction: () => { templateEditorRevision.value += 1; }
  });
  templateEditorRevision.value += 1;
}
function refreshTemplateDesigner(source = templateRegionHtml()) {
  mountTemplateEditor(sanitizeTemplateHtml(source || '<p></p>'));
  templatePageCount.value = 1;
  templatePaginationIssue.value = '';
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
    templateType: template.templateType || '其他',
    departmentId: template.departmentId || 0,
    departmentName: template.departmentName || '',
    sortOrder: template.sortOrder || 0,
    enabled: template.enabled !== false,
    protectedFields: Array.isArray(template.protectedFields) ? template.protectedFields.map(field => ({...field})) : [],
    version: template.version,
    status: template.status,
    paperSize: template.paperSize,
    orientation: template.orientation,
    margins: {...template.margins},
    headerHtml: template.headerHtml || '',
    footerHtml: template.footerHtml || '',
    bodyHtml: template.bodyHtml,
    printCss: template.printCss,
    updatedAt: template.updatedAt,
    updatedBy: template.updatedBy
  });
  synchronizeTemplatePrintCss();
  templatePermissions.value = (template.permissions || []).map(permission => ({...permission}));
  if (permissionRoleId.value) selectPermissionRole(permissionRoleId.value);
  templateDesignerRegion.value = 'body';
  refreshTemplateDesigner(template.bodyHtml);
  templateDirty.value = false;
  void nextTick(() => {
    if (selectedTemplateId.value === template.id) templateDirty.value = false;
  });
}
function templateCenterQuery() {
  const query = {...route.query};
  delete query.patientId;
  delete query.emgSeq;
  delete query.patientName;
  delete query.vstCad;
  delete query.mode;
  delete query.templateId;
  delete query.templateCode;
  return query;
}
function captureTemplateDesignerRouteSnapshot(
  templateId = Number(route.query.templateId || templateDraft.id || 0),
  templateCode = String(route.query.templateCode || templateDraft.code || '')
): TemplateDesignerRouteSnapshot {
  return {
    path: route.path,
    fullPath: route.fullPath,
    templateId,
    templateCode,
    projectId: props.projectId,
    apiBaseUrl: props.apiBaseUrl,
    accessToken: props.accessToken
  };
}
function templateDesignerRequestContext(snapshot: TemplateDesignerRouteSnapshot): DocumentCenterContext {
  return {
    projectId: snapshot.projectId,
    apiBaseUrl: snapshot.apiBaseUrl,
    accessToken: snapshot.accessToken
  };
}
function templateDesignerRouteMatches(snapshot: TemplateDesignerRouteSnapshot) {
  return componentMounted
    && route.fullPath === snapshot.fullPath
    && Number(route.query.templateId || 0) === snapshot.templateId
    && String(route.query.templateCode || '') === snapshot.templateCode
    && props.projectId === snapshot.projectId
    && props.apiBaseUrl === snapshot.apiBaseUrl
    && props.accessToken === snapshot.accessToken;
}
async function replaceTemplateDesignerRoute(template: DocumentTemplate, snapshot: TemplateDesignerRouteSnapshot) {
  if (!templateDesignerRouteMatches(snapshot)) return false;
  try {
    await router.replace({
      path: snapshot.path,
      query: {...templateCenterQuery(), templateId: String(template.id), templateCode: template.code}
    });
    return true;
  } catch {
    return false;
  }
}
function selectTemplateMaintenanceRow(row: DocumentTemplateMaintenanceRow | DocumentTemplate) {
  const templateId = Number(row.id || 0);
  if (!Number.isInteger(templateId) || templateId <= 0) return;
  selectedTemplateId.value = templateId;
  const template = templates.value.find(item => item.id === templateId)
    || templateRows.value.find(item => item.id === templateId);
  templatePermissions.value = (template?.permissions || []).map(permission => ({...permission}));
}
async function openTemplateDesigner(row: DocumentTemplateMaintenanceRow | DocumentTemplate) {
  const templateId = Number(row.id || 0);
  const templateCode = String(row.code || '').trim();
  if (!Number.isInteger(templateId) || templateId <= 0 || !templateCode) {
    ElMessage.error('模板 ID 或模板编码无效，无法进入设计器。');
    return;
  }
  await router.push({
    path: '/documents/templates/designer',
    query: {...templateCenterQuery(), templateId: String(templateId), templateCode}
  });
}
function startNewTemplate() {
  templateInfoLoadSequence += 1;
  templateInfoLoadingId.value = undefined;
  templateInfoDialogMode.value = 'create';
  templateInfoTarget.value = undefined;
  templateCreateError.value = '';
  templateCreateDialogVisible.value = true;
}
async function openTemplateInfoEditor(row: DocumentTemplateMaintenanceRow | DocumentTemplate) {
  const templateId = Number(row.id || 0);
  if (!Number.isInteger(templateId) || templateId <= 0) {
    ElMessage.error('模板 ID 无效，无法编辑模板信息。');
    return;
  }
  const requestContext = {...context.value};
  const requestFullPath = route.fullPath;
  const sequence = ++templateInfoLoadSequence;
  templateInfoLoadingId.value = templateId;
  try {
    const template = await getTemplate(requestContext, templateId);
    if (!componentMounted
      || sequence !== templateInfoLoadSequence
      || route.fullPath !== requestFullPath
      || !isRequestContextCurrent(requestContext)) return;
    templateInfoDialogMode.value = 'edit';
    templateInfoTarget.value = template;
    templateCreateError.value = '';
    selectTemplateMaintenanceRow(template);
    templateCreateDialogVisible.value = true;
  } catch (error) {
    if (componentMounted
      && sequence === templateInfoLoadSequence
      && route.fullPath === requestFullPath
      && isRequestContextCurrent(requestContext)) {
      ElMessage.error(errorText(error, '模板信息加载失败'));
    }
  } finally {
    if (sequence === templateInfoLoadSequence) templateInfoLoadingId.value = undefined;
  }
}
function captureTemplateInfoRequestSnapshot(): TemplateInfoRequestSnapshot {
  return {
    sequence: ++templateInfoRequestSequence,
    fullPath: route.fullPath,
    projectId: props.projectId,
    apiBaseUrl: props.apiBaseUrl,
    accessToken: props.accessToken
  };
}
function templateInfoRequestMatches(snapshot: TemplateInfoRequestSnapshot) {
  return componentMounted
    && snapshot.sequence === templateInfoRequestSequence
    && route.fullPath === snapshot.fullPath
    && props.projectId === snapshot.projectId
    && props.apiBaseUrl === snapshot.apiBaseUrl
    && props.accessToken === snapshot.accessToken;
}
async function createTemplateFromBasicInfo(metadata: DocumentTemplateCreateMetadata) {
  if (templateCreating.value) return;
  const layout = resolveTemplatePaperLayout(metadata.paperSize, metadata.orientation, metadata.margins);
  if (!layout.isContentAreaValid) {
    templateCreateError.value = '页边距已占满纸张，请调整后再保存。';
    return;
  }
  const printCss = synchronizeTemplatePageCss(
    DEFAULT_TEMPLATE_PRINT_CSS,
    metadata.paperSize,
    metadata.orientation,
    layout,
    {headerMm: 0, footerMm: 0}
  );
  const requestSnapshot = captureTemplateInfoRequestSnapshot();
  const requestContext = {...context.value};
  templateCreating.value = true;
  templateCreateError.value = '';
  try {
    const created = await saveTemplate(requestContext, {
      ...metadata,
      margins: {...layout.margins},
      protectedFields: DEFAULT_TEMPLATE_PROTECTED_FIELDS.map(field => ({...field})),
      headerHtml: '',
      footerHtml: '',
      bodyHtml: DEFAULT_TEMPLATE_BODY_HTML,
      printCss
    });
    if (!templateInfoRequestMatches(requestSnapshot)) return;
    templateCreateDialogVisible.value = false;
    ElMessage.success('模板基本信息已创建，正在进入设计器。');
    await openTemplateDesigner(created);
  } catch (error) {
    if (templateInfoRequestMatches(requestSnapshot)) {
      templateCreateError.value = errorText(error, '模板创建失败');
    }
  } finally {
    if (componentMounted && requestSnapshot.sequence === templateInfoRequestSequence) {
      templateCreating.value = false;
    }
  }
}
async function updateTemplateBasicInfo(metadata: DocumentTemplateInfoMetadata) {
  const source = templateInfoTarget.value;
  if (templateCreating.value || templateInfoDialogMode.value !== 'edit' || !source) return;
  const layout = resolveTemplatePaperLayout(metadata.paperSize, metadata.orientation, metadata.margins);
  if (!layout.isContentAreaValid) {
    templateCreateError.value = '页边距已占满纸张，请调整后再保存。';
    return;
  }
  const requestSnapshot = captureTemplateInfoRequestSnapshot();
  const requestContext = {...context.value};
  const targetId = source.id;
  const printCss = synchronizeTemplatePageCss(
    source.printCss,
    metadata.paperSize,
    metadata.orientation,
    layout,
    {
      headerMm: source.headerHtml.trim() ? DOCUMENT_HEADER_HEIGHT_MM : 0,
      footerMm: source.footerHtml.trim() ? DOCUMENT_FOOTER_HEIGHT_MM : 0
    }
  );
  templateCreating.value = true;
  templateCreateError.value = '';
  try {
    const updated = await saveTemplate(requestContext, {
      ...source,
      ...metadata,
      margins: {...layout.margins},
      protectedFields: (source.protectedFields || []).map(field => ({...field})),
      permissions: (source.permissions || []).map(permission => ({...permission})),
      printCss
    });
    if (!templateInfoRequestMatches(requestSnapshot)
      || templateInfoDialogMode.value !== 'edit'
      || templateInfoTarget.value?.id !== targetId) return;
    templateInfoTarget.value = updated;
    replaceTemplateInMemory(updated);
    selectTemplateMaintenanceRow(updated);
    templateCreateDialogVisible.value = false;
    ElMessage.success('模板信息已保存');
  } catch (error) {
    if (templateInfoRequestMatches(requestSnapshot)) {
      templateCreateError.value = errorText(error, '模板信息保存失败');
    }
  } finally {
    if (componentMounted && requestSnapshot.sequence === templateInfoRequestSequence) {
      templateCreating.value = false;
    }
  }
}
async function confirmDiscardUnsavedTemplate() {
  if (!templateDesignerActive.value || !templateDirty.value) return true;
  try {
    await ElMessageBox.confirm(UNSAVED_TEMPLATE_MESSAGE, '未保存模板', {
      type: 'warning',
      confirmButtonText: '放弃修改',
      cancelButtonText: '继续编辑'
    });
  } catch {
    return false;
  }
  templateDirty.value = false;
  return true;
}
async function returnToTemplateCenter() {
  if (!await confirmDiscardUnsavedTemplate()) return;
  await router.push({path: '/documents/templates', query: templateCenterQuery()});
}
function updateTemplateDepartment(departmentId: number) {
  templateDraft.departmentId = Number(departmentId || 0);
  templateDraft.departmentName = departments.value.find(item => item.departmentId === templateDraft.departmentId)?.departmentName || '';
}
function replaceTemplateInMemory(template: DocumentTemplate) {
  const catalogIndex = templates.value.findIndex(item => item.id === template.id);
  if (catalogIndex >= 0) templates.value[catalogIndex] = template;
  const pageIndex = templateRows.value.findIndex(item => item.id === template.id);
  if (pageIndex >= 0) templateRows.value[pageIndex] = template;
}
async function handleTemplateStatusChange(payload: DocumentTemplateMaintenanceStatusChange) {
  const template = templates.value.find(item => item.id === Number(payload.row.id))
    || templateRows.value.find(item => item.id === Number(payload.row.id));
  if (!template || statusChangingTemplateIds.value.includes(template.id)) return;
  statusChangingTemplateIds.value = [...statusChangingTemplateIds.value, template.id];
  try {
    const saved = await saveTemplate(context.value, {...template, enabled: payload.enabled});
    replaceTemplateInMemory(saved);
    if (selectedTemplateId.value === saved.id) setTemplateDraft(saved);
    ElMessage.success(payload.enabled ? '模板已启用' : '模板已停用');
  } catch (error) {
    serviceError.value = errorText(error, '模板状态更新失败');
  } finally {
    statusChangingTemplateIds.value = statusChangingTemplateIds.value.filter(id => id !== template.id);
  }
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
    status: 'DRAFT'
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
  insertDocumentImage({...payload, width, height, kind: 'signature'}, '电子签名已插入');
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
  insertTemplateImage({...payload, width, height, kind: 'signature'}, '电子签名已插入模板');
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
function activeKnowledgeStatus(status?: string) {
  const normalized = String(status || '').trim().toUpperCase();
  return !normalized || normalized === '0' || normalized === 'ACTIVE' || normalized === 'ENABLED' || normalized === 'PUBLISHED';
}
function knowledgeCategories(library: KnowledgeBaseLibrary, node: KnowledgeBaseNode) {
  const nodeText = [node.name, node.code, node.identifier, node.businessDomain, node.dictionaryType].filter(Boolean).join(' ');
  const libraryText = [library.name, library.code, library.description].filter(Boolean).join(' ');
  const categoriesFor = (source: string) => {
    const categories: DocumentKnowledgeKind[] = [];
    if (SURGERY_KNOWLEDGE_PATTERN.test(source)) categories.push('surgery');
    if (DISEASE_KNOWLEDGE_PATTERN.test(source)) categories.push('disease');
    return categories;
  };
  const libraryCategories = categoriesFor(libraryText);
  return libraryCategories.length ? libraryCategories : categoriesFor(nodeText);
}
function knowledgeNodePath(node: KnowledgeBaseNode, nodes: readonly KnowledgeBaseNode[]) {
  const nodesById = new Map(nodes.map(item => [item.nodeId, item]));
  const names: string[] = [];
  const visited = new Set<number>();
  let current: KnowledgeBaseNode | undefined = node;
  while (current && !visited.has(current.nodeId)) {
    visited.add(current.nodeId);
    if (current.name.trim()) names.unshift(current.name.trim());
    current = current.parentId > 0 ? nodesById.get(current.parentId) : undefined;
  }
  return names.join(' / ');
}
function knowledgeImportItems(library: KnowledgeBaseLibrary, nodes: readonly KnowledgeBaseNode[]) {
  const surgery: DocumentKnowledgeItem[] = [];
  const disease: DocumentKnowledgeItem[] = [];
  const surgeryKeys = new Set<string>();
  const diseaseKeys = new Set<string>();
  for (const node of nodes.filter(item => activeKnowledgeStatus(item.status))) {
    const categories = knowledgeCategories(library, node);
    if (!categories.length) continue;
    const path = knowledgeNodePath(node, nodes);
    const options = (node.options || []).filter(option => activeKnowledgeStatus(option.status));
    const sources = options.map(option => ({
      id: `${library.knowledgeBaseId}:${node.nodeId}:${option.optionId}`,
      optionId: option.optionId,
      title: String(option.text || option.value || node.name).trim(),
      value: String(option.value || '').trim(),
      comment: String(option.comment || '').trim(),
      pinyinCode: String(option.pinyinCode || '').trim(),
      wubiCode: String(option.wubiCode || '').trim()
    }));
    for (const source of sources) {
      if (!source.title) continue;
      const detail = [
        library.name,
        path,
        source.value && source.value !== source.title ? `编码 ${source.value}` : '',
        source.pinyinCode ? `拼音 ${source.pinyinCode}` : '',
        source.wubiCode ? `五笔 ${source.wubiCode}` : '',
        source.comment
      ].filter(Boolean).join(' · ');
      const content = `<p data-knowledge-base-id="${library.knowledgeBaseId}" data-knowledge-node-id="${node.nodeId}" data-knowledge-option-id="${escapeHtml(String(source.optionId))}" data-knowledge-option-value="${escapeHtml(source.value)}">${escapeHtml(source.title)}${source.comment ? `<br>${escapeHtml(source.comment)}` : ''}</p>`;
      const item: DocumentKnowledgeItem = {
        id: source.id,
        optionId: source.optionId,
        value: source.value,
        title: source.title,
        detail,
        content
      };
      const dedupeKey = source.optionId > 0
        ? `option:${source.optionId}`
        : `value:${source.value.toLocaleLowerCase()}`;
      for (const category of categories) {
        const target = category === 'surgery' ? surgery : disease;
        const keys = category === 'surgery' ? surgeryKeys : diseaseKeys;
        if (keys.has(dedupeKey)) continue;
        keys.add(dedupeKey);
        target.push(item);
      }
    }
  }
  return {surgery, disease};
}
function dedupeKnowledgeItems(items: readonly DocumentKnowledgeItem[]) {
  const seen = new Set<string>();
  return items.filter(item => {
    const optionId = String(item.optionId).trim();
    const key = optionId ? `option:${optionId}` : `value:${item.value.trim().toLocaleLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, KNOWLEDGE_CATEGORY_RESULT_LIMIT);
}
function setKnowledgeLoading(kind: DocumentKnowledgeKind, value: boolean) {
  if (kind === 'surgery') surgeryKnowledgeLoading.value = value;
  else diseaseKnowledgeLoading.value = value;
}
function setKnowledgeError(kind: DocumentKnowledgeKind, value: string) {
  if (kind === 'surgery') surgeryKnowledgeError.value = value;
  else diseaseKnowledgeError.value = value;
}
function setKnowledgeItems(kind: DocumentKnowledgeKind, value: DocumentKnowledgeItem[]) {
  if (kind === 'surgery') surgeryKnowledgeItems.value = value;
  else diseaseKnowledgeItems.value = value;
}
function nextKnowledgeRequestSequence(kind: DocumentKnowledgeKind) {
  if (kind === 'surgery') return ++surgeryKnowledgeRequestSequence;
  return ++diseaseKnowledgeRequestSequence;
}
function currentKnowledgeRequestSequence(kind: DocumentKnowledgeKind) {
  return kind === 'surgery' ? surgeryKnowledgeRequestSequence : diseaseKnowledgeRequestSequence;
}
function currentKnowledgeAbortController(kind: DocumentKnowledgeKind) {
  return kind === 'surgery' ? surgeryKnowledgeAbortController : diseaseKnowledgeAbortController;
}
function setKnowledgeAbortController(kind: DocumentKnowledgeKind, controller?: AbortController) {
  if (kind === 'surgery') surgeryKnowledgeAbortController = controller;
  else diseaseKnowledgeAbortController = controller;
}
function isRequestContextCurrent(requestContext: DocumentCenterContext) {
  return requestContext.projectId === props.projectId
    && requestContext.apiBaseUrl === props.apiBaseUrl
    && requestContext.accessToken === props.accessToken;
}
function cancelKnowledgeSearch(kind: DocumentKnowledgeKind, clear = false) {
  nextKnowledgeRequestSequence(kind);
  currentKnowledgeAbortController(kind)?.abort();
  setKnowledgeAbortController(kind);
  setKnowledgeLoading(kind, false);
  if (clear) {
    setKnowledgeItems(kind, []);
    setKnowledgeError(kind, '');
  }
}
function invalidateKnowledgeImport() {
  knowledgeSession += 1;
  cancelKnowledgeSearch('surgery', true);
  cancelKnowledgeSearch('disease', true);
  knowledgeLibrariesCache = undefined;
  knowledgeDialogVisible.value = false;
}
async function searchKnowledgeContents(payload: DocumentKnowledgeSearchPayload) {
  const query = payload.query.trim();
  const session = knowledgeSession;
  const sequence = nextKnowledgeRequestSequence(payload.kind);
  const requestContext = context.value;
  currentKnowledgeAbortController(payload.kind)?.abort();
  setKnowledgeAbortController(payload.kind);
  if (!query) {
    setKnowledgeLoading(payload.kind, false);
    setKnowledgeError(payload.kind, '');
    setKnowledgeItems(payload.kind, []);
    return;
  }
  const controller = new AbortController();
  setKnowledgeAbortController(payload.kind, controller);
  setKnowledgeLoading(payload.kind, true);
  setKnowledgeError(payload.kind, '');
  try {
    let libraries = knowledgeLibrariesCache;
    if (!libraries) {
      const rows = await listKnowledgeBaseLibraries(requestContext, {signal: controller.signal});
      if (
        controller.signal.aborted
        || session !== knowledgeSession
        || sequence !== currentKnowledgeRequestSequence(payload.kind)
        || !isRequestContextCurrent(requestContext)
        || !knowledgeDialogVisible.value
      ) return;
      libraries = rows.filter(library => activeKnowledgeStatus(library.status));
      knowledgeLibrariesCache = libraries;
    }
    const results = await Promise.allSettled(libraries.map(library => getKnowledgeBaseNodes(
      requestContext,
      library.knowledgeBaseId,
      {keyword: query, optionLimit: KNOWLEDGE_SEARCH_OPTION_LIMIT, signal: controller.signal}
    )));
    if (
      controller.signal.aborted
      || session !== knowledgeSession
      || sequence !== currentKnowledgeRequestSequence(payload.kind)
      || !isRequestContextCurrent(requestContext)
      || !knowledgeDialogVisible.value
    ) return;
    const items: DocumentKnowledgeItem[] = [];
    let failedCount = 0;
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        failedCount += 1;
        return;
      }
      const library = result.value.knowledgeBase || libraries[index];
      if (!library) return;
      const categorized = knowledgeImportItems(
        library,
        Array.isArray(result.value.nodes) ? result.value.nodes : []
      );
      items.push(...categorized[payload.kind]);
    });
    const availableItems = dedupeKnowledgeItems(items);
    setKnowledgeItems(payload.kind, availableItems);
    if (failedCount) {
      const message = availableItems.length
        ? `${failedCount} 个知识库检索失败，已显示其他可用内容。`
        : failedCount === results.length
          ? '知识库检索全部失败，请稍后重试。'
          : `${failedCount} 个知识库检索失败，其他知识库未找到匹配内容。`;
      setKnowledgeError(payload.kind, message);
    }
  } catch (error) {
    if (
      controller.signal.aborted
      || session !== knowledgeSession
      || sequence !== currentKnowledgeRequestSequence(payload.kind)
      || !isRequestContextCurrent(requestContext)
    ) return;
    setKnowledgeItems(payload.kind, []);
    setKnowledgeError(payload.kind, errorText(error, '知识库内容检索失败'));
  } finally {
    if (
      session === knowledgeSession
      && sequence === currentKnowledgeRequestSequence(payload.kind)
      && currentKnowledgeAbortController(payload.kind) === controller
    ) {
      setKnowledgeAbortController(payload.kind);
      setKnowledgeLoading(payload.kind, false);
    }
  }
}
function openKnowledgeImport(target: EditorInsertTarget = 'document') {
  closeContextMenu();
  const targetEditor = target === 'template' ? templateEditor.value : editor.value;
  if (!targetEditor) {
    ElMessage.warning('请先选择模板并打开文书编辑器。');
    return;
  }
  knowledgeInsertTarget.value = target;
  knowledgeSession += 1;
  cancelKnowledgeSearch('surgery', true);
  cancelKnowledgeSearch('disease', true);
  knowledgeLibrariesCache = undefined;
  knowledgeDialogVisible.value = true;
}
function insertHtmlFragments(contents: readonly string[], successMessage: string, kind: DocumentProtectedSourceKind, target: EditorInsertTarget) {
  const instance = target === 'template' ? templateEditor.value : editor.value;
  const fragments = contents.map(content => content.trim()).filter(Boolean);
  const html = (target === 'template'
    ? fragments
    : fragments.map((content, index) => createProtectedImportHtml(content, {
        id: `${kind}-${Date.now()}-${index + 1}`,
        kind,
        label: kind === 'knowledge' ? '知识库内容' : kind === 'score' ? '评分记录' : undefined
      }))).join('<p></p>');
  if (!instance || !html) return;
  if (!instance.chain().focus().insertContent(html).run()) {
    ElMessage.error('当前插入位置不可用，请将光标放在正文段落中。');
    return;
  }
  if (target === 'template') finishTemplateInsertion(successMessage);
  else finishEditorInsertion(`${successMessage}，导入主体只读，可在备注区补充说明`);
}
function insertKnowledgeContents(contents: string[]) {
  insertHtmlFragments(contents, `已插入 ${contents.length} 条知识库内容`, 'knowledge', knowledgeInsertTarget.value);
}
function hasAssessmentValue(value: AssessmentValue) {
  return Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && String(value).trim() !== '';
}
function assessmentOptionValues(field: AssessmentField, value: AssessmentValue) {
  const values = Array.isArray(value)
    ? value.map(String)
    : field.type === 'checkbox-group'
      ? String(value ?? '').split(',').map(item => item.trim()).filter(Boolean)
      : [String(value ?? '')];
  return values.map(item => field.options?.find(option => option.value === item)?.label || item).filter(Boolean);
}
function assessmentDisplayValue(field: AssessmentField, value: AssessmentValue) {
  if (!hasAssessmentValue(value)) return '';
  if (field.type === 'boolean') {
    const normalized = String(value).toLowerCase();
    return ['true', '1', 'yes', 'y'].includes(normalized) ? '是' : ['false', '0', 'no', 'n'].includes(normalized) ? '否' : String(value);
  }
  const formatted = assessmentOptionValues(field, value).join('、');
  return field.suffix && formatted ? `${formatted} ${field.suffix}` : formatted;
}
function gradeRecordDefinition(mode: GradeformsMode, fields: AssessmentValues) {
  if (mode === 'braden') return assessmentDefinitionMap.get('braden');
  if (mode === 'rating') return assessmentDefinitionMap.get('fall-bed-zcdd');
  const kind = String(fields.assessmentKind || '').trim() || 'daily-system-assessment';
  return assessmentDefinitionMap.get(kind) || assessmentDefinitionMap.get('daily-system-assessment');
}
function gradeRecordScore(definition: AssessmentDefinition, fields: AssessmentValues) {
  if (definition.kind === 'daily-system-assessment' && definition.calculateScore) {
    try {
      const summary = definition.calculateScore(fields);
      if (summary !== undefined && summary !== null && String(summary).trim()) return String(summary);
    } catch {
      // Fall back to persisted score fields when a legacy record cannot be summarized.
    }
  }
  const scoreKeys = [definition.scoreField, 'assessmentScore', 'bradenSco', 'zcddexpfSco', 'nrsSco', 'gcsSco'].filter((key): key is string => Boolean(key));
  for (const key of scoreKeys) {
    const value = fields[key];
    if (hasAssessmentValue(value)) return String(value);
  }
  if (definition.kind !== 'daily-system-assessment' && definition.calculateScore) {
    const calculated = definition.calculateScore(fields);
    if (calculated !== undefined && calculated !== null && String(calculated).trim()) return String(calculated);
  }
  return '已记录';
}
function gradeRecordRows(definition: AssessmentDefinition, fields: AssessmentValues) {
  const seen = new Set<string>();
  return allDefinitionFields(definition).flatMap(field => {
    if (seen.has(field.key)) return [];
    seen.add(field.key);
    const value = fields[field.key];
    const display = assessmentDisplayValue(field, value);
    return display ? [{label: field.label, value: display}] : [];
  });
}
function scoreRecordTable(rows: readonly {label: string; value: string}[]) {
  if (!rows.length) return '';
  return `<table class="document-score-table"><thead><tr><th>评估项目</th><th>记录结果</th></tr></thead><tbody>${rows.map(row => `<tr><td>${escapeHtml(row.label)}</td><td>${escapeHtml(row.value)}</td></tr>`).join('')}</tbody></table>`;
}
function gradeRecordImportItem(mode: GradeformsMode, record: GradeRecord, index: number): DocumentScoreImportRecord {
  const fields = recordFields(record);
  const definition = gradeRecordDefinition(mode, fields) || ({
    kind: mode,
    title: mode === 'braden' ? 'Braden 评分' : mode === 'rating' ? '跌倒 / 坠床风险评分' : '系统评估',
    shortTitle: '评分',
    category: '综合评估',
    legacyFormKey: '',
    timestampKey: 'crtDat',
    sections: []
  } satisfies AssessmentDefinition);
  const score = gradeRecordScore(definition, fields);
  const date = String(fields[definition.timestampKey] || fields.crtDat || fields.hlDate || record.createTime || '').trim();
  let risk = String(fields.assessmentRiskLevel || '').trim();
  if (!risk && definition.calculateRisk && /^-?\d+(?:\.\d+)?$/.test(score)) {
    try { risk = definition.calculateRisk(Number(score), fields)?.level || ''; } catch { risk = ''; }
  }
  const evaluator = String(fields.xtpgHs || fields.hsName || fields.cratName || fields.dzqmNur || '').trim();
  const summary = String(fields.xtpgJlhz || fields.assessmentTitle || '').trim();
  const detail = [risk, evaluator && `评估人：${evaluator}`, summary].filter(Boolean).join(' · ');
  const rows = gradeRecordRows(definition, fields);
  const recordId = record.recordId ?? record.id ?? record.xtpgSeq ?? record.pgId ?? `${index}`;
  const meta = [date && `<p><strong>评估时间：</strong>${escapeHtml(date)}</p>`, risk && `<p><strong>风险等级：</strong>${escapeHtml(risk)}</p>`].filter(Boolean).join('');
  return {
    id: `${mode}:${String(recordId)}`,
    title: definition.title,
    score,
    date,
    detail,
    contentHtml: `<section class="document-score-record" data-score-kind="${escapeHtml(definition.kind)}" data-score-record-id="${escapeHtml(String(recordId))}"><h3>${escapeHtml(definition.title)}</h3><p><strong>评分：</strong>${escapeHtml(score)}${/^-?\d+(?:\.\d+)?$/.test(score) ? ' 分' : ''}</p>${meta}${scoreRecordTable(rows)}</section>`
  };
}
const PRE_TRIAGE_SCORE_LABELS: Record<string, Record<string, string>> = {
  eyeRctCod: {'4': '自动睁眼', '3': '呼唤睁眼', '2': '疼痛刺激睁眼', '1': '无睁眼'},
  lanRctCod: {'5': '回答正确', '4': '回答错误', '3': '言语错乱', '2': '只能发声', '1': '无反应'},
  actRctCod: {'6': '按吩咐动作', '5': '定位疼痛', '4': '逃避疼痛', '3': '异常屈曲', '2': '异常伸展', '1': '无反应'},
  cirLvlCod: {'2': '毛细血管充盈正常', '1': '充盈延迟', '0': '无充盈'},
  breLvlCod: {'2': '正常', '1': '费力或浅慢', '0': '无自主呼吸'},
  bdyLvlCod: {'2': '无压痛', '1': '有压痛', '0': '连枷胸或板状腹'},
  sptLvlCod: {'2': '正常', '1': '只对疼痛反应', '0': '无反应'},
  lanLvlCod: {'2': '正常', '1': '错乱', '0': '无可理解语言'}
};
function preTriageScoreLabel(source: Record<string, unknown>, key: string) {
  const value = recordValue(source, key);
  return PRE_TRIAGE_SCORE_LABELS[key]?.[value] || value;
}
function preTriageDictionaryLabels(
  dictionaries: Record<string, PreTriageDictionaryOption[]>,
  typeCode: string,
  value: string
) {
  const labels = new Map((dictionaries[typeCode] || []).map(option => [
    preTriageOptionValue(option),
    preTriageOptionLabel(option)
  ]));
  return value.split(',').map(item => item.trim()).filter(Boolean).map(code => labels.get(code) || code).join('、');
}
function preTriageValueWithOther(value: string, other: string) {
  return [value, other ? `其他：${other}` : ''].filter(Boolean).join('、');
}
function preTriageScoreRecords(
  result: {registration?: Record<string, unknown>; fields?: Record<string, unknown>},
  dictionaries: Record<string, PreTriageDictionaryOption[]> = {}
) {
  const source: Record<string, unknown> = {...(result.registration || {}), ...(result.fields || {})};
  const date = recordValue(source, 'emgDat', 'registerDate', 'crtDat', 'createTime');
  const definitions: Array<{
    key: string;
    title: string;
    kind: string;
    detail: (score: number) => string;
    fields: Array<readonly [label: string, value: () => string]>;
  }> = [
    {
      key: 'nrsSco',
      title: 'NRS 疼痛评分（预检）',
      kind: 'pre-triage-nrs',
      detail: (score: number) => getNrsPainLevel(score).label,
      fields: [
        ['评分类型', () => NRS_TYPE_OPTIONS.find(option => option.value === recordValue(source, 'nrsType'))?.label || recordValue(source, 'nrsType')],
        ['评估分项', () => recordValue(source, 'nrsXmbg')],
        ['疼痛部位', () => preTriageValueWithOther(
          preTriageDictionaryLabels(dictionaries, 'nrs_ttbw', recordValue(source, 'nrsTtbw')),
          recordValue(source, 'nrsTtbwQt')
        )],
        ['疼痛性质', () => preTriageValueWithOther(
          preTriageDictionaryLabels(dictionaries, 'nrs_ttxz', recordValue(source, 'nrsTtxz')),
          recordValue(source, 'nrsTtxzQt')
        )],
        ['疼痛时间', () => preTriageDictionaryLabels(dictionaries, 'nrs_ttsj', recordValue(source, 'nrsTtsj'))],
        ['控制方式', () => preTriageDictionaryLabels(dictionaries, 'nrs_ttkz', recordValue(source, 'nrsTtkz'))],
        ['备注', () => recordValue(source, 'nrsMemo')]
      ]
    },
    {
      key: 'mewsSco', title: 'MEWS 早期预警评分（预检）', kind: 'pre-triage-mews',
      detail: (score: number) => score > 9 ? '死亡危险明显增加，需评估 ICU 治疗' : score >= 5 ? '病情变化危险增大' : '多数不需住院',
      fields: [
        ['体温', () => recordValue(source, 'tmpNbr')], ['心率', () => recordValue(source, 'hrtRte')],
        ['呼吸', () => recordValue(source, 'breNbr')], ['收缩压', () => recordValue(source, 'sbpupNbr')],
        ['血氧', () => recordValue(source, 'oxyNbr')]
      ]
    },
    {
      key: 'gcsSco', title: 'GCS 昏迷评分（预检）', kind: 'pre-triage-gcs',
      detail: (score: number) => score <= 8 ? '重度意识障碍' : score <= 12 ? '中度意识障碍' : '轻度或意识清醒',
      fields: [
        ['睁眼反应', () => preTriageScoreLabel(source, 'eyeRctCod')],
        ['语言反应', () => preTriageScoreLabel(source, 'lanRctCod')],
        ['运动反应', () => preTriageScoreLabel(source, 'actRctCod')]
      ]
    },
    {
      key: 'cramsSco', title: 'CRAMS 创伤评分（预检）', kind: 'pre-triage-crams',
      detail: (score: number) => score <= 6 ? '重伤风险' : '持续观察',
      fields: [
        ['循环', () => preTriageScoreLabel(source, 'cirLvlCod')],
        ['呼吸', () => preTriageScoreLabel(source, 'breLvlCod')],
        ['胸腹', () => preTriageScoreLabel(source, 'bdyLvlCod')],
        ['运动', () => preTriageScoreLabel(source, 'sptLvlCod')],
        ['语言', () => preTriageScoreLabel(source, 'lanLvlCod')]
      ]
    },
    {
      key: 'zcddexpfSco', title: '跌倒 / 坠床风险评分（预检）', kind: 'pre-triage-fall',
      detail: (score: number) => score >= 14 ? '高危' : score >= 6 ? '中危' : '低危',
      fields: [['备注', () => recordValue(source, 'zcddexpfMemo')]]
    }
  ];
  return definitions.flatMap(definition => {
    const scoreText = recordValue(source, definition.key);
    if (!scoreText) return [];
    const numericScore = Number(scoreText);
    const detail = Number.isFinite(numericScore) ? definition.detail(numericScore) : '';
    const rows = definition.fields.map(([label, value]) => ({label, value: value()})).filter(row => row.value);
    return [{
      id: `pre-triage:${definition.key}`,
      title: definition.title,
      score: scoreText,
      date,
      detail,
      contentHtml: `<section class="document-score-record" data-score-kind="${definition.kind}"><h3>${definition.title}</h3><p><strong>评分：</strong>${escapeHtml(scoreText)} 分</p>${date ? `<p><strong>评估时间：</strong>${escapeHtml(date)}</p>` : ''}${detail ? `<p><strong>评估提示：</strong>${escapeHtml(detail)}</p>` : ''}${scoreRecordTable(rows)}</section>`
    } satisfies DocumentScoreImportRecord];
  });
}
function isScoreImportCurrent(sequence: number, requestContext: DocumentCenterContext) {
  return sequence === scoreRequestSequence
    && isRequestContextCurrent(requestContext)
    && scoreDialogVisible.value;
}
async function listAllGradeRecords(
  requestContext: DocumentCenterContext,
  mode: GradeformsMode,
  emgSeq: string,
  isCurrent: () => boolean
) {
  if (!isCurrent()) return {rows: [] as GradeRecord[], incomplete: false};
  const firstPage = await listGradeRecords(requestContext, mode, emgSeq, {pageNum: 1, pageSize: 100});
  const rows = [...firstPage.rows];
  const pageSize = Math.max(1, firstPage.pageSize || 100);
  const totalPages = Math.max(1, Math.ceil(Math.max(firstPage.total, rows.length) / pageSize));
  let incomplete = false;
  for (let pageNum = 2; pageNum <= totalPages; pageNum += 1) {
    if (!isCurrent()) break;
    try {
      const page = await listGradeRecords(requestContext, mode, emgSeq, {pageNum, pageSize});
      rows.push(...page.rows);
    } catch {
      if (!isCurrent()) break;
      incomplete = true;
      break;
    }
  }
  if (isCurrent() && rows.length < Math.max(0, firstPage.total)) incomplete = true;
  return {rows, incomplete};
}
function invalidateScoreImport() {
  scoreRequestSequence += 1;
  scoreDialogVisible.value = false;
  scoreLoading.value = false;
  scoreError.value = '';
  scoreImportRecords.value = [];
}
async function openScoreImport(target: EditorInsertTarget = 'document') {
  closeContextMenu();
  const targetEditor = target === 'template' ? templateEditor.value : editor.value;
  if (!targetEditor) {
    ElMessage.warning('请先选择模板并打开文书编辑器。');
    return;
  }
  scoreInsertTarget.value = target;
  const sequence = ++scoreRequestSequence;
  const requestContext = context.value;
  const routeEmgSeq = patientContext.value.emgSeq;
  const visitNo = String(documentDraft.visitNo || patientContext.value.visitNo || '').trim();
  scoreDialogVisible.value = true;
  scoreLoading.value = Boolean(routeEmgSeq || visitNo);
  scoreError.value = '';
  scoreImportRecords.value = [];
  if (!routeEmgSeq && !visitNo) {
    scoreError.value = '当前文书缺少患者 emgSeq 和就诊号，无法读取评分记录；NRS 脸谱仍可直接插入。';
    return;
  }
  try {
    let preTriageResult: Awaited<ReturnType<typeof lookupPreTriagePatient>> | undefined;
    let preTriageError: unknown;
    if (routeEmgSeq) {
      try {
        preTriageResult = await getPreTriagePatientByEmgSeq(requestContext, routeEmgSeq);
      } catch (error) {
        preTriageError = error;
      }
    } else if (visitNo) {
      try {
        preTriageResult = await lookupPreTriagePatient(requestContext, visitNo);
      } catch (error) {
        preTriageError = error;
      }
    }
    const lookupEmgSeq = Number(preTriageResult?.emgSeq || 0);
    const emgSeq = routeEmgSeq || (Number.isInteger(lookupEmgSeq) && lookupEmgSeq > 0 ? String(lookupEmgSeq) : '');
    if (!isScoreImportCurrent(sequence, requestContext)) return;
    let dictionaryError: unknown;
    const dictionaryPromise: Promise<Record<string, PreTriageDictionaryOption[]>> = preTriageResult
      ? getPreTriageDictionaries(requestContext).catch(error => {
          dictionaryError = error;
          return {};
        })
      : Promise.resolve({});
    const [gradeResults, dictionaries] = await Promise.all([
      emgSeq
        ? Promise.allSettled(GRADEFORM_MODES.map(mode => listAllGradeRecords(
            requestContext,
            mode,
            emgSeq,
            () => isScoreImportCurrent(sequence, requestContext)
          )))
        : Promise.resolve([]),
      dictionaryPromise
    ]);
    if (!isScoreImportCurrent(sequence, requestContext)) return;
    const records: DocumentScoreImportRecord[] = [];
    const failures: string[] = [];
    gradeResults.forEach((result, index) => {
      const mode = GRADEFORM_MODES[index];
      if (!mode) return;
      if (result.status === 'rejected') {
        failures.push({braden: 'Braden', rating: '跌倒坠床', 'sys-assess': '系统评估'}[mode]);
        return;
      }
      records.push(...result.value.rows.map((record, recordIndex) => gradeRecordImportItem(mode, record, recordIndex)));
      if (result.value.incomplete) failures.push(`${{braden: 'Braden', rating: '跌倒坠床', 'sys-assess': '系统评估'}[mode]}部分历史`);
    });
    if (preTriageResult) records.unshift(...preTriageScoreRecords(preTriageResult, dictionaries));
    else if (preTriageError) failures.push('预检评分');
    if (preTriageResult && dictionaryError) failures.push('预检评分字典（已保留原编码）');
    if (!emgSeq) failures.push('患者评分（未找到 emgSeq）');
    scoreImportRecords.value = records.sort((left, right) => right.date.localeCompare(left.date));
    if (failures.length) scoreError.value = `${failures.join('、')} 加载失败，已显示其他可用记录。`;
  } catch (error) {
    if (!isScoreImportCurrent(sequence, requestContext)) return;
    scoreError.value = errorText(error, '评分记录加载失败');
  } finally {
    if (sequence === scoreRequestSequence) scoreLoading.value = false;
  }
}
function insertScoreRecords(contents: string[]) {
  insertHtmlFragments(contents, `已插入 ${contents.length} 条评分记录`, 'score', scoreInsertTarget.value);
}
function insertDocumentNrsFace(payload: DocumentNrsFaceInsertPayload) {
  const target = scoreInsertTarget.value;
  const instance = target === 'template' ? templateEditor.value : editor.value;
  if (!instance) return;
  const imageHtml = `<p><img src="${escapeHtml(payload.src)}" alt="${escapeHtml(payload.alt || `NRS ${payload.score} 分`)}" width="${Math.round(payload.width)}" height="${Math.round(payload.height)}" data-document-image="true" data-image-kind="nrs-face" data-image-content="${payload.score}"> ${payload.score}分（${escapeHtml(payload.label)}）</p>`;
  const content = target === 'template'
    ? imageHtml
    : createProtectedImportHtml(imageHtml, {kind: 'nrs-face', label: 'NRS 疼痛脸谱', sourceId: payload.score});
  const inserted = instance.chain().focus().insertContent(content).run();
  if (!inserted) {
    ElMessage.error('当前插入位置不可用，请将光标放在正文段落中。');
    return;
  }
  if (target === 'template') finishTemplateInsertion(`NRS ${payload.score} 分脸谱已插入模板`);
  else finishEditorInsertion(`NRS ${payload.score} 分脸谱已作为只读内容插入，可填写备注`);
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
  if (!documentPositionIsEditable(instance, position)) {
    invalidatePatientImport();
    ElMessage.error('当前插入位置已不在可填写正文中，请重新右键选择。');
    return;
  }
  const protectedHtml = items.map(item => createProtectedImportHtml(item.html, {
    id: nextProtectedImportInstanceId(importKind.value),
    kind: importKind.value,
    label: item.title,
    sourceId: item.id
  })).join('');
  const inserted = instance.chain().focus().setTextSelection(position).insertContent(protectedHtml).run();
  if (!inserted) {
    ElMessage.error('当前插入位置不可用，请在正文中重新右键选择。');
    return;
  }
  documentDraft.contentHtml = instance.getHTML();
  isDirty.value = true;
  importDrawerVisible.value = false;
  ElMessage.success(`已插入 ${items.length} 条只读患者记录，可在每条记录下方填写备注`);
}
function syncTemplateVisualHtml() {
  const instance = templateEditor.value;
  if (!instance) return;
  setTemplateRegionHtml(templateDesignerRegion.value, instance.getHTML());
  if (templateDesignerActive.value) templateDirty.value = true;
  synchronizeTemplatePrintCss();
  scheduleTemplatePagination();
}
function setTemplateDesignerRegion(region: TemplateDesignerRegion) {
  if (region === templateDesignerRegion.value) return;
  syncTemplateVisualHtml();
  if (region === 'header' && !templateDraft.headerHtml.trim()) {
    templateDraft.headerHtml = '<div data-document-header-content style="height:100%;border-bottom:1px solid #8b98a1"><p style="display:flex;align-items:center;gap:10mm;height:100%;margin:0"><strong>{{hospital.name}}</strong></p></div>';
  }
  if (region === 'footer' && !templateDraft.footerHtml.trim()) {
    templateDraft.footerHtml = '<div data-document-footer-content style="height:100%;padding-top:2mm;border-top:1px solid #b5bec4;text-align:center;color:#5f6f79;font-size:10px"><p style="margin:0">{{hospital.name}}</p></div>';
  }
  templateDesignerRegion.value = region;
  synchronizeTemplatePrintCss();
  refreshTemplateDesigner(templateRegionHtml(region));
  void nextTick(() => {
    scheduleTemplatePagination();
    templateEditor.value?.commands.focus('end');
  });
}
function removeTemplateRegion(region: TemplateDesignerRegion) {
  if (region === 'body') return;
  if (region === 'header') templateDraft.headerHtml = '';
  else templateDraft.footerHtml = '';
  templateDesignerRegion.value = 'body';
  synchronizeTemplatePrintCss();
  refreshTemplateDesigner(templateDraft.bodyHtml);
  void nextTick(scheduleTemplatePagination);
}
function insertTemplateToken(token: string) {
  if (templateEditor.value?.chain().focus().insertContent(`{{${token}}}`).run()) {
    finishTemplateInsertion(`变量 {{${token}}} 已插入`);
  }
}
function chooseTemplateLogo() {
  templateLogoInput.value?.click();
}
function insertTemplateLogo(event: Event) {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (!file.type.startsWith('image/')) { ElMessage.warning('请选择图片格式的院区 Logo。'); return; }
  if (file.size > 2 * 1024 * 1024) { ElMessage.warning('院区 Logo 不能超过 2MB。'); return; }
  const reader = new FileReader();
  reader.addEventListener('load', () => {
    const dataUrl = typeof reader.result === 'string' ? reader.result : '';
    if (!dataUrl.startsWith('data:image/')) return;
    if (templateDesignerRegion.value !== 'header') setTemplateDesignerRegion('header');
    void nextTick(() => {
      insertTemplateImage({src: dataUrl, alt: '院区 Logo', kind: 'logo'}, '院区 Logo 已插入模板');
    });
  }, {once: true});
  reader.readAsDataURL(file);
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
function appendPrintLoading(popup: Window, message = '正在生成 PDF，请稍候...') {
  const loading = popup.document.createElement('p');
  loading.style.cssText = 'padding:24px;font:14px sans-serif;color:#526572';
  loading.textContent = message;
  popup.document.body.replaceChildren(loading);
}
async function saveCurrentDocument() {
  const result = await persistCurrentDocument();
  if (!result) return;
  ElMessage.success('文书草稿已保存');
  if (!isPatientDocument()) return;
  try {
    await ElMessageBox.confirm('文书已保存，是否立即生成并打印？', '打印文书', {
      type: 'info',
      confirmButtonText: '生成并打印',
      cancelButtonText: '暂不打印'
    });
  } catch {
    return;
  }
  const popup = openPrintWindow(`${result.title || '患者文书'} - 打印`);
  if (!popup) return;
  appendPrintLoading(popup);
  const job = await performCurrentDocumentRender();
  if (!job) { popup.close(); return; }
  try {
    const blob = await loadPdfPreview(job);
    if (popup.closed) return;
    popup.document.body.replaceChildren();
    mountPdfPrintHost(popup, blob, job);
  } catch (error) {
    popup.close();
    serviceError.value = errorText(error, 'PDF 文件读取失败');
  }
}
async function performCurrentDocumentRender() {
  if (isRendering.value) return undefined;
  if (isDirty.value || !documentDraft.id) {
    const saved = await persistCurrentDocument();
    if (!saved) return undefined;
  }
  if (!documentDraft.id) return undefined;
  isRendering.value = true;
  serviceError.value = '';
  try {
    const job = await renderDocument(context.value, documentDraft.id);
    renderJobs.value = [job, ...renderJobs.value.filter(item => item.id !== job.id)];
    return await pollRenderJob(String(job.id));
  } catch (error) {
    serviceError.value = errorText(error, 'PDF 渲染任务提交失败');
    await loadRenderJobs();
    return undefined;
  } finally {
    isRendering.value = false;
  }
}
async function renderCurrentDocument() {
  const job = await performCurrentDocumentRender();
  if (!job) return;
  setView('rendering');
  if (job.hasOutput) await loadPdfPreview(job);
  ElMessage.success('PDF 已生成');
}
async function pollRenderJob(jobId: string): Promise<RenderJob> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const job = await getRenderJob(context.value, jobId); renderJobs.value = [job, ...renderJobs.value.filter(item => item.id !== job.id)];
    if (job.status === 'SUCCEEDED') return job;
    if (job.status === 'FAILED') throw new Error(job.errorMessage || 'PDF 渲染失败');
    await new Promise(resolve => window.setTimeout(resolve, 1000));
  }
  throw new Error('PDF 渲染超时，请在渲染归档中查看任务状态。');
}
async function saveCurrentTemplate(options: TemplateSaveOptions = {}): Promise<DocumentTemplate | undefined> {
  if (isSaving.value || templatePublishing.value) return undefined;
  const routeSnapshot = captureTemplateDesignerRouteSnapshot();
  const requestContext = templateDesignerRequestContext(routeSnapshot);
  if (!templateDraft.id || !templateDraft.version) {
    ElMessage.warning('模板基础信息尚未创建，请从模板中心重新进入。');
    return undefined;
  }
  syncTemplateVisualHtml();
  synchronizeTemplatePrintCss();
  if (!templatePaperLayout.value.isContentAreaValid || templatePaperLayout.value.contentHeightMm <= templateHeaderHeightMm.value + templateFooterHeightMm.value) { ElMessage.warning('页边距和页眉页脚已占满纸张，请调整后再保存。'); return undefined; }
  updateTemplatePagination();
  if (templatePaginationIssue.value) { ElMessage.warning(templatePaginationIssue.value); return undefined; }
  if (!templateDraft.code?.trim() || !templateDraft.name?.trim()) { ElMessage.warning('请填写模板编码和模板名称。'); return undefined; }
  if (!templateDraft.templateType?.trim()) { ElMessage.warning('请选择文书类型。'); return undefined; }
  if (!/\{\{\s*document\.content\s*\}\}/i.test(templateDraft.bodyHtml) && !/data-document-editable=["']true["']/i.test(templateDraft.bodyHtml)) {
    ElMessage.warning('模板正文必须保留 {{document.content}}，临床文书才有可填写区域。');
    return undefined;
  }
  updateTemplateDepartment(Number(templateDraft.departmentId || 0));
  if (!templateDraft.protectedFields?.length) {
    templateDraft.protectedFields = [{
      id: 'template-shell',
      label: '模板固定内容',
      kind: 'template',
      source: 'bodyHtml',
      locked: true,
      allowRemarks: false
    }];
  }
  isSaving.value = true; serviceError.value = '';
  try {
    const result = await saveTemplate(requestContext, templateDraft);
    if (templateDesignerRouteMatches(routeSnapshot)) {
      setTemplateDraft(result);
      templateDirty.value = false;
      if (options.updateRoute !== false) await replaceTemplateDesignerRoute(result, routeSnapshot);
      if (options.showSuccess !== false && componentMounted) ElMessage.success('模板内容已保存为新版本草稿');
    }
    return result;
  }
  catch (error) {
    if (templateDesignerRouteMatches(routeSnapshot)) serviceError.value = errorText(error, '模板保存失败');
    return undefined;
  } finally {
    isSaving.value = false;
  }
}
async function publishCurrentTemplate() {
  if (!selectedTemplateId.value) { ElMessage.warning('请先选择已保存的模板。'); return; }
  if (isSaving.value || templatePublishing.value) return;
  const routeSnapshot = captureTemplateDesignerRouteSnapshot();
  const requestContext = templateDesignerRequestContext(routeSnapshot);
  let lastSuccessfulTemplate: DocumentTemplate | undefined;
  if (templateDirty.value) {
    lastSuccessfulTemplate = await saveCurrentTemplate({updateRoute: false, showSuccess: false});
    if (!lastSuccessfulTemplate) return;
  }
  if (!templateDesignerRouteMatches(routeSnapshot)) return;
  templatePublishing.value = true;
  try {
    const result = await publishTemplate(requestContext, selectedTemplateId.value, Number(templateDraft.version || 1));
    lastSuccessfulTemplate = result;
    if (templateDesignerRouteMatches(routeSnapshot)) {
      setTemplateDraft(result);
      ElMessage.success('模板版本已发布');
    }
  }
  catch (error) {
    if (templateDesignerRouteMatches(routeSnapshot)) {
      serviceError.value = errorText(error, '模板发布失败');
      ElMessage.error(serviceError.value);
    }
  }
  finally {
    templatePublishing.value = false;
    if (lastSuccessfulTemplate) await replaceTemplateDesignerRoute(lastSuccessfulTemplate, routeSnapshot);
  }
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
  return resolveTemplateFragment(templateDraft.bodyHtml, templateSampleValues.value);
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
  if (!templatePaperLayout.value.isContentAreaValid || templatePaperLayout.value.contentHeightMm <= templateHeaderHeightMm.value + templateFooterHeightMm.value) {
    ElMessage.warning('页边距和页眉页脚已占满纸张，请先调整页面设置。');
    return;
  }
  if (!templateDraft.bodyHtml.trim()) {
    ElMessage.warning('请先填写打印 HTML 模板');
    return;
  }
  const popup = openPrintWindow(`${templateDraft.name.trim() || '未命名模板'} - 模板试打`);
  if (!popup) return;
  const style = popup.document.createElement('style');
  const headerRule = templateDraft.headerHtml.trim()
    ? `.document-print-header{position:fixed;top:-${DOCUMENT_HEADER_HEIGHT_MM}mm;left:0;right:0;height:${DOCUMENT_HEADER_HEIGHT_MM}mm;overflow:hidden}`
    : '';
  const footerRule = templateDraft.footerHtml.trim()
    ? `.document-print-footer{position:fixed;bottom:-${DOCUMENT_FOOTER_HEIGHT_MM}mm;left:0;right:0;height:${DOCUMENT_FOOTER_HEIGHT_MM}mm;overflow:hidden}`
    : '';
  style.textContent = `html, body { margin: 0; background: #fff; color: #000; } ${headerRule}${footerRule}${templateDraft.printCss || ''}`;
  popup.document.head.append(style);
  const surface = popup.document.createElement('div');
  surface.innerHTML = `${templateDraft.headerHtml.trim() ? `<header class="document-print-header">${renderPageTokens(templateHeaderPreviewHtml.value, 1, 1)}</header>` : ''}<main class="document-print-body">${templatePreviewHtml()}</main>${templateDraft.footerHtml.trim() ? `<footer class="document-print-footer">${renderPageTokens(templateFooterPreviewHtml.value, 1, 1)}</footer>` : ''}`;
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
watch(editorShellHost, () => {
  void nextTick(() => {
    reconnectDocumentPaginationObserver();
    scheduleDocumentPagination();
  });
});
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
watch(templateDraft, () => {
  if (templateDesignerActive.value) templateDirty.value = true;
}, {deep: true});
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
watch(() => [templateDraft.headerHtml, templateDraft.footerHtml], () => {
  synchronizeTemplatePrintCss();
  refreshTemplateDesignerPrintStyles();
  void nextTick(scheduleTemplatePagination);
});
watch(() => [
  selectedDocumentTemplate.value?.id,
  selectedDocumentTemplate.value?.version,
  selectedDocumentTemplate.value?.paperSize,
  selectedDocumentTemplate.value?.orientation,
  selectedDocumentTemplate.value?.printCss,
  selectedDocumentTemplate.value?.headerHtml,
  selectedDocumentTemplate.value?.footerHtml
], () => {
  documentPageCount.value = 1;
  refreshDocumentEditorPrintStyles();
  void nextTick(scheduleDocumentPagination);
});
watch(() => [props.projectId, props.apiBaseUrl, props.accessToken], () => {
  roleRequestSequence += 1;
  templateInfoLoadSequence += 1;
  templateInfoRequestSequence += 1;
  roles.value = [];
  roleLoading.value = false;
  roleError.value = '';
  permissionError.value = '';
  permissionDrawerVisible.value = false;
  templateInfoLoadingId.value = undefined;
  templateInfoTarget.value = undefined;
  templateCreateDialogVisible.value = false;
  templateCreating.value = false;
  templateCreateError.value = '';
  invalidatePatientImport();
  invalidateKnowledgeImport();
  invalidateScoreImport();
  void loadAll();
});
watch(() => [route.query.patientId, route.query.emgSeq, route.query.patientName, route.query.vstCad, route.query.mode], () => {
  invalidatePatientImport();
  invalidateKnowledgeImport();
  invalidateScoreImport();
  closeContextMenu();
  void loadAll();
});
watch(() => [route.query.templateId, route.query.templateCode], () => {
  if (templateDesignerActive.value) void loadAll();
});
watch(importDrawerVisible, value => {
  if (!value && importSourceKey.value) {
    importRequestSequence += 1;
    importSourceKey.value = '';
  }
});
watch(knowledgeDialogVisible, value => {
  if (value) return;
  knowledgeSession += 1;
  cancelKnowledgeSearch('surgery', true);
  cancelKnowledgeSearch('disease', true);
  knowledgeLibrariesCache = undefined;
});
watch(scoreDialogVisible, value => {
  if (!value && scoreLoading.value) {
    scoreRequestSequence += 1;
    scoreLoading.value = false;
  }
});
watch(periodontalDrawerVisible, (value, previous) => {
  if (!value && previous) void nextTick(() => {
    if (periodontalInsertTarget.value === 'template') templateEditor.value?.commands.focus();
    else editor.value?.commands.focus();
  });
});
watch(() => route.path, path => { activeView.value = viewForPath(path); });
onBeforeRouteLeave(() => confirmDiscardUnsavedTemplate());
onBeforeRouteUpdate(() => confirmDiscardUnsavedTemplate());
watch(() => [documentDraft.title, documentDraft.patientName, documentDraft.visitNo], () => {
  if (activeView.value === 'editor' && documentDraft.templateId) refreshDocumentEditorShell();
});
watch(() => activeView.value, value => {
  closeContextMenu();
  if (value !== 'editor') {
    invalidatePatientImport();
    invalidateKnowledgeImport();
    invalidateScoreImport();
  }
  if (value === 'editor') void ensureEditorReady();
  if (value === 'rendering') void loadRenderJobs();
});
onMounted(() => {
  componentMounted = true;
  documentEditorStyleElement = document.createElement('style');
  documentEditorStyleElement.dataset.documentEditorStyle = documentEditorScopeId;
  document.head.append(documentEditorStyleElement);
  templateDesignerStyleElement = document.createElement('style');
  templateDesignerStyleElement.dataset.templateDesignerStyle = templateDesignerScopeId;
  document.head.append(templateDesignerStyleElement);
  refreshTemplateDesignerPrintStyles();
  refreshDocumentEditorPrintStyles();
  void loadAll();
  void document.fonts.ready.then(() => {
    scheduleTemplatePagination();
    scheduleDocumentPagination();
  });
  document.addEventListener('pointerdown', handleContextMenuPointerDown);
  document.addEventListener('keydown', handleContextMenuKeydown);
  window.addEventListener('beforeunload', handleBeforeUnload);
  window.addEventListener('scroll', closeContextMenu, true);
  window.addEventListener('resize', closeContextMenu);
  window.addEventListener('resize', scheduleTemplatePagination);
  window.addEventListener('resize', scheduleDocumentPagination);
});
onBeforeUnmount(() => {
  scoreRequestSequence += 1;
  templateDesignerLoadSequence += 1;
  templateInfoLoadSequence += 1;
  templateInfoRequestSequence += 1;
  componentMounted = false;
  templateCatalogRequestSequence += 1;
  templatePageRequestSequence += 1;
  scoreDialogVisible.value = false;
  surgeryKnowledgeAbortController?.abort();
  diseaseKnowledgeAbortController?.abort();
  editor.value?.destroy();
  templateEditor.value?.destroy();
  documentResizeObserver?.disconnect();
  documentEditorStyleElement?.remove();
  documentEditorStyleElement = undefined;
  templateResizeObserver?.disconnect();
  templateDesignerStyleElement?.remove();
  templateDesignerStyleElement = undefined;
  if (documentPaginationFrame) window.cancelAnimationFrame(documentPaginationFrame);
  if (templatePaginationFrame) window.cancelAnimationFrame(templatePaginationFrame);
  if (pdfObjectUrl.value) URL.revokeObjectURL(pdfObjectUrl.value);
  document.removeEventListener('pointerdown', handleContextMenuPointerDown);
  document.removeEventListener('keydown', handleContextMenuKeydown);
  window.removeEventListener('beforeunload', handleBeforeUnload);
  window.removeEventListener('scroll', closeContextMenu, true);
  window.removeEventListener('resize', closeContextMenu);
  window.removeEventListener('resize', scheduleTemplatePagination);
  window.removeEventListener('resize', scheduleDocumentPagination);
});
</script>

<template>
  <section class="document-platform-page" :class="{embedded: props.embedded, 'template-designer-only': templateDesignerActive}">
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
        <div class="toolbar-context">
          <span class="toolbar-kicker">DOCUMENT CENTER</span>
          <strong>{{ activeView === 'template-designer' ? '模板设计器' : activeView === 'templates' ? '模板中心' : activeView === 'rendering' ? '渲染与归档' : activeView === 'editor' ? '文书编辑' : '文书工作台' }}</strong>
          <small v-if="activeView === 'template-designer' && selectedTemplateId">{{ templateDraft.name }} | {{ templateDraft.code }} | v{{ templateDraft.version || 1 }}</small>
        </div>
        <div class="toolbar-actions">
          <template v-if="activeView === 'template-designer'">
            <ElButton :icon="Back" :disabled="isSaving || templatePublishing" @click="returnToTemplateCenter">返回模板中心</ElButton>
            <ElButton :icon="Printer" :disabled="!templateDraft.bodyHtml.trim() || isLoading || isSaving || templatePublishing" @click="printCurrentTemplate">试打模板</ElButton>
            <ElButton :loading="templatePublishing" :disabled="!selectedTemplateId || isLoading || isSaving || templatePublishing" @click="publishCurrentTemplate">发布版本</ElButton>
            <ElButton type="primary" :loading="isSaving" :disabled="!selectedTemplateId || isLoading || templatePublishing" @click="saveCurrentTemplate()">保存模板</ElButton>
          </template>
          <template v-else>
            <ElButton v-if="activeView !== 'templates'" text :icon="Refresh" :loading="isLoading" @click="refreshAllWithConfirmation">刷新</ElButton>
            <ElButton v-if="activeView !== 'templates'" type="primary" :icon="Plus" @click="startNewDocument">新建文书</ElButton>
          </template>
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
            <div v-for="row in documents" :key="row.id" class="editor-document-row" :class="{active: selectedDocumentId === row.id}">
              <button type="button" class="editor-document-select" @click="selectDocument(row)"><strong>{{ row.title || '未命名文书' }}</strong><span>{{ row.patientName || '未关联患者' }}</span><small>{{ formatDate(row.updatedAt) }}</small></button>
              <ElButton text class="editor-readonly-button" :icon="View" title="只读查看" aria-label="只读查看" @click="openReadonlyDocument(row)" />
            </div>
          </div>
        </aside>
        <section class="editor-canvas-panel">
          <DocumentEditorToolbar
            :editor="editor"
            :revision="editorToolbarRevision"
            :can-mutate="editorCanMutate"
            :is-dirty="isDirty"
            :is-saving="isSaving"
            :is-rendering="isRendering"
            :can-save="Boolean(documentDraft.templateId)"
            :can-render="Boolean(documentDraft.templateId)"
            @save="saveCurrentDocument"
            @render="renderCurrentDocument"
            @insert-table="insertDocumentTable"
            @insert-periodontal="openPeriodontalChartAtSelection"
            @insert-permanent-dentition="openPermanentDentitionChartAtSelection"
            @open-menstrual-history="openMenstrualHistoryAtSelection"
            @insert-date="insertDocumentDate"
            @insert-qrcode="insertDocumentQrCode"
            @insert-barcode="insertDocumentBarcode"
            @insert-signature="insertDocumentSignature"
            @insert-textbox="insertDocumentTextBox"
            @insert-checkbox="insertDocumentCheckbox"
            @insert-radio="insertDocumentRadio"
            @open-knowledge="openKnowledgeImport"
            @open-score="openScoreImport"
          />
          <div class="editor-host" @contextmenu="openDocumentContextMenu" @keydown="openDocumentKeyboardContextMenu">
            <div class="document-editor-stage">
              <div
                class="document-page-deck"
                :class="`is-${(selectedDocumentTemplate?.paperSize || 'A4').toLowerCase()}`"
                :data-document-editor-scope="documentEditorScopeId"
                :style="documentPaperStyle"
                @mousedown="focusDocumentEditorSurface"
              >
                <div class="document-paper-sheets" aria-hidden="true">
                  <section v-for="pageNumber in documentPageNumbers" :key="pageNumber" class="document-paper">
                    <header class="document-paper-header" v-html="renderPageTokens(documentHeaderPreviewHtml, pageNumber, documentPageCount)"></header>
                    <footer class="document-paper-footer" v-html="renderPageTokens(documentFooterPreviewHtml, pageNumber, documentPageCount)"></footer>
                    <span class="document-paper-label">{{ paperLabel(selectedDocumentTemplate?.paperSize || 'A4') }} · {{ pageNumber }}/{{ documentPageCount }}</span>
                  </section>
                </div>
                <div :key="editorShellRevision" ref="editorShellHost" class="editor-template-shell" @load.capture="scheduleDocumentPagination" @error.capture="scheduleDocumentPagination" v-html="editorShellHtml"></div>
                <Teleport v-if="editor && editorContentTarget" :to="editorContentTarget"><EditorContent :editor="editor" /></Teleport>
              </div>
            </div>
          </div>
        </section>
        <aside class="editor-inspector">
          <div class="inspector-section">
            <div class="inspector-heading"><strong>文书属性</strong><span>保存到项目文书库</span></div>
            <label>文书标题<ElInput v-model="documentDraft.title" placeholder="例如：入院护理评估单" @update:model-value="markDocumentDirty" /></label>
            <label>患者姓名<ElInput v-model="documentDraft.patientName" placeholder="可选" @update:model-value="markDocumentDirty" /></label>
            <label>就诊号<ElInput v-model="documentDraft.visitNo" placeholder="可选" @update:model-value="markDocumentDirty" /></label>
            <label>使用模板<ElSelect :model-value="documentDraft.templateId" :loading="templateSwitching" :disabled="templateSwitching || isSaving || isRendering" placeholder="选择模板" @change="applyTemplateSelection"><ElOption v-for="template in documentTemplateOptions" :key="template.id" :label="template.name + ' v' + template.version" :value="template.id" /></ElSelect></label>
          </div>
          <div class="inspector-section inspector-note"><Lock /><span>模板变量由模板中心统一维护；临床端仅填写开放字段和新增正文。</span></div>
        </aside>
      </section>
      <section v-else-if="activeView === 'templates'" class="platform-view template-view">
        <DocumentTemplateMaintenanceLayout
          v-model:filter-mode="templateFilterMode"
          v-model:active-filter-key="templateFilterKey"
          v-model:keyword="templateKeyword"
          v-model:selected-ids="selectedTemplateIds"
          v-model:page-num="templatePageNum"
          v-model:page-size="templatePageSize"
          :rows="templateMaintenanceRows"
          :categories="templateCategoryFilters"
          :departments="templateDepartmentFilters"
          :loading="isLoading"
          :total="templateTotal"
          :active-template-id="selectedTemplateId"
          :edit-loading-id="templateInfoLoadingId"
          :status-changing-ids="statusChangingTemplateIds"
          height="calc(100vh - 118px)"
          @filter-change="handleTemplateMaintenanceQuery"
          @search="handleTemplateMaintenanceQuery"
          @refresh="handleTemplateMaintenanceQuery"
          @page-change="handleTemplateMaintenanceQuery"
          @create="startNewTemplate"
          @select="selectTemplateMaintenanceRow"
          @edit="openTemplateInfoEditor"
          @design="openTemplateDesigner"
          @status-change="handleTemplateStatusChange"
        >
          <template #actions>
            <ElButton :icon="Lock" :disabled="!selectedTemplateId" @click="openPermissionDrawer">权限设置</ElButton>
          </template>
        </DocumentTemplateMaintenanceLayout>
      </section>
      <section v-else-if="activeView === 'rendering'" class="platform-view rendering-view"><div class="rendering-toolbar"><div><strong>渲染与归档</strong><span>Go 渲染服务负责生成 PDF；浏览器加载真实 PDF 后打开打印对话框。</span></div><ElButton :icon="Refresh" @click="loadRenderJobs">刷新任务</ElButton></div><div class="rendering-grid"><section class="rendering-jobs"><ElEmpty v-if="!renderJobs.length" description="暂无渲染任务" /><div v-for="job in renderJobs" :key="job.id" class="render-job-row" :class="{active: previewJobId === String(job.id)}" @click="void previewPdf(job)"><span class="job-icon"><Check v-if="job.status === 'SUCCEEDED'" /><Clock v-else /></span><span><strong>文书 #{{ job.documentId }}</strong><small>{{ formatDate(job.createdAt) }} · {{ job.status === 'SUCCEEDED' ? 'PDF 已生成' : job.status === 'FAILED' ? job.errorMessage : '等待渲染服务处理' }}</small></span><ElButton v-if="job.hasOutput" text :icon="Printer" @click.stop="printPdf(job)">打印</ElButton></div></section><section class="pdf-preview-panel"><div class="panel-heading"><div><h2>PDF 预览</h2><span>预览文件来自渲染服务</span></div><ElButton v-if="previewJob?.hasOutput" type="primary" :icon="Printer" @click="printPdf(previewJob)">打印 PDF</ElButton></div><iframe v-if="pdfUrl" :src="pdfUrl" title="文书 PDF 预览"></iframe><ElEmpty v-else description="选择一个已完成的渲染任务查看 PDF" /></section></div></section>

      <section v-else-if="activeView === 'template-designer'" class="platform-view template-designer-view">
        <ElEmpty v-if="!isLoading && !selectedTemplateId" description="模板信息不可用，请从模板中心重新进入">
          <ElButton type="primary" :icon="Back" @click="returnToTemplateCenter">返回模板中心</ElButton>
        </ElEmpty>
        <section v-else class="template-detail template-designer-content">
        <div class="template-designer-heading">
          <strong>文书内容设计</strong>
          <div class="template-designer-switches">
            <div class="designer-mode-switch" role="tablist" aria-label="模板区域">
              <button v-for="region in templateRegionOptions" :key="region.value" type="button" role="tab" :aria-selected="templateDesignerRegion === region.value" :class="{active: templateDesignerRegion === region.value}" @click="setTemplateDesignerRegion(region.value)">{{ region.label }}</button>
            </div>
          </div>
        </div>

        <div class="template-token-strip">
          <span>模板变量</span>
          <button v-for="token in ['patient.name', 'patient.visitNo', 'document.title', 'document.content', 'document.date', 'doctor.name', 'hospital.name', 'page.number', 'page.count']" :key="token" type="button" @mousedown.prevent="insertTemplateToken(token)">{{ token }}</button>
        </div>

        <div class="template-visual-designer">
          <DocumentEditorToolbar
            :editor="templateEditor"
            :revision="templateEditorRevision"
            :is-dirty="templateDirty"
            :is-saving="isSaving"
            :is-rendering="false"
            :can-mutate="true"
            :can-save="Boolean(templateDraft.code?.trim() && templateDraft.name?.trim())"
            :can-render="Boolean(templateDraft.bodyHtml.trim())"
            save-label="保存模板"
            render-label="试打模板"
            :show-actions="false"
            @save="saveCurrentTemplate"
            @render="printCurrentTemplate"
            @insert-table="insertTemplateTable"
            @insert-periodontal="openTemplatePeriodontalChart"
            @insert-permanent-dentition="openTemplatePermanentDentitionChart"
            @open-menstrual-history="openTemplateMenstrualHistory"
            @insert-date="insertTemplateDate"
            @insert-qrcode="insertTemplateQrCode"
            @insert-barcode="insertTemplateBarcode"
            @insert-signature="insertTemplateSignature"
            @insert-textbox="insertTemplateTextBox"
            @insert-checkbox="insertTemplateCheckbox"
            @insert-radio="insertTemplateRadio"
            @open-knowledge="openKnowledgeImport('template')"
            @open-score="openScoreImport('template')"
          />
          <div v-if="templateDesignerRegion !== 'body'" class="template-region-actions">
            <span>{{ templateDesignerRegion === 'header' ? '页眉' : '页脚' }}使用与临床正文一致的编辑功能</span>
            <div>
              <ElButton v-if="templateDesignerRegion === 'header'" size="small" @click="chooseTemplateLogo">上传院区 Logo</ElButton>
              <ElButton size="small" type="danger" plain @click="removeTemplateRegion(templateDesignerRegion)">移除{{ templateDesignerRegion === 'header' ? '页眉' : '页脚' }}</ElButton>
            </div>
            <input ref="templateLogoInput" class="visually-hidden" type="file" accept="image/*" @change="insertTemplateLogo">
          </div>
          <ElAlert v-if="templatePaginationIssue" class="template-pagination-alert" :title="templatePaginationIssue" type="warning" :closable="false" show-icon />
          <div class="template-paper-stage">
            <div class="template-page-deck" :class="[`is-${templateDraft.paperSize.toLowerCase()}`, `is-${templateDraft.orientation.toLowerCase()}`]" :data-template-designer-scope="templateDesignerScopeId" :style="templatePaperStyle" @mousedown="focusTemplateDesigner">
              <div class="template-paper-sheets" aria-hidden="true">
                <section v-for="pageNumber in templatePageNumbers" :key="pageNumber" class="template-paper">
                  <header v-if="templateDraft.headerHtml && !(templateDesignerRegion === 'header' && pageNumber === 1)" class="template-paper-header" v-html="renderPageTokens(templateHeaderPreviewHtml, pageNumber, templatePageCount)"></header>
                  <footer v-if="templateDraft.footerHtml && !(templateDesignerRegion === 'footer' && pageNumber === 1)" class="template-paper-footer" v-html="renderPageTokens(templateFooterPreviewHtml, pageNumber, templatePageCount)"></footer>
                  <span class="template-paper-label">{{ paperLabel(templateDraft.paperSize) }} · {{ pageNumber }}/{{ templatePageCount }}</span>
                </section>
              </div>
              <div v-if="templateDesignerRegion === 'body'" ref="templateVisualHost" class="template-visual-host" data-template-region="body" @load.capture="scheduleTemplatePagination" @error.capture="scheduleTemplatePagination">
                <EditorContent v-if="templateEditor" :editor="templateEditor" />
              </div>
              <div v-else ref="templateVisualHost" class="template-visual-host is-readonly" data-template-region="body" v-html="templateDraft.bodyHtml"></div>
              <div v-if="templateDesignerRegion === 'header'" class="template-region-editor is-header" data-template-region="header"><EditorContent v-if="templateEditor" :editor="templateEditor" /></div>
              <div v-if="templateDesignerRegion === 'footer'" class="template-region-editor is-footer" data-template-region="footer"><EditorContent v-if="templateEditor" :editor="templateEditor" /></div>
            </div>
          </div>
        </div>
        </section>
      </section>
    </main>

    <DocumentTemplateCreateDialog
      v-model="templateCreateDialogVisible"
      :mode="templateInfoDialogMode"
      :initial-value="templateInfoTarget"
      :departments="departments"
      :template-types="templateTypeOptions"
      :default-department-id="Number(props.user?.deptId || 0)"
      :default-sort-order="Math.max(templateTotal, templates.length) + 1"
      :saving="templateCreating"
      :error="templateCreateError"
      @create="createTemplateFromBasicInfo"
      @update="updateTemplateBasicInfo"
    />

    <EmisDrawer v-model="readonlyDrawerVisible" :title="readonlyDocument?.title || '文书只读查看'" size="min(900px, 98vw)" append-to-body destroy-on-close>
      <ElSkeleton v-if="readonlyLoading" :rows="10" animated />
      <DocumentReadonlyView
        v-else-if="readonlyDocument && readonlyTemplate"
        :document="readonlyDocument"
        :template="readonlyTemplate"
        :hospital-name="String(props.user?.hospitalName || '')"
        :doctor-name="String(props.user?.empName || props.user?.userName || '')"
      />
      <ElEmpty v-else description="文书模板不可用，无法生成只读页面" />
    </EmisDrawer>

    <PeriodontalChartDrawer
      v-model="periodontalDrawerVisible"
      :mode="periodontalChartMode"
      :patient-name="String(documentDraft.patientName || '')"
      :paper-content-width-mm="periodontalInsertTarget === 'template'
        ? templatePaperLayout.contentWidthMm
        : documentPaperLayout.contentWidthMm"
      @insert="insertPeriodontalChart"
    />

    <MenstrualHistoryDialog v-model="menstrualHistoryDialogVisible" @insert="insertMenstrualHistory" />

    <DocumentKnowledgeImportDialog
      v-model="knowledgeDialogVisible"
      :surgery-items="surgeryKnowledgeItems"
      :disease-items="diseaseKnowledgeItems"
      :surgery-loading="surgeryKnowledgeLoading"
      :disease-loading="diseaseKnowledgeLoading"
      :surgery-error="surgeryKnowledgeError"
      :disease-error="diseaseKnowledgeError"
      @insert="insertKnowledgeContents"
      @search="searchKnowledgeContents"
      @cancel-search="cancelKnowledgeSearch"
    />

    <DocumentScoreImportDialog
      v-model="scoreDialogVisible"
      :records="scoreImportRecords"
      :loading="scoreLoading"
      :error="scoreError"
      @insert-records="insertScoreRecords"
      @insert-face="insertDocumentNrsFace"
    />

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
      <div v-if="contextMenu.visible" ref="contextMenuElement" class="document-context-menu" :style="{left: `${contextMenu.x}px`, top: `${contextMenu.y}px`}" role="menu" aria-label="插入文书内容" @contextmenu.prevent @pointerdown.stop @keydown="navigateContextMenu">
        <button type="button" role="menuitem" @click="openPatientImport('vitals')"><Clock /><span>导入生命体征</span></button>
        <button type="button" role="menuitem" @click="openPatientImport('exam')"><Search /><span>导入检查检验</span></button>
        <button type="button" role="menuitem" @click="openPatientImport('imaging')"><View /><span>导入影像检查</span></button>
        <button type="button" role="menuitem" @click="insertDocumentTableFromContextMenu"><Grid /><span>插入 3×3 表格</span></button>
        <button type="button" role="menuitem" @click="openPeriodontalChart('document', 'periodontal')"><Files /><span>添加牙周图</span></button>
        <button type="button" role="menuitem" @click="openPeriodontalChart('document', 'permanent-dentition')"><Files /><span>添加恒牙牙位图</span></button>
        <button type="button" role="menuitem" @click="openMenstrualHistory('document')"><Calendar /><span>添加月经史</span></button>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.document-platform-page { display: grid; min-height: 100%; grid-template-columns: 218px minmax(0, 1fr); color: #1e2a36; background: #f4f6f8; }.document-platform-sidebar { display: flex; min-width: 0; flex-direction: column; border-right: 1px solid #dfe5ea; background: #fbfcfd; }.document-platform-brand { display: flex; align-items: center; gap: 10px; min-height: 68px; padding: 0 18px; border-bottom: 1px solid #e5eaee; }.brand-mark { display: grid; width: 30px; height: 30px; place-items: center; color: #fff; background: #1779ad; border-radius: 6px; }.brand-mark svg { width: 17px; }.document-platform-brand strong, .document-platform-brand small { display: block; }.document-platform-brand small { margin-top: 3px; color: #78909c; font-size: 10px; letter-spacing: .04em; }.document-platform-nav { display: grid; gap: 3px; padding: 16px 10px; }.document-platform-nav button { display: flex; align-items: center; gap: 10px; min-height: 38px; padding: 0 12px; border: 0; color: #526271; background: transparent; cursor: pointer; text-align: left; font: inherit; font-size: 13px; }.document-platform-nav button svg { width: 16px; }.document-platform-nav button:hover { color: #1b6f98; background: #edf5f8; }.document-platform-nav button.active { color: #126a91; background: #e5f1f5; font-weight: 650; }.document-platform-sidebar-footer { display: flex; align-items: center; gap: 7px; margin-top: auto; padding: 16px; border-top: 1px solid #e5eaee; color: #83919c; font-size: 11px; }.service-dot { width: 7px; height: 7px; border-radius: 50%; background: #cf923e; }.service-dot.online { background: #4d9b78; }
.document-platform-page.embedded { grid-template-columns: minmax(0, 1fr); }
.document-platform-page.template-designer-only { min-height: 100%; background: #eef1f3; }
.toolbar-context { min-width: 0; flex-wrap: wrap; }
.toolbar-context small { min-width: 0; color: #71818d; font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.document-platform-main { min-width: 0; min-height: 100%; overflow: auto; }.document-platform-toolbar { display: flex; min-height: 68px; align-items: center; justify-content: space-between; gap: 16px; padding: 0 24px; border-bottom: 1px solid #dfe5ea; background: #fff; }.toolbar-context { display: flex; align-items: baseline; gap: 11px; }.toolbar-kicker { color: #7d909d; font-size: 10px; letter-spacing: .1em; }.toolbar-context strong { font-size: 18px; font-weight: 650; }.toolbar-actions { display: flex; gap: 8px; }.document-platform-alert { margin: 14px 24px 0; }.document-platform-skeleton { margin: 22px 24px; }.platform-view { padding: 22px 24px 28px; }.summary-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border: 1px solid #dfe5ea; background: #fff; }.summary-strip > div { min-height: 108px; padding: 17px 18px; border-right: 1px solid #e5eaee; }.summary-strip > div:last-child { border-right: 0; }.summary-strip span, .summary-strip small { display: block; color: #71818d; font-size: 12px; }.summary-strip strong { display: block; margin: 10px 0 4px; color: #1b6f98; font-size: 25px; font-weight: 650; }.workspace-grid, .rendering-grid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(300px, .65fr); gap: 14px; margin-top: 18px; }.platform-panel, .editor-document-list, .editor-canvas-panel, .editor-inspector, .rendering-jobs, .pdf-preview-panel { min-width: 0; border: 1px solid #dfe5ea; background: #fff; }.panel-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 16px 18px 12px; border-bottom: 1px solid #e5eaee; }.panel-heading h2 { margin: 0; font-size: 15px; }.panel-heading span, .panel-heading > div > span { display: block; margin-top: 4px; color: #778894; font-size: 12px; }.document-list, .template-list { padding: 7px 10px; }.document-row, .template-row, .catalog-item { display: flex; width: 100%; align-items: center; gap: 10px; min-height: 58px; padding: 8px; border: 0; border-bottom: 1px solid #eef1f3; color: inherit; background: #fff; cursor: pointer; text-align: left; font: inherit; }.document-row:hover, .template-row:hover, .catalog-item:hover { background: #f7fafb; }.document-row-icon { display: grid; width: 28px; height: 28px; place-items: center; color: #1779ad; background: #edf5f8; border-radius: 4px; }.document-row-copy, .template-row > span:first-child, .catalog-item > span:first-child { min-width: 0; flex: 1; }.document-row-copy strong, .document-row-copy small, .template-row strong, .template-row small, .catalog-item strong, .catalog-item small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.document-row-copy strong, .template-row strong, .catalog-item strong { font-size: 13px; }.document-row-copy small, .template-row small, .catalog-item small { margin-top: 4px; color: #7b8b96; font-size: 11px; }.status-badge { flex: 0 0 auto; padding: 3px 6px; border: 1px solid #d7e0e5; color: #71818d; font-size: 11px; }.status-badge.is-published, .status-badge.is-ready, .status-badge.is-succeeded { border-color: #b7dbc6; color: #327d5a; background: #f1faf4; }.status-badge.is-draft, .status-badge.is-rendering, .status-badge.is-running { border-color: #ead1a9; color: #966b25; background: #fff9ec; }.status-badge.is-archived, .status-badge.is-failed { border-color: #e4c1c1; color: #a65d5d; background: #fff7f7; }
.editor-view { display: grid; min-height: calc(100vh - 68px); grid-template-columns: 218px minmax(420px, 1fr) 260px; gap: 14px; }.section-toolbar, .editor-toolbar, .detail-toolbar, .rendering-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; }.section-toolbar { min-height: 48px; padding: 0 12px; border-bottom: 1px solid #e5eaee; }.editor-document-list > .el-input { width: calc(100% - 20px); margin: 10px; }.editor-list-scroll { max-height: calc(100vh - 210px); overflow: auto; }.editor-document-row { display: block; width: 100%; padding: 11px 12px; border: 0; border-bottom: 1px solid #eef1f3; background: #fff; color: #364654; cursor: pointer; text-align: left; }.editor-document-row:hover { background: #f7fafb; }.editor-document-row.active { background: #eaf4f7; box-shadow: inset 3px 0 #1779ad; }.editor-document-row strong, .editor-document-row span, .editor-document-row small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.editor-document-row span, .editor-document-row small { margin-top: 4px; color: #7a8994; font-size: 11px; }.editor-toolbar { min-height: 48px; padding: 0 12px; border-bottom: 1px solid #e5eaee; }.editor-toolbar-group { display: flex; align-items: center; gap: 2px; }.editor-toolbar .pressed { color: #126a91; background: #eaf4f7; }.dirty-indicator { margin-right: 8px; color: #a36e25; font-size: 11px; }.editor-host { min-height: 600px; padding: 34px 44px 80px; background: #fff; }.editor-host :deep(.ProseMirror) { min-height: 520px; outline: none; color: #273845; font-family: Georgia, 'Times New Roman', serif; font-size: 15px; line-height: 1.75; }.editor-host :deep(.ProseMirror h1) { margin: 0 0 20px; font-size: 24px; }.editor-host :deep(.ProseMirror h2) { margin: 22px 0 10px; font-size: 19px; }.editor-host :deep(.ProseMirror ul), .editor-host :deep(.ProseMirror ol) { padding-left: 24px; }.editor-inspector { overflow: auto; }.inspector-section { padding: 16px; border-bottom: 1px solid #e5eaee; }.inspector-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 13px; }.inspector-heading span { color: #87949d; font-size: 11px; }.inspector-section label { display: grid; gap: 6px; margin-bottom: 12px; color: #556673; font-size: 12px; }.token-grid { display: flex; flex-wrap: wrap; gap: 6px; }.token-grid button { padding: 5px 7px; border: 1px solid #d8e2e7; color: #246b89; background: #f5fafb; cursor: pointer; font: inherit; font-size: 11px; }.inspector-note { display: flex; gap: 8px; color: #80909b; font-size: 11px; line-height: 1.55; }.inspector-note svg { width: 14px; flex: 0 0 auto; }
.rendering-toolbar { align-items: center; }.template-center-grid { display: grid; min-height: 650px; grid-template-columns: 280px minmax(0, 1fr); border: 1px solid #dfe5ea; background: #fff; }.template-catalog { border-right: 1px solid #dfe5ea; }.catalog-heading { display: flex; justify-content: space-between; padding: 16px; border-bottom: 1px solid #e5eaee; }.catalog-heading span { color: #82919b; font-size: 11px; }.catalog-item { justify-content: space-between; }.catalog-item.active { color: #126a91; background: #eaf4f7; box-shadow: inset 3px 0 #1779ad; }.template-detail { min-width: 0; padding-bottom: 20px; }.detail-toolbar { padding: 15px 18px; border-bottom: 1px solid #e5eaee; }.detail-toolbar > div:last-child { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }.detail-toolbar > div:last-child .el-button + .el-button { margin-left: 0; }.detail-toolbar strong, .detail-toolbar span { display: block; }.detail-toolbar span { margin-top: 4px; color: #83919c; font-size: 11px; }.template-form-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; padding: 18px; }.template-form-grid label, .template-code-grid label { display: grid; gap: 6px; color: #566774; font-size: 12px; }.template-code-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 0 18px 18px; }.template-code-grid textarea { min-height: 260px; padding: 10px; border: 1px solid #d8e2e7; color: #334552; background: #fbfcfd; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.55; resize: vertical; }.rendering-toolbar { padding-bottom: 16px; border-bottom: 1px solid #dfe5ea; }.rendering-toolbar strong, .rendering-toolbar span { display: block; }.rendering-toolbar span { margin-top: 4px; color: #7c8c96; font-size: 12px; }.render-job-row { display: flex; align-items: center; gap: 10px; min-height: 68px; padding: 10px 14px; border-bottom: 1px solid #eef1f3; background: #fff; color: #334552; cursor: pointer; }.render-job-row:hover, .render-job-row.active { background: #f5fafb; }.render-job-row > span:nth-child(2) { min-width: 0; flex: 1; }.render-job-row strong, .render-job-row small { display: block; }.render-job-row small { margin-top: 4px; color: #82919b; font-size: 11px; }.job-icon { display: grid; width: 26px; height: 26px; place-items: center; color: #327d5a; background: #f1faf4; border-radius: 4px; }.job-icon svg { width: 14px; }.pdf-preview-panel iframe { display: block; width: calc(100% - 28px); height: 650px; margin: 14px; border: 1px solid #dfe5ea; background: #eef2f4; }.pdf-preview-panel > .el-empty { min-height: 440px; }
.editor-document-row.unsaved small { color: #966b25; }.editor-template-shell { min-height: 520px; color: #273845; font-family: Georgia, 'Times New Roman', serif; font-size: 15px; line-height: 1.75; }.editor-template-shell :deep(h1) { margin: 0 0 20px; font-size: 24px; text-align: center; }.editor-template-shell :deep(h2) { margin: 22px 0 10px; font-size: 19px; }.editor-template-shell :deep(.tableWrapper) { max-width: 100%; margin: 8px 0; overflow: visible; break-inside: auto; }.editor-template-shell :deep(table) { width: 100%; border-collapse: collapse; table-layout: fixed; }.editor-template-shell :deep(th), .editor-template-shell :deep(td) { position: relative; min-width: 36px; padding: 6px; border: 1px solid #9eabb3; vertical-align: top; overflow-wrap: anywhere; }.editor-template-shell :deep(th) { background: #f3f6f8; font-weight: 650; }.editor-template-shell :deep(.selectedCell::after) { position: absolute; z-index: 2; inset: 0; background: rgb(23 121 173 / 12%); content: ''; pointer-events: none; }.editor-template-shell :deep(.column-resize-handle) { position: absolute; z-index: 3; top: 0; right: -2px; bottom: -2px; width: 4px; background: #1779ad; pointer-events: none; }.editor-template-shell :deep(.resize-cursor) { cursor: col-resize; }.editor-template-shell :deep([data-document-editor-slot]) { min-height: 160px; }.editor-host :deep(.is-editor-empty:first-child::before) { height: 0; float: left; color: #a3adb5; content: attr(data-placeholder); pointer-events: none; }
.template-designer-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 18px 12px; }.designer-mode-switch { display: inline-flex; border: 1px solid #ccd8df; border-radius: 4px; overflow: hidden; }.designer-mode-switch button { min-height: 32px; padding: 0 12px; border: 0; border-right: 1px solid #ccd8df; color: #5c6c77; background: #fff; cursor: pointer; font: inherit; font-size: 12px; }.designer-mode-switch button:last-child { border-right: 0; }.designer-mode-switch button.active { color: #fff; background: #1779ad; }.template-visual-designer { margin: 0 18px 18px; border: 1px solid #d8e2e7; }.template-paper-stage { min-height: 680px; padding: 24px; overflow: auto; background: #edf1f3; }.template-code-grid { padding-top: 0; }
.document-platform-toolbar { min-height: 58px; padding: 6px 16px; }.toolbar-actions { min-width: 0; align-items: center; flex-wrap: wrap; justify-content: flex-end; }.toolbar-actions .el-button + .el-button { margin-left: 0; }.toolbar-template-filters { display: flex; min-width: 320px; align-items: center; gap: 8px; }.toolbar-template-filters .el-input { width: 220px; }.toolbar-template-filters .el-select { width: 126px; }.template-view { padding: 12px 16px 18px; }.template-center-grid { min-height: 580px; grid-template-columns: 244px minmax(0, 1fr); }.catalog-heading { padding: 12px; }.catalog-item { min-height: 52px; padding: 7px 10px; }.template-detail { padding-bottom: 12px; }.detail-toolbar { padding: 10px 12px; }.template-form-grid { gap: 9px 10px; padding: 12px; }.template-designer-heading { padding: 0 12px 9px; }.template-visual-designer { margin: 0 12px 12px; }.template-paper-stage { min-height: 560px; padding: 16px; }.template-code-grid { gap: 10px; padding: 0 12px 12px; }.editor-host :deep(.ProseMirror h3) { margin: 18px 0 8px; font-size: 16px; }
.template-paper-stage { padding: 16px 16px 36px; }
.template-pagination-alert { margin: 8px; }
.template-page-deck { position: relative; width: var(--template-deck-width); min-width: var(--template-paper-width); height: var(--template-paper-height); margin: 0 auto; }
.template-paper-sheets { position: absolute; inset: 0; display: flex; gap: var(--template-page-gap); pointer-events: none; }
.template-paper { position: relative; display: block; width: var(--template-paper-width); min-width: 0; height: var(--template-paper-height); flex: 0 0 auto; aspect-ratio: auto; margin: 0; padding: 0; background: #fff; box-shadow: 0 2px 8px rgb(35 54 66 / 14%); }
.template-paper > .template-paper-label { position: absolute; right: 0; bottom: -22px; color: #60727e; font-family: system-ui, sans-serif; font-size: 11px; letter-spacing: 0; white-space: nowrap; }
.template-page-deck:focus-within .template-paper { box-shadow: 0 0 0 2px rgb(23 121 173 / 22%), 0 2px 8px rgb(35 54 66 / 14%); }
.template-visual-host { position: absolute; z-index: 1; top: var(--template-body-top); left: var(--template-margin-left); width: var(--template-content-width); min-width: 0; height: var(--template-content-height); min-height: 0; padding: 0; column-width: var(--template-content-width); column-gap: var(--template-flow-gap); column-fill: auto; overflow: visible; outline: none; background: transparent; overflow-wrap: anywhere; }
.template-page-deck.is-label .template-visual-host { column-width: auto; column-gap: normal; overflow: auto; }
.template-visual-host:focus { box-shadow: none; }
:where(.template-visual-host) { color: #263844; font-family: Georgia, 'Times New Roman', serif; font-size: 14px; line-height: 1.7; }
:where(.template-visual-host) :deep(h1) { margin: 0 0 20px; font-size: 22px; text-align: center; break-after: avoid-column; }
:where(.template-visual-host) :deep(h2) { margin: 20px 0 10px; font-size: 18px; break-after: avoid-column; }
:where(.template-visual-host) :deep(h3) { margin: 16px 0 8px; font-size: 16px; break-after: avoid-column; }
:where(.template-visual-host) :deep(h4) { margin: 14px 0 7px; font-size: 14px; break-after: avoid-column; }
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
.editor-document-row:not(.unsaved) { display: grid; min-height: 62px; grid-template-columns: minmax(0, 1fr) 34px; align-items: stretch; padding: 0; cursor: default; }
.editor-document-select { min-width: 0; padding: 10px 4px 10px 12px; border: 0; color: inherit; background: transparent; cursor: pointer; text-align: left; font: inherit; }
.editor-readonly-button { width: 32px; height: 32px; align-self: center; margin-right: 2px; }
.editor-host { min-height: 680px; padding: 0; overflow: auto; background: #edf1f3; }
.document-editor-stage { width: max-content; min-width: 100%; padding: 16px 16px 36px; box-sizing: border-box; }
.document-page-deck { position: relative; width: var(--document-deck-width); min-width: var(--document-paper-width); height: var(--document-paper-height); margin: 0 auto; }
.document-paper-sheets { position: absolute; z-index: 0; inset: 0; display: flex; gap: var(--document-page-gap); pointer-events: none; }
.document-paper { position: relative; width: var(--document-paper-width); height: var(--document-paper-height); flex: 0 0 auto; overflow: visible; background: #fff; box-shadow: 0 2px 8px rgb(35 54 66 / 14%); }
.document-paper-header, .document-paper-footer { position: absolute; left: var(--document-margin-left); width: var(--document-content-width); overflow: hidden; }
.document-paper-header { top: var(--document-margin-top); height: var(--document-header-height); }
.document-paper-footer { bottom: var(--document-margin-bottom); height: var(--document-footer-height); }
.document-paper-label { position: absolute; right: 0; bottom: -22px; color: #60727e; font: 11px system-ui, sans-serif; white-space: nowrap; }
.editor-template-shell { position: absolute; z-index: 1; top: var(--document-body-top); left: var(--document-margin-left); width: var(--document-content-width); min-width: 0; height: var(--document-content-height); min-height: 0; margin: 0; padding: 0; overflow: visible; outline: none; background: transparent; overflow-wrap: anywhere; }
.document-page-deck.is-label .editor-template-shell { overflow: hidden; }
.editor-template-shell :deep([data-document-editor-slot]), .editor-template-shell :deep([data-document-editor-slot] > div) { width: 100%; height: 100%; min-height: 0; }
.editor-template-shell :deep(.ProseMirror) { width: 100%; height: 100%; min-height: 100%; column-width: var(--document-content-width); column-gap: var(--document-flow-gap); column-fill: auto; overflow: visible; outline: none; }
.document-page-deck.is-label .editor-template-shell :deep(.ProseMirror) { column-width: auto; column-gap: normal; overflow: auto; }
.document-page-deck.is-label .editor-template-shell :deep(.tableWrapper) { overflow-x: auto; }
.document-page-deck:not(.is-label) .editor-template-shell :deep(.ProseMirror :where(article, aside, blockquote, div, dl, fieldset, form, main, nav, ol, section, ul):not(figure *)) { height: auto !important; max-height: none !important; overflow: visible !important; }
.editor-template-shell :deep(.ProseMirror h1), .editor-template-shell :deep(h1) { margin: 0 0 20px; font-size: 24px; break-after: avoid-column; }
.editor-template-shell :deep(.ProseMirror h2), .editor-template-shell :deep(h2) { margin: 20px 0 10px; font-size: 20px; break-after: avoid-column; }
.editor-template-shell :deep(.ProseMirror h3), .editor-template-shell :deep(h3) { margin: 16px 0 8px; font-size: 17px; break-after: avoid-column; }
.editor-template-shell :deep(.ProseMirror h4), .editor-template-shell :deep(h4) { margin: 14px 0 7px; font-size: 15px; break-after: avoid-column; }
.editor-template-shell :deep(.document-fillable-underline), .template-visual-host :deep(.document-fillable-underline), .template-region-editor :deep(.document-fillable-underline) { display: inline-block; min-width: 6em; padding: 0 3px; border-bottom: 1px solid currentColor; text-decoration: none; }
.editor-template-shell :deep(.document-inline-textbox), .template-visual-host :deep(.document-inline-textbox), .template-region-editor :deep(.document-inline-textbox) { display: inline-flex; align-items: baseline; border: 0; color: #1677ff; background: transparent; vertical-align: baseline; }
.editor-template-shell :deep(.document-inline-textbox-content), .template-visual-host :deep(.document-inline-textbox-content), .template-region-editor :deep(.document-inline-textbox-content) { display: inline-block; min-width: 6em; color: #1677ff; text-align: center; white-space: pre-wrap; }
.editor-template-shell :deep(.document-inline-textbox-content:empty::before), .template-visual-host :deep(.document-inline-textbox-content:empty::before), .template-region-editor :deep(.document-inline-textbox-content:empty::before) { color: #5b9cff; content: attr(data-document-textbox-placeholder); }
.editor-template-shell :deep(mark) { padding: 0 .08em; }
.editor-template-shell :deep(p) { orphans: 2; widows: 2; }
.editor-template-shell :deep(img) { width: auto; max-width: 100%; max-height: var(--document-content-height); object-fit: contain; break-inside: avoid; }
.editor-template-shell :deep(figure), .editor-template-shell :deep(tr), .editor-template-shell :deep(hr) { break-inside: avoid; }
.template-designer-switches { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.template-paper-header, .template-paper-footer, .template-region-editor { position: absolute; left: var(--template-margin-left); width: var(--template-content-width); overflow: hidden; }
.template-paper-header, .template-region-editor.is-header { top: var(--template-margin-top); height: var(--template-header-height); }
.template-paper-footer, .template-region-editor.is-footer { bottom: var(--template-margin-bottom); height: var(--template-footer-height); }
.template-region-editor { z-index: 2; color: #263844; background: #fff; font-family: Georgia, 'Times New Roman', serif; font-size: 12px; line-height: 1.35; overflow-wrap: anywhere; }
.template-region-editor:focus-within { box-shadow: inset 0 0 0 1px rgb(23 121 173 / 35%); }
.template-region-editor :deep(.ProseMirror) { width: 100%; height: 100%; min-height: 100%; padding: 1mm 0; overflow: auto; outline: none; box-sizing: border-box; }
.template-region-editor :deep(.ProseMirror > :first-child) { margin-top: 0; }
.template-region-editor :deep(.ProseMirror > :last-child) { margin-bottom: 0; }
.template-region-editor :deep(.tableWrapper) { max-width: 100%; overflow-x: auto; }
.template-region-editor :deep(table) { width: 100%; border-collapse: collapse; table-layout: fixed; }
.template-region-editor :deep(th), .template-region-editor :deep(td) { min-width: 24px; padding: 2px 4px; border: 1px solid #9eabb3; vertical-align: top; }
.template-visual-host.is-readonly { pointer-events: none; }
.template-paper-header :deep(img), .template-region-editor :deep(img), .document-paper-header :deep(img) { width: auto; max-width: 100%; max-height: 100%; object-fit: contain; }
.template-paper-footer :deep(img), .document-paper-footer :deep(img) { width: auto; max-width: 100%; max-height: 100%; object-fit: contain; }
.visually-hidden { position: absolute !important; width: 1px !important; height: 1px !important; margin: -1px !important; padding: 0 !important; overflow: hidden !important; clip: rect(0 0 0 0) !important; white-space: nowrap !important; border: 0 !important; }
@media (max-width: 1150px) { .editor-view { grid-template-columns: 190px minmax(360px, 1fr); }.editor-inspector { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(3, 1fr); }.inspector-section { border-right: 1px solid #e5eaee; } }
@media (max-width: 850px) { .document-platform-page { grid-template-columns: 1fr; }.document-platform-sidebar { border-right: 0; border-bottom: 1px solid #dfe5ea; }.document-platform-nav { display: flex; overflow-x: auto; padding: 8px; }.document-platform-sidebar-footer { display: none; }.summary-strip { grid-template-columns: repeat(2, 1fr); }.summary-strip > div:nth-child(2) { border-right: 0; }.summary-strip > div:nth-child(n + 3) { border-top: 1px solid #e5eaee; }.workspace-grid, .rendering-grid, .template-center-grid { grid-template-columns: 1fr; }.template-catalog { border-right: 0; border-bottom: 1px solid #dfe5ea; }.editor-view { display: block; min-height: auto; }.editor-document-list, .editor-canvas-panel { margin-bottom: 14px; }.editor-list-scroll { max-height: 260px; }.editor-inspector { display: block; }.editor-host { padding: 24px 20px 60px; }.template-form-grid { grid-template-columns: repeat(2, 1fr); }.template-code-grid { grid-template-columns: 1fr; } }
@media (max-width: 560px) { .document-platform-toolbar, .platform-view { padding-right: 14px; padding-left: 14px; }.document-platform-toolbar { align-items: flex-start; flex-direction: column; padding-top: 12px; padding-bottom: 12px; }.toolbar-actions { width: 100%; }.toolbar-actions .el-button { flex: 1; }.summary-strip { grid-template-columns: 1fr; }.summary-strip > div { border-right: 0; border-bottom: 1px solid #e5eaee; }.summary-strip > div:last-child { border-bottom: 0; }.template-form-grid { grid-template-columns: 1fr; }.detail-toolbar { align-items: flex-start; flex-direction: column; }.detail-toolbar > div:last-child { width: 100%; justify-content: flex-start; }.detail-toolbar .el-button { flex: 1 1 auto; }.pdf-preview-panel iframe { height: 480px; } }
@media (max-width: 1050px) { .document-platform-toolbar { align-items: flex-start; flex-direction: column; }.toolbar-actions { width: 100%; justify-content: flex-start; }.toolbar-template-filters { flex: 1 1 auto; }.template-paper-stage { min-height: 480px; } }
@media (max-width: 620px) { .toolbar-template-filters { display: grid; width: 100%; min-width: 0; flex: 1 1 100%; grid-template-columns: minmax(0, 1fr) 118px; }.toolbar-template-filters .el-input, .toolbar-template-filters .el-select { width: 100%; }.toolbar-actions .el-button { flex: 0 1 auto; }.permission-checkboxes { grid-template-columns: repeat(2, minmax(0, 1fr)); }.template-paper { min-width: 400px; } }
.template-paper { min-width: 0; }
@media (max-width: 850px) { .editor-host { padding: 0; }.document-editor-stage { padding: 12px 12px 32px; }.template-designer-heading { align-items: flex-start; flex-direction: column; }.template-designer-switches { justify-content: flex-start; } }
.template-view { min-height: 0; }
.template-designer-view { min-height: 0; padding: 12px 16px 24px; }
.template-designer-view > .el-empty { min-height: calc(100vh - 150px); background: #fff; }
.template-designer-content { min-width: 0; padding-bottom: 12px; background: #fff; }
.template-designer-content .detail-toolbar > div:last-child { display: block; }
.template-maintenance-form { grid-template-columns: repeat(4, minmax(180px, 1fr)); padding-bottom: 10px; border-bottom: 1px solid #e5eaee; }
.template-maintenance-form :deep(.el-input-number), .template-maintenance-form :deep(.el-select) { width: 100%; }
.template-enabled-field { align-content: start; }
.template-enabled-field :deep(.el-switch) { min-height: 32px; justify-self: start; }
.template-description-field { grid-column: span 2; }
.template-designer-content .template-designer-heading { padding-top: 10px; }
.template-designer-content .template-visual-designer { margin-bottom: 0; }
.template-token-strip { display: flex; min-height: 40px; align-items: center; flex-wrap: wrap; gap: 5px; margin: 0 12px; padding: 5px 9px; border: 1px solid #d8e2e7; border-bottom: 0; background: #f8fafb; }
.template-token-strip > span { margin-right: 4px; color: #60727e; font-size: 11px; }
.template-token-strip button { min-height: 28px; padding: 0 7px; border: 1px solid #d6e0e5; border-radius: 3px; color: #246b89; background: #fff; cursor: pointer; font: inherit; font-size: 11px; }
.template-token-strip button:hover { border-color: #8cb8cb; background: #f1f8fa; }
.template-region-actions { display: flex; min-height: 40px; align-items: center; justify-content: space-between; gap: 10px; padding: 5px 9px; border-bottom: 1px solid #d8e2e7; background: #f8fafb; }
.template-region-actions > span { color: #60727e; font-size: 11px; }
.template-region-actions > div { display: flex; flex-wrap: wrap; gap: 6px; }
.template-region-actions :deep(.el-button + .el-button) { margin-left: 0; }
.template-visual-host { column-width: auto; column-gap: normal; column-fill: balance; }
.template-visual-host :deep(.ProseMirror) { width: 100%; height: 100%; min-height: 100%; column-width: var(--template-content-width); column-gap: var(--template-flow-gap); column-fill: auto; overflow: visible; outline: none; background: transparent; overflow-wrap: anywhere; }
.template-page-deck.is-label .template-visual-host :deep(.ProseMirror) { column-width: auto; column-gap: normal; overflow: auto; }
.template-page-deck:not(.is-label) .template-visual-host :deep(.tableWrapper) { max-width: 100%; overflow: visible; break-inside: auto; }
.template-page-deck:not(.is-label) .template-visual-host :deep(.ProseMirror :where(article, aside, blockquote, div, dl, fieldset, form, main, nav, ol, section, ul):not(figure *)) { height: auto !important; max-height: none !important; overflow: visible !important; }
.template-visual-host :deep(.ProseMirror-focused) { outline: none; }
.editor-template-shell :deep(.document-protected-block) { position: relative; margin: 10px 0 4px; padding: 10px 12px; border: 1px solid #dce5e9; border-left: 3px solid #6f8fa0; background: #f8fafb; break-inside: auto; }
.document-page-deck:not(.is-label) .editor-template-shell :deep(figure[data-periodontal-chart]), .template-page-deck:not(.is-label) .template-visual-host :deep(figure[data-periodontal-chart]) { break-inside: auto !important; }
.document-page-deck:not(.is-label) .editor-template-shell :deep(figure[data-periodontal-chart-type="periodontal"]), .template-page-deck:not(.is-label) .template-visual-host :deep(figure[data-periodontal-chart-type="periodontal"]) { width: 1100px !important; max-width: none !important; overflow: visible !important; zoom: var(--periodontal-chart-scale) !important; }
.editor-template-shell :deep(.document-protected-block.is-template) { border-left-color: #1779ad; background: #f5fafb; }
.editor-template-shell :deep(.document-protected-inline) { border-radius: 2px; cursor: default; }
.editor-template-shell :deep(.document-inline-entry) { display: grid; grid-template-columns: max-content minmax(8em, 1fr); align-items: stretch; column-gap: 12px; min-width: 0; margin: 10px 0 4px; padding: 10px 12px; border: 1px solid #dce5e9; border-left: 3px solid #1779ad; background: #f5fafb; break-inside: avoid; }
.editor-template-shell :deep(.document-inline-entry > .document-protected-block) { min-width: 0; margin: 0; padding: 0; border: 0; background: transparent; }
.editor-template-shell :deep(.document-inline-entry > .document-protected-block > :first-child) { margin-top: 0; margin-bottom: 0; }
.editor-template-shell :deep(.document-inline-entry-content) { min-width: 8em; min-height: 1.75em; margin: 0; padding: 2px 4px; border-bottom: 1px solid transparent; outline: 0; cursor: text; }
.editor-template-shell :deep(.document-inline-entry:focus-within .document-inline-entry-content) { border-bottom-color: rgb(23 121 173 / 42%); }
.editor-template-shell :deep(.document-protected-note) { min-height: 34px; margin: 0 0 12px; padding: 6px 8px; border: 1px solid #e3e8eb; border-top: 0; background: #fff; }
.editor-template-shell :deep(.document-protected-note-label) { margin-right: 4px; color: #536570; font-weight: 650; user-select: none; }
.editor-template-shell :deep(.document-protected-note-content) { min-width: 3em; }
.editor-template-shell :deep(.document-clinical-tail) { min-height: 2.2em; }
.editor-template-shell :deep(.document-protected-block.ProseMirror-selectednode), .editor-template-shell :deep(.is-document-selection-highlight), .template-visual-host :deep(.is-document-selection-highlight) { background: #dff7f8 !important; outline: 2px solid #178da3; outline-offset: 2px; box-shadow: 0 0 0 1px rgb(255 255 255 / 85%); }
@media (max-width: 980px) { .template-maintenance-form { grid-template-columns: repeat(2, minmax(0, 1fr)); }.template-description-field { grid-column: 1 / -1; } }
@media (max-width: 620px) { .template-maintenance-form { grid-template-columns: 1fr; }.template-description-field { grid-column: auto; } }
</style>
