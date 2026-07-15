<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {DateRangeValue} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  date?: DateRangeValue;
  pickerOptions?: Record<string, unknown>;
  disabled?: boolean;
}>(), {
  date: () => ({start: '', end: ''}),
  pickerOptions: () => ({}),
  disabled: false
});

const emit = defineEmits<{
  'update:date': [value: DateRangeValue];
  input: [value: DateRangeValue];
  change: [value: DateRangeValue];
}>();

type Element = HTMLElement & {
  date: DateRangeValue;
  pickerOptions: Record<string, unknown>;
  disabled: boolean;
};
const element = ref<Element | null>(null);
const setProperties = () => {
  if (!element.value) return;
  element.value.date = props.date;
  element.value.pickerOptions = props.pickerOptions;
  element.value.disabled = props.disabled;
};
const handleChange = (event: Event) => {
  const value = (event as CustomEvent<{date: DateRangeValue}>).detail.date;
  emit('update:date', value);
  emit('input', value);
  emit('change', value);
};

onMounted(() => {
  element.value?.addEventListener('emis-date-change', handleChange);
  setProperties();
});
watch(() => props.date, setProperties, {deep: true});
watch(() => props.pickerOptions, setProperties, {deep: true});
watch(() => props.disabled, setProperties);
onBeforeUnmount(() => element.value?.removeEventListener('emis-date-change', handleChange));
</script>

<template>
  <emis-date-range-picker ref="element" />
</template>
