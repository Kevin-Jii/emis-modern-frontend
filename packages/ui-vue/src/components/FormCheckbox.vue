<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {FormField, LegacyValue} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  multiData?: Record<string, unknown>;
  boxData?: FormField;
  disabled?: boolean;
}>(), {multiData: () => ({}), boxData: () => ({}), disabled: false});
const emit = defineEmits<{
  'update:multiData': [value: Record<string, unknown>];
  input: [value: Record<string, unknown>];
  checkboxChange: [values: LegacyValue[]];
  nextFocus: [];
}>();
type Element = HTMLElement & {multiData: Record<string, unknown>; boxData: FormField; disabled: boolean; focusFirstBox: () => void};
const element = ref<Element | null>(null);
const setProperties = () => {
  if (!element.value) return;
  element.value.multiData = props.multiData;
  element.value.boxData = props.boxData;
  element.value.disabled = props.disabled;
};
const handleChange = (event: Event) => {
  const detail = (event as CustomEvent<{values: LegacyValue[]; data: Record<string, unknown>}>).detail;
  emit('update:multiData', detail.data);
  emit('input', detail.data);
  emit('checkboxChange', detail.values);
};
const handleNextFocus = () => emit('nextFocus');
onMounted(() => { element.value?.addEventListener('emis-form-checkbox-change', handleChange); element.value?.addEventListener('emis-next-focus', handleNextFocus); setProperties(); });
watch(() => props.multiData, setProperties, {deep: true});
watch(() => props.boxData, setProperties, {deep: true});
watch(() => props.disabled, setProperties);
onBeforeUnmount(() => { element.value?.removeEventListener('emis-form-checkbox-change', handleChange); element.value?.removeEventListener('emis-next-focus', handleNextFocus); });
defineExpose({focusFirstBox: () => element.value?.focusFirstBox()});
</script>

<template><emis-form-checkbox ref="element" /></template>
