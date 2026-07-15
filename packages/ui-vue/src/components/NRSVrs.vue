<script setup lang="ts">
import NrsScore from './NrsScore.vue';
defineOptions({name: 'NRSVrs', inheritAttrs: false});
</script>
<template><NrsScore v-bind="$attrs" mode="vrs" /></template>
