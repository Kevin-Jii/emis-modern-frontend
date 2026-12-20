<script setup lang="ts">
/**
 * 滑动验证：拖到右端完成，v-model 输出终点值字符串（"0" 未完成 / "100" 已完成），
 * 与服务端页面登录的 sliderVerification 契约一致。
 * 支持指针拖动与键盘方向键（滑块可聚焦，role="slider"）。
 */
import { computed, ref } from 'vue';
import { Check, DArrowRight } from '@element-plus/icons-vue';

const props = withDefaults(defineProps<{ modelValue: string; disabled?: boolean }>(), {
  disabled: false,
});
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const trackRef = ref<HTMLElement | null>(null);
const dragging = ref(false);
const progress = ref(props.modelValue === '100' ? 100 : 0);

const verified = computed(() => progress.value >= 100);
const handleLeft = computed(() => `calc(${progress.value}% - ${(progress.value / 100) * 44}px)`);

function setProgress(next: number): void {
  progress.value = Math.min(100, Math.max(0, next));
  emit('update:modelValue', verified.value ? '100' : '0');
}

function progressFromPointer(event: PointerEvent): number {
  const track = trackRef.value;
  if (!track) return progress.value;
  const rect = track.getBoundingClientRect();
  const usable = rect.width - 44;
  if (usable <= 0) return progress.value;
  return ((event.clientX - rect.left - 22) / usable) * 100;
}

function onPointerDown(event: PointerEvent): void {
  if (props.disabled || verified.value) return;
  dragging.value = true;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  setProgress(progressFromPointer(event));
}

function onPointerMove(event: PointerEvent): void {
  if (!dragging.value) return;
  setProgress(progressFromPointer(event));
}

function onPointerUp(): void {
  if (!dragging.value) return;
  dragging.value = false;
  // 未拖满自动回弹，未完成状态不允许提交。
  if (!verified.value) setProgress(0);
}

function onKeydown(event: KeyboardEvent): void {
  if (props.disabled || verified.value) return;
  if (event.key === 'ArrowRight' || event.key === 'End') {
    event.preventDefault();
    setProgress(event.key === 'End' ? 100 : progress.value + 10);
  } else if (event.key === 'ArrowLeft' || event.key === 'Home') {
    event.preventDefault();
    setProgress(event.key === 'Home' ? 0 : progress.value - 10);
  }
}

/** 登录失败后由父组件调用，滑块回到起点。 */
function reset(): void {
  dragging.value = false;
  setProgress(0);
}

defineExpose({ reset });
</script>

<template>
  <div
    ref="trackRef"
    class="slider-verify"
    :class="{ 'is-verified': verified, 'is-dragging': dragging, 'is-disabled': disabled }"
  >
    <div class="fill" :style="{ width: `${progress}%` }"></div>
    <span class="label" aria-hidden="true">
      {{ verified ? '验证通过' : '按住滑块，向右拖动' }}
    </span>
    <button
      type="button"
      class="handle"
      :style="{ left: handleLeft }"
      role="slider"
      aria-label="向右滑动完成验证"
      :aria-valuemin="0"
      :aria-valuemax="100"
      :aria-valuenow="Math.round(progress)"
      :aria-valuetext="verified ? '验证通过' : '未完成'"
      :disabled="disabled"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @keydown="onKeydown"
    >
      <el-icon :size="18">
        <Check v-if="verified" />
        <DArrowRight v-else />
      </el-icon>
    </button>
  </div>
</template>

<style scoped>
.slider-verify {
  position: relative;
  height: 44px;
  border-radius: 10px;
  border: 1px solid #d7e2ef;
  background: #eef3f9;
  overflow: hidden;
  user-select: none;
  touch-action: none;
}
.fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: linear-gradient(90deg, rgba(47, 127, 224, 0.18), rgba(20, 184, 166, 0.35));
  transition: width 0.25s ease;
}
.is-dragging .fill {
  transition: none;
}
.label {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 13px;
  letter-spacing: 0.12em;
  color: #5b718c;
  pointer-events: none;
}
.is-verified .label {
  color: #0f766e;
  font-weight: 600;
}
.handle {
  position: absolute;
  top: 0;
  width: 44px;
  height: 42px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 9px;
  background: #fff;
  color: #2f7fe0;
  box-shadow: 0 2px 8px rgba(12, 27, 50, 0.18);
  cursor: grab;
  transition: left 0.25s ease;
}
.is-dragging .handle {
  transition: none;
  cursor: grabbing;
}
.is-verified .handle {
  background: #0f766e;
  color: #fff;
  cursor: default;
}
.handle:focus-visible {
  outline: 2px solid #2f7fe0;
  outline-offset: -2px;
}
.is-disabled {
  opacity: 0.6;
}
</style>
