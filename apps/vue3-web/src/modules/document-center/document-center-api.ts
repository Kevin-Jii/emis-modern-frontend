import {
  isStructuredField, normalizeFieldDef,
  type DocumentFieldDef, type DocumentFieldOption, type FieldValues
} from './document-schema';

export type {DocumentFieldDef, DocumentFieldOption, FieldValues} from './document-schema';

export type DocumentCenterContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type DocumentTemplatePermission = {roleId: number; permissionMask: string};

export type DocumentCenterRole = {
  roleId: number;
  roleName: string;
  roleKey: string;
  status: string;
};

export type DocumentCenterDepartment = {
  departmentId: number;
  projectId: number;
  parentId: number;
  departmentName: string;
  departmentCode: string;
  orderNum: number;
  status: string;
};

export type PatientVitalSign = Record<string, unknown> & {
  recordedAt?: string;
  temperature?: string;
  pulse?: string;
  heartRate?: string;
  respiratoryRate?: string;
  systolicPressure?: string;
  diastolicPressure?: string;
  oxygenSaturation?: string;
  painScore?: string;
  intake?: string;
  output?: string;
  weight?: string;
  source?: string;
};

export type PatientExamResult = Record<string, unknown> & {
  recordId?: string | number;
  businessNo?: string;
  occurredAt?: string;
  fields?: Record<string, unknown>;
};

export type KnowledgeBaseLibrary = {
  knowledgeBaseId: number;
  projectId: number;
  code: string;
  name: string;
  description: string;
  orderNum: number;
  status: string;
  version: number;
};

export type KnowledgeBaseNodeOption = {
  optionId: number;
  text: string;
  value: string;
  pinyinCode?: string;
  wubiCode?: string;
  comment?: string;
  orderNum: number;
  status: string;
};

export type KnowledgeBaseNode = {
  nodeId: number;
  knowledgeBaseId: number;
  parentId: number;
  identifier?: string;
  code: string;
  name: string;
  businessDomain?: string;
  valueType: string;
  dictionaryType?: string;
  options?: KnowledgeBaseNodeOption[];
  status?: string;
};

export type PaperSize = 'A3' | 'A4' | 'LABEL';
export type PaperOrientation = 'PORTRAIT' | 'LANDSCAPE';
export type TemplateStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type DocumentStatus = 'DRAFT' | 'FINAL' | 'VOID' | 'RENDERING' | 'READY' | 'ARCHIVED';
export type DocumentTemplateProtectedField = Record<string, unknown>;

export type DocumentTemplate = {
  id: number;
  projectId: number;
  code: string;
  name: string;
  description: string;
  templateType: string;
  departmentId: number;
  departmentName: string;
  sortOrder: number;
  enabled: boolean;
  protectedFields: DocumentTemplateProtectedField[];
  version: number;
  status: TemplateStatus;
  paperSize: PaperSize;
  orientation: PaperOrientation;
  margins: {top: number; right: number; bottom: number; left: number};
  headerHtml: string;
  footerHtml: string;
  bodyHtml: string;
  printCss: string;
  permissions: DocumentTemplatePermission[];
  updatedAt: string;
  updatedBy: string;
};

type DocumentTemplatePayload = Omit<DocumentTemplate,
  'departmentId' | 'departmentName' | 'enabled' | 'margins' | 'permissions' | 'protectedFields' | 'sortOrder' | 'templateType'
> & {
  templateType?: string | null;
  departmentId?: number | null;
  departmentName?: string | null;
  sortOrder?: number | null;
  enabled?: boolean | null;
  protectedFields?: DocumentTemplateProtectedField[] | null;
  margins?: Partial<DocumentTemplate['margins']> | null;
  permissions?: DocumentTemplatePermission[] | null;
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
  fieldValues?: FieldValues;
  signedAt?: string;
  signedBy?: string;
  revisionOfId?: number;
  revisionReason?: string;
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
  constructor(
    public status: number,
    public code: string,
    message: string,
    public data: Record<string, unknown> = {}
  ) {
    super(message);
  }
}

function baseUrl(context: DocumentCenterContext) {
  const projectId = context.projectId.trim();
  if (!projectId) throw new DocumentCenterApiError(400, 'PROJECT_REQUIRED', '缺少项目上下文，无法访问文书中心。');
  return `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(projectId)}/document-center`;
}

function projectApiUrl(context: DocumentCenterContext, path: string) {
  const projectId = context.projectId.trim();
  if (!projectId) throw new DocumentCenterApiError(400, 'PROJECT_REQUIRED', '缺少项目上下文，无法访问项目数据。');
  return `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(projectId)}${path}`;
}

function headers(context: DocumentCenterContext, json = false) {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (json) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

async function requestUrl<T>(context: DocumentCenterContext, url: string, init: RequestInit = {}, label = '文书中心') {
  const response = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {...headers(context, Boolean(init.body)), ...(init.headers || {})}
  });
  let payload: {code?: number | string; errorCode?: string; message?: string; msg?: string; data?: T} | undefined;
  try { payload = await response.json(); } catch { payload = undefined; }
  if (!response.ok || (payload?.code !== undefined && payload.code !== 200 && payload.code !== '200' && payload.code !== 'OK')) {
    const data = payload?.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
      ? payload.data as Record<string, unknown>
      : {};
    throw new DocumentCenterApiError(response.status, String(payload?.errorCode || payload?.code || response.status), payload?.message || payload?.msg || `${label}接口请求失败（HTTP ${response.status}）`, data);
  }
  return (payload?.data === undefined ? payload as T : payload.data) as T;
}

async function request<T>(context: DocumentCenterContext, path: string, init: RequestInit = {}) {
  return requestUrl<T>(context, `${baseUrl(context)}${path}`, init);
}

function recordsFrom<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== 'object') return [];
  const source = value as {rows?: unknown; list?: unknown; records?: unknown; data?: unknown};
  const rows = source.rows ?? source.list ?? source.records ?? source.data;
  return Array.isArray(rows) ? rows as T[] : [];
}

export async function listProjectRoles(context: DocumentCenterContext) {
  const projectId = context.projectId.trim();
  if (!projectId) throw new DocumentCenterApiError(400, 'PROJECT_REQUIRED', '缺少项目上下文，无法加载角色列表。');
  const params = new URLSearchParams({project_id: projectId});
  const base = context.apiBaseUrl.replace(/\/$/, '');
  const result = await requestUrl<unknown>(context, `${base}/v1/admin/roles?${params}`, {}, '角色列表');
  return recordsFrom<Record<string, unknown>>(result).map(role => ({
    roleId: Number(role.role_id ?? role.roleId ?? 0),
    roleName: String(role.role_name ?? role.roleName ?? ''),
    roleKey: String(role.role_key ?? role.roleKey ?? ''),
    status: String(role.status ?? '')
  })).filter(role => Number.isInteger(role.roleId) && role.roleId > 0);
}

export async function listProjectDepartments(context: DocumentCenterContext) {
  const projectId = context.projectId.trim();
  if (!projectId) throw new DocumentCenterApiError(400, 'PROJECT_REQUIRED', '缺少项目上下文，无法加载科室列表。');
  const pageSize = 100;
  const departments = new Map<number, DocumentCenterDepartment>();
  for (let pageNum = 1; pageNum <= 100; pageNum += 1) {
    const params = new URLSearchParams({condition: '', pageNum: String(pageNum), pageSize: String(pageSize)});
    const result = await requestUrl<unknown>(
      context,
      projectApiUrl(context, `/registrations/base-org-depart-list-by-page?${params}`),
      {},
      '科室列表'
    );
    const pageRows = recordsFrom<Record<string, unknown>>(result);
    let added = 0;
    pageRows.forEach(department => {
      const departmentId = Number(department.id ?? department.department_id ?? department.departmentId ?? department.dept_id ?? department.deptId ?? 0);
      const departmentName = String(department.comcname ?? department.department_name ?? department.departmentName ?? department.dept_name ?? department.deptName ?? department.name ?? '').trim();
      if (!Number.isInteger(departmentId) || departmentId <= 0 || !departmentName || departments.has(departmentId)) return;
      departments.set(departmentId, {
        departmentId,
        projectId: Number(department.project_id ?? department.projectId ?? projectId),
        parentId: Number(department.parent_id ?? department.parentId ?? 0),
        departmentName,
        departmentCode: String(department.comno ?? department.department_code ?? department.departmentCode ?? department.dept_code ?? department.deptCode ?? department.code ?? ''),
        orderNum: Number(department.order_num ?? department.orderNum ?? department.sort_order ?? department.sortOrder ?? departments.size + 1),
        status: String(department.status ?? '0')
      });
      added += 1;
    });
    if (pageRows.length < pageSize || added === 0) break;
  }
  return Array.from(departments.values());
}

function patientSequence(value: string | number) {
  const sequence = String(value).trim();
  if (!/^\d+$/.test(sequence) || /^0+$/.test(sequence)) {
    throw new DocumentCenterApiError(400, 'EMG_SEQ_REQUIRED', '当前患者缺少有效 emgSeq，无法加载患者数据。');
  }
  return sequence;
}

export async function listPatientVitalSigns(context: DocumentCenterContext, emgSeq: string | number) {
  const sequence = patientSequence(emgSeq);
  const result = await requestUrl<unknown>(
    context,
    projectApiUrl(context, `/patients/${encodeURIComponent(sequence)}/temperature`),
    {},
    '生命体征'
  );
  return recordsFrom<PatientVitalSign>(result);
}

export async function listPatientExamResults(context: DocumentCenterContext, emgSeq: string | number) {
  const sequence = patientSequence(emgSeq);
  const params = new URLSearchParams({pageNum: '1', pageSize: '100'});
  const result = await requestUrl<unknown>(
    context,
    projectApiUrl(context, `/patients/${encodeURIComponent(sequence)}/exam-results?${params}`),
    {},
    '检查检验'
  );
  return recordsFrom<PatientExamResult>(result);
}

export async function listKnowledgeBaseLibraries(context: DocumentCenterContext, options: {signal?: AbortSignal} = {}) {
  const result = await requestUrl<unknown>(
    context,
    projectApiUrl(context, '/knowledge-base/libraries'),
    {signal: options.signal},
    '知识库列表'
  );
  return recordsFrom<KnowledgeBaseLibrary>(result);
}

export async function getKnowledgeBaseNodes(context: DocumentCenterContext, knowledgeBaseId: number, options: {
  keyword?: string;
  optionLimit?: number;
  signal?: AbortSignal;
} = {}) {
  if (!Number.isInteger(knowledgeBaseId) || knowledgeBaseId <= 0) {
    throw new DocumentCenterApiError(400, 'KNOWLEDGE_BASE_REQUIRED', '知识库 ID 无效。');
  }
  const params = new URLSearchParams();
  if (options.keyword?.trim()) params.set('keyword', options.keyword.trim());
  if (options.optionLimit !== undefined) {
    const limit = Math.round(Number(options.optionLimit));
    if (!Number.isInteger(limit) || limit <= 0 || limit > 200) {
      throw new DocumentCenterApiError(400, 'KNOWLEDGE_BASE_LIMIT_INVALID', '知识库检索条数必须在 1 至 200 之间。');
    }
    params.set('optionLimit', String(limit));
  }
  return requestUrl<{knowledgeBase: KnowledgeBaseLibrary; nodes: KnowledgeBaseNode[]}>(
    context,
    projectApiUrl(context, `/knowledge-base/libraries/${knowledgeBaseId}/nodes${params.size ? `?${params}` : ''}`),
    {signal: options.signal},
    '知识库内容'
  );
}

export function listTemplates(context: DocumentCenterContext, query: {
  keyword?: string;
  templateType?: string;
  departmentId?: number;
  enabled?: boolean;
  status?: TemplateStatus;
  pageNum?: number;
  pageSize?: number;
} = {}) {
  const params = new URLSearchParams();
  if (query.keyword?.trim()) params.set('keyword', query.keyword.trim());
  if (query.templateType?.trim()) params.set('templateType', query.templateType.trim());
  if (query.departmentId && query.departmentId > 0) params.set('departmentId', String(query.departmentId));
  if (query.enabled !== undefined) params.set('enabled', String(query.enabled));
  if (query.status) params.set('status', query.status);
  params.set('pageNum', String(query.pageNum || 1));
  params.set('pageSize', String(query.pageSize || 20));
  return request<DocumentTemplatePayload[] | DocumentPage<DocumentTemplatePayload>>(context, `/templates?${params}`).then(result => {
    if (Array.isArray(result)) {
      const rows = result.map(normalizeTemplate);
      return {rows, total: rows.length, pageNum: 1, pageSize: rows.length};
    }
    return {...result, rows: result.rows.map(normalizeTemplate)};
  });
}

export function getTemplate(context: DocumentCenterContext, id: number) {
  if (!Number.isInteger(id) || id <= 0) {
    throw new DocumentCenterApiError(400, 'TEMPLATE_ID_INVALID', '模板 ID 无效。');
  }
  return request<DocumentTemplatePayload>(context, `/templates/${id}`).then(normalizeTemplate);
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

export function saveDocument(context: DocumentCenterContext, input: Partial<DocumentRecord> & {templateId: number; contentHtml: string; fieldValues?: FieldValues}) {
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
    ...(input.fieldValues ? {fieldValues: input.fieldValues} : {}),
    status: input.status === 'FINAL' || input.status === 'VOID' ? input.status : 'DRAFT',
    ...(input.id ? {version: input.version} : {})
  };
  return request<DocumentRecord>(context, path, {method, body: JSON.stringify(payload)});
}

export type DocumentRenderOptions = {
  /** full = whole document; continuation = 续打 only content added since sinceVersion. */
  mode?: 'full' | 'continuation';
  sinceVersion?: number;
  /** Blank offset (mm) left at the top of the first continuation page. */
  topBlankMm?: number;
};

export function renderDocument(context: DocumentCenterContext, id: number, options: DocumentRenderOptions = {}) {
  const payload: Record<string, unknown> = {};
  if (options.mode) payload.mode = options.mode;
  if (options.sinceVersion !== undefined) payload.sinceVersion = options.sinceVersion;
  if (options.topBlankMm !== undefined) payload.topBlankMm = options.topBlankMm;
  return request<RenderJob & {hasOutput?: boolean}>(context, `/documents/${id}/render`, {method: 'POST', body: JSON.stringify(payload)}).then(job => normalizeRenderJob(context, job));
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
    templateType: input.templateType || '',
    departmentId: input.departmentId || 0,
    departmentName: input.departmentName || '',
    sortOrder: Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : 0,
    enabled: input.enabled ?? true,
    protectedFields: Array.isArray(input.protectedFields) ? input.protectedFields : [],
    paperSize: input.paperSize,
    orientation: input.orientation,
    margins: input.margins || {},
    headerHtml: input.headerHtml || '',
    footerHtml: input.footerHtml || '',
    bodyHtml: input.bodyHtml,
    printCss: input.printCss
  };
  return request<DocumentTemplatePayload>(context, '/templates', {method, body: JSON.stringify(payload)}).then(normalizeTemplate);
}

export function publishTemplate(context: DocumentCenterContext, id: number, version: number) {
  return request<DocumentTemplatePayload>(context, `/templates/${id}/publish`, {method: 'POST', body: JSON.stringify({version})}).then(normalizeTemplate);
}

export function updateTemplatePermissions(context: DocumentCenterContext, id: number, permissions: DocumentTemplatePermission[]) {
  return request<DocumentTemplatePermission[]>(context, `/templates/${id}/permissions`, {method: 'PUT', body: JSON.stringify({permissions})});
}

function normalizeTemplate(template: DocumentTemplatePayload): DocumentTemplate {
  return {
    ...template,
    templateType: template.templateType || '',
    departmentId: Number(template.departmentId || 0),
    departmentName: template.departmentName || '',
    sortOrder: Number(template.sortOrder || 0),
    enabled: typeof template.enabled === 'boolean' ? template.enabled : true,
    protectedFields: Array.isArray(template.protectedFields) ? template.protectedFields : [],
    margins: {
      top: template.margins?.top ?? 16,
      right: template.margins?.right ?? 16,
      bottom: template.margins?.bottom ?? 16,
      left: template.margins?.left ?? 16
    },
    headerHtml: template.headerHtml || '',
    footerHtml: template.footerHtml || '',
    permissions: Array.isArray(template.permissions) ? template.permissions : []
  };
}

function normalizeRenderJob(context: DocumentCenterContext, job: RenderJob & {hasOutput?: boolean}): RenderJob {
  const status = job.status === 'COMPLETED' ? 'SUCCEEDED' : job.status;
  const hasOutput = status === 'SUCCEEDED' || Boolean(job.hasOutput || job.pdfUrl);
  return {
    ...job,
    id: String(job.id),
    status,
    hasOutput,
    pdfUrl: hasOutput ? `${baseUrl(context)}/render-jobs/${encodeURIComponent(String(job.id))}/file` : job.pdfUrl
  };
}

// ---------------------------------------------------------------------------
// Structured document (EMR) endpoints: bootstrap / draft / sign / versions /
// revise. Backends that predate them answer 404/405; callers degrade
// gracefully (template-local fields, plain save, hint message).

export type EditorBootstrap = {
  fields: DocumentFieldDef[];
  sections: Array<{key?: string; label?: string; title?: string}>;
  optionSources: Record<string, DocumentFieldOption[]>;
  editable: boolean;
  document?: Partial<DocumentRecord> & {fieldValues?: FieldValues};
  template?: DocumentTemplate;
};

function normalizeOptionList(value: unknown): DocumentFieldOption[] {
  if (!Array.isArray(value)) return [];
  return value.map(option => {
    if (option && typeof option === 'object') {
      const row = option as Record<string, unknown>;
      return {label: String(row.label ?? row.text ?? row.name ?? row.value ?? ''), value: String(row.value ?? row.code ?? row.label ?? '')};
    }
    return {label: String(option), value: String(option)};
  }).filter(option => option.value !== '');
}

export async function getEditorBootstrap(
  context: DocumentCenterContext,
  query: {templateId: number; documentId?: number}
): Promise<EditorBootstrap> {
  const params = new URLSearchParams({templateId: String(query.templateId)});
  if (query.documentId) params.set('documentId', String(query.documentId));
  const raw = await request<Record<string, unknown>>(context, `/editor/bootstrap?${params}`);
  const rawFields = Array.isArray(raw.fields) ? raw.fields : [];
  const fields = rawFields.filter(isStructuredField)
    .map(field => normalizeFieldDef(field as unknown as Record<string, unknown>));
  const optionSources: Record<string, DocumentFieldOption[]> = {};
  const rawSources = raw.optionSources && typeof raw.optionSources === 'object'
    ? raw.optionSources as Record<string, unknown>
    : {};
  Object.entries(rawSources).forEach(([key, value]) => {
    const options = normalizeOptionList(value);
    if (options.length) optionSources[key] = options;
  });
  const document = raw.document && typeof raw.document === 'object'
    ? raw.document as EditorBootstrap['document']
    : undefined;
  return {
    fields,
    sections: Array.isArray(raw.sections) ? raw.sections as EditorBootstrap['sections'] : [],
    optionSources,
    editable: raw.editable !== false,
    document,
    template: raw.template && typeof raw.template === 'object'
      ? normalizeTemplate(raw.template as DocumentTemplatePayload)
      : undefined
  };
}

export async function saveDocumentDraft(
  context: DocumentCenterContext,
  id: number,
  input: {version: number; title?: string; contentHtml: string; fieldValues: FieldValues}
) {
  try {
    return await request<DocumentRecord>(context, `/documents/${id}/draft`, {
      method: 'PUT',
      body: JSON.stringify(input)
    });
  } catch (error) {
    // Older backend without the draft endpoint: fall back to plain save so
    // autosave still persists (fieldValues ride along in the payload).
    if (error instanceof DocumentCenterApiError && (error.status === 404 || error.status === 405)) {
      const current = await getDocument(context, id);
      return saveDocument(context, {
        ...current,
        title: input.title ?? current.title,
        contentHtml: input.contentHtml,
        fieldValues: input.fieldValues,
        version: input.version
      });
    }
    throw error;
  }
}

export function signDocument(context: DocumentCenterContext, id: number, input: {version: number}) {
  return request<DocumentRecord>(context, `/documents/${id}/sign`, {
    method: 'POST',
    body: JSON.stringify(input)
  });
}

export type DocumentVersion = {
  version: number;
  status?: string;
  title?: string;
  contentHtml?: string;
  fieldValues?: FieldValues;
  signedAt?: string;
  signedBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  revisionReason?: string;
};

export async function listDocumentVersions(context: DocumentCenterContext, id: number): Promise<DocumentVersion[]> {
  const result = await request<unknown>(context, `/documents/${id}/versions`);
  return recordsFrom<DocumentVersion>(result)
    .map(version => ({...version, version: Number(version.version)}))
    .filter(version => Number.isFinite(version.version))
    .sort((a, b) => b.version - a.version);
}

export function getDocumentVersion(context: DocumentCenterContext, id: number, version: number) {
  return request<DocumentVersion>(context, `/documents/${id}/versions/${version}`);
}

/**
 * 修订: create a revision draft from a signed/final document. The original
 * stays locked; the returned record is the editable revision. Backends
 * without the endpoint answer 404/405/501 — caller shows a degrade hint.
 */
export function reviseDocument(
  context: DocumentCenterContext,
  id: number,
  input: {version?: number; reason?: string} = {}
) {
  return request<DocumentRecord>(context, `/documents/${id}/revise`, {
    method: 'POST',
    body: JSON.stringify(input)
  });
}

export function isEndpointUnavailable(error: unknown) {
  return error instanceof DocumentCenterApiError
    && (error.status === 404 || error.status === 405 || error.status === 501);
}
