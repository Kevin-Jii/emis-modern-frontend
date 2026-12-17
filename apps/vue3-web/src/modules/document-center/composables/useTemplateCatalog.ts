import {computed, ref, type ComputedRef, type Ref} from 'vue';
import type {RouteLocationNormalizedLoaded, Router} from 'vue-router';
import {ElMessage} from 'element-plus';
import {getTemplate, listProjectDepartments, listTemplates, saveTemplate, type DocumentCenterContext, type DocumentCenterDepartment, type DocumentTemplate} from '../document-center-api';
import type {DocumentTemplateCreateMetadata, DocumentTemplateInfoMetadata, DocumentTemplateInfoMode} from '../DocumentTemplateCreateDialog.vue';
import type {DocumentTemplateMaintenanceFilter, DocumentTemplateMaintenanceMode, DocumentTemplateMaintenanceQuery, DocumentTemplateMaintenanceRow, DocumentTemplateMaintenanceStatusChange} from '../document-template-maintenance';
import {DOCUMENT_FOOTER_HEIGHT_MM, DOCUMENT_HEADER_HEIGHT_MM, resolveTemplatePaperLayout, synchronizeTemplatePageCss} from '../template-paper-layout';
import {DEFAULT_TEMPLATE_BODY_HTML, DEFAULT_TEMPLATE_PRINT_CSS, DEFAULT_TEMPLATE_PROTECTED_FIELDS, commonTemplateTypes, errorText, isRequestContextCurrent, templateCenterQuery, type Props, type TemplateInfoRequestSnapshot, type TemplateLoadOptions} from './document-platform-shared';

export type TemplateCatalogHooks = {
  onSelectTemplate: {current?: (template: DocumentTemplate | undefined) => void};
  onStatusSaved: {current?: (template: DocumentTemplate) => void};
};
type Deps = {
  context: ComputedRef<DocumentCenterContext>; props: Props;
  route: RouteLocationNormalizedLoaded; router: Router;
  serviceError: Ref<string>; isLoading: Ref<boolean>;
  selectedTemplateId: Ref<number | undefined>; componentMounted: Ref<boolean>;
  hooks: TemplateCatalogHooks;
};

export function useTemplateCatalog(deps: Deps) {
  const {context, props, route, router, serviceError, isLoading, selectedTemplateId, componentMounted, hooks} = deps;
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
const templateKeyword = ref('');
const templateCreateDialogVisible = ref(false);
const templateCreating = ref(false);
const templateCreateError = ref('');
const templateInfoDialogMode = ref<DocumentTemplateInfoMode>('create');
const templateInfoTarget = ref<DocumentTemplate>();
const templateInfoLoadingId = ref<number>();
let templateCatalogRequestSequence = 0;
let templatePageRequestSequence = 0;
let templateInfoLoadSequence = 0;
let templateInfoRequestSequence = 0;
const publishedTemplates = computed(() => templates.value.filter(item => item.status === 'PUBLISHED').length);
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
  if (sequence !== templateCatalogRequestSequence || !isRequestContextCurrent(props, requestContext)) return undefined;
  const rows = [...firstPage.rows];
  const pageSize = Math.max(1, Number(firstPage.pageSize) || 100);
  const totalPages = Math.max(1, Math.ceil(Math.max(firstPage.total, rows.length) / pageSize));
  for (let pageNum = 2; pageNum <= totalPages; pageNum += 1) {
    const page = await listTemplates(requestContext, {pageNum, pageSize});
    if (sequence !== templateCatalogRequestSequence || !isRequestContextCurrent(props, requestContext)) return undefined;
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
  const contextIsCurrent = isRequestContextCurrent(props, requestContext);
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
  if (isRequestContextCurrent(props, requestContext)) departments.value = result;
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
function selectTemplateMaintenanceRow(row: DocumentTemplateMaintenanceRow | DocumentTemplate) {
  const templateId = Number(row.id || 0);
  if (!Number.isInteger(templateId) || templateId <= 0) return;
  selectedTemplateId.value = templateId;
  const template = templates.value.find(item => item.id === templateId)
    || templateRows.value.find(item => item.id === templateId);
  hooks.onSelectTemplate.current?.(template);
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
    query: {...templateCenterQuery(route.query), templateId: String(templateId), templateCode}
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
    if (!componentMounted.value
      || sequence !== templateInfoLoadSequence
      || route.fullPath !== requestFullPath
      || !isRequestContextCurrent(props, requestContext)) return;
    templateInfoDialogMode.value = 'edit';
    templateInfoTarget.value = template;
    templateCreateError.value = '';
    selectTemplateMaintenanceRow(template);
    templateCreateDialogVisible.value = true;
  } catch (error) {
    if (componentMounted
      && sequence === templateInfoLoadSequence
      && route.fullPath === requestFullPath
      && isRequestContextCurrent(props, requestContext)) {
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
    if (componentMounted.value && requestSnapshot.sequence === templateInfoRequestSequence) {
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
    if (componentMounted.value && requestSnapshot.sequence === templateInfoRequestSequence) {
      templateCreating.value = false;
    }
  }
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
    if (selectedTemplateId.value === saved.id) hooks.onStatusSaved.current?.(saved);
    ElMessage.success(payload.enabled ? '模板已启用' : '模板已停用');
  } catch (error) {
    serviceError.value = errorText(error, '模板状态更新失败');
  } finally {
    statusChangingTemplateIds.value = statusChangingTemplateIds.value.filter(id => id !== template.id);
  }
}
function invalidateTemplateInfo() {
  templateInfoLoadSequence += 1;
  templateInfoRequestSequence += 1;
}
function resetTemplateInfo() {
  templateInfoLoadingId.value = undefined;
  templateInfoTarget.value = undefined;
  templateCreateDialogVisible.value = false;
  templateCreating.value = false;
  templateCreateError.value = '';
}
function disposeTemplateCatalog() {
  templateCatalogRequestSequence += 1;
  templatePageRequestSequence += 1;
}
  return {templates, templateRows, templateTotal, templatePageNum, templatePageSize, templateFilterMode, templateFilterKey,
    selectedTemplateIds, statusChangingTemplateIds, departments, templateKeyword, templateCreateDialogVisible, templateCreating,
    templateCreateError, templateInfoDialogMode, templateInfoTarget, templateInfoLoadingId, publishedTemplates,
    templateMaintenanceRows, templateTypeOptions, templateCategoryFilters, templateDepartmentFilters, 
    currentTemplateMaintenanceQuery, loadTemplates, requestDepartments, loadDepartments, handleTemplateMaintenanceQuery,
    selectTemplateMaintenanceRow, openTemplateDesigner, startNewTemplate, openTemplateInfoEditor,
    createTemplateFromBasicInfo, updateTemplateBasicInfo, replaceTemplateInMemory, handleTemplateStatusChange,
    invalidateTemplateInfo, resetTemplateInfo, disposeTemplateCatalog};
}
