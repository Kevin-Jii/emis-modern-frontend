<script setup lang="ts">
import {computed} from 'vue';
import EmisLoadingVisual from './EmisLoadingVisual.vue';
import {useEmisLoading, type EmisLoadingService} from './loading-context';
import type {LoadingMode} from './loading-machine';

const props = withDefaults(defineProps<{
  mode?: LoadingMode;
  scope?: string;
  message?: string;
  description?: string;
  service?: EmisLoadingService;
}>(), {
  mode: 'local',
  scope: 'local'
});

const injectedController = useEmisLoading();
const controller = computed(() => props.service || injectedController);
const state = computed(() => controller.value.state(props.mode === 'global' ? 'global' : props.scope));
const statusLabel = computed(() => props.message || state.value.message);
const statusDescription = computed(() => props.description ?? state.value.description);
</script>

<template>
  <Transition name="emis-loading-fade">
    <div
      v-if="state.visible"
      class="emis-loading-overlay"
      :class="`is-${mode}`"
      role="status"
      aria-live="polite"
      aria-busy="true"
      :aria-label="statusLabel"
    >
      <div class="emis-loading-panel">
        <EmisLoadingVisual
          :animation="state.animation"
          :progress="state.progress"
          :size="mode === 'global' ? 112 : 72"
        />
        <strong>{{ statusLabel }}</strong>
        <span v-if="statusDescription">{{ statusDescription }}</span>
      </div>
    </div>
  </Transition>
</template>

<style>
.emis-loading-overlay {
  --emis-loading-accent: #2878d0;
  --emis-loading-surface: #f8fbff;
  --emis-loading-track: #dceafb;
  --emis-loading-text: #17345f;
  display: grid;
  place-items: center;
  color: var(--emis-loading-text);
}
.emis-loading-overlay.is-global {
  position: fixed;
  z-index: 3100;
  inset: 0;
  padding: 24px;
  background: rgba(236, 243, 251, .72);
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
}
.emis-loading-overlay.is-local {
  position: absolute;
  z-index: 30;
  inset: 0;
  min-height: 132px;
  background: rgba(248, 251, 255, .84);
}
.emis-loading-panel {
  display: grid;
  min-width: min(260px, calc(100vw - 48px));
  justify-items: center;
  gap: 7px;
  padding: 24px 30px 22px;
  border: 1px solid rgba(201, 218, 239, .78);
  border-radius: 8px;
  background: rgba(248, 251, 255, .96);
  box-shadow: 0 18px 48px rgba(63, 91, 127, .16);
  text-align: center;
}
.is-local .emis-loading-panel {
  min-width: 190px;
  gap: 4px;
  padding: 16px 22px 15px;
  box-shadow: 0 10px 28px rgba(63, 91, 127, .12);
}
.emis-loading-panel strong {
  color: var(--emis-loading-text);
  font-size: 17px;
  font-weight: 650;
  letter-spacing: 0;
}
.emis-loading-panel > span {
  max-width: 32ch;
  color: #64758b;
  font-size: 12px;
  line-height: 1.55;
}
.is-local .emis-loading-panel strong { font-size: 14px; }
.is-local .emis-loading-panel > span { font-size: 11px; }
.emis-loading-fade-enter-active,
.emis-loading-fade-leave-active { transition: opacity .18s ease; }
.emis-loading-fade-enter-from,
.emis-loading-fade-leave-to { opacity: 0; }

@media (prefers-reduced-motion: reduce) {
  .emis-loading-fade-enter-active,
  .emis-loading-fade-leave-active { transition: none; }
}

@media (prefers-reduced-transparency: reduce) {
  .emis-loading-overlay.is-global { background: #edf4fb; backdrop-filter: none; -webkit-backdrop-filter: none; }
  .emis-loading-overlay.is-local { background: #f8fbff; }
  .emis-loading-panel { background: #f8fbff; }
}
</style>
