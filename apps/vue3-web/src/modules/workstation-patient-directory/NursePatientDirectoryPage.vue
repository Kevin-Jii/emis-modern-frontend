<script setup lang="ts">
import {useRoute, useRouter} from 'vue-router';
import type {AuthUser} from '@emis/shared-store';
import {
  WorkstationPatientDirectory,
  type WorkstationPatientDirectoryActionKey,
  type WorkstationPatientDirectoryRow
} from '@emis/ui-vue';
import PatientDetailDrawer from '../patient-detail/PatientDetailDrawer.vue';
import {nursingSheetNavigation} from '../menu-manage-nursing/nursing-sheet-navigation';
import {useWorkstationPatientDetail} from './useWorkstationPatientDetail';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};

defineProps<Props>();
const route = useRoute();
const router = useRouter();
const {
  detailOpen,
  selectedEmgSeq,
  selectedPatientName,
  selectedPatientVersion,
  selectedGreenChannel,
  openPatientDetail
} = useWorkstationPatientDetail();

function handleAction(request: {
  action: WorkstationPatientDirectoryActionKey;
  patient: WorkstationPatientDirectoryRow;
}) {
  if (request.action === 'patient-overview') {
    openPatientDetail(request.patient);
    return;
  }
  if (request.action !== 'nursing-management') return;
  const nursingRecordsPath = nursingSheetNavigation.find(item => item.key === 'nursing-records')?.path;
  if (!nursingRecordsPath || !request.patient.emgSeq) return;
  void router.push({
    path: nursingRecordsPath,
    query: {
      ...route.query,
      emgSeq: String(request.patient.emgSeq),
      patientName: request.patient.cstNam || undefined,
      vstCad: request.patient.vstCad || undefined
    }
  });
}
</script>

<template>
  <section class="patient-directory-page">
    <WorkstationPatientDirectory
      role="nurse"
      :project-id="projectId"
      :api-base-url="apiBaseUrl"
      :access-token="accessToken"
      :hospital-code="user?.hospitalCode"
      @action="handleAction"
    />
    <PatientDetailDrawer
      v-model="detailOpen"
      :project-id="projectId"
      :api-base-url="apiBaseUrl"
      :access-token="accessToken"
      :emg-seq="selectedEmgSeq"
      :patient-name="selectedPatientName"
      :patient-version="selectedPatientVersion"
      :green-channel="selectedGreenChannel"
      :user="user"
    />
  </section>
</template>

<style scoped>
.patient-directory-page { height: 100%; min-width: 0; min-height: 0; overflow: hidden; }
</style>
