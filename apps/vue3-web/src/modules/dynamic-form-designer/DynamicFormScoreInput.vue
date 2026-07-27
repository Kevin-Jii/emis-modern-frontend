<script setup lang="ts">
import {computed} from 'vue';
import {NRSFacial, NRSScale} from '@emis/ui-vue';
import type {DynamicFormField} from './dynamic-form-types';

const props = defineProps<{field: DynamicFormField; modelValue: unknown}>();
const emit = defineEmits<{change: [value: number | null]}>();

const scoreData = computed(() => ({
  nrsSco: typeof props.modelValue === 'number' ? props.modelValue : null
}));

function update(value: Record<string, unknown>) {
  const score = Number(value.nrsSco);
  emit('change', Number.isFinite(score) ? score : null);
}
</script>

<template>
  <div class="dynamic-score-input">
    <NRSFacial
      v-if="field.type === 'face-score'"
      :model-value="scoreData"
      :max="field.score?.max || 10"
      :disabled="field.disabled || field.readonly"
      @update:model-value="update"
    />
    <NRSScale
      v-else
      :model-value="scoreData"
      :max="field.score?.max || 10"
      :disabled="field.disabled || field.readonly"
      @update:model-value="update"
    />
    <span v-if="field.score?.showValue" class="score-value">当前：{{ typeof modelValue === 'number' ? `${modelValue} 分` : '未评分' }}</span>
  </div>
</template>

<style scoped>
.dynamic-score-input { min-width: 0; }
.score-value { display: block; margin-top: 6px; color: #526174; font-size: 11px; }
</style>
