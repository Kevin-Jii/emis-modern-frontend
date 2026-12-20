<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn
} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import {EmisDialog} from '@emis/ui-vue';
import {
  ObservationRoomApiError,
  createObservationBed,
  deleteObservationBed,
  listObservationBeds,
  updateObservationBed,
  type ObservationBed,
  type ObservationBedInput,
  type ObservationRoomApiContext
} from '../menu_room_observation/observation-room-api';
import {roomMeta, type RoomKey} from '../menu_room_observation/composables/observation-room-shared';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
}>();

const typeOptions = (Object.keys(roomMeta) as RoomKey[]).map(key => ({
  label: roomMeta[key].label,
  value: roomMeta[key].bedType
}));

const filters = reactive({type: '', keyword: ''});
const beds = ref<ObservationBed[]>([]);
const isLoading = ref(false);
const errorMessage = ref('');
const dialogMode = ref<'create' | 'edit' | null>(null);
const selected = ref<ObservationBed | null>(null);
const isSaving = ref(false);
const formError = ref('');
const deletingId = ref<string | number | null>(null);
const form = reactive<ObservationBedInput>({bedNum: '', bedPlace: '', type: '290', orderNum: 1});

const apiContext = computed<ObservationRoomApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken,
  user: props.user
}));
const visibleBeds = computed(() => {
  const keyword = filters.keyword.trim().toLowerCase();
  return beds.value.filter(bed => {
    if (filters.type && String(bed.type || '') !== filters.type) return false;
    if (!keyword) return true;
    return [bed.bedNum, bed.bedPlace].some(value => String(value || '').toLowerCase().includes(keyword));
  });
});
const dialogOpen = computed({
  get: () => dialogMode.value !== null,
  set: value => {
    if (!value) closeDialog();
  }
});

function typeLabel(type: unknown) {
  return typeOptions.find(option => option.value === String(type || ''))?.label || String(type || '');
}

function bedFromRow(row: unknown) {
  return row as ObservationBed;
}

function errorText(error: unknown, fallback: string) {
  if (error instanceof ObservationRoomApiError && error.status === 403) return error.message || '当前账号没有床位维护权限';
  if (error instanceof ObservationRoomApiError && error.status === 409) return '床位已被其他用户修改，请刷新后重试';
  return error instanceof Error ? error.message : fallback;
}

async function loadBeds() {
  isLoading.value = true;
  errorMessage.value = '';
  try {
    beds.value = await listObservationBeds(apiContext.value, '2');
  } catch (error) {
    beds.value = [];
    errorMessage.value = errorText(error, '床位目录加载失败');
  } finally {
    isLoading.value = false;
  }
}

function openCreateDialog() {
  selected.value = null;
  form.bedNum = '';
  form.bedPlace = '';
  form.type = filters.type || '290';
  form.orderNum = 1;
  form.version = undefined;
  formError.value = '';
  dialogMode.value = 'create';
}

function openEditDialog(bed: ObservationBed) {
  selected.value = bed;
  form.bedNum = String(bed.bedNum || '');
  form.bedPlace = String(bed.bedPlace || '');
  form.type = String(bed.type || '290');
  form.orderNum = Number(bed.orderNum || 1);
  form.version = Number(bed.version || 0) || undefined;
  formError.value = '';
  dialogMode.value = 'edit';
}

function closeDialog() {
  dialogMode.value = null;
  selected.value = null;
  formError.value = '';
}

async function saveBed() {
  if (!form.bedNum.trim()) {
    formError.value = '床号不能为空';
    return;
  }
  isSaving.value = true;
  formError.value = '';
  try {
    const payload = {...form, bedNum: form.bedNum.trim(), bedPlace: form.bedPlace.trim()};
    if (dialogMode.value === 'edit' && selected.value?.bedid) {
      await updateObservationBed(apiContext.value, selected.value.bedid, payload);
      ElMessage.success('床位已更新');
    } else {
      await createObservationBed(apiContext.value, payload);
      ElMessage.success('床位已新增');
    }
    closeDialog();
    await loadBeds();
  } catch (error) {
    formError.value = errorText(error, '床位保存失败');
  } finally {
    isSaving.value = false;
  }
}

function isMessageBoxCancel(error: unknown) {
  return error === 'cancel' || error === 'close';
}

async function removeBed(bed: ObservationBed) {
  if (!bed.bedid || deletingId.value !== null) return;
  try {
    await ElMessageBox.confirm(`确认删除床位“${bed.bedNum}”吗？`, '删除床位', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'
    });
  } catch (error) {
    if (!isMessageBoxCancel(error)) errorMessage.value = errorText(error, '删除确认失败');
    return;
  }
  deletingId.value = bed.bedid;
  try {
    await deleteObservationBed(apiContext.value, bed.bedid, Number(bed.version || 0));
    ElMessage.success('床位已删除');
    await loadBeds();
  } catch (error) {
    errorMessage.value = errorText(error, '床位删除失败');
  } finally {
    deletingId.value = null;
  }
}

watch(() => props.projectId, () => {
  void loadBeds();
});

onMounted(() => {
  void loadBeds();
});
</script>

<template>
  <section class="basic-bed-page">
    <header class="basic-bed-header">
      <h1>床位管理</h1>
      <p>维护抢救、留观、复苏和发热留观床位库存，数据来自留观床位接口。</p>
    </header>
    <section class="basic-bed-toolbar" aria-label="床位筛选">
      <ElSelect v-model="filters.type" clearable placeholder="床位类型">
        <ElOption v-for="option in typeOptions" :key="option.value" v-bind="option" />
      </ElSelect>
      <ElInput v-model="filters.keyword" clearable placeholder="床号或位置" />
      <ElButton type="primary" @click="loadBeds">刷新</ElButton>
      <ElButton type="primary" @click="openCreateDialog">新增床位</ElButton>
    </section>
    <ElAlert v-if="errorMessage" class="basic-bed-alert" type="error" :closable="false" :title="errorMessage" />
    <div v-if="isLoading" class="basic-bed-state" role="status">正在加载床位目录</div>
    <div v-else-if="visibleBeds.length === 0" class="basic-bed-state">
      <strong>暂无床位</strong>
      <span>当前项目没有符合条件的床位，可由有权用户录入真实床号。</span>
    </div>
    <ElTable v-else class="basic-bed-table" :data="visibleBeds" row-key="bedid" stripe border>
      <ElTableColumn prop="bedNum" label="床号" min-width="100" />
      <ElTableColumn label="类型" min-width="120">
        <template #default="scope">{{ typeLabel(bedFromRow(scope.row).type) }}</template>
      </ElTableColumn>
      <ElTableColumn prop="bedPlace" label="位置" min-width="160" />
      <ElTableColumn prop="orderNum" label="排序" width="80" />
      <ElTableColumn prop="version" label="版本" width="80" />
      <ElTableColumn label="操作" width="150" fixed="right">
        <template #default="scope">
          <ElButton link type="primary" @click="openEditDialog(bedFromRow(scope.row))">编辑</ElButton>
          <ElButton link type="danger" :loading="deletingId === bedFromRow(scope.row).bedid" @click="removeBed(bedFromRow(scope.row))">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
    <EmisDialog v-model="dialogOpen" :title="dialogMode === 'edit' ? '编辑床位' : '新增床位'" width="440px" :close-on-click-modal="false">
      <ElAlert v-if="formError" type="error" :closable="false" :title="formError" />
      <ElForm label-position="top">
        <ElFormItem label="床号" required><ElInput v-model="form.bedNum" maxlength="50" /></ElFormItem>
        <ElFormItem label="床位类型" required>
          <ElSelect v-model="form.type">
            <ElOption v-for="option in typeOptions" :key="option.value" v-bind="option" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="位置"><ElInput v-model="form.bedPlace" maxlength="150" /></ElFormItem>
        <ElFormItem label="排序"><ElInput v-model.number="form.orderNum" type="number" min="1" step="1" /></ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="closeDialog">取消</ElButton>
        <ElButton type="primary" :loading="isSaving" @click="saveBed">保存</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.basic-bed-page { display: flex; min-height: 100%; flex-direction: column; background: #f8fafc; color: #172033; }
.basic-bed-header { padding: 16px 22px 0; }
.basic-bed-header h1 { margin: 0; font-size: 18px; }
.basic-bed-header p { margin: 4px 0 0; color: #64748b; font-size: 12px; }
.basic-bed-toolbar { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 22px; }
.basic-bed-toolbar :deep(.el-input), .basic-bed-toolbar :deep(.el-select) { width: 190px; }
.basic-bed-alert { margin: 0 22px 12px; }
.basic-bed-state { display: grid; min-height: 280px; place-items: center; align-content: center; gap: 8px; color: #64748b; text-align: center; }
.basic-bed-table { width: calc(100% - 44px); margin: 0 22px 18px; }
</style>
