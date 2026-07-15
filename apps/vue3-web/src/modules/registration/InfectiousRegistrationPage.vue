<script setup lang="ts">
import TriageRegistrationPage from './TriageRegistrationPage.vue';
import type {AuthUser} from '@emis/shared-store';

defineOptions({name: 'InfectiousRegistrationPage'});
defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null}>();
</script>

<template><TriageRegistrationPage v-bind="$props" mode="infectious" /></template>
