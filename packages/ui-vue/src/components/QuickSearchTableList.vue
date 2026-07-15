<script setup lang="ts">
import InputSearch from './InputSearch.vue';

defineOptions({name: 'QuickSearchTableList', inheritAttrs: false});
</script>

<template>
  <InputSearch v-bind="$attrs" element-tag="emis-quick-search-table-list" />
</template>
