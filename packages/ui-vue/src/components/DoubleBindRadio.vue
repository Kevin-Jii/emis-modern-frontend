<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {DoubleBindData, LegacyOption, LegacyValue} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  radioData?: DoubleBindData;
  options?: LegacyOption[];
  inputValue?: (string | number)[];
  disabled?: boolean;
}>(), {
  radioData: () => ({}),
  options: () => [],
  inputValue: () => [],
  disabled: false
});

const emit = defineEmits<{
  'update:radioData': [value: DoubleBindData];
  input: [value: DoubleBindData];
  change: [value: LegacyValue];
}>();

type Element = HTMLElement & {
  radioData: DoubleBindData;
  options: LegacyOption[];
  inputValue: (string | number)[];
  disabled: boolean;
};

const element = ref<Element | null>(null);
const setProperties = () => {
  if (!element.value) return;
  element.value.radioData = props.radioData;
  element.value.options = props.options;
  element.value.inputValue = props.inputValue;
  element.value.disabled = props.disabled;
};

const handleChange = (event: Event) => {
  const detail = (event as CustomEvent<{value: LegacyValue; data: DoubleBindData}>).detail;
  emit('update:radioData', detail.data);
  emit('input', detail.data);
  emit('change', detail.value);
};

onMounted(() => {
  element.value?.addEventListener('emis-radio-change', handleChange);
  setProperties();
});
watch(() => props.radioData, setProperties, {deep: true});
watch(() => props.options, setProperties, {deep: true});
watch(() => [props.inputValue, props.disabled], setProperties, {deep: true});
onBeforeUnmount(() => element.value?.removeEventListener('emis-radio-change', handleChange));
</script>

<template>
  <emis-double-bind-radio ref="element">
    <slot />
  </emis-double-bind-radio>
</template>
