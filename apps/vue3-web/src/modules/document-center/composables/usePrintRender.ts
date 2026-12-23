import {computed, ref, type ComputedRef, type Ref} from 'vue';
import {ElMessage, ElMessageBox} from 'element-plus';
import {getRenderJob, getRenderJobFile, isEndpointUnavailable, listRenderJobs, renderDocument, type DocumentCenterContext, type DocumentRecord, type DocumentRenderOptions, type RenderJob} from '../document-center-api';
import {renderPageTokens} from '../document-rendering';
import {DOCUMENT_FOOTER_HEIGHT_MM, DOCUMENT_HEADER_HEIGHT_MM} from '../template-paper-layout';
import {errorText, resolveTemplateFragment, type DocumentDraft, type ViewKey} from './document-platform-shared';
import type {useTemplateDesigner} from './useTemplateDesigner';

type Designer = Pick<ReturnType<typeof useTemplateDesigner>,
  'templateDraft' | 'syncTemplateVisualHtml' | 'synchronizeTemplatePrintCss' | 'templatePaperLayout' |
  'templateHeaderHeightMm' | 'templateFooterHeightMm' | 'templateSampleValues' | 'templateHeaderPreviewHtml' | 'templateFooterPreviewHtml'>;
type Deps = {
  context: ComputedRef<DocumentCenterContext>;
  documents: Ref<DocumentRecord[]>; documentDraft: DocumentDraft; isDirty: Ref<boolean>;
  serviceError: Ref<string>; setView: (value: ViewKey) => void;
  persistCurrentDocument: () => Promise<DocumentRecord | undefined>;
  isPatientDocument: () => boolean;
  designer: Designer;
};

export function usePrintRender(deps: Deps) {
  const {context, documents, documentDraft, isDirty, serviceError, setView, persistCurrentDocument, isPatientDocument} = deps;
  const {templateDraft, syncTemplateVisualHtml, synchronizeTemplatePrintCss, templatePaperLayout,
    templateHeaderHeightMm, templateFooterHeightMm, templateSampleValues, templateHeaderPreviewHtml, templateFooterPreviewHtml} = deps.designer;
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
async function performCurrentDocumentRender(options: DocumentRenderOptions = {}) {
  if (isRendering.value) return undefined;
  if (isDirty.value || !documentDraft.id) {
    const saved = await persistCurrentDocument();
    if (!saved) return undefined;
  }
  if (!documentDraft.id) return undefined;
  isRendering.value = true;
  serviceError.value = '';
  try {
    const job = await renderDocument(context.value, documentDraft.id, options);
    renderJobs.value = [job, ...renderJobs.value.filter(item => item.id !== job.id)];
    return await pollRenderJob(String(job.id));
  } catch (error) {
    if (options.mode === 'continuation' && isEndpointUnavailable(error)) throw error;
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
/** Print the current document; continuation = 续打新增内容 (server-side). */
async function printCurrentDocument(options: DocumentRenderOptions = {}) {
  const popup = openPrintWindow(`${documentDraft.title || '患者文书'} - ${options.mode === 'continuation' ? '续打' : '打印'}`);
  if (!popup) return;
  appendPrintLoading(popup, options.mode === 'continuation' ? '正在生成续打 PDF，请稍候...' : '正在生成 PDF，请稍候...');
  let job: RenderJob | undefined;
  try {
    job = await performCurrentDocumentRender(options);
  } catch (error) {
    popup.close();
    if (options.mode === 'continuation' && isEndpointUnavailable(error)) {
      try {
        await ElMessageBox.confirm(
          '后端续打接口尚未就绪（render mode=continuation）。是否改为全文打印？',
          '续打不可用', {type: 'warning', confirmButtonText: '全文打印', cancelButtonText: '取消'});
      } catch { return; }
      await printCurrentDocument({mode: 'full'});
      return;
    }
    serviceError.value = errorText(error, 'PDF 渲染失败');
    return;
  }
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
function disposePrintRender() {
  if (pdfObjectUrl.value) URL.revokeObjectURL(pdfObjectUrl.value);
}
  return {renderJobs, isRendering, pdfUrl, pdfObjectUrl, previewJobId, previewJob, loadRenderJobs,
    saveCurrentDocument, renderCurrentDocument, printCurrentDocument, printCurrentTemplate, previewPdf, printPdf, disposePrintRender};
}
