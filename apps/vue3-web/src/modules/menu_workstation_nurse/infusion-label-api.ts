export type InfusionLabelApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type InfusionLabelPermissionSet = {
  query: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  export: boolean;
};

export type InfusionMedication = {
  administrationRoute: string;
  orderName: string;
  dosage: string;
  warning: boolean;
};

export type InfusionLabel = {
  prescriptionNumber: string;
  sortOrder: number;
  encounterSequence: number;
  departmentName: string;
  printHour: string;
  printDate: string;
  patientName: string;
  patientId: string;
  medicalRecordNumber: string;
  outpatientNumber: string;
  bedNumber: string;
  ageValue: string;
  ageUnit: string;
  birthDate: string;
  administrationRoute: string;
  infusionDrops: string;
  startedAt: string;
  printedAt: string;
  printStatus: 'UNPRINTED' | 'PRINTED' | string;
  medications: InfusionMedication[];
};

export type InfusionLabelPage = {
  rows: InfusionLabel[];
  total: number;
  pageNum: number;
  pageSize: number;
  permissions: InfusionLabelPermissionSet;
};

export type InfusionLabelQuery = {
  emgSeq?: number;
  executionDate?: string;
  printStatus: 'UNPRINTED' | 'PRINTED';
  pageNum: number;
  pageSize: number;
};

export type InfusionLabelPrintResult = {
  mode: 'PREVIEW' | 'PRINT';
  templateCode: string;
  labelCount: number;
  jobId?: string;
  status: string;
  contentType?: string;
  fileName?: string;
  previewContent?: string;
};

export class InfusionLabelApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

function endpoint(context: InfusionLabelApiContext, path: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/nurse-workstation/infusion-labels${path}`;
}

function requestHeaders(context: InfusionLabelApiContext, json = false) {
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (json) {
    headers['Content-Type'] = 'application/json';
  }
  if (context.accessToken) {
    headers.Authorization = `Bearer ${context.accessToken}`;
  }
  return headers;
}

async function infusionLabelRequest<T>(context: InfusionLabelApiContext, path: string, init: RequestInit = {}) {
  const response = await fetch(endpoint(context, path), {
    credentials: 'include',
    ...init,
    headers: {...requestHeaders(context, Boolean(init.body)), ...(init.headers || {})}
  });
  let payload: Record<string, unknown> = {};
  try {
    payload = await response.json();
  } catch {
    payload = {};
  }
  if (!response.ok) {
    throw new InfusionLabelApiError(
      response.status,
      String(payload.errorCode || payload.code || 'INFUSION_LABEL_ERROR'),
      String(payload.message || `请求失败（HTTP ${response.status}）`)
    );
  }
  return payload.data as T;
}

function queryString(query: InfusionLabelQuery) {
  const values = new URLSearchParams({
    printStatus: query.printStatus,
    pageNum: String(query.pageNum),
    pageSize: String(query.pageSize)
  });
  if (query.emgSeq) {
    values.set('emgSeq', String(query.emgSeq));
  }
  if (query.executionDate) {
    values.set('executionDate', query.executionDate);
  }
  return values.toString();
}

/**
 * 查询当前项目与数据范围内的输液贴。
 * GET /api/v1/projects/{projectId}/nurse-workstation/infusion-labels。
 * Query DTO 包含急诊序号、执行日期、打印状态和分页；响应附带后端计算的 Query/Update/Export 权限。
 */
export function listInfusionLabels(context: InfusionLabelApiContext, query: InfusionLabelQuery) {
  return infusionLabelRequest<InfusionLabelPage>(context, `?${queryString(query)}`);
}

/**
 * 调整一个处方组的输液贴排序。
 * PATCH /api/v1/projects/{projectId}/nurse-workstation/infusion-labels/{prescriptionNo}/sort。
 * Request DTO 为 sortOrder；项目、操作者和行级范围由后端注入，HIS 写操作不会自动重试。
 */
export function updateInfusionLabelSort(context: InfusionLabelApiContext, prescriptionNumber: string, sortOrder: number) {
  return infusionLabelRequest<{sortOrder: number}>(context, `/${encodeURIComponent(prescriptionNumber)}/sort`, {
    method: 'PATCH',
    body: JSON.stringify({sortOrder})
  });
}

/**
 * 创建输液贴预览或打印任务。
 * POST /api/v1/projects/{projectId}/nurse-workstation/infusion-labels/print-jobs。
 * 浏览器只提交处方号数组和 PREVIEW/PRINT 模式；模板编码、患者数据和打印状态同步由后端控制。
 */
export function createInfusionLabelPrintJob(
  context: InfusionLabelApiContext,
  prescriptionNumbers: string[],
  mode: 'PREVIEW' | 'PRINT'
) {
  return infusionLabelRequest<InfusionLabelPrintResult>(context, '/print-jobs', {
    method: 'POST',
    body: JSON.stringify({prescriptionNumbers, mode})
  });
}
