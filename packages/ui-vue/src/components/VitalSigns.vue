<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {VitalSignField, VitalSignsValue, VitalSignsVisibility} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  modelValue: VitalSignsValue;
  visibility?: VitalSignsVisibility;
  dangerFields?: VitalSignField[];
  disabled?: boolean;
}>(), {visibility: () => ({}), dangerFields: () => [], disabled: false});
const emit = defineEmits<{
  'update:modelValue': [value: VitalSignsValue];
  input: [value: VitalSignsValue, field: VitalSignField];
  change: [value: VitalSignsValue, field: VitalSignField];
}>();
type Element = HTMLElement & {
  value: VitalSignsValue;
  visibility: VitalSignsVisibility;
  dangerFields: VitalSignField[];
  disabled: boolean;
};
const element = ref<Element | null>(null);

// 将 Vue 属性同步到 Web Component 属性，避免对象被序列化成 HTML 字符串。
function setProperties() {
  if (!element.value) return;
  element.value.value = props.modelValue;
  element.value.visibility = props.visibility;
  element.value.dangerFields = props.dangerFields;
  element.value.disabled = props.disabled;
}

// 把跨框架自定义事件转换为 Vue 的 v-model、input 和 change 事件。
function handleChange(event: Event) {
  const detail = (event as CustomEvent<{value: VitalSignsValue; field: VitalSignField}>).detail;
  emit('update:modelValue', detail.value);
  emit('input', detail.value, detail.field);
  emit('change', detail.value, detail.field);
}

onMounted(() => {
  element.value?.addEventListener('emis-vital-signs-change', handleChange);
  setProperties();
});
watch(() => props.modelValue, setProperties, {deep: true});
watch(() => props.visibility, setProperties, {deep: true});
watch(() => props.dangerFields, setProperties, {deep: true});
watch(() => props.disabled, setProperties);
onBeforeUnmount(() => element.value?.removeEventListener('emis-vital-signs-change', handleChange));
</script>

<template><emis-vital-signs ref="element" /></template>
