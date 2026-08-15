<script setup lang="ts">
import {
  ArrowDown,
  ArrowUp,
  Delete,
  EditPen,
  Plus,
  Refresh,
  Search
} from '@element-plus/icons-vue';
import {EmisDialog} from '@emis/ui-vue';
import {
  ElAlert,
  ElButton,
  ElColorPicker,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTooltip
} from 'element-plus';
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  TimelineMaintenanceApiError,
  createTimelineDefinition,
  deleteTimelineDefinition,
  getTimelineDefinition,
  listTimelineDefinitions,
  updateTimelineDefinition,
  type TimelineDefinition,
  type TimelineDefinitionInput,
  type TimelineDefinitionSummary,
  type TimelineMaintenanceApiContext,
  type TimelineNode,
  type TimelinePermissions,
  type TimelineStage,
  type TimelineStatus
} from './timeline-maintenance-api';

defineOptions({inheritAttrs: false});

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();

type TimelineDialogMode = 'create' | 'edit' | null;
type ItemDialogMode = 'create' | 'edit' | null;

type TimelineForm = {
  timelineCode: string;
  timelineName: string;
  description: string;
  status: TimelineStatus;
  stageId: string;
  stageName: string;
  color: string;
  durationLabel: string;
  minMinutes?: number;
  maxMinutes?: number;
  nodeId: string;
  nodeCode: string;
  nodeName: string;
  nodeDescription: string;
};

type StageForm = {
  stageId: string;
  stageName: string;
  color: string;
  durationLabel: string;
  minMinutes?: number;
  maxMinutes?: number;
  nodeId: string;
  nodeCode: string;
  nodeName: string;
  nodeDescription: string;
};

type NodeForm = Omit<TimelineNode, 'sortOrder'>;

const emptyPermissions: TimelinePermissions = {query: false, create: false, update: false, delete: false};
const statusOptions: Array<{value: TimelineStatus | ''; label: string}> = [
  {value: '', label: '全部状态'},
  {value: 'DRAFT', label: '草稿'},
  {value: 'PUBLISHED', label: '已发布'},
  {value: 'DISABLED', label: '已停用'}
];
const keyPattern = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const codePattern = /^[A-Z][A-Z0-9_]{1,63}$/;

const context = computed<TimelineMaintenanceApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const query = reactive<{keyword: string; status: TimelineStatus | ''}>({keyword: '', status: ''});
const rows = ref<TimelineDefinitionSummary[]>([]);
const total = ref(0);
const permissions = ref<TimelinePermissions>({...emptyPermissions});
const definition = ref<TimelineDefinition | null>(null);
const selectedTimelineId = ref<number | null>(null);
const activeStageId = ref('');
const listLoading = ref(true);
const detailLoading = ref(false);
const saving = ref(false);
const pageError = ref('');
let listRevision = 0;
let detailRevision = 0;

const timelineDialogMode = ref<TimelineDialogMode>(null);
const timelineDialogOpen = computed({
  get: () => timelineDialogMode.value !== null,
  set: value => {
    if (!value) timelineDialogMode.value = null;
  }
});
const timelineForm = reactive<TimelineForm>(createEmptyTimelineForm());

const stageDialogMode = ref<ItemDialogMode>(null);
const editingStageIndex = ref(-1);
const stageDialogOpen = computed({
  get: () => stageDialogMode.value !== null,
  set: value => {
    if (!value) stageDialogMode.value = null;
  }
});
const stageForm = reactive<StageForm>(createEmptyStageForm());

const nodeDialogMode = ref<ItemDialogMode>(null);
const editingNodeIndex = ref(-1);
const nodeDialogOpen = computed({
  get: () => nodeDialogMode.value !== null,
  set: value => {
    if (!value) nodeDialogMode.value = null;
  }
});
const nodeForm = reactive<NodeForm>(createEmptyNodeForm());

const activeStage = computed(() => (
  definition.value?.stages.find(stage => stage.stageId === activeStageId.value) || null
));
const selectedSummary = computed(() => (
  rows.value.find(row => row.timelineId === selectedTimelineId.value) || null
));
const totalNodeCount = computed(() => (
  definition.value?.stages.reduce((count, stage) => count + stage.nodes.length, 0) || 0
));

function createEmptyTimelineForm(): TimelineForm {
  return {
    timelineCode: '',
    timelineName: '',
    description: '',
    status: 'DRAFT',
    stageId: '',
    stageName: '',
    color: '#409EFF',
    durationLabel: '',
    minMinutes: undefined,
    maxMinutes: undefined,
    nodeId: '',
    nodeCode: '',
    nodeName: '',
    nodeDescription: ''
  };
}

function createEmptyStageForm(): StageForm {
  return {
    stageId: '',
    stageName: '',
    color: '#409EFF',
    durationLabel: '',
    minMinutes: undefined,
    maxMinutes: undefined,
    nodeId: '',
    nodeCode: '',
    nodeName: '',
    nodeDescription: ''
  };
}

function createEmptyNodeForm(): NodeForm {
  return {nodeId: '', nodeCode: '', nodeName: '', description: ''};
}

function replaceReactive<T extends object>(target: T, source: T) {
  Object.assign(target, source);
}

function cloneDefinition(value: TimelineDefinition): TimelineDefinition {
  return {
    ...value,
    stages: value.stages.map(stage => ({
      ...stage,
      nodes: stage.nodes.map(node => ({...node}))
    }))
  };
}

function normalizedInput(value: TimelineDefinition): TimelineDefinitionInput {
  return {
    timelineId: value.timelineId,
    timelineCode: value.timelineCode.trim().toUpperCase(),
    timelineName: value.timelineName.trim(),
    description: value.description.trim(),
    status: value.status,
    version: value.version,
    stages: value.stages.map((stage, stageIndex) => ({
      ...stage,
      stageId: stage.stageId.trim(),
      stageName: stage.stageName.trim(),
      color: stage.color.toUpperCase(),
      durationLabel: stage.durationLabel.trim(),
      minMinutes: stage.minMinutes,
      maxMinutes: stage.maxMinutes,
      sortOrder: stageIndex + 1,
      nodes: stage.nodes.map((node, nodeIndex) => ({
        ...node,
        nodeId: node.nodeId.trim(),
        nodeCode: node.nodeCode.trim().toUpperCase(),
        nodeName: node.nodeName.trim(),
        description: node.description.trim(),
        sortOrder: nodeIndex + 1
      }))
    }))
  };
}

function apiErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function statusLabel(status: TimelineStatus) {
  return status === 'PUBLISHED' ? '已发布' : status === 'DISABLED' ? '已停用' : '草稿';
}

function statusTagType(status: TimelineStatus) {
  return status === 'PUBLISHED' ? 'success' : status === 'DISABLED' ? 'info' : 'warning';
}

function asTimelineStage(value: unknown) {
  return value as TimelineStage;
}

function asTimelineNode(value: unknown) {
  return value as TimelineNode;
}

function formatDateTime(value: string) {
  if (!value) return '-';
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', {hour12: false});
}

function validateMinutes(minMinutes?: number, maxMinutes?: number) {
  if (minMinutes !== undefined && (minMinutes < 0 || minMinutes > 1440)) {
    ElMessage.warning('最短时限必须在 0 到 1440 分钟之间');
    return false;
  }
  if (maxMinutes !== undefined && (maxMinutes < 0 || maxMinutes > 1440)) {
    ElMessage.warning('最长时限必须在 0 到 1440 分钟之间');
    return false;
  }
  if (minMinutes !== undefined && maxMinutes !== undefined && maxMinutes < minMinutes) {
    ElMessage.warning('最长时限不能小于最短时限');
    return false;
  }
  return true;
}

function validateStageValues(form: Pick<StageForm, 'stageId' | 'stageName' | 'color' | 'durationLabel' | 'minMinutes' | 'maxMinutes'>) {
  if (!keyPattern.test(form.stageId.trim())) {
    ElMessage.warning('阶段标识必须以字母开头，只能包含字母、数字、下划线和短横线');
    return false;
  }
  if (!form.stageName.trim() || form.stageName.trim().length > 80) {
    ElMessage.warning('阶段名称不能为空且不能超过 80 个字符');
    return false;
  }
  if (!/^#[0-9A-Fa-f]{6}$/.test(form.color)) {
    ElMessage.warning('阶段颜色必须使用 #RRGGBB 格式');
    return false;
  }
  if (form.durationLabel.trim().length > 40) {
    ElMessage.warning('时限说明不能超过 40 个字符');
    return false;
  }
  return validateMinutes(form.minMinutes, form.maxMinutes);
}

function validateNodeValues(form: {nodeId: string; nodeCode: string; nodeName: string; description?: string}) {
  if (!keyPattern.test(form.nodeId.trim())) {
    ElMessage.warning('节点标识必须以字母开头，只能包含字母、数字、下划线和短横线');
    return false;
  }
  if (form.nodeCode.trim().length > 32) {
    ElMessage.warning('节点编码不能超过 32 个字符');
    return false;
  }
  if (!form.nodeName.trim() || form.nodeName.trim().length > 120) {
    ElMessage.warning('节点名称不能为空且不能超过 120 个字符');
    return false;
  }
  if ((form.description || '').trim().length > 300) {
    ElMessage.warning('节点说明不能超过 300 个字符');
    return false;
  }
  return true;
}

async function loadDefinition(timelineId: number, preferredStageId = '') {
  const revision = ++detailRevision;
  selectedTimelineId.value = timelineId;
  detailLoading.value = true;
  try {
    const loaded = await getTimelineDefinition(context.value, timelineId);
    if (revision !== detailRevision) return;
    definition.value = loaded;
    const stageId = preferredStageId || activeStageId.value;
    activeStageId.value = loaded.stages.some(stage => stage.stageId === stageId)
      ? stageId
      : loaded.stages[0]?.stageId || '';
  } catch (error) {
    if (revision !== detailRevision) return;
    definition.value = null;
    pageError.value = apiErrorMessage(error, '加载时间轴详情失败');
  } finally {
    if (revision === detailRevision) detailLoading.value = false;
  }
}

async function loadList(preferredTimelineId = selectedTimelineId.value) {
  const revision = ++listRevision;
  listLoading.value = true;
  pageError.value = '';
  try {
    const result = await listTimelineDefinitions(context.value, query);
    if (revision !== listRevision) return;
    rows.value = result.rows;
    total.value = result.total;
    permissions.value = result.permissions;
    const nextId = result.rows.some(row => row.timelineId === preferredTimelineId)
      ? preferredTimelineId
      : result.rows[0]?.timelineId || null;
    if (nextId) await loadDefinition(nextId);
    else {
      selectedTimelineId.value = null;
      activeStageId.value = '';
      definition.value = null;
    }
  } catch (error) {
    if (revision !== listRevision) return;
    rows.value = [];
    total.value = 0;
    permissions.value = {...emptyPermissions};
    selectedTimelineId.value = null;
    definition.value = null;
    pageError.value = apiErrorMessage(error, '加载时间轴列表失败');
  } finally {
    if (revision === listRevision) listLoading.value = false;
  }
}

async function selectTimeline(row: TimelineDefinitionSummary) {
  if (row.timelineId === selectedTimelineId.value && definition.value) return;
  pageError.value = '';
  await loadDefinition(row.timelineId);
}

function selectStage(row: TimelineStage) {
  activeStageId.value = row.stageId;
}

function syncSummary(updated: TimelineDefinition) {
  const index = rows.value.findIndex(row => row.timelineId === updated.timelineId);
  if (index < 0) return;
  rows.value[index] = {
    ...rows.value[index],
    timelineCode: updated.timelineCode,
    timelineName: updated.timelineName,
    description: updated.description,
    status: updated.status,
    stageCount: updated.stages.length,
    nodeCount: updated.stages.reduce((count, stage) => count + stage.nodes.length, 0),
    version: updated.version,
    updatedBy: updated.updatedBy,
    updatedAt: updated.updatedAt
  };
}

async function persistDefinition(next: TimelineDefinition, successMessage: string, preferredStageId = activeStageId.value) {
  if (!permissions.value.update) {
    ElMessage.warning('没有时间轴修改权限');
    return false;
  }
  saving.value = true;
  try {
    const updated = await updateTimelineDefinition(context.value, next.timelineId, normalizedInput(next));
    definition.value = updated;
    activeStageId.value = updated.stages.some(stage => stage.stageId === preferredStageId)
      ? preferredStageId
      : updated.stages[0]?.stageId || '';
    syncSummary(updated);
    ElMessage.success(successMessage);
    return true;
  } catch (error) {
    if (error instanceof TimelineMaintenanceApiError && error.errorCode === 'CONCURRENT_MODIFICATION') {
      ElMessage.warning(error.message);
      await loadList(next.timelineId);
    } else {
      ElMessage.error(apiErrorMessage(error, '保存时间轴失败'));
    }
    return false;
  } finally {
    saving.value = false;
  }
}

function openCreateTimeline() {
  if (!permissions.value.create) {
    ElMessage.warning('没有时间轴新增权限');
    return;
  }
  replaceReactive(timelineForm, createEmptyTimelineForm());
  timelineDialogMode.value = 'create';
}

function openEditTimeline() {
  if (!definition.value || !permissions.value.update) return;
  replaceReactive(timelineForm, {
    ...createEmptyTimelineForm(),
    timelineCode: definition.value.timelineCode,
    timelineName: definition.value.timelineName,
    description: definition.value.description,
    status: definition.value.status
  });
  timelineDialogMode.value = 'edit';
}

function validateTimelineBase() {
  timelineForm.timelineCode = timelineForm.timelineCode.trim().toUpperCase();
  if (!codePattern.test(timelineForm.timelineCode)) {
    ElMessage.warning('时间轴编码必须以大写字母开头，只能包含大写字母、数字和下划线，且至少 2 位');
    return false;
  }
  if (!timelineForm.timelineName.trim() || timelineForm.timelineName.trim().length > 120) {
    ElMessage.warning('时间轴名称不能为空且不能超过 120 个字符');
    return false;
  }
  if (timelineForm.description.trim().length > 500) {
    ElMessage.warning('时间轴说明不能超过 500 个字符');
    return false;
  }
  return true;
}

async function submitTimeline() {
  if (!validateTimelineBase()) return;
  if (timelineDialogMode.value === 'create') {
    if (!validateStageValues(timelineForm) || !validateNodeValues({
      nodeId: timelineForm.nodeId,
      nodeCode: timelineForm.nodeCode,
      nodeName: timelineForm.nodeName,
      description: timelineForm.nodeDescription
    })) return;
    saving.value = true;
    try {
      const created = await createTimelineDefinition(context.value, {
        timelineCode: timelineForm.timelineCode,
        timelineName: timelineForm.timelineName.trim(),
        description: timelineForm.description.trim(),
        status: timelineForm.status,
        stages: [{
          stageId: timelineForm.stageId.trim(),
          stageName: timelineForm.stageName.trim(),
          color: timelineForm.color.toUpperCase(),
          durationLabel: timelineForm.durationLabel.trim(),
          minMinutes: timelineForm.minMinutes,
          maxMinutes: timelineForm.maxMinutes,
          sortOrder: 1,
          nodes: [{
            nodeId: timelineForm.nodeId.trim(),
            nodeCode: timelineForm.nodeCode.trim().toUpperCase(),
            nodeName: timelineForm.nodeName.trim(),
            description: timelineForm.nodeDescription.trim(),
            sortOrder: 1
          }]
        }]
      });
      timelineDialogMode.value = null;
      ElMessage.success('时间轴新增成功');
      await loadList(created.timelineId);
    } catch (error) {
      ElMessage.error(apiErrorMessage(error, '新增时间轴失败'));
    } finally {
      saving.value = false;
    }
    return;
  }
  if (!definition.value) return;
  const next = cloneDefinition(definition.value);
  next.timelineCode = timelineForm.timelineCode;
  next.timelineName = timelineForm.timelineName;
  next.description = timelineForm.description;
  next.status = timelineForm.status;
  if (await persistDefinition(next, '时间轴信息保存成功')) timelineDialogMode.value = null;
}

async function removeTimeline(row: TimelineDefinitionSummary) {
  if (!permissions.value.delete) return;
  try {
    await ElMessageBox.confirm(`确认删除时间轴“${row.timelineName}”？删除后无法恢复。`, '提示', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  saving.value = true;
  try {
    await deleteTimelineDefinition(context.value, row.timelineId, row.version);
    ElMessage.success('时间轴删除成功');
    await loadList(row.timelineId === selectedTimelineId.value ? null : selectedTimelineId.value);
  } catch (error) {
    if (error instanceof TimelineMaintenanceApiError && error.errorCode === 'CONCURRENT_MODIFICATION') {
      ElMessage.warning(error.message);
      await loadList(row.timelineId);
    } else {
      ElMessage.error(apiErrorMessage(error, '删除时间轴失败'));
    }
  } finally {
    saving.value = false;
  }
}

function openCreateStage() {
  if (!definition.value || !permissions.value.update) return;
  if (definition.value.stages.length >= 12) {
    ElMessage.warning('一个时间轴最多包含 12 个阶段');
    return;
  }
  if (totalNodeCount.value >= 120) {
    ElMessage.warning('一个时间轴最多包含 120 个节点，无法再新增阶段');
    return;
  }
  replaceReactive(stageForm, createEmptyStageForm());
  editingStageIndex.value = -1;
  stageDialogMode.value = 'create';
}

function openEditStage(stage: TimelineStage) {
  if (!permissions.value.update) return;
  replaceReactive(stageForm, {
    ...createEmptyStageForm(),
    stageId: stage.stageId,
    stageName: stage.stageName,
    color: stage.color,
    durationLabel: stage.durationLabel,
    minMinutes: stage.minMinutes,
    maxMinutes: stage.maxMinutes
  });
  editingStageIndex.value = definition.value?.stages.findIndex(item => item.stageId === stage.stageId) ?? -1;
  stageDialogMode.value = 'edit';
}

async function submitStage() {
  if (!definition.value || !validateStageValues(stageForm)) return;
  const duplicateStage = definition.value.stages.some((stage, index) => (
    stage.stageId === stageForm.stageId.trim() && index !== editingStageIndex.value
  ));
  if (duplicateStage) {
    ElMessage.warning('阶段标识不能重复');
    return;
  }
  if (stageDialogMode.value === 'create') {
    if (!validateNodeValues({
      nodeId: stageForm.nodeId,
      nodeCode: stageForm.nodeCode,
      nodeName: stageForm.nodeName,
      description: stageForm.nodeDescription
    })) return;
    const duplicateNode = definition.value.stages.some(stage => (
      stage.nodes.some(node => node.nodeId === stageForm.nodeId.trim())
    ));
    if (duplicateNode) {
      ElMessage.warning('节点标识在当前时间轴中不能重复');
      return;
    }
  }
  const next = cloneDefinition(definition.value);
  const stage: TimelineStage = {
    stageId: stageForm.stageId.trim(),
    stageName: stageForm.stageName.trim(),
    color: stageForm.color.toUpperCase(),
    durationLabel: stageForm.durationLabel.trim(),
    minMinutes: stageForm.minMinutes,
    maxMinutes: stageForm.maxMinutes,
    sortOrder: 0,
    nodes: []
  };
  if (stageDialogMode.value === 'create') {
    stage.nodes = [{
      nodeId: stageForm.nodeId.trim(),
      nodeCode: stageForm.nodeCode.trim().toUpperCase(),
      nodeName: stageForm.nodeName.trim(),
      description: stageForm.nodeDescription.trim(),
      sortOrder: 1
    }];
    next.stages.push(stage);
  } else if (editingStageIndex.value >= 0) {
    stage.nodes = next.stages[editingStageIndex.value].nodes;
    next.stages.splice(editingStageIndex.value, 1, stage);
  }
  if (await persistDefinition(next, stageDialogMode.value === 'create' ? '阶段新增成功' : '阶段修改成功', stage.stageId)) {
    stageDialogMode.value = null;
  }
}

async function removeStage(stage: TimelineStage) {
  if (!definition.value || !permissions.value.update) return;
  if (definition.value.stages.length <= 1) {
    ElMessage.warning('时间轴至少保留一个阶段');
    return;
  }
  try {
    await ElMessageBox.confirm(`确认删除阶段“${stage.stageName}”及其全部节点？`, '提示', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  const next = cloneDefinition(definition.value);
  next.stages = next.stages.filter(item => item.stageId !== stage.stageId);
  await persistDefinition(next, '阶段删除成功', next.stages[0]?.stageId || '');
}

async function moveStage(stage: TimelineStage, offset: -1 | 1) {
  if (!definition.value || !permissions.value.update) return;
  const next = cloneDefinition(definition.value);
  const index = next.stages.findIndex(item => item.stageId === stage.stageId);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= next.stages.length) return;
  [next.stages[index], next.stages[target]] = [next.stages[target], next.stages[index]];
  await persistDefinition(next, '阶段顺序已更新', stage.stageId);
}

function openCreateNode() {
  if (!definition.value || !activeStage.value || !permissions.value.update) return;
  if (activeStage.value.nodes.length >= 40) {
    ElMessage.warning('一个阶段最多包含 40 个节点');
    return;
  }
  if (totalNodeCount.value >= 120) {
    ElMessage.warning('一个时间轴最多包含 120 个节点');
    return;
  }
  replaceReactive(nodeForm, createEmptyNodeForm());
  editingNodeIndex.value = -1;
  nodeDialogMode.value = 'create';
}

function openEditNode(node: TimelineNode) {
  if (!activeStage.value || !permissions.value.update) return;
  replaceReactive(nodeForm, {
    nodeId: node.nodeId,
    nodeCode: node.nodeCode,
    nodeName: node.nodeName,
    description: node.description
  });
  editingNodeIndex.value = activeStage.value.nodes.findIndex(item => item.nodeId === node.nodeId);
  nodeDialogMode.value = 'edit';
}

async function submitNode() {
  if (!definition.value || !activeStage.value || !validateNodeValues(nodeForm)) return;
  const duplicateNode = definition.value.stages.some(stage => stage.nodes.some((node, index) => (
    node.nodeId === nodeForm.nodeId.trim()
      && (stage.stageId !== activeStage.value?.stageId || index !== editingNodeIndex.value)
  )));
  if (duplicateNode) {
    ElMessage.warning('节点标识在当前时间轴中不能重复');
    return;
  }
  const next = cloneDefinition(definition.value);
  const stage = next.stages.find(item => item.stageId === activeStage.value?.stageId);
  if (!stage) return;
  const node: TimelineNode = {
    nodeId: nodeForm.nodeId.trim(),
    nodeCode: nodeForm.nodeCode.trim().toUpperCase(),
    nodeName: nodeForm.nodeName.trim(),
    description: nodeForm.description.trim(),
    sortOrder: 0
  };
  if (nodeDialogMode.value === 'create') stage.nodes.push(node);
  else if (editingNodeIndex.value >= 0) stage.nodes.splice(editingNodeIndex.value, 1, node);
  if (await persistDefinition(next, nodeDialogMode.value === 'create' ? '节点新增成功' : '节点修改成功', stage.stageId)) {
    nodeDialogMode.value = null;
  }
}

async function removeNode(node: TimelineNode) {
  if (!definition.value || !activeStage.value || !permissions.value.update) return;
  if (activeStage.value.nodes.length <= 1) {
    ElMessage.warning('每个阶段至少保留一个节点');
    return;
  }
  try {
    await ElMessageBox.confirm(`确认删除节点“${node.nodeName}”？`, '提示', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  const next = cloneDefinition(definition.value);
  const stage = next.stages.find(item => item.stageId === activeStage.value?.stageId);
  if (!stage) return;
  stage.nodes = stage.nodes.filter(item => item.nodeId !== node.nodeId);
  await persistDefinition(next, '节点删除成功', stage.stageId);
}

async function moveNode(node: TimelineNode, offset: -1 | 1) {
  if (!definition.value || !activeStage.value || !permissions.value.update) return;
  const next = cloneDefinition(definition.value);
  const stage = next.stages.find(item => item.stageId === activeStage.value?.stageId);
  if (!stage) return;
  const index = stage.nodes.findIndex(item => item.nodeId === node.nodeId);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= stage.nodes.length) return;
  [stage.nodes[index], stage.nodes[target]] = [stage.nodes[target], stage.nodes[index]];
  await persistDefinition(next, '节点顺序已更新', stage.stageId);
}

watch(() => [props.projectId, props.apiBaseUrl, props.accessToken], () => {
  void loadList(null);
});

onMounted(() => {
  void loadList(null);
});
</script>

<template>
  <section class="timeline-maintenance-page" v-loading="listLoading || detailLoading || saving">
    <ElAlert
      v-if="pageError"
      class="page-alert"
      type="error"
      :title="pageError"
      show-icon
      :closable="false"
    />

    <div class="maintenance-columns">
      <section class="maintenance-panel timeline-panel">
        <header class="box-header">
          <span class="table-title">时间轴列表</span>
          <div class="header-actions">
            <ElTooltip content="刷新" placement="top">
              <ElButton :icon="Refresh" circle size="small" aria-label="刷新时间轴" @click="loadList()" />
            </ElTooltip>
            <ElTooltip content="新增时间轴" placement="top">
              <ElButton type="primary" :icon="Plus" circle size="small" :disabled="!permissions.create" aria-label="新增时间轴" @click="openCreateTimeline" />
            </ElTooltip>
            <ElTooltip content="编辑时间轴" placement="top">
              <ElButton type="primary" plain :icon="EditPen" circle size="small" :disabled="!selectedSummary || !permissions.update" aria-label="编辑时间轴" @click="openEditTimeline" />
            </ElTooltip>
            <ElTooltip content="删除时间轴" placement="top">
              <ElButton type="danger" plain :icon="Delete" circle size="small" :disabled="!selectedSummary || !permissions.delete" aria-label="删除时间轴" @click="selectedSummary && removeTimeline(selectedSummary)" />
            </ElTooltip>
          </div>
        </header>

        <div class="filter-bar">
          <ElInput
            v-model="query.keyword"
            clearable
            size="small"
            placeholder="名称或编码"
            maxlength="100"
            @keyup.enter="loadList(null)"
          />
          <ElSelect v-model="query.status" size="small" aria-label="时间轴状态">
            <ElOption v-for="item in statusOptions" :key="item.value || 'ALL'" :label="item.label" :value="item.value" />
          </ElSelect>
          <ElButton type="primary" size="small" :icon="Search" aria-label="查询" @click="loadList(null)" />
        </div>

        <div class="panel-caption">
          <span>定义列表</span>
          <span>共 {{ total }} 条</span>
        </div>

        <ElTable
          :data="rows"
          border
          size="small"
          height="100%"
          highlight-current-row
          row-key="timelineId"
          :current-row-key="selectedTimelineId || undefined"
          empty-text="暂无时间轴"
          @row-click="selectTimeline"
        >
          <ElTableColumn type="index" label="序号" width="52" align="center" />
          <ElTableColumn prop="timelineName" label="时间轴名称" min-width="130" show-overflow-tooltip>
            <template #default="scope">
              <div class="timeline-name-cell">
                <strong>{{ scope.row.timelineName }}</strong>
                <span>{{ scope.row.timelineCode }}</span>
              </div>
            </template>
          </ElTableColumn>
          <ElTableColumn label="状态" width="68" align="center">
            <template #default="scope">
              <ElTag :type="statusTagType(scope.row.status)" size="small" effect="plain">
                {{ statusLabel(scope.row.status) }}
              </ElTag>
            </template>
          </ElTableColumn>
        </ElTable>
      </section>

      <section class="maintenance-panel stage-panel">
        <header class="box-header">
          <span class="table-title">阶段列表</span>
          <ElButton
            type="primary"
            size="small"
            :icon="Plus"
            :disabled="!definition || !permissions.update"
            @click="openCreateStage"
          >
            添加阶段
          </ElButton>
        </header>

        <div v-if="definition" class="panel-caption definition-caption">
          <span>{{ definition.timelineName }}</span>
          <span>{{ definition.stages.length }}/12 个阶段</span>
        </div>

        <ElTable
          v-if="definition"
          :data="definition.stages"
          border
          size="small"
          height="100%"
          highlight-current-row
          row-key="stageId"
          :current-row-key="activeStageId || undefined"
          @row-click="selectStage"
        >
          <ElTableColumn type="index" label="序号" width="52" align="center" />
          <ElTableColumn label="阶段名称" min-width="130" show-overflow-tooltip>
            <template #default="scope">
              <div class="stage-name-cell">
                <i class="color-swatch" :style="{backgroundColor: scope.row.color}" />
                <div>
                  <strong>{{ scope.row.stageName }}</strong>
                  <span>{{ scope.row.stageId }}</span>
                </div>
              </div>
            </template>
          </ElTableColumn>
          <ElTableColumn label="时限" width="96" show-overflow-tooltip>
            <template #default="scope">
              {{ scope.row.durationLabel || '-' }}
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="118" align="center" fixed="right">
            <template #default="scope">
              <div class="row-actions">
                <ElTooltip content="上移" placement="top">
                  <ElButton
                    link
                    :icon="ArrowUp"
                    :disabled="!permissions.update || scope.$index === 0"
                    aria-label="上移阶段"
                    @click.stop="moveStage(asTimelineStage(scope.row), -1)"
                  />
                </ElTooltip>
                <ElTooltip content="下移" placement="top">
                  <ElButton
                    link
                    :icon="ArrowDown"
                    :disabled="!permissions.update || scope.$index === definition.stages.length - 1"
                    aria-label="下移阶段"
                    @click.stop="moveStage(asTimelineStage(scope.row), 1)"
                  />
                </ElTooltip>
                <ElTooltip content="编辑" placement="top">
                  <ElButton link type="primary" :icon="EditPen" :disabled="!permissions.update" aria-label="编辑阶段" @click.stop="openEditStage(asTimelineStage(scope.row))" />
                </ElTooltip>
                <ElTooltip content="删除" placement="top">
                  <ElButton link type="danger" :icon="Delete" :disabled="!permissions.update" aria-label="删除阶段" @click.stop="removeStage(asTimelineStage(scope.row))" />
                </ElTooltip>
              </div>
            </template>
          </ElTableColumn>
        </ElTable>
        <ElEmpty v-else description="请先选择时间轴" :image-size="72" />
      </section>

      <section class="maintenance-panel node-panel">
        <header class="box-header">
          <span class="table-title">节点列表</span>
          <ElButton
            type="primary"
            size="small"
            :icon="Plus"
            :disabled="!activeStage || !permissions.update"
            @click="openCreateNode"
          >
            添加节点
          </ElButton>
        </header>

        <div v-if="activeStage" class="panel-caption definition-caption">
          <span>{{ activeStage.stageName }}</span>
          <span>{{ activeStage.nodes.length }}/40 个节点</span>
        </div>

        <ElTable
          v-if="activeStage"
          :data="activeStage.nodes"
          border
          size="small"
          height="100%"
          empty-text="暂无节点"
        >
          <ElTableColumn type="index" label="序号" width="52" align="center" />
          <ElTableColumn prop="nodeName" label="节点名称" min-width="120" show-overflow-tooltip />
          <ElTableColumn prop="nodeCode" label="节点编码" min-width="105" show-overflow-tooltip>
            <template #default="scope">{{ scope.row.nodeCode || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn prop="description" label="说明" min-width="120" show-overflow-tooltip />
          <ElTableColumn label="操作" width="118" align="center" fixed="right">
            <template #default="scope">
              <div class="row-actions">
                <ElTooltip content="上移" placement="top">
                  <ElButton
                    link
                    :icon="ArrowUp"
                    :disabled="!permissions.update || scope.$index === 0"
                    aria-label="上移节点"
                    @click="moveNode(asTimelineNode(scope.row), -1)"
                  />
                </ElTooltip>
                <ElTooltip content="下移" placement="top">
                  <ElButton
                    link
                    :icon="ArrowDown"
                    :disabled="!permissions.update || scope.$index === activeStage.nodes.length - 1"
                    aria-label="下移节点"
                    @click="moveNode(asTimelineNode(scope.row), 1)"
                  />
                </ElTooltip>
                <ElTooltip content="编辑" placement="top">
                  <ElButton link type="primary" :icon="EditPen" :disabled="!permissions.update" aria-label="编辑节点" @click="openEditNode(asTimelineNode(scope.row))" />
                </ElTooltip>
                <ElTooltip content="删除" placement="top">
                  <ElButton link type="danger" :icon="Delete" :disabled="!permissions.update" aria-label="删除节点" @click="removeNode(asTimelineNode(scope.row))" />
                </ElTooltip>
              </div>
            </template>
          </ElTableColumn>
        </ElTable>
        <ElEmpty v-else description="请先选择阶段" :image-size="72" />

        <footer v-if="definition" class="definition-footer">
          <span>共 {{ totalNodeCount }} 个节点</span>
          <span>版本 {{ definition.version }} · 更新于 {{ formatDateTime(definition.updatedAt) }}</span>
        </footer>
      </section>
    </div>

    <EmisDialog
      v-model="timelineDialogOpen"
      :title="timelineDialogMode === 'create' ? '新增时间轴' : '编辑时间轴'"
      width="min(760px, calc(100vw - 32px))"
      :close-on-click-modal="false"
      destroy-on-close
      append-to-body
      align-center
    >
      <ElForm label-width="92px" size="small" class="maintenance-form">
        <div class="form-section-title">基本信息</div>
        <div class="form-grid">
          <ElFormItem label="时间轴编码" required>
            <ElInput v-model="timelineForm.timelineCode" maxlength="64" placeholder="大写字母、数字、下划线" @input="timelineForm.timelineCode = timelineForm.timelineCode.toUpperCase()" />
          </ElFormItem>
          <ElFormItem label="时间轴名称" required>
            <ElInput v-model="timelineForm.timelineName" maxlength="120" />
          </ElFormItem>
          <ElFormItem label="状态" required>
            <ElSelect v-model="timelineForm.status">
              <ElOption label="草稿" value="DRAFT" />
              <ElOption label="已发布" value="PUBLISHED" />
              <ElOption label="已停用" value="DISABLED" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="说明" class="form-span-2">
            <ElInput v-model="timelineForm.description" type="textarea" :rows="2" maxlength="500" show-word-limit />
          </ElFormItem>
        </div>

        <template v-if="timelineDialogMode === 'create'">
          <div class="form-section-title">首个阶段</div>
          <div class="form-grid">
            <ElFormItem label="阶段标识" required>
              <ElInput v-model="timelineForm.stageId" maxlength="64" />
            </ElFormItem>
            <ElFormItem label="阶段名称" required>
              <ElInput v-model="timelineForm.stageName" maxlength="80" />
            </ElFormItem>
            <ElFormItem label="阶段颜色" required>
              <div class="color-field">
                <ElColorPicker v-model="timelineForm.color" />
                <ElInput v-model="timelineForm.color" maxlength="7" />
              </div>
            </ElFormItem>
            <ElFormItem label="时限说明">
              <ElInput v-model="timelineForm.durationLabel" maxlength="40" placeholder="如：入院 10 分钟内" />
            </ElFormItem>
            <ElFormItem label="最短时限">
              <ElInputNumber v-model="timelineForm.minMinutes" :min="0" :max="1440" controls-position="right" />
              <span class="unit-label">分钟</span>
            </ElFormItem>
            <ElFormItem label="最长时限">
              <ElInputNumber v-model="timelineForm.maxMinutes" :min="0" :max="1440" controls-position="right" />
              <span class="unit-label">分钟</span>
            </ElFormItem>
          </div>

          <div class="form-section-title">首个节点</div>
          <div class="form-grid">
            <ElFormItem label="节点标识" required>
              <ElInput v-model="timelineForm.nodeId" maxlength="64" />
            </ElFormItem>
            <ElFormItem label="节点编码">
              <ElInput v-model="timelineForm.nodeCode" maxlength="32" @input="timelineForm.nodeCode = timelineForm.nodeCode.toUpperCase()" />
            </ElFormItem>
            <ElFormItem label="节点名称" required>
              <ElInput v-model="timelineForm.nodeName" maxlength="120" />
            </ElFormItem>
            <ElFormItem label="节点说明">
              <ElInput v-model="timelineForm.nodeDescription" maxlength="300" />
            </ElFormItem>
          </div>
        </template>
      </ElForm>
      <template #footer>
        <ElButton size="small" @click="timelineDialogOpen = false">取消</ElButton>
        <ElButton type="primary" size="small" :loading="saving" @click="submitTimeline">保存</ElButton>
      </template>
    </EmisDialog>

    <EmisDialog
      v-model="stageDialogOpen"
      :title="stageDialogMode === 'create' ? '添加阶段' : '编辑阶段'"
      width="min(680px, calc(100vw - 32px))"
      :close-on-click-modal="false"
      destroy-on-close
      append-to-body
      align-center
    >
      <ElForm label-width="88px" size="small" class="maintenance-form">
        <div class="form-grid">
          <ElFormItem label="阶段标识" required>
            <ElInput v-model="stageForm.stageId" maxlength="64" />
          </ElFormItem>
          <ElFormItem label="阶段名称" required>
            <ElInput v-model="stageForm.stageName" maxlength="80" />
          </ElFormItem>
          <ElFormItem label="阶段颜色" required>
            <div class="color-field">
              <ElColorPicker v-model="stageForm.color" />
              <ElInput v-model="stageForm.color" maxlength="7" />
            </div>
          </ElFormItem>
          <ElFormItem label="时限说明">
            <ElInput v-model="stageForm.durationLabel" maxlength="40" />
          </ElFormItem>
          <ElFormItem label="最短时限">
            <ElInputNumber v-model="stageForm.minMinutes" :min="0" :max="1440" controls-position="right" />
            <span class="unit-label">分钟</span>
          </ElFormItem>
          <ElFormItem label="最长时限">
            <ElInputNumber v-model="stageForm.maxMinutes" :min="0" :max="1440" controls-position="right" />
            <span class="unit-label">分钟</span>
          </ElFormItem>
        </div>

        <template v-if="stageDialogMode === 'create'">
          <div class="form-section-title">首个节点</div>
          <div class="form-grid">
            <ElFormItem label="节点标识" required>
              <ElInput v-model="stageForm.nodeId" maxlength="64" />
            </ElFormItem>
            <ElFormItem label="节点编码">
              <ElInput v-model="stageForm.nodeCode" maxlength="32" @input="stageForm.nodeCode = stageForm.nodeCode.toUpperCase()" />
            </ElFormItem>
            <ElFormItem label="节点名称" required>
              <ElInput v-model="stageForm.nodeName" maxlength="120" />
            </ElFormItem>
            <ElFormItem label="节点说明">
              <ElInput v-model="stageForm.nodeDescription" maxlength="300" />
            </ElFormItem>
          </div>
        </template>
      </ElForm>
      <template #footer>
        <ElButton size="small" @click="stageDialogOpen = false">取消</ElButton>
        <ElButton type="primary" size="small" :loading="saving" @click="submitStage">保存</ElButton>
      </template>
    </EmisDialog>

    <EmisDialog
      v-model="nodeDialogOpen"
      :title="nodeDialogMode === 'create' ? '添加节点' : '编辑节点'"
      width="min(560px, calc(100vw - 32px))"
      :close-on-click-modal="false"
      destroy-on-close
      append-to-body
      align-center
    >
      <ElForm label-width="84px" size="small" class="maintenance-form single-column-form">
        <ElFormItem label="节点标识" required>
          <ElInput v-model="nodeForm.nodeId" maxlength="64" />
        </ElFormItem>
        <ElFormItem label="节点编码">
          <ElInput v-model="nodeForm.nodeCode" maxlength="32" @input="nodeForm.nodeCode = nodeForm.nodeCode.toUpperCase()" />
        </ElFormItem>
        <ElFormItem label="节点名称" required>
          <ElInput v-model="nodeForm.nodeName" maxlength="120" />
        </ElFormItem>
        <ElFormItem label="节点说明">
          <ElInput v-model="nodeForm.description" type="textarea" :rows="3" maxlength="300" show-word-limit />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton size="small" @click="nodeDialogOpen = false">取消</ElButton>
        <ElButton type="primary" size="small" :loading="saving" @click="submitNode">保存</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.timeline-maintenance-page {
  position: relative;
  height: 100%;
  min-height: 560px;
  overflow: auto;
  background: #fff;
  color: #303133;
}

.page-alert {
  margin: 0 10px 10px;
}

.maintenance-columns {
  display: grid;
  grid-template-columns: 20% 30% 50%;
  min-width: 1280px;
  height: 100%;
  min-height: 560px;
}

.maintenance-panel {
  display: grid;
  grid-template-rows: 38px auto minmax(0, 1fr);
  min-width: 0;
  min-height: 0;
  padding: 0 10px 10px;
  box-sizing: border-box;
  border-right: 1px solid #dcdfe6;
  background: #fff;
}

.maintenance-panel:last-child {
  border-right: 0;
}

.timeline-panel {
  grid-template-rows: 38px 42px 30px minmax(0, 1fr);
}

.node-panel:has(.definition-footer) {
  grid-template-rows: 38px 30px minmax(0, 1fr) 30px;
}

.box-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  height: 38px;
  padding: 4px 0;
  box-sizing: border-box;
}

.table-title {
  position: relative;
  padding-left: 10px;
  font-size: 14px;
  font-weight: 700;
  line-height: 15px;
}

.table-title::before {
  position: absolute;
  top: 0;
  left: 0;
  width: 3px;
  height: 15px;
  background: #409eff;
  content: '';
}

.header-actions,
.row-actions,
.color-field {
  display: flex;
  align-items: center;
}

.header-actions {
  gap: 6px;
}

.row-actions {
  justify-content: center;
  gap: 2px;
}

.row-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}

.filter-bar {
  display: grid;
  grid-template-columns: minmax(110px, 1fr) 96px 32px;
  align-items: center;
  gap: 6px;
  padding: 5px 0;
}

.panel-caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
  height: 30px;
  padding: 0 10px;
  box-sizing: border-box;
  overflow: hidden;
  background: #e8f4ff;
  font-size: 13px;
  font-weight: 700;
}

.panel-caption span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-caption span:last-child {
  flex: none;
  margin-left: 8px;
  color: #606266;
  font-size: 12px;
  font-weight: 400;
}

.timeline-name-cell,
.stage-name-cell > div {
  display: grid;
  min-width: 0;
  line-height: 1.35;
}

.timeline-name-cell strong,
.timeline-name-cell span,
.stage-name-cell strong,
.stage-name-cell span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.timeline-name-cell strong,
.stage-name-cell strong {
  font-size: 13px;
  font-weight: 500;
}

.timeline-name-cell span,
.stage-name-cell span {
  color: #909399;
  font-size: 11px;
}

.stage-name-cell {
  display: grid;
  grid-template-columns: 8px minmax(0, 1fr);
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.color-swatch {
  width: 8px;
  height: 28px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 1px;
}

.definition-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  height: 30px;
  color: #909399;
  font-size: 12px;
}

.maintenance-form {
  padding: 0 4px;
}

.form-section-title {
  height: 30px;
  margin: 4px 0 12px;
  padding-left: 10px;
  background: #e8f4ff;
  color: #303133;
  font-size: 13px;
  font-weight: 700;
  line-height: 30px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 16px;
}

.form-span-2 {
  grid-column: 1 / -1;
}

.color-field {
  width: 100%;
  gap: 8px;
}

.color-field :deep(.el-input) {
  flex: 1;
}

.unit-label {
  margin-left: 8px;
  color: #606266;
  font-size: 12px;
}

.single-column-form {
  max-width: 500px;
}

:deep(.el-table) {
  --el-table-header-bg-color: #f5f5f5;
  --el-table-header-text-color: #000;
  --el-table-current-row-bg-color: #e8f4ff;
  width: 100%;
}

:deep(.el-table th.el-table__cell) {
  height: 32px;
  padding: 0;
  font-weight: 500;
}

:deep(.el-table td.el-table__cell) {
  height: 38px;
  padding: 2px 0;
}

:deep(.el-table .cell) {
  line-height: 20px;
}

:deep(.el-empty) {
  align-self: center;
}

@media (max-width: 1100px) {
  .timeline-maintenance-page {
    overflow-x: auto;
  }
}

@media (max-width: 720px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .form-span-2 {
    grid-column: auto;
  }
}
</style>
