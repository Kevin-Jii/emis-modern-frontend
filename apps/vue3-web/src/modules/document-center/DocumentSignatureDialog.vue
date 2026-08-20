<script lang="ts">
export interface DocumentSignatureInsertPayload {
  src: string;
  alt: string;
  width: number;
  height: number;
}
</script>

<script setup lang="ts">
import {computed, ref} from 'vue';
import {Delete} from '@element-plus/icons-vue';
import {ElButton, ElDialog, ElInput} from 'element-plus';
import {EmisSignaturePad, type EmisSignaturePadExpose} from '@emis/ui-vue';

const props = withDefaults(defineProps<{
  modelValue: boolean;
  initialAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  penColor?: string;
  lineWidth?: number;
}>(), {
  initialAlt: '手写签名',
  imageWidth: 720,
  imageHeight: 240,
  penColor: '#172033',
  lineWidth: 3
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  insert: [payload: DocumentSignatureInsertPayload];
}>();

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
});
const signaturePad = ref<EmisSignaturePadExpose>();
const signatureValue = ref('');
const alt = ref('');
const hasSignature = computed(() => Boolean(signatureValue.value));

const canvasWidth = computed(() => Math.max(320, Math.round(props.imageWidth)));
const canvasHeight = computed(() => Math.max(120, Math.round(props.imageHeight)));

function clearSignature() {
  signaturePad.value?.clear();
}

function prepareCanvas() {
  alt.value = props.initialAlt;
  signatureValue.value = '';
}

function closeDialog() {
  visible.value = false;
}

function insertSignature() {
  if (!signatureValue.value) return;
  emit('insert', {
    src: signatureValue.value,
    alt: alt.value.trim() || '手写签名',
    width: canvasWidth.value,
    height: canvasHeight.value
  });
  closeDialog();
}
</script>

<template>
  <ElDialog
    v-model="visible"
    title="添加手写签名"
    width="min(780px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
    align-center
    @opened="prepareCanvas"
  >
    <div class="document-signature-dialog">
      <EmisSignaturePad
        ref="signaturePad"
        v-model="signatureValue"
        :width="canvasWidth"
        :height="canvasHeight"
        :pen-color="penColor"
        :line-width="lineWidth"
      />
      <div class="document-signature-meta">
        <ElInput v-model="alt" maxlength="100" placeholder="签名替代文字" aria-label="签名替代文字" />
        <ElButton :icon="Delete" :disabled="!hasSignature" @click="clearSignature">清除</ElButton>
      </div>
    </div>

    <template #footer>
      <div class="document-signature-actions">
        <ElButton @click="closeDialog">取消</ElButton>
        <ElButton type="primary" :disabled="!hasSignature" @click="insertSignature">插入签名</ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped>
.document-signature-dialog { display: grid; gap: 12px; }
.document-signature-meta { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
.document-signature-actions { display: flex; justify-content: flex-end; gap: 8px; }
.document-signature-actions :deep(.el-button + .el-button) { margin-left: 0; }
</style>
