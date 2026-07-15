<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import {DEFAULT_FALL_BED_RISKS, type FallBedRisk} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  score?: Record<string, unknown>;
  risks?: FallBedRisk[];
  scoreKey?: string;
  resultKey?: string;
  highRiskScore?: number;
  disabled?: boolean;
}>(), {score: () => ({}), risks: () => DEFAULT_FALL_BED_RISKS, scoreKey: 'zcddexpfMy', resultKey: 'zcddexpfSco', highRiskScore: 14, disabled: false});
const emit = defineEmits<{
  'update:score': [value: Record<string, unknown>];
  input: [value: Record<string, unknown>];
  change: [value: Record<string, unknown>];
}>();
type Element = HTMLElement & {score: Record<string, unknown>; risks: FallBedRisk[]; scoreKey: string; resultKey: string; highRiskScore: number; disabled: boolean};
const element = ref<Element | null>(null);
const setProperties = () => {
  if (!element.value) return;
  element.value.score = props.score;
  element.value.risks = props.risks;
  element.value.scoreKey = props.scoreKey;
  element.value.resultKey = props.resultKey;
  element.value.highRiskScore = props.highRiskScore;
  element.value.disabled = props.disabled;
};
const handleChange = (event: Event) => {
  const score = (event as CustomEvent<{score: Record<string, unknown>}>).detail.score;
  emit('update:score', score);
  emit('input', score);
  emit('change', score);
};
onMounted(() => { element.value?.addEventListener('emis-fall-bed-change', handleChange); setProperties(); });
watch(() => props.score, setProperties, {deep: true});
watch(() => props.risks, setProperties, {deep: true});
watch(() => [props.scoreKey, props.resultKey, props.highRiskScore, props.disabled], setProperties);
onBeforeUnmount(() => element.value?.removeEventListener('emis-fall-bed-change', handleChange));
</script>

<template><emis-fall-bed ref="element" /></template>
