<script lang="ts">
export interface DocumentSignatureInsertPayload {
  src: string;
  alt: string;
  width: number;
  height: number;
}
</script>

<script setup lang="ts">
import {computed, nextTick, ref} from 'vue';
import {Delete} from '@element-plus/icons-vue';
import {ElButton, ElDialog, ElInput} from 'element-plus';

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
const canvas = ref<HTMLCanvasElement>();
const alt = ref('');
const hasSignature = ref(false);
let activePointerId: number | undefined;
let previousPoint: {x: number; y: number} | undefined;

const canvasWidth = computed(() => Math.max(320, Math.round(props.imageWidth)));
const canvasHeight = computed(() => Math.max(120, Math.round(props.imageHeight)));

function drawingContext() {
  const context = canvas.value?.getContext('2d');
  if (!context) return;
  context.strokeStyle = props.penColor;
  context.lineWidth = Math.max(1, props.lineWidth);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  return context;
}

function canvasPoint(event: PointerEvent) {
  const element = canvas.value;
  if (!element) return;
  const bounds = element.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  return {
    x: (event.clientX - bounds.left) * element.width / bounds.width,
    y: (event.clientY - bounds.top) * element.height / bounds.height
  };
}

function startDrawing(event: PointerEvent) {
  if (event.button !== 0 && event.pointerType === 'mouse') return;
  const point = canvasPoint(event);
  if (!point) return;
  const context = drawingContext();
  if (!context) return;
  activePointerId = event.pointerId;
  previousPoint = point;
  canvas.value?.setPointerCapture(event.pointerId);
  context.beginPath();
  context.arc(point.x, point.y, Math.max(1, context.lineWidth / 2), 0, Math.PI * 2);
  context.fillStyle = props.penColor;
  context.fill();
  hasSignature.value = true;
  event.preventDefault();
}

function continueDrawing(event: PointerEvent) {
  if (event.pointerId !== activePointerId || !previousPoint) return;
  const point = canvasPoint(event);
  const context = drawingContext();
  if (!point || !context) return;
  context.beginPath();
  context.moveTo(previousPoint.x, previousPoint.y);
  context.lineTo(point.x, point.y);
  context.stroke();
  previousPoint = point;
  hasSignature.value = true;
  event.preventDefault();
}

function stopDrawing(event?: PointerEvent) {
  if (event && event.pointerId !== activePointerId) return;
  if (event && canvas.value?.hasPointerCapture(event.pointerId)) canvas.value.releasePointerCapture(event.pointerId);
  activePointerId = undefined;
  previousPoint = undefined;
}

function clearSignature() {
  const element = canvas.value;
  const context = element?.getContext('2d');
  if (element && context) context.clearRect(0, 0, element.width, element.height);
  stopDrawing();
  hasSignature.value = false;
}

function prepareCanvas() {
  alt.value = props.initialAlt;
  void nextTick(clearSignature);
}

function closeDialog() {
  visible.value = false;
}

function insertSignature() {
  const element = canvas.value;
  if (!element || !hasSignature.value) return;
  emit('insert', {
    src: element.toDataURL('image/png'),
    alt: alt.value.trim() || '手写签名',
    width: element.width,
    height: element.height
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
    @closed="stopDrawing()"
  >
    <div class="document-signature-dialog">
      <div class="document-signature-canvas-wrap">
        <canvas
          ref="canvas"
          class="document-signature-canvas"
          :width="canvasWidth"
          :height="canvasHeight"
          aria-label="手写签名区域"
          @pointerdown="startDrawing"
          @pointermove="continueDrawing"
          @pointerup="stopDrawing"
          @pointercancel="stopDrawing"
        />
      </div>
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
.document-signature-canvas-wrap {
  position: relative;
  padding: 8px;
  border: 1px solid #cfd8de;
  background-color: #fff;
  background-image: linear-gradient(to bottom, transparent calc(72% - 1px), #d8e0e5 72%, transparent calc(72% + 1px));
}
.document-signature-canvas { display: block; width: 100%; height: auto; cursor: crosshair; touch-action: none; }
.document-signature-meta { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
.document-signature-actions { display: flex; justify-content: flex-end; gap: 8px; }
.document-signature-actions :deep(.el-button + .el-button) { margin-left: 0; }
</style>
