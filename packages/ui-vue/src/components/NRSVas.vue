<script setup lang="ts">
import NrsScore from './NrsScore.vue';
defineOptions({name: 'NRSVas', inheritAttrs: false});
</script>
<template><NrsScore v-bind="$attrs" mode="vas" /></template>
