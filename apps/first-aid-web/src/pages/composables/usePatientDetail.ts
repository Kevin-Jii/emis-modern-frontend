import {computed, ref, type ComputedRef} from 'vue';
import {
  getFirstAidPatient,
  type FirstAidCenterType,
  type FirstAidPatientDetail,
  type FirstAidPatientRecord
} from '../../api/first-aid-patient-api';
import {apiErrorMessage, transitions, type PatientWorkspaceContext} from './patient-workspace-shared';

export type PatientDetailDeps = {
  apiContext: ComputedRef<PatientWorkspaceContext>;
  centerType: ComputedRef<FirstAidCenterType | null>;
};

export function usePatientDetail(deps: PatientDetailDeps) {
  const {apiContext, centerType} = deps;

  const detailOpen = ref(false);
  const detailLoading = ref(false);
  const detailError = ref('');
  const detail = ref<FirstAidPatientDetail | null>(null);
  const selectedEncounterId = ref(0);

  const selectedEncounter = computed(() => {
    const encounters = detail.value?.encounters || [];
    return encounters.find(item => item.encounterId === selectedEncounterId.value) || encounters[0] || null;
  });
  const selectedEvents = computed(() => (detail.value?.events || []).filter(event => event.encounterId === selectedEncounter.value?.encounterId));
  const availableTransitions = computed(() => selectedEncounter.value ? transitions[selectedEncounter.value.status] : []);

  async function loadDetail(patientId: number, encounterId?: number) {
    if (!centerType.value) return;
    detailLoading.value = true;
    detailError.value = '';
    try {
      detail.value = await getFirstAidPatient(apiContext.value, patientId, centerType.value);
      selectedEncounterId.value = encounterId || detail.value.encounters[0]?.encounterId || 0;
    } catch (error) {
      detail.value = null;
      detailError.value = apiErrorMessage(error, '查询患者详情失败');
    } finally {
      detailLoading.value = false;
    }
  }

  function openDetail(record: FirstAidPatientRecord) {
    detailOpen.value = true;
    selectedEncounterId.value = record.encounter.encounterId;
    void loadDetail(record.patient.patientId, record.encounter.encounterId);
  }

  function openTableRowDetail(row: unknown) {
    openDetail(row as FirstAidPatientRecord);
  }

  return {
    detailOpen,
    detailLoading,
    detailError,
    detail,
    selectedEncounterId,
    selectedEncounter,
    selectedEvents,
    availableTransitions,
    loadDetail,
    openDetail,
    openTableRowDetail
  };
}
