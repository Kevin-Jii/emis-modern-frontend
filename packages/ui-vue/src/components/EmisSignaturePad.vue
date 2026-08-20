<script lang="ts">
export type EmisSignatureChangeReason = 'clear' | 'draw';

export type EmisSignaturePadExpose = {
  clear: (notify?: boolean) => void;
  exportImage: () => string;
  hasSignature: () => boolean;
};
</script>

<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from 'vue';

const props = withDefaults(defineProps<{
  modelValue?: string;
  width?: number;
  height?: number;
  penColor?: string;
  lineWidth?: number;
  disabled?: boolean;
  readonly?: boolean;
  ariaLabel?: string;
}>(), {
  modelValue: '',
  width: 720,
  height: 240,
  penColor: '#172033',
  lineWidth: 3,
  disabled: false,
  readonly: false,
  ariaLabel: '手写签名区域'
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
  change: [value: string, reason: EmisSignatureChangeReason];
}>();

const canvas = ref<HTMLCanvasElement>();
const hasInk = ref(false);
const canvasWidth = computed(() => Math.min(2048, Math.max(320, Math.round(Number(props.width) || 720))));
const canvasHeight = computed(() => Math.min(1024, Math.max(100, Math.round(Number(props.height) || 240))));
const locked = computed(() => props.disabled || props.readonly);
let activePointerId: number | undefined;
let previousPoint: {x: number; y: number} | undefined;
let imageRequestId = 0;
let lastEmittedValue = '';

function drawingContext() {
  const context = canvas.value?.getContext('2d');
  if (!context) return;
  context.strokeStyle = props.penColor;
  context.fillStyle = props.penColor;
  context.lineWidth = Math.min(20, Math.max(1, Number(props.lineWidth) || 3));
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

function exportImage() {
  return hasInk.value ? canvas.value?.toDataURL('image/png') || '' : '';
}

function notify(reason: EmisSignatureChangeReason) {
  const value = exportImage();
  lastEmittedValue = value;
  emit('update:modelValue', value);
  emit('change', value, reason);
  queueMicrotask(() => {
    if (lastEmittedValue === value) lastEmittedValue = '';
  });
}

function startDrawing(event: PointerEvent) {
  if (locked.value || (event.pointerType === 'mouse' && event.button !== 0)) return;
  const point = canvasPoint(event);
  const context = drawingContext();
  if (!point || !context) return;
  activePointerId = event.pointerId;
  previousPoint = point;
  canvas.value?.setPointerCapture(event.pointerId);
  context.beginPath();
  context.arc(point.x, point.y, Math.max(1, context.lineWidth / 2), 0, Math.PI * 2);
  context.fill();
  hasInk.value = true;
  event.preventDefault();
}

function continueDrawing(event: PointerEvent) {
  if (event.pointerId !== activePointerId || !previousPoint || locked.value) return;
  const point = canvasPoint(event);
  const context = drawingContext();
  if (!point || !context) return;
  context.beginPath();
  context.moveTo(previousPoint.x, previousPoint.y);
  context.lineTo(point.x, point.y);
  context.stroke();
  previousPoint = point;
  hasInk.value = true;
  event.preventDefault();
}

function stopDrawing(event?: PointerEvent, commit = true) {
  if (event && event.pointerId !== activePointerId) return;
  if (event && canvas.value?.hasPointerCapture(event.pointerId)) canvas.value.releasePointerCapture(event.pointerId);
  const wasDrawing = activePointerId !== undefined;
  activePointerId = undefined;
  previousPoint = undefined;
  if (wasDrawing && commit) notify('draw');
}

function clear(notifyChange = true) {
  imageRequestId += 1;
  const element = canvas.value;
  const context = element?.getContext('2d');
  if (element && context) context.clearRect(0, 0, element.width, element.height);
  stopDrawing(undefined, false);
  hasInk.value = false;
  if (notifyChange) notify('clear');
}

function renderValue(value: string) {
  const requestId = ++imageRequestId;
  const element = canvas.value;
  const context = element?.getContext('2d');
  if (!element || !context) return;
  context.clearRect(0, 0, element.width, element.height);
  hasInk.value = false;
  if (!value) return;
  const image = new Image();
  image.onload = () => {
    if (requestId !== imageRequestId || !canvas.value) return;
    const target = canvas.value;
    const targetContext = target.getContext('2d');
    if (!targetContext) return;
    const scale = Math.min(target.width / image.naturalWidth, target.height / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    targetContext.clearRect(0, 0, target.width, target.height);
    targetContext.drawImage(image, (target.width - width) / 2, (target.height - height) / 2, width, height);
    hasInk.value = true;
  };
  image.onerror = () => {
    if (requestId === imageRequestId) hasInk.value = false;
  };
  image.src = value;
}

function handleKeydown(event: KeyboardEvent) {
  if (locked.value || (event.key !== 'Delete' && event.key !== 'Backspace')) return;
  event.preventDefault();
  clear();
}

watch(() => props.modelValue, value => {
  if (value === lastEmittedValue) {
    lastEmittedValue = '';
    return;
  }
  void nextTick(() => renderValue(value));
}, {flush: 'post'});

watch(() => [canvasWidth.value, canvasHeight.value] as const, () => {
  void nextTick(() => renderValue(props.modelValue));
}, {flush: 'post'});

onMounted(() => renderValue(props.modelValue));

defineExpose<EmisSignaturePadExpose>({clear, exportImage, hasSignature: () => hasInk.value});
</script>

<template>
  <div class="emis-signature-pad" :class="{'is-locked': locked, 'has-signature': hasInk}">
    <canvas
      ref="canvas"
      :width="canvasWidth"
      :height="canvasHeight"
      :tabindex="locked ? -1 : 0"
      :aria-label="ariaLabel"
      :aria-disabled="locked"
      @pointerdown="startDrawing"
      @pointermove="continueDrawing"
      @pointerup="stopDrawing"
      @pointercancel="stopDrawing"
      @lostpointercapture="stopDrawing"
      @keydown="handleKeydown"
    />
  </div>
</template>

<style scoped>
.emis-signature-pad {
  position: relative;
  min-width: 0;
  overflow: hidden;
  border: 1px solid #c8d2dc;
  border-radius: 5px;
  background-color: #fff;
  background-image: linear-gradient(to bottom, transparent calc(72% - 1px), #d8e0e5 72%, transparent calc(72% + 1px));
}
.emis-signature-pad:focus-within { border-color: var(--el-color-primary, #0c68d6); box-shadow: 0 0 0 2px rgb(12 104 214 / 14%); }
.emis-signature-pad.is-locked { background-color: #f5f7fa; }
.emis-signature-pad canvas { display: block; width: 100%; height: auto; cursor: crosshair; touch-action: none; }
.emis-signature-pad.is-locked canvas { cursor: default; }
</style>
