import {computed, reactive, ref, type ComputedRef} from 'vue';
import {
  EmergencyCoordinationApiError,
  getEmergencySummary,
  listEmergencyRecords,
  type EmergencyPermissions,
  type EmergencyRecord,
  type EmergencySummaryItem
} from '../../api/emergency-coordination-api';
import type {EmergencyResource} from '../../emergency/emergency-coordination';
import {
  apiErrorMessage,
  defaultEmergencyPermissions,
  type EmergencyCoordinationContext
} from './emergency-coordination-shared';

export type EmergencyRecordListDeps = {
  apiContext: ComputedRef<EmergencyCoordinationContext>;
  resource: ComputedRef<EmergencyResource>;
};

export function useEmergencyRecordList(deps: EmergencyRecordListDeps) {
  const {apiContext, resource} = deps;

  const loading = ref(false);
  const summaryLoading = ref(false);
  const errorMessage = ref('');
  const permissionDenied = ref(false);
  const rows = ref<EmergencyRecord[]>([]);
  const total = ref(0);
  const pageNum = ref(1);
  const pageSize = ref(20);
  const permissions = ref<EmergencyPermissions>({...defaultEmergencyPermissions});
  const summary = ref<EmergencySummaryItem[]>([]);

  const filters = reactive({keyword: '', status: '', priority: undefined as number | undefined});

  const summaryByKind = computed(() => {
    const result = new Map<string, {count: number; overdue: number}>();
    summary.value.forEach(item => {
      const current = result.get(item.kind) || {count: 0, overdue: 0};
      current.count += Number(item.count || 0);
      current.overdue += Number(item.overdue || 0);
      result.set(item.kind, current);
    });
    return result;
  });

  async function loadList() {
    loading.value = true;
    errorMessage.value = '';
    permissionDenied.value = false;
    try {
      const data = await listEmergencyRecords(apiContext.value, resource.value, {
        keyword: filters.keyword.trim() || undefined,
        status: filters.status || undefined,
        priority: filters.priority,
        pageNum: pageNum.value,
        pageSize: pageSize.value
      });
      rows.value = data.rows;
      total.value = data.total;
      pageNum.value = data.pageNum;
      pageSize.value = data.pageSize;
      permissions.value = data.permissions;
    } catch (error) {
      rows.value = [];
      total.value = 0;
      if (error instanceof EmergencyCoordinationApiError && error.status === 403) {
        permissionDenied.value = true;
      } else {
        errorMessage.value = apiErrorMessage(error, '急诊协同记录加载失败');
      }
    } finally {
      loading.value = false;
    }
  }

  async function loadSummary() {
    summaryLoading.value = true;
    try {
      summary.value = await getEmergencySummary(apiContext.value);
    } catch {
      summary.value = [];
    } finally {
      summaryLoading.value = false;
    }
  }

  async function refreshWorkspace() {
    await Promise.all([loadList(), loadSummary()]);
  }

  function submitFilters() {
    pageNum.value = 1;
    void loadList();
  }

  function resetFilters() {
    filters.keyword = '';
    filters.status = '';
    filters.priority = undefined;
    pageNum.value = 1;
    void loadList();
  }

  function changePage(nextPage: number) {
    pageNum.value = nextPage;
    void loadList();
  }

  function changePageSize(nextSize: number) {
    pageSize.value = nextSize;
    pageNum.value = 1;
    void loadList();
  }

  return {
    loading,
    summaryLoading,
    errorMessage,
    permissionDenied,
    rows,
    total,
    pageNum,
    pageSize,
    permissions,
    filters,
    summaryByKind,
    loadList,
    refreshWorkspace,
    submitFilters,
    resetFilters,
    changePage,
    changePageSize
  };
}
