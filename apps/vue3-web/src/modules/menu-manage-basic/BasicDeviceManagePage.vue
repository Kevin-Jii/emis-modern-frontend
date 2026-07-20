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
import type {AuthUser} from '@emis/shared-store';
import {EmisDialog} from '@emis/ui-vue';
import {
  BasicDeviceApiError,
  createBasicDevice,
  deleteBasicDevice,
  listBasicDevices,
  listBasicDeviceTypes,
  updateBasicDevice,
  type BasicDeviceApiContext,
  type BasicDeviceInput,
  type BasicDeviceTypeOption
} from './basic-device-api';
import type {EquipmentDevice} from '../equipment/equipment-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
type DialogMode = 'create' | 'edit' | null;

const props = defineProps<Props>();
const apiContext = computed<BasicDeviceApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const deviceStateOptions = [
  {label: '全部状态', value: ''},
  {label: '可用', value: 'AVAILABLE'},
  {label: '租借中', value: 'LOANED'},
  {label: '维修中', value: 'REPAIRING'}
];
const filters = reactive({deviceTypeCode: '', deviceState: ''});
const devices = ref<EquipmentDevice[]>([]);
const deviceTypeOptions = ref<BasicDeviceTypeOption[]>([]);
const isLoadingDeviceTypes = ref(false);
const deviceTypeError = ref('');
const isLoading = ref(false);
const errorMessage = ref('');
const dialog = ref<DialogMode>(null);
const selectedDevice = ref<EquipmentDevice | null>(null);
const isSaving = ref(false);
const deletingDeviceId = ref<number | null>(null);
const formError = ref('');
const form = reactive<BasicDeviceInput>({deviceTypeCode: '', deviceNumber: '', orderNumber: 1});

const dialogOpen = computed({
  get: () => dialog.value !== null,
  set: (value: boolean) => {
    if (!value) closeDialog();
  }
});
const dialogTitle = computed(() => dialog.value === 'edit' ? '编辑设备台账' : '新增设备台账');
const isPermissionDenied = computed(() => errorMessage.value.includes('权限') || errorMessage.value.includes('无权'));

function stateLabel(state: string) {
  return {AVAILABLE: '可用', LOANED: '租借中', REPAIRING: '维修中'}[state] || state || '未知';
}

function stateType(state: string) {
  return ({AVAILABLE: 'success', LOANED: 'warning', REPAIRING: 'danger'} as Record<string, 'success' | 'warning' | 'danger'>)[state] || 'info';
}

function deviceFromRow(row: unknown) {
  return row as EquipmentDevice;
}

function errorText(error: unknown, fallback: string) {
  if (error instanceof BasicDeviceApiError && error.status === 403) return error.message || '当前账号没有 BASIC_DEVICE 设备台账权限';
  if (error instanceof BasicDeviceApiError && error.status === 409) return '设备台账已被其他用户修改或当前状态不允许该操作，请刷新后重试';
  return error instanceof Error ? error.message : fallback;
}

async function loadBasicDevices() {
  isLoading.value = true;
  errorMessage.value = '';
  try {
    const page = await listBasicDevices(apiContext.value, filters);
    devices.value = page.rows;
  } catch (error) {
    devices.value = [];
    errorMessage.value = errorText(error, '设备台账加载失败');
  } finally {
    isLoading.value = false;
  }
}

async function loadBasicDeviceTypes() {
  isLoadingDeviceTypes.value = true;
  deviceTypeError.value = '';
  try {
    deviceTypeOptions.value = await listBasicDeviceTypes(apiContext.value);
    if (deviceTypeOptions.value.length === 0) {
      deviceTypeError.value = '当前项目未配置 LEASE_DEVICE_TYPE 设备类型字典，暂不能新增设备';
    }
  } catch (error) {
    deviceTypeOptions.value = [];
    deviceTypeError.value = errorText(error, '设备类型字典加载失败');
  } finally {
    isLoadingDeviceTypes.value = false;
  }
}

function resetForm() {
  Object.assign(form, {deviceTypeCode: '', deviceNumber: '', orderNumber: 1, version: undefined});
  formError.value = '';
}

function openCreateDialog() {
  selectedDevice.value = null;
  resetForm();
  dialog.value = 'create';
}

function openEditDialog(device: EquipmentDevice) {
  selectedDevice.value = device;
  Object.assign(form, {
    deviceTypeCode: device.deviceTypeCode,
    deviceNumber: device.deviceNumber,
    orderNumber: device.orderNumber,
    version: device.version
  });
  formError.value = '';
  dialog.value = 'edit';
}

function closeDialog(force = false) {
  if (isSaving.value && !force) return;
  dialog.value = null;
  selectedDevice.value = null;
  formError.value = '';
}

function validateForm() {
  form.deviceTypeCode = form.deviceTypeCode.trim();
  form.deviceNumber = form.deviceNumber.trim();
  if (dialog.value === 'create' && deviceTypeOptions.value.length === 0) {
    formError.value = deviceTypeError.value || '当前项目未配置设备类型字典，暂不能新增设备';
    return false;
  }
  if (!form.deviceTypeCode || !form.deviceNumber) {
    formError.value = '请填写设备类型编码和设备编号';
    return false;
  }
  if (!Number.isInteger(form.orderNumber) || form.orderNumber <= 0) {
    formError.value = '排序号必须是大于 0 的整数';
    return false;
  }
  if (dialog.value === 'edit' && (!selectedDevice.value || !form.version)) {
    formError.value = '设备版本已丢失，请刷新后重新编辑';
    return false;
  }
  return true;
}

async function saveDevice() {
  if (isSaving.value || !dialog.value || !validateForm()) return;
  isSaving.value = true;
  formError.value = '';
  try {
    if (dialog.value === 'create') {
      await createBasicDevice(apiContext.value, {
        deviceTypeCode: form.deviceTypeCode,
        deviceNumber: form.deviceNumber,
        orderNumber: form.orderNumber
      });
      ElMessage.success('设备台账已新增');
    } else if (selectedDevice.value && form.version) {
      await updateBasicDevice(apiContext.value, selectedDevice.value.id, form);
      ElMessage.success('设备台账已更新');
    }
    closeDialog(true);
    await loadBasicDevices();
  } catch (error) {
    formError.value = errorText(error, '设备台账保存失败');
  } finally {
    isSaving.value = false;
  }
}

function isMessageBoxCancel(error: unknown) {
  return error === 'cancel' || error === 'close';
}

async function removeDevice(device: EquipmentDevice) {
  if (deletingDeviceId.value !== null) return;
  try {
    await ElMessageBox.confirm(
      `确认删除设备“${device.deviceTypeName || device.deviceTypeCode}-${device.deviceNumber}”吗？`,
      '删除设备台账',
      {type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'}
    );
  } catch (error) {
    if (!isMessageBoxCancel(error)) errorMessage.value = errorText(error, '删除确认失败');
    return;
  }

  deletingDeviceId.value = device.id;
  errorMessage.value = '';
  try {
    await deleteBasicDevice(apiContext.value, device.id, device.version);
    ElMessage.success('设备台账已删除');
    await loadBasicDevices();
  } catch (error) {
    errorMessage.value = errorText(error, '设备台账删除失败');
  } finally {
    deletingDeviceId.value = null;
  }
}

function resetFilters() {
  filters.deviceTypeCode = '';
  filters.deviceState = '';
  void loadBasicDevices();
}

watch(() => props.projectId, () => {
  devices.value = [];
  void loadBasicDevices();
  void loadBasicDeviceTypes();
});

onMounted(() => {
  void loadBasicDevices();
  void loadBasicDeviceTypes();
});
</script>

<template>
  <section class="basic-device-page">
    <section class="basic-device-toolbar" aria-label="设备台账筛选">
      <ElInput v-model="filters.deviceTypeCode" clearable placeholder="设备类型编码" @keyup.enter="loadBasicDevices" />
      <ElSelect v-model="filters.deviceState" clearable placeholder="设备状态">
        <ElOption v-for="option in deviceStateOptions" :key="option.value || 'all'" v-bind="option" />
      </ElSelect>
      <ElButton type="primary" @click="loadBasicDevices">查询</ElButton>
      <ElButton @click="resetFilters">重置</ElButton>
      <ElButton type="primary" @click="openCreateDialog">新增设备</ElButton>
    </section>

    <ElAlert
      v-if="errorMessage"
      class="basic-device-alert"
      :type="isPermissionDenied ? 'warning' : 'error'"
      :closable="false"
      :title="errorMessage"
    />

    <div v-if="isLoading" class="basic-device-state" role="status">正在加载设备台账</div>
    <div v-else-if="devices.length === 0" class="basic-device-state">
      <strong>暂无设备台账</strong>
      <span>当前项目没有符合条件的设备，或当前账号暂时没有可见数据。</span>
      <ElButton type="primary" plain @click="openCreateDialog">新增设备</ElButton>
    </div>
    <ElTable v-else class="basic-device-table" :data="devices" row-key="id" stripe border empty-text="暂无设备台账">
      <ElTableColumn prop="deviceTypeName" label="设备类型" min-width="170">
        <template #default="scope">{{ scope.row.deviceTypeName || scope.row.deviceTypeCode }}</template>
      </ElTableColumn>
      <ElTableColumn prop="deviceTypeCode" label="类型编码" min-width="140" />
      <ElTableColumn prop="deviceNumber" label="设备编号" min-width="140" />
      <ElTableColumn prop="orderNumber" label="排序" width="90" />
      <ElTableColumn label="状态" width="110">
        <template #default="scope"><ElTag size="small" :type="stateType(scope.row.deviceState)">{{ stateLabel(scope.row.deviceState) }}</ElTag></template>
      </ElTableColumn>
      <ElTableColumn prop="version" label="版本" width="80" />
      <ElTableColumn label="操作" width="180" fixed="right">
        <template #default="scope">
          <div class="basic-device-actions">
            <ElButton link type="primary" @click="openEditDialog(deviceFromRow(scope.row))">编辑</ElButton>
            <ElButton
              link
              type="danger"
              :loading="deletingDeviceId === scope.row.id"
              :disabled="scope.row.deviceState !== 'AVAILABLE'"
              @click="removeDevice(deviceFromRow(scope.row))"
            >删除</ElButton>
          </div>
        </template>
      </ElTableColumn>
    </ElTable>

    <EmisDialog v-model="dialogOpen" :title="dialogTitle" width="440px" :close-on-click-modal="false">
      <ElAlert v-if="formError" class="basic-device-form-error" type="error" :closable="false" :title="formError" />
      <ElForm label-position="top" class="basic-device-form">
        <ElFormItem label="设备类型编码" required>
          <ElSelect
            v-model="form.deviceTypeCode"
            filterable
            clearable
            :loading="isLoadingDeviceTypes"
            :disabled="isLoadingDeviceTypes || deviceTypeOptions.length === 0"
            placeholder="项目字典中的 LEASE_DEVICE_TYPE 编码"
          >
            <ElOption v-for="option in deviceTypeOptions" :key="option.infocode" :label="`${option.info}（${option.infocode}）`" :value="option.infocode" />
          </ElSelect>
        </ElFormItem>
        <p v-if="deviceTypeError && dialog === 'create'" class="basic-device-form-note basic-device-form-warning">{{ deviceTypeError }}</p>
        <ElFormItem label="设备编号" required>
          <ElInput v-model="form.deviceNumber" maxlength="100" placeholder="当前项目内的设备编号" />
        </ElFormItem>
        <ElFormItem label="排序号" required>
          <ElInput v-model.number="form.orderNumber" type="number" min="1" step="1" />
        </ElFormItem>
        <p v-if="dialog === 'edit'" class="basic-device-form-note">保存时会提交当前设备版本；版本冲突时需要刷新后重试。</p>
      </ElForm>
      <template #footer>
        <ElButton @click="closeDialog()">取消</ElButton>
        <ElButton type="primary" :loading="isSaving" :disabled="dialog === 'create' && (isLoadingDeviceTypes || deviceTypeOptions.length === 0)" @click="saveDevice">保存</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.basic-device-page { display: flex; min-height: 100%; flex-direction: column; background: #f8fafc; color: #172033; }
.basic-device-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 22px; background: #fff; border-bottom: 1px solid #e2e8f0; }
.basic-device-toolbar :deep(.el-input), .basic-device-toolbar :deep(.el-select) { width: 190px; }
.basic-device-alert { margin: 12px 22px 0; }
.basic-device-state { display: grid; min-height: 300px; place-items: center; align-content: center; gap: 8px; padding: 24px; color: #64748b; text-align: center; }
.basic-device-state strong { color: #334155; font-size: 16px; }
.basic-device-state span { max-width: 42ch; font-size: 13px; }
.basic-device-table { width: calc(100% - 44px); margin: 18px 22px; }
.basic-device-actions { display: flex; align-items: center; gap: 4px; }
.basic-device-form-error { margin-bottom: 14px; }
.basic-device-form { padding: 2px 2px 4px; }
.basic-device-form :deep(.el-select) { width: 100%; }
.basic-device-form-note { margin: -4px 0 10px; color: #64748b; font-size: 12px; line-height: 1.5; }

@media (max-width: 760px) {
  .basic-device-toolbar { padding-left: 16px; padding-right: 16px; }
  .basic-device-toolbar :deep(.el-input), .basic-device-toolbar :deep(.el-select) { width: min(100%, 240px); }
  .basic-device-alert { margin-left: 16px; margin-right: 16px; }
  .basic-device-table { width: calc(100% - 32px); margin-left: 16px; margin-right: 16px; }
}
</style>
