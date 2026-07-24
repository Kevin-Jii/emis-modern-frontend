<script setup lang="ts">
import {useRoute, useRouter} from 'vue-router';
import type {AuthUser} from '@emis/shared-store';
import {
  WorkstationPatientDirectory,
  type WorkstationPatientDirectoryActionKey,
  type WorkstationPatientDirectoryRow
} from '@emis/ui-vue';
import {nursingSheetNavigation} from '../menu-manage-nursing/nursing-sheet-navigation';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};

defineProps<Props>();
const route = useRoute();
const router = useRouter();

function handleAction(request: {
  action: WorkstationPatientDirectoryActionKey;
  patient: WorkstationPatientDirectoryRow;
}) {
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
  </section>
</template>

<style scoped>
.patient-directory-page { height: 100%; min-width: 0; min-height: 0; overflow: hidden; }
</style>
