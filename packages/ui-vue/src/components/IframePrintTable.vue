<script setup lang="ts">
import {onMounted, ref, watch} from 'vue';
import type {PrintTableHead} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  title?: string;
  tableData?: Record<string, unknown>[];
  tableHead?: PrintTableHead[];
}>(), {title: '', tableData: () => [], tableHead: () => []});
type Element = HTMLElement & {title: string; tableData: Record<string, unknown>[]; tableHead: PrintTableHead[]};
const element = ref<Element | null>(null);
const setProperties = () => {
  if (!element.value) return;
  element.value.title = props.title;
  element.value.tableData = props.tableData;
  element.value.tableHead = props.tableHead;
};
onMounted(setProperties);
watch(() => props.title, setProperties);
watch(() => props.tableData, setProperties, {deep: true});
watch(() => props.tableHead, setProperties, {deep: true});
</script>

<template><emis-iframe-print-table ref="element" /></template>
