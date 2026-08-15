<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {
  ElAlert,
  ElButton,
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
  ElTabs,
  ElTabPane,
  ElTag
} from 'element-plus';
import {EditPen, Plus, Refresh, Search, Upload} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {
  clinicalActionError,
  createConsentTemplate,
  listAllTreatmentRecords,
  listConsents,
  listConsentTemplates,
  sha256Text,
  signConsent,
  uploadClinicalFile,
  type ConsentSignature,
  type ConsentTemplate,
  type TreatmentRecord
} from '../api/clinical-api';
import {listAllCustomers, type AestheticApiContext, type AestheticCustomer, type AestheticPermissions} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import SignaturePad from '../components/SignaturePad.vue';
import {useRequestState} from '../composables/request-state';
import {isSelectedId} from '../form-selection';
import {shanghaiLocalDateTime} from '../business-date';

type ConsentSignDraft = {
  customerId?: number;
  treatmentRecordId?: number;
  signerName: string;
  signerRole: string;
};

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string; user?: Record<string, unknown> | null}>();
const apiContext = computed<AestheticApiContext>(() => props);
const activeTab = ref<'templates' | 'signed'>('templates');
const templates = ref<ConsentTemplate[]>([]);
const consents = ref<ConsentSignature[]>([]);
const customers = ref<AestheticCustomer[]>([]);
const treatmentRecords = ref<TreatmentRecord[]>([]);
const templateTotal = ref(0);
const consentTotal = ref(0);
const templatePage = ref(1);
const consentPage = ref(1);
const pageSize = ref(20);
const templatePermissions = ref<AestheticPermissions | null>(null);
const consentPermissions = ref<AestheticPermissions | null>(null);
const keyword = ref('');
const templateDrawerOpen = ref(false);
const signDrawerOpen = ref(false);
const selectedTemplate = ref<ConsentTemplate | null>(null);
const templateFile = ref<File | null>(null);
const signedFile = ref<File | null>(null);
const signaturePad = ref<InstanceType<typeof SignaturePad> | null>(null);
const hasSignature = ref(false);
const actionError = ref('');
const actionConflict = ref(false);
const isUploading = ref(false);
const signOptionsLoading = ref(false);
const {isLoading, isForbidden, accessError, begin, fail, finish} = useRequestState();

const templateForm = reactive({templateCode: '', templateName: '', templateRevision: 1});
const signForm = reactive<ConsentSignDraft>({customerId: undefined, treatmentRecordId: undefined, signerName: '', signerRole: 'CUSTOMER'});

function customerName(customerId: number) {
  return customers.value.find(customer => customer.customerId === customerId)?.fullName || `客户 #${customerId}`;
}

function consentTemplateName(consentTemplateId: number) {
  return templates.value.find(template => template.consentTemplateId === consentTemplateId)?.templateName || `模板 #${consentTemplateId}`;
}

function consentSignedAt(value: unknown) {
  const consent = value as Partial<ConsentSignature>;
  return shanghaiLocalDateTime(consent.signedAt || consent.evidence?.signedAt) || '未记录';
}

function consentDigest(value: unknown) {
  const consent = value as Partial<ConsentSignature>;
  return consent.signatureDigest || consent.evidence?.signatureDigest || '';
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

async function loadConsents() {
  begin();
  clearActionError();
  try {
    const query = keyword.value.trim() || undefined;
    const [templateResult, consentResult] = await Promise.all([
      listConsentTemplates(apiContext.value, {q: query, page: templatePage.value, pageSize: pageSize.value}),
      listConsents(apiContext.value, {q: query, page: consentPage.value, pageSize: pageSize.value})
    ]);
    templates.value = templateResult.items;
    templateTotal.value = templateResult.total;
    templatePermissions.value = templateResult.permissions;
    consents.value = consentResult.items;
    consentTotal.value = consentResult.total;
    consentPermissions.value = consentResult.permissions;
    if (!customers.value.length) {
      try {
        customers.value = (await listAllCustomers(apiContext.value, {status: 'ACTIVE'})).items;
      } catch {
        customers.value = [];
      }
    }
  } catch (error) {
    templates.value = [];
    consents.value = [];
    templateTotal.value = 0;
    consentTotal.value = 0;
    fail(error, '知情同意数据加载失败');
  } finally {
    finish();
  }
}

function openTemplateCreate() {
  Object.assign(templateForm, {templateCode: '', templateName: '', templateRevision: 1});
  templateFile.value = null;
  clearActionError();
  templateDrawerOpen.value = true;
}

function selectTemplateFile(event: Event) {
  templateFile.value = (event.target as HTMLInputElement).files?.[0] || null;
}

function selectSignedFile(event: Event) {
  signedFile.value = (event.target as HTMLInputElement).files?.[0] || null;
}

async function submitTemplate() {
  const file = templateFile.value;
  if (!templateForm.templateCode.trim() || !templateForm.templateName.trim() || templateForm.templateRevision <= 0 || !file) {
    ElMessage.warning('请填写模板编码、名称和版本，并选择模板文件');
    return;
  }
  clearActionError();
  isUploading.value = true;
  try {
    const uploaded = await uploadClinicalFile(
      apiContext.value,
      file,
      'CONSENT_DOCUMENT',
      'CONSENT_TEMPLATE',
      templateForm.templateCode.trim()
    );
    await createConsentTemplate(apiContext.value, {
      templateCode: templateForm.templateCode.trim(),
      templateName: templateForm.templateName.trim(),
      templateRevision: templateForm.templateRevision,
      fileId: uploaded.fileId,
      fileSha256: uploaded.sha256
    });
    ElMessage.success('同意书模板已上传并启用');
    templateDrawerOpen.value = false;
    await loadConsents();
  } catch (error) {
    setActionError(error, '同意书模板创建失败');
  } finally {
    isUploading.value = false;
  }
}

function openSign(value: unknown) {
  const template = value as ConsentTemplate;
  selectedTemplate.value = template;
  Object.assign(signForm, {customerId: undefined, treatmentRecordId: undefined, signerName: '', signerRole: 'CUSTOMER'});
  signedFile.value = null;
  hasSignature.value = false;
  clearActionError();
  signDrawerOpen.value = true;
  requestAnimationFrame(() => signaturePad.value?.clear());
  void loadSignOptions();
}

async function loadSignOptions() {
  signOptionsLoading.value = true;
  try {
    const [customerResult, treatmentResult] = await Promise.all([
      listAllCustomers(apiContext.value, {status: 'ACTIVE'}),
      listAllTreatmentRecords(apiContext.value)
    ]);
    customers.value = customerResult.items;
    treatmentRecords.value = treatmentResult.items;
  } catch (error) {
    customers.value = [];
    treatmentRecords.value = [];
    setActionError(error, '签署候选数据加载失败');
  } finally {
    signOptionsLoading.value = false;
  }
}

function selectCustomer(customerId?: number) {
  const customer = customers.value.find(item => item.customerId === Number(customerId));
  if (customer && !signForm.signerName.trim()) signForm.signerName = customer.fullName;
  if (signForm.treatmentRecordId && !treatmentRecords.value.some(item => item.treatmentRecordId === signForm.treatmentRecordId && item.customerId === Number(customerId))) {
    signForm.treatmentRecordId = undefined;
  }
}

function selectTreatment(treatmentRecordId?: number) {
  if (!treatmentRecordId) return;
  const treatment = treatmentRecords.value.find(item => item.treatmentRecordId === Number(treatmentRecordId));
  if (!treatment) return;
  signForm.customerId = treatment.customerId;
  selectCustomer(treatment.customerId);
}

async function submitSignature() {
  const template = selectedTemplate.value;
  const {customerId} = signForm;
  const file = signedFile.value;
  const signatureData = signaturePad.value?.dataUrl() || '';
  if (!template || !isSelectedId(customerId) || !file || !hasSignature.value || !signatureData) {
    ElMessage.warning('请选择模板和签署文件，填写客户并完成手写签名');
    return;
  }
  if (!signForm.signerName.trim()) {
    ElMessage.warning('请填写签署人姓名');
    return;
  }
  clearActionError();
  isUploading.value = true;
  try {
    const uploaded = await uploadClinicalFile(
      apiContext.value,
      file,
      'CONSENT_DOCUMENT',
      'CONSENT_SIGNATURE',
      String(signForm.treatmentRecordId || customerId)
    );
    await signConsent(apiContext.value, {
      consentTemplateId: template.consentTemplateId,
      customerId,
      treatmentRecordId: isSelectedId(signForm.treatmentRecordId) ? signForm.treatmentRecordId : undefined,
      fileId: uploaded.fileId,
      fileSha256: uploaded.sha256,
      templateVersion: template.version,
      evidence: {
        signerName: signForm.signerName.trim(),
        signerRole: signForm.signerRole,
        method: 'DRAWN_SIGNATURE',
        signedAt: new Date().toISOString(),
        signatureDigest: await sha256Text(signatureData),
        signedContentHash: template.fileSha256
      }
    });
    ElMessage.success('知情同意已签署并固化证据链');
    signDrawerOpen.value = false;
    activeTab.value = 'signed';
    await loadConsents();
  } catch (error) {
    setActionError(error, '知情同意签署失败');
  } finally {
    isUploading.value = false;
  }
}

onMounted(loadConsents);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="知情同意" description="模板和已签文件均由平台文件服务保存，签署记录固化模板版本、双重校验和与签署时间。" :meta="`${templateTotal} 个模板 · ${consentTotal} 份签署`">
      <template #actions>
        <ElButton :icon="Refresh" circle title="刷新知情同意" @click="loadConsents" />
        <ElButton v-if="templatePermissions?.create" type="primary" :icon="Plus" @click="openTemplateCreate">新建模板</ElButton>
      </template>
    </PageHeader>

    <ElAlert v-if="actionError && !templateDrawerOpen && !signDrawerOpen" :title="actionConflict ? '模板版本冲突' : '操作失败'" :description="actionError" type="error" show-icon :closable="false" class="clinical-alert" />

    <section class="filter-bar compact-filter"><ElInput v-model="keyword" clearable placeholder="模板编码、名称或签署人" :prefix-icon="Search" @keyup.enter="loadConsents" /><div class="filter-actions"><ElButton type="primary" @click="loadConsents">查询</ElButton></div></section>

    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" @retry="loadConsents">
      <section class="workspace-section consent-workspace">
        <ElTabs v-model="activeTab">
          <ElTabPane label="同意书模板" name="templates">
            <div v-if="templates.length" class="table-scroll"><ElTable :data="templates" row-key="consentTemplateId" stripe>
              <ElTableColumn prop="templateCode" label="模板编码" min-width="140" />
              <ElTableColumn prop="templateName" label="模板名称" min-width="220" />
              <ElTableColumn prop="templateRevision" label="修订版" width="88" align="center" />
              <ElTableColumn label="文件校验和" min-width="190"><template #default="scope"><code class="hash-value">{{ scope.row.fileSha256 }}</code></template></ElTableColumn>
              <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" type="success">{{ scope.row.status }}</ElTag></template></ElTableColumn>
              <ElTableColumn prop="version" label="版本" width="70" align="center" />
              <ElTableColumn v-if="consentPermissions?.update" label="操作" width="110" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openSign(scope.row)">发起签署</ElButton></template></ElTableColumn>
            </ElTable></div>
            <div v-else class="inline-empty">暂无可用同意书模板</div>
            <footer class="pagination-bar"><ElPagination v-model:current-page="templatePage" v-model:page-size="pageSize" :total="templateTotal" layout="total, sizes, prev, pager, next" @change="loadConsents" /></footer>
          </ElTabPane>
          <ElTabPane label="已签同意书" name="signed">
            <div v-if="consents.length" class="table-scroll"><ElTable :data="consents" row-key="consentSignatureId" stripe>
              <ElTableColumn prop="consentSignatureId" label="签署 ID" width="100" />
              <ElTableColumn label="同意书模板" min-width="170"><template #default="scope">{{ consentTemplateName(scope.row.consentTemplateId) }}</template></ElTableColumn>
              <ElTableColumn label="客户" min-width="120"><template #default="scope">{{ customerName(scope.row.customerId) }}</template></ElTableColumn>
              <ElTableColumn label="治疗记录" min-width="110"><template #default="scope">{{ scope.row.treatmentRecordId ? `#${scope.row.treatmentRecordId}` : '未关联' }}</template></ElTableColumn>
              <ElTableColumn prop="signerName" label="签署人" min-width="120" />
              <ElTableColumn label="签署角色 / 方式" min-width="160"><template #default="scope">{{ scope.row.signerRole || scope.row.evidence?.signerRole || '未记录' }} / {{ scope.row.signatureMethod || scope.row.evidence?.method || '未记录' }}</template></ElTableColumn>
              <ElTableColumn label="签署时间" min-width="170"><template #default="scope">{{ consentSignedAt(scope.row) }}</template></ElTableColumn>
              <ElTableColumn label="签名摘要" min-width="190"><template #default="scope"><code class="hash-value">{{ consentDigest(scope.row) }}</code></template></ElTableColumn>
              <ElTableColumn label="已签文件校验和" min-width="190"><template #default="scope"><code class="hash-value">{{ scope.row.fileSha256 }}</code></template></ElTableColumn>
              <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" type="success">{{ scope.row.status }}</ElTag></template></ElTableColumn>
            </ElTable></div>
            <div v-else class="inline-empty">暂无已签知情同意书</div>
            <footer class="pagination-bar"><ElPagination v-model:current-page="consentPage" v-model:page-size="pageSize" :total="consentTotal" layout="total, sizes, prev, pager, next" @change="loadConsents" /></footer>
          </ElTabPane>
        </ElTabs>
      </section>
    </RequestState>

    <EmisDrawer v-model="templateDrawerOpen" title="新建同意书模板" width="600px">
      <ElAlert v-if="actionError" title="模板创建失败" :description="actionError" type="error" show-icon :closable="false" class="drawer-alert" />
      <ElForm label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="模板编码" required><ElInput v-model="templateForm.templateCode" maxlength="64" /></ElFormItem>
        <ElFormItem label="模板名称" required><ElInput v-model="templateForm.templateName" maxlength="160" /></ElFormItem>
        <ElFormItem label="修订版本" required><ElInputNumber v-model="templateForm.templateRevision" :min="1" :max="9999" /></ElFormItem>
        <ElFormItem label="模板文件" required class="form-span"><input class="native-file-input" type="file" accept="application/pdf,image/*" @change="selectTemplateFile" /></ElFormItem>
      </div></ElForm>
      <ElAlert title="模板发布后按版本引用" description="更新内容时请创建新的修订版，既有签署继续绑定原模板文件哈希。" type="info" show-icon :closable="false" />
      <template #footer><ElButton @click="templateDrawerOpen = false">取消</ElButton><ElButton type="primary" :icon="Upload" :loading="isUploading" @click="submitTemplate">上传并启用</ElButton></template>
    </EmisDrawer>

    <EmisDrawer v-model="signDrawerOpen" title="签署知情同意书" width="680px">
      <ElAlert v-if="actionError" :title="actionConflict ? '模板已被其他人员更新' : '知情同意签署失败'" :description="actionError" type="error" show-icon :closable="false" class="drawer-alert" />
      <section v-if="selectedTemplate" class="template-summary"><div><span>模板</span><strong>{{ selectedTemplate.templateName }}</strong></div><div><span>修订版</span><strong>R{{ selectedTemplate.templateRevision }} / v{{ selectedTemplate.version }}</strong></div><div><span>模板哈希</span><code>{{ selectedTemplate.fileSha256 }}</code></div></section>
      <ElForm label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="签署客户" required><ElSelect v-model="signForm.customerId" filterable :loading="signOptionsLoading" placeholder="选择有效客户" @change="selectCustomer"><ElOption v-for="customer in customers" :key="customer.customerId" :label="`${customer.fullName} · ${customer.customerNo}`" :value="customer.customerId" /></ElSelect></ElFormItem>
        <ElFormItem label="关联治疗记录"><ElSelect v-model="signForm.treatmentRecordId" clearable filterable :loading="signOptionsLoading" placeholder="可选：选择后自动关联客户" @change="selectTreatment"><ElOption v-for="record in treatmentRecords" :key="record.treatmentRecordId" :label="`${record.treatmentNo} · ${record.procedureName || '治疗项目'} · 客户 #${record.customerId}`" :value="record.treatmentRecordId" /></ElSelect></ElFormItem>
        <ElFormItem label="签署人姓名" required><ElInput v-model="signForm.signerName" maxlength="120" /></ElFormItem>
        <ElFormItem label="签署角色" required><ElInput v-model="signForm.signerRole" maxlength="64" /></ElFormItem>
        <ElFormItem label="已签文档" required class="form-span"><input class="native-file-input" type="file" accept="application/pdf,image/*" @change="selectSignedFile" /></ElFormItem>
      </div></ElForm>
      <SignaturePad ref="signaturePad" v-model="hasSignature" title="签署人手写签名" description="手写轨迹摘要与已签文档 SHA-256 将共同固化。" />
      <template #footer><ElButton @click="signDrawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isUploading" @click="submitSignature">完成签署</ElButton></template>
    </EmisDrawer>
  </section>
</template>

<style scoped>
.clinical-alert { margin-bottom: 12px; }
.drawer-alert { margin-bottom: 16px; }
.consent-workspace { overflow: hidden; }
.consent-workspace :deep(.el-tabs__header) { margin: 0; padding: 0 14px; }
.consent-workspace :deep(.el-tabs__content) { min-width: 0; }
.hash-value { display: block; overflow: hidden; max-width: 180px; color: #4d6368; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.native-file-input { width: 100%; min-height: 34px; padding: 6px; border: 1px solid #c6d1d4; border-radius: 4px; color: #34464c; background: #fff; font-size: 12px; }
.native-file-input:focus-visible { outline: 2px solid #2d8e89; outline-offset: 2px; }
.template-summary { display: grid; grid-template-columns: 1fr .55fr 1.2fr; margin-bottom: 16px; border: 1px solid #dce3e5; }
.template-summary div { display: grid; gap: 4px; min-width: 0; padding: 10px 12px; border-right: 1px solid #e5eaec; }
.template-summary div:last-child { border-right: 0; }
.template-summary span { color: #65777d; font-size: 10px; }
.template-summary strong { overflow-wrap: anywhere; color: #263b40; font-size: 12px; }
.template-summary code { overflow: hidden; color: #4d6368; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 720px) {
  .template-summary { grid-template-columns: minmax(0, 1fr); }
  .template-summary div { border-right: 0; border-bottom: 1px solid #e5eaec; }
}
</style>
