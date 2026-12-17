import {ElMessage} from 'element-plus';
import {reactive, ref, type ComputedRef, type Ref} from 'vue';
import {
  EmergencyCoordinationApiError,
  transitionEmergencyRecord,
  type EmergencyRecord
} from '../../api/emergency-coordination-api';
import {
  emergencyStatusLabel,
  type EmergencyResource
} from '../../emergency/emergency-coordination';
import {
  apiErrorMessage,
  type EmergencyCoordinationContext
} from './emergency-coordination-shared';

export type EmergencyRecordTransitionDeps = {
  apiContext: ComputedRef<EmergencyCoordinationContext>;
  resource: ComputedRef<EmergencyResource>;
  selectedRecord: Ref<EmergencyRecord | null>;
  loadDetail: (recordId: number) => Promise<void>;
  refreshWorkspace: () => Promise<void>;
};

export function useEmergencyRecordTransition(deps: EmergencyRecordTransitionDeps) {
  const {apiContext, resource, selectedRecord, loadDetail, refreshWorkspace} = deps;

  const transitionOpen = ref(false);
  const transitionSaving = ref(false);
  const transitionForm = reactive({targetStatus: '', currentNode: '', note: ''});

  function openTransition(targetStatus: string) {
    if (!selectedRecord.value) return;
    transitionForm.targetStatus = targetStatus;
    transitionForm.currentNode = selectedRecord.value.currentNode || '';
    transitionForm.note = '';
    transitionOpen.value = true;
  }

  async function submitTransition() {
    const record = selectedRecord.value;
    if (!record || !transitionForm.targetStatus) return;
    transitionSaving.value = true;
    try {
      await transitionEmergencyRecord(apiContext.value, resource.value, record.recordId, {
        targetStatus: transitionForm.targetStatus,
        currentNode: transitionForm.currentNode.trim(),
        note: transitionForm.note.trim(),
        details: {},
        version: record.version
      });
      transitionOpen.value = false;
      ElMessage.success(`状态已更新为“${emergencyStatusLabel(transitionForm.targetStatus)}”`);
      await Promise.all([loadDetail(record.recordId), refreshWorkspace()]);
    } catch (error) {
      if (error instanceof EmergencyCoordinationApiError && error.status === 409) {
        ElMessage.warning('记录已被其他人员更新，已刷新最新状态');
        transitionOpen.value = false;
        await loadDetail(record.recordId);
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
