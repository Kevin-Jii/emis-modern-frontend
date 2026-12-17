import {computed, reactive, ref, type ComputedRef, type Ref} from 'vue';
import type {PaginationModel} from '@emis/ui-vue';
import {
  listObservationPatients,
  listWaitingPatients,
  type ObservationPatient,
  type ObservationPatientQuery,
  type ObservationRoomApiContext
} from '../observation-room-api';
import {createDefaultPatientQuery, errorText, type Section} from './observation-room-shared';

export function useObservationPatients(
  apiContext: ComputedRef<ObservationRoomApiContext>,
  section: Ref<Section>
) {
  const patientRows = ref<ObservationPatient[]>([]);
  const patientTotal = ref(0);
  const patientError = ref('');
  const isLoadingPatients = ref(false);
  const requestSequence = ref(0);

  const patientQuery = reactive<ObservationPatientQuery>(createDefaultPatientQuery());

  const pageConfig = computed<PaginationModel>({
    get: () => ({total: patientTotal.value, currentPage: patientQuery.pageNum, pageSize: patientQuery.pageSize}),
    set: value => {
      patientQuery.pageNum = value.currentPage ?? value.pageNum ?? 1;
      patientQuery.pageSize = value.pageSize;
    }
  });

  const dateRange = computed(() => [patientQuery.startTime || '', patientQuery.endTime || '']);

  function queryPatients() {
    patientQuery.pageNum = 1;
    void loadPatients();
  }

  function resetPatientQuery() {
    // 留观患者和待分配患者均默认查询留观类型；用户仍可切换为留抢或全部。
    Object.assign(patientQuery, createDefaultPatientQuery());
    void loadPatients();
  }

  function updateDateRange(value: string | string[] | null) {
    const range = Array.isArray(value) ? value : [];
    patientQuery.startTime = range[0] || '';
    patientQuery.endTime = range[1] || '';
  }

  async function loadPatients() {
    const sequence = ++requestSequence.value;
    isLoadingPatients.value = true;
    patientError.value = '';
    try {
      const result = section.value === 'waiting'
        ? await listWaitingPatients(apiContext.value, patientQuery)
        : await listObservationPatients(apiContext.value, patientQuery);
      if (sequence !== requestSequence.value) return;
      patientRows.value = result.rows;
      patientTotal.value = result.total;
    } catch (error) {
      if (sequence !== requestSequence.value) return;
      patientRows.value = [];
      patientTotal.value = 0;
      patientError.value = errorText(error, '患者接口请求失败');
    } finally {
      if (sequence === requestSequence.value) isLoadingPatients.value = false;
    }
  }

  function changePage(page: number) {
    patientQuery.pageNum = page;
    void loadPatients();
  }

  function changePageSize(size: number) {
    patientQuery.pageSize = size;
    patientQuery.pageNum = 1;
    void loadPatients();
  }

  return {
    patientRows, patientTotal, patientError, isLoadingPatients, patientQuery, pageConfig,
    dateRange, queryPatients, resetPatientQuery, updateDateRange, loadPatients, changePage,
    changePageSize
  };
}
