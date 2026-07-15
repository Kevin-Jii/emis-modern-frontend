<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {FormField, LegacyValue} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  singleData?: Record<string, unknown>;
  radioData?: FormField;
  disabled?: boolean;
}>(), {singleData: () => ({}), radioData: () => ({}), disabled: false});
const emit = defineEmits<{
  'update:singleData': [value: Record<string, unknown>];
  input: [value: Record<string, unknown>];
  change: [value: LegacyValue];
}>();
type Element = HTMLElement & {singleData: Record<string, unknown>; radioData: FormField; disabled: boolean};
const element = ref<Element | null>(null);
const setProperties = () => {
  if (!element.value) return;
  element.value.singleData = props.singleData;
  element.value.radioData = props.radioData;
  element.value.disabled = props.disabled;
};
const handleChange = (event: Event) => {
  const detail = (event as CustomEvent<{value: LegacyValue; data: Record<string, unknown>}>).detail;
  emit('update:singleData', detail.data);
  emit('input', detail.data);
  emit('change', detail.value);
};
onMounted(() => { element.value?.addEventListener('emis-form-radio-change', handleChange); setProperties(); });
watch(() => props.singleData, setProperties, {deep: true});
watch(() => props.radioData, setProperties, {deep: true});
watch(() => props.disabled, setProperties);
onBeforeUnmount(() => element.value?.removeEventListener('emis-form-radio-change', handleChange));
</script>

<template><emis-form-radio ref="element" /></template>
