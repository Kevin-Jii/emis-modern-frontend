<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {LegacyOption, NrsOptionGroup} from '@emis/ui-wc';
import type {NrsScoreMode} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  modelValue?: Record<string, unknown>;
  formData?: Record<string, unknown>;
  mode?: NrsScoreMode;
  options?: LegacyOption[];
  groups?: NrsOptionGroup[];
  max?: number;
  disabled?: boolean;
}>(), {mode: 'scale', options: () => [], groups: () => [], max: 10, disabled: false});
const emit = defineEmits<{
  'update:modelValue': [value: Record<string, unknown>];
  'update:formData': [value: Record<string, unknown>];
  input: [value: Record<string, unknown>];
  change: [value: Record<string, unknown>];
}>();
type Element = HTMLElement & {formData: Record<string, unknown>; mode: NrsScoreMode; options: LegacyOption[]; groups: NrsOptionGroup[]; max: number; disabled: boolean; assignmentScore: (value?: string) => void};
const element = ref<Element | null>(null);
const activeFormData = () => props.formData ?? props.modelValue ?? {};
const setProperties = () => {
  if (!element.value) return;
  element.value.formData = activeFormData();
  element.value.mode = props.mode;
  element.value.options = props.options;
  element.value.groups = props.groups;
  element.value.max = props.max;
  element.value.disabled = props.disabled;
};
const handleChange = (event: Event) => {
  const value = (event as CustomEvent<{formData: Record<string, unknown>}>).detail.formData;
  emit('update:modelValue', value);
  emit('update:formData', value);
  emit('input', value);
  emit('change', value);
};
onMounted(() => { element.value?.addEventListener('emis-nrs-change', handleChange); setProperties(); });
watch(() => props.modelValue, setProperties, {deep: true});
watch(() => props.formData, setProperties, {deep: true});
watch(() => props.options, setProperties, {deep: true});
watch(() => props.groups, setProperties, {deep: true});
watch(() => [props.mode, props.max, props.disabled], setProperties);
onBeforeUnmount(() => element.value?.removeEventListener('emis-nrs-change', handleChange));
defineExpose({assignmentScore: (value?: string) => element.value?.assignmentScore(value)});
</script>

<template><emis-nrs-score ref="element" /></template>
