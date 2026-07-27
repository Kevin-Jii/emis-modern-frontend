import {PersonnelMaintainApiError, type PersonnelMaintainApiContext, type PersonnelPermissions} from './personnel-maintain-api';

export type PersonnelScheduleShift = {
  code: string;
  name: string;
  shortName: string;
  startTime: string;
  endTime: string;
  category: 'day' | 'evening' | 'night' | 'leave' | 'rest' | 'other';
};

export type PersonnelScheduleAssignment = {
  date: string;
  shiftCode: string;
  shiftName: string;
  note: string;
};

export type PersonnelScheduleRow = {
  staffId: number;
  empId: string;
  empName: string;
  departmentId: number;
  departmentName: string;
  position: string;
  hierarchy: string;
  version: number;
  assignments: Record<string, string>;
};

export type PersonnelScheduleWeek = {
  weekStart: string;
  rows: PersonnelScheduleRow[];
  shifts: PersonnelScheduleShift[];
  permissions: PersonnelPermissions;
  version: number;
};

export type PersonnelScheduleSaveInput = {
  weekStart: string;
  version: number;
  rows: Array<{
    staffId: number;
    empId: string;
    version: number;
    assignments: PersonnelScheduleAssignment[];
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
  const code = stringValue(source, ['code', 'shiftCode', 'banciCode', 'bcCode', 'id', 'shiftId']);
  const name = stringValue(source, ['name', 'shiftName', 'banciName', 'bcName', 'label'], code);
  if (!code) return null;
  const categoryValue = stringValue(source, ['category', 'shiftType', 'type']);
  return {
    code,
    name,
    shortName: stringValue(source, ['shortName', 'abbreviation', 'shortLabel'], name.slice(0, 2)),
    startTime: stringValue(source, ['startTime', 'beginTime', 'bcStartTime']),
    endTime: stringValue(source, ['endTime', 'finishTime', 'bcEndTime']),
    category: normalizedCategory(categoryValue, name)
  };
}

function normalizeAssignment(value: unknown, fallbackDate = ''): PersonnelScheduleAssignment | null {
  if (typeof value === 'string' || typeof value === 'number') {
    const shiftCode = String(value).trim();
    return fallbackDate && shiftCode ? {date: fallbackDate, shiftCode, shiftName: shiftCode, note: ''} : null;
  }
  const source = objectValue(value);
  const date = stringValue(source, ['date', 'scheduleDate', 'workDate', 'pbDate', 'rq'], fallbackDate).slice(0, 10);
  const shiftCode = stringValue(source, ['shiftCode', 'code', 'banciCode', 'bcCode', 'shiftId', 'bcid']);
  if (!date || !shiftCode) return null;
  return {
    date,
    shiftCode,
    shiftName: stringValue(source, ['shiftName', 'name', 'banciName', 'bcName'], shiftCode),
    note: stringValue(source, ['note', 'remark', 'memo', 'bz'])
  };
}

function normalizeAssignments(source: UnknownRecord) {
  const assignments: Record<string, string> = {};
  const names = new Map<string, string>();
  const raw = source.assignments ?? source.schedule ?? source.schedules ?? source.days ?? source.details ?? source.detailList;
  if (Array.isArray(raw)) {
    raw.forEach(value => {
      const assignment = normalizeAssignment(value);
      if (!assignment) return;
      assignments[assignment.date] = assignment.shiftCode;
      names.set(assignment.shiftCode, assignment.shiftName);
    });
  } else {
    Object.entries(objectValue(raw)).forEach(([date, value]) => {
      const assignment = normalizeAssignment(value, date);
      if (!assignment) return;
      assignments[assignment.date] = assignment.shiftCode;
      names.set(assignment.shiftCode, assignment.shiftName);
    });
  }
  return {assignments, names};
}

function normalizeRow(value: unknown) {
  const source = objectValue(value);
  const {assignments, names} = normalizeAssignments(source);
  const staffId = numberValue(source, ['staffId', 'id', 'personnelId', 'ryid']);
  const empId = stringValue(source, ['empId', 'employeeNumber', 'employeeNo', 'empid', 'gh']);
  const empName = stringValue(source, ['empName', 'employeeName', 'name', 'xm']);
  if (!staffId && !empId && !empName) return null;
  return {
    row: {
      staffId,
      empId,
      empName,
      departmentId: numberValue(source, ['departmentId', 'deptId', 'ksid']),
      departmentName: stringValue(source, ['departmentName', 'deptName', 'ksmc']),
      position: stringValue(source, ['position', 'jobTitle', 'zw']),
      hierarchy: stringValue(source, ['hierarchy', 'level', 'cj']),
      version: numberValue(source, ['version'], 0),
      assignments
    } satisfies PersonnelScheduleRow,
    names
  };
}

function normalizePermissions(value: unknown): PersonnelPermissions {
  const source = objectValue(value);
  return {
    query: booleanValue(source, ['query', 'canQuery'], true),
    create: booleanValue(source, ['create', 'canCreate']),
    update: booleanValue(source, ['update', 'canUpdate']),
    delete: booleanValue(source, ['delete', 'canDelete'])
  };
}

export function normalizePersonnelScheduleWeek(value: unknown, requestedWeekStart: string): PersonnelScheduleWeek {
  const source = Array.isArray(value) ? {rows: value} : objectValue(value);
  const rawRows = arrayValue(source.rows ?? source.staff ?? source.scheduleRows ?? source.list ?? source.records);
  const assignmentNames = new Map<string, string>();
  const rows = rawRows.flatMap(value => {
    const normalized = normalizeRow(value);
    if (!normalized) return [];
    normalized.names.forEach((name, code) => assignmentNames.set(code, name));
    return [normalized.row];
  });
  const shifts = arrayValue(source.shifts ?? source.shiftOptions ?? source.banciList ?? source.classes)
    .flatMap(value => {
      const shift = normalizeShift(value);
      return shift ? [shift] : [];
    });
  const knownCodes = new Set(shifts.map(shift => shift.code));
  assignmentNames.forEach((name, code) => {
    if (!knownCodes.has(code)) shifts.push({
      code,
      name,
      shortName: name.slice(0, 2),
      startTime: '',
      endTime: '',
      category: normalizedCategory(code, name)
    });
  });
  return {
    weekStart: stringValue(source, ['weekStart', 'startDate', 'date'], requestedWeekStart).slice(0, 10),
    rows,
    shifts,
    permissions: normalizePermissions(source.permissions),
    version: numberValue(source, ['version'], 0)
  };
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

/** GET /api/v1/projects/{projectId}/personnel/pai-ban-by-date?weekStart=YYYY-MM-DD. */
export async function getPersonnelScheduleWeek(context: PersonnelMaintainApiContext, weekStart: string) {
  const data = await requestJson<unknown>(resourceUrl(context, '/personnel/pai-ban-by-date'), context, {
    method: 'GET',
    query: {weekStart}
  });
  return normalizePersonnelScheduleWeek(data, weekStart);
}

/** PUT /api/v1/projects/{projectId}/personnel/update-pai-ban-by-date. */
export async function savePersonnelScheduleWeek(context: PersonnelMaintainApiContext, input: PersonnelScheduleSaveInput) {
  const data = await requestJson<unknown>(resourceUrl(context, '/personnel/update-pai-ban-by-date'), context, {
    method: 'PUT',
    body: input
  });
  return data === undefined || data === null ? undefined : normalizePersonnelScheduleWeek(data, input.weekStart);
}
