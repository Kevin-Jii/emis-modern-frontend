<script setup lang="ts">
import {computed, ref, useAttrs, watch} from 'vue';
import {ElDialog} from 'element-plus';
import EmisOverlayHeader from './EmisOverlayHeader.vue';

defineOptions({inheritAttrs: false});

type CloseHook = (done: () => void) => void;

const props = withDefaults(defineProps<{
  modelValue: boolean;
  title: string;
  width?: string | number;
  closeOnClickModal?: boolean;
}>(), {
  width: 'min(560px, calc(100vw - 32px))',
  closeOnClickModal: false
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const attrs = useAttrs();
const isFullscreen = ref(false);
const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
});

function close() {
  const beforeClose = (attrs.beforeClose || attrs['before-close']) as CloseHook | undefined;
  if (beforeClose) {
    beforeClose(() => { visible.value = false; });
    return;
  }
  visible.value = false;
}

function toggleFullscreen() {
  isFullscreen.value = !isFullscreen.value;
}

watch(() => props.modelValue, value => {
  if (!value) isFullscreen.value = false;
});
</script>

<template>
  <ElDialog
    v-bind="attrs"
    v-model="visible"
    class="emis-dialog"
    :width="isFullscreen ? undefined : props.width"
    :fullscreen="isFullscreen"
    :show-close="false"
    :close-on-click-modal="props.closeOnClickModal"
  >
    <template #header="headerProps">
      <slot name="header" v-bind="headerProps">
        <EmisOverlayHeader
          :title="props.title"
          :title-id="headerProps.titleId"
          :title-class="headerProps.titleClass"
          :fullscreen="isFullscreen"
          @toggle-fullscreen="toggleFullscreen"
          @close="close"
        />
      </slot>
    </template>
    <slot />
    <template #footer>
      <slot name="footer" />
    </template>
  </ElDialog>
</template>

<style>
.emis-dialog.el-dialog { padding: 0; }
.emis-dialog .el-dialog__header { margin: 0 !important; padding: 0 !important; }
.emis-dialog .el-dialog__body { padding: 20px; }
.emis-dialog .el-dialog__footer { padding: 0 20px 18px; }
.emis-dialog.el-dialog.is-fullscreen,
.el-dialog.emis-dialog.is-fullscreen { width: 100vw; max-width: none; height: 100dvh; max-height: none; margin: 0; border-radius: 0; }
.emis-dialog.el-dialog.is-fullscreen .el-dialog__body { min-height: 0; overflow: auto; }
</style>
