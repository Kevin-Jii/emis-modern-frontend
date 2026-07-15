<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {DoubleBindData, LegacyOption, LegacyValue} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  boxData?: DoubleBindData;
  options?: LegacyOption[];
  disabled?: boolean | string;
  inputValue?: (string | number)[];
}>(), {
  boxData: () => ({}),
  options: () => [],
  disabled: false,
  inputValue: () => []
});

const emit = defineEmits<{
  'update:boxData': [value: DoubleBindData];
  input: [value: DoubleBindData];
  inputDes: [value: string];
  change: [values: LegacyValue[]];
}>();

type Element = HTMLElement & {
  boxData: DoubleBindData;
  options: LegacyOption[];
  inputValue: (string | number)[];
  disabled: boolean;
};

const element = ref<Element | null>(null);
const setProperties = () => {
  if (!element.value) return;
  element.value.boxData = props.boxData;
  element.value.options = props.options;
  element.value.inputValue = props.inputValue;
  element.value.disabled = Boolean(props.disabled);
};

const handleChange = (event: Event) => {
  const detail = (event as CustomEvent<{values: LegacyValue[]; data: DoubleBindData}>).detail;
  emit('update:boxData', detail.data);
  emit('input', detail.data);
  emit('change', detail.values);
};
const handleInput = (event: Event) => emit('inputDes', (event as CustomEvent<{value: string}>).detail.value);

onMounted(() => {
  element.value?.addEventListener('emis-checkbox-change', handleChange);
  element.value?.addEventListener('emis-input-des', handleInput);
  setProperties();
});
watch(() => props.boxData, setProperties, {deep: true});
watch(() => props.options, setProperties, {deep: true});
watch(() => [props.inputValue, props.disabled], setProperties, {deep: true});
onBeforeUnmount(() => {
  element.value?.removeEventListener('emis-checkbox-change', handleChange);
  element.value?.removeEventListener('emis-input-des', handleInput);
});
</script>

<template>
  <emis-double-bind-checkbox ref="element" />
</template>
