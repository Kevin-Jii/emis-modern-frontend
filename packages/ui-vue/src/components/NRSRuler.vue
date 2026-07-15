<script setup lang="ts">
import NrsScore from './NrsScore.vue';
defineOptions({name: 'NRSRuler', inheritAttrs: false});
</script>
<template><NrsScore v-bind="$attrs" mode="ruler" /></template>
