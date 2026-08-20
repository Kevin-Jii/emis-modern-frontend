import {
  AestheticApiError,
  createIdempotencyKey,
  requestAesthetic,
  type AestheticApiContext,
  type AestheticPermissions,
  type Money,
  type PageQuery,
  type PageResult
} from './aesthetic-api';

type WirePageResult<T> = Partial<PageResult<T>> & {
  rows?: T[];
  pageNum?: number;
};

const EMPTY_PERMISSIONS: AestheticPermissions = {
  query: false,
  create: false,
  update: false,
  delete: false,
  export: false,
  import: false,
  approve: false
};

export type TreatmentPlanItemInput = {
  catalogItemId: number;
  packageId: number;
  description: string;
  quantity: number;
  unitPrice: Money;
};

export type TreatmentPlanItem = TreatmentPlanItemInput & {
  treatmentPlanItemId: number;
};

export type TreatmentPlanInput = {
  consultationId: number;
  appointmentId: number;
  customerId: number;
  planNo: string;
  title: string;
  summary: string;
  ownerUserId: number;
  items: TreatmentPlanItemInput[];
};

export type TreatmentPlan = Omit<TreatmentPlanInput, 'items'> & {
  treatmentPlanId: number;
  items: TreatmentPlanItem[];
  status: string;
  version: number;
  createdAt?: string;
  updatedAt?: string;
};

export type OrderItemInput = {
  treatmentPlanItemId?: number;
  catalogItemId: number;
  packageId: number;
  description: string;
  quantity: number;
  unitPrice: Money;
};

export type OrderItem = Omit<OrderItemInput, 'treatmentPlanItemId'> & {
  orderItemId: number;
  treatmentPlanItemId: number;
  fulfilledQuantity: Money;
};

export type OrderInput = {
  customerId: number;
  treatmentPlanId: number;
  orderNo: string;
  items: OrderItemInput[];
};

export type AestheticOrder = Omit<OrderInput, 'items'> & {
  orderId: number;
  items: OrderItem[];
  latestPaymentId?: number;
  total: Money;
  paid: Money;
  refunded: Money;
  status: string;
  version: number;
  createdAt?: string;
  updatedAt?: string;
};

export type OfflinePaymentInput = {
  amount: Money;
  method: string;
  referenceNo: string;
  note: string;
};

export type Payment = {
  paymentId: number;
  orderId: number;
  paymentNo: string;
  amount: Money;
  refunded: Money;
  method: string;
  referenceNo?: string;
  status: string;
  version: number;
  confirmedAt?: string;
  idempotentReplay?: boolean;
};

export type RefundInput = {amount: Money; reason: string};

export type Refund = {
  refundId: number;
  paymentId: number;
  orderId: number;
  refundNo: string;
  amount: Money;
  reason: string;
  status: string;
  version: number;
  confirmedAt?: string;
  idempotentReplay?: boolean;
};

export type TreatmentRecordInput = {
  customerId: number;
  orderId: number;
  orderItemId: number;
  treatmentPlanItemId: number;
  catalogItemId: number;
  appointmentId: number;
  treatmentNo: string;
  procedureName: string;
  performedBy: number;
  performedAt: string;
  treatmentEndedAt?: string;
  treatmentSite: string;
  clinicalNotes: string;
};

export type TreatmentRecord = TreatmentRecordInput & {
  treatmentRecordId: number;
  status: string;
  version: number;
  signedAt?: string;
  createdAt?: string;
};

export type TreatmentCorrectionInput = {
  reason: string;
  correctedNotes: string;
};

export type SignatureEvidence = {
  signerName: string;
  signerRole: string;
  method: string;
  signedAt: string;
  signatureDigest: string;
  signedContentHash: string;
};

export type TreatmentAttachmentPurpose = 'BEFORE_PHOTO' | 'AFTER_PHOTO' | 'CLINICAL_DOCUMENT';

export type TreatmentAttachment = {
  treatmentAttachmentId: number;
  treatmentRecordId: number;
  fileId: number;
  sha256: string;
  purpose: TreatmentAttachmentPurpose;
  version: number;
  treatmentVersion: number;
  createdAt?: string;
};

export type ConsentTemplateInput = {
  templateCode: string;
  templateName: string;
  templateRevision: number;
  dynamicFormId: string;
  dynamicFormVersion: number;
  definitionSnapshot: unknown;
  definitionSha256: string;
  fileId?: number;
  fileSha256?: string;
};

export type ConsentTemplate = ConsentTemplateInput & {
  consentTemplateId: number;
  status: string;
  version: number;
};

export type ConsentSignatureInput = {
  consentTemplateId: number;
  customerId: number;
  treatmentRecordId?: number;
  fileId?: number;
  fileSha256?: string;
  templateVersion: number;
  formData: Record<string, unknown>;
  formDataSha256: string;
  evidence: SignatureEvidence;
};

export type ConsentSignature = Omit<ConsentSignatureInput, 'templateVersion' | 'evidence'> & {
  consentSignatureId: number;
  dynamicFormId?: string;
  dynamicFormVersion?: number;
  definitionSnapshot?: unknown;
  definitionSha256?: string;
  evidence?: SignatureEvidence;
  signerUserId?: number;
  signerName?: string;
  signerRole?: string;
  signatureMethod?: string;
  signatureDigest?: string;
  signedContentHash?: string;
  signedAt?: string;
  status: string;
  version: number;
};

export type ClinicalFilePurpose = 'CONSENT_DOCUMENT' | 'TREATMENT_PRE_PHOTO' | 'TREATMENT_POST_PHOTO' | 'TREATMENT_DOCUMENT';

export type PlatformFile = {
  fileId: number;
  projectId: number;
  originalName: string;
  contentType: string;
  declaredSizeBytes: number;
  sizeBytes: number;
  sha256: string;
  purpose: ClinicalFilePurpose;
  businessType?: string;
  businessId?: string;
  status: string;
  version: number;
};

type PlatformUploadIntent = {
  file: PlatformFile;
  uploadToken: string;
  uploadUrl: string;
  completeUrl: string;
};

const ATTACHMENT_FILE_PURPOSE: Record<TreatmentAttachmentPurpose, ClinicalFilePurpose> = {
  BEFORE_PHOTO: 'TREATMENT_PRE_PHOTO',
  AFTER_PHOTO: 'TREATMENT_POST_PHOTO',
  CLINICAL_DOCUMENT: 'TREATMENT_DOCUMENT'
};

function normalizePage<T>(data: WirePageResult<T> | undefined, page: number, pageSize: number): PageResult<T> {
  return {
    items: Array.isArray(data?.items) ? data.items : Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    page: Number(data?.page || data?.pageNum || page),
    pageSize: Number(data?.pageSize || pageSize),
    permissions: {...EMPTY_PERMISSIONS, ...data?.permissions}
  };
}

async function listClinical<T>(context: AestheticApiContext, path: string, query: PageQuery) {
  const data = await requestAesthetic<WirePageResult<T>>(context, path, {query});
  return normalizePage(data, query.page, query.pageSize);
}

async function listAllClinical<T>(context: AestheticApiContext, path: string, query: Record<string, unknown> = {}) {
  const pageSize = 100;
  let page = 1;
  let result = await listClinical<T>(context, path, {...query, page, pageSize});
  const items = [...result.items];
  while (items.length < result.total && result.items.length > 0) {
    page += 1;
    result = await listClinical<T>(context, path, {...query, page, pageSize});
    items.push(...result.items);
  }
  return {...result, items, page: 1, pageSize};
}

export function listTreatmentPlans(context: AestheticApiContext, query: PageQuery) {
  return listClinical<TreatmentPlan>(context, '/treatment-plans', query);
}

export function listAllTreatmentPlans(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllClinical<TreatmentPlan>(context, '/treatment-plans', query);
}

export function createTreatmentPlan(context: AestheticApiContext, input: TreatmentPlanInput) {
  return requestAesthetic<TreatmentPlan>(context, '/treatment-plans', {method: 'POST', body: input});
}

export function transitionTreatmentPlan(context: AestheticApiContext, treatmentPlanId: number, version: number, status: string) {
  return requestAesthetic<TreatmentPlan>(context, `/treatment-plans/${treatmentPlanId}/transitions`, {
    method: 'POST',
    headers: {'If-Match': `"${version}"`},
    body: {status}
  });
}

export function listOrders(context: AestheticApiContext, query: PageQuery) {
  return listClinical<AestheticOrder>(context, '/orders', query);
}

export function listAllOrders(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllClinical<AestheticOrder>(context, '/orders', query);
}

export function createOrder(context: AestheticApiContext, input: OrderInput) {
  return requestAesthetic<AestheticOrder>(context, '/orders', {method: 'POST', body: input});
}

export function transitionOrder(context: AestheticApiContext, orderId: number, version: number, status: 'CONFIRMED' | 'CANCELLED') {
  return requestAesthetic<AestheticOrder>(context, `/orders/${orderId}/transitions`, {
    method: 'POST',
    headers: {'If-Match': `"${version}"`},
    body: {status}
  });
}

export function confirmOfflinePayment(context: AestheticApiContext, orderId: number, input: OfflinePaymentInput, idempotencyKey = createIdempotencyKey('aesthetic-payment')) {
  return requestAesthetic<Payment>(context, `/orders/${orderId}/payments/offline`, {
    method: 'POST',
    body: input,
    idempotencyKey
  });
}

export function listPayments(context: AestheticApiContext, query: PageQuery) {
  return listClinical<Payment>(context, '/payments', query);
}

export function listAllPayments(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllClinical<Payment>(context, '/payments', query);
}

export function refundPayment(context: AestheticApiContext, paymentId: number, input: RefundInput, idempotencyKey = createIdempotencyKey('aesthetic-refund')) {
  return requestAesthetic<Refund>(context, `/payments/${paymentId}/refunds`, {
    method: 'POST',
    body: input,
    idempotencyKey
  });
}

export function listTreatmentRecords(context: AestheticApiContext, query: PageQuery) {
  return listClinical<TreatmentRecord>(context, '/treatments', query);
}

export function listAllTreatmentRecords(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllClinical<TreatmentRecord>(context, '/treatments', query);
}

export function createTreatmentRecord(context: AestheticApiContext, input: TreatmentRecordInput) {
  return requestAesthetic<TreatmentRecord>(context, '/treatments', {method: 'POST', body: input});
}

export function signTreatmentRecord(context: AestheticApiContext, treatmentRecordId: number, version: number, evidence: SignatureEvidence) {
  return requestAesthetic<TreatmentRecord>(context, `/treatments/${treatmentRecordId}/signatures`, {
    method: 'POST',
    headers: {'If-Match': `"${version}"`},
    body: evidence
  });
}

export function correctTreatmentRecord(context: AestheticApiContext, treatmentRecordId: number, version: number, input: TreatmentCorrectionInput) {
  return requestAesthetic<TreatmentRecord>(context, `/treatments/${treatmentRecordId}/corrections`, {
    method: 'POST',
    headers: {'If-Match': `"${version}"`},
    body: input
  });
}

export function attachTreatmentFile(context: AestheticApiContext, treatmentRecordId: number, version: number, file: PlatformFile, purpose: TreatmentAttachmentPurpose) {
  return requestAesthetic<TreatmentAttachment>(context, `/treatments/${treatmentRecordId}/attachments`, {
    method: 'POST',
    headers: {'If-Match': `"${version}"`},
    body: {fileId: file.fileId, sha256: file.sha256, purpose}
  });
}

export function listConsentTemplates(context: AestheticApiContext, query: PageQuery) {
  return listClinical<ConsentTemplate>(context, '/consent-templates', query);
}

export function listAllConsentTemplates(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllClinical<ConsentTemplate>(context, '/consent-templates', query);
}

export function createConsentTemplate(context: AestheticApiContext, input: ConsentTemplateInput) {
  return requestAesthetic<ConsentTemplate>(context, '/consent-templates', {method: 'POST', body: input});
}

export function listConsents(context: AestheticApiContext, query: PageQuery) {
  return listClinical<ConsentSignature>(context, '/consents', query);
}

export function signConsent(context: AestheticApiContext, input: ConsentSignatureInput) {
  return requestAesthetic<ConsentSignature>(context, '/consents/signatures', {
    method: 'POST',
    headers: {'If-Match': `"${input.templateVersion}"`},
    body: input
  });
}

export function treatmentFilePurpose(purpose: TreatmentAttachmentPurpose): ClinicalFilePurpose {
  return ATTACHMENT_FILE_PURPOSE[purpose];
}

export async function sha256Blob(blob: Blob) {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function sha256Text(value: string) {
  return sha256Blob(new Blob([value], {type: 'text/plain'}));
}

function platformBaseUrl(context: AestheticApiContext) {
  const projectId = context.projectId.trim();
  if (!projectId) throw new AestheticApiError('缺少项目上下文，无法上传临床文件', 400, 'PROJECT_REQUIRED');
  return `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(projectId)}`;
}

function platformHeaders(context: AestheticApiContext, values: Record<string, string> = {}) {
  const headers: Record<string, string> = {Accept: 'application/json', ...values};
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  return headers;
}

async function decodePlatformResponse<T>(response: Response): Promise<T> {
  let payload: {data?: T; error?: {code?: string; message?: string}};
  try {
    payload = await response.json() as typeof payload;
  } catch {
    throw new AestheticApiError(`文件服务返回了无效响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok) {
    throw new AestheticApiError(payload.error?.message || `文件服务请求失败（HTTP ${response.status}）`, response.status, payload.error?.code || '');
  }
  return (payload.data === undefined ? payload : payload.data) as T;
}

export async function uploadClinicalFile(
  context: AestheticApiContext,
  file: File,
  purpose: ClinicalFilePurpose,
  businessType: 'TREATMENT' | 'CONSENT_TEMPLATE' | 'CONSENT_SIGNATURE',
  businessId = ''
) {
  const sha256 = await sha256Blob(file);
  const intentResponse = await fetch(`${platformBaseUrl(context)}/files/upload-intents`, {
    method: 'POST',
    credentials: 'include',
    headers: platformHeaders(context, {'Content-Type': 'application/json'}),
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      sha256,
      purpose,
      businessType,
      businessId
    })
  });
  const intent = await decodePlatformResponse<PlatformUploadIntent>(intentResponse);
  const uploadResponse = await fetch(new URL(intent.uploadUrl, window.location.origin), {
    method: 'PUT',
    credentials: 'include',
    headers: platformHeaders(context, {
      'Content-Type': file.type || 'application/octet-stream',
      'X-Upload-Token': intent.uploadToken
    }),
    body: file
  });
  await decodePlatformResponse<PlatformFile>(uploadResponse);
  const completeResponse = await fetch(new URL(intent.completeUrl, window.location.origin), {
    method: 'POST',
    credentials: 'include',
    headers: platformHeaders(context, {
      'Content-Type': 'application/json',
      'X-Upload-Token': intent.uploadToken
    }),
    body: JSON.stringify({sha256})
  });
  return decodePlatformResponse<PlatformFile>(completeResponse);
}

export function clinicalActionError(error: unknown, fallback: string) {
  if (!(error instanceof AestheticApiError)) {
    return {message: error instanceof Error ? error.message : fallback, conflict: false, forbidden: false};
  }
  const conflict = error.status === 409;
  const messages: Record<string, string> = {
    CONCURRENT_MODIFICATION: '记录已被其他人员更新，请刷新列表后重试。',
    INVALID_TRANSITION: '当前状态不允许执行此操作，请刷新后核对业务流程。',
    REFUND_EXCEEDS_PAYMENT: '退款金额超过该支付当前可退余额。',
    RESOURCE_CONFLICT: '人员、房间或设备档期发生冲突，请调整后重试。'
  };
  return {
    message: messages[error.errorCode] || error.message || fallback,
    conflict,
    forbidden: error.status === 401 || error.status === 403
  };
}
