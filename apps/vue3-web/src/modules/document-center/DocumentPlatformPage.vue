<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch} from 'vue';
import {useRoute} from 'vue-router';
import {Editor} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import {EditorContent} from '@tiptap/vue-3';
import type {AuthUser} from '@emis/shared-store';
import {ElAlert, ElButton, ElEmpty, ElInput, ElMessage, ElOption, ElSelect, ElSkeleton} from 'element-plus';
import {Check, Clock, Document, EditPen, Files, Lock, Plus, Printer, Refresh, Search, View} from '@element-plus/icons-vue';
import {
  DocumentCenterApiError, getDocument, getRenderJob, getRenderJobFile, listDocuments, listRenderJobs, listTemplates, publishTemplate,
  renderDocument, saveDocument, saveTemplate, updateTemplatePermissions,
  type DocumentCenterContext, type DocumentTemplatePermission, type DocumentRecord, type DocumentStatus,
  type DocumentTemplate, type PaperSize, type RenderJob, type TemplateStatus
} from './document-center-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null; embedded?: boolean};
type ViewKey = 'workspace' | 'editor' | 'templates' | 'rendering';
const props = defineProps<Props>();
const route = useRoute();
const context = computed<DocumentCenterContext>(() => ({apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken}));
const patientContext = computed(() => {
  const patientId = Number(route.query.patientId || 0);
  return {
    patientId: Number.isInteger(patientId) && patientId > 0 ? patientId : undefined,
    patientName: String(route.query.patientName || '').trim(),
    visitNo: String(route.query.vstCad || '').trim()
  };
});
const hasPatientContext = computed(() => Boolean(
  patientContext.value.patientId || patientContext.value.patientName || patientContext.value.visitNo
));
function viewForPath(path: string): ViewKey {
  if (path.endsWith('/templates')) return 'templates';
  if (path.endsWith('/print-jobs')) return 'rendering';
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
const pdfUrl = ref('');
const pdfObjectUrl = ref('');
const previewJobId = ref<string>();
const editor = ref<any>(null);
const editorHost = ref<HTMLElement>();
const isDirty = ref(false);
const documentDraft = reactive<Partial<DocumentRecord> & {templateId: number; contentHtml: string}>({templateId: 0, title: '', patientName: '', visitNo: '', contentHtml: ''});
const templateDraft = reactive<Partial<DocumentTemplate> & Pick<DocumentTemplate, 'code' | 'name' | 'paperSize' | 'orientation' | 'bodyHtml' | 'printCss'>>({code: '', name: '', paperSize: 'A4', orientation: 'PORTRAIT', bodyHtml: '', printCss: ''});
const permissionDraft = reactive<DocumentTemplatePermission>({roleId: 0, permissionMask: '0000000'});
const publishedTemplates = computed(() => templates.value.filter(item => item.status === 'PUBLISHED').length);
const readyDocuments = computed(() => documents.value.filter(item => item.status === 'FINAL').length);
const previewJob = computed(() => renderJobs.value.find(job => String(job.id) === previewJobId.value));
function errorText(error: unknown, fallback: string) { return error instanceof DocumentCenterApiError ? error.message : error instanceof Error ? error.message : fallback; }
function statusLabel(status: TemplateStatus | DocumentStatus) { return {DRAFT: '草稿', PUBLISHED: '已发布', ARCHIVED: '已归档', FINAL: '已定稿', VOID: '已作废', RENDERING: '渲染中', READY: '可打印'}[status] || status; }
function statusClass(status: string) { return 'is-' + status.toLowerCase(); }
function paperLabel(size: PaperSize) { return {A3: 'A3', A4: 'A4', LABEL: '标签纸'}[size]; }
function formatDate(value?: string) { return value ? value.replace('T', ' ').slice(0, 16) : '未记录'; }
function setView(value: ViewKey) { activeView.value = value; }
function applyTemplateSelection(value: number) {
  documentDraft.templateId = value;
  const item = templates.value.find(template => template.id === value);
  if (item) { documentDraft.templateCode = item.code; documentDraft.templateVersion = item.version; }
}
async function loadTemplates() {
  try {
    const result = await listTemplates(context.value, {keyword: templateKeyword.value, status: templateStatus.value || undefined});
    templates.value = result.rows;
    if (!selectedTemplateId.value && result.rows[0]) setTemplateDraft(result.rows[0]);
  } catch (error) { serviceError.value = errorText(error, '模板中心接口不可用'); }
}
async function loadDocuments() {
  try {
    const result = await listDocuments(context.value, {
      keyword: hasPatientContext.value ? undefined : documentKeyword.value,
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
  if (!hasPatientContext.value || route.query.mode !== 'edit') return;
  if (documents.value[0]) {
    await selectDocument(documents.value[0]);
    return;
  }
  await startNewDocument();
}
function setTemplateDraft(template: DocumentTemplate) {
  selectedTemplateId.value = template.id;
  Object.assign(templateDraft, {id: template.id, code: template.code, name: template.name, description: template.description, paperSize: template.paperSize, orientation: template.orientation, bodyHtml: template.bodyHtml, printCss: template.printCss});
  Object.assign(permissionDraft, template.permissions[0] || {roleId: 0, permissionMask: '0000000'});
}
function startNewTemplate() {
  selectedTemplateId.value = undefined;
  Object.assign(templateDraft, {id: undefined, code: '', name: '', description: '', paperSize: 'A4', orientation: 'PORTRAIT', bodyHtml: '<h1>{{document.title}}</h1><p>{{document.content}}</p>', printCss: '@page { size: A4 portrait; margin: 16mm; }'});
  Object.assign(permissionDraft, {roleId: 0, permissionMask: '0000000'});
  setView('templates');
}
async function startNewDocument() {
  const template = templates.value.find(item => item.status === 'PUBLISHED');
  if (!template) { ElMessage.warning('请先在模板中心接入一个已发布模板。'); setView('templates'); return; }
  selectedDocumentId.value = undefined;
  Object.assign(documentDraft, {
    id: undefined,
    templateId: template.id,
    templateCode: template.code,
    templateVersion: template.version,
    title: '',
    patientId: patientContext.value.patientId,
    patientName: patientContext.value.patientName,
    visitNo: patientContext.value.visitNo,
    contentHtml: '<p></p>',
    status: 'DRAFT'
  });
  setView('editor'); isDirty.value = true; await nextTick(); mountEditor(documentDraft.contentHtml);
}
async function selectDocument(row: DocumentRecord) {
  selectedDocumentId.value = row.id; isLoading.value = true; serviceError.value = '';
  try { const detail = await getDocument(context.value, row.id); Object.assign(documentDraft, detail); setView('editor'); isDirty.value = false; await nextTick(); mountEditor(detail.contentHtml); }
  catch (error) { serviceError.value = errorText(error, '文书详情加载失败'); } finally { isLoading.value = false; }
}
function mountEditor(content: string) {
  editor.value?.destroy();
  editor.value = new Editor({element: editorHost.value, extensions: [StarterKit, Placeholder.configure({placeholder: '在这里编写文书内容，模板变量由模板中心定义。'})], content: content || '<p></p>', onUpdate: ({editor: instance}) => { documentDraft.contentHtml = instance.getHTML(); isDirty.value = true; }});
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
  if (!templateDraft.code?.trim() || !templateDraft.name?.trim()) { ElMessage.warning('请填写模板编码和模板名称。'); return; }
  isSaving.value = true; serviceError.value = '';
  try {
    const result = await saveTemplate(context.value, templateDraft);
    setTemplateDraft(result);
    if (permissionDraft.roleId > 0) await updateTemplatePermissions(context.value, result.id, [permissionDraft]);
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
async function savePermissions() {
  if (!selectedTemplateId.value) { ElMessage.warning('请先选择已保存的模板。'); return; }
  if (permissionDraft.roleId <= 0 || !/^[01]{4,64}$/.test(permissionDraft.permissionMask)) { ElMessage.warning('请输入有效的角色 ID 和 4 至 64 位权限掩码。'); return; }
  try { await updateTemplatePermissions(context.value, selectedTemplateId.value, [permissionDraft]); ElMessage.success('模板权限已保存'); }
  catch (error) { serviceError.value = errorText(error, '模板权限保存失败'); }
}
async function loadPdfPreview(job: RenderJob) {
  if (!job.hasOutput) throw new Error(job.errorMessage || 'PDF 产物尚未生成');
  const blob = await getRenderJobFile(context.value, job.id);
  if (pdfObjectUrl.value) URL.revokeObjectURL(pdfObjectUrl.value);
  pdfObjectUrl.value = URL.createObjectURL(blob);
  pdfUrl.value = pdfObjectUrl.value;
  previewJobId.value = String(job.id);
}
async function previewPdf(job: RenderJob) {
  try { await loadPdfPreview(job); }
  catch (error) { serviceError.value = errorText(error, 'PDF 文件读取失败'); }
}
async function openPdf(job: RenderJob) {
  const popup = window.open('about:blank', '_blank');
  if (popup) popup.opener = null;
  try {
    await loadPdfPreview(job);
    if (popup && pdfUrl.value) popup.location.replace(pdfUrl.value);
    else if (pdfUrl.value) window.open(pdfUrl.value, '_blank', 'noopener,noreferrer');
  }
  catch (error) { popup?.close(); serviceError.value = errorText(error, 'PDF 文件读取失败'); }
}
watch(() => [props.projectId, props.accessToken], () => void loadAll());
watch(() => [route.query.patientId, route.query.patientName, route.query.vstCad, route.query.mode], () => void loadAll());
watch(() => route.path, path => { activeView.value = viewForPath(path); });
watch(() => activeView.value, value => {
  if (value === 'editor' && !editor.value) void nextTick(() => mountEditor(documentDraft.contentHtml));
  if (value === 'rendering') void loadRenderJobs();
});
onMounted(() => void loadAll());
onBeforeUnmount(() => { editor.value?.destroy(); if (pdfObjectUrl.value) URL.revokeObjectURL(pdfObjectUrl.value); });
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
      <header class="document-platform-toolbar"><div class="toolbar-context"><span class="toolbar-kicker">DOCUMENT CENTER</span><strong>{{ activeView === 'templates' ? '模板中心' : activeView === 'rendering' ? '渲染与归档' : activeView === 'editor' ? '文书编辑' : '文书工作台' }}</strong></div><div class="toolbar-actions"><ElButton text :icon="Refresh" :loading="isLoading" @click="loadAll">刷新</ElButton><ElButton type="primary" :icon="Plus" @click="startNewDocument">新建文书</ElButton></div></header>
      <ElAlert v-if="serviceError" class="document-platform-alert" type="warning" :closable="false" show-icon :title="serviceError" />
      <ElSkeleton v-if="isLoading && !templates.length && !documents.length" class="document-platform-skeleton" :rows="8" animated />
      <section v-else-if="activeView === 'workspace'" class="platform-view workspace-view"><div class="summary-strip"><div><span>模板总数</span><strong>{{ templates.length }}</strong><small>项目级模板</small></div><div><span>已发布模板</span><strong>{{ publishedTemplates }}</strong><small>可用于新建文书</small></div><div><span>近期文书</span><strong>{{ documents.length }}</strong><small>按项目隔离</small></div><div><span>可打印文书</span><strong>{{ readyDocuments }}</strong><small>已有 PDF 产物</small></div></div><div class="workspace-grid"><section class="platform-panel"><div class="panel-heading"><div><h2>最近文书</h2><span>编辑、渲染和归档都由文书服务记录。</span></div><ElButton text @click="setView('editor')">进入编辑器</ElButton></div><ElEmpty v-if="!documents.length" description="文书服务尚未返回记录" /><div v-else class="document-list"><button v-for="row in documents.slice(0, 8)" :key="row.id" class="document-row" type="button" @click="selectDocument(row)"><span class="document-row-icon"><Document /></span><span class="document-row-copy"><strong>{{ row.title || '未命名文书' }}</strong><small>{{ row.patientName || '未关联患者' }} · {{ row.templateCode }} · {{ formatDate(row.updatedAt) }}</small></span><span class="status-badge" :class="statusClass(row.status)">{{ statusLabel(row.status) }}</span></button></div></section><section class="platform-panel"><div class="panel-heading"><div><h2>模板目录</h2><span>独立维护打印 HTML 与 CSS。</span></div><ElButton text @click="setView('templates')">管理模板</ElButton></div><ElEmpty v-if="!templates.length" description="模板服务尚未返回模板" /><div v-else class="template-list"><button v-for="template in templates.slice(0, 6)" :key="template.id" type="button" class="template-row" @click="setTemplateDraft(template); setView('templates')"><span><strong>{{ template.name }}</strong><small>{{ template.code }} · {{ paperLabel(template.paperSize) }}</small></span><span class="status-badge" :class="statusClass(template.status)">{{ statusLabel(template.status) }}</span></button></div></section></div></section>
      <section v-else-if="activeView === 'editor'" class="platform-view editor-view"><aside class="editor-document-list"><div class="section-toolbar"><strong>文书列表</strong><ElButton text :icon="Plus" aria-label="新建文书" title="新建文书" @click="startNewDocument" /></div><ElInput v-model="documentKeyword" clearable placeholder="搜索文书" :prefix-icon="Search" @keyup.enter="loadDocuments" /><div class="editor-list-scroll"><ElEmpty v-if="!documents.length" description="暂无文书记录" /><button v-for="row in documents" :key="row.id" type="button" class="editor-document-row" :class="{active: selectedDocumentId === row.id}" @click="selectDocument(row)"><strong>{{ row.title || '未命名文书' }}</strong><span>{{ row.patientName || '未关联患者' }}</span><small>{{ formatDate(row.updatedAt) }}</small></button></div></aside><section class="editor-canvas-panel"><div class="editor-toolbar"><div class="editor-toolbar-group"><ElButton text :class="{pressed: editor?.isActive('bold')}" @click="toggleMark('bold')"><b>B</b></ElButton><ElButton text :class="{pressed: editor?.isActive('italic')}" @click="toggleMark('italic')"><i>I</i></ElButton><ElButton text @click="toggleMark('bulletList')">列表</ElButton><ElButton text @click="toggleMark('orderedList')">编号</ElButton></div><div class="editor-toolbar-group"><span v-if="isDirty" class="dirty-indicator">未保存</span><ElButton type="primary" :loading="isSaving" :disabled="!documentDraft.templateId" @click="saveCurrentDocument">保存草稿</ElButton><ElButton :loading="isRendering" :disabled="!documentDraft.id" @click="renderCurrentDocument">生成 PDF</ElButton></div></div><div ref="editorHost" class="editor-host"><EditorContent v-if="editor" :editor="editor" /></div></section><aside class="editor-inspector"><div class="inspector-section"><div class="inspector-heading"><strong>文书属性</strong><span>保存到项目文书库</span></div><label>文书标题<ElInput v-model="documentDraft.title" placeholder="例如：入院护理评估单" /></label><label>患者姓名<ElInput v-model="documentDraft.patientName" placeholder="可选" /></label><label>就诊号<ElInput v-model="documentDraft.visitNo" placeholder="可选" /></label><label>使用模板<ElSelect v-model="documentDraft.templateId" placeholder="选择模板" @change="applyTemplateSelection"><ElOption v-for="template in templates" :key="template.id" :label="template.name + ' v' + template.version" :value="template.id" /></ElSelect></label></div><div class="inspector-section"><div class="inspector-heading"><strong>插入变量</strong><span>由模板契约定义</span></div><div class="token-grid"><button v-for="token in ['patient.name', 'patient.visitNo', 'document.title', 'document.date', 'doctor.name']" :key="token" type="button" @click="insertToken(token)">{{ token }}</button></div></div><div class="inspector-section inspector-note"><Lock /><span>正文保存为编辑模型；打印时由渲染服务套用模板 CSS，浏览器不执行 window.print。</span></div></aside></section>
      <section v-else-if="activeView === 'templates'" class="platform-view template-view"><div class="template-center-toolbar"><div class="template-filters"><ElInput v-model="templateKeyword" clearable placeholder="搜索模板名称或编码" :prefix-icon="Search" @keyup.enter="loadTemplates" /><ElSelect v-model="templateStatus" clearable placeholder="全部状态" @change="loadTemplates"><ElOption label="草稿" value="DRAFT" /><ElOption label="已发布" value="PUBLISHED" /><ElOption label="已归档" value="ARCHIVED" /></ElSelect></div><ElButton :icon="Plus" @click="startNewTemplate">新建模板</ElButton></div><div class="template-center-grid"><section class="template-catalog"><div class="catalog-heading"><strong>模板目录</strong><span>{{ templates.length }} 个模板</span></div><ElEmpty v-if="!templates.length" description="模板接口未返回数据" /><button v-for="template in templates" :key="template.id" type="button" class="catalog-item" :class="{active: selectedTemplateId === template.id}" @click="setTemplateDraft(template)"><span><strong>{{ template.name }}</strong><small>{{ template.code }} · v{{ template.version }}</small></span><span class="status-badge" :class="statusClass(template.status)">{{ statusLabel(template.status) }}</span></button></section><section class="template-detail"><div class="detail-toolbar"><div><strong>{{ templateDraft.name || '新建模板' }}</strong><span>版本由后端保存并递增</span></div><div><ElButton :disabled="!selectedTemplateId" @click="publishCurrentTemplate">发布版本</ElButton><ElButton type="primary" :loading="isSaving" @click="saveCurrentTemplate">保存模板</ElButton></div></div><div class="template-form-grid"><label>模板编码<ElInput v-model="templateDraft.code" placeholder="例如 admission-assessment" /></label><label>模板名称<ElInput v-model="templateDraft.name" placeholder="例如 入院护理评估单" /></label><label>纸张<ElSelect v-model="templateDraft.paperSize"><ElOption label="A4" value="A4" /><ElOption label="A3" value="A3" /><ElOption label="标签纸" value="LABEL" /></ElSelect></label><label>方向<ElSelect v-model="templateDraft.orientation"><ElOption label="纵向" value="PORTRAIT" /><ElOption label="横向" value="LANDSCAPE" /></ElSelect></label></div><div class="template-code-grid"><label><span>打印 HTML 模板</span><textarea v-model="templateDraft.bodyHtml" spellcheck="false" placeholder="由模板中心维护独立 HTML"></textarea></label><label><span>打印 CSS</span><textarea v-model="templateDraft.printCss" spellcheck="false" placeholder="@page { size: A4 portrait; }"></textarea></label></div><div class="permission-section"><div class="inspector-heading"><strong>模板权限</strong><span>服务端按项目和角色校验</span></div><label>角色 ID<ElInput v-model.number="permissionDraft.roleId" type="number" min="1" placeholder="输入真实项目角色 ID" /></label><label>权限掩码<ElInput v-model="permissionDraft.permissionMask" placeholder="例如 1110000" /></label><ElButton text @click="savePermissions">保存权限</ElButton></div></section></div></section>
      <section v-else class="platform-view rendering-view"><div class="rendering-toolbar"><div><strong>渲染与归档</strong><span>Go 渲染服务负责生成 PDF；浏览器只预览和打开打印。</span></div><ElButton :icon="Refresh" @click="loadRenderJobs">刷新任务</ElButton></div><div class="rendering-grid"><section class="rendering-jobs"><ElEmpty v-if="!renderJobs.length" description="暂无渲染任务" /><div v-for="job in renderJobs" :key="job.id" class="render-job-row" :class="{active: previewJobId === String(job.id)}" @click="void previewPdf(job)"><span class="job-icon"><Check v-if="job.status === 'SUCCEEDED'" /><Clock v-else /></span><span><strong>文书 #{{ job.documentId }}</strong><small>{{ formatDate(job.createdAt) }} · {{ job.status === 'SUCCEEDED' ? 'PDF 已生成' : job.status === 'FAILED' ? job.errorMessage : '等待渲染服务处理' }}</small></span><ElButton v-if="job.hasOutput" text @click.stop="openPdf(job)">打开 PDF</ElButton></div></section><section class="pdf-preview-panel"><div class="panel-heading"><div><h2>PDF 预览</h2><span>预览文件来自渲染服务</span></div><ElButton v-if="previewJob" type="primary" :icon="Printer" @click="openPdf(previewJob)">打开打印</ElButton></div><iframe v-if="pdfUrl" :src="pdfUrl" title="文书 PDF 预览"></iframe><ElEmpty v-else description="选择一个已完成的渲染任务查看 PDF" /></section></div></section>
    </main>
  </section>
</template>

<style scoped>
.document-platform-page { display: grid; min-height: 100%; grid-template-columns: 218px minmax(0, 1fr); color: #1e2a36; background: #f4f6f8; }.document-platform-sidebar { display: flex; min-width: 0; flex-direction: column; border-right: 1px solid #dfe5ea; background: #fbfcfd; }.document-platform-brand { display: flex; align-items: center; gap: 10px; min-height: 68px; padding: 0 18px; border-bottom: 1px solid #e5eaee; }.brand-mark { display: grid; width: 30px; height: 30px; place-items: center; color: #fff; background: #1779ad; border-radius: 6px; }.brand-mark svg { width: 17px; }.document-platform-brand strong, .document-platform-brand small { display: block; }.document-platform-brand small { margin-top: 3px; color: #78909c; font-size: 10px; letter-spacing: .04em; }.document-platform-nav { display: grid; gap: 3px; padding: 16px 10px; }.document-platform-nav button { display: flex; align-items: center; gap: 10px; min-height: 38px; padding: 0 12px; border: 0; color: #526271; background: transparent; cursor: pointer; text-align: left; font: inherit; font-size: 13px; }.document-platform-nav button svg { width: 16px; }.document-platform-nav button:hover { color: #1b6f98; background: #edf5f8; }.document-platform-nav button.active { color: #126a91; background: #e5f1f5; font-weight: 650; }.document-platform-sidebar-footer { display: flex; align-items: center; gap: 7px; margin-top: auto; padding: 16px; border-top: 1px solid #e5eaee; color: #83919c; font-size: 11px; }.service-dot { width: 7px; height: 7px; border-radius: 50%; background: #cf923e; }.service-dot.online { background: #4d9b78; }
.document-platform-page.embedded { grid-template-columns: minmax(0, 1fr); }
.document-platform-main { min-width: 0; min-height: 100%; overflow: auto; }.document-platform-toolbar { display: flex; min-height: 68px; align-items: center; justify-content: space-between; gap: 16px; padding: 0 24px; border-bottom: 1px solid #dfe5ea; background: #fff; }.toolbar-context { display: flex; align-items: baseline; gap: 11px; }.toolbar-kicker { color: #7d909d; font-size: 10px; letter-spacing: .1em; }.toolbar-context strong { font-size: 18px; font-weight: 650; }.toolbar-actions { display: flex; gap: 8px; }.document-platform-alert { margin: 14px 24px 0; }.document-platform-skeleton { margin: 22px 24px; }.platform-view { padding: 22px 24px 28px; }.summary-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border: 1px solid #dfe5ea; background: #fff; }.summary-strip > div { min-height: 108px; padding: 17px 18px; border-right: 1px solid #e5eaee; }.summary-strip > div:last-child { border-right: 0; }.summary-strip span, .summary-strip small { display: block; color: #71818d; font-size: 12px; }.summary-strip strong { display: block; margin: 10px 0 4px; color: #1b6f98; font-size: 25px; font-weight: 650; }.workspace-grid, .rendering-grid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(300px, .65fr); gap: 14px; margin-top: 18px; }.platform-panel, .editor-document-list, .editor-canvas-panel, .editor-inspector, .rendering-jobs, .pdf-preview-panel { min-width: 0; border: 1px solid #dfe5ea; background: #fff; }.panel-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 16px 18px 12px; border-bottom: 1px solid #e5eaee; }.panel-heading h2 { margin: 0; font-size: 15px; }.panel-heading span, .panel-heading > div > span { display: block; margin-top: 4px; color: #778894; font-size: 12px; }.document-list, .template-list { padding: 7px 10px; }.document-row, .template-row, .catalog-item { display: flex; width: 100%; align-items: center; gap: 10px; min-height: 58px; padding: 8px; border: 0; border-bottom: 1px solid #eef1f3; color: inherit; background: #fff; cursor: pointer; text-align: left; font: inherit; }.document-row:hover, .template-row:hover, .catalog-item:hover { background: #f7fafb; }.document-row-icon { display: grid; width: 28px; height: 28px; place-items: center; color: #1779ad; background: #edf5f8; border-radius: 4px; }.document-row-copy, .template-row > span:first-child, .catalog-item > span:first-child { min-width: 0; flex: 1; }.document-row-copy strong, .document-row-copy small, .template-row strong, .template-row small, .catalog-item strong, .catalog-item small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.document-row-copy strong, .template-row strong, .catalog-item strong { font-size: 13px; }.document-row-copy small, .template-row small, .catalog-item small { margin-top: 4px; color: #7b8b96; font-size: 11px; }.status-badge { flex: 0 0 auto; padding: 3px 6px; border: 1px solid #d7e0e5; color: #71818d; font-size: 11px; }.status-badge.is-published, .status-badge.is-ready, .status-badge.is-succeeded { border-color: #b7dbc6; color: #327d5a; background: #f1faf4; }.status-badge.is-draft, .status-badge.is-rendering, .status-badge.is-running { border-color: #ead1a9; color: #966b25; background: #fff9ec; }.status-badge.is-archived, .status-badge.is-failed { border-color: #e4c1c1; color: #a65d5d; background: #fff7f7; }
.editor-view { display: grid; min-height: calc(100vh - 68px); grid-template-columns: 218px minmax(420px, 1fr) 260px; gap: 14px; }.section-toolbar, .editor-toolbar, .detail-toolbar, .rendering-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; }.section-toolbar { min-height: 48px; padding: 0 12px; border-bottom: 1px solid #e5eaee; }.editor-document-list > .el-input { width: calc(100% - 20px); margin: 10px; }.editor-list-scroll { max-height: calc(100vh - 210px); overflow: auto; }.editor-document-row { display: block; width: 100%; padding: 11px 12px; border: 0; border-bottom: 1px solid #eef1f3; background: #fff; color: #364654; cursor: pointer; text-align: left; }.editor-document-row:hover { background: #f7fafb; }.editor-document-row.active { background: #eaf4f7; box-shadow: inset 3px 0 #1779ad; }.editor-document-row strong, .editor-document-row span, .editor-document-row small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.editor-document-row span, .editor-document-row small { margin-top: 4px; color: #7a8994; font-size: 11px; }.editor-toolbar { min-height: 48px; padding: 0 12px; border-bottom: 1px solid #e5eaee; }.editor-toolbar-group { display: flex; align-items: center; gap: 2px; }.editor-toolbar .pressed { color: #126a91; background: #eaf4f7; }.dirty-indicator { margin-right: 8px; color: #a36e25; font-size: 11px; }.editor-host { min-height: 600px; padding: 34px 44px 80px; background: #fff; }.editor-host :deep(.ProseMirror) { min-height: 520px; outline: none; color: #273845; font-family: Georgia, 'Times New Roman', serif; font-size: 15px; line-height: 1.75; }.editor-host :deep(.ProseMirror h1) { margin: 0 0 20px; font-size: 24px; }.editor-host :deep(.ProseMirror h2) { margin: 22px 0 10px; font-size: 19px; }.editor-host :deep(.ProseMirror ul), .editor-host :deep(.ProseMirror ol) { padding-left: 24px; }.editor-inspector { overflow: auto; }.inspector-section { padding: 16px; border-bottom: 1px solid #e5eaee; }.inspector-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 13px; }.inspector-heading span { color: #87949d; font-size: 11px; }.inspector-section label { display: grid; gap: 6px; margin-bottom: 12px; color: #556673; font-size: 12px; }.token-grid { display: flex; flex-wrap: wrap; gap: 6px; }.token-grid button { padding: 5px 7px; border: 1px solid #d8e2e7; color: #246b89; background: #f5fafb; cursor: pointer; font: inherit; font-size: 11px; }.inspector-note { display: flex; gap: 8px; color: #80909b; font-size: 11px; line-height: 1.55; }.inspector-note svg { width: 14px; flex: 0 0 auto; }
.template-center-toolbar, .rendering-toolbar { align-items: center; }.template-filters { display: flex; gap: 8px; width: min(560px, 100%); }.template-filters .el-input { flex: 1; }.template-center-grid { display: grid; min-height: 650px; grid-template-columns: 280px minmax(0, 1fr); border: 1px solid #dfe5ea; background: #fff; }.template-catalog { border-right: 1px solid #dfe5ea; }.catalog-heading { display: flex; justify-content: space-between; padding: 16px; border-bottom: 1px solid #e5eaee; }.catalog-heading span { color: #82919b; font-size: 11px; }.catalog-item { justify-content: space-between; }.catalog-item.active { color: #126a91; background: #eaf4f7; box-shadow: inset 3px 0 #1779ad; }.template-detail { min-width: 0; padding-bottom: 20px; }.detail-toolbar { padding: 15px 18px; border-bottom: 1px solid #e5eaee; }.detail-toolbar strong, .detail-toolbar span { display: block; }.detail-toolbar span { margin-top: 4px; color: #83919c; font-size: 11px; }.template-form-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; padding: 18px; }.template-form-grid label, .template-code-grid label { display: grid; gap: 6px; color: #566774; font-size: 12px; }.template-code-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 0 18px 18px; }.template-code-grid textarea { min-height: 260px; padding: 10px; border: 1px solid #d8e2e7; color: #334552; background: #fbfcfd; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.55; resize: vertical; }.permission-section { margin: 0 18px; padding-top: 16px; border-top: 1px solid #e5eaee; }.permission-option { display: inline-flex !important; grid-template-columns: none !important; align-items: center; gap: 6px; margin: 0 16px 10px 0 !important; color: #526572 !important; font-size: 12px !important; }.rendering-toolbar { padding-bottom: 16px; border-bottom: 1px solid #dfe5ea; }.rendering-toolbar strong, .rendering-toolbar span { display: block; }.rendering-toolbar span { margin-top: 4px; color: #7c8c96; font-size: 12px; }.render-job-row { display: flex; align-items: center; gap: 10px; min-height: 68px; padding: 10px 14px; border-bottom: 1px solid #eef1f3; background: #fff; color: #334552; cursor: pointer; }.render-job-row:hover, .render-job-row.active { background: #f5fafb; }.render-job-row > span:nth-child(2) { min-width: 0; flex: 1; }.render-job-row strong, .render-job-row small { display: block; }.render-job-row small { margin-top: 4px; color: #82919b; font-size: 11px; }.job-icon { display: grid; width: 26px; height: 26px; place-items: center; color: #327d5a; background: #f1faf4; border-radius: 4px; }.job-icon svg { width: 14px; }.pdf-preview-panel iframe { display: block; width: calc(100% - 28px); height: 650px; margin: 14px; border: 1px solid #dfe5ea; background: #eef2f4; }.pdf-preview-panel > .el-empty { min-height: 440px; }
@media (max-width: 1150px) { .editor-view { grid-template-columns: 190px minmax(360px, 1fr); }.editor-inspector { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(3, 1fr); }.inspector-section { border-right: 1px solid #e5eaee; } }
@media (max-width: 850px) { .document-platform-page { grid-template-columns: 1fr; }.document-platform-sidebar { border-right: 0; border-bottom: 1px solid #dfe5ea; }.document-platform-nav { display: flex; overflow-x: auto; padding: 8px; }.document-platform-sidebar-footer { display: none; }.summary-strip { grid-template-columns: repeat(2, 1fr); }.summary-strip > div:nth-child(2) { border-right: 0; }.summary-strip > div:nth-child(n + 3) { border-top: 1px solid #e5eaee; }.workspace-grid, .rendering-grid, .template-center-grid { grid-template-columns: 1fr; }.template-catalog { border-right: 0; border-bottom: 1px solid #dfe5ea; }.editor-view { display: block; min-height: auto; }.editor-document-list, .editor-canvas-panel { margin-bottom: 14px; }.editor-list-scroll { max-height: 260px; }.editor-inspector { display: block; }.editor-host { padding: 24px 20px 60px; }.template-form-grid { grid-template-columns: repeat(2, 1fr); }.template-code-grid { grid-template-columns: 1fr; }.template-center-toolbar { align-items: stretch; flex-direction: column; } }
@media (max-width: 560px) { .document-platform-toolbar, .platform-view { padding-right: 14px; padding-left: 14px; }.document-platform-toolbar { align-items: flex-start; flex-direction: column; padding-top: 12px; padding-bottom: 12px; }.toolbar-actions { width: 100%; }.toolbar-actions .el-button { flex: 1; }.summary-strip { grid-template-columns: 1fr; }.summary-strip > div { border-right: 0; border-bottom: 1px solid #e5eaee; }.summary-strip > div:last-child { border-bottom: 0; }.template-form-grid { grid-template-columns: 1fr; }.detail-toolbar { align-items: flex-start; flex-direction: column; }.detail-toolbar > div:last-child { width: 100%; }.detail-toolbar .el-button { width: 50%; }.pdf-preview-panel iframe { height: 480px; } }
</style>
