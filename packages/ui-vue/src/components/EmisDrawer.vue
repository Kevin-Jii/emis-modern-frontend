<script setup lang="ts">
import {computed, ref, useAttrs, watch} from 'vue';
import {ElDrawer} from 'element-plus';
import EmisOverlayHeader from './EmisOverlayHeader.vue';

defineOptions({inheritAttrs: false});

type CloseHook = (done: () => void) => void;

const props = withDefaults(defineProps<{
  modelValue: boolean;
  title: string;
  size?: string | number;
}>(), {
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
  <ElDrawer
    v-bind="attrs"
    v-model="visible"
    class="emis-drawer"
    :class="{'emis-overlay-fullscreen': isFullscreen}"
    :size="isFullscreen ? '100%' : props.size"
    :show-close="false"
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
