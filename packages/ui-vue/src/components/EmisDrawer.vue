<script setup lang="ts">
import {computed, ref, useAttrs, watch} from 'vue';
import {ElDrawer} from 'element-plus';
import EmisOverlayHeader from './EmisOverlayHeader.vue';
import type {EmisDrawerProps, EmisOverlayCloseHook} from './emis-overlay-types';

defineOptions({inheritAttrs: false});

const props = withDefaults(defineProps<EmisDrawerProps>(), {
  size: 'min(760px, 96vw)'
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
  const beforeClose = (attrs.beforeClose || attrs['before-close']) as EmisOverlayCloseHook | undefined;
  if (beforeClose) {
    beforeClose(() => { visible.value = false; });
    return;
  }
  visible.value = false;
}

function toggleFullscreen() {
  isFullscreen.value = !isFullscreen.value;
}

defineExpose({close, toggleFullscreen});

watch(() => props.modelValue, value => {
  if (!value) isFullscreen.value = false;
});
</script>

<template>
  <ElDrawer
    v-bind="attrs"
    v-model="visible"
    class="emis-drawer"
    :class="{'emis-overlay-fullscreen': isFullscreen}"
    :size="isFullscreen ? '100%' : props.size"
    :show-close="false"
  >
    <template #header="headerProps">
      <EmisOverlayHeader
        :title="props.title"
        :title-id="headerProps.titleId"
        :title-class="headerProps.titleClass"
        :fullscreen="isFullscreen"
        @toggle-fullscreen="toggleFullscreen"
        @close="close"
      >
        <slot name="header" v-bind="headerProps">
          <span :class="[headerProps.titleClass, 'emis-overlay-title-text']">{{ props.title }}</span>
        </slot>
      </EmisOverlayHeader>
    </template>
    <slot />
    <template #footer>
      <slot name="footer" />
    </template>
  </ElDrawer>
</template>

<style>
.emis-drawer.el-drawer { padding: 0; }
.emis-drawer .el-drawer__header { margin: 0 !important; padding: 0 !important; }
.emis-drawer .el-drawer__body { padding: 20px; }
.emis-drawer .el-drawer__footer { padding: 0 20px 18px; }
.emis-drawer.el-drawer.emis-overlay-fullscreen,
.el-drawer.emis-drawer.emis-overlay-fullscreen { width: 100vw !important; height: 100dvh !important; max-width: 100vw; max-height: none; border-radius: 0; }
.emis-drawer.el-drawer.emis-overlay-fullscreen .el-drawer__body { min-height: 0; overflow: auto; }
</style>
