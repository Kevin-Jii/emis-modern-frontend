<script lang="ts">
export interface DocumentBarcodeInsertPayload {
  src: string;
  alt: string;
  width: number;
  height: number;
  content: string;
  format: string;
}
</script>

<script setup lang="ts">
import {computed, nextTick, ref, watch} from 'vue';
import {ElAlert, ElButton, ElDialog, ElForm, ElFormItem, ElInput, ElInputNumber, ElOption, ElSelect, ElSwitch} from 'element-plus';
import JsBarcode from 'jsbarcode';

const props = withDefaults(defineProps<{
  modelValue: boolean;
  initialContent?: string;
  initialFormat?: string;
  initialHeight?: number;
}>(), {
  initialContent: '',
  initialFormat: 'CODE128',
  initialHeight: 72
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  insert: [payload: DocumentBarcodeInsertPayload];
}>();

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
});
const canvas = ref<HTMLCanvasElement>();
const content = ref('');
const format = ref('CODE128');
const barHeight = ref(72);
const barWidth = ref(2);
const displayValue = ref(true);
const previewError = ref('');
const previewReady = ref(false);

const normalizedContent = computed(() => content.value.trim());
const canInsert = computed(() => previewReady.value && !previewError.value && Boolean(normalizedContent.value));
const formatOptions = [
  {label: 'CODE 128', value: 'CODE128'},
  {label: 'CODE 39', value: 'CODE39'},
  {label: 'EAN-13', value: 'EAN13'},
  {label: 'EAN-8', value: 'EAN8'}
];

function resetDraft() {
  content.value = props.initialContent;
  format.value = props.initialFormat;
  barHeight.value = Math.min(160, Math.max(40, Math.round(props.initialHeight)));
  barWidth.value = 2;
  displayValue.value = true;
  previewError.value = '';
  previewReady.value = false;
}

function generatePreview() {
  previewReady.value = false;
  previewError.value = '';
  const element = canvas.value;
  if (!visible.value || !element || !normalizedContent.value) return;
  try {
    JsBarcode(element, normalizedContent.value, {
      format: format.value,
      width: Math.min(4, Math.max(1, Number(barWidth.value) || 2)),
      height: Math.min(160, Math.max(40, Number(barHeight.value) || 72)),
      displayValue: displayValue.value,
      font: 'Arial, sans-serif',
      fontSize: 16,
      textMargin: 4,
      margin: 10,
      background: '#ffffff',
      lineColor: '#111827'
    });
    previewReady.value = true;
  } catch (error) {
    const context = element.getContext('2d');
    context?.clearRect(0, 0, element.width, element.height);
    previewError.value = error instanceof Error ? error.message : '条形码内容不符合所选编码规则';
  }
}

function closeDialog() {
  visible.value = false;
}

function insertBarcode() {
  const element = canvas.value;
  if (!element || !canInsert.value) return;
  const width = Math.min(480, element.width);
  const height = Math.max(1, Math.round(element.height * width / element.width));
  emit('insert', {
    src: element.toDataURL('image/png'),
    alt: `条形码 ${normalizedContent.value}`,
    width,
    height,
    content: normalizedContent.value,
    format: format.value
  });
  closeDialog();
}

watch(() => props.modelValue, value => {
  if (!value) return;
  resetDraft();
  void nextTick(generatePreview);
}, {immediate: true});

watch([content, format, barHeight, barWidth, displayValue], () => {
  void nextTick(generatePreview);
});
</script>

<template>
  <ElDialog
    v-model="visible"
    title="添加条形码"
    width="min(560px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
    align-center
  >
    <div class="document-barcode-dialog">
      <ElForm label-position="top">
        <ElFormItem label="条形码内容" required>
          <ElInput v-model="content" maxlength="128" show-word-limit placeholder="输入编号或编码内容" aria-label="条形码内容" />
        </ElFormItem>
        <div class="document-barcode-fields">
          <ElFormItem label="编码格式">
            <ElSelect v-model="format" aria-label="条形码编码格式">
              <ElOption v-for="option in formatOptions" :key="option.value" :label="option.label" :value="option.value" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="条高">
            <ElInputNumber v-model="barHeight" :min="40" :max="160" :step="8" controls-position="right" aria-label="条形码高度" />
          </ElFormItem>
          <ElFormItem label="条宽">
            <ElInputNumber v-model="barWidth" :min="1" :max="4" :step="1" controls-position="right" aria-label="条形码宽度" />
          </ElFormItem>
          <ElFormItem label="显示编码文字">
            <ElSwitch v-model="displayValue" aria-label="显示条形码文字" />
          </ElFormItem>
        </div>
      </ElForm>

      <div class="document-barcode-preview" :aria-busy="!previewReady && Boolean(normalizedContent)">
        <span v-if="!normalizedContent" class="document-barcode-placeholder">条形码预览</span>
        <ElAlert v-else-if="previewError" :title="previewError" type="error" :closable="false" show-icon />
        <canvas v-show="previewReady" ref="canvas" aria-label="条形码预览" />
      </div>
    </div>

    <template #footer>
      <div class="document-barcode-actions">
        <ElButton @click="closeDialog">取消</ElButton>
        <ElButton type="primary" :disabled="!canInsert" @click="insertBarcode">插入条形码</ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped>
.document-barcode-dialog { display: grid; gap: 4px; }
.document-barcode-dialog :deep(.el-form-item) { margin-bottom: 14px; }
.document-barcode-fields { display: grid; grid-template-columns: minmax(0, 1fr) 112px; gap: 0 12px; }
.document-barcode-fields :deep(.el-input-number), .document-barcode-fields :deep(.el-select) { width: 100%; }
.document-barcode-preview { display: grid; min-height: 180px; place-items: center; padding: 14px; border: 1px solid #dfe5ea; background: #f7f9fa; overflow: auto; }
.document-barcode-preview canvas { display: block; max-width: 100%; height: auto; }
.document-barcode-placeholder { color: #84939d; font-size: 12px; }
.document-barcode-actions { display: flex; justify-content: flex-end; gap: 8px; }
.document-barcode-actions :deep(.el-button + .el-button) { margin-left: 0; }
@media (max-width: 520px) { .document-barcode-fields { grid-template-columns: 1fr; } }
</style>
