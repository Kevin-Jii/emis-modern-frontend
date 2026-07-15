<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {FormField} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  radioData?: Record<string, unknown>;
  cardData?: FormField;
  disabled?: boolean;
}>(), {radioData: () => ({}), cardData: () => ({}), disabled: false});
const emit = defineEmits<{
  'update:radioData': [value: Record<string, unknown>];
  input: [value: Record<string, unknown>];
  change: [value: Record<string, unknown>];
}>();
type Element = HTMLElement & {radioData: Record<string, unknown>; cardData: FormField; disabled: boolean};
const element = ref<Element | null>(null);
const setProperties = () => {
  if (!element.value) return;
  element.value.radioData = props.radioData;
  element.value.cardData = props.cardData;
  element.value.disabled = props.disabled;
};
const handleChange = (event: Event) => {
  const data = (event as CustomEvent<{data: Record<string, unknown>}>).detail.data;
  emit('update:radioData', data);
  emit('input', data);
  emit('change', data);
};
onMounted(() => { element.value?.addEventListener('emis-aside-card-change', handleChange); setProperties(); });
watch(() => props.radioData, setProperties, {deep: true});
watch(() => props.cardData, setProperties, {deep: true});
watch(() => props.disabled, setProperties);
onBeforeUnmount(() => element.value?.removeEventListener('emis-aside-card-change', handleChange));
</script>

<template><emis-aside-card ref="element" /></template>
