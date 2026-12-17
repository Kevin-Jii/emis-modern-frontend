import {ref, type ComputedRef} from 'vue';
import {
  clinicalActionError,
  listConsents,
  listConsentTemplates,
  type ConsentSignature,
  type ConsentTemplate
} from '../../api/clinical-api';
import {
  listAllCustomers,
  type AestheticApiContext,
  type AestheticCustomer,
  type AestheticPermissions
} from '../../api/aesthetic-api';
import {useRequestState} from '../../composables/request-state';

export interface UseConsentListDeps {
  apiContext: ComputedRef<AestheticApiContext>;
}

export function useConsentList(deps: UseConsentListDeps) {

  const {apiContext} = deps;

  const activeTab = ref<'templates' | 'signed'>('templates');
  const templates = ref<ConsentTemplate[]>([]);
  const consents = ref<ConsentSignature[]>([]);
  const customers = ref<AestheticCustomer[]>([]);
  const templateTotal = ref(0);
  const consentTotal = ref(0);
  const templatePage = ref(1);
  const consentPage = ref(1);
  const pageSize = ref(20);
  const templatePermissions = ref<AestheticPermissions | null>(null);
  const consentPermissions = ref<AestheticPermissions | null>(null);
  const keyword = ref('');
  const actionError = ref('');
  const actionConflict = ref(false);
  const {isLoading, isForbidden, accessError, begin, fail, finish} = useRequestState();

  function customerName(customerId: number) {
    return customers.value.find(customer => customer.customerId === customerId)?.fullName || `客户 #${customerId}`;
  }

  function consentTemplateName(consentTemplateId: number) {
    return templates.value.find(template => template.consentTemplateId === consentTemplateId)?.templateName || `模板 #${consentTemplateId}`;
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

  return {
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
  };

}
