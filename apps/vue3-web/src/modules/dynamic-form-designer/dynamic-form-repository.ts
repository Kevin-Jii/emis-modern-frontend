import {
  DEFAULT_FORM_SETTINGS,
  cloneValue,
  createField,
  createId,
  normalizeFormDefinition,
  type DynamicFormDefinition,
  type DynamicFormDraftInput
} from './dynamic-form-types';

export interface DynamicFormRepository {
  list(projectId: string): Promise<DynamicFormDefinition[]>;
  save(projectId: string, form: DynamicFormDefinition): Promise<DynamicFormDefinition>;
  remove(projectId: string, id: string): Promise<void>;
}

const STORAGE_PREFIX = 'emis.dynamic-forms';
const memoryStorage = new Map<string, DynamicFormDefinition[]>();

function storageKey(projectId: string) {
  return `${STORAGE_PREFIX}.${projectId || 'default'}`;
}

function seedForm(projectId: string): DynamicFormDefinition {
  const now = new Date().toISOString();
  const section = createField('section', 0);
  section.label = '患者基本信息';
  const name = createField('text', 0);
  name.key = 'patientName';
  name.label = '患者姓名';
  name.placeholder = '请输入患者姓名';
  name.required = true;
  const gender = createField('radio', 1);
  gender.key = 'gender';
  gender.label = '性别';
  gender.options = [
    {id: createId('option'), label: '男', value: 'male'},
    {id: createId('option'), label: '女', value: 'female'},
    {id: createId('option'), label: '未知', value: 'unknown'}
  ];
  const visitTime = createField('datetime', 2);
  visitTime.key = 'visitTime';
  visitTime.label = '就诊时间';
  visitTime.placeholder = '请选择就诊时间';
  const complaint = createField('textarea', 3);
  complaint.key = 'chiefComplaint';
  complaint.label = '主诉';
  complaint.placeholder = '请输入患者主要症状与持续时间';
  complaint.validation.maxLength = 500;

  return {
    id: createId('form'),
    projectId,
    code: 'PATIENT_INTAKE',
    name: '患者接诊信息表',
    description: '患者接诊时采集的基础信息示例',
    status: 'draft',
    draftVersion: 1,
    publishedVersion: null,
    fields: [section, name, gender, visitTime, complaint],
    settings: cloneValue(DEFAULT_FORM_SETTINGS),
    versions: [],
    createdAt: now,
    updatedAt: now,
    updatedBy: '当前用户'
  };
}

function read(projectId: string) {
  const key = storageKey(projectId);
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const forms = (JSON.parse(raw) as DynamicFormDefinition[]).map(normalizeFormDefinition);
      memoryStorage.set(key, cloneValue(forms));
      return forms;
    }
  } catch {
    // A blocked storage implementation should not make the designer unusable.
  }
  const memoryForms = memoryStorage.get(key);
  if (memoryForms) return cloneValue(memoryForms);
  const initial = [seedForm(projectId)];
  write(projectId, initial);
  return initial;
}

function write(projectId: string, forms: DynamicFormDefinition[]) {
  memoryStorage.set(storageKey(projectId), cloneValue(forms));
  try {
    window.localStorage.setItem(storageKey(projectId), JSON.stringify(forms));
  } catch {
    // memoryStorage keeps the active session usable when persistent storage is blocked.
  }
}

export const localDynamicFormRepository: DynamicFormRepository = {
  async list(projectId) {
    return cloneValue(read(projectId));
  },
  async save(projectId, form) {
    const forms = read(projectId);
    const saved = normalizeFormDefinition(cloneValue({...form, projectId, updatedAt: new Date().toISOString()}));
    const index = forms.findIndex(item => item.id === saved.id);
    if (index >= 0) forms.splice(index, 1, saved);
    else forms.unshift(saved);
    write(projectId, forms);
    return cloneValue(saved);
  },
  async remove(projectId, id) {
    write(projectId, read(projectId).filter(item => item.id !== id));
  }
};

export function createFormDefinition(projectId: string, input: DynamicFormDraftInput): DynamicFormDefinition {
  const now = new Date().toISOString();
  return {
    id: createId('form'),
    projectId,
    code: input.code.trim().toUpperCase(),
    name: input.name.trim(),
    description: input.description.trim(),
    status: 'draft',
    draftVersion: 1,
    publishedVersion: null,
    fields: [],
    settings: cloneValue(DEFAULT_FORM_SETTINGS),
    versions: [],
    createdAt: now,
    updatedAt: now,
    updatedBy: '当前用户'
  };
}
