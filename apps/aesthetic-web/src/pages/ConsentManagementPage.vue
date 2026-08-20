<script setup lang="ts">
import {computed, nextTick, onMounted, reactive, ref} from 'vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElPagination,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTabPane,
  ElTabs,
  ElTag
} from 'element-plus';
import {DocumentChecked, EditPen, Refresh, Search, View} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {
  createRemoteDynamicFormRepository,
  DynamicFormPreview,
  DynamicFormRecordTable,
  normalizeFormDefinition,
  type DynamicFormDefinition,
  type DynamicFormValues
} from '@emis/dynamic-form-vue';
import '@emis/dynamic-form-vue/dist/index.css';
import {
  clinicalActionError,
  createConsentTemplate,
  listAllConsentTemplates,
  listAllTreatmentRecords,
  listConsents,
  listConsentTemplates,
  sha256Text,
  signConsent,
  type ConsentSignature,
  type ConsentTemplate,
  type TreatmentRecord
} from '../api/clinical-api';
import {listAllCustomers, type AestheticApiContext, type AestheticCustomer, type AestheticPermissions} from '../api/aesthetic-api';
import {canonicalJson, resolvePublishedConsentForms, type PublishedConsentForm} from '../consent-dynamic-form';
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
const formRepository = computed(() => createRemoteDynamicFormRepository({
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));

const activeTab = ref<'templates' | 'signed'>('templates');
const templates = ref<ConsentTemplate[]>([]);
const consents = ref<ConsentSignature[]>([]);
const customers = ref<AestheticCustomer[]>([]);
const treatmentRecords = ref<TreatmentRecord[]>([]);
const publishedForms = ref<PublishedConsentForm[]>([]);
const templateTotal = ref(0);
const consentTotal = ref(0);
const templatePage = ref(1);
const consentPage = ref(1);
const pageSize = ref(20);
const templatePermissions = ref<AestheticPermissions | null>(null);
const consentPermissions = ref<AestheticPermissions | null>(null);
const keyword = ref('');
const signDrawerOpen = ref(false);
const detailDrawerOpen = ref(false);
const selectedConsent = ref<ConsentSignature | null>(null);
const selectedDynamicFormId = ref('');
const confirmedFormData = ref<DynamicFormValues | null>(null);
const editorInitialValues = ref<DynamicFormValues>({});
const editorRevision = ref(0);
const signaturePad = ref<InstanceType<typeof SignaturePad> | null>(null);
const hasSignature = ref(false);
const hasReadContent = ref(false);
const actionError = ref('');
const actionConflict = ref(false);
const isSigning = ref(false);
const signOptionsLoading = ref(false);
const dynamicFormsLoading = ref(false);
const dynamicFormsError = ref('');
const {isLoading, isForbidden, accessError, begin, fail, finish} = useRequestState();

const signForm = reactive<ConsentSignDraft>({
  customerId: undefined,
  treatmentRecordId: undefined,
  signerName: '',
  signerRole: 'CUSTOMER'
});

const selectedPublishedForm = computed(() => publishedForms.value.find(item => item.definition.id === selectedDynamicFormId.value) || null);
const previewDefinition = computed<DynamicFormDefinition | null>(() => {
  const form = selectedPublishedForm.value?.definition;
  if (!form) return null;
  return {
    ...form,
    settings: {
      ...form.settings,
      showReset: true,
      resetText: '重置正文',
      submitText: '确认正文并继续'
    }
  };
});
const canStartSigning = computed(() => Boolean(consentPermissions.value?.update));
const canCompleteSigning = computed(() => Boolean(
  selectedPublishedForm.value &&
  isSelectedId(signForm.customerId) &&
  signForm.signerName.trim() &&
  confirmedFormData.value &&
  hasReadContent.value &&
  hasSignature.value
));
const detailDefinition = computed<DynamicFormDefinition | null>(() => {
  const snapshot = selectedConsent.value?.definitionSnapshot;
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return null;
  return normalizeFormDefinition(snapshot as DynamicFormDefinition);
});
const detailValues = computed<DynamicFormValues>(() => (selectedConsent.value?.formData || {}) as DynamicFormValues);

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

function shortHash(value?: string) {
  return value ? `${value.slice(0, 12)}…${value.slice(-8)}` : '未记录';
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

async function loadPublishedForms() {
  dynamicFormsLoading.value = true;
  dynamicFormsError.value = '';
  try {
    publishedForms.value = resolvePublishedConsentForms(await formRepository.value.list());
    if (!publishedForms.value.length) dynamicFormsError.value = '当前项目没有可签署的已发布动态表单';
  } catch (error) {
    publishedForms.value = [];
    dynamicFormsError.value = error instanceof Error ? error.message : '已发布动态表单加载失败';
  } finally {
    dynamicFormsLoading.value = false;
  }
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

function resetSigningDraft() {
  selectedDynamicFormId.value = '';
  confirmedFormData.value = null;
  editorInitialValues.value = {};
  editorRevision.value += 1;
  Object.assign(signForm, {customerId: undefined, treatmentRecordId: undefined, signerName: '', signerRole: 'CUSTOMER'});
  hasSignature.value = false;
  hasReadContent.value = false;
  clearActionError();
}

async function openSign(template?: ConsentTemplate) {
  resetSigningDraft();
  signDrawerOpen.value = true;
  await Promise.all([loadPublishedForms(), loadSignOptions()]);
  if (template?.dynamicFormId) {
    const published = publishedForms.value.find(item => item.definition.id === template.dynamicFormId);
    if (published) selectedDynamicFormId.value = published.definition.id;
  }
  await nextTick();
  signaturePad.value?.clear();
}

function openTemplateSign(value: unknown) {
  void openSign(value as ConsentTemplate);
}

function selectDynamicForm() {
  confirmedFormData.value = null;
  editorInitialValues.value = {};
  editorRevision.value += 1;
  hasReadContent.value = false;
  hasSignature.value = false;
  signaturePad.value?.clear();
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

function confirmFormContent(values: DynamicFormValues) {
  confirmedFormData.value = JSON.parse(canonicalJson(values)) as DynamicFormValues;
  editorInitialValues.value = confirmedFormData.value;
  hasReadContent.value = false;
  hasSignature.value = false;
  signaturePad.value?.clear();
}

async function returnToForm() {
  confirmedFormData.value = null;
  hasReadContent.value = false;
  hasSignature.value = false;
  editorRevision.value += 1;
  await nextTick();
  signaturePad.value?.clear();
}

async function ensureConsentTemplate(published: PublishedConsentForm) {
  const definitionSnapshot = JSON.parse(canonicalJson(published.definition)) as DynamicFormDefinition;
  const definitionSha256 = await sha256Text(canonicalJson(definitionSnapshot));
  const allTemplates = (await listAllConsentTemplates(apiContext.value)).items;
  const existing = allTemplates.find(template =>
    template.dynamicFormId === published.definition.id &&
    template.dynamicFormVersion === published.publishedVersion.version
  );
  if (existing) {
    if (existing.definitionSha256 && existing.definitionSha256 !== definitionSha256) {
      throw new Error(`动态表单 ${published.definition.name} 的 V${published.publishedVersion.version} 内容与已固化快照不一致`);
    }
    return existing;
  }
  if (!templatePermissions.value?.create) {
    throw new Error('当前发布版本尚未固化，且当前用户没有创建模板快照的权限');
  }
  try {
    return await createConsentTemplate(apiContext.value, {
      templateCode: published.definition.code,
      templateName: published.definition.name,
      templateRevision: published.publishedVersion.version,
      dynamicFormId: published.definition.id,
      dynamicFormVersion: published.publishedVersion.version,
      definitionSnapshot,
      definitionSha256
    });
  } catch (error) {
    if (!clinicalActionError(error, '动态表单快照创建失败').conflict) throw error;
    const concurrent = (await listAllConsentTemplates(apiContext.value)).items.find(template =>
      template.dynamicFormId === published.definition.id &&
      template.dynamicFormVersion === published.publishedVersion.version &&
      template.definitionSha256 === definitionSha256
    );
    if (concurrent) return concurrent;
    throw error;
  }
}

function openSignedConsent(value: unknown) {
  selectedConsent.value = value as ConsentSignature;
  detailDrawerOpen.value = true;
}

async function submitSignature() {
  const published = selectedPublishedForm.value;
  const formData = confirmedFormData.value;
  const {customerId} = signForm;
  const signatureData = signaturePad.value?.dataUrl() || '';
  if (!published || !formData || !isSelectedId(customerId) || !hasReadContent.value || !hasSignature.value || !signatureData) {
    ElMessage.warning('请完成正文确认、阅读确认和手写签名');
    return;
  }
  if (!signForm.signerName.trim()) {
    ElMessage.warning('请填写签署人姓名');
    return;
  }
  clearActionError();
  isSigning.value = true;
  try {
    const template = await ensureConsentTemplate(published);
    const formDataSha256 = await sha256Text(canonicalJson(formData));
    const signedContentHash = await sha256Text(`${template.definitionSha256.toLowerCase()}:${formDataSha256.toLowerCase()}`);
    await signConsent(apiContext.value, {
      consentTemplateId: template.consentTemplateId,
      customerId,
      treatmentRecordId: isSelectedId(signForm.treatmentRecordId) ? signForm.treatmentRecordId : undefined,
      templateVersion: template.version,
      formData,
      formDataSha256,
      evidence: {
        signerName: signForm.signerName.trim(),
        signerRole: signForm.signerRole,
        method: 'DRAWN_SIGNATURE',
        signedAt: new Date().toISOString(),
        signatureDigest: await sha256Text(signatureData),
        signedContentHash
      }
    });
    ElMessage.success('知情同意已签署并固化证据链');
    signDrawerOpen.value = false;
    activeTab.value = 'signed';
    await loadConsents();
  } catch (error) {
    setActionError(error, '知情同意签署失败');
  } finally {
    isSigning.value = false;
  }
}

onMounted(loadConsents);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="知情同意" description="签署绑定动态表单发布版本、填写数据哈希与手写签名摘要。" :meta="`${templateTotal} 个版本快照 · ${consentTotal} 份签署`">
      <template #actions>
        <ElButton :icon="Refresh" circle title="刷新知情同意" @click="loadConsents" />
        <ElButton v-if="canStartSigning" type="primary" :icon="DocumentChecked" @click="openSign()">发起签署</ElButton>
      </template>
    </PageHeader>

    <ElAlert v-if="actionError && !signDrawerOpen" :title="actionConflict ? '模板版本冲突' : '操作失败'" :description="actionError" type="error" show-icon :closable="false" class="clinical-alert" />

    <section class="filter-bar compact-filter"><ElInput v-model="keyword" clearable placeholder="模板编码、名称或签署人" :prefix-icon="Search" @keyup.enter="loadConsents" /><div class="filter-actions"><ElButton type="primary" @click="loadConsents">查询</ElButton></div></section>

    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" @retry="loadConsents">
      <section class="workspace-section consent-workspace">
        <ElTabs v-model="activeTab">
          <ElTabPane label="模板版本快照" name="templates">
            <div v-if="templates.length" class="table-scroll"><ElTable :data="templates" row-key="consentTemplateId" stripe>
              <ElTableColumn prop="templateCode" label="模板编码" min-width="150" />
              <ElTableColumn prop="templateName" label="模板名称" min-width="220" />
              <ElTableColumn label="动态表单" min-width="180"><template #default="scope"><span>{{ scope.row.dynamicFormId || '历史文件模板' }}</span><small class="cell-secondary">发布版本 {{ scope.row.dynamicFormVersion ? `V${scope.row.dynamicFormVersion}` : '未记录' }}</small></template></ElTableColumn>
              <ElTableColumn label="定义校验和" min-width="190"><template #default="scope"><code class="hash-value" :title="scope.row.definitionSha256 || scope.row.fileSha256">{{ shortHash(scope.row.definitionSha256 || scope.row.fileSha256) }}</code></template></ElTableColumn>
              <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" type="success">{{ scope.row.status }}</ElTag></template></ElTableColumn>
              <ElTableColumn prop="version" label="记录版本" width="88" align="center" />
              <ElTableColumn v-if="canStartSigning" label="操作" width="126" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openTemplateSign(scope.row)">按发布版签署</ElButton></template></ElTableColumn>
            </ElTable></div>
            <div v-else class="inline-empty">签署时将自动固化动态表单发布版本</div>
            <footer class="pagination-bar"><ElPagination v-model:current-page="templatePage" v-model:page-size="pageSize" :total="templateTotal" layout="total, sizes, prev, pager, next" @change="loadConsents" /></footer>
          </ElTabPane>
          <ElTabPane label="已签同意书" name="signed">
            <div v-if="consents.length" class="table-scroll"><ElTable :data="consents" row-key="consentSignatureId" stripe>
              <ElTableColumn prop="consentSignatureId" label="签署 ID" width="100" />
              <ElTableColumn label="同意书模板" min-width="190"><template #default="scope">{{ consentTemplateName(scope.row.consentTemplateId) }}</template></ElTableColumn>
              <ElTableColumn label="客户" min-width="130"><template #default="scope">{{ customerName(scope.row.customerId) }}</template></ElTableColumn>
              <ElTableColumn label="治疗记录" min-width="110"><template #default="scope">{{ scope.row.treatmentRecordId ? `#${scope.row.treatmentRecordId}` : '未关联' }}</template></ElTableColumn>
              <ElTableColumn prop="signerName" label="签署人" min-width="120" />
              <ElTableColumn label="签署角色 / 方式" min-width="170"><template #default="scope">{{ scope.row.signerRole || scope.row.evidence?.signerRole || '未记录' }} / {{ scope.row.signatureMethod || scope.row.evidence?.method || '未记录' }}</template></ElTableColumn>
              <ElTableColumn label="签署时间" min-width="170"><template #default="scope">{{ consentSignedAt(scope.row) }}</template></ElTableColumn>
              <ElTableColumn label="表单数据校验和" min-width="190"><template #default="scope"><code class="hash-value" :title="scope.row.formDataSha256">{{ shortHash(scope.row.formDataSha256) }}</code></template></ElTableColumn>
              <ElTableColumn label="签名摘要" min-width="190"><template #default="scope"><code class="hash-value" :title="consentDigest(scope.row)">{{ shortHash(consentDigest(scope.row)) }}</code></template></ElTableColumn>
              <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" type="success">{{ scope.row.status }}</ElTag></template></ElTableColumn>
              <ElTableColumn label="操作" width="82" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="View" @click="openSignedConsent(scope.row)">查看</ElButton></template></ElTableColumn>
            </ElTable></div>
            <div v-else class="inline-empty">暂无已签知情同意书</div>
            <footer class="pagination-bar"><ElPagination v-model:current-page="consentPage" v-model:page-size="pageSize" :total="consentTotal" layout="total, sizes, prev, pager, next" @change="loadConsents" /></footer>
          </ElTabPane>
        </ElTabs>
      </section>
    </RequestState>

    <EmisDrawer v-model="signDrawerOpen" title="签署知情同意书" width="960px">
      <ElAlert v-if="actionError" :title="actionConflict ? '模板已被其他人员更新' : '知情同意签署失败'" :description="actionError" type="error" show-icon :closable="false" class="drawer-alert" />
      <ol class="sign-steps" aria-label="签署进度">
        <li class="is-complete"><span>1</span><strong>选择对象</strong></li>
        <li :class="{'is-complete': confirmedFormData}"><span>2</span><strong>确认正文</strong></li>
        <li :class="{'is-complete': hasSignature}"><span>3</span><strong>完成签名</strong></li>
      </ol>

      <ElForm label-position="top" class="drawer-form sign-context-form"><div class="form-grid">
        <ElFormItem label="已发布动态表单" required class="form-span">
          <ElSelect v-model="selectedDynamicFormId" filterable :loading="dynamicFormsLoading" placeholder="选择已发布模板" @change="selectDynamicForm">
            <ElOption v-for="item in publishedForms" :key="item.definition.id" :label="`${item.definition.name} · ${item.definition.code} · V${item.publishedVersion.version}`" :value="item.definition.id" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="签署客户" required><ElSelect v-model="signForm.customerId" filterable :loading="signOptionsLoading" placeholder="选择有效客户" @change="selectCustomer"><ElOption v-for="customer in customers" :key="customer.customerId" :label="`${customer.fullName} · ${customer.customerNo}`" :value="customer.customerId" /></ElSelect></ElFormItem>
        <ElFormItem label="关联治疗记录"><ElSelect v-model="signForm.treatmentRecordId" clearable filterable :loading="signOptionsLoading" placeholder="可选：选择后关联客户" @change="selectTreatment"><ElOption v-for="record in treatmentRecords" :key="record.treatmentRecordId" :label="`${record.treatmentNo} · ${record.procedureName || '治疗项目'} · 客户 #${record.customerId}`" :value="record.treatmentRecordId" /></ElSelect></ElFormItem>
        <ElFormItem label="签署人姓名" required><ElInput v-model="signForm.signerName" maxlength="120" /></ElFormItem>
        <ElFormItem label="签署角色" required><ElSelect v-model="signForm.signerRole"><ElOption label="客户本人" value="CUSTOMER" /><ElOption label="法定代理人" value="LEGAL_REPRESENTATIVE" /><ElOption label="监护人" value="GUARDIAN" /></ElSelect></ElFormItem>
      </div></ElForm>

      <ElAlert v-if="dynamicFormsError" title="没有可签署模板" :description="dynamicFormsError" type="warning" show-icon :closable="false" class="drawer-alert" />
      <section v-if="previewDefinition" class="consent-document">
        <header><div><h3>{{ previewDefinition.name }}</h3><span>{{ previewDefinition.code }} · 发布版本 V{{ previewDefinition.publishedVersion }}</span></div><ElTag type="success" effect="plain">已发布</ElTag></header>
        <div v-if="!confirmedFormData" class="consent-document__body">
          <DynamicFormPreview
            :key="`${previewDefinition.id}:${previewDefinition.publishedVersion}:${editorRevision}`"
            :form="previewDefinition"
            :project-id="projectId"
            :api-base-url="apiBaseUrl"
            :access-token="accessToken"
            :initial-values="editorInitialValues"
            interactive
            @submit="confirmFormContent"
          />
        </div>
        <div v-else class="consent-document__body is-confirmed">
          <div class="confirmed-toolbar"><strong>已确认正文</strong><ElButton link type="primary" @click="returnToForm">返回修改</ElButton></div>
          <DynamicFormRecordTable :form="previewDefinition" :values="confirmedFormData" compact />
        </div>
      </section>

      <section v-if="confirmedFormData" class="signature-evidence">
        <ElCheckbox v-model="hasReadContent">签署人已阅读并确认上述内容真实、完整</ElCheckbox>
        <SignaturePad v-if="hasReadContent" ref="signaturePad" v-model="hasSignature" title="签署人手写签名" description="签名摘要、表单数据与发布版本共同固化。" />
      </section>
      <template #footer><ElButton @click="signDrawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSigning" :disabled="!canCompleteSigning" @click="submitSignature">完成签署</ElButton></template>
    </EmisDrawer>

    <EmisDrawer v-model="detailDrawerOpen" title="已签知情同意书" width="900px">
      <section v-if="selectedConsent" class="signed-consent-detail">
        <dl class="signed-consent-meta">
          <div><dt>签署人</dt><dd>{{ selectedConsent.signerName || selectedConsent.evidence?.signerName || '未记录' }}</dd></div>
          <div><dt>签署时间</dt><dd>{{ consentSignedAt(selectedConsent) }}</dd></div>
          <div><dt>发布版本</dt><dd>{{ selectedConsent.dynamicFormVersion ? `V${selectedConsent.dynamicFormVersion}` : '未记录' }}</dd></div>
          <div><dt>内容校验和</dt><dd><code :title="selectedConsent.signedContentHash || selectedConsent.evidence?.signedContentHash">{{ shortHash(selectedConsent.signedContentHash || selectedConsent.evidence?.signedContentHash) }}</code></dd></div>
        </dl>
        <section v-if="detailDefinition" class="consent-document">
          <header><div><h3>{{ detailDefinition.name }}</h3><span>{{ detailDefinition.code }} · 签署时固化版本</span></div><ElTag type="success" effect="plain">已签署</ElTag></header>
          <div class="consent-document__body"><DynamicFormRecordTable :form="detailDefinition" :values="detailValues" compact /></div>
        </section>
        <ElAlert v-else title="历史文件同意书" description="该记录创建于动态表单接入前，没有可展示的表单定义快照。" type="info" show-icon :closable="false" />
      </section>
      <template #footer><ElButton type="primary" @click="detailDrawerOpen = false">关闭</ElButton></template>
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
.sign-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0 0 18px; padding: 0; border: 1px solid #dce3e5; border-radius: 6px; list-style: none; }
.sign-steps li { display: flex; min-height: 46px; align-items: center; gap: 8px; padding: 9px 12px; border-right: 1px solid #e5eaec; color: #6b7b81; }
.sign-steps li:last-child { border-right: 0; }
.sign-steps span { display: grid; width: 22px; height: 22px; flex: 0 0 auto; place-items: center; border: 1px solid #aebdc1; border-radius: 50%; font-size: 11px; }
.sign-steps strong { font-size: 12px; }
.sign-steps .is-complete { color: #0b615d; background: #f1f8f7; }
.sign-steps .is-complete span { border-color: #2d8e89; color: #fff; background: #2d8e89; }
.sign-context-form { padding-bottom: 4px; }
.consent-document { margin-bottom: 16px; border: 1px solid #cad6d8; border-radius: 6px; background: #fff; }
.consent-document > header { display: flex; min-height: 52px; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; border-bottom: 1px solid #dce4e5; background: #f7f9f9; }
.consent-document > header div { display: grid; min-width: 0; gap: 3px; }
.consent-document h3 { margin: 0; color: #263b40; font-size: 14px; }
.consent-document header span { color: #687980; font-size: 10px; }
.consent-document__body { padding: 16px; }
.confirmed-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; padding-bottom: 9px; border-bottom: 1px solid #dce4e5; }
.confirmed-toolbar strong { color: #176b61; font-size: 12px; }
.signature-evidence { margin-bottom: 8px; padding: 14px 16px 0; border: 1px solid #dce4e5; border-radius: 6px; background: #f9fbfb; }
.signature-evidence :deep(.el-checkbox) { margin-bottom: 14px; white-space: normal; }
.signed-consent-detail { display: grid; gap: 16px; }
.signed-consent-meta { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0; border: 1px solid #dce4e5; border-radius: 6px; }
.signed-consent-meta div { min-width: 0; padding: 10px 12px; border-right: 1px solid #e4e9ea; }
.signed-consent-meta div:last-child { border-right: 0; }
.signed-consent-meta dt { margin-bottom: 4px; color: #708087; font-size: 10px; }
.signed-consent-meta dd { margin: 0; overflow: hidden; color: #263b40; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.signed-consent-meta code { font-size: 10px; }
@media (max-width: 720px) {
  .sign-steps { grid-template-columns: minmax(0, 1fr); }
  .sign-steps li { border-right: 0; border-bottom: 1px solid #e5eaec; }
  .sign-steps li:last-child { border-bottom: 0; }
  .consent-document__body { padding: 12px; }
  .signed-consent-meta { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .signed-consent-meta div { border-bottom: 1px solid #e4e9ea; }
}
</style>
