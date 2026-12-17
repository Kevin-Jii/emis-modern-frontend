import {computed, onMounted, ref, watch, type ComputedRef} from 'vue';
import {
  PersonnelMaintainApiError,
  type PersonnelMaintainApiContext,
  type PersonnelPermissions
} from '../personnel-maintain-api';
import {listPersonnelShifts, type PersonnelShift} from '../personnel-shift-maintenance-api';
import {
  shiftErrorText,
  type PersonnelShiftMaintenancePageProps
} from './personnel-shift-shared';

export function usePersonnelShiftList(
  props: PersonnelShiftMaintenancePageProps,
  context: ComputedRef<PersonnelMaintainApiContext>
) {
  const shifts = ref<PersonnelShift[]>([]);
  const orderRows = ref<PersonnelShift[]>([]);
  const total = ref(0);
  const activeCount = ref(0);
  const disabledCount = ref(0);
  const pageNum = ref(1);
  const pageSize = ref(20);
  const keyword = ref('');
  const statusFilter = ref<'' | '1' | '0'>('');
  const permissions = ref<PersonnelPermissions>({query: false, create: false, update: false, delete: false});
  const isLoading = ref(false);
  const errorMessage = ref('');
  const errorStatus = ref(0);

  const canCreate = computed(() => permissions.value.create);

  const canUpdate = computed(() => permissions.value.update);

  const canDelete = computed(() => permissions.value.delete);

  const permissionDenied = computed(() => errorStatus.value === 403 || (!isLoading.value && !errorMessage.value && !permissions.value.query));

  const hasFilters = computed(() => Boolean(keyword.value.trim() || statusFilter.value));

  function queryUseFlag(): 0 | 1 | undefined {
    if (statusFilter.value === '1') return 1;
    if (statusFilter.value === '0') return 0;
    return undefined;
  }

  async function loadShifts() {
    if (!props.projectId) {
      shifts.value = [];
      orderRows.value = [];
      total.value = 0;
      errorStatus.value = 400;
      errorMessage.value = '未获取项目上下文，页面不会发起班次维护请求';
      return;
    }

    isLoading.value = true;
    errorMessage.value = '';
    errorStatus.value = 0;
    const requests = await Promise.allSettled([
      listPersonnelShifts(context.value, {
        banciName: keyword.value.trim() || undefined,
        useflag: queryUseFlag(),
        pageNum: pageNum.value,
        pageSize: pageSize.value
      }),
      listPersonnelShifts(context.value, {useflag: 1, pageNum: 1, pageSize: 1}),
      listPersonnelShifts(context.value, {useflag: 0, pageNum: 1, pageSize: 1}),
      listPersonnelShifts(context.value, {pageNum: 1, pageSize: 200})
    ]);

    try {
      const main = requests[0];
      if (!main || main.status === 'rejected') throw main?.reason || new Error('班次列表加载失败');
      shifts.value = main.value.rows;
      total.value = main.value.total;
      pageNum.value = main.value.pageNum;
      pageSize.value = main.value.pageSize;
      permissions.value = main.value.permissions;

      const enabledResult = requests[1];
      const disabledResult = requests[2];
      const orderResult = requests[3];
      activeCount.value = enabledResult?.status === 'fulfilled'
        ? enabledResult.value.total
        : shifts.value.filter(shift => shift.useflag === 1).length;
      disabledCount.value = disabledResult?.status === 'fulfilled'
        ? disabledResult.value.total
        : shifts.value.filter(shift => shift.useflag === 0).length;
      orderRows.value = orderResult?.status === 'fulfilled'
        ? [...orderResult.value.rows].sort((left, right) => left.sortNum - right.sortNum)
        : [...shifts.value].sort((left, right) => left.sortNum - right.sortNum);
    } catch (error) {
      shifts.value = [];
      orderRows.value = [];
      total.value = 0;
      activeCount.value = 0;
      disabledCount.value = 0;
      permissions.value = {query: false, create: false, update: false, delete: false};
      errorStatus.value = error instanceof PersonnelMaintainApiError ? error.status : 0;
      errorMessage.value = shiftErrorText(error, '班次列表加载失败');
    } finally {
      isLoading.value = false;
    }
  }

  function searchShifts() {
    pageNum.value = 1;
    void loadShifts();
  }

  function resetFilters() {
    keyword.value = '';
    statusFilter.value = '';
    searchShifts();
  }

  function handlePageChange(value: number) {
    pageNum.value = value;
    void loadShifts();
  }

  function handlePageSizeChange(value: number) {
    pageSize.value = value;
    pageNum.value = 1;
    void loadShifts();
  }

  watch(() => [props.projectId, props.accessToken], () => {
    pageNum.value = 1;
    shifts.value = [];
    void loadShifts();
  });
  onMounted(() => void loadShifts());

  return {
    shifts,
    orderRows,
    total,
    activeCount,
    disabledCount,
    pageNum,
    pageSize,
    keyword,
    statusFilter,
    permissions,
    isLoading,
    errorMessage,
    errorStatus,
    canCreate,
    canUpdate,
    canDelete,
    permissionDenied,
    hasFilters,
    loadShifts,
    searchShifts,
    resetFilters,
    handlePageChange,
    handlePageSizeChange
  };
}
