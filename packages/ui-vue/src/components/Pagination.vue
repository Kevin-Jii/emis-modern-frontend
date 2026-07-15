<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {PaginationConfig} from '@emis/ui-wc';
import '@emis/ui-wc';

export type PaginationModel = PaginationConfig;

const props = withDefaults(defineProps<{
  modelValue?: PaginationModel;
  pageConfig?: PaginationModel;
  layout?: string;
  pagerCount?: number;
  pageSizes?: number[];
  small?: boolean;
  background?: boolean;
  hideWhenEmpty?: boolean;
}>(), {
  modelValue: () => ({total: 0, currentPage: 1, pageSize: 15}),
  layout: 'total, sizes, prev, pager, next, jumper',
  pagerCount: 7,
  pageSizes: () => [15, 30, 60, 100],
  small: false,
  background: true,
  hideWhenEmpty: false
});

const emit = defineEmits<{
  'update:modelValue': [value: PaginationModel];
  'update:pageConfig': [value: PaginationModel];
  turningPage: [page: number];
  turningSize: [size: number];
}>();

type Element = HTMLElement & {
  pageConfig: PaginationModel;
  pageSizes: number[];
  pagerCount: number;
  layout: string;
  small: boolean;
  background: boolean;
  hideWhenEmpty: boolean;
};
const element = ref<Element | null>(null);
const activeConfig = () => props.pageConfig ?? props.modelValue ?? {total: 0, currentPage: 1, pageSize: 15};
const setProperties = () => {
  if (!element.value) return;
  element.value.pageConfig = activeConfig();
  element.value.pageSizes = props.pageSizes;
  element.value.pagerCount = props.pagerCount;
  element.value.layout = props.layout;
  element.value.small = props.small;
  element.value.background = props.background;
  element.value.hideWhenEmpty = props.hideWhenEmpty;
};
const handleChange = (event: Event) => {
  const detail = (event as CustomEvent<{pageConfig: PaginationModel; reason: 'page' | 'size'}>).detail;
  emit('update:modelValue', detail.pageConfig);
  if (props.pageConfig) emit('update:pageConfig', detail.pageConfig);
  if (detail.reason === 'page') emit('turningPage', detail.pageConfig.currentPage ?? detail.pageConfig.pageNum ?? 1);
  else emit('turningSize', detail.pageConfig.pageSize);
};
onMounted(() => {
  element.value?.addEventListener('emis-pagination-change', handleChange);
  setProperties();
});
watch(() => props.modelValue, setProperties, {deep: true});
watch(() => props.pageConfig, setProperties, {deep: true});
watch(() => [props.pageSizes, props.pagerCount, props.layout, props.small, props.background, props.hideWhenEmpty], setProperties, {deep: true});
onBeforeUnmount(() => element.value?.removeEventListener('emis-pagination-change', handleChange));
</script>

<template>
  <emis-pagination ref="element" />
</template>
