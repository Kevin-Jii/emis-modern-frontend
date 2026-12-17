import {computed, nextTick, reactive, ref, type ComputedRef, type Ref} from 'vue';
import {ElMessage} from 'element-plus';
import type {
  createRemoteDynamicFormRepository,
  DynamicFormDefinition,
  DynamicFormValues
} from '@emis/dynamic-form-vue';
import {
  clinicalActionError,
  createConsentTemplate,
  listAllConsentTemplates,
  listAllTreatmentRecords,
  sha256Text,
  signConsent,
  type ConsentTemplate,
  type TreatmentRecord
} from '../../api/clinical-api';
import {
  listAllCustomers,
  type AestheticApiContext,
  type AestheticCustomer,
  type AestheticPermissions
} from '../../api/aesthetic-api';
import {canonicalJson, resolvePublishedConsentForms, type PublishedConsentForm} from '../../consent-dynamic-form';
import {isSelectedId} from '../../form-selection';
import type SignaturePad from '../../components/SignaturePad.vue';
import type {ConsentSignDraft} from './consent-shared';

export interface UseConsentSigningDeps {
  apiContext: ComputedRef<AestheticApiContext>;
  formRepository: ComputedRef<ReturnType<typeof createRemoteDynamicFormRepository>>;
  customers: Ref<AestheticCustomer[]>;
  templatePermissions: Ref<AestheticPermissions | null>;
  consentPermissions: Ref<AestheticPermissions | null>;
  activeTab: Ref<'templates' | 'signed'>;
  signaturePad: Ref<InstanceType<typeof SignaturePad> | null>;
  loadConsents: () => Promise<void>;
  clearActionError: () => void;
  setActionError: (error: unknown, fallback: string) => void;
}

export function useConsentSigning(deps: UseConsentSigningDeps) {

  const {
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
  } = deps;

  const treatmentRecords = ref<TreatmentRecord[]>([]);
  const publishedForms = ref<PublishedConsentForm[]>([]);
  const signDrawerOpen = ref(false);
  const selectedDynamicFormId = ref('');
  const confirmedFormData = ref<DynamicFormValues | null>(null);
  const editorInitialValues = ref<DynamicFormValues>({});
  const editorRevision = ref(0);
  const hasSignature = ref(false);
  const hasReadContent = ref(false);
  const isSigning = ref(false);
  const signOptionsLoading = ref(false);
  const dynamicFormsLoading = ref(false);
  const dynamicFormsError = ref('');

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

  return {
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
  };

}
