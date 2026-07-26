<script lang="ts">
export interface DocumentQrCodeInsertPayload {
  src: string;
  alt: string;
  width: number;
  height: number;
  content: string;
}
</script>

<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {ElAlert, ElButton, ElDialog, ElForm, ElFormItem, ElInput, ElInputNumber} from 'element-plus';
import * as QRCode from 'qrcode';

const props = withDefaults(defineProps<{
  modelValue: boolean;
  initialContent?: string;
  initialAlt?: string;
  initialSize?: number;
}>(), {
  initialContent: '',
  initialAlt: '文书二维码',
  initialSize: 180
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  insert: [payload: DocumentQrCodeInsertPayload];
}>();

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
});
const content = ref('');
const alt = ref('');
const size = ref(180);
const previewUrl = ref('');
const previewError = ref('');
const isGenerating = ref(false);
let previewRequest = 0;

const normalizedContent = computed(() => content.value.trim());
const canInsert = computed(() => Boolean(normalizedContent.value && previewUrl.value && !previewError.value && !isGenerating.value));

function normalizeSize(value: number | undefined) {
  if (!Number.isFinite(value)) return 180;
  return Math.min(512, Math.max(96, Math.round(value || 180)));
}

function resetDraft() {
  content.value = props.initialContent;
  alt.value = props.initialAlt;
  size.value = normalizeSize(props.initialSize);
  previewUrl.value = '';
  previewError.value = '';
}

async function generatePreview() {
  const request = ++previewRequest;
  const value = normalizedContent.value;
  previewError.value = '';

  if (!visible.value || !value) {
    previewUrl.value = '';
    isGenerating.value = false;
    return;
  }

  isGenerating.value = true;
  try {
    const url = await QRCode.toDataURL(value, {
      width: normalizeSize(size.value),
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {dark: '#172033', light: '#FFFFFF'}
    });
    if (request === previewRequest) previewUrl.value = url;
  } catch (error) {
    if (request !== previewRequest) return;
    previewUrl.value = '';
    previewError.value = error instanceof Error ? error.message : '二维码生成失败';
  } finally {
    if (request === previewRequest) isGenerating.value = false;
  }
}

function closeDialog() {
  visible.value = false;
}

function insertQrCode() {
  if (!canInsert.value) return;
  const normalizedSize = normalizeSize(size.value);
  emit('insert', {
    src: previewUrl.value,
    alt: alt.value.trim() || '文书二维码',
    width: normalizedSize,
    height: normalizedSize,
    content: normalizedContent.value
  });
  closeDialog();
}

watch(() => props.modelValue, value => {
  if (value) {
    resetDraft();
    void generatePreview();
  } else {
    previewRequest += 1;
    isGenerating.value = false;
  }
}, {immediate: true});

watch([content, size], () => {
  void generatePreview();
});
</script>

<template>
  <ElDialog
    v-model="visible"
    title="添加二维码"
    width="min(520px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
    align-center
  >
    <div class="document-qrcode-dialog">
      <ElForm label-position="top">
        <ElFormItem label="二维码内容" required>
          <ElInput
            v-model="content"
            type="textarea"
            :rows="3"
            maxlength="1000"
            show-word-limit
            resize="none"
            placeholder="输入文本、编号或链接"
            aria-label="二维码内容"
          />
        </ElFormItem>
        <div class="document-qrcode-fields">
          <ElFormItem label="替代文字">
            <ElInput v-model="alt" maxlength="100" placeholder="文书二维码" aria-label="二维码替代文字" />
          </ElFormItem>
          <ElFormItem label="尺寸（像素）">
            <ElInputNumber v-model="size" :min="96" :max="512" :step="16" controls-position="right" aria-label="二维码尺寸" />
          </ElFormItem>
        </div>
      </ElForm>

      <div class="document-qrcode-preview" :aria-busy="isGenerating">
        <span v-if="!normalizedContent" class="document-qrcode-placeholder">二维码预览</span>
        <span v-else-if="isGenerating" class="document-qrcode-placeholder">正在生成…</span>
        <ElAlert v-else-if="previewError" :title="previewError" type="error" :closable="false" show-icon />
        <img v-else-if="previewUrl" :src="previewUrl" :alt="alt.trim() || '文书二维码预览'">
      </div>
    </div>

    <template #footer>
      <div class="document-qrcode-actions">
        <ElButton @click="closeDialog">取消</ElButton>
        <ElButton type="primary" :disabled="!canInsert" :loading="isGenerating" @click="insertQrCode">插入二维码</ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped>
.document-qrcode-dialog { display: grid; gap: 4px; }
.document-qrcode-dialog :deep(.el-form-item) { margin-bottom: 14px; }
.document-qrcode-fields { display: grid; grid-template-columns: minmax(0, 1fr) 152px; gap: 12px; }
.document-qrcode-fields :deep(.el-input-number) { width: 100%; }
.document-qrcode-preview {
  display: grid;
  min-height: 208px;
  place-items: center;
  padding: 12px;
  border: 1px solid #dfe5ea;
  background: #f7f9fa;
  overflow: auto;
}
.document-qrcode-preview img { display: block; max-width: 100%; height: auto; image-rendering: pixelated; }
.document-qrcode-placeholder { color: #84939d; font-size: 12px; }
.document-qrcode-actions { display: flex; justify-content: flex-end; gap: 8px; }
.document-qrcode-actions :deep(.el-button + .el-button) { margin-left: 0; }
@media (max-width: 520px) {
  .document-qrcode-fields { grid-template-columns: 1fr; gap: 0; }
}
</style>
