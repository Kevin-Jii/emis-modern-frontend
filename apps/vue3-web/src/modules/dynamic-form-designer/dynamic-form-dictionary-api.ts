import type {DynamicFormOption} from './dynamic-form-types';

export type DynamicFormDictionaryContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

type DictionaryItem = {
  infocode?: string | number;
  info?: string;
  value?: string | number;
  label?: string;
};

type DictionaryPayload = {
  itemsByType?: Record<string, DictionaryItem[]>;
};

type ApiResponse<T> = {
  code?: number;
  message?: string;
  msg?: string;
  data?: T;
};

const optionCache = new Map<string, DynamicFormOption[]>();
const pendingByCode = new Map<string, Promise<DynamicFormOption[]>>();

function contextKey(context: DynamicFormDictionaryContext) {
  return `${context.apiBaseUrl.replace(/\/$/, '')}|${context.projectId}`;
}

function dictionaryKey(context: DynamicFormDictionaryContext, code: string) {
  return `${contextKey(context)}|${code}`;
}

function normalizeOptions(code: string, items: DictionaryItem[] | undefined): DynamicFormOption[] {
  return (Array.isArray(items) ? items : []).flatMap((item, index) => {
    const value = item.infocode ?? item.value;
    const label = item.info ?? item.label ?? value;
    if (value === undefined || value === null || label === undefined || label === null) return [];
    return [{
      id: `dictionary:${code}:${String(value)}:${index}`,
      label: String(label),
      value: String(value)
    }];
  });
}

async function requestDictionaries(context: DynamicFormDictionaryContext, codes: string[]) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  const target = new URL(
    `${base}/v1/projects/${encodeURIComponent(context.projectId)}/dictionaries/items`,
    window.location.origin
  );
  target.searchParams.set('typeCodes', codes.join(','));
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  const response = await fetch(target, {credentials: 'include', headers});
  let payload: ApiResponse<DictionaryPayload>;
  try {
    payload = await response.json() as ApiResponse<DictionaryPayload>;
  } catch {
    throw new Error(`字典接口返回了无法识别的响应（HTTP ${response.status}）`);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new Error(payload.message || payload.msg || `字典加载失败（HTTP ${response.status}）`);
  }
  return payload.data?.itemsByType || (payload as DictionaryPayload).itemsByType || {};
}

export async function loadDynamicFormDictionaries(
  context: DynamicFormDictionaryContext,
  dictionaryCodes: readonly string[]
) {
  const codes = [...new Set(dictionaryCodes.map(code => code.trim()).filter(Boolean))];
  if (!context.projectId || !codes.length) return {};

  const uncached = codes.filter(code => {
    const key = dictionaryKey(context, code);
    return !optionCache.has(key) && !pendingByCode.has(key);
  });
  if (uncached.length) {
    const batch = requestDictionaries(context, uncached);
    for (const code of uncached) {
      const key = dictionaryKey(context, code);
      const pending = batch.then(itemsByType => {
        const options = normalizeOptions(code, itemsByType[code]);
        optionCache.set(key, options);
        return options;
      }).finally(() => {
        if (pendingByCode.get(key) === pending) pendingByCode.delete(key);
      });
      pendingByCode.set(key, pending);
    }
  }

  const entries = await Promise.all(codes.map(async code => {
    const key = dictionaryKey(context, code);
    const options = optionCache.get(key) || await pendingByCode.get(key) || [];
    return [code, options] as const;
  }));
  return Object.fromEntries(entries) as Record<string, DynamicFormOption[]>;
}

export function clearDynamicFormDictionaryCache() {
  optionCache.clear();
  pendingByCode.clear();
}
