<script setup lang="ts">
import {computed, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {EditorContent} from '@tiptap/vue-3';
import {EmisDrawer} from '@emis/ui-vue';
import {ElAlert, ElButton, ElCheckbox, ElCheckboxGroup, ElEmpty, ElInput, ElMessage, ElOption, ElSelect, ElSkeleton} from 'element-plus';
import {Back, Calendar, Check, Clock, Delete, Document, EditPen, Files, Grid, Lock, Plus, Printer, Refresh, Search, View} from '@element-plus/icons-vue';
import type {DocumentCenterContext, DocumentRenderOptions} from './document-center-api';
import './emr-editor.css';
import DocumentEditorToolbar from './DocumentEditorToolbar.vue';
import DocumentKnowledgeImportDialog from './DocumentKnowledgeImportDialog.vue';
import DocumentReadonlyView from './DocumentReadonlyView.vue';
import DocumentScoreImportDialog from './DocumentScoreImportDialog.vue';
import MenstrualHistoryDialog from './MenstrualHistoryDialog.vue';
import PeriodontalChartDrawer from './PeriodontalChartDrawer.vue';
import {renderPageTokens} from './document-rendering';
import DocumentTemplateMaintenanceLayout from './DocumentTemplateMaintenanceLayout.vue';
import DocumentTemplateCreateDialog from './DocumentTemplateCreateDialog.vue';
import {formatDate, paperLabel, permissionOptions, statusClass, statusLabel, templateRegionOptions, viewForPath, type PatientContext, type Props, type ViewKey} from './composables/document-platform-shared';
import {useTemplateCatalog, type TemplateCatalogHooks} from './composables/useTemplateCatalog';
import {useTemplateDesigner, type TemplateDesignerHooks} from './composables/useTemplateDesigner';
import {useDocumentEditor} from './composables/useDocumentEditor';
import {usePrintRender} from './composables/usePrintRender';
import {useTemplatePermissions} from './composables/useTemplatePermissions';
import {useEditorInsertions} from './composables/useEditorInsertions';
import {useKnowledgeImport} from './composables/useKnowledgeImport';
import {useScoreImport} from './composables/useScoreImport';
import {usePatientImport} from './composables/usePatientImport';
import {useDocumentPlatformLifecycle} from './composables/useDocumentPlatformLifecycle';
import StructuredFieldsPanel from './StructuredFieldsPanel.vue';
import TemplateFieldDesigner from './TemplateFieldDesigner.vue';
import WritingAssistPanel from './WritingAssistPanel.vue';
import DocumentVersionDrawer from './DocumentVersionDrawer.vue';
import {useStructuredDocument} from './composables/useStructuredDocument';
import DataElementPanel from './DataElementPanel.vue';
import DocumentOutlinePanel from './DocumentOutlinePanel.vue';
import EmrCommandBar from './EmrCommandBar.vue';
import FieldJsonDialog from './FieldJsonDialog.vue';
import FieldPopover from './FieldPopover.vue';
import type {DocumentFieldDef} from './document-schema';
import type {DocumentFieldOption} from './document-center-api';

const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const context = computed<DocumentCenterContext>(() => ({apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken}));
const patientContext = computed<PatientContext>(() => {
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
const activeView = ref<ViewKey>(props.templateDesignerOnly ? 'template-designer' : viewForPath(route.path));
const templateDesignerActive = computed(() => props.templateDesignerOnly || activeView.value === 'template-designer');
const selectedTemplateId = ref<number>();
const isLoading = ref(false);
const isSaving = ref(false);
const serviceError = ref('');
const componentMounted = ref(false);
function setView(value: ViewKey) { activeView.value = value; }

const catalogHooks: TemplateCatalogHooks = {onSelectTemplate: {}, onStatusSaved: {}};
const catalog = useTemplateCatalog({context, props, route, router, serviceError, isLoading, selectedTemplateId, componentMounted, hooks: catalogHooks});
const designerHooks: TemplateDesignerHooks = {onDraftLoaded: {}, insertion: {}};
const designer = useTemplateDesigner({
  props, route, router, departments: catalog.departments, selectedTemplateId, serviceError, isSaving,
  componentMounted, templateDesignerActive, patientContext, hooks: designerHooks
});
const permissions = useTemplatePermissions({
  context, props, selectedTemplateId, templates: catalog.templates, templateDraft: designer.templateDraft
});
catalogHooks.onSelectTemplate.current = template => {
  permissions.templatePermissions.value = (template?.permissions || []).map(permission => ({...permission}));
};
catalogHooks.onStatusSaved.current = template => designer.setTemplateDraft(template);
designerHooks.onDraftLoaded.current = template => {
  permissions.templatePermissions.value = (template.permissions || []).map(permission => ({...permission}));
  if (permissions.permissionRoleId.value) permissions.selectPermissionRole(permissions.permissionRoleId.value);
};
const documentEditor = useDocumentEditor({
  context, props, patientContext, templates: catalog.templates, activeView, setView,
  serviceError, isLoading, isSaving, templatePageGapPx: designer.templatePageGapPx
});
const insertions = useEditorInsertions({
  editor: documentEditor.editor, templateEditor: designer.templateEditor, templateEditorRevision: designer.templateEditorRevision,
  documentDraft: documentEditor.documentDraft, isDirty: documentEditor.isDirty, templateDesignerRegion: designer.templateDesignerRegion,
  scheduleDocumentPagination: documentEditor.scheduleDocumentPagination, scheduleTemplatePagination: designer.scheduleTemplatePagination,
  setTemplateRegionHtml: designer.setTemplateRegionHtml, synchronizeTemplatePrintCss: designer.synchronizeTemplatePrintCss
});
designerHooks.insertion.current = {
  finishTemplateInsertion: insertions.finishTemplateInsertion,
  insertTemplateImage: insertions.insertTemplateImage
};
const knowledge = useKnowledgeImport({
  context, props, editor: documentEditor.editor, templateEditor: designer.templateEditor,
  closeContextMenu: insertions.closeContextMenu, finishEditorInsertion: insertions.finishEditorInsertion,
  finishTemplateInsertion: insertions.finishTemplateInsertion
});
const score = useScoreImport({
  context, patientContext, documentDraft: documentEditor.documentDraft, editor: documentEditor.editor,
  templateEditor: designer.templateEditor, closeContextMenu: insertions.closeContextMenu,
  finishEditorInsertion: insertions.finishEditorInsertion, finishTemplateInsertion: insertions.finishTemplateInsertion,
  insertHtmlFragments: knowledge.insertHtmlFragments, isRequestContextCurrent: knowledge.isRequestContextCurrent
});
const patient = usePatientImport({
  context, props, patientContext, documentDraft: documentEditor.documentDraft, editor: documentEditor.editor,
  selectedDocumentId: documentEditor.selectedDocumentId, isDirty: documentEditor.isDirty, contextMenu: insertions.contextMenu,
  closeContextMenu: insertions.closeContextMenu, documentPositionIsEditable: insertions.documentPositionIsEditable,
  nextProtectedImportInstanceId: insertions.nextProtectedImportInstanceId
});
const print = usePrintRender({
  context, documents: documentEditor.documents, documentDraft: documentEditor.documentDraft, isDirty: documentEditor.isDirty,
  serviceError, setView, persistCurrentDocument: documentEditor.persistCurrentDocument,
  isPatientDocument: documentEditor.isPatientDocument, designer,
  saveTemplateDraft: () => designer.saveCurrentTemplate({updateRoute: false, showSuccess: false})
});
const structured = useStructuredDocument({
  context, documentDraft: documentEditor.documentDraft,
  selectedDocumentTemplate: documentEditor.selectedDocumentTemplate,
  selectedDocumentId: documentEditor.selectedDocumentId,
  isDirty: documentEditor.isDirty, isSaving,
  editor: documentEditor.editor,
  persistCurrentDocument: documentEditor.persistCurrentDocument,
  loadDocuments: documentEditor.loadDocuments,
  serviceError,
  onDocumentReplaced: () => documentEditor.mountEditor(documentEditor.documentDraft.contentHtml)
});
function insertFieldPlaceholder(placeholder: string) {
  designer.templateEditor.value?.chain().focus().insertContent(placeholder).run();
  designer.scheduleTemplatePagination();
}
const lifecycle = useDocumentPlatformLifecycle({
  page: {props, route, context, patientContext, hasPatientContext, activeView, setView, templateDesignerActive, isLoading, serviceError, selectedTemplateId, componentMounted},
  catalog, designer, document: documentEditor, print, permissions, insertions, knowledge, score, patient
});
const {refreshAllWithConfirmation} = lifecycle;
const {templates, templateTotal, templatePageNum, templatePageSize, templateFilterMode, templateFilterKey, selectedTemplateIds,
  statusChangingTemplateIds, departments, templateKeyword, templateCreateDialogVisible, templateCreating, templateCreateError,
  templateInfoDialogMode, templateInfoTarget, templateInfoLoadingId, publishedTemplates, templateMaintenanceRows,
  templateTypeOptions, templateCategoryFilters, templateDepartmentFilters, handleTemplateMaintenanceQuery, selectTemplateMaintenanceRow,
  openTemplateDesigner, startNewTemplate, openTemplateInfoEditor, createTemplateFromBasicInfo, updateTemplateBasicInfo,
  handleTemplateStatusChange} = catalog;
const {templatePublishing, templateDirty, templateEditor, templateEditorRevision, templateDesignerRegion, templateVisualHost,
  templateLogoInput, templateDesignerScopeId, templatePageCount, templatePaginationIssue, templateDraft, templatePaperLayout, templatePageNumbers,
  templatePaperStyle, templateHeaderPreviewHtml, templateFooterPreviewHtml, scheduleTemplatePagination, focusTemplateDesigner,
  setTemplateDraft, returnToTemplateCenter, setTemplateDesignerRegion, removeTemplateRegion, insertTemplateToken,
  chooseTemplateLogo, insertTemplateLogo, saveCurrentTemplate, publishCurrentTemplate} = designer;
const {normalizedPermissionMask, permissionDrawerVisible, permissionSaving, permissionError, roleLoading, roleError, roles,
  templatePermissions, permissionRoleId, permissionActions, permissionMaskPreview, permissionRoleOptions,
  missingPermissionRoles, roleLabel, selectPermissionRole, loadRoles, openPermissionDrawer, savePermissions, removePermission} = permissions;
const {documents, selectedDocumentId, documentKeyword, documentStatus, templateSwitching, readonlyDrawerVisible, readonlyLoading,
  readonlyDocument, editor, editorToolbarRevision, editorShellHtml, editorShellRevision, editorShellHost, editorContentTarget,
  documentEditorScopeId, documentPageCount, isDirty, documentDraft, readyDocuments, hasUnsavedDocument, editorCanMutate,
  selectedDocumentTemplate, draftDocumentLabel, readonlyTemplate, documentPaperLayout, documentPageNumbers, documentPaperStyle, documentTemplateOptions,
  documentHeaderPreviewHtml, documentFooterPreviewHtml, applyTemplateSelection, loadDocuments, scheduleDocumentPagination,
  startNewDocument, focusUnsavedDocument, focusDocumentEditorSurface, selectDocument, openReadonlyDocument, markDocumentDirty} = documentEditor;
const {contextMenu, contextMenuElement, periodontalDrawerVisible, periodontalInsertTarget, periodontalChartMode,
  menstrualHistoryDialogVisible, menstrualHistoryInsertTarget, insertDocumentDate, insertDocumentTextBox, insertDocumentCheckbox,
  insertDocumentRadio, insertDocumentImage, insertDocumentQrCode, insertDocumentBarcode, insertDocumentSignature,
  insertTemplateDate, insertTemplateTextBox, insertTemplateCheckbox, insertTemplateRadio, insertTemplateImage, insertTemplateQrCode,
  insertTemplateBarcode, insertTemplateSignature, insertDocumentTable, insertTemplateTable, insertDocumentTableFromContextMenu,
  openPeriodontalChart, openPeriodontalChartAtSelection, openPermanentDentitionChartAtSelection, openTemplatePeriodontalChart,
  openTemplatePermanentDentitionChart, insertPeriodontalChart, openMenstrualHistory, openMenstrualHistoryAtSelection,
  openTemplateMenstrualHistory, insertMenstrualHistory, openDocumentContextMenu, openDocumentKeyboardContextMenu,
  navigateContextMenu} = insertions;
const {knowledgeDialogVisible, knowledgeInsertTarget, surgeryKnowledgeLoading, diseaseKnowledgeLoading, surgeryKnowledgeError,
  diseaseKnowledgeError, surgeryKnowledgeItems, diseaseKnowledgeItems, cancelKnowledgeSearch, searchKnowledgeContents,
  openKnowledgeImport, insertKnowledgeContents} = knowledge;
const {scoreDialogVisible, scoreInsertTarget, scoreLoading, scoreError, scoreImportRecords, openScoreImport,
  insertScoreRecords, insertDocumentNrsFace} = score;
const {importDrawerVisible, importLoading, importError, importKind, importItems, selectedImportIds, importDrawerTitle,
  openPatientImport, insertSelectedPatientData} = patient;
const {renderJobs, isRendering, pdfUrl, previewJobId, previewJob, loadRenderJobs, saveCurrentDocument, renderCurrentDocument,
  printCurrentDocument, printCurrentTemplate, previewPdf, printPdf} = print;

// --- EMR editor shell state ---
const leftTab = ref<'documents' | 'elements' | 'outline'>('documents');
const rightTab = ref<'fields' | 'qc' | 'phrases' | 'props'>('fields');
const leftOpen = ref(true);
const rightOpen = ref(true);
const editorZoom = ref(1);
const fieldJsonVisible = ref(false);
const fieldPopover = ref<{
  field: DocumentFieldDef;
  anchor: {left: number; top: number; bottom: number};
  options: DocumentFieldOption[];
  searching: boolean;
} | null>(null);

async function refreshPopoverOptions(keyword = '') {
  const popover = fieldPopover.value;
  if (!popover) return;
  popover.searching = true;
  try {
    const options = await structured.searchFieldOptions(popover.field, keyword);
    if (fieldPopover.value?.field.key === popover.field.key) popover.options = options;
  } finally {
    if (fieldPopover.value) fieldPopover.value.searching = false;
  }
}
function openFieldPopover(field: DocumentFieldDef, anchor: {left: number; top: number; bottom: number}) {
  structured.activeFieldKey.value = field.key;
  fieldPopover.value = {field, anchor, options: structured.localOptions(field), searching: false};
  void refreshPopoverOptions();
}
function onEditorFieldClick(event: MouseEvent) {
  const target = (event.target as Element | null)?.closest?.('[data-field-key]') as HTMLElement | null;
  if (!target || !target.closest('.ProseMirror')) return;
  const key = target.getAttribute('data-field-key') || '';
  const field = structured.fieldByKey(key);
  if (!field) return;
  structured.focusField(key);
  const rect = target.getBoundingClientRect();
  openFieldPopover(field, {left: rect.left, top: rect.top, bottom: rect.bottom});
}
function onPopoverUpdate(value: unknown) {
  if (!fieldPopover.value) return;
  structured.setFieldValue(fieldPopover.value.field.key, value);
}
function locateOutline(position: number) {
  editor.value?.chain().focus().setTextSelection(position).scrollIntoView().run();
}
function applyFieldJson(text: string) {
  try {
    const result = structured.importFieldValuesJson(text);
    fieldJsonVisible.value = false;
    ElMessage.success(`已应用 ${result.applied} 个数据元${result.unknownKeys.length ? `，忽略未知 key：${result.unknownKeys.join('、')}` : ''}`);
  } catch (error) {
    ElMessage.warning(error instanceof Error ? error.message : 'JSON 应用失败');
  }
}
function printWithOptions(options: DocumentRenderOptions) {
  void printCurrentDocument(options);
}
const editorGridStyle = computed(() => ({
  gridTemplateColumns: `${leftOpen.value ? '248px' : '0px'} minmax(420px, 1fr) ${rightOpen.value ? '292px' : '0px'}`
}));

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
      <section v-else-if="activeView === 'editor'" class="platform-view editor-view emr-shell" :style="editorGridStyle">
        <aside v-show="leftOpen" class="editor-left-panel">
          <nav class="emr-tabbar" aria-label="左侧面板">
            <button type="button" :class="{active: leftTab === 'documents'}" @click="leftTab = 'documents'">文书</button>
            <button type="button" :class="{active: leftTab === 'elements'}" @click="leftTab = 'elements'">数据元{{ structured.fields.value.length ? ` ${structured.filledCount.value}/${structured.fields.value.length}` : '' }}</button>
            <button type="button" :class="{active: leftTab === 'outline'}" @click="leftTab = 'outline'">大纲</button>
          </nav>
          <template v-if="leftTab === 'documents'">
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
          </template>
          <DataElementPanel
            v-else-if="leftTab === 'elements'"
            :fields="structured.fields.value"
            :sections="structured.sections.value"
            :model-value="structured.fieldValues.value"
            :readonly="structured.locked.value"
            :active-key="structured.activeFieldKey.value"
            @insert="structured.insertField"
            @focus="structured.focusField"
          />
          <DocumentOutlinePanel v-else :editor="editor" :revision="editorToolbarRevision" @locate="locateOutline" />
        </aside>
        <section class="editor-canvas-panel">
          <EmrCommandBar
            :title="documentDraft.title || draftDocumentLabel"
            :status-label="statusLabel(documentDraft.status || 'DRAFT')"
            :is-dirty="isDirty"
            :is-saving="isSaving"
            :is-rendering="isRendering"
            :autosave-text="structured.autosaveText.value"
            :locked="structured.locked.value"
            :can-sign="structured.canSign.value"
            :signing="structured.signing.value"
            :revising="structured.revising.value"
            :version="documentDraft.version"
            :zoom="editorZoom"
            :left-open="leftOpen"
            :right-open="rightOpen"
            @save="saveCurrentDocument"
            @sign="structured.signCurrentDocument"
            @revise="structured.reviseCurrentDocument"
            @void="structured.voidCurrentDocument"
            @copy="structured.copyAsNewDocument"
            @versions="structured.versionDrawerVisible.value = true"
            @json="fieldJsonVisible = true"
            @print="printWithOptions"
            @update:zoom="editorZoom = $event"
            @toggle-left="leftOpen = !leftOpen"
            @toggle-right="rightOpen = !rightOpen"
          />
          <DocumentEditorToolbar
            :editor="editor"
            :revision="editorToolbarRevision"
            :can-mutate="editorCanMutate"
            :is-dirty="isDirty"
            :is-saving="isSaving"
            :is-rendering="isRendering"
            :can-save="Boolean(documentDraft.templateId)"
            :can-render="Boolean(documentDraft.templateId)"
            :show-actions="false"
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
          <div class="editor-host" @contextmenu="openDocumentContextMenu" @keydown="openDocumentKeyboardContextMenu" @click="onEditorFieldClick">
            <div class="document-editor-stage" :style="{zoom: editorZoom}">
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
        <aside v-show="rightOpen" class="editor-inspector">
          <nav class="emr-tabbar" aria-label="右侧面板">
            <button type="button" :class="{active: rightTab === 'fields'}" @click="rightTab = 'fields'">字段</button>
            <button type="button" :class="{active: rightTab === 'qc'}" @click="rightTab = 'qc'">质控{{ structured.qc.value.missing.length + structured.qc.value.invalid.length ? ` ${structured.qc.value.missing.length + structured.qc.value.invalid.length}` : '' }}</button>
            <button type="button" :class="{active: rightTab === 'phrases'}" @click="rightTab = 'phrases'">短语</button>
            <button type="button" :class="{active: rightTab === 'props'}" @click="rightTab = 'props'">属性</button>
          </nav>
          <div v-if="rightTab === 'fields'" class="inspector-section">
            <div class="inspector-heading"><strong>结构化字段</strong><span>正文蓝字与此处双向同步</span></div>
            <StructuredFieldsPanel
              v-if="structured.fields.value.length"
              :fields="structured.fields.value"
              :sections="structured.sections.value"
              :model-value="structured.fieldValues.value"
              :option-sources="structured.optionSources.value"
              :readonly="structured.locked.value"
              @update:model-value="structured.onFieldValuesChange"
            />
            <ElEmpty v-else description="当前模板未定义结构化字段（表单式模板在此填写，段落式模板在正文蓝字处填写）" :image-size="56" />
          </div>
          <div v-else-if="rightTab === 'qc'" class="inspector-section">
            <WritingAssistPanel
              section="qc"
              :missing="structured.qc.value.missing"
              :invalid="structured.qc.value.invalid"
              :empty-placeholders="structured.emptyPlaceholders.value"
              :autosave-text="structured.autosaveText.value"
              :locked="structured.locked.value"
              :can-sign="structured.canSign.value"
              :signing="structured.signing.value"
              @insert-phrase="structured.insertPhrase"
              @focus-field="structured.focusField"
              @sign="structured.signCurrentDocument"
              @void="structured.voidCurrentDocument"
              @copy="structured.copyAsNewDocument"
              @versions="structured.versionDrawerVisible.value = true"
            />
          </div>
          <div v-else-if="rightTab === 'phrases'" class="inspector-section">
            <WritingAssistPanel
              section="phrases"
              :missing="[]"
              :invalid="[]"
              :locked="structured.locked.value"
              @insert-phrase="structured.insertPhrase"
              @focus-field="structured.focusField"
              @sign="structured.signCurrentDocument"
              @void="structured.voidCurrentDocument"
              @copy="structured.copyAsNewDocument"
              @versions="structured.versionDrawerVisible.value = true"
            />
          </div>
          <div v-else class="inspector-section">
            <div class="inspector-heading"><strong>文书属性</strong><span>保存到项目文书库</span></div>
            <label>文书标题<ElInput v-model="documentDraft.title" placeholder="例如：入院护理评估单" @update:model-value="markDocumentDirty" /></label>
            <label>患者姓名<ElInput v-model="documentDraft.patientName" placeholder="可选" @update:model-value="markDocumentDirty" /></label>
            <label>就诊号<ElInput v-model="documentDraft.visitNo" placeholder="可选" @update:model-value="markDocumentDirty" /></label>
            <label>使用模板<ElSelect :model-value="documentDraft.templateId" :loading="templateSwitching" :disabled="templateSwitching || isSaving || isRendering" placeholder="选择模板" @change="applyTemplateSelection"><ElOption v-for="template in documentTemplateOptions" :key="template.id" :label="template.name + ' v' + template.version" :value="template.id" /></ElSelect></label>
            <div class="inspector-note"><Lock /><span>模板变量由模板中心统一维护；临床端填写数据元（正文蓝字 / 字段面板）和新增正文。</span></div>
          </div>
        </aside>
        <FieldPopover
          v-if="fieldPopover"
          :field="fieldPopover.field"
          :value="structured.fieldValues.value[fieldPopover.field.key]"
          :options="fieldPopover.options"
          :anchor="fieldPopover.anchor"
          :readonly="structured.locked.value || Boolean(fieldPopover.field.readonly)"
          :searching="fieldPopover.searching"
          @update="onPopoverUpdate"
          @close="fieldPopover = null"
          @search="refreshPopoverOptions"
        />
        <FieldJsonDialog
          v-model="fieldJsonVisible"
          :json="structured.exportFieldValuesJson()"
          :readonly="structured.locked.value"
          @apply="applyFieldJson"
        />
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

        <TemplateFieldDesigner
          :model-value="templateDraft.protectedFields || []"
          @update:model-value="templateDraft.protectedFields = $event; templateDirty = true"
          @insert-placeholder="insertFieldPlaceholder"
        />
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

    <DocumentVersionDrawer v-model="structured.versionDrawerVisible.value" :context="context" :document-id="documentDraft.id" />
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

/* EMR modern shell overrides */
.editor-view { gap: 0; padding: 0; min-height: calc(100vh - 58px); background: var(--emr-bg); transition: grid-template-columns .18s ease; }
.editor-left-panel { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; border-right: 1px solid var(--emr-border); background: var(--emr-surface); }
.editor-left-panel > .el-input { width: calc(100% - 20px); margin: 10px; }
.editor-canvas-panel { display: flex; flex-direction: column; min-width: 0; border: 0; background: transparent; }
.editor-inspector { border: 0; border-left: 1px solid var(--emr-border); background: var(--emr-surface); }
.editor-host { flex: 1; background: var(--emr-bg); }
.document-paper { background: var(--emr-paper); }
.editor-template-shell { color: var(--emr-paper-text); }
@media (max-width: 980px) { .editor-view { grid-template-columns: minmax(0, 1fr) !important; } .editor-left-panel, .editor-inspector { display: none; } }
</style>
