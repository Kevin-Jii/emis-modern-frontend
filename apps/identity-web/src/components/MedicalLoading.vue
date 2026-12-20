<script setup lang="ts">
/**
 * 全屏医疗主题 loading，移植自 platform 服务端 frontend/views/layout.templ：
 * 深海军蓝监护仪底 + 网格 + ECG 描边光束 + 脉冲圆环 + 医疗十字呼吸 + 文案轮换。
 * 用法：<MedicalLoading :visible="loading" />，可传 texts 覆盖轮换文案。
 */
import { onBeforeUnmount, ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    visible: boolean;
    texts?: string[];
  }>(),
  {
    texts: () => ['正在加载病历…', '正在同步体征数据…', '正在连接认证服务…', '正在准备工作台…'],
  },
);

const textIndex = ref(0);
const swapping = ref(false);
const bpm = ref(72);
let textTimer: number | undefined;
let bpmTimer: number | undefined;

function startTimers(): void {
  stopTimers();
  textIndex.value = 0;
  textTimer = window.setInterval(() => {
    swapping.value = true;
    window.setTimeout(() => {
      textIndex.value = (textIndex.value + 1) % props.texts.length;
      swapping.value = false;
    }, 300);
  }, 1800);
  bpmTimer = window.setInterval(() => {
    bpm.value = 70 + Math.round(Math.random() * 6);
  }, 1800);
}

function stopTimers(): void {
  if (textTimer !== undefined) window.clearInterval(textTimer);
  if (bpmTimer !== undefined) window.clearInterval(bpmTimer);
  textTimer = undefined;
  bpmTimer = undefined;
}

watch(
  () => props.visible,
  (visible) => (visible ? startTimers() : stopTimers()),
  { immediate: true },
);
onBeforeUnmount(stopTimers);
</script>

<template>
  <Transition name="medical-loading">
    <div
      v-if="visible"
      class="medical-loading"
      role="status"
      aria-live="polite"
      aria-label="页面加载中"
    >
      <div class="stage">
        <div class="emblem" aria-hidden="true">
          <span class="ring"></span>
          <span class="ring ring-2"></span>
          <span class="ring ring-3"></span>
          <span class="core"><span class="cross"></span></span>
        </div>
        <svg class="ecg" viewBox="0 0 420 72" aria-hidden="true">
          <defs>
            <linearGradient id="medical-ecg-gradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="#38d9e8" />
              <stop offset="0.55" stop-color="#2dd4bf" />
              <stop offset="1" stop-color="#a7f3ea" />
            </linearGradient>
          </defs>
          <path
            class="ecg-base"
            d="M0 36 H70 L86 36 L98 14 L112 58 L124 36 H190 L204 36 L216 6 L232 66 L244 36 H310 L324 36 L336 18 L350 54 L362 36 H420"
          />
          <path
            class="ecg-trace"
            pathLength="1000"
            d="M0 36 H70 L86 36 L98 14 L112 58 L124 36 H190 L204 36 L216 6 L232 66 L244 36 H310 L324 36 L336 18 L350 54 L362 36 H420"
          />
          <circle class="ecg-dot" r="4.5" cx="0" cy="0" />
        </svg>
        <div class="vitals" aria-hidden="true">
          <span>HR <b>{{ bpm }}</b> bpm</span>
          <span>SpO2 <b>99</b>%</span>
          <span>EMIS <b>·</b> CARE</span>
        </div>
        <div class="text" :class="{ 'is-swapping': swapping }">{{ texts[textIndex] }}</div>
        <div class="sub">Emergency Medical Information System</div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.medical-loading {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: center;
  overflow: hidden;
  color: #e6f6ff;
  background:
    radial-gradient(ellipse 80% 60% at 50% 42%, rgba(20, 184, 166, 0.22), transparent 65%),
    radial-gradient(ellipse 60% 50% at 80% 90%, rgba(47, 127, 224, 0.18), transparent 70%),
    linear-gradient(160deg, #071527 0%, #0c1b32 55%, #0a2438 100%);
}
.medical-loading::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(56, 217, 232, 0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 217, 232, 0.07) 1px, transparent 1px);
  background-size: 44px 44px;
  mask-image: radial-gradient(ellipse 75% 65% at 50% 45%, #000 30%, transparent 78%);
  -webkit-mask-image: radial-gradient(ellipse 75% 65% at 50% 45%, #000 30%, transparent 78%);
}
.medical-loading::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 42%, rgba(56, 217, 232, 0.09) 50%, transparent 58%);
  transform: translateX(-100%);
  animation: medical-scan 2.6s ease-in-out infinite;
}
.medical-loading-enter-active,
.medical-loading-leave-active {
  transition: opacity 0.35s ease;
}
.medical-loading-enter-from,
.medical-loading-leave-to {
  opacity: 0;
}
.stage {
  position: relative;
  z-index: 1;
  display: grid;
  justify-items: center;
  gap: 18px;
  padding: 24px;
  text-align: center;
}
.emblem {
  position: relative;
  width: 132px;
  height: 132px;
  display: grid;
  place-items: center;
}
.ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1px solid rgba(56, 217, 232, 0.55);
  animation: medical-pulse 1.8s ease-out infinite;
}
.ring-2 {
  animation-delay: 0.6s;
}
.ring-3 {
  animation-delay: 1.2s;
}
.core {
  position: relative;
  width: 76px;
  height: 76px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, rgba(56, 217, 232, 0.35), rgba(13, 60, 84, 0.9) 70%);
  box-shadow:
    0 0 0 1px rgba(56, 217, 232, 0.45),
    0 0 42px rgba(20, 184, 166, 0.45),
    inset 0 0 24px rgba(56, 217, 232, 0.25);
  animation: medical-breathe 1.8s ease-in-out infinite;
}
.cross {
  position: relative;
  width: 34px;
  height: 34px;
  filter: drop-shadow(0 0 8px rgba(94, 234, 212, 0.9));
}
.cross::before,
.cross::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  background: linear-gradient(180deg, #a7f3ea, #2dd4bf);
  border-radius: 4px;
  transform: translate(-50%, -50%);
}
.cross::before {
  width: 12px;
  height: 34px;
}
.cross::after {
  width: 34px;
  height: 12px;
}
.ecg {
  width: min(420px, 82vw);
  height: 72px;
  overflow: visible;
}
.ecg-base {
  fill: none;
  stroke: rgba(56, 217, 232, 0.18);
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.ecg-trace {
  fill: none;
  stroke: url(#medical-ecg-gradient);
  stroke-width: 3;
  stroke-linejoin: round;
  stroke-linecap: round;
  stroke-dasharray: 120 880;
  stroke-dashoffset: 1000;
  filter: drop-shadow(0 0 6px rgba(45, 212, 191, 0.95));
  animation: medical-ecg 1.8s linear infinite;
}
.ecg-dot {
  fill: #a7f3ea;
  filter: drop-shadow(0 0 7px rgba(45, 212, 191, 1));
  offset-path: path(
    'M0 36 H70 L86 36 L98 14 L112 58 L124 36 H190 L204 36 L216 6 L232 66 L244 36 H310 L324 36 L336 18 L350 54 L362 36 H420'
  );
  animation: medical-dot 1.8s linear infinite;
}
.vitals {
  display: flex;
  gap: 22px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  letter-spacing: 0.14em;
  color: rgba(167, 243, 234, 0.85);
  text-transform: uppercase;
}
.vitals b {
  color: #5eead4;
  font-size: 15px;
}
.text {
  min-height: 24px;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: #e6f6ff;
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;
}
.text.is-swapping {
  opacity: 0;
  transform: translateY(6px);
}
.sub {
  font-size: 12px;
  letter-spacing: 0.32em;
  color: rgba(148, 197, 255, 0.75);
  text-transform: uppercase;
}
@keyframes medical-ecg {
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes medical-dot {
  from {
    offset-distance: 0%;
  }
  to {
    offset-distance: 100%;
  }
}
@keyframes medical-pulse {
  0% {
    transform: scale(0.58);
    opacity: 0.9;
  }
  70% {
    opacity: 0.25;
  }
  100% {
    transform: scale(1.18);
    opacity: 0;
  }
}
@keyframes medical-breathe {
  0%,
  100% {
    transform: scale(1);
  }
  18% {
    transform: scale(1.09);
  }
  36% {
    transform: scale(1.02);
  }
  52% {
    transform: scale(1.12);
  }
  72% {
    transform: scale(1);
  }
}
@keyframes medical-scan {
  0% {
    transform: translateX(-100%);
  }
  55%,
  100% {
    transform: translateX(100%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .medical-loading::after,
  .ring,
  .core,
  .ecg-trace,
  .ecg-dot,
  .text {
    animation: none !important;
    transition: none !important;
  }
  .ecg-trace {
    stroke-dasharray: none;
    stroke-dashoffset: 0;
  }
  .ring {
    opacity: 0.35;
    transform: scale(0.92);
  }
}
</style>
