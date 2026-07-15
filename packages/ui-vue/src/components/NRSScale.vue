<script setup lang="ts">
import NrsScore from './NrsScore.vue';
defineOptions({name: 'NRSScale', inheritAttrs: false});
</script>
<template><NrsScore v-bind="$attrs" mode="scale" /></template>
