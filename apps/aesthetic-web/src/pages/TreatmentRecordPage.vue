<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {
  ElAlert,
  ElButton,
  ElDatePicker,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElPagination,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import {EditPen, Paperclip, Plus, Refresh, Search, Upload} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {
  attachTreatmentFile,
  clinicalActionError,
  createTreatmentRecord,
  listTreatmentRecords,
  sha256Text,
  signTreatmentRecord,
  treatmentFilePurpose,
  uploadClinicalFile,
  type TreatmentAttachmentPurpose,
  type TreatmentRecord,
  type TreatmentRecordInput
} from '../api/clinical-api';
import {type AestheticApiContext, type AestheticPermissions} from '../api/aesthetic-api';
import {shanghaiDateTime} from '../business-date';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import SignaturePad from '../components/SignaturePad.vue';
import {useRequestState} from '../composables/request-state';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string; user?: Record<string, unknown> | null}>();
const apiContext = computed<AestheticApiContext>(() => props);
const rows = ref<TreatmentRecord[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const filters = reactive({keyword: '', status: ''});
const createDrawerOpen = ref(false);
const actionDrawerOpen = ref(false);
const actionMode = ref<'SIGN' | 'ATTACH'>('SIGN');
const activeTreatment = ref<TreatmentRecord | null>(null);
const signaturePad = ref<InstanceType<typeof SignaturePad> | null>(null);
const hasSignature = ref(false);
const attachmentFile = ref<File | null>(null);
const actionError = ref('');
const actionConflict = ref(false);
const isUploading = ref(false);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();

const form = reactive({
  customerId: 0,
  orderId: 0,
  orderItemId: 0,
  treatmentPlanItemId: 0,
  catalogItemId: 0,
  appointmentId: 0,
  treatmentNo: '',
  procedureName: '',
  performedBy: 0,
  performedAt: '',
  treatmentEndedAt: '',
  treatmentSite: '',
  clinicalNotes: ''
});
const signatureForm = reactive({signerName: '', signerRole: 'PRACTITIONER'});
const attachmentForm = reactive<{purpose: TreatmentAttachmentPurpose}>({purpose: 'BEFORE_PHOTO'});

const TREATMENT_STATUS: Record<string, {label: string; type: 'primary' | 'success' | 'warning' | 'info'}> = {
  DRAFT: {label: '待签署', type: 'warning'},
  SIGNED: {label: '已签署', type: 'success'},
  AMENDED: {label: '已更正', type: 'info'}
};

function statusMeta(status: string) {
  return TREATMENT_STATUS[status] || {label: status, type: 'info' as const};
}

function currentUserId() {
  return Number(props.user?.userId || props.user?.id || 0);
}

function currentUserName() {
  return String(props.user?.empName || props.user?.userName || '当前操作人');
}

function clearActionError() {
  actionError.value = '';
  actionConflict.value = false;
}

function setActionError(error: unknown, fallback: string) {
  const result = clinicalActionError(error, fallback);
  actionError.value = result.forbidden ? `权限不足：${result.message}` : result.message;
  actionConflict.value = result.conflict;
}

async function loadTreatments() {
  begin();
  clearActionError();
  try {
    const result = await listTreatmentRecords(apiContext.value, {
      q: filters.keyword.trim() || undefined,
      status: filters.status || undefined,
      page: pageNum.value,
      pageSize: pageSize.value
    });
    rows.value = result.items;
    total.value = result.total;
    permissions.value = result.permissions;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '治疗记录加载失败');
  } finally {
    finish();
  }
}

function openCreate() {
  Object.assign(form, {
    customerId: 0,
    orderId: 0,
    orderItemId: 0,
    treatmentPlanItemId: 0,
    catalogItemId: 0,
    appointmentId: 0,
    treatmentNo: '',
    procedureName: '',
    performedBy: currentUserId(),
    performedAt: '',
    treatmentEndedAt: '',
    treatmentSite: '',
    clinicalNotes: ''
  });
  clearActionError();
  createDrawerOpen.value = true;
}

async function submitTreatment() {
  if (!form.customerId || !form.orderId || !form.orderItemId || !form.treatmentPlanItemId || !form.catalogItemId || !form.appointmentId || !form.performedBy) {
    ElMessage.warning('请完整填写客户、订单明细、方案明细、目录项目、预约和执行人');
    return;
  }
  if (!form.treatmentNo.trim() || !form.procedureName.trim() || !form.performedAt || !form.clinicalNotes.trim()) {
    ElMessage.warning('请填写治疗单号、项目名称、开始时间和临床记录');
    return;
  }
  clearActionError();
  isSubmitting.value = true;
  try {
    const input: TreatmentRecordInput = {
      ...form,
      treatmentNo: form.treatmentNo.trim(),
      procedureName: form.procedureName.trim(),
      performedAt: shanghaiDateTime(form.performedAt),
      treatmentEndedAt: form.treatmentEndedAt ? shanghaiDateTime(form.treatmentEndedAt) : undefined,
      treatmentSite: form.treatmentSite.trim(),
      clinicalNotes: form.clinicalNotes.trim()
    };
    await createTreatmentRecord(apiContext.value, input);
    ElMessage.success('治疗记录已创建，请补充资料后完成签署');
    createDrawerOpen.value = false;
    await loadTreatments();
  } catch (error) {
    setActionError(error, '治疗记录创建失败');
  } finally {
    isSubmitting.value = false;
  }
}

function openSign(value: unknown) {
  const row = value as TreatmentRecord;
  activeTreatment.value = row;
  actionMode.value = 'SIGN';
  Object.assign(signatureForm, {signerName: currentUserName(), signerRole: 'PRACTITIONER'});
  hasSignature.value = false;
  clearActionError();
  actionDrawerOpen.value = true;
  requestAnimationFrame(() => signaturePad.value?.clear());
}

function openAttachment(value: unknown) {
  const row = value as TreatmentRecord;
  activeTreatment.value = row;
  actionMode.value = 'ATTACH';
  attachmentForm.purpose = 'BEFORE_PHOTO';
  attachmentFile.value = null;
  clearActionError();
  actionDrawerOpen.value = true;
}

function selectAttachment(event: Event) {
  const target = event.target as HTMLInputElement;
  attachmentFile.value = target.files?.[0] || null;
}

async function submitSignature() {
  const treatment = activeTreatment.value;
  const signatureData = signaturePad.value?.dataUrl() || '';
  if (!treatment || !hasSignature.value || !signatureData) {
    ElMessage.warning('请完成经办人手写签名');
    return;
  }
  if (!signatureForm.signerName.trim()) {
    ElMessage.warning('请填写签署人姓名');
    return;
  }
  clearActionError();
  isSubmitting.value = true;
  try {
    const signedContent = JSON.stringify({
      treatmentRecordId: treatment.treatmentRecordId,
      treatmentNo: treatment.treatmentNo,
      customerId: treatment.customerId,
      catalogItemId: treatment.catalogItemId,
      version: treatment.version
    });
    await signTreatmentRecord(apiContext.value, treatment.treatmentRecordId, treatment.version, {
      signerName: signatureForm.signerName.trim(),
      signerRole: signatureForm.signerRole,
      method: 'DRAWN_SIGNATURE',
      signedAt: new Date().toISOString(),
      signatureDigest: await sha256Text(signatureData),
      signedContentHash: await sha256Text(signedContent)
    });
    ElMessage.success('治疗记录已签署，并自动生成术后随访任务');
    actionDrawerOpen.value = false;
    await loadTreatments();
  } catch (error) {
    setActionError(error, '治疗记录签署失败');
  } finally {
    isSubmitting.value = false;
  }
}

async function submitAttachment() {
  const treatment = activeTreatment.value;
  const file = attachmentFile.value;
  if (!treatment || !file) {
    ElMessage.warning('请选择需要归档的照片或临床文件');
    return;
  }
  clearActionError();
  isUploading.value = true;
  try {
    const uploaded = await uploadClinicalFile(
      apiContext.value,
      file,
      treatmentFilePurpose(attachmentForm.purpose),
      'TREATMENT',
      String(treatment.treatmentRecordId)
    );
    const attachment = await attachTreatmentFile(
      apiContext.value,
      treatment.treatmentRecordId,
      treatment.version,
      uploaded,
      attachmentForm.purpose
    );
    treatment.version = attachment.treatmentVersion;
    attachmentFile.value = null;
    ElMessage.success('临床资料已上传并关联治疗记录');
    actionDrawerOpen.value = false;
    await loadTreatments();
  } catch (error) {
    setActionError(error, '临床资料上传失败');
  } finally {
    isUploading.value = false;
  }
}

onMounted(loadTreatments);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="治疗记录" description="先创建治疗事实记录，再归档术前术后资料，最后以乐观锁版本完成不可变签署。" :meta="`${total} 条记录`">
      <template #actions>
        <ElButton :icon="Refresh" circle title="刷新治疗记录" @click="loadTreatments" />
        <ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新建治疗记录</ElButton>
      </template>
    </PageHeader>

    <ElAlert v-if="actionError && !createDrawerOpen && !actionDrawerOpen" :title="actionConflict ? '治疗记录版本冲突' : '操作失败'" :description="actionError" type="error" show-icon :closable="false" class="clinical-alert" />

    <section class="filter-bar">
      <ElInput v-model="filters.keyword" clearable placeholder="治疗单号或客户" :prefix-icon="Search" @keyup.enter="loadTreatments" />
      <ElSelect v-model="filters.status" clearable placeholder="记录状态"><ElOption v-for="(meta, status) in TREATMENT_STATUS" :key="status" :label="meta.label" :value="status" /></ElSelect>
      <div class="filter-actions"><ElButton type="primary" @click="loadTreatments">查询</ElButton></div>
    </section>

    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无治疗记录" empty-description="已批准方案、已满足付款条件并完成资源排期后可创建记录。" @retry="loadTreatments">
      <section class="workspace-section table-section">
        <div class="table-scroll"><ElTable :data="rows" row-key="treatmentRecordId" stripe>
          <ElTableColumn prop="treatmentNo" label="治疗单号" min-width="150" />
          <ElTableColumn label="客户" min-width="105"><template #default="scope">客户 #{{ scope.row.customerId }}</template></ElTableColumn>
          <ElTableColumn label="治疗项目" min-width="180"><template #default="scope">{{ scope.row.procedureName || `目录项目 #${scope.row.catalogItemId}` }}</template></ElTableColumn>
          <ElTableColumn label="状态" width="104"><template #default="scope"><ElTag effect="plain" :type="statusMeta(scope.row.status).type">{{ statusMeta(scope.row.status).label }}</ElTag></template></ElTableColumn>
          <ElTableColumn prop="version" label="版本" width="70" align="center" />
          <ElTableColumn v-if="permissions?.update" label="操作" min-width="180" fixed="right"><template #default="scope">
            <ElButton v-if="scope.row.status === 'DRAFT'" link type="primary" :icon="Paperclip" @click="openAttachment(scope.row)">上传资料</ElButton>
            <ElButton v-if="scope.row.status === 'DRAFT'" link type="primary" :icon="EditPen" @click="openSign(scope.row)">签署</ElButton>
          </template></ElTableColumn>
        </ElTable></div>
        <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadTreatments" /></footer>
      </section>
    </RequestState>

    <EmisDrawer v-model="createDrawerOpen" title="新建治疗记录" width="720px">
      <ElAlert v-if="actionError" :title="actionConflict ? '关联业务状态已变化' : '治疗记录创建失败'" :description="actionError" type="error" show-icon :closable="false" class="drawer-alert" />
      <ElAlert v-if="!currentUserId()" title="缺少执行人身份" description="当前登录身份没有有效 userId，服务端不会接受治疗执行记录。" type="warning" show-icon :closable="false" class="drawer-alert" />
      <ElForm label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="治疗单号" required><ElInput v-model="form.treatmentNo" maxlength="64" /></ElFormItem>
        <ElFormItem label="治疗项目名称" required><ElInput v-model="form.procedureName" maxlength="160" /></ElFormItem>
        <ElFormItem label="客户 ID" required><ElInputNumber v-model="form.customerId" :min="1" /></ElFormItem>
        <ElFormItem label="预约 ID" required><ElInputNumber v-model="form.appointmentId" :min="1" /></ElFormItem>
        <ElFormItem label="订单 ID" required><ElInputNumber v-model="form.orderId" :min="1" /></ElFormItem>
        <ElFormItem label="订单明细 ID" required><ElInputNumber v-model="form.orderItemId" :min="1" /></ElFormItem>
        <ElFormItem label="方案明细 ID" required><ElInputNumber v-model="form.treatmentPlanItemId" :min="1" /></ElFormItem>
        <ElFormItem label="目录项目 ID" required><ElInputNumber v-model="form.catalogItemId" :min="1" /></ElFormItem>
        <ElFormItem label="执行人用户 ID" required><ElInputNumber v-model="form.performedBy" :min="1" disabled /></ElFormItem>
        <ElFormItem label="治疗部位"><ElInput v-model="form.treatmentSite" maxlength="160" /></ElFormItem>
        <ElFormItem label="开始时间" required><ElDatePicker v-model="form.performedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="选择开始时间" /></ElFormItem>
        <ElFormItem label="结束时间"><ElDatePicker v-model="form.treatmentEndedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="可稍后填写" /></ElFormItem>
        <ElFormItem label="临床记录" required class="form-span"><ElInput v-model="form.clinicalNotes" type="textarea" :rows="5" maxlength="4000" show-word-limit /></ElFormItem>
      </div></ElForm>
      <template #footer><ElButton @click="createDrawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" :disabled="!currentUserId()" @click="submitTreatment">创建记录</ElButton></template>
    </EmisDrawer>

    <EmisDrawer v-model="actionDrawerOpen" :title="actionMode === 'SIGN' ? '签署治疗记录' : '上传临床资料'" width="680px">
      <ElAlert v-if="actionError" :title="actionConflict ? '治疗记录版本已变化' : '操作失败'" :description="actionError" type="error" show-icon :closable="false" class="drawer-alert" />
      <section v-if="activeTreatment" class="clinical-summary"><div><span>治疗单</span><strong>{{ activeTreatment.treatmentNo }}</strong></div><div><span>客户</span><strong>客户 #{{ activeTreatment.customerId }}</strong></div><div><span>当前版本</span><strong>v{{ activeTreatment.version }}</strong></div></section>
      <template v-if="actionMode === 'SIGN'">
        <ElForm label-position="top"><div class="form-grid"><ElFormItem label="签署人" required><ElInput v-model="signatureForm.signerName" maxlength="120" /></ElFormItem><ElFormItem label="签署角色" required><ElSelect v-model="signatureForm.signerRole"><ElOption label="治疗执行人" value="PRACTITIONER" /><ElOption label="复核医生" value="DOCTOR" /></ElSelect></ElFormItem></div></ElForm>
        <SignaturePad ref="signaturePad" v-model="hasSignature" title="经办人手写签名" description="签署后记录不可原地修改，只能追加更正。" />
      </template>
      <ElForm v-else label-position="top" class="drawer-form">
        <ElFormItem label="资料用途" required><ElSelect v-model="attachmentForm.purpose"><ElOption label="术前照片" value="BEFORE_PHOTO" /><ElOption label="术后照片" value="AFTER_PHOTO" /><ElOption label="临床文档" value="CLINICAL_DOCUMENT" /></ElSelect></ElFormItem>
        <ElFormItem label="选择文件" required><input class="native-file-input" type="file" :accept="attachmentForm.purpose === 'CLINICAL_DOCUMENT' ? 'application/pdf,image/*' : 'image/*'" @change="selectAttachment" /></ElFormItem>
        <ElAlert title="资料将进入平台文件服务" description="医美服务只保存 fileId、SHA-256、用途和治疗记录关联，不保存文件二进制。" type="info" show-icon :closable="false" />
      </ElForm>
      <template #footer>
        <ElButton @click="actionDrawerOpen = false">取消</ElButton>
        <ElButton v-if="actionMode === 'SIGN'" type="primary" :loading="isSubmitting" @click="submitSignature">完成签署</ElButton>
        <ElButton v-else type="primary" :icon="Upload" :loading="isUploading" @click="submitAttachment">上传并关联</ElButton>
      </template>
    </EmisDrawer>
  </section>
</template>

<style scoped>
.clinical-alert { margin-bottom: 12px; }
.drawer-alert { margin-bottom: 16px; }
.clinical-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-bottom: 16px; border: 1px solid #dce3e5; }
.clinical-summary div { display: grid; gap: 4px; padding: 10px 12px; border-right: 1px solid #e5eaec; }
.clinical-summary div:last-child { border-right: 0; }
.clinical-summary span { color: #65777d; font-size: 10px; }
.clinical-summary strong { overflow-wrap: anywhere; color: #263b40; font-size: 12px; }
.native-file-input { width: 100%; min-height: 34px; padding: 6px; border: 1px solid #c6d1d4; border-radius: 4px; color: #34464c; background: #fff; font-size: 12px; }
.native-file-input:focus-visible { outline: 2px solid #2d8e89; outline-offset: 2px; }
@media (max-width: 720px) {
  .clinical-summary { grid-template-columns: minmax(0, 1fr); }
  .clinical-summary div { border-right: 0; border-bottom: 1px solid #e5eaec; }
}
</style>
