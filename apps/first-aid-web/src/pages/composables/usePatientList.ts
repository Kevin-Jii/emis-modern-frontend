import {reactive, ref, type ComputedRef} from 'vue';
import {
  FirstAidPatientApiError,
  listFirstAidPatients,
  type FirstAidCenterType,
  type FirstAidEncounterStatus,
  type FirstAidPatientPermissions,
  type FirstAidPatientRecord
} from '../../api/first-aid-patient-api';
import {apiErrorMessage, type PatientWorkspaceContext} from './patient-workspace-shared';

export type PatientListDeps = {
  apiContext: ComputedRef<PatientWorkspaceContext>;
  centerType: ComputedRef<FirstAidCenterType | null>;
};

export function usePatientList(deps: PatientListDeps) {
  const {apiContext, centerType} = deps;

  const loading = ref(false);
  const errorMessage = ref('');
  const permissionDenied = ref(false);
  const rows = ref<FirstAidPatientRecord[]>([]);
  const total = ref(0);
  const pageNum = ref(1);
  const pageSize = ref(20);
  const permissions = ref<FirstAidPatientPermissions>({canQuery: true, canCreate: false, canUpdate: false});
  const filters = reactive({keyword: '', status: '' as FirstAidEncounterStatus | ''});
  const dateRange = ref<[string, string] | []>([]);

  async function loadList() {
    if (!centerType.value) return;
    loading.value = true;
    errorMessage.value = '';
    permissionDenied.value = false;
    try {
      const result = await listFirstAidPatients(apiContext.value, {
        centerType: centerType.value,
        keyword: filters.keyword.trim() || undefined,
        status: filters.status || undefined,
        startTime: dateRange.value[0] || undefined,
        endTime: dateRange.value[1] || undefined,
        pageNum: pageNum.value,
        pageSize: pageSize.value
      });
      rows.value = result.rows;
      total.value = result.total;
      pageNum.value = result.pageNum;
      pageSize.value = result.pageSize;
      permissions.value = result.permissions;
    } catch (error) {
      rows.value = [];
      total.value = 0;
      if (error instanceof FirstAidPatientApiError && error.status === 403) {
        permissionDenied.value = true;
      } else {
        errorMessage.value = apiErrorMessage(error, '查询患者失败');
      }
    } finally {
      loading.value = false;
    }
  }

  function search() {
    pageNum.value = 1;
    void loadList();
  }

  function resetFilters() {
    filters.keyword = '';
    filters.status = '';
    dateRange.value = [];
    pageNum.value = 1;
    void loadList();
  }

  return {
    loading,
    errorMessage,
    permissionDenied,
    rows,
    total,
    pageNum,
    pageSize,
    permissions,
    filters,
    dateRange,
    loadList,
    search,
    resetFilters
  };
}
