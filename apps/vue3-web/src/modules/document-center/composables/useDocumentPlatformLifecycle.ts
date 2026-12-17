import {computed, nextTick, onBeforeUnmount, onMounted, watch, type ComputedRef, type Ref} from 'vue';
import {onBeforeRouteLeave, onBeforeRouteUpdate, type RouteLocationNormalizedLoaded} from 'vue-router';
import {ElMessageBox} from 'element-plus';
import {DocumentCenterApiError, getTemplate, type DocumentCenterContext} from '../document-center-api';
import {UNSAVED_DOCUMENT_MESSAGE, UNSAVED_TEMPLATE_MESSAGE, errorText, viewForPath, type PatientContext, type Props, type TemplateDesignerRouteSnapshot, type ViewKey} from './document-platform-shared';
import type {useTemplateCatalog} from './useTemplateCatalog';
import type {useTemplateDesigner} from './useTemplateDesigner';
import type {useDocumentEditor} from './useDocumentEditor';
import type {usePrintRender} from './usePrintRender';
import type {useTemplatePermissions} from './useTemplatePermissions';
import type {useEditorInsertions} from './useEditorInsertions';
import type {useKnowledgeImport} from './useKnowledgeImport';
import type {useScoreImport} from './useScoreImport';
import type {usePatientImport} from './usePatientImport';

type PageDeps = {
  props: Props; route: RouteLocationNormalizedLoaded; context: ComputedRef<DocumentCenterContext>;
  patientContext: ComputedRef<PatientContext>; hasPatientContext: ComputedRef<boolean>;
  activeView: Ref<ViewKey>; setView: (value: ViewKey) => void;
  templateDesignerActive: ComputedRef<boolean>;
  isLoading: Ref<boolean>; serviceError: Ref<string>;
  selectedTemplateId: Ref<number | undefined>; componentMounted: Ref<boolean>;
};
type Deps = {
  page: PageDeps;
  catalog: ReturnType<typeof useTemplateCatalog>;
  designer: ReturnType<typeof useTemplateDesigner>;
  document: ReturnType<typeof useDocumentEditor>;
  print: ReturnType<typeof usePrintRender>;
  permissions: ReturnType<typeof useTemplatePermissions>;
  insertions: ReturnType<typeof useEditorInsertions>;
  knowledge: ReturnType<typeof useKnowledgeImport>;
  score: ReturnType<typeof useScoreImport>;
  patient: ReturnType<typeof usePatientImport>;
};

export function useDocumentPlatformLifecycle(deps: Deps) {
  const {props, route, hasPatientContext, activeView, templateDesignerActive,
    isLoading, serviceError, selectedTemplateId, componentMounted} = deps.page;
  const {departments, loadTemplates, requestDepartments, loadDepartments, invalidateTemplateInfo, resetTemplateInfo, disposeTemplateCatalog} = deps.catalog;
  const {templateDraft, templateDirty, templateEditor, templateVisualHost, scheduleTemplatePagination, synchronizeTemplatePrintCss,
    refreshTemplateDesignerPrintStyles, captureTemplateDesignerRouteSnapshot, templateDesignerRequestContext,
    templateDesignerRouteMatches, setTemplateDraft, confirmDiscardUnsavedTemplate, mountTemplateDesignerStyles,
    disposeTemplateDesigner, observeTemplateVisualHost} = deps.designer;
  const {documents, documentDraft, editor, editorShellHost, documentPageCount, isDirty, loadDocuments, scheduleDocumentPagination,
    refreshDocumentEditorPrintStyles, refreshDocumentEditorShell, createDocumentDraft, ensureEditorReady, selectDocument,
    selectedDocumentTemplate, mountDocumentEditorStyles, disposeDocumentEditor, observeEditorShellHost} = deps.document;
  const {loadRenderJobs, disposePrintRender} = deps.print;
  const {invalidateRoleRequests, roles, roleLoading, roleError, permissionError, permissionDrawerVisible} = deps.permissions;
  const {closeContextMenu, periodontalDrawerVisible, periodontalInsertTarget, handleContextMenuPointerDown, handleContextMenuKeydown} = deps.insertions;
  const {knowledgeDialogVisible, closeKnowledgeDialog, abortKnowledgeSearches, invalidateKnowledgeImport} = deps.knowledge;
  const {scoreDialogVisible, scoreLoading, cancelScoreImport, invalidateScoreImport} = deps.score;
  const {importDrawerVisible, importSourceKey, cancelPatientImportRequest, invalidatePatientImport} = deps.patient;
  const hasUnsavedChanges = computed(() => isDirty.value || (templateDesignerActive.value && templateDirty.value));
  let templateDesignerLoadSequence = 0;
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
watch(editorShellHost, () => { observeEditorShellHost(); });
watch(templateVisualHost, host => { observeTemplateVisualHost(host); });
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
  invalidateRoleRequests();
  invalidateTemplateInfo();
  roles.value = [];
  roleLoading.value = false;
  roleError.value = '';
  permissionError.value = '';
  permissionDrawerVisible.value = false;
  resetTemplateInfo();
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
  if (!value && importSourceKey.value) cancelPatientImportRequest();
});
watch(knowledgeDialogVisible, value => {
  if (!value) closeKnowledgeDialog();
});
watch(scoreDialogVisible, value => {
  if (!value && scoreLoading.value) cancelScoreImport();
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
  componentMounted.value = true;
  mountDocumentEditorStyles();
  mountTemplateDesignerStyles();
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
  cancelScoreImport();
  templateDesignerLoadSequence += 1;
  invalidateTemplateInfo();
  componentMounted.value = false;
  disposeTemplateCatalog();
  scoreDialogVisible.value = false;
  abortKnowledgeSearches();
  disposeDocumentEditor();
  disposeTemplateDesigner();
  disposePrintRender();
  document.removeEventListener('pointerdown', handleContextMenuPointerDown);
  document.removeEventListener('keydown', handleContextMenuKeydown);
  window.removeEventListener('beforeunload', handleBeforeUnload);
  window.removeEventListener('scroll', closeContextMenu, true);
  window.removeEventListener('resize', closeContextMenu);
  window.removeEventListener('resize', scheduleTemplatePagination);
  window.removeEventListener('resize', scheduleDocumentPagination);
});
  return {hasUnsavedChanges, loadAll, refreshAllWithConfirmation};
}
