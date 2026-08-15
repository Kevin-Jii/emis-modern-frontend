<script setup lang="ts">
import {ref} from 'vue';
import {ElButton} from 'element-plus';
import {Delete} from '@element-plus/icons-vue';

withDefaults(defineProps<{title?: string; description?: string; modelValue?: boolean}>(), {
  title: '手写签名',
  description: '请在签名区域内完成签署。',
  modelValue: false
});

const emit = defineEmits<{(event: 'update:modelValue', value: boolean): void}>();
const canvas = ref<HTMLCanvasElement | null>(null);
const drawing = ref(false);

function point(event: PointerEvent) {
  const target = canvas.value;
  if (!target) return {x: 0, y: 0};
  const bounds = target.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * target.width / bounds.width,
    y: (event.clientY - bounds.top) * target.height / bounds.height
  };
}

function begin(event: PointerEvent) {
  const target = canvas.value;
  const context = target?.getContext('2d');
  if (!target || !context) return;
  const start = point(event);
  target.setPointerCapture(event.pointerId);
  context.beginPath();
  context.moveTo(start.x, start.y);
  drawing.value = true;
}

function draw(event: PointerEvent) {
  const context = canvas.value?.getContext('2d');
  if (!context || !drawing.value) return;
  const next = point(event);
  context.lineWidth = 3;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = '#183e42';
  context.lineTo(next.x, next.y);
  context.stroke();
  emit('update:modelValue', true);
}

function end() {
  drawing.value = false;
}

function clear() {
  const target = canvas.value;
  target?.getContext('2d')?.clearRect(0, 0, target.width, target.height);
  emit('update:modelValue', false);
}

function dataUrl() {
  return canvas.value?.toDataURL('image/png') || '';
}

defineExpose({clear, dataUrl});
</script>

<template>
  <section class="clinical-signature" aria-labelledby="signature-pad-title">
    <header>
      <div>
        <h3 id="signature-pad-title">{{ title }}</h3>
        <p>{{ description }}</p>
      </div>
      <ElButton :icon="Delete" text @click="clear">清除</ElButton>
    </header>
    <canvas
      ref="canvas"
      width="900"
      height="240"
      tabindex="0"
      role="img"
      aria-label="手写签名区域"
      @pointerdown="begin"
      @pointermove="draw"
      @pointerup="end"
      @pointercancel="end"
      @pointerleave="end"
    />
    <span :class="{'is-complete': modelValue}">{{ modelValue ? '已采集签名' : '等待签名' }}</span>
  </section>
</template>

<style scoped>
.clinical-signature { margin-bottom: 16px; }
.clinical-signature header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.clinical-signature h3 { margin: 0; color: #2b3f45; font-size: 13px; }
.clinical-signature p { margin: 3px 0 0; color: #65777d; font-size: 11px; }
.clinical-signature canvas { display: block; width: 100%; height: 180px; border: 1px solid #b7c8ca; border-radius: 4px; background: #fff; cursor: crosshair; touch-action: none; }
.clinical-signature canvas:focus-visible { outline: 2px solid #2d8e89; outline-offset: 2px; }
.clinical-signature > span { display: block; margin-top: 5px; color: #805e3e; font-size: 10px; }
.clinical-signature > span.is-complete { color: #176b61; }
</style>
