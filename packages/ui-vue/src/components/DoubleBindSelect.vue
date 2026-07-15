<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {DoubleBindData, LegacyOption, LegacyValue} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  selectData?: DoubleBindData;
  options?: LegacyOption[];
  clearable?: boolean;
  disabled?: boolean | string;
  filterable?: boolean;
  placeholder?: string;
  labelField?: string;
  valueField?: string;
}>(), {
  selectData: () => ({}),
  options: () => [],
  clearable: false,
  disabled: false,
  filterable: false,
  placeholder: '请输入',
  labelField: 'info',
  valueField: 'infocode'
});

const emit = defineEmits<{
  'update:selectData': [value: DoubleBindData];
  input: [value: DoubleBindData];
  select: [value: LegacyValue];
  change: [detail: {value: LegacyValue; data: DoubleBindData; option?: LegacyOption}];
}>();

type Element = HTMLElement & {
  selectData: DoubleBindData;
  options: LegacyOption[];
  clearable: boolean;
  disabled: boolean;
  filterable: boolean;
  placeholder: string;
  labelField: string;
  valueField: string;
};

const element = ref<Element | null>(null);
const setProperties = () => {
  if (!element.value) return;
  element.value.selectData = props.selectData;
  element.value.options = props.options;
  element.value.clearable = props.clearable;
  element.value.disabled = Boolean(props.disabled);
  element.value.filterable = props.filterable;
  element.value.placeholder = props.placeholder;
  element.value.labelField = props.labelField;
  element.value.valueField = props.valueField;
};

const handleChange = (event: Event) => {
  const detail = (event as CustomEvent<{value: LegacyValue; data: DoubleBindData; option?: LegacyOption}>).detail;
  emit('update:selectData', detail.data);
  emit('input', detail.data);
  emit('select', detail.value);
  emit('change', detail);
};

onMounted(() => {
  element.value?.addEventListener('emis-select-change', handleChange);
  setProperties();
});
watch(() => props.selectData, setProperties, {deep: true});
watch(() => props.options, setProperties, {deep: true});
watch(() => [props.clearable, props.disabled, props.filterable, props.placeholder, props.labelField, props.valueField], setProperties);
onBeforeUnmount(() => element.value?.removeEventListener('emis-select-change', handleChange));
</script>

<template>
  <emis-double-bind-select ref="element" />
</template>
