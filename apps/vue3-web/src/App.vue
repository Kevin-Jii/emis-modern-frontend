<script setup lang="ts">
import {ref} from 'vue';
import {AdminShell} from '@emis/ui-vue';

const selectedPath = ref('/');
const systemId = import.meta.env.VITE_EMIS_SYSTEM_ID || '';

function handleMenuSelected(detail: {path: string}) {
  selectedPath.value = detail.path;
}
</script>

<template>
  <main class="app-shell" :data-selected-path="selectedPath">
    <AdminShell :system-id="systemId" @menu-selected="handleMenuSelected" />
  </main>
</template>
