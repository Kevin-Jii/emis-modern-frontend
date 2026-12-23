<script setup lang="ts">
import {Close, FullScreen, ScaleToOriginal} from '@element-plus/icons-vue';
import {ElButton, ElIcon} from 'element-plus';
import {emisProjectIconUrl} from '@emis/ui-wc';

const props = withDefaults(defineProps<{
  title: string;
  titleId?: string;
  titleClass?: string;
  fullscreen?: boolean;
}>(), {
  titleId: '',
  titleClass: '',
  fullscreen: false
});

const emit = defineEmits<{
  toggleFullscreen: [];
  close: [];
}>();
</script>

<template>
  <div class="emis-overlay-header" :id="props.titleId || undefined">
    <div class="emis-overlay-title">
      <img class="emis-overlay-icon" :src="emisProjectIconUrl" alt="" aria-hidden="true" />
      <div class="emis-overlay-title-content">
        <slot>
          <span :class="[props.titleClass, 'emis-overlay-title-text']">{{ props.title }}</span>
        </slot>
      </div>
    </div>
    <div class="emis-overlay-actions">
      <ElButton
        text
        class="emis-overlay-icon-button"
        :aria-label="props.fullscreen ? '退出全屏' : '全屏显示'"
        :title="props.fullscreen ? '退出全屏' : '全屏显示'"
        @click="emit('toggleFullscreen')"
      >
        <ElIcon :size="18" aria-hidden="true">
          <ScaleToOriginal v-if="props.fullscreen" />
          <FullScreen v-else />
        </ElIcon>
      </ElButton>
      <ElButton
        text
        class="emis-overlay-icon-button emis-overlay-close-button"
        aria-label="关闭"
        title="关闭"
        @click="emit('close')"
      >
        <ElIcon :size="19" aria-hidden="true"><Close /></ElIcon>
      </ElButton>
    </div>
  </div>
</template>

<style>
.emis-overlay-header {
  display: flex;
  width: 100%;
  min-height: 54px;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 18px;
  color: #fff;
  background: #0c68d6;
}

.emis-overlay-title,
.emis-overlay-actions {
  display: flex;
  align-items: center;
}

.emis-overlay-title {
  flex: 1 1 auto;
  min-width: 0;
  gap: 9px;
}

.emis-overlay-title-content {
  min-width: 0;
  flex: 1 1 auto;
}

.emis-overlay-icon {
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  border-radius: 5px;
}

.emis-overlay-header .emis-overlay-title-text {
  display: block;
  overflow: hidden;
  color: #fff !important;
  font-size: 15px;
  font-weight: 650;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.emis-overlay-actions { gap: 2px; }
.emis-overlay-icon-button {
  --el-button-text-color: #fff;
  --el-button-hover-link-text-color: #fff;
  width: 34px;
  height: 34px;
  padding: 0;
  margin: 0;
  color: #fff !important;
  line-height: 1;
}
.emis-overlay-icon-button .el-button__text { display: inline-flex; color: #fff !important; line-height: 1; }
.emis-overlay-icon-button:hover { color: #fff !important; background: transparent !important; }
.emis-overlay-icon-button:focus-visible { color: #fff !important; background: transparent !important; outline: 2px solid rgb(255 255 255 / 72%); outline-offset: 2px; }
.emis-overlay-icon-button:hover .el-button__text,
.emis-overlay-icon-button:focus-visible .el-button__text { color: #fff !important; }
</style>
