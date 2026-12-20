<script setup lang="ts">
import {computed} from 'vue';
import {useRoute} from 'vue-router';
import DoctorHandoverPage from './DoctorHandoverPage.vue';
import NurseSchedulingPage from './NurseSchedulingPage.vue';
import NurseShiftChangePage from './NurseShiftChangePage.vue';
import OrganizationConfigPage from './OrganizationConfigPage.vue';
import PersonnelMeetingHandoverPage from './PersonnelMeetingHandoverPage.vue';
import PersonnelShiftMaintenancePage from './PersonnelShiftMaintenancePage.vue';
import PersonnelMaintainBlockedPage from './PersonnelMaintainBlockedPage.vue';
import PersonnelMaintainUnavailablePage from './PersonnelMaintainUnavailablePage.vue';
import ShiftDocumentChangePage from './ShiftDocumentChangePage.vue';
import {personnelMaintainBlockedPage, personnelMaintainPageContracts} from './personnel-maintain-contract';

const route = useRoute();
const currentComponent = computed(() => {
  const normalizedPath = route.path.replace(/\/+$/, '') || '/';
  const page = personnelMaintainPageContracts.find(candidate => (
    candidate.routePath === normalizedPath
    || `/${candidate.componentPath}` === normalizedPath
    || `/src/${candidate.componentPath}` === normalizedPath
    || candidate.legacyRouteName === normalizedPath.slice(1)
  ));
  if (page?.key === 'maintain-basic-info') return OrganizationConfigPage;
  if (page?.key === 'maintain-doctor-handover') return DoctorHandoverPage;
  if (page?.key === 'maintain-meeting-handover') return PersonnelMeetingHandoverPage;
  if (page?.key === 'maintain-scheduling') return NurseSchedulingPage;
  if (page?.key === 'maintain-shift-change') return NurseShiftChangePage;
  if (page?.key === 'maintain-shift-docchange') return ShiftDocumentChangePage;
  if (page?.key === 'maintain-shift-maintenance') return PersonnelShiftMaintenancePage;
  if (page && personnelMaintainBlockedPage(page.key)) return PersonnelMaintainBlockedPage;
  return PersonnelMaintainUnavailablePage;
});
</script>

<template>
  <component :is="currentComponent" v-bind="$attrs" />
</template>
