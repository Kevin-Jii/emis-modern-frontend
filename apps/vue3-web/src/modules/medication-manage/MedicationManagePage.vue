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
  ElTableColumn,
  ElTag
} from 'element-plus';
import {EmisDialog} from '@emis/ui-vue';
import {
  MedicationApiError,
  createMedication,
  deleteMedication,
  listMedications,
  updateMedication,
  type MedicationApiContext,
  type MedicationInput,
  type MedicationRecord
} from './medication-api';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();

const filters = reactive({keyword: '', status: ''});
const rows = ref<MedicationRecord[]>([]);
const isLoading = ref(false);
const errorMessage = ref('');
const dialogMode = ref<'create' | 'edit' | null>(null);
const selected = ref<MedicationRecord | null>(null);
const isSaving = ref(false);
const formError = ref('');
const deletingId = ref<number | null>(null);
const form = reactive<MedicationInput>({
  drugCode: '',
  drugName: '',
  genericName: '',
  pinyinCode: '',
  specification: '',
  dosageForm: '',
  unit: '',
  manufacturer: '',
  approvalNumber: '',
  category: '',
  status: '0',
  remark: ''
});

const apiContext = computed<MedicationApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const visibleRows = computed(() => {
  const keyword = filters.keyword.trim().toLowerCase();
  return rows.value.filter(row => {
    if (filters.status && row.status !== filters.status) return false;
    if (!keyword) return true;
    return [row.drugCode, row.drugName, row.genericName, row.pinyinCode]
      .some(value => value.toLowerCase().includes(keyword));
  });
});
const dialogOpen = computed({
  get: () => dialogMode.value !== null,
  set: value => {
    if (!value) closeDialog();
  }
});
const isPermissionDenied = computed(() => errorMessage.value.includes('权限') || errorMessage.value.includes('无权'));

function errorText(error: unknown, fallback: string) {
  if (error instanceof MedicationApiError && error.status === 403) return error.message || '当前账号没有药品管理权限';
  return error instanceof Error ? error.message : fallback;
}

function recordFromRow(row: unknown) {
  return row as MedicationRecord;
}

async function loadMedications() {
  isLoading.value = true;
  errorMessage.value = '';
  try {
    rows.value = await listMedications(apiContext.value);
  } catch (error) {
    rows.value = [];
    errorMessage.value = errorText(error, '药品目录加载失败');
  } finally {
    isLoading.value = false;
  }
}

function resetForm() {
  Object.assign(form, {
    drugCode: '', drugName: '', genericName: '', pinyinCode: '', specification: '',
    dosageForm: '', unit: '', manufacturer: '', approvalNumber: '', category: '',
    status: '0', remark: ''
  });
}

function openCreateDialog() {
  selected.value = null;
  resetForm();
  formError.value = '';
  dialogMode.value = 'create';
}

function openEditDialog(row: MedicationRecord) {
  selected.value = row;
  Object.assign(form, {
    drugCode: row.drugCode,
    drugName: row.drugName,
    genericName: row.genericName,
    pinyinCode: row.pinyinCode,
    specification: row.specification,
    dosageForm: row.dosageForm,
    unit: row.unit,
    manufacturer: row.manufacturer,
    approvalNumber: row.approvalNumber,
    category: row.category,
    status: row.status || '0',
    remark: row.remark
  });
  formError.value = '';
  dialogMode.value = 'edit';
}

function closeDialog() {
  dialogMode.value = null;
  selected.value = null;
  formError.value = '';
}

async function saveMedication() {
  if (!form.drugCode.trim() || !form.drugName.trim()) {
    formError.value = '药品编码和名称不能为空';
    return;
  }
  isSaving.value = true;
  formError.value = '';
  try {
    const payload = {...form, drugCode: form.drugCode.trim(), drugName: form.drugName.trim()};
    if (dialogMode.value === 'edit' && selected.value) {
      await updateMedication(apiContext.value, selected.value.medicationId, payload);
      ElMessage.success('药品已更新');
    } else {
      await createMedication(apiContext.value, payload);
      ElMessage.success('药品已新增');
    }
    closeDialog();
    await loadMedications();
  } catch (error) {
    formError.value = errorText(error, '药品保存失败');
  } finally {
    isSaving.value = false;
  }
}

function isMessageBoxCancel(error: unknown) {
  return error === 'cancel' || error === 'close';
}

async function removeMedication(row: MedicationRecord) {
  if (deletingId.value !== null) return;
  try {
    await ElMessageBox.confirm(`确认删除药品“${row.drugName}（${row.drugCode}）”吗？`, '删除药品', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'
    });
  } catch (error) {
    if (!isMessageBoxCancel(error)) errorMessage.value = errorText(error, '删除确认失败');
    return;
  }
  deletingId.value = row.medicationId;
  try {
    await deleteMedication(apiContext.value, row.medicationId);
    ElMessage.success('药品已删除');
    await loadMedications();
  } catch (error) {
    errorMessage.value = errorText(error, '药品删除失败');
  } finally {
    deletingId.value = null;
  }
}

watch(() => props.projectId, () => {
  void loadMedications();
});

onMounted(() => {
  void loadMedications();
});
</script>

<template>
  <section class="medication-page">
    <header class="medication-header">
      <h1>药品管理</h1>
      <p>维护当前项目药品主数据，列表来自平台药品资源接口。</p>
    </header>
    <section class="medication-toolbar" aria-label="药品筛选">
      <ElInput v-model="filters.keyword" clearable placeholder="编码、名称或拼音" />
      <ElSelect v-model="filters.status" clearable placeholder="状态">
        <ElOption label="全部状态" value="" />
        <ElOption label="启用" value="0" />
        <ElOption label="停用" value="1" />
      </ElSelect>
      <ElButton type="primary" @click="loadMedications">刷新</ElButton>
      <ElButton type="primary" @click="openCreateDialog">新增药品</ElButton>
    </section>
    <ElAlert v-if="errorMessage" class="medication-alert" :type="isPermissionDenied ? 'warning' : 'error'" :closable="false" :title="errorMessage" />
    <div v-if="isLoading" class="medication-state" role="status">正在加载药品目录</div>
    <div v-else-if="visibleRows.length === 0" class="medication-state">
      <strong>暂无药品记录</strong>
      <span>当前项目没有符合条件的药品，或当前账号暂时没有可见数据。</span>
    </div>
    <ElTable v-else class="medication-table" :data="visibleRows" row-key="medicationId" stripe border>
      <ElTableColumn prop="drugCode" label="编码" min-width="120" />
      <ElTableColumn prop="drugName" label="名称" min-width="160" />
      <ElTableColumn prop="genericName" label="通用名" min-width="140" />
      <ElTableColumn prop="specification" label="规格" min-width="120" />
      <ElTableColumn prop="dosageForm" label="剂型" min-width="100" />
      <ElTableColumn prop="unit" label="单位" width="80" />
      <ElTableColumn label="状态" width="90">
        <template #default="scope">
          <ElTag size="small" :type="recordFromRow(scope.row).status === '1' ? 'info' : 'success'">
            {{ recordFromRow(scope.row).status === '1' ? '停用' : '启用' }}
          </ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn label="操作" width="150" fixed="right">
        <template #default="scope">
          <ElButton link type="primary" @click="openEditDialog(recordFromRow(scope.row))">编辑</ElButton>
          <ElButton link type="danger" :loading="deletingId === recordFromRow(scope.row).medicationId" @click="removeMedication(recordFromRow(scope.row))">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
    <EmisDialog v-model="dialogOpen" :title="dialogMode === 'edit' ? '编辑药品' : '新增药品'" width="520px" :close-on-click-modal="false">
      <ElAlert v-if="formError" type="error" :closable="false" :title="formError" />
      <ElForm label-position="top">
        <ElFormItem label="药品编码" required><ElInput v-model="form.drugCode" maxlength="100" /></ElFormItem>
        <ElFormItem label="药品名称" required><ElInput v-model="form.drugName" maxlength="200" /></ElFormItem>
        <ElFormItem label="通用名"><ElInput v-model="form.genericName" maxlength="200" /></ElFormItem>
        <ElFormItem label="拼音码"><ElInput v-model="form.pinyinCode" maxlength="100" /></ElFormItem>
        <ElFormItem label="规格"><ElInput v-model="form.specification" maxlength="150" /></ElFormItem>
        <ElFormItem label="剂型"><ElInput v-model="form.dosageForm" maxlength="100" /></ElFormItem>
        <ElFormItem label="单位"><ElInput v-model="form.unit" maxlength="50" /></ElFormItem>
        <ElFormItem label="生产厂家"><ElInput v-model="form.manufacturer" maxlength="255" /></ElFormItem>
        <ElFormItem label="批准文号"><ElInput v-model="form.approvalNumber" maxlength="150" /></ElFormItem>
        <ElFormItem label="分类"><ElInput v-model="form.category" maxlength="100" /></ElFormItem>
        <ElFormItem label="状态">
          <ElSelect v-model="form.status">
            <ElOption label="启用" value="0" />
            <ElOption label="停用" value="1" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="备注"><ElInput v-model="form.remark" type="textarea" :rows="2" maxlength="500" /></ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="closeDialog">取消</ElButton>
        <ElButton type="primary" :loading="isSaving" @click="saveMedication">保存</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.medication-page { display: flex; min-height: 100%; flex-direction: column; background: #f8fafc; color: #172033; }
.medication-header { padding: 16px 22px 0; }
.medication-header h1 { margin: 0; font-size: 18px; }
.medication-header p { margin: 4px 0 0; color: #64748b; font-size: 12px; }
.medication-toolbar { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 22px; }
.medication-toolbar :deep(.el-input), .medication-toolbar :deep(.el-select) { width: 190px; }
.medication-alert { margin: 0 22px 12px; }
.medication-state { display: grid; min-height: 280px; place-items: center; align-content: center; gap: 8px; color: #64748b; text-align: center; }
.medication-table { width: calc(100% - 44px); margin: 0 22px 18px; }
</style>
