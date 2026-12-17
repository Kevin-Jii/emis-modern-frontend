import {reactive, ref, type ComputedRef} from 'vue';
import {ElMessage} from 'element-plus';
import {
  FirstAidPatientApiError,
  transitionFirstAidEncounter,
  type FirstAidEncounter,
  type FirstAidEncounterStatus
} from '../../api/first-aid-patient-api';
import {apiErrorMessage, statusLabel, type PatientWorkspaceContext} from './patient-workspace-shared';

export type PatientTransitionDeps = {
  apiContext: ComputedRef<PatientWorkspaceContext>;
  selectedEncounter: ComputedRef<FirstAidEncounter | null>;
  loadList: () => Promise<void>;
  loadDetail: (patientId: number, encounterId?: number) => Promise<void>;
};

export function usePatientTransition(deps: PatientTransitionDeps) {
  const {apiContext, selectedEncounter, loadList, loadDetail} = deps;

  const transitionOpen = ref(false);
  const transitionSaving = ref(false);
  const transitionForm = reactive({targetStatus: '' as FirstAidEncounterStatus | '', note: ''});

  function openTransition(targetStatus: FirstAidEncounterStatus) {
    transitionForm.targetStatus = targetStatus;
    transitionForm.note = '';
    transitionOpen.value = true;
  }

  async function submitTransition() {
    const encounter = selectedEncounter.value;
    if (!encounter || !transitionForm.targetStatus) return;
    transitionSaving.value = true;
    try {
      await transitionFirstAidEncounter(apiContext.value, encounter.encounterId, {
        targetStatus: transitionForm.targetStatus,
        note: transitionForm.note.trim(),
        version: encounter.version
      });
      transitionOpen.value = false;
      ElMessage.success(`状态已更新为“${statusLabel(transitionForm.targetStatus)}”`);
      await Promise.all([loadList(), loadDetail(encounter.patientId, encounter.encounterId)]);
    } catch (error) {
      if (error instanceof FirstAidPatientApiError && error.status === 409) {
        transitionOpen.value = false;
        ElMessage.warning('就诊状态已变化，已加载最新数据');
        await Promise.all([loadList(), loadDetail(encounter.patientId, encounter.encounterId)]);
      } else {
        ElMessage.error(apiErrorMessage(error, '状态流转失败'));
      }
    } finally {
      transitionSaving.value = false;
    }
  }

  return {
    transitionOpen,
    transitionSaving,
    transitionForm,
    openTransition,
    submitTransition
  };
}
