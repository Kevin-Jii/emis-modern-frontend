<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElForm,
  ElFormItem,
  ElInput,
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
  DynamicFormRecordTable
} from '@emis/dynamic-form-vue';
import '@emis/dynamic-form-vue/dist/index.css';
import type {AestheticApiContext} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import SignaturePad from '../components/SignaturePad.vue';
import {consentDigest, consentSignedAt, shortHash} from './composables/consent-shared';
import {useConsentList} from './composables/useConsentList';
import {useConsentSigning} from './composables/useConsentSigning';
import {useConsentDetail} from './composables/useConsentDetail';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string; user?: Record<string, unknown> | null}>();
const apiContext = computed<AestheticApiContext>(() => props);
const formRepository = computed(() => createRemoteDynamicFormRepository({
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));

const signaturePad = ref<InstanceType<typeof SignaturePad> | null>(null);

const {
  activeTab,
  templates,
  consents,
  customers,
  templateTotal,
  consentTotal,
  templatePage,
  consentPage,
  pageSize,
  templatePermissions,
  consentPermissions,
  keyword,
  actionError,
  actionConflict,
  isLoading,
  isForbidden,
  accessError,
  customerName,
  consentTemplateName,
  clearActionError,
  setActionError,
  loadConsents
} = useConsentList({apiContext});

const {
  treatmentRecords,
  publishedForms,
  signDrawerOpen,
  selectedDynamicFormId,
  confirmedFormData,
  editorInitialValues,
  editorRevision,
  hasSignature,
  hasReadContent,
  isSigning,
  signOptionsLoading,
  dynamicFormsLoading,
  dynamicFormsError,
  signForm,
  previewDefinition,
  canStartSigning,
  canCompleteSigning,
  openSign,
  openTemplateSign,
  selectDynamicForm,
  selectCustomer,
  selectTreatment,
  confirmFormContent,
  returnToForm,
  submitSignature
} = useConsentSigning({
  apiContext,
  formRepository,
  customers,
  templatePermissions,
  consentPermissions,
  activeTab,
  signaturePad,
  loadConsents,
  clearActionError,
  setActionError
});

const {
  detailDrawerOpen,
  selectedConsent,
  detailDefinition,
  detailValues,
  openSignedConsent
} = useConsentDetail();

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
