<script setup lang="ts">
import NrsScore from './NrsScore.vue';
defineOptions({name: 'NRSFacial', inheritAttrs: false});
</script>
<template><NrsScore v-bind="$attrs" mode="facial" /></template>
