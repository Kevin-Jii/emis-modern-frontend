<script setup lang="ts">
import {computed, ref} from 'vue';
import {Delete} from '@element-plus/icons-vue';
import {ElButton} from 'element-plus';
import {EmisSignaturePad, type EmisSignaturePadExpose} from '@emis/ui-vue';
import {DEFAULT_SIGNATURE_CONFIG, type DynamicFormField, type DynamicFormValue} from './dynamic-form-types';

const props = defineProps<{
  field: DynamicFormField;
  modelValue: DynamicFormValue | undefined;
}>();

const emit = defineEmits<{
  change: [value: string];
}>();

const pad = ref<EmisSignaturePadExpose>();
const value = computed(() => typeof props.modelValue === 'string' ? props.modelValue : '');
const config = computed(() => props.field.signature || DEFAULT_SIGNATURE_CONFIG);
const locked = computed(() => props.field.disabled || props.field.readonly);

function clearSignature() {
  pad.value?.clear();
}
</script>

<template>
  <div class="dynamic-signature-input">
    <EmisSignaturePad
      ref="pad"
      :model-value="value"
      :width="config.width"
      :height="config.height"
      :pen-color="config.penColor"
      :line-width="config.lineWidth"
      :disabled="field.disabled"
      :readonly="field.readonly"
      :aria-label="`${field.label}手写区域`"
      @change="signature => emit('change', signature)"
    />
    <div class="signature-state">
      <span>{{ value ? '已签名' : '待签名' }}</span>
      <ElButton v-if="!locked" link type="danger" :icon="Delete" :disabled="!value" @click="clearSignature">清除签名</ElButton>
    </div>
  </div>
</template>

<style scoped>
.dynamic-signature-input { display: grid; min-width: 0; gap: 6px; }
.signature-state { display: flex; min-height: 26px; align-items: center; justify-content: space-between; gap: 10px; color: #687586; font-size: 11px; }
.signature-state :deep(.el-button) { margin-left: auto; }
</style>
