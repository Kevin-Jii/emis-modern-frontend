// Structured field layer for document templates.
// Template protectedFields entries that carry `key` + a known `type` are
// structured fields; legacy shell entries ({id, kind:'template', ...}) are
// preserved untouched and never treated as fields.
export type DocumentFieldType =
  | 'text' | 'textarea' | 'number' | 'date' | 'datetime'
  | 'select' | 'radio' | 'checkbox' | 'boolean';

export type DocumentFieldOption = {label: string; value: string};

export type DocumentFieldDef = {
  key: string;
  label: string;
  type: DocumentFieldType;
  section?: string;
  required?: boolean;
  readonly?: boolean;
  placeholder?: string;
  defaultValue?: unknown;
  options?: DocumentFieldOption[];
  dictionaryType?: string;
  knowledge?: {libraryCode?: string; nodeCode?: string};
  [extra: string]: unknown;
};

export type DocumentSectionDef = {key: string; label: string; fields: DocumentFieldDef[]};
export type FieldValues = Record<string, unknown>;
export type FieldIssue = {key: string; label: string; reason: string};

export const FIELD_TYPES: Array<{value: DocumentFieldType; label: string}> = [
  {value: 'text', label: '单行文本'},
  {value: 'textarea', label: '多行文本'},
  {value: 'number', label: '数字'},
  {value: 'date', label: '日期'},
  {value: 'datetime', label: '日期时间'},
  {value: 'select', label: '下拉单选'},
  {value: 'radio', label: '单选'},
  {value: 'checkbox', label: '多选'},
  {value: 'boolean', label: '是否'}
];

const TYPE_SET = new Set<string>(FIELD_TYPES.map(item => item.value));

export function isStructuredField(raw: unknown): raw is DocumentFieldDef {
  if (!raw || typeof raw !== 'object') return false;
  const row = raw as Record<string, unknown>;
  return typeof row.key === 'string' && row.key.trim() !== '' && TYPE_SET.has(String(row.type || ''));
}

export function normalizeFieldDef(raw: Record<string, unknown>): DocumentFieldDef {
  const options = Array.isArray(raw.options)
    ? raw.options.map(option => {
        if (option && typeof option === 'object') {
          const row = option as Record<string, unknown>;
          return {label: String(row.label ?? row.value ?? ''), value: String(row.value ?? row.label ?? '')};
        }
        return {label: String(option), value: String(option)};
      }).filter(option => option.value !== '')
    : undefined;
  const knowledge = raw.knowledge && typeof raw.knowledge === 'object'
    ? raw.knowledge as {libraryCode?: unknown; nodeCode?: unknown}
    : undefined;
  return {
    ...raw,
    key: String(raw.key).trim(),
    label: String(raw.label || raw.key).trim(),
    type: (TYPE_SET.has(String(raw.type)) ? raw.type : 'text') as DocumentFieldType,
    section: raw.section ? String(raw.section) : undefined,
    required: Boolean(raw.required),
    readonly: Boolean(raw.readonly),
    placeholder: raw.placeholder ? String(raw.placeholder) : undefined,
    options,
    dictionaryType: raw.dictionaryType ? String(raw.dictionaryType) : undefined,
    knowledge: knowledge
      ? {libraryCode: knowledge.libraryCode ? String(knowledge.libraryCode) : undefined, nodeCode: knowledge.nodeCode ? String(knowledge.nodeCode) : undefined}
      : undefined
  };
}

/** Structured fields from a template's protectedFields (legacy entries skipped). */
export function structuredFieldsOf(protectedFields: unknown): DocumentFieldDef[] {
  if (!Array.isArray(protectedFields)) return [];
  const seen = new Set<string>();
  return protectedFields.filter(isStructuredField)
    .map(raw => normalizeFieldDef(raw as Record<string, unknown>))
    .filter(field => (seen.has(field.key) ? false : (seen.add(field.key), true)));
}

/** Merge edited structured fields back, preserving legacy shell entries. */
export function mergeProtectedFields(existing: unknown, fields: DocumentFieldDef[]): Array<Record<string, unknown>> {
  const legacy = Array.isArray(existing)
    ? existing.filter(item => !isStructuredField(item)) as Array<Record<string, unknown>>
    : [];
  return [...legacy, ...fields.map(field => ({...field}))];
}

export function sectionsOf(fields: DocumentFieldDef[], declared?: Array<{key?: string; label?: string; title?: string}>): DocumentSectionDef[] {
  const order: string[] = [];
  const labels = new Map<string, string>();
  (declared || []).forEach(section => {
    const key = String(section.key || section.label || section.title || '').trim();
    if (key && !labels.has(key)) { order.push(key); labels.set(key, String(section.label || section.title || key)); }
  });
  const grouped = new Map<string, DocumentFieldDef[]>();
  fields.forEach(field => {
    const key = field.section?.trim() || '基本信息';
    if (!grouped.has(key)) { grouped.set(key, []); if (!labels.has(key)) { order.push(key); labels.set(key, key); } }
    grouped.get(key)!.push(field);
  });
  return order.filter(key => grouped.has(key)).map(key => ({key, label: labels.get(key) || key, fields: grouped.get(key)!}));
}

export function defaultFieldValues(fields: DocumentFieldDef[], existing?: FieldValues | null): FieldValues {
  const values: FieldValues = {...(existing || {})};
  fields.forEach(field => {
    if (values[field.key] === undefined && field.defaultValue !== undefined) values[field.key] = field.defaultValue;
    if (values[field.key] === undefined && field.type === 'checkbox') values[field.key] = [];
  });
  return values;
}

export function isFieldEmpty(field: DocumentFieldDef, value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'boolean') return false;
  return String(value).trim() === '';
}

/** Client-side QC mirroring server 422 DOCUMENT_FIELDS_INCOMPLETE. */
export function validateFieldValues(fields: DocumentFieldDef[], values: FieldValues): {missing: FieldIssue[]; invalid: FieldIssue[]} {
  const missing: FieldIssue[] = [];
  const invalid: FieldIssue[] = [];
  fields.forEach(field => {
    const value = values[field.key];
    if (isFieldEmpty(field, value)) {
      if (field.required) missing.push({key: field.key, label: field.label, reason: '必填未填'});
      return;
    }
    if (field.type === 'number' && !Number.isFinite(Number(value))) {
      invalid.push({key: field.key, label: field.label, reason: '须为数字'});
    }
    if ((field.type === 'select' || field.type === 'radio') && field.options?.length
      && !field.options.some(option => option.value === String(value))) {
      invalid.push({key: field.key, label: field.label, reason: '不在可选范围内'});
    }
    if (field.type === 'checkbox' && field.options?.length && Array.isArray(value)
      && value.some(item => !field.options!.some(option => option.value === String(item)))) {
      invalid.push({key: field.key, label: field.label, reason: '含不在可选范围内的选项'});
    }
  });
  return {missing, invalid};
}

export function fieldDisplayValue(field: DocumentFieldDef, value: unknown): string {
  if (isFieldEmpty(field, value)) return '';
  const labelOf = (item: unknown) => field.options?.find(option => option.value === String(item))?.label ?? String(item);
  if (Array.isArray(value)) return value.map(labelOf).join('、');
  if (typeof value === 'boolean') return value ? '是' : '否';
  return labelOf(value);
}

/** {{field.<key>}} placeholder used in template bodyHtml; server composes when contentHtml is empty. */
export function fieldPlaceholder(field: Pick<DocumentFieldDef, 'key'>): string {
  return `{{field.${field.key}}}`;
}
