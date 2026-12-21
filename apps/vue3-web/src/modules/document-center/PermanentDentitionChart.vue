<script setup lang="ts">
/**
 * 恒牙牙位图 Vue 薄封装：只负责挂载/销毁/双向绑定，
 * 图形与交互在 @emis/permanent-dentition（原生 JS + Shadow DOM，样式隔离）。
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  createPermanentDentitionChart,
  type PermanentDentitionChart,
  type PermanentDentitionValue,
} from '@emis/permanent-dentition';

const props = withDefaults(defineProps<{
  modelValue?: PermanentDentitionValue;
  readonly?: boolean;
}>(), {
  modelValue: () => ({ selections: {}, selectedTeeth: [] }),
  readonly: false,
});

const emit = defineEmits<{
  'update:modelValue': [value: PermanentDentitionValue];
}>();

const container = ref<HTMLElement | null>(null);
let chart: PermanentDentitionChart | null = null;
let applyingExternal = false;

onMounted(() => {
  if (!container.value) return;
  chart = createPermanentDentitionChart(container.value, {
    value: props.modelValue,
    readonly: props.readonly,
    onChange: (value) => {
      if (!applyingExternal) emit('update:modelValue', value);
    },
  });
});

watch(() => props.modelValue, (value) => {
  if (!chart) return;
  applyingExternal = true;
  chart.setValue(value);
  applyingExternal = false;
}, { deep: true });

onBeforeUnmount(() => {
  chart?.destroy();
  chart = null;
});

defineExpose({
  clear: () => chart?.clear(),
  getValue: () => chart?.getValue(),
});
</script>

<template>
  <div ref="container" class="permanent-dentition-chart" />
</template>
