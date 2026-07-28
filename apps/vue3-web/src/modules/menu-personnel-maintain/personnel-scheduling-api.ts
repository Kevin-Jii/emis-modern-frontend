import {PersonnelMaintainApiError, type PersonnelMaintainApiContext, type PersonnelPermissions} from './personnel-maintain-api';

export type PersonnelScheduleShift = {
  code: string;
  name: string;
  shortName: string;
  startTime: string;
  endTime: string;
  category: 'day' | 'evening' | 'night' | 'leave' | 'rest' | 'other';
};

export type PersonnelScheduleRow = {
  staffId: number;
  userId: number;
  empId: string;
  empName: string;
  departmentId: number;
  departmentName: string;
  position: string;
  hierarchy: string;
  seniority: string;
  assignments: Record<string, string>;
  versions: Record<string, number>;
};

export type PersonnelScheduleWeek = {
  weekStart: string;
  weekDates: string[];
  rows: PersonnelScheduleRow[];
  shifts: PersonnelScheduleShift[];
  permissions: PersonnelPermissions;
};

export type PersonnelScheduleSaveInput = {
  weekDates: string[];
  rows: Array<{
    staffId: number;
    userId: number;
    empid: string;
    empname: string;
    cengji: string;
    gongling: string;
    paiban: Record<string, number | null>;
    versions: Record<string, number>;
  }>;
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

type UnknownRecord = Record<string, unknown>;

function objectValue(value: unknown): UnknownRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as UnknownRecord : {};
}

function arrayValue(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stringValue(source: UnknownRecord, keys: string[], fallback = '') {
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim();
  }
  return fallback;
}

function numberValue(source: UnknownRecord, keys: string[], fallback = 0) {
  for (const key of keys) {
    const rawValue = source[key];
    if (rawValue === undefined || rawValue === null || rawValue === '') continue;
    const value = Number(rawValue);
    if (Number.isFinite(value)) return value;
  }
  return fallback;
}

function booleanValue(source: UnknownRecord, keys: string[], fallback = false) {
  for (const key of keys) {
    const value = source[key];
    if (value === undefined || value === null || value === '') continue;
    if (typeof value === 'string') return !['0', 'false', 'no', 'off'].includes(value.toLowerCase());
    return Boolean(value);
  }
  return fallback;
}

function normalizedCategory(value: string, name: string): PersonnelScheduleShift['category'] {
  const marker = `${value} ${name}`.toLowerCase();
  if (/夜|night/.test(marker)) return 'night';
  if (/晚|evening|swing/.test(marker)) return 'evening';
  if (/白|日|早|day|morning/.test(marker)) return 'day';
  if (/假|leave|事假|病假|年休/.test(marker)) return 'leave';
  if (/休|off|rest/.test(marker)) return 'rest';
  return 'other';
}

function normalizeShift(value: unknown): PersonnelScheduleShift | null {
  const source = objectValue(value);
  const code = stringValue(source, ['banciId', 'shiftId', 'id']);
  const name = stringValue(source, ['banciName', 'shiftName', 'name'], code);
  if (!code) return null;
  return {
    code,
    name,
    shortName: name.slice(0, 2),
    startTime: stringValue(source, ['startBsz', 'startTime']),
    endTime: stringValue(source, ['endBsz', 'endTime']),
    category: normalizedCategory(stringValue(source, ['banshizhi', 'bancisd']), name)
  };
}

function normalizeAssignments(source: UnknownRecord) {
  const assignments: Record<string, string> = {};
  Object.entries(objectValue(source.paiban)).forEach(([date, value]) => {
    if (value === undefined || value === null || value === '') return;
    const shiftId = Number(value);
    if (Number.isInteger(shiftId) && shiftId > 0) assignments[date] = String(shiftId);
  });
  return assignments;
}

function normalizeVersions(source: UnknownRecord, weekDates: string[]) {
  const rawVersions = objectValue(source.versions);
  return Object.fromEntries(weekDates.map(date => {
    const version = Number(rawVersions[date]);
    return [date, Number.isInteger(version) && version >= 0 ? version : 0];
  }));
}

function normalizeRow(value: unknown, weekDates: string[]): PersonnelScheduleRow | null {
  const source = objectValue(value);
  const staffId = numberValue(source, ['staffId']);
  const empId = stringValue(source, ['empid', 'empId']);
  const empName = stringValue(source, ['empname', 'empName']);
  if (!staffId && !empId && !empName) return null;
  return {
    staffId,
    userId: numberValue(source, ['userId']),
    empId,
    empName,
    departmentId: 0,
    departmentName: '',
    position: '',
    hierarchy: stringValue(source, ['cengji', 'hierarchy']),
    seniority: stringValue(source, ['gongling', 'seniority']),
    assignments: normalizeAssignments(source),
    versions: normalizeVersions(source, weekDates)
  };
}

function normalizePermissions(value: unknown): PersonnelPermissions {
  const source = objectValue(value);
  return {
    query: booleanValue(source, ['query', 'canQuery']),
    create: booleanValue(source, ['create', 'canCreate']),
    update: booleanValue(source, ['update', 'canUpdate']),
    delete: booleanValue(source, ['delete', 'canDelete'])
  };
}

function formatDate(value: Date) {
  return [value.getFullYear(), value.getMonth() + 1, value.getDate()]
    .map((part, index) => index === 0 ? String(part) : String(part).padStart(2, '0'))
    .join('-');
}

export function personnelScheduleWeekDates(weekStart: string) {
  const parts = weekStart.split('-').map(Number);
  const start = new Date(parts[0] || 1970, (parts[1] || 1) - 1, parts[2] || 1);
  return Array.from({length: 7}, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    return formatDate(date);
  });
}

export function normalizePersonnelScheduleWeek(
  value: unknown,
  requestedWeekStart: string,
  shifts: PersonnelScheduleShift[] = []
): PersonnelScheduleWeek {
  const source = objectValue(value);
  const rawWeekDates = arrayValue(source.weekDates).map(value => String(value).slice(0, 10)).filter(Boolean);
  const weekDates = rawWeekDates.length ? rawWeekDates : personnelScheduleWeekDates(requestedWeekStart);
  return {
    weekStart: weekDates[0] || requestedWeekStart,
    weekDates,
    rows: arrayValue(source.rows).flatMap(value => {
      const row = normalizeRow(value, weekDates);
      return row ? [row] : [];
    }),
    shifts,
    permissions: normalizePermissions(source.permissions)
  };
}

function normalizeShiftList(value: unknown) {
  return arrayValue(objectValue(value).rows).flatMap(value => {
    const shift = normalizeShift(value);
    return shift ? [shift] : [];
  });
}

function resourceUrl(context: PersonnelMaintainApiContext, path: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId.trim()) {
    throw new PersonnelMaintainApiError('未配置项目 ID，无法请求排班数据', 400, 'PROJECT_REQUIRED');
  }
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

async function requestJson<T>(
  url: string,
  context: PersonnelMaintainApiContext,
  options: {method: string; query?: Record<string, unknown>; body?: unknown}
): Promise<T> {
  const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
  const target = new URL(url, origin);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') target.searchParams.set(key, String(value));
  });
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  const response = await fetch(target, {
    method: options.method,
    credentials: 'include',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  if (response.status === 204) return undefined as T;
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new PersonnelMaintainApiError(`排班接口返回了无效响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new PersonnelMaintainApiError(
      payload.message || payload.msg || `排班接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

/** GET weekly schedules and the active shift dictionary required to edit them. */
export async function getPersonnelScheduleWeek(context: PersonnelMaintainApiContext, weekStart: string) {
  const weekDates = personnelScheduleWeekDates(weekStart);
  const [scheduleData, shiftData] = await Promise.all([
    requestJson<unknown>(resourceUrl(context, '/personnel/pai-ban-by-date'), context, {
      method: 'GET',
      query: {weekDate: weekDates.join(',')}
    }),
    requestJson<unknown>(resourceUrl(context, '/personnel/jizhen-paiban-list'), context, {
      method: 'GET',
      query: {useflag: 1, pageNum: 1, pageSize: 200}
    })
  ]);
  return normalizePersonnelScheduleWeek(scheduleData, weekStart, normalizeShiftList(shiftData));
}

/** PUT /api/v1/projects/{projectId}/personnel/update-pai-ban-by-date. */
export async function savePersonnelScheduleWeek(context: PersonnelMaintainApiContext, input: PersonnelScheduleSaveInput) {
  const data = await requestJson<unknown>(resourceUrl(context, '/personnel/update-pai-ban-by-date'), context, {
    method: 'PUT',
    body: input
  });
  return data === undefined || data === null ? undefined : normalizePersonnelScheduleWeek(data, input.weekDates[0] || '');
}
