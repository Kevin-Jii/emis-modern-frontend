import {computed, nextTick, reactive, ref, shallowRef, useId, type ComputedRef, type Ref} from 'vue';
import type {RouteLocationNormalizedLoaded, Router} from 'vue-router';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import {Editor} from '@tiptap/vue-3';
import {ElMessage, ElMessageBox} from 'element-plus';
import {publishTemplate, saveTemplate, type DocumentCenterContext, type DocumentCenterDepartment, type DocumentTemplate} from '../document-center-api';
import {createDocumentFormattingExtensions, type DocumentImageAttributes} from '../document-editor-extensions';
import {normalizeDocumentEditorHtml} from '../document-rendering';
import {periodontalChartScaleForContentWidth} from '../periodontal-chart';
import {createTemplateDesignerCss, DOCUMENT_FOOTER_HEIGHT_MM, DOCUMENT_HEADER_HEIGHT_MM, measureTemplatePagination, resolveTemplatePaperLayout, synchronizeTemplatePageCss} from '../template-paper-layout';
import {UNSAVED_TEMPLATE_MESSAGE, errorText, escapeHtml, resolveTemplateFragment, sanitizeTemplateHtml, templateCenterQuery, type PatientContext, type Props, type TemplateDesignerRegion, type TemplateDesignerRouteSnapshot, type TemplateDraft, type TemplateSaveOptions} from './document-platform-shared';

export type TemplateDesignerHooks = {
  onDraftLoaded: {current?: (template: DocumentTemplate) => void};
  insertion: {current?: {
    finishTemplateInsertion: (message: string) => void;
    insertTemplateImage: (payload: DocumentImageAttributes, message: string) => void;
  }};
};
type Deps = {
  props: Props; route: RouteLocationNormalizedLoaded; router: Router;
  departments: Ref<DocumentCenterDepartment[]>;
  selectedTemplateId: Ref<number | undefined>;
  serviceError: Ref<string>; isSaving: Ref<boolean>; componentMounted: Ref<boolean>;
  templateDesignerActive: ComputedRef<boolean>; patientContext: ComputedRef<PatientContext>;
  hooks: TemplateDesignerHooks;
};

export function useTemplateDesigner(deps: Deps) {
  const {props, route, router, departments, selectedTemplateId, serviceError, isSaving, componentMounted, templateDesignerActive, patientContext, hooks} = deps;
const templatePublishing = ref(false);
const templateDirty = ref(false);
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
const templateDraft = reactive<TemplateDraft>({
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
  hooks.onDraftLoaded.current?.(template);
  templateDesignerRegion.value = 'body';
  refreshTemplateDesigner(template.bodyHtml);
  templateDirty.value = false;
  void nextTick(() => {
    if (selectedTemplateId.value === template.id) templateDirty.value = false;
  });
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
  return componentMounted.value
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
      query: {...templateCenterQuery(route.query), templateId: String(template.id), templateCode: template.code}
    });
    return true;
  } catch {
    return false;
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
  await router.push({path: '/documents/templates', query: templateCenterQuery(route.query)});
}
function updateTemplateDepartment(departmentId: number) {
  templateDraft.departmentId = Number(departmentId || 0);
  templateDraft.departmentName = departments.value.find(item => item.departmentId === templateDraft.departmentId)?.departmentName || '';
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
    hooks.insertion.current?.finishTemplateInsertion(`变量 {{${token}}} 已插入`);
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
      hooks.insertion.current?.insertTemplateImage({src: dataUrl, alt: '院区 Logo', kind: 'logo'}, '院区 Logo 已插入模板');
    });
  }, {once: true});
  reader.readAsDataURL(file);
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
      if (options.showSuccess !== false && componentMounted.value) ElMessage.success('模板内容已保存为新版本草稿');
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
function mountTemplateDesignerStyles() {
  templateDesignerStyleElement = document.createElement('style');
  templateDesignerStyleElement.dataset.templateDesignerStyle = templateDesignerScopeId;
  document.head.append(templateDesignerStyleElement);
  refreshTemplateDesignerPrintStyles();
}
function disposeTemplateDesigner() {
  templateEditor.value?.destroy();
  templateResizeObserver?.disconnect();
  templateDesignerStyleElement?.remove();
  templateDesignerStyleElement = undefined;
  if (templatePaginationFrame) window.cancelAnimationFrame(templatePaginationFrame);
}
function observeTemplateVisualHost(host: HTMLElement | undefined) {
  templateResizeObserver?.disconnect();
  templateResizeObserver = undefined;
  if (host && typeof ResizeObserver !== 'undefined') {
    templateResizeObserver = new ResizeObserver(scheduleTemplatePagination);
    templateResizeObserver.observe(host);
  }
  scheduleTemplatePagination();
}
  return {templatePublishing, templateDirty, templateEditor, templateEditorRevision, templateDesignerRegion, templateVisualHost,
    templateLogoInput, templateDesignerScopeId, templatePageCount, templatePaginationIssue, templatePageGapPx, templateDraft,
    templateHeaderHeightMm, templateFooterHeightMm, templatePaperLayout, templatePageNumbers, templatePaperStyle,
    templateSampleValues, templateHeaderPreviewHtml, templateFooterPreviewHtml,
    updateTemplatePagination, scheduleTemplatePagination, synchronizeTemplatePrintCss, refreshTemplateDesignerPrintStyles,
    templateRegionHtml, setTemplateRegionHtml, focusTemplateDesigner, refreshTemplateDesigner, setTemplateDraft,
    captureTemplateDesignerRouteSnapshot, templateDesignerRequestContext, templateDesignerRouteMatches, replaceTemplateDesignerRoute,
    confirmDiscardUnsavedTemplate, returnToTemplateCenter, updateTemplateDepartment,
    syncTemplateVisualHtml, setTemplateDesignerRegion, removeTemplateRegion, insertTemplateToken, chooseTemplateLogo, insertTemplateLogo,
    saveCurrentTemplate, publishCurrentTemplate, mountTemplateDesignerStyles, disposeTemplateDesigner, observeTemplateVisualHost};
}
