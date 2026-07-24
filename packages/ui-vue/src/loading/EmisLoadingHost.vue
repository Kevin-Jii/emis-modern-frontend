<script setup lang="ts">
import EmisLoadingOverlay from './EmisLoadingOverlay.vue';
import {useEmisLoading} from './loading-context';

const loading = useEmisLoading();
</script>

<template>
  <Teleport to="body">
    <EmisLoadingOverlay mode="global" :service="loading" />
  </Teleport>
</template>
