import {computed, ref, type ComputedRef, type Ref} from 'vue';
import {ElMessage, ElMessageBox} from 'element-plus';
import {getRenderJob, getRenderJobFile, listRenderJobs, renderDocument, saveDocument, type DocumentCenterContext, type DocumentRecord, type RenderJob} from '../document-center-api';
import {appendPrintLoading as appendSharedPrintLoading, openPrintWindow as openSharedPrintWindow, printPdfBlob} from '../print-pdf';
import {defaultFieldValues, structuredFieldsOf} from '../document-schema';
import {errorText, type DocumentDraft, type ViewKey} from './document-platform-shared';
import type {useTemplateDesigner} from './useTemplateDesigner';

type Designer = Pick<ReturnType<typeof useTemplateDesigner>,
  'templateDraft' | 'syncTemplateVisualHtml' | 'synchronizeTemplatePrintCss'>;
type Deps = {
  context: ComputedRef<DocumentCenterContext>;
  documents: Ref<DocumentRecord[]>; documentDraft: DocumentDraft; isDirty: Ref<boolean>;
  serviceError: Ref<string>; setView: (value: ViewKey) => void;
  persistCurrentDocument: () => Promise<DocumentRecord | undefined>;
  isPatientDocument: () => boolean;
  designer: Designer;
  saveTemplateDraft?: () => Promise<unknown>;
};

export function usePrintRender(deps: Deps) {
  const {context, documents, documentDraft, isDirty, serviceError, setView, persistCurrentDocument, isPatientDocument} = deps;
  const {templateDraft, syncTemplateVisualHtml, synchronizeTemplatePrintCss} = deps.designer;
const renderJobs = ref<RenderJob[]>([]);
const isRendering = ref(false);
const pdfUrl = ref('');
const pdfObjectUrl = ref('');
const previewJobId = ref<string>();
const previewJob = computed(() => renderJobs.value.find(job => String(job.id) === previewJobId.value));
async function loadRenderJobs() {
  try {
    const result = await listRenderJobs(context.value);
    renderJobs.value = result.rows;
  } catch (error) { serviceError.value = errorText(error, '渲染任务接口不可用'); }
}
function openPrintWindow(title: string) {
  const popup = openSharedPrintWindow(title);
  if (!popup) ElMessage.error('浏览器阻止了打印窗口，请允许弹出窗口后重试');
  return popup;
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
  appendSharedPrintLoading(popup);
  const job = await performCurrentDocumentRender();
  if (!job) { popup.close(); return; }
  try {
    const blob = await loadPdfPreview(job);
    if (popup.closed) return;
    popup.document.body.replaceChildren();
    printPdfBlob(popup, blob, `${documents.value.find(item => item.id === job.documentId)?.title || `文书 #${job.documentId}`} - 打印`);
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
async function printCurrentTemplate() {
  syncTemplateVisualHtml();
  synchronizeTemplatePrintCss();
  if (!templateDraft.bodyHtml.trim()) {
    ElMessage.warning('请先填写打印 HTML 模板');
    return;
  }
  if (!templateDraft.id) {
    ElMessage.warning('模板尚未保存，请先保存模板再试打。');
    return;
  }
  const popup = openPrintWindow(`${templateDraft.name.trim() || '未命名模板'} - 模板试打`);
  if (!popup) return;
  appendSharedPrintLoading(popup, '正在通过渲染服务生成试打 PDF（页码由服务端计算）...');
  try {
    // Trial print goes through the same backend render pipeline as clinical
    // documents, so header/footer page tokens are computed server-side.
    if (deps.saveTemplateDraft) await deps.saveTemplateDraft();
    const fields = structuredFieldsOf(templateDraft.protectedFields);
    const trial = await saveDocument(context.value, {
      templateId: templateDraft.id,
      templateVersion: templateDraft.version,
      title: `${templateDraft.name.trim() || '未命名模板'}（试打）`,
      contentHtml: '',
      fieldValues: defaultFieldValues(fields),
      status: 'DRAFT'
    });
    const job = await pollRenderJob(String((await renderDocument(context.value, trial.id)).id));
    const blob = await loadPdfPreview(job);
    if (popup.closed) return;
    printPdfBlob(popup, blob, `${templateDraft.name.trim() || '未命名模板'} - 模板试打`);
  } catch (error) {
    popup.close();
    serviceError.value = errorText(error, '模板试打失败');
  }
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
async function printPdf(job: RenderJob) {
  const popup = openPrintWindow(`文书 #${job.documentId} - 打印`);
  if (!popup) return;
  appendSharedPrintLoading(popup, '正在读取 PDF 文件...');
  try {
    const blob = await loadPdfPreview(job);
    if (popup.closed) return;
    popup.document.body.replaceChildren();
    printPdfBlob(popup, blob, `${documents.value.find(item => item.id === job.documentId)?.title || `文书 #${job.documentId}`} - 打印`);
  }
  catch (error) { popup.close(); serviceError.value = errorText(error, 'PDF 文件读取失败'); }
}
function disposePrintRender() {
  if (pdfObjectUrl.value) URL.revokeObjectURL(pdfObjectUrl.value);
}
  return {renderJobs, isRendering, pdfUrl, pdfObjectUrl, previewJobId, previewJob, loadRenderJobs,
    saveCurrentDocument, renderCurrentDocument, printCurrentTemplate, previewPdf, printPdf, disposePrintRender};
}
