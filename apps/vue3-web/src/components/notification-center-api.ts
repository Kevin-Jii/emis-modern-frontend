export type NotificationCategory = 'critical' | 'consultation' | 'bed' | 'exam' | 'review';

export const NOTIFICATION_CHANGED_EVENT = 'emis:notifications-changed';

export function announceNotificationChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(NOTIFICATION_CHANGED_EVENT));
}

export type NotificationCenterItem = {
  id: string;
  category: NotificationCategory;
  title: string;
  description: string;
  patientName: string;
  sourceName: string;
  occurredAt: string;
  read: boolean;
  link: string;
};

export type NotificationListResult = {
  items: NotificationCenterItem[];
  unreadCount: number;
  unreadByCategory: Partial<Record<NotificationCategory, number>>;
};

export type NotificationApiContext = {
  apiBaseUrl: string;
  accessToken?: string;
};

export type NotificationStreamUpdate =
  | {type: 'replace'; items: NotificationCenterItem[]}
  | {type: 'upsert'; item: NotificationCenterItem}
  | {type: 'read'; id: string}
  | {type: 'read-all'};

export class NotificationCenterApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'NotificationCenterApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
  items?: unknown;
  list?: unknown;
  rows?: unknown;
  records?: unknown;
};

const categoryLabels: Record<NotificationCategory, string> = {
  critical: '危急值',
  consultation: '会诊',
  bed: '床位',
  exam: '检查完成',
  review: '待审核'
};

function firstValue(source: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const matchedKey = Object.keys(source).find(candidate => candidate.toLocaleLowerCase() === key.toLocaleLowerCase());
    const value = matchedKey ? source[matchedKey] : undefined;
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

function stringValue(source: Record<string, unknown>, ...keys: string[]) {
  const value = firstValue(source, ...keys);
  return value === undefined ? '' : String(value).trim();
}

function numberValue(source: Record<string, unknown>, ...keys: string[]) {
  const value = firstValue(source, ...keys);
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : undefined;
}

function notificationCategory(value: unknown): NotificationCategory | null {
  const normalized = String(value || '').trim().toLocaleLowerCase().replace(/[\s_-]+/g, '');
  if (!normalized) return null;
  if (normalized.includes('critical') || normalized.includes('danger') || normalized.includes('危急')) return 'critical';
  if (normalized.includes('consult') || normalized.includes('会诊')) return 'consultation';
  if (normalized.includes('bed') || normalized.includes('床位')) return 'bed';
  if (normalized.includes('exam') || normalized.includes('inspection') || normalized.includes('checkcomplete') || normalized.includes('检查完成')) return 'exam';
  if (normalized.includes('review') || normalized.includes('audit') || normalized.includes('approval') || normalized.includes('审核')) return 'review';
  return null;
}

function notificationRead(source: Record<string, unknown>) {
  const value = firstValue(source, 'read', 'isRead', 'readFlag', 'readStatus');
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  return ['1', 'true', 'read', 'yes', '已读'].includes(String(value || '').trim().toLocaleLowerCase());
}

function recordsFrom(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return [];
  const source = value as ApiEnvelope<unknown>;
  const records = source.items ?? source.list ?? source.rows ?? source.records;
  if (Array.isArray(records)) return records;
  return source.data === value ? [] : recordsFrom(source.data);
}

function notificationTimestamp(item: NotificationCenterItem) {
  const value = item.occurredAt.trim();
  if (!value) return Number.NEGATIVE_INFINITY;
  if (/^\d{10,13}$/.test(value)) {
    const timestamp = Number(value);
    return value.length === 10 ? timestamp * 1000 : timestamp;
  }
  const timestamp = Date.parse(value.replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T'));
  return Number.isFinite(timestamp) ? timestamp : Number.NEGATIVE_INFINITY;
}

export function sortNotifications(items: NotificationCenterItem[]) {
  return [...items].sort((left, right) => notificationTimestamp(right) - notificationTimestamp(left));
}

export function normalizeNotificationRecord(value: unknown, index = 0): NotificationCenterItem | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const category = notificationCategory(firstValue(source, 'category', 'type', 'notificationType', 'messageType', 'bizType', 'kind'));
  if (!category) return null;
  const occurredAt = stringValue(source, 'occurredAt', 'createdAt', 'createTime', 'pushTime', 'time', 'timestamp');
  const title = stringValue(source, 'title', 'subject', 'name') || categoryLabels[category];
  const description = stringValue(source, 'description', 'content', 'message', 'summary', 'detail');
  const id = stringValue(source, 'id', 'notificationId', 'messageId', 'noticeId')
    || `${category}-${occurredAt || 'unknown'}-${index}`;
  return {
    id,
    category,
    title,
    description,
    patientName: stringValue(source, 'patientName', 'cstNam', 'patient', 'patientDisplayName'),
    sourceName: stringValue(source, 'sourceName', 'departmentName', 'deptName', 'source', 'bizName'),
    occurredAt,
    read: notificationRead(source),
    link: stringValue(source, 'link', 'url', 'path', 'route')
  };
}

export function notificationsFromPayload(value: unknown) {
  return sortNotifications(recordsFrom(value)
    .map((record, index) => normalizeNotificationRecord(record, index))
    .filter((item): item is NotificationCenterItem => Boolean(item)));
}

function unreadStatistics(value: unknown, items: NotificationCenterItem[]) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const nested = firstValue(source, 'unreadStatistics', 'unreadStats', 'statistics', 'stats');
  const statistics = nested && typeof nested === 'object' && !Array.isArray(nested)
    ? nested as Record<string, unknown>
    : {};
  const unreadCount = numberValue(source, 'unreadCount', 'unreadTotal', 'totalUnread', 'unread')
    ?? numberValue(statistics, 'unreadCount', 'unreadTotal', 'totalUnread', 'total')
    ?? items.filter(item => !item.read).length;
  const countsValue = firstValue(source, 'categoryCounts', 'unreadByType', 'typeUnreadCounts', 'unreadCounts', 'countsByType')
    ?? firstValue(statistics, 'categoryCounts', 'unreadByType', 'typeUnreadCounts', 'unreadCounts', 'countsByType', 'types');
  const unreadByCategory: Partial<Record<NotificationCategory, number>> = {};
  if (countsValue && typeof countsValue === 'object' && !Array.isArray(countsValue)) {
    Object.entries(countsValue as Record<string, unknown>).forEach(([key, count]) => {
      const category = notificationCategory(key);
      const normalizedCount = Number(count);
      if (category && Number.isFinite(normalizedCount)) unreadByCategory[category] = Math.max(0, normalizedCount);
    });
  } else if (Array.isArray(countsValue)) {
    countsValue.forEach(value => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return;
      const entry = value as Record<string, unknown>;
      const category = notificationCategory(firstValue(entry, 'type', 'category', 'notificationType'));
      const count = numberValue(entry, 'count', 'unreadCount', 'value');
      if (category && count !== undefined) unreadByCategory[category] = count;
    });
  }
  const localCounts = items.reduce<Partial<Record<NotificationCategory, number>>>((result, item) => {
    if (!item.read) result[item.category] = (result[item.category] || 0) + 1;
    return result;
  }, {});
  (Object.keys(categoryLabels) as NotificationCategory[]).forEach(category => {
    if (unreadByCategory[category] === undefined) unreadByCategory[category] = localCounts[category] || 0;
  });
  return {unreadCount, unreadByCategory};
}

function notificationUrl(context: NotificationApiContext, path = '') {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/notifications${path}`;
}

async function requestJson<T>(
  context: NotificationApiContext,
  path: string,
  options: {method?: string; query?: Record<string, string | number | undefined>; body?: unknown} = {}
): Promise<ApiEnvelope<T>> {
  const target = new URL(notificationUrl(context, path), window.location.origin);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && String(value) !== '') target.searchParams.set(key, String(value));
  });
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;

  let response: Response;
  try {
    response = await fetch(target, {
      method: options.method || 'GET',
      credentials: 'include',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
  } catch (error) {
    throw new NotificationCenterApiError(error instanceof Error ? error.message : '消息中心接口请求失败', 0);
  }
  if (response.status === 204) return {};

  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new NotificationCenterApiError(`消息中心接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new NotificationCenterApiError(
      payload.message || payload.msg || `消息中心接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload;
}

export async function listNotifications(context: NotificationApiContext, category?: NotificationCategory) {
  const backendCategory = category ? {
    critical: 'CRITICAL_VALUE',
    consultation: 'CONSULTATION',
    bed: 'BED',
    exam: 'EXAM_COMPLETED',
    review: 'PENDING_REVIEW'
  }[category] : undefined;
  const payload = await requestJson<unknown>(context, '', {
    query: {pageNum: 1, pageSize: 100, status: 'all', category: backendCategory}
  });
  const data = payload.data === undefined ? payload : payload.data;
  const items = notificationsFromPayload(data);
  const statisticsSource = {
    ...(data && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : {}),
    ...payload
  };
  const statistics = unreadStatistics(statisticsSource, items);
  return {items, ...statistics} satisfies NotificationListResult;
}

export async function markNotificationRead(context: NotificationApiContext, notificationId: string) {
  await requestJson(context, `/${encodeURIComponent(notificationId)}/read`, {method: 'PUT'});
}

export async function markAllNotificationsRead(context: NotificationApiContext) {
  await requestJson(context, '/read-all', {method: 'PUT'});
}

export function notificationStreamUrl(context: NotificationApiContext, configuredUrl = '') {
  return new URL(configuredUrl || notificationUrl(context, '/stream'), window.location.origin).toString();
}

export function parseNotificationSseEventBlock(block: string) {
  let eventType = 'message';
  const dataLines: string[] = [];
  block.replace(/\r\n/g, '\n').split('\n').forEach(line => {
    if (!line || line.startsWith(':')) return;
    const separator = line.indexOf(':');
    const field = separator === -1 ? line : line.slice(0, separator);
    const rawValue = separator === -1 ? '' : line.slice(separator + 1);
    const fieldValue = rawValue.startsWith(' ') ? rawValue.slice(1) : rawValue;
    if (field === 'event') eventType = fieldValue || 'message';
    if (field === 'data') dataLines.push(fieldValue);
  });
  if (!dataLines.length) return null;
  const dataText = dataLines.join('\n');
  let data: unknown = dataText;
  try {
    data = JSON.parse(dataText) as unknown;
  } catch {
    // Plain text event payloads are passed through for backend compatibility.
  }
  return parseNotificationStreamUpdate(eventType === 'message' ? data : {event: eventType, data});
}

export function parseNotificationStreamUpdate(value: unknown): NotificationStreamUpdate | null {
  let payload = value;
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload) as unknown;
    } catch {
      return null;
    }
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    const items = notificationsFromPayload(payload);
    return items.length ? {type: 'replace', items} : null;
  }

  const source = payload as Record<string, unknown>;
  const eventType = stringValue(source, 'event', 'eventType', 'type', 'action').toLocaleLowerCase().replace(/[._-]+/g, '');
  const body = firstValue(source, 'data', 'payload', 'notification') ?? source;
  if (eventType.includes('readall') || eventType.includes('allread')) return {type: 'read-all'};
  if (eventType.includes('snapshot') || eventType.includes('list')) {
    return {type: 'replace', items: notificationsFromPayload(body)};
  }
  if (eventType.includes('read')) {
    const bodySource = body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : source;
    const id = stringValue(bodySource, 'id', 'notificationId', 'messageId', 'noticeId');
    return id ? {type: 'read', id} : null;
  }
  if (Array.isArray(body) || (body && typeof body === 'object' && !Array.isArray(body)
    && ['items', 'list', 'rows', 'records'].some(key => key in body))) {
    return {type: 'replace', items: notificationsFromPayload(body)};
  }
  const item = normalizeNotificationRecord(body);
  return item ? {type: 'upsert', item} : null;
}

export function applyNotificationStreamUpdate(
  items: NotificationCenterItem[],
  update: NotificationStreamUpdate
) {
  if (update.type === 'replace') return sortNotifications(update.items);
  if (update.type === 'read-all') return items.map(item => ({...item, read: true}));
  if (update.type === 'read') return items.map(item => item.id === update.id ? {...item, read: true} : item);
  return sortNotifications([update.item, ...items.filter(item => item.id !== update.item.id)]);
}
