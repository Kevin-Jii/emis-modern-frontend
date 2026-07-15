<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {SearchPageConfig, SearchResult} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  inputValue?: string;
  items?: Record<string, unknown>[];
  isSearch?: boolean;
  isPagination?: boolean;
  rowKey?: string;
  labelField?: string;
  placeholder?: string;
  width?: string;
  opStatus?: boolean;
  readonly?: boolean;
  clearable?: boolean;
  pageConfig?: SearchPageConfig;
  elementTag?: 'emis-input-search' | 'emis-quick-search-table-list';
}>(), {
  inputValue: '',
  items: () => [],
  isSearch: false,
  isPagination: false,
  rowKey: 'id',
  labelField: '',
  placeholder: '请输入',
  width: '',
  opStatus: false,
  readonly: false,
  clearable: false,
  pageConfig: () => ({total: 0, pageNum: 1, pageSize: 30}),
  elementTag: 'emis-input-search'
});

const emit = defineEmits<{
  'update:inputValue': [value: string];
  input: [value: string];
  querySearch: [detail: {condition: string; config: SearchPageConfig; resolve: (response?: SearchResult) => void}];
  selectThisRow: [row: Record<string, unknown> | null];
}>();

type Element = HTMLElement & {
  inputValue: string;
  items: Record<string, unknown>[];
  isSearch: boolean;
  isPagination: boolean;
  rowKey: string;
  labelField: string;
  placeholder: string;
  width: string;
  opStatus: boolean;
  readonly: boolean;
  clearable: boolean;
  pageConfig: SearchPageConfig;
  setSearchResponse: (response?: SearchResult) => void;
  setItems: (items: Record<string, unknown>[], total?: number) => void;
  focusInput: () => void;
};
const element = ref<Element | null>(null);
const setProperties = () => {
  if (!element.value) return;
  element.value.inputValue = props.inputValue;
  element.value.items = props.items;
  element.value.isSearch = props.isSearch;
  element.value.isPagination = props.isPagination;
  element.value.rowKey = props.rowKey;
  element.value.labelField = props.labelField;
  element.value.placeholder = props.placeholder;
  element.value.width = props.width;
  element.value.opStatus = props.opStatus;
  element.value.readonly = props.readonly;
  element.value.clearable = props.clearable;
  element.value.pageConfig = props.pageConfig;
};
const handleInput = (event: Event) => {
  const value = (event as CustomEvent<{value: string}>).detail.value;
  emit('update:inputValue', value);
  emit('input', value);
};
const handleQuery = (event: Event) => emit('querySearch', (event as CustomEvent<{condition: string; config: SearchPageConfig; resolve: (response?: SearchResult) => void}>).detail);
const handleSelect = (event: Event) => emit('selectThisRow', (event as CustomEvent<{row: Record<string, unknown> | null}>).detail.row);

onMounted(() => {
  element.value?.addEventListener('emis-input-change', handleInput);
  element.value?.addEventListener('emis-query-search', handleQuery);
  element.value?.addEventListener('emis-select-row', handleSelect);
  setProperties();
});
watch(() => props.inputValue, setProperties);
watch(() => props.items, setProperties, {deep: true});
watch(() => props.pageConfig, setProperties, {deep: true});
watch(() => [props.isSearch, props.isPagination, props.rowKey, props.labelField, props.placeholder, props.width, props.opStatus, props.readonly, props.clearable], setProperties);
onBeforeUnmount(() => {
  element.value?.removeEventListener('emis-input-change', handleInput);
  element.value?.removeEventListener('emis-query-search', handleQuery);
  element.value?.removeEventListener('emis-select-row', handleSelect);
});

defineExpose({
  setSearchResponse: (response?: SearchResult) => element.value?.setSearchResponse(response),
  setItems: (items: Record<string, unknown>[], total?: number) => element.value?.setItems(items, total),
  focusInput: () => element.value?.focusInput()
});
</script>

<template>
  <component :is="props.elementTag" ref="element" />
</template>
