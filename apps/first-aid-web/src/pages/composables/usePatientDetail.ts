import {computed, ref, type ComputedRef} from 'vue';
import {
  getFirstAidPatient,
  listFirstAidEncounterEvents,
  type FirstAidCenterType,
  type FirstAidEncounterEvent,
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
  const timelineEvents = ref<FirstAidEncounterEvent[]>([]);
  const timelineLoading = ref(false);
  const timelineError = ref('');

  const selectedEncounter = computed(() => {
    const encounters = detail.value?.encounters || [];
    return encounters.find(item => item.encounterId === selectedEncounterId.value) || encounters[0] || null;
  });
  const selectedEvents = computed(() => timelineEvents.value);
  const availableTransitions = computed(() => selectedEncounter.value ? transitions[selectedEncounter.value.status] : []);

  async function loadTimeline(encounterId: number) {
    timelineLoading.value = true;
    timelineError.value = '';
    try {
      timelineEvents.value = await listFirstAidEncounterEvents(apiContext.value, encounterId);
    } catch (error) {
      timelineEvents.value = [];
      timelineError.value = apiErrorMessage(error, '查询就诊时间轴失败');
    } finally {
      timelineLoading.value = false;
    }
  }

  async function loadDetail(patientId: number, encounterId?: number) {
    if (!centerType.value) return;
    detailLoading.value = true;
    detailError.value = '';
    timelineError.value = '';
    timelineEvents.value = [];
    timelineLoading.value = true;
    try {
      detail.value = await getFirstAidPatient(apiContext.value, patientId, centerType.value);
      selectedEncounterId.value = encounterId || detail.value.encounters[0]?.encounterId || 0;
      detailLoading.value = false;
      if (selectedEncounterId.value) {
        await loadTimeline(selectedEncounterId.value);
      } else {
        timelineEvents.value = [];
        timelineLoading.value = false;
      }
    } catch (error) {
      detail.value = null;
      timelineEvents.value = [];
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
    timelineLoading,
    timelineError,
    availableTransitions,
    loadDetail,
    openDetail,
    openTableRowDetail
  };
}
