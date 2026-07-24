export type DocumentCenterContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type DocumentTemplatePermission = {roleId: number; permissionMask: string};

export type PaperSize = 'A3' | 'A4' | 'LABEL';
export type PaperOrientation = 'PORTRAIT' | 'LANDSCAPE';
export type TemplateStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type DocumentStatus = 'DRAFT' | 'FINAL' | 'VOID' | 'RENDERING' | 'READY' | 'ARCHIVED';

export type DocumentTemplate = {
  id: number;
  projectId: number;
  code: string;
  name: string;
  description: string;
  version: number;
  status: TemplateStatus;
  paperSize: PaperSize;
  orientation: PaperOrientation;
  margins: {top: number; right: number; bottom: number; left: number};
  bodyHtml: string;
  printCss: string;
  permissions: DocumentTemplatePermission[];
  updatedAt: string;
  updatedBy: string;
};

export type DocumentRecord = {
  id: number;
  projectId: number;
  templateId: number;
  templateCode: string;
  templateVersion: number;
  title: string;
  patientId?: number;
  patientName?: string;
  visitNo?: string;
  status: DocumentStatus;
  version: number;
  contentHtml: string;
  pdfUrl?: string;
  updatedAt: string;
  updatedBy: string;
};

export type RenderJob = {
  id: string | number;
  projectId?: number;
  documentId: number;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'SUCCEEDED' | 'FAILED';
  pdfUrl?: string;
  hasOutput?: boolean;
  outputSize?: number;
  errorMessage?: string;
  createdAt: string;
  updatedAt?: string;
  completedAt?: string;
  finishedAt?: string;
};

export type DocumentPage<T> = {rows: T[]; total: number; pageNum: number; pageSize: number};

export class DocumentCenterApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

function baseUrl(context: DocumentCenterContext) {
  const projectId = context.projectId.trim();
  if (!projectId) throw new DocumentCenterApiError(400, 'PROJECT_REQUIRED', '缺少项目上下文，无法访问文书中心。');
  return `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(projectId)}/document-center`;
}

function headers(context: DocumentCenterContext, json = false) {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (json) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

async function request<T>(context: DocumentCenterContext, path: string, init: RequestInit = {}) {
  const response = await fetch(`${baseUrl(context)}${path}`, {
    credentials: 'include',
    ...init,
    headers: {...headers(context, Boolean(init.body)), ...(init.headers || {})}
  });
  let payload: {code?: number | string; errorCode?: string; message?: string; data?: T} | undefined;
  try { payload = await response.json(); } catch { payload = undefined; }
  if (!response.ok || (payload?.code !== undefined && payload.code !== 200 && payload.code !== 'OK')) {
    throw new DocumentCenterApiError(response.status, String(payload?.errorCode || payload?.code || response.status), payload?.message || `文书中心接口请求失败（HTTP ${response.status}）`);
  }
  return (payload?.data === undefined ? payload as T : payload.data) as T;
}

export function listTemplates(context: DocumentCenterContext, query: {keyword?: string; status?: TemplateStatus} = {}) {
  const params = new URLSearchParams();
  if (query.keyword?.trim()) params.set('keyword', query.keyword.trim());
  if (query.status) params.set('status', query.status);
  return request<DocumentTemplate[] | DocumentPage<DocumentTemplate>>(context, `/templates${params.size ? `?${params}` : ''}`).then(result => Array.isArray(result)
    ? {rows: result, total: result.length, pageNum: 1, pageSize: result.length}
    : result);
}

export function listDocuments(context: DocumentCenterContext, query: {
  keyword?: string;
  status?: DocumentStatus;
  patientId?: number;
  visitNo?: string;
  pageNum?: number;
  pageSize?: number;
} = {}) {
  const params = new URLSearchParams();
  if (query.keyword?.trim()) params.set('keyword', query.keyword.trim());
  if (query.status) params.set('status', query.status);
  if (query.patientId && query.patientId > 0) params.set('patientId', String(query.patientId));
  if (query.visitNo?.trim()) params.set('visitNo', query.visitNo.trim());
  params.set('pageNum', String(query.pageNum || 1));
  params.set('pageSize', String(query.pageSize || 30));
  return request<DocumentPage<DocumentRecord>>(context, `/documents?${params}`);
}

export function getDocument(context: DocumentCenterContext, id: number) {
  return request<DocumentRecord>(context, `/documents/${id}`);
}

export function saveDocument(context: DocumentCenterContext, input: Partial<DocumentRecord> & {templateId: number; contentHtml: string}) {
  const method = input.id ? 'PUT' : 'POST';
  const path = input.id ? `/documents/${input.id}` : '/documents';
  const payload = {
    templateId: input.templateId,
    templateVersion: input.templateVersion,
    title: input.title || '',
    patientId: input.patientId || 0,
    patientName: input.patientName || '',
    visitNo: input.visitNo || '',
    contentHtml: input.contentHtml,
    status: input.status === 'FINAL' || input.status === 'VOID' ? input.status : 'DRAFT',
    ...(input.id ? {version: input.version} : {})
  };
  return request<DocumentRecord>(context, path, {method, body: JSON.stringify(payload)});
}

export function renderDocument(context: DocumentCenterContext, id: number) {
  return request<RenderJob & {hasOutput?: boolean}>(context, `/documents/${id}/render`, {method: 'POST', body: JSON.stringify({})}).then(job => normalizeRenderJob(context, job));
}

export function getRenderJob(context: DocumentCenterContext, id: string | number) {
  return request<RenderJob & {hasOutput?: boolean}>(context, `/render-jobs/${encodeURIComponent(id)}`).then(job => normalizeRenderJob(context, job));
}

export function listRenderJobs(context: DocumentCenterContext, query: {pageNum?: number; pageSize?: number} = {}) {
  const params = new URLSearchParams({pageNum: String(query.pageNum || 1), pageSize: String(query.pageSize || 30)});
  return request<DocumentPage<RenderJob>>(context, `/render-jobs?${params}`).then(page => ({
    ...page,
    rows: page.rows.map(job => normalizeRenderJob(context, job))
  }));
}

export async function getRenderJobFile(context: DocumentCenterContext, id: string | number) {
  const response = await fetch(`${baseUrl(context)}/render-jobs/${encodeURIComponent(id)}/file`, {
    credentials: 'include',
    headers: headers(context)
  });
  if (!response.ok) {
    let payload: {errorCode?: string; code?: number | string; message?: string} | undefined;
    try { payload = await response.json(); } catch { payload = undefined; }
    throw new DocumentCenterApiError(response.status, String(payload?.errorCode || payload?.code || response.status), payload?.message || `PDF 文件读取失败（HTTP ${response.status}）`);
  }
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().startsWith('application/pdf')) {
    throw new DocumentCenterApiError(502, 'INVALID_PDF_RESPONSE', '渲染服务未返回 PDF 文件。');
  }
  return response.blob();
}

export function saveTemplate(context: DocumentCenterContext, input: Partial<DocumentTemplate> & Pick<DocumentTemplate, 'code' | 'name' | 'paperSize' | 'orientation' | 'bodyHtml' | 'printCss'>) {
  const method = input.id ? 'PUT' : 'POST';
  const payload = {
    ...(input.id ? {id: input.id, version: input.version} : {}),
    code: input.code,
    name: input.name,
    description: input.description || '',
    paperSize: input.paperSize,
    orientation: input.orientation,
    margins: input.margins || {},
    bodyHtml: input.bodyHtml,
    printCss: input.printCss
  };
  return request<DocumentTemplate>(context, '/templates', {method, body: JSON.stringify(payload)});
}

export function publishTemplate(context: DocumentCenterContext, id: number, version: number) {
  return request<DocumentTemplate>(context, `/templates/${id}/publish`, {method: 'POST', body: JSON.stringify({version})});
}

export function updateTemplatePermissions(context: DocumentCenterContext, id: number, permissions: DocumentTemplatePermission[]) {
  return request<DocumentTemplate>(context, `/templates/${id}/permissions`, {method: 'PUT', body: JSON.stringify({permissions})});
}

function normalizeRenderJob(context: DocumentCenterContext, job: RenderJob & {hasOutput?: boolean}): RenderJob {
  const status = job.status === 'COMPLETED' ? 'SUCCEEDED' : job.status;
  return {
    ...job,
    id: String(job.id),
    status,
    hasOutput: Boolean(job.hasOutput),
    pdfUrl: job.hasOutput ? `${baseUrl(context)}/render-jobs/${encodeURIComponent(String(job.id))}/file` : job.pdfUrl
  };
}
