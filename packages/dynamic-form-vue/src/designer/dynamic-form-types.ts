export const FORM_FIELD_TYPES = [
  'text',
  'textarea',
  'number',
  'search-input',
  'select',
  'radio',
  'checkbox',
  'image',
  'signature',
  'table',
  'score',
  'face-score',
  'date',
  'datetime',
  'switch',
  'section',
  'divider',
  'layout'
] as const;

export type DynamicFormFieldType = typeof FORM_FIELD_TYPES[number];
export type DynamicFormStatus = 'draft' | 'published' | 'archived';
export type DynamicFormScalarValue = string | number | boolean | null;
export type DynamicFormTableCellValue = DynamicFormScalarValue | string[];
export type DynamicFormTableRow = Record<string, DynamicFormTableCellValue>;
export type DynamicFormValue = DynamicFormScalarValue | string[] | DynamicFormTableRow[];
export type DynamicFormValues = Record<string, DynamicFormValue>;

export type DynamicFormOption = {
  id: string;
  label: string;
  value: string;
};

export type DynamicFormOptionSource = {
  type: 'static' | 'dictionary';
  dictionaryCode: string;
};

export type DynamicFormImageConfig = {
  maxCount: number;
  maxSizeMb: number;
  accept: string;
  fit: 'cover' | 'contain';
};

export type DynamicFormSignatureConfig = {
  width: number;
  height: number;
  penColor: string;
  lineWidth: number;
};

export type DynamicFormTableColumnType = 'text' | 'number' | 'select' | 'date';

export type DynamicFormTableColumn = {
  id: string;
  key: string;
  label: string;
  type: DynamicFormTableColumnType;
  width: number;
  required: boolean;
  placeholder: string;
  options: DynamicFormOption[];
};

export type DynamicFormTableConfig = {
  columns: DynamicFormTableColumn[];
  minRows: number;
  maxRows: number;
  showIndex: boolean;
  allowAdd: boolean;
  allowDelete: boolean;
};

export type DynamicFormScoreConfig = {
  max: number;
  showValue: boolean;
};

export type DynamicFormSearchConfig = {
  url: string;
  method: 'GET' | 'POST';
  queryParam: string;
  resultPath: string;
  labelField: string;
  valueField: string;
  minChars: number;
  debounceMs: number;
};

export type DynamicFormValidation = {
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  message?: string;
};

export type DynamicFormConditionOperator =
  | 'equals'
  | 'not-equals'
  | 'contains'
  | 'not-empty'
  | 'empty';

export type DynamicFormVisibility = {
  enabled: boolean;
  fieldKey: string;
  operator: DynamicFormConditionOperator;
  value: string;
};

export type DynamicFormPermission = {
  enabled: boolean;
  module: string;
  action: 'query' | 'create' | 'update' | 'delete' | 'execute';
  deniedBehavior: 'hidden' | 'readonly' | 'disabled';
};

export type DynamicFormEventName = 'change' | 'input' | 'focus' | 'blur';
export type DynamicFormActionType = 'toast' | 'refresh-form' | 'call-api' | 'emit-event';

export type DynamicFormEventAction = {
  id: string;
  event: DynamicFormEventName;
  actionType: DynamicFormActionType;
  value: string;
};

export type DynamicFormLayoutColumn = {
  id: string;
  title: string;
  span: 6 | 8 | 12 | 24;
  children: DynamicFormField[];
};

export type DynamicFormLayout = {
  columns: DynamicFormLayoutColumn[];
  gap: 8 | 12 | 16 | 24;
};

export type DynamicFormField = {
  id: string;
  key: string;
  type: DynamicFormFieldType;
  label: string;
  placeholder: string;
  description: string;
  defaultValue: DynamicFormValue;
  span: 6 | 8 | 12 | 24;
  required: boolean;
  readonly: boolean;
  disabled: boolean;
  options: DynamicFormOption[];
  optionSource: DynamicFormOptionSource;
  image: DynamicFormImageConfig | null;
  signature: DynamicFormSignatureConfig | null;
  table: DynamicFormTableConfig | null;
  score: DynamicFormScoreConfig | null;
  search: DynamicFormSearchConfig | null;
  validation: DynamicFormValidation;
  visibility: DynamicFormVisibility;
  permission: DynamicFormPermission;
  events: DynamicFormEventAction[];
  layout: DynamicFormLayout | null;
};

export type DynamicFormSettings = {
  columns: 1 | 2 | 3 | 4;
  labelPosition: 'top' | 'left';
  labelWidth: number;
  size: 'small' | 'default' | 'large';
  submitText: string;
  resetText: string;
  showReset: boolean;
  permissionModule: string;
};

export type DynamicFormVersion = {
  version: number;
  note: string;
  publishedAt: string;
  publishedBy: string;
  fields: DynamicFormField[];
  settings: DynamicFormSettings;
};

export type DynamicFormDefinition = {
  id: string;
  projectId: string;
  code: string;
  name: string;
  description: string;
  status: DynamicFormStatus;
  draftVersion: number;
  publishedVersion: number | null;
  fields: DynamicFormField[];
  settings: DynamicFormSettings;
  versions: DynamicFormVersion[];
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
  storageVersion?: number;
};

export type DynamicFormDraftInput = Pick<DynamicFormDefinition, 'code' | 'name' | 'description'>;

export type FieldPaletteItem = {
  type: DynamicFormFieldType;
  label: string;
  description: string;
  category: '基础字段' | '选择字段' | '高级字段' | '媒体' | '日期与状态' | '布局';
  layoutColumns?: 1 | 2 | 3 | 4;
};

export const FIELD_PALETTE: readonly FieldPaletteItem[] = [
  {type: 'text', label: '单行文本', description: '姓名、编号、简短内容', category: '基础字段'},
  {type: 'textarea', label: '多行文本', description: '病情描述、备注内容', category: '基础字段'},
  {type: 'number', label: '数字', description: '数量、评分、计量值', category: '基础字段'},
  {type: 'search-input', label: '接口检索', description: '调用接口检索并选择数据', category: '高级字段'},
  {type: 'select', label: '下拉选择', description: '单选字典项', category: '选择字段'},
  {type: 'radio', label: '单选组', description: '平铺的互斥选项', category: '选择字段'},
  {type: 'checkbox', label: '多选组', description: '可选择多个选项', category: '选择字段'},
  {type: 'image', label: '图片上传', description: '采集并预览图片', category: '媒体'},
  {type: 'signature', label: '手写签名', description: '鼠标或触控采集签名', category: '媒体'},
  {type: 'table', label: '明细表格', description: '可增删行的结构化明细', category: '高级字段'},
  {type: 'score', label: '评分', description: '0 至 10 分连续评分', category: '高级字段'},
  {type: 'face-score', label: '脸谱评分', description: '疼痛脸谱可视化评分', category: '高级字段'},
  {type: 'date', label: '日期', description: '年、月、日', category: '日期与状态'},
  {type: 'datetime', label: '日期时间', description: '精确到分钟', category: '日期与状态'},
  {type: 'switch', label: '开关', description: '是/否状态', category: '日期与状态'},
  {type: 'section', label: '分组标题', description: '划分表单内容区域', category: '布局'},
  {type: 'divider', label: '分隔线', description: '弱化的内容分隔', category: '布局'},
  {type: 'layout', label: '通栏容器', description: '单列字段容器', category: '布局', layoutColumns: 1},
  {type: 'layout', label: '双列布局', description: '两个并排字段区域', category: '布局', layoutColumns: 2},
  {type: 'layout', label: '三列布局', description: '三个并排字段区域', category: '布局', layoutColumns: 3},
  {type: 'layout', label: '四列布局', description: '四个并排字段区域', category: '布局', layoutColumns: 4}
];

export const DEFAULT_FORM_SETTINGS: DynamicFormSettings = {
  columns: 2,
  labelPosition: 'top',
  labelWidth: 96,
  size: 'default',
  submitText: '提交',
  resetText: '重置',
  showReset: true,
  permissionModule: 'DYNAMIC_FORM'
};

export const DEFAULT_IMAGE_CONFIG: DynamicFormImageConfig = {
  maxCount: 4,
  maxSizeMb: 5,
  accept: 'image/jpeg,image/png,image/webp',
  fit: 'cover'
};

export const DEFAULT_SIGNATURE_CONFIG: DynamicFormSignatureConfig = {
  width: 720,
  height: 240,
  penColor: '#172033',
  lineWidth: 3
};

export const DEFAULT_TABLE_CONFIG: DynamicFormTableConfig = {
  columns: [
    {id: 'column_name', key: 'itemName', label: '项目', type: 'text', width: 180, required: true, placeholder: '请输入项目', options: []},
    {id: 'column_value', key: 'itemValue', label: '内容', type: 'text', width: 220, required: false, placeholder: '请输入内容', options: []}
  ],
  minRows: 0,
  maxRows: 20,
  showIndex: true,
  allowAdd: true,
  allowDelete: true
};

export const DEFAULT_SCORE_CONFIG: DynamicFormScoreConfig = {max: 10, showValue: true};

export const DEFAULT_SEARCH_CONFIG: DynamicFormSearchConfig = {
  url: '',
  method: 'GET',
  queryParam: 'keyword',
  resultPath: 'data.rows',
  labelField: 'name',
  valueField: 'id',
  minChars: 1,
  debounceMs: 300
};

export function createId(prefix: string) {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}_${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function createField(type: DynamicFormFieldType, index = 0, layoutColumns: 1 | 2 | 3 | 4 = 2): DynamicFormField {
  const palette = FIELD_PALETTE.find(item => item.type === type && (type !== 'layout' || item.layoutColumns === layoutColumns));
  const structural = type === 'section' || type === 'divider' || type === 'layout';
  const optionField = type === 'select' || type === 'radio' || type === 'checkbox';
  const id = createId('field');
  const label = type === 'section'
    ? '信息分组'
    : type === 'divider'
      ? '分隔线'
      : type === 'layout'
        ? `${layoutColumns === 1 ? '通栏' : `${layoutColumns} 列`}布局`
        : palette?.label || '新字段';
  return {
    id,
    key: structural ? id : `field_${index + 1}`,
    type,
    label,
    placeholder: structural
      ? ''
      : type === 'image'
        ? '请选择图片'
        : type === 'signature'
          ? '请完成手写签名'
        : ['select', 'date', 'datetime'].includes(type)
          ? `请选择${label}`
          : type === 'search-input'
            ? `请输入关键词检索${label}`
          : `请输入${label}`,
    description: '',
    defaultValue: ['checkbox', 'image', 'table'].includes(type) ? [] : type === 'switch' ? false : ['number', 'score', 'face-score'].includes(type) ? null : '',
    span: structural || ['textarea', 'radio', 'checkbox', 'image', 'signature', 'table', 'score', 'face-score'].includes(type) ? 24 : 12,
    required: false,
    readonly: false,
    disabled: false,
    options: optionField
      ? [
          {id: createId('option'), label: '选项一', value: 'option_1'},
          {id: createId('option'), label: '选项二', value: 'option_2'}
        ]
      : [],
    optionSource: {type: 'static', dictionaryCode: ''},
    image: type === 'image' ? cloneValue(DEFAULT_IMAGE_CONFIG) : null,
    signature: type === 'signature' ? cloneValue(DEFAULT_SIGNATURE_CONFIG) : null,
    table: type === 'table' ? createTableConfig() : null,
    score: type === 'score' || type === 'face-score' ? cloneValue(DEFAULT_SCORE_CONFIG) : null,
    search: type === 'search-input' ? cloneValue(DEFAULT_SEARCH_CONFIG) : null,
    validation: {},
    visibility: {enabled: false, fieldKey: '', operator: 'equals', value: ''},
    permission: {enabled: false, module: 'DYNAMIC_FORM', action: 'query', deniedBehavior: 'hidden'},
    events: [],
    layout: type === 'layout' ? createLayout(layoutColumns) : null
  };
}

export function createLayout(columns: 1 | 2 | 3 | 4): DynamicFormLayout {
  const span = (24 / columns) as DynamicFormLayoutColumn['span'];
  return {
    gap: 12,
    columns: Array.from({length: columns}, (_, index) => ({
      id: createId('column'),
      title: `第 ${index + 1} 列`,
      span,
      children: []
    }))
  };
}

export function createTableConfig(): DynamicFormTableConfig {
  const config = cloneValue(DEFAULT_TABLE_CONFIG);
  config.columns.forEach(column => { column.id = createId('table_column'); });
  return config;
}

export function isLayoutField(field: DynamicFormField) {
  return field.type === 'layout' && Boolean(field.layout);
}

export function flattenFormFields(fields: readonly DynamicFormField[]): DynamicFormField[] {
  const result: DynamicFormField[] = [];
  for (const field of fields) {
    result.push(field);
    if (isLayoutField(field)) {
      for (const column of field.layout!.columns) result.push(...flattenFormFields(column.children));
    }
  }
  return result;
}

export function countInputFields(fields: readonly DynamicFormField[]) {
  return flattenFormFields(fields).filter(field => !['section', 'divider', 'layout'].includes(field.type)).length;
}

export function normalizeFormField(input: DynamicFormField): DynamicFormField {
  const inputType = FORM_FIELD_TYPES.includes(input.type) ? input.type : 'text';
  const base = createField(inputType);
  const source = input as DynamicFormField & {
    optionSource?: Partial<DynamicFormOptionSource>;
    image?: Partial<DynamicFormImageConfig> | null;
    signature?: Partial<DynamicFormSignatureConfig> | null;
    table?: Partial<DynamicFormTableConfig> | null;
    score?: Partial<DynamicFormScoreConfig> | null;
    search?: Partial<DynamicFormSearchConfig> | null;
  };
  const normalized: DynamicFormField = {
    ...base,
    ...source,
    type: inputType,
    options: Array.isArray(source.options) ? source.options : base.options,
    optionSource: {
      type: source.optionSource?.type === 'dictionary' ? 'dictionary' : 'static',
      dictionaryCode: String(source.optionSource?.dictionaryCode || '').trim()
    },
    image: inputType === 'image'
      ? normalizeImageConfig(source.image)
      : null,
    signature: inputType === 'signature' ? normalizeSignatureConfig(source.signature) : null,
    table: inputType === 'table' ? normalizeTableConfig(source.table) : null,
    score: inputType === 'score' || inputType === 'face-score' ? normalizeScoreConfig(source.score) : null,
    search: inputType === 'search-input' ? normalizeSearchConfig(source.search) : null,
    validation: {...base.validation, ...(source.validation || {})},
    visibility: {...base.visibility, ...(source.visibility || {})},
    permission: {...base.permission, ...(source.permission || {})},
    events: Array.isArray(source.events) ? source.events : [],
    layout: null
  };
  if (inputType !== 'layout') return normalized;

  const sourceLayout = source.layout || base.layout!;
  const columns = Array.isArray(sourceLayout.columns) && sourceLayout.columns.length
    ? sourceLayout.columns.slice(0, 4)
    : createLayout(1).columns;
  const columnCount = columns.length as 1 | 2 | 3 | 4;
  const fallbackSpan = (24 / columnCount) as DynamicFormLayoutColumn['span'];
  normalized.span = 24;
  normalized.layout = {
    gap: [8, 12, 16, 24].includes(sourceLayout.gap) ? sourceLayout.gap : 12,
    columns: columns.map((column, index) => ({
      id: column.id || createId('column'),
      title: column.title || `第 ${index + 1} 列`,
      span: [6, 8, 12, 24].includes(column.span) ? column.span : fallbackSpan,
      children: normalizeFormFields(Array.isArray(column.children) ? column.children : [])
    }))
  };
  return normalized;
}

export function normalizeFormFields(fields: readonly DynamicFormField[]) {
  return fields.map(field => normalizeFormField(field));
}

export function normalizeFormDefinition(form: DynamicFormDefinition): DynamicFormDefinition {
  return {
    ...form,
    fields: normalizeFormFields(Array.isArray(form.fields) ? form.fields : []),
    settings: {...DEFAULT_FORM_SETTINGS, ...(form.settings || {})},
    versions: (Array.isArray(form.versions) ? form.versions : []).map(version => ({
      ...version,
      fields: normalizeFormFields(Array.isArray(version.fields) ? version.fields : []),
      settings: {...DEFAULT_FORM_SETTINGS, ...(version.settings || {})}
    }))
  };
}

function normalizeImageConfig(config?: Partial<DynamicFormImageConfig> | null): DynamicFormImageConfig {
  const maxCount = Math.min(20, Math.max(1, Number(config?.maxCount) || DEFAULT_IMAGE_CONFIG.maxCount));
  const maxSizeMb = Math.min(50, Math.max(1, Number(config?.maxSizeMb) || DEFAULT_IMAGE_CONFIG.maxSizeMb));
  return {
    maxCount,
    maxSizeMb,
    accept: String(config?.accept || DEFAULT_IMAGE_CONFIG.accept),
    fit: config?.fit === 'contain' ? 'contain' : 'cover'
  };
}

function normalizeSignatureConfig(config?: Partial<DynamicFormSignatureConfig> | null): DynamicFormSignatureConfig {
  return {
    width: Math.min(2048, Math.max(320, Number(config?.width) || DEFAULT_SIGNATURE_CONFIG.width)),
    height: Math.min(1024, Math.max(100, Number(config?.height) || DEFAULT_SIGNATURE_CONFIG.height)),
    penColor: /^#[0-9a-f]{6}$/i.test(String(config?.penColor || ''))
      ? String(config?.penColor)
      : DEFAULT_SIGNATURE_CONFIG.penColor,
    lineWidth: Math.min(20, Math.max(1, Number(config?.lineWidth) || DEFAULT_SIGNATURE_CONFIG.lineWidth))
  };
}

function normalizeTableConfig(config?: Partial<DynamicFormTableConfig> | null): DynamicFormTableConfig {
  const base = createTableConfig();
  const columns = Array.isArray(config?.columns) && config.columns.length
    ? config.columns.slice(0, 20).map((column, index) => ({
        id: column.id || createId('table_column'),
        key: String(column.key || `column_${index + 1}`).trim(),
        label: String(column.label || `列 ${index + 1}`).trim(),
        type: ['text', 'number', 'select', 'date'].includes(column.type) ? column.type : 'text',
        width: Math.min(600, Math.max(100, Number(column.width) || 160)),
        required: Boolean(column.required),
        placeholder: String(column.placeholder || ''),
        options: Array.isArray(column.options) ? column.options : []
      } as DynamicFormTableColumn))
    : base.columns;
  const minRows = Math.min(20, Math.max(0, Number(config?.minRows) || 0));
  const maxRows = Math.min(100, Math.max(minRows || 1, Number(config?.maxRows) || DEFAULT_TABLE_CONFIG.maxRows));
  return {
    columns,
    minRows,
    maxRows,
    showIndex: config?.showIndex !== false,
    allowAdd: config?.allowAdd !== false,
    allowDelete: config?.allowDelete !== false
  };
}

function normalizeScoreConfig(config?: Partial<DynamicFormScoreConfig> | null): DynamicFormScoreConfig {
  return {
    max: Math.min(10, Math.max(1, Number(config?.max) || DEFAULT_SCORE_CONFIG.max)),
    showValue: config?.showValue !== false
  };
}

function normalizeSearchConfig(config?: Partial<DynamicFormSearchConfig> | null): DynamicFormSearchConfig {
  const minChars = Number(config?.minChars);
  const debounceMs = Number(config?.debounceMs);
  return {
    url: String(config?.url || ''),
    method: config?.method === 'POST' ? 'POST' : 'GET',
    queryParam: String(config?.queryParam || DEFAULT_SEARCH_CONFIG.queryParam),
    resultPath: String(config?.resultPath || DEFAULT_SEARCH_CONFIG.resultPath),
    labelField: String(config?.labelField || DEFAULT_SEARCH_CONFIG.labelField),
    valueField: String(config?.valueField || DEFAULT_SEARCH_CONFIG.valueField),
    minChars: Math.min(10, Math.max(0, Number.isFinite(minChars) ? minChars : DEFAULT_SEARCH_CONFIG.minChars)),
    debounceMs: Math.min(2000, Math.max(0, Number.isFinite(debounceMs) ? debounceMs : DEFAULT_SEARCH_CONFIG.debounceMs))
  };
}

export function cloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
