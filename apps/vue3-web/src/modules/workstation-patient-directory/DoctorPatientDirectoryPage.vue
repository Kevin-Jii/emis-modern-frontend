<script setup lang="ts">
import {useRoute, useRouter} from 'vue-router';
import type {AuthUser} from '@emis/shared-store';
import {
  WorkstationPatientDirectory,
  type WorkstationPatientDirectoryActionKey,
  type WorkstationPatientDirectoryRow
} from '@emis/ui-vue';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};

defineProps<Props>();
const route = useRoute();
const router = useRouter();
const nursingRecordsPath = '/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet';

function handleAction(request: {
  action: WorkstationPatientDirectoryActionKey;
  patient: WorkstationPatientDirectoryRow;
}) {
  const patient = request.patient;
  if (request.action === 'order-entry') {
    if (!patient.emgSeq) return;
    const href = router.resolve({
      path: '/doctor/order-entry',
      query: {
        ...route.query,
        emgSeq: String(patient.emgSeq),
        patientId: patient.patientId === undefined ? undefined : String(patient.patientId),
        patientName: patient.cstNam || undefined,
        vstCad: patient.vstCad || undefined,
        returnTo: route.path
      }
    }).href;
    window.open(href, '_blank', 'noopener,noreferrer');
    return;
  }
  if (request.action === 'nursing-management') {
    if (!patient.emgSeq) return;
    void router.push({
      path: nursingRecordsPath,
      query: {
        ...route.query,
        emgSeq: String(patient.emgSeq),
        patientName: patient.cstNam || undefined,
        vstCad: patient.vstCad || undefined
      }
    });
    return;
  }
  if (request.action !== 'document-management') return;
  void router.push({
    path: '/documents/records',
    query: {
      ...route.query,
      mode: 'edit',
      emgSeq: patient.emgSeq === undefined ? undefined : String(patient.emgSeq),
      patientId: patient.patientId === undefined ? undefined : String(patient.patientId),
      patientName: patient.cstNam || undefined,
      vstCad: patient.vstCad || undefined
    }
  });
}
</script>

<template>
  <section class="patient-directory-page">
    <WorkstationPatientDirectory
      role="doctor"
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
