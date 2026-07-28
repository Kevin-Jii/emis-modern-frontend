<script setup lang="ts">
import {computed} from 'vue';
import {useRoute} from 'vue-router';
import NurseSchedulingPage from './NurseSchedulingPage.vue';
import OrganizationConfigPage from './OrganizationConfigPage.vue';
import PersonnelShiftMaintenancePage from './PersonnelShiftMaintenancePage.vue';
import PersonnelMaintainUnavailablePage from './PersonnelMaintainUnavailablePage.vue';
import {personnelMaintainPageContracts} from './personnel-maintain-contract';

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
  if (page?.key === 'maintain-scheduling') return NurseSchedulingPage;
  if (page?.key === 'maintain-shift-maintenance') return PersonnelShiftMaintenancePage;
  return PersonnelMaintainUnavailablePage;
});
</script>

<template>
  <component :is="currentComponent" v-bind="$attrs" />
</template>
