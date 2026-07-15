<script setup lang="ts">
import NrsScore from './NrsScore.vue';
defineOptions({name: 'NRSCritically', inheritAttrs: false});
</script>
<template><NrsScore v-bind="$attrs" mode="table" /></template>
