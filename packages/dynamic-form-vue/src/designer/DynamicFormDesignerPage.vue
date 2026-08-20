<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {
  ArrowLeft,
  Check,
  CirclePlus,
  Clock,
  CopyDocument,
  Delete,
  Document,
  Download,
  EditPen,
  Grid,
  RefreshLeft,
  RefreshRight,
  Search,
  Setting,
  Upload,
  View
} from '@element-plus/icons-vue';
import {
  ElButton,
  ElDialog,
  ElDrawer,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElRadioButton,
  ElRadioGroup,
  ElSelect,
  ElSwitch,
  ElTabPane,
  ElTable,
  ElTableColumn,
  ElTabs,
  ElTag,
  ElTooltip,
  vLoading
} from 'element-plus';
import DynamicFormCanvasNode from './DynamicFormCanvasNode.vue';
import DynamicFormPreview from './DynamicFormPreview.vue';
import {
  createFormDefinition,
  localDynamicFormRepository,
  type DynamicFormRepository
} from './dynamic-form-repository';
import {runtimeSchemaJson} from './dynamic-form-schema';
import {
  FIELD_PALETTE,
  DEFAULT_FORM_SETTINGS,
  cloneValue,
  countInputFields,
  createField,
  createId,
  flattenFormFields,
  isLayoutField,
  normalizeFormFields,
  type DynamicFormDefinition,
  type DynamicFormDraftInput,
  type DynamicFormField,
  type DynamicFormFieldType,
  type DynamicFormStatus,
  type DynamicFormTableColumn,
  type DynamicFormVersion
} from './dynamic-form-types';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: {empName?: string; userName?: string} | null;
  repository?: DynamicFormRepository;
}>();

const formRepository = computed(() => props.repository || localDynamicFormRepository);

const forms = ref<DynamicFormDefinition[]>([]);
const loading = ref(false);
const loadErrorMessage = ref('');
const view = ref<'list' | 'designer'>('list');
const currentForm = ref<DynamicFormDefinition | null>(null);
const selectedFieldId = ref('');
const searchText = ref('');
const statusFilter = ref<'all' | DynamicFormStatus>('all');
const paletteSearch = ref('');
const inspectorTab = ref('properties');
const savedSnapshot = ref('');
const history = ref<string[]>([]);
const historyIndex = ref(-1);
const createDialogVisible = ref(false);
const metadataDialogVisible = ref(false);
const previewVisible = ref(false);
const schemaVisible = ref(false);
const transferVisible = ref(false);
const transferMode = ref<'import' | 'export'>('export');
const transferJson = ref('');
const versionVisible = ref(false);

const createDraft = reactive<DynamicFormDraftInput>({code: '', name: '', description: ''});
const metadataDraft = reactive<DynamicFormDraftInput>({code: '', name: '', description: ''});

const selectedField = computed(() => flattenFormFields(currentForm.value?.fields || []).find(field => field.id === selectedFieldId.value) || null);
const dirty = computed(() => Boolean(currentForm.value) && JSON.stringify(currentForm.value) !== savedSnapshot.value);
const canUndo = computed(() => historyIndex.value > 0);
const canRedo = computed(() => historyIndex.value >= 0 && historyIndex.value < history.value.length - 1);
const runtimeSchema = computed(() => currentForm.value ? runtimeSchemaJson(currentForm.value) : '');

const filteredForms = computed(() => {
  const keyword = searchText.value.trim().toLowerCase();
  return forms.value.filter(form => {
    const matchesStatus = statusFilter.value === 'all' || form.status === statusFilter.value;
    const matchesKeyword = !keyword || `${form.name} ${form.code} ${form.description}`.toLowerCase().includes(keyword);
    return matchesStatus && matchesKeyword;
  });
});

const paletteGroups = computed(() => {
  const keyword = paletteSearch.value.trim().toLowerCase();
  const groups = new Map<string, typeof FIELD_PALETTE[number][]>();
  for (const item of FIELD_PALETTE) {
    if (keyword && !`${item.label} ${item.description}`.toLowerCase().includes(keyword)) continue;
    groups.set(item.category, [...(groups.get(item.category) || []), item]);
  }
  return [...groups.entries()].map(([name, items]) => ({name, items}));
});

const conditionFields = computed(() => flattenFormFields(currentForm.value?.fields || []).filter(field =>
  !['section', 'divider', 'layout'].includes(field.type) && field.id !== selectedFieldId.value
));

const operatorOptions = [
  {label: '等于', value: 'equals'},
  {label: '不等于', value: 'not-equals'},
  {label: '包含', value: 'contains'},
  {label: '不为空', value: 'not-empty'},
  {label: '为空', value: 'empty'}
];

const statusMap: Record<DynamicFormStatus, {label: string; type: 'info' | 'success' | 'warning'}> = {
  draft: {label: '草稿', type: 'warning'},
  published: {label: '已发布', type: 'success'},
  archived: {label: '已归档', type: 'info'}
};
const resetHistoryToken = Symbol('reset-history');

onMounted(loadForms);

async function loadForms() {
  loading.value = true;
  loadErrorMessage.value = '';
  try {
    forms.value = await formRepository.value.list();
  } catch (error) {
    forms.value = [];
    loadErrorMessage.value = error instanceof Error ? error.message : '动态表单加载失败';
  } finally {
    loading.value = false;
  }
}

function resetCreateDraft() {
  Object.assign(createDraft, {code: '', name: '', description: ''});
  createDialogVisible.value = true;
}

async function createForm() {
  if (!createDraft.name.trim() || !createDraft.code.trim()) {
    ElMessage.warning('请填写表单名称和表单编码');
    return;
  }
  if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(createDraft.code.trim())) {
    ElMessage.warning('表单编码必须以字母开头，只能包含字母、数字和下划线');
    return;
  }
  if (forms.value.some(form => form.code.toLowerCase() === createDraft.code.trim().toLowerCase())) {
    ElMessage.warning('表单编码已存在');
    return;
  }
  const form = createFormDefinition(createDraft);
  const saved = await formRepository.value.save(form);
  forms.value.unshift(saved);
  createDialogVisible.value = false;
  openDesigner(saved);
}

function openDesigner(form: DynamicFormDefinition) {
  currentForm.value = cloneValue(form);
  selectedFieldId.value = form.fields[0]?.id || '';
  savedSnapshot.value = JSON.stringify(currentForm.value);
  history.value = [savedSnapshot.value];
  historyIndex.value = 0;
  view.value = 'designer';
}

async function returnToList() {
  if (dirty.value) {
    try {
      await ElMessageBox.confirm('当前修改尚未保存，确认返回表单列表吗？', '未保存修改', {type: 'warning'});
    } catch {
      return;
    }
  }
  view.value = 'list';
  currentForm.value = null;
  selectedFieldId.value = '';
  await loadForms();
}

function openMetadata() {
  if (!currentForm.value) return;
  Object.assign(metadataDraft, {
    code: currentForm.value.code,
    name: currentForm.value.name,
    description: currentForm.value.description
  });
  metadataDialogVisible.value = true;
}

function updateMetadata() {
  if (!currentForm.value || !metadataDraft.name.trim() || !metadataDraft.code.trim()) return;
  if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(metadataDraft.code.trim())) {
    ElMessage.warning('表单编码格式不正确');
    return;
  }
  Object.assign(currentForm.value, {
    code: metadataDraft.code.trim().toUpperCase(),
    name: metadataDraft.name.trim(),
    description: metadataDraft.description.trim()
  });
  metadataDialogVisible.value = false;
  checkpoint();
}

function validateCurrentForm() {
  if (!currentForm.value) return '没有可保存的表单';
  if (!currentForm.value.name.trim() || !currentForm.value.code.trim()) return '表单名称和编码不能为空';
  const allFields = flattenFormFields(currentForm.value.fields);
  const keys = allFields
    .filter(field => !['section', 'divider', 'layout'].includes(field.type))
    .map(field => field.key.trim());
  if (keys.some(key => !/^[A-Za-z][A-Za-z0-9_]*$/.test(key))) return '字段标识必须以字母开头，只能包含字母、数字和下划线';
  if (new Set(keys).size !== keys.length) return '字段标识不能重复';
  if (allFields.some(field => !field.label.trim())) return '字段名称不能为空';
  for (const field of allFields.filter(supportsDictionary)) {
    if (field.optionSource.type === 'dictionary' && !field.optionSource.dictionaryCode.trim()) {
      return `${field.label}需要配置字典编码`;
    }
  }
  for (const field of allFields.filter(usesStaticOptions)) {
    if (!field.options.length) return `${field.label}至少需要一个选项`;
    const values = field.options.map(option => option.value.trim());
    if (values.some(value => !value)) return `${field.label}存在空的选项值`;
    if (new Set(values).size !== values.length) return `${field.label}的选项值不能重复`;
  }
  for (const field of allFields.filter(item => item.type === 'search-input')) {
    if (!field.search?.url.trim()) return `${field.label}需要配置检索接口地址`;
    if (!field.search.labelField.trim() || !field.search.valueField.trim()) return `${field.label}需要配置显示字段和值字段`;
  }
  for (const field of allFields.filter(item => item.type === 'table')) {
    const columns = field.table?.columns || [];
    if (!columns.length) return `${field.label}至少需要一列`;
    if (columns.some(column => !column.label.trim() || !/^[A-Za-z][A-Za-z0-9_]*$/.test(column.key))) {
      return `${field.label}的列名称不能为空，列标识必须使用字母、数字和下划线`;
    }
    if (new Set(columns.map(column => column.key)).size !== columns.length) return `${field.label}的列标识不能重复`;
    if (columns.some(column => column.type === 'select' && !column.options.length)) return `${field.label}的下拉列至少需要一个选项`;
  }
  return '';
}

async function saveDraft(showMessage = true) {
  if (!currentForm.value) return false;
  const error = validateCurrentForm();
  if (error) {
    ElMessage.warning(error);
    return false;
  }
  const previous = forms.value.find(form => form.id === currentForm.value?.id);
  currentForm.value.draftVersion = Math.max(currentForm.value.draftVersion, previous?.draftVersion || 0) + (dirty.value ? 1 : 0);
  currentForm.value.status = currentForm.value.publishedVersion ? 'draft' : currentForm.value.status;
  currentForm.value.updatedBy = props.user?.empName || props.user?.userName || '当前用户';
  const saved = await formRepository.value.save(currentForm.value);
  currentForm.value = saved;
  savedSnapshot.value = JSON.stringify(saved);
  const index = forms.value.findIndex(form => form.id === saved.id);
  if (index >= 0) forms.value.splice(index, 1, cloneValue(saved));
  else forms.value.unshift(cloneValue(saved));
  checkpoint(resetHistoryToken);
  if (showMessage) ElMessage.success('草稿已保存');
  return true;
}

async function publishForm() {
  if (!currentForm.value || !(await saveDraft(false))) return;
  try {
    const {value} = await ElMessageBox.prompt('填写本次发布说明，便于后续版本追溯。', '发布表单', {
      inputValue: `发布 ${currentForm.value.name}`,
      inputPlaceholder: '例如：新增患者来源与分诊级别字段',
      confirmButtonText: '确认发布',
      cancelButtonText: '取消'
    });
    const nextVersion = Math.max(0, ...currentForm.value.versions.map(item => item.version)) + 1;
    const version: DynamicFormVersion = {
      version: nextVersion,
      note: value.trim() || `发布版本 ${nextVersion}`,
      publishedAt: new Date().toISOString(),
      publishedBy: props.user?.empName || props.user?.userName || '当前用户',
      fields: cloneValue(currentForm.value.fields),
      settings: cloneValue(currentForm.value.settings)
    };
    currentForm.value.versions.unshift(version);
    currentForm.value.publishedVersion = nextVersion;
    currentForm.value.status = 'published';
    const saved = await formRepository.value.save(currentForm.value);
    currentForm.value = saved;
    savedSnapshot.value = JSON.stringify(saved);
    checkpoint(resetHistoryToken);
    ElMessage.success(`版本 V${nextVersion} 已发布`);
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error('表单发布失败');
  }
}

async function rollbackVersion(version: DynamicFormVersion) {
  if (!currentForm.value) return;
  try {
    await ElMessageBox.confirm(`将 V${version.version} 的字段与布局恢复为新草稿，历史版本不会删除。`, '恢复历史版本', {type: 'warning'});
    currentForm.value.fields = cloneValue(version.fields);
    currentForm.value.settings = cloneValue(version.settings);
    currentForm.value.status = 'draft';
    selectedFieldId.value = currentForm.value.fields[0]?.id || '';
    versionVisible.value = false;
    checkpoint();
    ElMessage.success(`已恢复 V${version.version}，请检查后保存草稿`);
  } catch {
    // Cancelled by the user.
  }
}

async function duplicateForm(form: DynamicFormDefinition) {
  const copy = cloneValue(form);
  copy.id = createId('form');
  copy.code = `${form.code}_COPY_${Date.now().toString().slice(-4)}`;
  copy.name = `${form.name}（副本）`;
  copy.status = 'draft';
  copy.publishedVersion = null;
  copy.versions = [];
  copy.createdAt = new Date().toISOString();
  copy.updatedAt = copy.createdAt;
  delete copy.storageVersion;
  const saved = await formRepository.value.save(copy);
  forms.value.unshift(saved);
  ElMessage.success('表单已复制');
}

async function archiveForm(form: DynamicFormDefinition) {
  const updated = cloneValue(form);
  updated.status = form.status === 'archived' ? 'draft' : 'archived';
  await formRepository.value.save(updated);
  await loadForms();
  ElMessage.success(updated.status === 'archived' ? '表单已归档' : '表单已恢复为草稿');
}

async function deleteForm(form: DynamicFormDefinition) {
  try {
    await ElMessageBox.confirm(`删除“${form.name}”后，草稿和版本记录将无法恢复。`, '删除表单', {type: 'warning'});
    await formRepository.value.remove(form.id);
    await loadForms();
    ElMessage.success('表单已删除');
  } catch {
    // Cancelled by the user.
  }
}

function addField(
  type: DynamicFormFieldType,
  index?: number,
  layoutColumns: 1 | 2 | 3 | 4 = 2,
  parentLayoutId?: string,
  parentColumnId?: string
) {
  if (!currentForm.value) return;
  if (type === 'layout' && parentLayoutId) {
    ElMessage.warning('布局组件不能嵌套，请添加到表单根级画布');
    return;
  }
  const allFields = flattenFormFields(currentForm.value.fields);
  const field = createField(type, allFields.length, layoutColumns);
  ensureUniqueFieldKey(field);
  const list = resolveTargetList(parentLayoutId, parentColumnId);
  if (!list) return;
  if (parentLayoutId) field.span = 24;
  const target = index === undefined ? list.length : index;
  list.splice(target, 0, field);
  selectedFieldId.value = field.id;
  inspectorTab.value = 'properties';
  checkpoint();
}

function ensureUniqueFieldKey(field: DynamicFormField) {
  if (!currentForm.value || ['section', 'divider', 'layout'].includes(field.type)) return;
  const allFields = flattenFormFields(currentForm.value.fields);
  const keys = new Set(allFields.map(item => item.key));
  let index = allFields.length + 1;
  while (keys.has(field.key)) field.key = `field_${index++}`;
}

function duplicateField(fieldOrId: DynamicFormField | string) {
  if (!currentForm.value) return;
  const location = findFieldLocation(typeof fieldOrId === 'string' ? fieldOrId : fieldOrId.id);
  if (!location) return;
  const field = location.field;
  const copy = cloneValue(field);
  rekeyFieldTree(copy);
  copy.label = `${field.label}副本`;
  ensureUniqueFieldTreeKeys(copy);
  location.list.splice(location.index + 1, 0, copy);
  selectedFieldId.value = copy.id;
  checkpoint();
}

function removeField(fieldOrId: DynamicFormField | string) {
  if (!currentForm.value) return;
  const location = findFieldLocation(typeof fieldOrId === 'string' ? fieldOrId : fieldOrId.id);
  if (!location) return;
  location.list.splice(location.index, 1);
  selectedFieldId.value = location.list[Math.min(location.index, location.list.length - 1)]?.id
    || currentForm.value.fields[0]?.id
    || '';
  checkpoint();
}

function moveField(fieldOrId: DynamicFormField | string, offset: number) {
  if (!currentForm.value) return;
  const location = findFieldLocation(typeof fieldOrId === 'string' ? fieldOrId : fieldOrId.id);
  if (!location) return;
  const to = Math.min(location.list.length - 1, Math.max(0, location.index + offset));
  if (location.index === to) return;
  location.list.splice(to, 0, location.list.splice(location.index, 1)[0]!);
  checkpoint();
}

function onPaletteDragStart(event: DragEvent, type: DynamicFormFieldType, layoutColumns?: 1 | 2 | 3 | 4) {
  event.dataTransfer?.setData('text/plain', `palette:${type}:${layoutColumns || ''}`);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
}

function dropAt(event: DragEvent, index: number, parentLayoutId?: string, parentColumnId?: string) {
  event.preventDefault();
  if (!currentForm.value) return;
  const payload = event.dataTransfer?.getData('text/plain') || '';
  if (payload.startsWith('palette:')) {
    const [, type, rawColumns] = payload.split(':');
    addField(
      type as DynamicFormFieldType,
      index,
      (Number(rawColumns) || 2) as 1 | 2 | 3 | 4,
      parentLayoutId,
      parentColumnId
    );
    return;
  }
  if (!payload.startsWith('field:')) return;
  const id = payload.slice(6);
  const source = findFieldLocation(id);
  const targetList = resolveTargetList(parentLayoutId, parentColumnId);
  if (!source || !targetList) return;
  if (isLayoutField(source.field) && parentLayoutId) {
    ElMessage.warning('布局组件不能嵌套');
    return;
  }
  const sameList = source.list === targetList;
  const [field] = source.list.splice(source.index, 1);
  const adjusted = sameList && source.index < index ? index - 1 : index;
  if (parentLayoutId) field!.span = 24;
  targetList.splice(Math.max(0, Math.min(adjusted, targetList.length)), 0, field!);
  selectedFieldId.value = id;
  checkpoint();
}

function findFieldLocation(id: string, fields = currentForm.value?.fields): {field: DynamicFormField; list: DynamicFormField[]; index: number} | null {
  if (!fields) return null;
  const index = fields.findIndex(field => field.id === id);
  if (index >= 0) return {field: fields[index]!, list: fields, index};
  for (const field of fields) {
    if (!isLayoutField(field)) continue;
    for (const column of field.layout!.columns) {
      const nested = findFieldLocation(id, column.children);
      if (nested) return nested;
    }
  }
  return null;
}

function resolveTargetList(layoutId?: string, columnId?: string) {
  if (!currentForm.value) return null;
  if (!layoutId || !columnId) return currentForm.value.fields;
  const layout = findFieldLocation(layoutId)?.field;
  if (!layout || !isLayoutField(layout)) return null;
  return layout.layout!.columns.find(column => column.id === columnId)?.children || null;
}

function rekeyFieldTree(field: DynamicFormField) {
  field.id = createId('field');
  field.options = field.options.map(option => ({...option, id: createId('option')}));
  field.events = field.events.map(event => ({...event, id: createId('event')}));
  if (field.table) {
    field.table.columns = field.table.columns.map(column => ({
      ...column,
      id: createId('table_column'),
      options: column.options.map(option => ({...option, id: createId('option')}))
    }));
  }
  if (!isLayoutField(field)) return;
  for (const column of field.layout!.columns) {
    column.id = createId('column');
    for (const child of column.children) rekeyFieldTree(child);
  }
}

function ensureUniqueFieldTreeKeys(field: DynamicFormField) {
  if (!currentForm.value) return;
  const used = new Set(flattenFormFields(currentForm.value.fields).map(item => item.key));
  for (const item of flattenFormFields([field])) {
    if (isStructuralField(item)) continue;
    const base = `${item.key || 'field'}_copy`;
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) candidate = `${base}_${suffix++}`;
    item.key = candidate;
    used.add(candidate);
  }
}

function updateLayoutColumns(field: DynamicFormField, value: string | number | boolean) {
  if (!isLayoutField(field)) return;
  const count = Number(value) as 1 | 2 | 3 | 4;
  const columns = field.layout!.columns;
  if (count < columns.length) {
    const retained = columns.slice(0, count);
    const overflow = columns.slice(count).flatMap(column => column.children);
    retained[retained.length - 1]!.children.push(...overflow);
    field.layout!.columns = retained;
  } else {
    while (columns.length < count) {
      columns.push({id: createId('column'), title: `第 ${columns.length + 1} 列`, span: 24, children: []});
    }
  }
  const span = (24 / count) as 6 | 8 | 12 | 24;
  field.layout!.columns.forEach((column, index) => {
    column.span = span;
    column.title = `第 ${index + 1} 列`;
  });
  checkpoint();
}

function addOption(field: DynamicFormField) {
  const number = field.options.length + 1;
  field.options.push({id: createId('option'), label: `选项${number}`, value: `option_${number}`});
  checkpoint();
}

function removeOption(field: DynamicFormField, optionId: string) {
  field.options = field.options.filter(option => option.id !== optionId);
  checkpoint();
}

function addTableColumn(field: DynamicFormField) {
  if (!field.table || field.table.columns.length >= 20) return;
  const number = field.table.columns.length + 1;
  field.table.columns.push({
    id: createId('table_column'),
    key: `column_${number}`,
    label: `列 ${number}`,
    type: 'text',
    width: 160,
    required: false,
    placeholder: '',
    options: []
  });
  checkpoint();
}

function removeTableColumn(field: DynamicFormField, columnId: string) {
  if (!field.table || field.table.columns.length <= 1) return;
  field.table.columns = field.table.columns.filter(column => column.id !== columnId);
  checkpoint();
}

function addTableColumnOption(column: DynamicFormTableColumn) {
  const number = column.options.length + 1;
  column.options.push({id: createId('option'), label: `选项${number}`, value: `option_${number}`});
  checkpoint();
}

function removeTableColumnOption(column: DynamicFormTableColumn, optionId: string) {
  column.options = column.options.filter(option => option.id !== optionId);
  checkpoint();
}

function addEvent(field: DynamicFormField) {
  field.events.push({id: createId('event'), event: 'change', actionType: 'toast', value: ''});
  checkpoint();
}

function removeEvent(field: DynamicFormField, eventId: string) {
  field.events = field.events.filter(event => event.id !== eventId);
  checkpoint();
}

function checkpoint(value?: unknown) {
  if (!currentForm.value) return;
  const snapshot = JSON.stringify(currentForm.value);
  if (value === resetHistoryToken) {
    history.value = [snapshot];
    historyIndex.value = 0;
    return;
  }
  if (history.value[historyIndex.value] === snapshot) return;
  history.value = history.value.slice(0, historyIndex.value + 1);
  history.value.push(snapshot);
  if (history.value.length > 40) history.value.shift();
  historyIndex.value = history.value.length - 1;
}

function restoreHistory(index: number) {
  const snapshot = history.value[index];
  if (!snapshot) return;
  const selected = selectedFieldId.value;
  currentForm.value = JSON.parse(snapshot) as DynamicFormDefinition;
  selectedFieldId.value = flattenFormFields(currentForm.value.fields).some(field => field.id === selected)
    ? selected
    : currentForm.value.fields[0]?.id || '';
  historyIndex.value = index;
}

function undo() {
  if (canUndo.value) restoreHistory(historyIndex.value - 1);
}

function redo() {
  if (canRedo.value) restoreHistory(historyIndex.value + 1);
}

function openExport() {
  if (!currentForm.value) return;
  transferMode.value = 'export';
  transferJson.value = JSON.stringify(currentForm.value, null, 2);
  transferVisible.value = true;
}

function openImport() {
  transferMode.value = 'import';
  transferJson.value = '';
  transferVisible.value = true;
}

async function applyImport() {
  try {
    const imported = JSON.parse(transferJson.value) as Partial<DynamicFormDefinition>;
    if (!Array.isArray(imported.fields) || !imported.settings) throw new Error('缺少 fields 或 settings');
    const importedFields = normalizeFormFields(cloneValue(imported.fields as DynamicFormField[]));
    const importedSettings = {...DEFAULT_FORM_SETTINGS, ...cloneValue(imported.settings)};
    if (currentForm.value) {
      currentForm.value.fields = importedFields;
      currentForm.value.settings = importedSettings;
      if (imported.name) currentForm.value.name = imported.name;
      if (imported.description !== undefined) currentForm.value.description = imported.description;
      selectedFieldId.value = currentForm.value.fields[0]?.id || '';
      checkpoint();
      ElMessage.success('设计配置已导入，请检查后保存');
    } else {
      const rawCode = String(imported.code || 'IMPORTED_FORM').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
      const importedCode = /^[A-Z]/.test(rawCode) ? rawCode : `FORM_${rawCode}`;
      const code = forms.value.some(form => form.code === importedCode)
        ? `${importedCode}_${Date.now().toString().slice(-4)}`
        : importedCode;
      const definition = createFormDefinition({
        code,
        name: String(imported.name || '导入的动态表单'),
        description: String(imported.description || '')
      });
      definition.fields = importedFields;
      definition.settings = importedSettings;
      const saved = await formRepository.value.save(definition);
      forms.value.unshift(saved);
      ElMessage.success('表单已导入为新草稿');
    }
    transferVisible.value = false;
  } catch (error) {
    ElMessage.error(error instanceof Error ? `导入失败：${error.message}` : '导入失败');
  }
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    ElMessage.success('已复制到剪贴板');
  } catch {
    ElMessage.error('复制失败，请手动复制');
  }
}

function downloadJson(value: string, suffix: string) {
  if (!currentForm.value) return;
  const blob = new Blob([value], {type: 'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${currentForm.value.code.toLowerCase()}-${suffix}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function formatTime(value: string) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
  }).format(new Date(value));
}

function fieldTypeLabel(type: DynamicFormFieldType) {
  return FIELD_PALETTE.find(item => item.type === type)?.label || type;
}

function isOptionField(field: DynamicFormField) {
  return ['select', 'radio', 'checkbox'].includes(field.type);
}

function supportsDictionary(field: DynamicFormField) {
  return ['select', 'radio', 'checkbox', 'switch'].includes(field.type);
}

function usesStaticOptions(field: DynamicFormField) {
  return isOptionField(field) && field.optionSource.type === 'static';
}

function isStructuralField(field: DynamicFormField) {
  return ['section', 'divider', 'layout'].includes(field.type);
}

function formFieldCount(fields: DynamicFormField[]) {
  return countInputFields(fields);
}

function formComponentCount(fields: DynamicFormField[]) {
  return flattenFormFields(fields).length;
}

function asForm(row: unknown) {
  return row as DynamicFormDefinition;
}

function rowStatus(row: unknown) {
  return statusMap[asForm(row).status];
}
</script>

<template>
  <div class="dynamic-form-page" :class="{'is-designer': view === 'designer'}">
    <template v-if="view === 'list'">
      <header class="list-toolbar">
        <div class="list-toolbar__filters">
          <ElInput v-model="searchText" clearable placeholder="搜索表单名称、编码" :prefix-icon="Search" @keyup.enter="loadForms" />
          <ElRadioGroup v-model="statusFilter" size="small">
            <ElRadioButton value="all">全部</ElRadioButton>
            <ElRadioButton value="draft">草稿</ElRadioButton>
            <ElRadioButton value="published">已发布</ElRadioButton>
            <ElRadioButton value="archived">已归档</ElRadioButton>
          </ElRadioGroup>
        </div>
        <div class="toolbar-actions">
          <ElButton :icon="Upload" @click="openImport">导入</ElButton>
          <ElButton type="primary" :icon="CirclePlus" @click="resetCreateDraft">新建表单</ElButton>
        </div>
      </header>

      <main class="form-list-area">
        <ElTable v-loading="loading" :data="filteredForms" height="100%" stripe @row-dblclick="row => openDesigner(asForm(row))">
          <ElTableColumn label="表单名称" min-width="220">
            <template #default="{row}">
              <button class="form-name-cell" type="button" @click="openDesigner(asForm(row))">
                <span class="form-icon"><Document /></span>
                <span><strong>{{ row.name }}</strong><small>{{ row.description || '暂无说明' }}</small></span>
              </button>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="code" label="表单编码" min-width="150" />
          <ElTableColumn label="状态" width="100">
            <template #default="{row}"><ElTag :type="rowStatus(row).type" effect="plain">{{ rowStatus(row).label }}</ElTag></template>
          </ElTableColumn>
          <ElTableColumn label="字段" width="72" align="center">
            <template #default="{row}">{{ formFieldCount(row.fields) }}</template>
          </ElTableColumn>
          <ElTableColumn label="已发布版本" width="116" align="center">
            <template #default="{row}">{{ row.publishedVersion ? `V${row.publishedVersion}` : '-' }}</template>
          </ElTableColumn>
          <ElTableColumn label="最后修改" min-width="158">
            <template #default="{row}"><span class="time-cell">{{ formatTime(row.updatedAt) }}<small>{{ row.updatedBy }}</small></span></template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="250" fixed="right">
            <template #default="{row}">
              <ElButton link type="primary" :icon="EditPen" @click="openDesigner(asForm(row))">设计</ElButton>
              <ElButton link :icon="CopyDocument" @click="duplicateForm(asForm(row))">复制</ElButton>
              <ElButton link @click="archiveForm(asForm(row))">{{ row.status === 'archived' ? '恢复' : '归档' }}</ElButton>
              <ElButton link type="danger" :icon="Delete" @click="deleteForm(asForm(row))">删除</ElButton>
            </template>
          </ElTableColumn>
          <template #empty>
            <ElEmpty :description="loadErrorMessage || '没有符合条件的动态表单'">
              <ElButton v-if="loadErrorMessage" type="primary" @click="loadForms">重试</ElButton>
            </ElEmpty>
          </template>
        </ElTable>
      </main>
      <footer class="list-footer">共 {{ filteredForms.length }} 个表单</footer>
    </template>

    <template v-else-if="currentForm">
      <header class="designer-toolbar">
        <div class="designer-title">
          <ElTooltip content="返回表单列表"><ElButton circle :icon="ArrowLeft" aria-label="返回表单列表" @click="returnToList" /></ElTooltip>
          <button type="button" @click="openMetadata">
            <span><strong>{{ currentForm.name }}</strong><ElTag :type="statusMap[currentForm.status].type" effect="plain" size="small">{{ statusMap[currentForm.status].label }}</ElTag></span>
            <small>{{ currentForm.code }} · 草稿 V{{ currentForm.draftVersion }}<template v-if="dirty"> · 未保存</template></small>
          </button>
        </div>
        <div class="designer-command-group">
          <ElTooltip content="撤销"><ElButton :icon="RefreshLeft" :disabled="!canUndo" aria-label="撤销" @click="undo" /></ElTooltip>
          <ElTooltip content="重做"><ElButton :icon="RefreshRight" :disabled="!canRedo" aria-label="重做" @click="redo" /></ElTooltip>
        </div>
        <div class="designer-actions">
          <ElButton :icon="Upload" @click="openImport">导入</ElButton>
          <ElButton :icon="Download" @click="openExport">导出</ElButton>
          <ElButton :icon="Document" @click="schemaVisible = true">Schema</ElButton>
          <ElButton :icon="Clock" @click="versionVisible = true">版本</ElButton>
          <ElButton :icon="View" @click="previewVisible = true">预览</ElButton>
          <ElButton :icon="Check" @click="saveDraft()">保存草稿</ElButton>
          <ElButton type="primary" @click="publishForm">发布</ElButton>
        </div>
      </header>

      <main class="designer-workspace">
        <aside class="palette-panel">
          <div class="panel-heading"><span><Grid />控件库</span></div>
          <div class="panel-search"><ElInput v-model="paletteSearch" clearable placeholder="搜索控件" :prefix-icon="Search" /></div>
          <div class="palette-scroll">
            <section v-for="group in paletteGroups" :key="group.name" class="palette-group">
              <h3>{{ group.name }}</h3>
              <button
                v-for="item in group.items"
                :key="`${item.type}:${item.layoutColumns || 0}`"
                type="button"
                draggable="true"
                class="palette-item"
                @click="addField(item.type, undefined, item.layoutColumns || 2)"
                @dragstart="onPaletteDragStart($event, item.type, item.layoutColumns)"
              >
                <span class="palette-symbol">{{ item.label.slice(0, 1) }}</span>
                <span><strong>{{ item.label }}</strong><small>{{ item.description }}</small></span>
                <CirclePlus />
              </button>
            </section>
          </div>
        </aside>

        <section class="canvas-panel" @dragover.prevent @drop="dropAt($event, currentForm.fields.length)">
          <header class="canvas-toolbar">
            <span>表单画布</span>
            <span>{{ currentForm.settings.columns }} 列 · {{ formComponentCount(currentForm.fields) }} 个控件</span>
          </header>
          <div class="canvas-scroll">
            <div class="form-canvas" :class="`size-${currentForm.settings.size}`">
              <div v-if="!currentForm.fields.length" class="canvas-empty" @dragover.prevent @drop.stop="dropAt($event, 0)">
                <Grid />
                <strong>拖入第一个表单控件</strong>
                <span>也可以点击左侧控件快速添加</span>
              </div>
              <div v-else class="canvas-grid">
                <DynamicFormCanvasNode
                  v-for="(field, index) in currentForm.fields"
                  :key="field.id"
                  :field="field"
                  :index="index"
                  :sibling-count="currentForm.fields.length"
                  :selected-field-id="selectedFieldId"
                  @select="selectedFieldId = $event"
                  @drop-at="dropAt"
                  @move="moveField"
                  @duplicate="duplicateField"
                  @remove="removeField"
                />
                <div class="drop-zone is-last" @dragover.prevent @drop.stop="dropAt($event, currentForm.fields.length)" />
              </div>
            </div>
          </div>
        </section>

        <aside class="inspector-panel">
          <template v-if="selectedField">
            <div class="panel-heading">
              <span><Setting />{{ fieldTypeLabel(selectedField.type) }}</span>
              <ElTag size="small" effect="plain">{{ selectedField.span }}/24</ElTag>
            </div>
            <ElTabs v-model="inspectorTab" class="inspector-tabs">
              <ElTabPane label="属性" name="properties">
                <div class="inspector-form">
                  <label><span>字段名称</span><ElInput v-model="selectedField.label" @change="checkpoint" /></label>
                  <label v-if="!isStructuralField(selectedField)"><span>字段标识</span><ElInput v-model="selectedField.key" @change="checkpoint" /></label>
                  <label v-if="!isStructuralField(selectedField)"><span>提示文字</span><ElInput v-model="selectedField.placeholder" @change="checkpoint" /></label>
                  <label><span>辅助说明</span><ElInput v-model="selectedField.description" type="textarea" :rows="2" @change="checkpoint" /></label>
                  <label v-if="!isLayoutField(selectedField)"><span>占用宽度</span><ElSelect v-model="selectedField.span" @change="checkpoint"><ElOption label="1/4（6 栅格）" :value="6" /><ElOption label="1/3（8 栅格）" :value="8" /><ElOption label="1/2（12 栅格）" :value="12" /><ElOption label="整行（24 栅格）" :value="24" /></ElSelect></label>
                  <template v-if="isLayoutField(selectedField)">
                    <label><span>布局列数</span><ElSelect :model-value="selectedField.layout!.columns.length" @change="value => updateLayoutColumns(selectedField!, value)"><ElOption label="通栏容器" :value="1" /><ElOption label="双列布局" :value="2" /><ElOption label="三列布局" :value="3" /><ElOption label="四列布局" :value="4" /></ElSelect></label>
                    <label><span>列间距</span><ElSelect v-model="selectedField.layout!.gap" @change="checkpoint"><ElOption label="紧凑（8px）" :value="8" /><ElOption label="默认（12px）" :value="12" /><ElOption label="宽松（16px）" :value="16" /><ElOption label="大间距（24px）" :value="24" /></ElSelect></label>
                    <section class="layout-column-settings">
                      <header>列名称</header>
                      <label v-for="column in selectedField.layout!.columns" :key="column.id"><span>{{ column.title }}</span><ElInput v-model="column.title" @change="checkpoint" /></label>
                    </section>
                  </template>
                  <template v-if="!isStructuralField(selectedField)">
                    <label v-if="selectedField.type === 'text' || selectedField.type === 'textarea'"><span>默认值</span><ElInput v-model="selectedField.defaultValue as string" @change="checkpoint" /></label>
                    <div class="switch-row"><span>必填</span><ElSwitch v-model="selectedField.required" @change="checkpoint" /></div>
                    <div class="switch-row"><span>只读</span><ElSwitch v-model="selectedField.readonly" @change="checkpoint" /></div>
                    <div class="switch-row"><span>禁用</span><ElSwitch v-model="selectedField.disabled" @change="checkpoint" /></div>
                  </template>
                  <template v-if="supportsDictionary(selectedField)">
                    <label><span>选项来源</span><ElSelect v-model="selectedField.optionSource.type" @change="checkpoint"><ElOption label="静态选项" value="static" /><ElOption label="业务字典" value="dictionary" /></ElSelect></label>
                    <label v-if="selectedField.optionSource.type === 'dictionary'"><span>字典编码</span><ElInput v-model="selectedField.optionSource.dictionaryCode" clearable placeholder="例如：SYS_GENDER" @change="checkpoint" /></label>
                  </template>
                  <section v-if="usesStaticOptions(selectedField)" class="option-editor">
                    <header><span>选项配置</span><ElButton link type="primary" :icon="CirclePlus" @click="addOption(selectedField)">添加</ElButton></header>
                    <div v-for="option in selectedField.options" :key="option.id" class="option-row">
                      <span class="option-grip">⋮⋮</span>
                      <ElInput v-model="option.label" placeholder="显示文本" @change="checkpoint" />
                      <ElInput v-model="option.value" placeholder="选项值" @change="checkpoint" />
                      <button type="button" title="删除选项" @click="removeOption(selectedField, option.id)"><Delete /></button>
                    </div>
                  </section>
                  <section v-if="selectedField.type === 'image' && selectedField.image" class="image-config-editor">
                    <div class="two-column-inputs">
                      <label><span>最多图片</span><ElInputNumber v-model="selectedField.image.maxCount" :min="1" :max="20" controls-position="right" @change="checkpoint" /></label>
                      <label><span>单张大小 MB</span><ElInputNumber v-model="selectedField.image.maxSizeMb" :min="1" :max="50" controls-position="right" @change="checkpoint" /></label>
                    </div>
                    <label><span>允许格式</span><ElInput v-model="selectedField.image.accept" placeholder="image/jpeg,image/png,image/webp" @change="checkpoint" /></label>
                    <label><span>图片适配</span><ElSelect v-model="selectedField.image.fit" @change="checkpoint"><ElOption label="裁切填充" value="cover" /><ElOption label="完整显示" value="contain" /></ElSelect></label>
                  </section>
                  <section v-if="selectedField.type === 'signature' && selectedField.signature" class="advanced-config-editor">
                    <div class="two-column-inputs">
                      <label><span>画布宽度</span><ElInputNumber v-model="selectedField.signature.width" :min="320" :max="2048" :step="40" controls-position="right" @change="checkpoint" /></label>
                      <label><span>画布高度</span><ElInputNumber v-model="selectedField.signature.height" :min="100" :max="1024" :step="20" controls-position="right" @change="checkpoint" /></label>
                    </div>
                    <div class="two-column-inputs">
                      <label><span>画笔颜色</span><input v-model="selectedField.signature.penColor" class="signature-color-input" type="color" aria-label="画笔颜色" @change="checkpoint"></label>
                      <label><span>画笔粗细</span><ElInputNumber v-model="selectedField.signature.lineWidth" :min="1" :max="20" controls-position="right" @change="checkpoint" /></label>
                    </div>
                  </section>
                  <section v-if="selectedField.type === 'search-input' && selectedField.search" class="advanced-config-editor">
                    <label><span>接口地址</span><ElInput v-model="selectedField.search.url" placeholder="/v1/projects/{projectId}/patients/search" @change="checkpoint" /></label>
                    <div class="two-column-inputs">
                      <label><span>请求方式</span><ElSelect v-model="selectedField.search.method" @change="checkpoint"><ElOption label="GET" value="GET" /><ElOption label="POST" value="POST" /></ElSelect></label>
                      <label><span>检索参数</span><ElInput v-model="selectedField.search.queryParam" placeholder="keyword" @change="checkpoint" /></label>
                    </div>
                    <label><span>结果数组路径</span><ElInput v-model="selectedField.search.resultPath" placeholder="data.rows" @change="checkpoint" /></label>
                    <div class="two-column-inputs">
                      <label><span>显示字段</span><ElInput v-model="selectedField.search.labelField" placeholder="name" @change="checkpoint" /></label>
                      <label><span>值字段</span><ElInput v-model="selectedField.search.valueField" placeholder="id" @change="checkpoint" /></label>
                    </div>
                    <div class="two-column-inputs">
                      <label><span>最少字符</span><ElInputNumber v-model="selectedField.search.minChars" :min="0" :max="10" controls-position="right" @change="checkpoint" /></label>
                      <label><span>防抖毫秒</span><ElInputNumber v-model="selectedField.search.debounceMs" :min="0" :max="2000" :step="100" controls-position="right" @change="checkpoint" /></label>
                    </div>
                  </section>
                  <section v-if="(selectedField.type === 'score' || selectedField.type === 'face-score') && selectedField.score" class="advanced-config-editor">
                    <label><span>最高分</span><ElInputNumber v-model="selectedField.score.max" :min="1" :max="10" controls-position="right" @change="checkpoint" /></label>
                    <div class="switch-row"><span>显示当前分值</span><ElSwitch v-model="selectedField.score.showValue" @change="checkpoint" /></div>
                  </section>
                  <section v-if="selectedField.type === 'table' && selectedField.table" class="table-config-editor">
                    <div class="two-column-inputs">
                      <label><span>最少行数</span><ElInputNumber v-model="selectedField.table.minRows" :min="0" :max="20" controls-position="right" @change="checkpoint" /></label>
                      <label><span>最多行数</span><ElInputNumber v-model="selectedField.table.maxRows" :min="1" :max="100" controls-position="right" @change="checkpoint" /></label>
                    </div>
                    <div class="switch-row"><span>显示序号</span><ElSwitch v-model="selectedField.table.showIndex" @change="checkpoint" /></div>
                    <div class="switch-row"><span>允许新增行</span><ElSwitch v-model="selectedField.table.allowAdd" @change="checkpoint" /></div>
                    <div class="switch-row"><span>允许删除行</span><ElSwitch v-model="selectedField.table.allowDelete" @change="checkpoint" /></div>
                    <header><span>表格列</span><ElButton link type="primary" :icon="CirclePlus" @click="addTableColumn(selectedField)">添加列</ElButton></header>
                    <article v-for="column in selectedField.table.columns" :key="column.id" class="table-column-editor">
                      <header><strong>{{ column.label || '未命名列' }}</strong><button type="button" title="删除列" :disabled="selectedField.table.columns.length <= 1" @click="removeTableColumn(selectedField, column.id)"><Delete /></button></header>
                      <div class="two-column-inputs">
                        <label><span>列名称</span><ElInput v-model="column.label" @change="checkpoint" /></label>
                        <label><span>列标识</span><ElInput v-model="column.key" @change="checkpoint" /></label>
                      </div>
                      <div class="two-column-inputs">
                        <label><span>数据类型</span><ElSelect v-model="column.type" @change="checkpoint"><ElOption label="文本" value="text" /><ElOption label="数字" value="number" /><ElOption label="下拉选择" value="select" /><ElOption label="日期" value="date" /></ElSelect></label>
                        <label><span>最小宽度</span><ElInputNumber v-model="column.width" :min="100" :max="600" :step="20" controls-position="right" @change="checkpoint" /></label>
                      </div>
                      <label><span>提示文字</span><ElInput v-model="column.placeholder" @change="checkpoint" /></label>
                      <div class="switch-row"><span>单元格必填</span><ElSwitch v-model="column.required" @change="checkpoint" /></div>
                      <section v-if="column.type === 'select'" class="table-column-options">
                        <header><span>下拉选项</span><ElButton link type="primary" @click="addTableColumnOption(column)">添加</ElButton></header>
                        <div v-for="option in column.options" :key="option.id" class="table-option-row">
                          <ElInput v-model="option.label" placeholder="显示文本" @change="checkpoint" />
                          <ElInput v-model="option.value" placeholder="选项值" @change="checkpoint" />
                          <button type="button" title="删除选项" @click="removeTableColumnOption(column, option.id)"><Delete /></button>
                        </div>
                      </section>
                    </article>
                  </section>
                </div>
              </ElTabPane>
              <ElTabPane label="校验" name="validation" :disabled="isStructuralField(selectedField)">
                <div class="inspector-form">
                  <div class="two-column-inputs">
                    <label><span>最小值</span><ElInputNumber v-model="selectedField.validation.min" controls-position="right" @change="checkpoint" /></label>
                    <label><span>最大值</span><ElInputNumber v-model="selectedField.validation.max" controls-position="right" @change="checkpoint" /></label>
                  </div>
                  <div class="two-column-inputs">
                    <label><span>最少字符</span><ElInputNumber v-model="selectedField.validation.minLength" :min="0" controls-position="right" @change="checkpoint" /></label>
                    <label><span>最多字符</span><ElInputNumber v-model="selectedField.validation.maxLength" :min="0" controls-position="right" @change="checkpoint" /></label>
                  </div>
                  <label><span>正则表达式</span><ElInput v-model="selectedField.validation.pattern" placeholder="例如：^1[3-9]\\d{9}$" @change="checkpoint" /></label>
                  <label><span>错误提示</span><ElInput v-model="selectedField.validation.message" placeholder="留空时使用默认提示" @change="checkpoint" /></label>
                </div>
              </ElTabPane>
              <ElTabPane label="联动" name="linkage">
                <div class="inspector-form">
                  <div class="switch-row"><span>启用条件显示</span><ElSwitch v-model="selectedField.visibility.enabled" @change="checkpoint" /></div>
                  <template v-if="selectedField.visibility.enabled">
                    <label><span>依赖字段</span><ElSelect v-model="selectedField.visibility.fieldKey" filterable placeholder="选择字段" @change="checkpoint"><ElOption v-for="field in conditionFields" :key="field.id" :label="`${field.label}（${field.key}）`" :value="field.key" /></ElSelect></label>
                    <label><span>判断条件</span><ElSelect v-model="selectedField.visibility.operator" @change="checkpoint"><ElOption v-for="option in operatorOptions" :key="option.value" :label="option.label" :value="option.value" /></ElSelect></label>
                    <label v-if="!['empty', 'not-empty'].includes(selectedField.visibility.operator)"><span>比较值</span><ElInput v-model="selectedField.visibility.value" @change="checkpoint" /></label>
                  </template>
                  <div class="inspector-separator" />
                  <div class="switch-row"><span>启用字段权限</span><ElSwitch v-model="selectedField.permission.enabled" @change="checkpoint" /></div>
                  <template v-if="selectedField.permission.enabled">
                    <label><span>权限模块</span><ElInput v-model="selectedField.permission.module" placeholder="例如：PATIENT" @change="checkpoint" /></label>
                    <label><span>权限动作</span><ElSelect v-model="selectedField.permission.action" @change="checkpoint"><ElOption label="查询" value="query" /><ElOption label="新增" value="create" /><ElOption label="修改" value="update" /><ElOption label="删除" value="delete" /><ElOption label="执行" value="execute" /></ElSelect></label>
                    <label><span>无权时</span><ElSelect v-model="selectedField.permission.deniedBehavior" @change="checkpoint"><ElOption label="隐藏" value="hidden" /><ElOption label="只读" value="readonly" /><ElOption label="禁用" value="disabled" /></ElSelect></label>
                  </template>
                </div>
              </ElTabPane>
              <ElTabPane label="事件" name="events" :disabled="isStructuralField(selectedField)">
                <div class="event-editor">
                  <div v-for="event in selectedField.events" :key="event.id" class="event-item">
                    <header><span>事件动作</span><button type="button" title="删除事件" @click="removeEvent(selectedField, event.id)"><Delete /></button></header>
                    <ElSelect v-model="event.event" @change="checkpoint"><ElOption label="值变更 Change" value="change" /><ElOption label="输入 Input" value="input" /><ElOption label="获得焦点 Focus" value="focus" /><ElOption label="失去焦点 Blur" value="blur" /></ElSelect>
                    <ElSelect v-model="event.actionType" @change="checkpoint"><ElOption label="消息提示 Toast" value="toast" /><ElOption label="刷新表单" value="refresh-form" /><ElOption label="调用接口" value="call-api" /><ElOption label="触发事件" value="emit-event" /></ElSelect>
                    <ElInput v-model="event.value" :placeholder="event.actionType === 'call-api' ? '接口地址' : event.actionType === 'emit-event' ? '事件名称' : '动作参数'" @change="checkpoint" />
                  </div>
                  <ElButton class="add-event-button" :icon="CirclePlus" @click="addEvent(selectedField)">添加事件动作</ElButton>
                </div>
              </ElTabPane>
            </ElTabs>
          </template>
          <template v-else>
            <div class="panel-heading"><span><Setting />表单设置</span></div>
            <div class="inspector-form form-settings">
              <label><span>表单列数</span><ElRadioGroup v-model="currentForm.settings.columns" size="small" @change="checkpoint"><ElRadioButton :value="1">1</ElRadioButton><ElRadioButton :value="2">2</ElRadioButton><ElRadioButton :value="3">3</ElRadioButton><ElRadioButton :value="4">4</ElRadioButton></ElRadioGroup></label>
              <label><span>标签位置</span><ElSelect v-model="currentForm.settings.labelPosition" @change="checkpoint"><ElOption label="输入框上方" value="top" /><ElOption label="输入框左侧" value="left" /></ElSelect></label>
              <label v-if="currentForm.settings.labelPosition === 'left'"><span>标签宽度</span><ElInputNumber v-model="currentForm.settings.labelWidth" :min="60" :max="180" controls-position="right" @change="checkpoint" /></label>
              <label><span>控件尺寸</span><ElSelect v-model="currentForm.settings.size" @change="checkpoint"><ElOption label="紧凑" value="small" /><ElOption label="默认" value="default" /><ElOption label="宽松" value="large" /></ElSelect></label>
              <label><span>提交按钮</span><ElInput v-model="currentForm.settings.submitText" @change="checkpoint" /></label>
              <div class="switch-row"><span>显示重置按钮</span><ElSwitch v-model="currentForm.settings.showReset" @change="checkpoint" /></div>
              <label v-if="currentForm.settings.showReset"><span>重置按钮</span><ElInput v-model="currentForm.settings.resetText" @change="checkpoint" /></label>
              <label><span>页面权限模块</span><ElInput v-model="currentForm.settings.permissionModule" @change="checkpoint" /></label>
            </div>
          </template>
          <button v-if="selectedField" class="edit-form-settings" type="button" @click="selectedFieldId = ''"><Setting />编辑表单设置</button>
        </aside>
      </main>
    </template>

    <ElDialog v-model="createDialogVisible" title="新建动态表单" width="min(520px, 92vw)" destroy-on-close>
      <ElForm label-position="top">
        <ElFormItem label="表单名称" required><ElInput v-model="createDraft.name" autofocus placeholder="例如：患者接诊信息表" @keyup.enter="createForm" /></ElFormItem>
        <ElFormItem label="表单编码" required><ElInput v-model="createDraft.code" placeholder="例如：PATIENT_INTAKE" @keyup.enter="createForm" /></ElFormItem>
        <ElFormItem label="用途说明"><ElInput v-model="createDraft.description" type="textarea" :rows="3" placeholder="说明表单的使用场景" /></ElFormItem>
      </ElForm>
      <template #footer><ElButton @click="createDialogVisible = false">取消</ElButton><ElButton type="primary" @click="createForm">创建并设计</ElButton></template>
    </ElDialog>

    <ElDialog v-model="metadataDialogVisible" title="表单基本信息" width="min(520px, 92vw)">
      <ElForm label-position="top">
        <ElFormItem label="表单名称" required><ElInput v-model="metadataDraft.name" /></ElFormItem>
        <ElFormItem label="表单编码" required><ElInput v-model="metadataDraft.code" /></ElFormItem>
        <ElFormItem label="用途说明"><ElInput v-model="metadataDraft.description" type="textarea" :rows="3" /></ElFormItem>
      </ElForm>
      <template #footer><ElButton @click="metadataDialogVisible = false">取消</ElButton><ElButton type="primary" @click="updateMetadata">保存</ElButton></template>
    </ElDialog>

    <ElDialog v-if="currentForm" v-model="previewVisible" :title="`预览 · ${currentForm.name}`" width="min(920px, 92vw)" destroy-on-close>
      <div class="preview-dialog-body"><DynamicFormPreview :form="currentForm" :project-id="projectId" :api-base-url="apiBaseUrl" :access-token="accessToken" interactive /></div>
    </ElDialog>

    <ElDialog v-model="transferVisible" :title="transferMode === 'import' ? '导入设计配置' : '导出设计配置'" width="min(820px, 92vw)">
      <div class="json-toolbar">
        <span>{{ transferMode === 'import' ? '粘贴由动态表单设计器导出的 JSON 配置。导入后不会自动保存。' : '包含设计器字段、校验、联动、权限和版本元数据。' }}</span>
        <ElButton v-if="transferMode === 'export'" link type="primary" @click="copyText(transferJson)">复制</ElButton>
      </div>
      <ElInput v-model="transferJson" type="textarea" :rows="18" spellcheck="false" class="json-editor" :readonly="transferMode === 'export'" />
      <template #footer>
        <ElButton @click="transferVisible = false">关闭</ElButton>
        <ElButton v-if="transferMode === 'export'" :icon="Download" @click="downloadJson(transferJson, 'designer')">下载 JSON</ElButton>
        <ElButton v-else type="primary" @click="applyImport">应用配置</ElButton>
      </template>
    </ElDialog>

    <ElDrawer v-if="currentForm" v-model="schemaVisible" title="Runtime Schema" size="min(720px, 92vw)">
      <div class="drawer-toolbar"><span>Schema v1.0 · {{ formComponentCount(currentForm.fields) }} 个控件</span><div><ElButton link type="primary" @click="copyText(runtimeSchema)">复制</ElButton><ElButton link type="primary" @click="downloadJson(runtimeSchema, 'runtime-schema')">下载</ElButton></div></div>
      <ElInput :model-value="runtimeSchema" type="textarea" :rows="30" readonly spellcheck="false" class="json-editor" />
    </ElDrawer>

    <ElDrawer v-if="currentForm" v-model="versionVisible" title="版本记录" size="min(460px, 92vw)">
      <div v-if="currentForm.versions.length" class="version-list">
        <article v-for="version in currentForm.versions" :key="version.version">
          <span class="version-mark">V{{ version.version }}</span>
          <div><strong>{{ version.note }}</strong><span>{{ formatTime(version.publishedAt) }} · {{ version.publishedBy }}</span><small>{{ version.fields.length }} 个控件</small></div>
          <ElButton link type="primary" @click="rollbackVersion(version)">恢复</ElButton>
        </article>
      </div>
      <ElEmpty v-else description="尚未发布任何版本" />
    </ElDrawer>
  </div>
</template>

<style scoped>
.dynamic-form-page { display: grid; width: 100%; height: 100%; min-height: 560px; grid-template-rows: 54px minmax(0, 1fr) 36px; overflow: hidden; color: #25313d; background: #f4f6f8; }
.dynamic-form-page.is-designer { grid-template-rows: 58px minmax(0, 1fr); }
button { font: inherit; }
.list-toolbar,
.designer-toolbar { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 16px; padding: 0 18px; border-bottom: 1px solid #dce2e8; background: #fff; }
.list-toolbar__filters,
.toolbar-actions,
.designer-actions,
.designer-command-group { display: flex; min-width: 0; align-items: center; gap: 8px; }
.list-toolbar__filters :deep(.el-input) { width: 260px; }
.form-list-area { min-height: 0; padding: 12px 16px 0; overflow: hidden; }
.form-list-area :deep(.el-table) { border: 1px solid #dfe5eb; border-bottom: 0; }
.form-list-area :deep(.el-table__header th) { height: 40px; color: #475467; background: #f7f9fb; font-size: 12px; }
.form-name-cell { display: flex; width: 100%; min-width: 0; align-items: center; gap: 10px; padding: 0; border: 0; color: inherit; background: transparent; cursor: pointer; text-align: left; }
.form-name-cell > span:last-child,
.time-cell { display: grid; min-width: 0; gap: 2px; }
.form-name-cell strong { overflow: hidden; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.form-name-cell small,
.time-cell small { overflow: hidden; color: #84909d; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.form-icon { display: grid; width: 30px; height: 30px; flex: 0 0 30px; place-items: center; border: 1px solid #cfe0f5; border-radius: 6px; color: #0c68d6; background: #eff6ff; }
.form-icon svg { width: 16px; }
.list-footer { display: flex; align-items: center; justify-content: flex-end; padding: 0 18px; border-top: 1px solid #dfe5eb; color: #687586; background: #fff; font-size: 12px; }

.designer-toolbar { position: relative; z-index: 3; padding: 0 12px; box-shadow: 0 1px 3px rgb(16 24 40 / 5%); }
.designer-title { display: flex; min-width: 200px; align-items: center; gap: 9px; }
.designer-title > button:last-child { display: grid; min-width: 0; gap: 2px; padding: 0; border: 0; color: inherit; background: transparent; cursor: pointer; text-align: left; }
.designer-title > button:last-child > span { display: flex; min-width: 0; align-items: center; gap: 7px; }
.designer-title strong { max-width: 220px; overflow: hidden; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.designer-title small { color: #7b8794; font-size: 10px; }
.designer-command-group { margin-left: auto; }
.designer-command-group :deep(.el-button + .el-button) { margin-left: 0; }
.designer-actions { overflow-x: auto; scrollbar-width: none; }
.designer-actions :deep(.el-button + .el-button) { margin-left: 0; }

.designer-workspace { display: grid; min-width: 0; min-height: 0; grid-template-columns: 226px minmax(420px, 1fr) 322px; grid-template-areas: 'palette canvas inspector'; overflow: hidden; }
.palette-panel,
.inspector-panel { min-width: 0; min-height: 0; background: #fff; }
.palette-panel { grid-area: palette; border-right: 1px solid #dce2e8; }
.inspector-panel { position: relative; display: flex; grid-area: inspector; flex-direction: column; border-left: 1px solid #dce2e8; }
.canvas-panel { display: grid; min-width: 0; min-height: 0; grid-area: canvas; grid-template-rows: 38px minmax(0, 1fr); background: #eef1f4; }
.panel-heading,
.canvas-toolbar { display: flex; height: 38px; align-items: center; justify-content: space-between; padding: 0 12px; border-bottom: 1px solid #e1e6eb; color: #344054; background: #fff; font-size: 12px; font-weight: 650; }
.panel-heading > span { display: inline-flex; min-width: 0; align-items: center; gap: 7px; }
.panel-heading svg { width: 15px; color: #0c68d6; }
.canvas-toolbar span:last-child { color: #84909d; font-size: 10px; font-weight: 400; }
.panel-search { padding: 9px 10px 4px; }
.palette-scroll { height: calc(100% - 85px); padding: 0 8px 18px; overflow: auto; }
.palette-group h3 { margin: 13px 5px 6px; color: #8a96a3; font-size: 10px; font-weight: 650; text-transform: uppercase; }
.palette-item { display: grid; width: 100%; min-height: 48px; grid-template-columns: 28px minmax(0, 1fr) 16px; align-items: center; gap: 8px; padding: 6px 7px; border: 1px solid transparent; border-radius: 5px; color: #344054; background: transparent; cursor: grab; text-align: left; }
.palette-item:hover { border-color: #c7d9ee; background: #f3f8fe; }
.palette-item:active { cursor: grabbing; }
.palette-item > span:nth-child(2) { display: grid; min-width: 0; gap: 2px; }
.palette-item strong { font-size: 12px; font-weight: 600; }
.palette-item small { overflow: hidden; color: #8a96a3; font-size: 9px; text-overflow: ellipsis; white-space: nowrap; }
.palette-item > svg { width: 14px; color: #90a0b2; opacity: 0; }
.palette-item:hover > svg { opacity: 1; }
.palette-symbol { display: grid; width: 26px; height: 26px; place-items: center; border: 1px solid #d7e2ef; border-radius: 5px; color: #0c68d6; background: #f6f9fd; font-size: 10px; font-weight: 700; }

.canvas-scroll { min-height: 0; padding: 18px; overflow: auto; }
.form-canvas { width: min(860px, 100%); min-height: 500px; margin: 0 auto; padding: 26px; border: 1px solid #d6dce3; background: #fff; box-shadow: 0 2px 8px rgb(16 24 40 / 7%); }
.canvas-grid { display: grid; grid-template-columns: repeat(24, minmax(0, 1fr)); column-gap: 14px; }
.drop-zone { height: 8px; grid-column: 1 / -1; margin: -4px 0; border-radius: 2px; }
.drop-zone:hover { background: #92bcea; }
.drop-zone.is-last { height: 24px; margin: 0; }
.canvas-field { position: relative; min-width: 0; margin: 5px 0; padding: 11px; border: 1px solid transparent; border-radius: 5px; cursor: pointer; }
.canvas-field:hover { border-color: #bdd1e8; background: #fafcff; }
.canvas-field.is-selected { border-color: #0c68d6; background: #f6faff; box-shadow: 0 0 0 1px #0c68d6; }
.canvas-field > label { display: flex; min-width: 0; align-items: center; gap: 4px; margin-bottom: 6px; color: #344054; font-size: 11px; font-weight: 600; }
.canvas-field > label i { color: #d92d20; font-style: normal; }
.canvas-field > label small { margin-left: auto; overflow: hidden; color: #a0a9b4; font-size: 9px; font-weight: 400; text-overflow: ellipsis; white-space: nowrap; }
.canvas-field :deep(.el-input-number),
.canvas-field :deep(.el-select),
.canvas-field :deep(.el-date-editor) { width: 100%; }
.canvas-field :deep(.is-disabled .el-input__wrapper),
.canvas-field :deep(.el-select__wrapper.is-disabled),
.canvas-field :deep(.el-textarea.is-disabled .el-textarea__inner) { background: #fff; }
.field-description { display: block; margin-top: 5px; color: #8a96a3; font-size: 9px; }
.field-drag-handle { position: absolute; top: 50%; left: -9px; display: none; width: 16px; height: 28px; align-items: center; justify-content: center; border: 1px solid #c7d7e9; border-radius: 4px; color: #6c7b8d; background: #fff; transform: translateY(-50%); cursor: grab; }
.field-drag-handle svg { width: 11px; }
.canvas-field.is-selected .field-drag-handle { display: flex; }
.field-actions { position: absolute; top: -14px; right: 5px; display: none; align-items: center; overflow: hidden; border: 1px solid #bed0e4; border-radius: 4px; background: #fff; box-shadow: 0 2px 5px rgb(16 24 40 / 10%); }
.canvas-field.is-selected .field-actions { display: flex; }
.field-actions button { display: grid; width: 27px; height: 25px; place-items: center; padding: 0; border: 0; border-right: 1px solid #e1e7ed; color: #536273; background: #fff; cursor: pointer; }
.field-actions button:last-child { border-right: 0; color: #c43232; }
.field-actions button:hover { background: #f1f6fb; }
.field-actions button:disabled { color: #c3cad1; cursor: not-allowed; }
.field-actions svg { width: 13px; }
.canvas-field.is-structural { grid-column: 1 / -1 !important; }
.canvas-section { display: flex; align-items: baseline; gap: 10px; padding-bottom: 7px; border-bottom: 1px solid #dfe5ec; }
.canvas-section strong { font-size: 13px; }
.canvas-section span { color: #8a96a3; font-size: 10px; }
.canvas-divider { display: flex; align-items: center; min-height: 12px; color: #84909d; font-size: 9px; }
.canvas-divider::before,
.canvas-divider::after { height: 1px; flex: 1; background: #e2e7ec; content: ''; }
.canvas-divider span { padding: 0 8px; }
.canvas-empty { display: grid; min-height: 440px; place-content: center; justify-items: center; gap: 7px; border: 1px dashed #b8c5d3; color: #84909d; text-align: center; }
.canvas-empty svg { width: 28px; color: #7da5d1; }
.canvas-empty strong { color: #536171; font-size: 13px; }
.canvas-empty span { font-size: 11px; }

.inspector-tabs { min-height: 0; flex: 1; }
.inspector-tabs :deep(.el-tabs__header) { margin: 0; padding: 0 9px; }
.inspector-tabs :deep(.el-tabs__nav) { width: 100%; }
.inspector-tabs :deep(.el-tabs__item) { min-width: 0; height: 38px; flex: 1; padding: 0 6px; font-size: 11px; }
.inspector-tabs :deep(.el-tabs__content) { height: calc(100% - 39px); overflow: auto; }
.inspector-tabs :deep(.el-tab-pane) { min-height: 100%; }
.inspector-form,
.event-editor { display: grid; gap: 12px; padding: 13px 13px 72px; }
.inspector-form > label,
.two-column-inputs > label { display: grid; min-width: 0; gap: 5px; }
.inspector-form label > span,
.switch-row > span { color: #536171; font-size: 10px; font-weight: 600; }
.inspector-form :deep(.el-select),
.inspector-form :deep(.el-input-number) { width: 100%; }
.switch-row { display: flex; min-height: 28px; align-items: center; justify-content: space-between; }
.two-column-inputs { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
.inspector-separator { height: 1px; margin: 2px 0; background: #e4e9ee; }
.option-editor { display: grid; gap: 6px; padding-top: 5px; border-top: 1px solid #e4e9ee; }
.image-config-editor,
.advanced-config-editor,
.table-config-editor { display: grid; gap: 12px; padding-top: 10px; border-top: 1px solid #e4e9ee; }
.image-config-editor > label,
.advanced-config-editor > label,
.table-config-editor > label,
.table-column-editor > label { display: grid; min-width: 0; gap: 5px; }
.image-config-editor label > span,
.advanced-config-editor label > span,
.table-config-editor label > span,
.table-column-editor label > span { color: #536171; font-size: 10px; font-weight: 600; }
.signature-color-input { width: 100%; height: 32px; padding: 3px 5px; border: 1px solid #dcdfe6; border-radius: 4px; background: #fff; cursor: pointer; }
.signature-color-input:focus-visible { border-color: #0c68d6; outline: 2px solid rgb(12 104 214 / 14%); }
.table-config-editor > header,
.table-column-options > header { display: flex; align-items: center; justify-content: space-between; color: #536171; font-size: 10px; font-weight: 650; }
.table-column-editor { display: grid; gap: 9px; padding: 10px; border: 1px solid #dce4eb; border-radius: 5px; background: #fafbfd; }
.table-column-editor > header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.table-column-editor > header strong { overflow: hidden; color: #344054; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.table-column-editor > header button,
.table-option-row > button { display: grid; width: 24px; height: 24px; flex: 0 0 24px; place-items: center; padding: 0; border: 0; color: #c13d3d; background: transparent; cursor: pointer; }
.table-column-editor > header button:disabled { color: #bdc5ce; cursor: not-allowed; }
.table-column-editor > header svg,
.table-option-row svg { width: 13px; }
.table-column-options { display: grid; gap: 6px; padding-top: 7px; border-top: 1px solid #e3e8ed; }
.table-option-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, .9fr) 24px; align-items: center; gap: 4px; }
.option-editor header,
.event-item header { display: flex; align-items: center; justify-content: space-between; color: #536171; font-size: 10px; font-weight: 650; }
.option-row { display: grid; grid-template-columns: 14px minmax(0, 1fr) minmax(0, .9fr) 24px; align-items: center; gap: 4px; }
.option-grip { color: #a5adb7; font-size: 10px; }
.option-row button,
.event-item header button { display: grid; width: 24px; height: 24px; place-items: center; padding: 0; border: 0; color: #c13d3d; background: transparent; cursor: pointer; }
.option-row button svg,
.event-item header button svg { width: 13px; }
.event-item { display: grid; gap: 7px; padding: 10px; border: 1px solid #dde4eb; border-radius: 5px; background: #fafbfc; }
.add-event-button { width: 100%; border-style: dashed; }
.edit-form-settings { position: absolute; right: 12px; bottom: 12px; left: 12px; display: flex; height: 34px; align-items: center; justify-content: center; gap: 6px; border: 1px solid #cbd8e6; border-radius: 5px; color: #315a87; background: #fff; cursor: pointer; box-shadow: 0 2px 5px rgb(16 24 40 / 7%); }
.edit-form-settings:hover { border-color: #0c68d6; color: #0c68d6; }
.edit-form-settings svg { width: 14px; }
.form-settings { overflow: auto; }

.preview-dialog-body { max-height: 68vh; padding: 4px 2px; overflow: auto; }
.json-toolbar,
.drawer-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 9px; color: #687586; font-size: 11px; }
.json-editor :deep(.el-textarea__inner) { font-family: 'SFMono-Regular', Consolas, monospace; font-size: 11px; line-height: 1.55; tab-size: 2; }
.version-list { display: grid; }
.version-list article { display: grid; grid-template-columns: 42px minmax(0, 1fr) auto; align-items: start; gap: 10px; padding: 14px 0; border-bottom: 1px solid #e5e9ee; }
.version-mark { display: grid; height: 28px; place-items: center; border-radius: 5px; color: #0c68d6; background: #edf5ff; font-size: 11px; font-weight: 700; }
.version-list article > div { display: grid; gap: 3px; }
.version-list strong { font-size: 12px; }
.version-list article span,
.version-list article small { color: #7b8794; font-size: 10px; }

@media (max-width: 1180px) {
  .designer-toolbar { gap: 7px; }
  .designer-title strong { max-width: 150px; }
  .designer-actions :deep(.el-button span) { display: none; }
  .designer-workspace { grid-template-columns: 205px minmax(390px, 1fr) 286px; }
}

@media (max-width: 900px) {
  .dynamic-form-page.is-designer { height: auto; min-height: 100%; overflow: auto; }
  .designer-workspace { grid-template-columns: 190px minmax(420px, 1fr); grid-template-areas: 'palette canvas' 'inspector inspector'; overflow: visible; }
  .palette-panel { min-height: 620px; }
  .canvas-panel { min-height: 620px; }
  .inspector-panel { min-height: 520px; border-top: 1px solid #dce2e8; border-left: 0; }
  .inspector-tabs :deep(.el-tabs__content) { height: auto; }
}

@media (max-width: 680px) {
  .dynamic-form-page { height: auto; min-height: 100%; grid-template-rows: auto minmax(520px, 1fr) 36px; overflow: visible; }
  .dynamic-form-page.is-designer { grid-template-rows: auto minmax(0, 1fr); }
  .list-toolbar { min-height: 96px; align-items: stretch; flex-direction: column; padding: 10px; }
  .list-toolbar__filters { align-items: stretch; flex-direction: column; }
  .list-toolbar__filters :deep(.el-input) { width: 100%; }
  .toolbar-actions { justify-content: flex-end; }
  .form-list-area { min-height: 520px; overflow: auto; }
  .designer-toolbar { position: sticky; top: 0; min-height: 104px; align-items: flex-start; flex-wrap: wrap; padding: 8px; }
  .designer-title { flex: 1; }
  .designer-command-group { margin-left: 0; }
  .designer-actions { width: 100%; }
  .designer-workspace { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-areas: 'palette' 'canvas' 'inspector'; }
  .palette-panel { min-height: 360px; }
  .palette-scroll { height: 275px; }
  .canvas-panel { min-height: 620px; }
  .canvas-scroll { padding: 10px; }
  .form-canvas { padding: 16px 12px; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { scroll-behavior: auto !important; transition: none !important; }
}
</style>
