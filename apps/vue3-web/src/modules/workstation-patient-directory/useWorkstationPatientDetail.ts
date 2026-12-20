import {ref} from 'vue';
import type {WorkstationPatientDirectoryRow} from '@emis/ui-vue';
import {patientGreenChannelFlag, patientListVersion} from '../patient-detail/patient-detail-write-api';

/** 护士/医生工作站共用的患者详情抽屉状态。 */
export function useWorkstationPatientDetail() {
  const detailOpen = ref(false);
  const selectedEmgSeq = ref<string | number>('');
  const selectedPatientName = ref('');
  const selectedPatientVersion = ref(0);
  const selectedGreenChannel = ref('');

  function openPatientDetail(patient: WorkstationPatientDirectoryRow) {
    if (!patient.emgSeq) return;
    selectedEmgSeq.value = patient.emgSeq;
    selectedPatientName.value = String(patient.cstNam || '');
    selectedPatientVersion.value = patientListVersion(patient);
    selectedGreenChannel.value = patientGreenChannelFlag(patient);
    detailOpen.value = true;
  }

  return {
    detailOpen,
    selectedEmgSeq,
    selectedPatientName,
    selectedPatientVersion,
    selectedGreenChannel,
    openPatientDetail
  };
}
