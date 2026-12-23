import {ElMessage, ElMessageBox} from 'element-plus';
import {appendPrintLoading, openPrintWindow, printPdfBlob} from '../document-center/print-pdf';
import type {NursingApiContext} from './nursing-api';

export type NursingPrintKind = 'assessment' | 'condition' | 'handover' | 'system-assessment';

export type NursingPrintResult = {
  documentId?: number | string;
  jobId?: number | string;
  status?: string;
  signaturePresent?: boolean;
  pollUrl?: string;
  fileUrl?: string;
  [key: string]: unknown;
};

export class NursingPrintError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errorCode = '',
    readonly data: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = 'NursingPrintError';
  }
}

const KIND_LABELS: Record<NursingPrintKind, string> = {
  assessment: '入院护理评估单',
  condition: '病情护理记录单',
  handover: '交接单',
  'system-assessment': '系统评估'
};

function baseUrl(context: NursingApiContext) {
  if (!context.projectId.trim()) throw new NursingPrintError('未配置项目 ID，无法打印护理文书', 400, 'PROJECT_REQUIRED');
  return `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(context.projectId)}/nursing-management`;
}

function headers(context: NursingApiContext, json = false) {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (json) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

async function requestJson<T>(context: NursingApiContext, url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {credentials: 'include', ...init, headers: {...headers(context, Boolean(init.body)), ...(init.headers || {})}});
  let payload: {code?: number | string; message?: string; msg?: string; errorCode?: string; data?: T} | undefined;
  try { payload = await response.json(); } catch { payload = undefined; }
  if (!response.ok || (payload?.code !== undefined && payload.code !== 200 && payload.code !== '200' && payload.code !== 'OK')) {
    const data = payload?.data && typeof payload.data === 'object' ? payload.data as Record<string, unknown> : {};
    throw new NursingPrintError(
      payload?.message || payload?.msg || `护理打印请求失败（HTTP ${response.status}）`,
      response.status,
      String(payload?.errorCode || ''),
      data
    );
  }
  return (payload?.data === undefined ? payload : payload.data) as T;
}

/** Flatten 422 PRINT_DATA_INCOMPLETE detail (missing/invalid/fields) into readable lines. */
export function nursingPrintMissingLines(error: NursingPrintError): string[] {
  const lines: string[] = [];
  const collect = (value: unknown, prefix: string) => {
    if (Array.isArray(value)) {
      value.forEach(item => {
        if (item && typeof item === 'object') {
          const row = item as Record<string, unknown>;
          const label = String(row.label || row.fieldLabel || row.name || row.key || row.field || '').trim();
          const reason = String(row.reason || row.message || '').trim();
          if (label) lines.push(`${prefix}${label}${reason ? `（${reason}）` : ''}`);
        } else if (String(item).trim()) lines.push(`${prefix}${String(item).trim()}`);
      });
    } else if (value && typeof value === 'object') {
      Object.entries(value as Record<string, unknown>).forEach(([key, item]) => {
        lines.push(`${prefix}${key}${item ? `：${String(item)}` : ''}`);
      });
    }
  };
  collect(error.data.missing, '缺失：');
  collect(error.data.invalid, '无效：');
  collect(error.data.fields, '');
  collect(error.data.details, '');
  return [...new Set(lines)];
}

export async function showNursingPrintError(error: unknown, fallback = '护理打印失败') {
  if (error instanceof NursingPrintError && error.status === 422) {
    const lines = nursingPrintMissingLines(error);
    await ElMessageBox.alert(
      lines.length ? `${error.message}\n\n${lines.join('\n')}` : error.message,
      '打印数据不完整，请补齐后重试',
      {type: 'warning', confirmButtonText: '知道了'}
    ).catch(() => undefined);
    return;
  }
  if (error instanceof NursingPrintError && error.errorCode === 'TEMPLATE_DISABLED') {
    ElMessage.error('对应护理打印模板已停用，请联系管理员在文书中心启用模板后重试。');
    return;
  }
  ElMessage.error(error instanceof Error ? error.message : fallback);
}

async function pollPrintJob(context: NursingApiContext, result: NursingPrintResult): Promise<NursingPrintResult> {
  let current = result;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const status = String(current.status || '').toUpperCase();
    if (['SUCCEEDED', 'COMPLETED', 'READY', 'DONE'].includes(status)) return current;
    if (status === 'FAILED') throw new NursingPrintError(String(current.errorMessage || '护理文书渲染失败'), 502, 'RENDER_FAILED', current);
    if (!current.jobId && !current.pollUrl) return current;
    await new Promise(resolve => window.setTimeout(resolve, 1000));
    const url = current.pollUrl
      ? new URL(current.pollUrl, window.location.origin).toString()
      : `${baseUrl(context)}/print/jobs/${encodeURIComponent(String(current.jobId))}`;
    current = {...current, ...await requestJson<NursingPrintResult>(context, url)};
  }
  throw new NursingPrintError('护理文书渲染超时，请稍后在渲染归档中查看任务状态。', 504, 'RENDER_TIMEOUT', current);
}

async function fetchPrintFile(context: NursingApiContext, result: NursingPrintResult): Promise<Blob> {
  const url = result.fileUrl
    ? new URL(result.fileUrl, window.location.origin).toString()
    : `${baseUrl(context)}/print/jobs/${encodeURIComponent(String(result.jobId))}/file`;
  const response = await fetch(url, {credentials: 'include', headers: headers(context)});
  if (!response.ok) {
    let payload: {message?: string; errorCode?: string} | undefined;
    try { payload = await response.json(); } catch { payload = undefined; }
    throw new NursingPrintError(payload?.message || `PDF 文件读取失败（HTTP ${response.status}）`, response.status, String(payload?.errorCode || ''));
  }
  if (!(response.headers.get('content-type') || '').toLowerCase().startsWith('application/pdf')) {
    throw new NursingPrintError('渲染服务未返回 PDF 文件。', 502, 'INVALID_PDF_RESPONSE');
  }
  return response.blob();
}

/**
 * Unified nursing print pipeline: POST print -> poll job -> fetch PDF -> popup print.
 * Opens the popup synchronously so browsers do not block it.
 */
export async function printNursingRecord(
  context: NursingApiContext,
  input: {kind: NursingPrintKind; recordId: unknown; emgSeq: string | number; title?: string}
): Promise<NursingPrintResult | undefined> {
  const label = input.title || KIND_LABELS[input.kind];
  if (input.recordId === undefined || input.recordId === null || String(input.recordId).trim() === '') {
    ElMessage.error('记录缺少主键，无法打印。');
    return undefined;
  }
  if (!String(input.emgSeq).trim()) {
    ElMessage.error('当前页面缺少患者就诊序号 emgSeq，无法打印。');
    return undefined;
  }
  const popup = openPrintWindow(`${label} - 打印`);
  if (!popup) {
    ElMessage.error('浏览器阻止了打印窗口，请允许弹出窗口后重试');
    return undefined;
  }
  appendPrintLoading(popup, `正在生成${label} PDF，请稍候...`);
  try {
    const created = await requestJson<NursingPrintResult>(context, `${baseUrl(context)}/print`, {
      method: 'POST',
      body: JSON.stringify({kind: input.kind, recordId: input.recordId, emgSeq: Number(input.emgSeq) || input.emgSeq})
    });
    const done = await pollPrintJob(context, created);
    const blob = await fetchPrintFile(context, done);
    if (popup.closed) return done;
    printPdfBlob(popup, blob, `${label} - 打印`);
    if (done.signaturePresent === false) ElMessage.warning(`${label}已生成，但未检测到签名，请核对后补签。`);
    return done;
  } catch (error) {
    popup.close();
    await showNursingPrintError(error, `${label}打印失败`);
    return undefined;
  }
}
