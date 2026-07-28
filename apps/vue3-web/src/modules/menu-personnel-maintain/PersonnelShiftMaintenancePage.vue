<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  ArrowDown,
  ArrowUp,
  Bottom,
  Clock,
  Delete,
  Edit,
  Plus,
  Refresh,
  Search,
  Top
} from '@element-plus/icons-vue';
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
  ElPagination,
  ElSelect,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTimeSelect,
  ElTooltip
} from 'element-plus';
import {EmisDialog} from '@emis/ui-vue';
import {PersonnelMaintainApiError, type PersonnelMaintainApiContext, type PersonnelPermissions} from './personnel-maintain-api';
import {
  createPersonnelShift,
  deletePersonnelShift,
  formatPersonnelShiftDuration,
  listPersonnelShifts,
  personnelShiftDurationMinutes,
  reorderPersonnelShifts,
  setPersonnelShiftState,
  updatePersonnelShift,
  type PersonnelShift,
  type PersonnelShiftCreateInput
} from './personnel-shift-maintenance-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string};
type DialogMode = 'create' | 'edit' | null;
type ShiftForm = PersonnelShiftCreateInput & {banciId: number; version: number};
type MoveDirection = 'top' | 'up' | 'down' | 'bottom';

const props = defineProps<Props>();
const context = computed<PersonnelMaintainApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const shifts = ref<PersonnelShift[]>([]);
const orderRows = ref<PersonnelShift[]>([]);
const total = ref(0);
const activeCount = ref(0);
const disabledCount = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const keyword = ref('');
const statusFilter = ref<'' | '1' | '0'>('');
const permissions = ref<PersonnelPermissions>({query: false, create: false, update: false, delete: false});
const isLoading = ref(false);
const isSaving = ref(false);
const errorMessage = ref('');
const errorStatus = ref(0);
const formError = ref('');
const dialogMode = ref<DialogMode>(null);
const busyShiftIds = ref<number[]>([]);
const shiftForm = reactive<ShiftForm>(emptyShiftForm());

const dialogOpen = computed({
  get: () => dialogMode.value !== null,
  set: (value: boolean) => {
    if (!value) closeDialog();
  }
});
const dialogTitle = computed(() => dialogMode.value === 'edit' ? '编辑班次' : '新增班次');
const canCreate = computed(() => permissions.value.create);
const canUpdate = computed(() => permissions.value.update);
const canDelete = computed(() => permissions.value.delete);
const permissionDenied = computed(() => errorStatus.value === 403 || (!isLoading.value && !errorMessage.value && !permissions.value.query));
const formEnabled = computed({
  get: () => shiftForm.useflag === 1,
  set: (value: boolean) => {
    shiftForm.useflag = value ? 1 : 0;
  }
});
const durationMinutes = computed(() => personnelShiftDurationMinutes(shiftForm.startBsz, shiftForm.endBsz));
const durationLabel = computed(() => formatPersonnelShiftDuration(shiftForm.startBsz, shiftForm.endBsz) || '待选择有效时间');
const overnight = computed(() => {
  if (!durationMinutes.value) return false;
  return shiftForm.endBsz < shiftForm.startBsz;
});
const previewStyle = computed(() => ({
  color: shiftForm.qjColor,
  backgroundColor: shiftForm.bjColor,
  fontSize: `${shiftForm.typefaceSize}px`,
  fontWeight: shiftForm.bold ? '700' : '400'
}));
const hasFilters = computed(() => Boolean(keyword.value.trim() || statusFilter.value));

function emptyShiftForm(): ShiftForm {
  return {
    banciId: 0,
    banciName: '',
    startBsz: '08:00',
    endBsz: '16:00',
    qjColor: '#17303D',
    bjColor: '#E8F5F7',
    typefaceSize: 14,
    bold: false,
    useflag: 1,
    version: 0
  };
}

function shiftErrorText(error: unknown, fallback: string) {
  if (error instanceof PersonnelMaintainApiError && error.status === 403) return error.message || '当前账号没有班次维护权限';
  if (error instanceof PersonnelMaintainApiError && error.status === 409) return '班次已被其他用户修改，请刷新后重试';
  if (error instanceof PersonnelMaintainApiError && (error.status === 404 || error.status === 501)) {
    return '当前项目尚未提供班次维护服务，请联系系统管理员检查后端资源配置';
  }
  return error instanceof Error ? error.message : fallback;
}

function queryUseFlag(): 0 | 1 | undefined {
  if (statusFilter.value === '1') return 1;
  if (statusFilter.value === '0') return 0;
  return undefined;
}

async function loadShifts() {
  if (!props.projectId) {
    shifts.value = [];
    orderRows.value = [];
    total.value = 0;
    errorStatus.value = 400;
    errorMessage.value = '未获取项目上下文，页面不会发起班次维护请求';
    return;
  }

  isLoading.value = true;
  errorMessage.value = '';
  errorStatus.value = 0;
  const requests = await Promise.allSettled([
    listPersonnelShifts(context.value, {
      banciName: keyword.value.trim() || undefined,
      useflag: queryUseFlag(),
      pageNum: pageNum.value,
      pageSize: pageSize.value
    }),
    listPersonnelShifts(context.value, {useflag: 1, pageNum: 1, pageSize: 1}),
    listPersonnelShifts(context.value, {useflag: 0, pageNum: 1, pageSize: 1}),
    listPersonnelShifts(context.value, {pageNum: 1, pageSize: 200})
  ]);

  try {
    const main = requests[0];
    if (!main || main.status === 'rejected') throw main?.reason || new Error('班次列表加载失败');
    shifts.value = main.value.rows;
    total.value = main.value.total;
    pageNum.value = main.value.pageNum;
    pageSize.value = main.value.pageSize;
    permissions.value = main.value.permissions;

    const enabledResult = requests[1];
    const disabledResult = requests[2];
    const orderResult = requests[3];
    activeCount.value = enabledResult?.status === 'fulfilled'
      ? enabledResult.value.total
      : shifts.value.filter(shift => shift.useflag === 1).length;
    disabledCount.value = disabledResult?.status === 'fulfilled'
      ? disabledResult.value.total
      : shifts.value.filter(shift => shift.useflag === 0).length;
    orderRows.value = orderResult?.status === 'fulfilled'
      ? [...orderResult.value.rows].sort((left, right) => left.sortNum - right.sortNum)
      : [...shifts.value].sort((left, right) => left.sortNum - right.sortNum);
  } catch (error) {
    shifts.value = [];
    orderRows.value = [];
    total.value = 0;
    activeCount.value = 0;
    disabledCount.value = 0;
    permissions.value = {query: false, create: false, update: false, delete: false};
    errorStatus.value = error instanceof PersonnelMaintainApiError ? error.status : 0;
    errorMessage.value = shiftErrorText(error, '班次列表加载失败');
  } finally {
    isLoading.value = false;
  }
}

function searchShifts() {
  pageNum.value = 1;
  void loadShifts();
}

function resetFilters() {
  keyword.value = '';
  statusFilter.value = '';
  searchShifts();
}

function openCreateDialog() {
  if (!canCreate.value) return;
  Object.assign(shiftForm, emptyShiftForm());
  formError.value = '';
  dialogMode.value = 'create';
}

function openEditDialog(row: PersonnelShift) {
  if (!canUpdate.value || row.useflag === 1 || isRowBusy(row.banciId)) return;
  Object.assign(shiftForm, {
    banciId: row.banciId,
    banciName: row.banciName,
    startBsz: row.startBsz,
    endBsz: row.endBsz,
    qjColor: row.qjColor || '#17303D',
    bjColor: row.bjColor || '#E8F5F7',
    typefaceSize: row.typefaceSize || 14,
    bold: row.bold,
    useflag: row.useflag,
    version: row.version
  });
  formError.value = '';
  dialogMode.value = 'edit';
}

function closeDialog(force = false) {
  if (isSaving.value && !force) return;
  dialogMode.value = null;
  formError.value = '';
}

function normalizeColor(value: string) {
  return value.trim().toUpperCase();
}

function normalizeFormColor(field: 'qjColor' | 'bjColor') {
  const value = normalizeColor(shiftForm[field]);
  if (/^#[0-9A-F]{6}$/.test(value)) shiftForm[field] = value;
}

function validateForm() {
  shiftForm.banciName = shiftForm.banciName.trim();
  shiftForm.qjColor = normalizeColor(shiftForm.qjColor);
  shiftForm.bjColor = normalizeColor(shiftForm.bjColor);
  if (!shiftForm.banciName) {
    formError.value = '请填写班次名称';
    return false;
  }
  if (shiftForm.banciName.length > 100) {
    formError.value = '班次名称不能超过 100 个字符';
    return false;
  }
  const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!timePattern.test(shiftForm.startBsz) || !timePattern.test(shiftForm.endBsz)) {
    formError.value = '请选择有效的开始和结束时间';
    return false;
  }
  if (shiftForm.startBsz === shiftForm.endBsz) {
    formError.value = '开始时间和结束时间不能相同';
    return false;
  }
  if (!/^#[0-9A-F]{6}$/.test(shiftForm.qjColor) || !/^#[0-9A-F]{6}$/.test(shiftForm.bjColor)) {
    formError.value = '文字颜色和背景颜色必须使用 6 位十六进制色值';
    return false;
  }
  if (!Number.isInteger(shiftForm.typefaceSize) || shiftForm.typefaceSize < 8 || shiftForm.typefaceSize > 72) {
    formError.value = '字号必须是 8 到 72 之间的整数';
    return false;
  }
  if (dialogMode.value === 'edit' && (!shiftForm.banciId || !shiftForm.version)) {
    formError.value = '班次版本已失效，请刷新后重新编辑';
    return false;
  }
  return true;
}

async function saveShift() {
  if (!dialogMode.value || isSaving.value || !validateForm()) return;
  isSaving.value = true;
  formError.value = '';
  const input: PersonnelShiftCreateInput = {
    banciName: shiftForm.banciName,
    startBsz: shiftForm.startBsz,
    endBsz: shiftForm.endBsz,
    qjColor: shiftForm.qjColor,
    bjColor: shiftForm.bjColor,
    typefaceSize: shiftForm.typefaceSize,
    bold: shiftForm.bold,
    useflag: shiftForm.useflag
  };
  try {
    if (dialogMode.value === 'edit') {
      await updatePersonnelShift(context.value, {...input, banciId: shiftForm.banciId, version: shiftForm.version});
      ElMessage.success('班次已保存');
    } else {
      await createPersonnelShift(context.value, input);
      pageNum.value = 1;
      ElMessage.success('班次已新增');
    }
    closeDialog(true);
    await loadShifts();
  } catch (error) {
    const message = shiftErrorText(error, '班次保存失败');
    if (error instanceof PersonnelMaintainApiError && error.status === 409) {
      ElMessage.error(message);
      closeDialog(true);
      await loadShifts();
    } else {
      formError.value = message;
    }
  } finally {
    isSaving.value = false;
  }
}

function isRowBusy(banciId: number) {
  return busyShiftIds.value.includes(banciId);
}

function markRowsBusy(ids: number[], busy: boolean) {
  const next = new Set(busyShiftIds.value);
  ids.forEach(id => busy ? next.add(id) : next.delete(id));
  busyShiftIds.value = [...next];
}

function orderIndex(row: PersonnelShift) {
  return orderRows.value.findIndex(candidate => candidate.banciId === row.banciId);
}

function moveTarget(row: PersonnelShift, direction: MoveDirection) {
  const index = orderIndex(row);
  if (index < 0) return null;
  const targetIndex = direction === 'top'
    ? 0
    : direction === 'bottom'
      ? orderRows.value.length - 1
      : index + (direction === 'up' ? -1 : 1);
  if (targetIndex < 0 || targetIndex >= orderRows.value.length || targetIndex === index) return null;
  return orderRows.value[targetIndex] || null;
}

function canMove(row: PersonnelShift, direction: MoveDirection) {
  return canUpdate.value && !isLoading.value && !busyShiftIds.value.length && Boolean(moveTarget(row, direction));
}

async function moveShift(row: PersonnelShift, direction: MoveDirection) {
  const target = moveTarget(row, direction);
  if (!target || !canMove(row, direction)) return;
  markRowsBusy([row.banciId, target.banciId], true);
  try {
    await reorderPersonnelShifts(context.value, row, target);
    ElMessage.success('班次顺序已更新');
    await loadShifts();
  } catch (error) {
    const message = shiftErrorText(error, '班次顺序更新失败');
    ElMessage.error(message);
    if (error instanceof PersonnelMaintainApiError && error.status === 409) await loadShifts();
    else errorMessage.value = message;
  } finally {
    markRowsBusy([row.banciId, target.banciId], false);
  }
}

async function toggleShiftState(row: PersonnelShift, value: unknown) {
  if (!canUpdate.value || isRowBusy(row.banciId)) return;
  const nextUseFlag: 0 | 1 = value ? 1 : 0;
  if (nextUseFlag === row.useflag) return;
  markRowsBusy([row.banciId], true);
  try {
    await setPersonnelShiftState(context.value, {
      banciId: row.banciId,
      useflag: nextUseFlag,
      version: row.version
    });
    ElMessage.success(nextUseFlag === 1 ? '班次已启用' : '班次已停用');
    await loadShifts();
  } catch (error) {
    const message = shiftErrorText(error, '班次状态更新失败');
    ElMessage.error(message);
    if (error instanceof PersonnelMaintainApiError && error.status === 409) await loadShifts();
    else errorMessage.value = message;
  } finally {
    markRowsBusy([row.banciId], false);
  }
}

function isMessageBoxCancel(error: unknown) {
  return error === 'cancel' || error === 'close';
}

async function removeShift(row: PersonnelShift) {
  if (!canDelete.value || row.useflag === 1 || isRowBusy(row.banciId)) return;
  try {
    await ElMessageBox.confirm(
      `删除“${row.banciName}”后，该班次会从既有周排班中清除，且无法恢复。确认继续吗？`,
      '删除班次',
      {
        type: 'error',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        confirmButtonClass: 'el-button--danger'
      }
    );
  } catch (error) {
    if (!isMessageBoxCancel(error)) ElMessage.error(shiftErrorText(error, '删除确认失败'));
    return;
  }

  markRowsBusy([row.banciId], true);
  try {
    await deletePersonnelShift(context.value, row.banciId, row.version);
    ElMessage.success('班次已删除');
    if (shifts.value.length === 1 && pageNum.value > 1) pageNum.value -= 1;
    await loadShifts();
  } catch (error) {
    const message = shiftErrorText(error, '班次删除失败');
    ElMessage.error(message);
    if (error instanceof PersonnelMaintainApiError && error.status === 409) await loadShifts();
    else errorMessage.value = message;
  } finally {
    markRowsBusy([row.banciId], false);
  }
}

function shiftFromRow(value: unknown) {
  return value as PersonnelShift;
}

function rowPreviewStyle(row: PersonnelShift) {
  return {
    color: row.qjColor || '#17303D',
    backgroundColor: row.bjColor || '#FFFFFF',
    fontSize: `${Math.min(Math.max(row.typefaceSize || 14, 11), 18)}px`,
    fontWeight: row.bold ? '700' : '400'
  };
}

function timeRange(row: PersonnelShift) {
  return row.banshizhi || `${row.startBsz}-${row.endBsz}`;
}

function durationText(row: PersonnelShift) {
  return row.bancisd || formatPersonnelShiftDuration(row.startBsz, row.endBsz) || '未计算';
}

function updatedAt(value: string) {
  if (!value) return '暂无记录';
  return value.replace('T', ' ').slice(0, 16);
}

function handlePageChange(value: number) {
  pageNum.value = value;
  void loadShifts();
}

function handlePageSizeChange(value: number) {
  pageSize.value = value;
  pageNum.value = 1;
  void loadShifts();
}

watch(() => [props.projectId, props.accessToken], () => {
  pageNum.value = 1;
  shifts.value = [];
  void loadShifts();
});

onMounted(() => void loadShifts());
</script>

<template>
  <section class="shift-maintenance-page">
    <header class="shift-maintenance-header">
      <div class="shift-maintenance-title">
        <h1>班次维护</h1>
        <div class="shift-maintenance-counts" aria-label="班次状态统计">
          <span><i class="is-active" />启用 {{ activeCount }}</span>
          <span><i class="is-disabled" />停用 {{ disabledCount }}</span>
        </div>
      </div>
      <div class="shift-maintenance-header-actions">
        <ElTooltip content="刷新班次" placement="bottom">
          <ElButton :icon="Refresh" :loading="isLoading" aria-label="刷新班次" @click="loadShifts" />
        </ElTooltip>
        <ElButton v-if="canCreate" type="primary" :icon="Plus" @click="openCreateDialog">新增班次</ElButton>
      </div>
    </header>

    <div class="shift-maintenance-toolbar" aria-label="班次查询">
      <ElSelect v-model="statusFilter" class="shift-status-filter" aria-label="启用状态" placeholder="全部状态" @change="searchShifts">
        <ElOption label="全部状态" value="" />
        <ElOption label="仅启用" value="1" />
        <ElOption label="仅停用" value="0" />
      </ElSelect>
      <ElInput
        v-model="keyword"
        clearable
        class="shift-name-filter"
        :prefix-icon="Search"
        placeholder="搜索班次名称"
        @keyup.enter="searchShifts"
        @clear="searchShifts"
      />
      <ElButton type="primary" @click="searchShifts">查询</ElButton>
      <ElButton :disabled="!hasFilters" @click="resetFilters">重置</ElButton>
      <span class="shift-maintenance-total">共 {{ total }} 个班次</span>
    </div>

    <ElAlert
      v-if="errorMessage"
      class="shift-maintenance-alert"
      :type="permissionDenied ? 'warning' : 'error'"
      :closable="false"
      :title="errorMessage"
      show-icon
    />

    <div class="shift-maintenance-table-wrap">
      <ElTable v-loading="isLoading" :data="shifts" row-key="banciId" height="100%">
        <template #empty>
          <ElEmpty :description="permissionDenied ? '当前账号没有班次查询权限' : (errorMessage ? '班次数据加载失败' : '暂无班次')">
            <ElButton v-if="!errorMessage && canCreate" type="primary" :icon="Plus" @click="openCreateDialog">新增班次</ElButton>
          </ElEmpty>
        </template>

        <ElTableColumn label="顺序" width="138" fixed>
          <template #default="scope">
            <div class="shift-order-actions">
              <ElTooltip content="移到最前" placement="top">
                <span><ElButton circle text :icon="Top" :disabled="!canMove(shiftFromRow(scope.row), 'top')" aria-label="移到最前" @click="moveShift(shiftFromRow(scope.row), 'top')" /></span>
              </ElTooltip>
              <ElTooltip content="上移" placement="top">
                <span><ElButton circle text :icon="ArrowUp" :disabled="!canMove(shiftFromRow(scope.row), 'up')" aria-label="上移" @click="moveShift(shiftFromRow(scope.row), 'up')" /></span>
              </ElTooltip>
              <ElTooltip content="下移" placement="top">
                <span><ElButton circle text :icon="ArrowDown" :disabled="!canMove(shiftFromRow(scope.row), 'down')" aria-label="下移" @click="moveShift(shiftFromRow(scope.row), 'down')" /></span>
              </ElTooltip>
              <ElTooltip content="移到最后" placement="top">
                <span><ElButton circle text :icon="Bottom" :disabled="!canMove(shiftFromRow(scope.row), 'bottom')" aria-label="移到最后" @click="moveShift(shiftFromRow(scope.row), 'bottom')" /></span>
              </ElTooltip>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn label="班次" min-width="210">
          <template #default="scope">
            <div class="shift-name-cell">
              <span class="shift-preview-chip" :style="rowPreviewStyle(shiftFromRow(scope.row))">{{ scope.row.banciName }}</span>
              <span class="shift-name-meta">
                <strong>{{ scope.row.banciName }}</strong>
                <small>#{{ scope.row.banciId }} · 排序 {{ scope.row.sortNum }}</small>
              </span>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn label="时段" min-width="190">
          <template #default="scope">
            <div class="shift-time-cell">
              <span><Clock />{{ timeRange(shiftFromRow(scope.row)) }}</span>
              <small>{{ durationText(shiftFromRow(scope.row)) }}</small>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn label="显示样式" min-width="180">
          <template #default="scope">
            <div class="shift-style-cell">
              <span class="shift-color-pair">
                <i :style="{backgroundColor: scope.row.qjColor}" />
                <i :style="{backgroundColor: scope.row.bjColor}" />
              </span>
              <span>{{ scope.row.typefaceSize }}px · {{ scope.row.bold ? '加粗' : '常规' }}</span>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn label="状态" width="132">
          <template #default="scope">
            <div class="shift-state-cell">
              <ElSwitch
                :model-value="scope.row.useflag === 1"
                :loading="isRowBusy(scope.row.banciId)"
                :disabled="!canUpdate || isRowBusy(scope.row.banciId)"
                aria-label="班次启用状态"
                @change="toggleShiftState(shiftFromRow(scope.row), $event)"
              />
              <ElTag :type="scope.row.useflag === 1 ? 'success' : 'info'" size="small" effect="plain">
                {{ scope.row.useflag === 1 ? '启用' : '停用' }}
              </ElTag>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn label="更新时间" min-width="150">
          <template #default="scope"><span class="shift-updated-at">{{ updatedAt(scope.row.updateTime) }}</span></template>
        </ElTableColumn>

        <ElTableColumn label="操作" width="104" fixed="right">
          <template #default="scope">
            <div class="shift-row-actions">
              <ElTooltip :content="scope.row.useflag === 1 ? '停用后可编辑' : '编辑班次'" placement="top">
                <span>
                  <ElButton
                    circle
                    text
                    type="primary"
                    :icon="Edit"
                    :disabled="!canUpdate || scope.row.useflag === 1 || isRowBusy(scope.row.banciId)"
                    aria-label="编辑班次"
                    @click="openEditDialog(shiftFromRow(scope.row))"
                  />
                </span>
              </ElTooltip>
              <ElTooltip :content="scope.row.useflag === 1 ? '停用后可删除' : '删除班次'" placement="top">
                <span>
                  <ElButton
                    circle
                    text
                    type="danger"
                    :icon="Delete"
                    :disabled="!canDelete || scope.row.useflag === 1 || isRowBusy(scope.row.banciId)"
                    aria-label="删除班次"
                    @click="removeShift(shiftFromRow(scope.row))"
                  />
                </span>
              </ElTooltip>
            </div>
          </template>
        </ElTableColumn>
      </ElTable>
    </div>

    <footer class="shift-maintenance-footer">
      <ElPagination
        v-model:current-page="pageNum"
        v-model:page-size="pageSize"
        background
        layout="total, sizes, prev, pager, next"
        :total="total"
        :page-sizes="[20, 50, 100, 200]"
        @current-change="handlePageChange"
        @size-change="handlePageSizeChange"
      />
    </footer>

    <EmisDialog v-model="dialogOpen" :title="dialogTitle" width="min(760px, calc(100vw - 32px))" :close-on-click-modal="false">
      <ElAlert v-if="formError" class="shift-form-error" type="error" :closable="false" :title="formError" show-icon />
      <ElForm label-position="top" class="shift-form">
        <ElFormItem label="班次名称" required class="shift-form-wide">
          <ElInput v-model="shiftForm.banciName" maxlength="100" show-word-limit placeholder="例如：白班" />
        </ElFormItem>

        <ElFormItem label="开始时间" required>
          <ElTimeSelect v-model="shiftForm.startBsz" start="00:00" step="00:15" end="23:45" placeholder="选择开始时间" />
        </ElFormItem>
        <ElFormItem label="结束时间" required>
          <ElTimeSelect v-model="shiftForm.endBsz" start="00:00" step="00:15" end="23:45" placeholder="选择结束时间" />
        </ElFormItem>

        <div class="shift-duration-summary shift-form-wide">
          <span><Clock />班次时长</span>
          <strong>{{ durationLabel }}</strong>
          <ElTag v-if="overnight" size="small" type="warning" effect="plain">跨日</ElTag>
        </div>

        <ElFormItem label="文字颜色" required>
          <div class="shift-color-control">
            <ElColorPicker v-model="shiftForm.qjColor" aria-label="文字颜色选择器" />
            <ElInput v-model="shiftForm.qjColor" maxlength="7" aria-label="文字颜色色值" @blur="normalizeFormColor('qjColor')" />
          </div>
        </ElFormItem>
        <ElFormItem label="背景颜色" required>
          <div class="shift-color-control">
            <ElColorPicker v-model="shiftForm.bjColor" aria-label="背景颜色选择器" />
            <ElInput v-model="shiftForm.bjColor" maxlength="7" aria-label="背景颜色色值" @blur="normalizeFormColor('bjColor')" />
          </div>
        </ElFormItem>

        <ElFormItem label="字号">
          <ElInputNumber v-model="shiftForm.typefaceSize" :min="8" :max="72" :step="1" step-strictly controls-position="right" />
        </ElFormItem>
        <ElFormItem label="文字样式">
          <div class="shift-binary-control"><span>加粗</span><ElSwitch v-model="shiftForm.bold" aria-label="文字加粗" /></div>
        </ElFormItem>
        <ElFormItem label="启用状态" class="shift-form-wide">
          <div class="shift-binary-control shift-enabled-control">
            <span>{{ formEnabled ? '启用' : '停用' }}</span>
            <ElSwitch v-model="formEnabled" aria-label="启用班次" />
          </div>
        </ElFormItem>

        <div class="shift-live-preview shift-form-wide">
          <span class="shift-live-preview-label">效果预览</span>
          <div :style="previewStyle">{{ shiftForm.banciName || '班次' }}</div>
          <small>{{ shiftForm.startBsz }}-{{ shiftForm.endBsz }} · {{ durationLabel }}</small>
        </div>
      </ElForm>

      <template #footer>
        <ElButton @click="closeDialog()">取消</ElButton>
        <ElButton type="primary" :loading="isSaving" @click="saveShift">保存</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.shift-maintenance-page { display: flex; min-height: 100%; flex-direction: column; color: #172f3b; background: #f5f8fa; }
.shift-maintenance-header { display: flex; min-height: 76px; align-items: center; justify-content: space-between; gap: 18px; padding: 16px 24px; border-bottom: 1px solid #dce6ea; background: #fff; }
.shift-maintenance-title { display: flex; min-width: 0; align-items: center; gap: 18px; }
.shift-maintenance-title h1 { margin: 0; color: #17313e; font-size: 20px; line-height: 1.3; letter-spacing: 0; }
.shift-maintenance-counts { display: flex; align-items: center; gap: 14px; color: #667b85; font-size: 12px; }
.shift-maintenance-counts span { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.shift-maintenance-counts i { width: 7px; height: 7px; border-radius: 50%; }
.shift-maintenance-counts i.is-active { background: #1d8a61; }
.shift-maintenance-counts i.is-disabled { background: #9aa8ae; }
.shift-maintenance-header-actions, .shift-row-actions, .shift-order-actions, .shift-state-cell { display: flex; align-items: center; }
.shift-maintenance-header-actions { gap: 8px; }
.shift-maintenance-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 24px; border-bottom: 1px solid #e2e9ed; background: #fff; }
.shift-status-filter { width: 132px; }
.shift-name-filter { width: min(320px, 100%); }
.shift-maintenance-total { margin-left: auto; color: #6f818a; font-size: 12px; white-space: nowrap; }
.shift-maintenance-alert { margin: 14px 24px 0; }
.shift-maintenance-table-wrap { min-height: 380px; flex: 1 1 auto; padding: 16px 24px 0; }
.shift-maintenance-table-wrap :deep(.el-table) { height: 100%; border: 1px solid #e0e8ec; }
.shift-maintenance-table-wrap :deep(.el-table__header th) { color: #526973; background: #f6f9fa; font-size: 12px; font-weight: 700; }
.shift-maintenance-table-wrap :deep(.el-table__cell) { padding-top: 8px; padding-bottom: 8px; }
.shift-order-actions { width: 120px; justify-content: center; gap: 1px; }
.shift-order-actions :deep(.el-button), .shift-row-actions :deep(.el-button) { width: 28px; height: 28px; margin: 0; }
.shift-name-cell { display: flex; min-width: 0; align-items: center; gap: 10px; }
.shift-preview-chip { display: grid; width: 82px; height: 32px; flex: 0 0 auto; place-items: center; overflow: hidden; border: 1px solid rgb(23 48 61 / 12%); border-radius: 5px; text-overflow: ellipsis; white-space: nowrap; }
.shift-name-meta { display: grid; min-width: 0; gap: 3px; }
.shift-name-meta strong { overflow: hidden; color: #1c3946; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.shift-name-meta small, .shift-time-cell small, .shift-updated-at { color: #839199; font-size: 11px; }
.shift-time-cell { display: grid; gap: 4px; }
.shift-time-cell > span { display: flex; align-items: center; gap: 6px; color: #294754; font-variant-numeric: tabular-nums; }
.shift-time-cell svg { width: 14px; height: 14px; color: #4d8793; }
.shift-style-cell { display: flex; align-items: center; gap: 9px; color: #4f6670; font-size: 12px; }
.shift-color-pair { display: inline-flex; overflow: hidden; border: 1px solid #d7e0e4; border-radius: 4px; }
.shift-color-pair i { display: block; width: 18px; height: 18px; }
.shift-state-cell { gap: 8px; }
.shift-row-actions { justify-content: center; gap: 4px; }
.shift-maintenance-footer { display: flex; min-height: 62px; align-items: center; justify-content: flex-end; padding: 10px 24px 14px; background: #fff; }
.shift-form-error { margin-bottom: 14px; }
.shift-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 18px; }
.shift-form-wide { grid-column: 1 / -1; }
.shift-form :deep(.el-select), .shift-form :deep(.el-input-number) { width: 100%; }
.shift-duration-summary { display: flex; min-height: 50px; align-items: center; gap: 10px; margin: -2px 0 18px; padding: 10px 12px; border: 1px solid #dbe6ea; border-radius: 6px; background: #f7fafb; }
.shift-duration-summary > span { display: flex; align-items: center; gap: 6px; color: #5d727c; font-size: 12px; }
.shift-duration-summary svg { width: 14px; }
.shift-duration-summary strong { color: #173946; font-size: 14px; }
.shift-color-control { display: grid; width: 100%; grid-template-columns: 40px minmax(0, 1fr); gap: 8px; }
.shift-color-control :deep(.el-color-picker), .shift-color-control :deep(.el-color-picker__trigger) { width: 40px; }
.shift-binary-control { display: flex; min-height: 32px; align-items: center; justify-content: space-between; gap: 12px; padding: 0 2px; color: #425c68; font-size: 13px; }
.shift-enabled-control { justify-content: flex-start; }
.shift-live-preview { display: grid; min-height: 128px; place-items: center; align-content: center; gap: 8px; overflow: hidden; padding: 18px; border: 1px solid #d7e3e7; border-radius: 6px; background: #f8fafb; }
.shift-live-preview-label { justify-self: start; color: #74858d; font-size: 11px; font-weight: 700; }
.shift-live-preview > div { display: grid; width: min(360px, 100%); min-height: 58px; place-items: center; overflow: hidden; border: 1px solid rgb(23 48 61 / 12%); border-radius: 5px; padding: 8px 14px; text-align: center; }
.shift-live-preview small { color: #74858d; font-size: 11px; font-variant-numeric: tabular-nums; }

@media (max-width: 760px) {
  .shift-maintenance-header { align-items: flex-start; flex-direction: column; padding: 14px 16px; }
  .shift-maintenance-title { width: 100%; align-items: flex-start; flex-direction: column; gap: 8px; }
  .shift-maintenance-header-actions { width: 100%; justify-content: flex-end; }
  .shift-maintenance-toolbar { padding-inline: 16px; }
  .shift-status-filter, .shift-name-filter { width: 100%; }
  .shift-maintenance-total { width: 100%; margin-left: 0; }
  .shift-maintenance-alert { margin-inline: 16px; }
  .shift-maintenance-table-wrap { padding-inline: 16px; }
  .shift-maintenance-footer { justify-content: flex-start; overflow-x: auto; padding-inline: 16px; }
  .shift-name-meta { display: none; }
  .shift-preview-chip { width: 96px; }
  .shift-form { grid-template-columns: 1fr; }
  .shift-form-wide { grid-column: auto; }
}

@media (prefers-reduced-motion: reduce) {
  .shift-maintenance-page :deep(*) { scroll-behavior: auto !important; transition-duration: 0s !important; animation-duration: 0s !important; }
}
</style>
