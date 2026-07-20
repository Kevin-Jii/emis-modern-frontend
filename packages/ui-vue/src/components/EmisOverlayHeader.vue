<script setup lang="ts">
import {ElButton} from 'element-plus';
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
      <span :class="[props.titleClass, 'emis-overlay-title-text']">{{ props.title }}</span>
    </div>
    <div class="emis-overlay-actions">
      <ElButton
        text
        class="emis-overlay-icon-button"
        :aria-label="props.fullscreen ? '退出全屏' : '全屏显示'"
        :title="props.fullscreen ? '退出全屏' : '全屏显示'"
        @click="emit('toggleFullscreen')"
      >
        <span aria-hidden="true">⛶</span>
      </ElButton>
      <ElButton
        text
        class="emis-overlay-icon-button emis-overlay-close-button"
        aria-label="关闭"
        title="关闭"
        @click="emit('close')"
      >
        <span aria-hidden="true">×</span>
      </ElButton>
    </div>
  </div>
</template>

<style scoped>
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
  min-width: 0;
  gap: 9px;
}

.emis-overlay-icon {
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  border-radius: 5px;
}

.emis-overlay-title-text {
  overflow: hidden;
  color: #fff;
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
  margin: 0;
  color: #fff !important;
  font-size: 23px;
  line-height: 1;
}
.emis-overlay-icon-button :deep(.el-button__text) { display: inline-flex; color: #fff !important; line-height: 1; }
.emis-overlay-icon-button:hover { color: #fff !important; background: transparent !important; }
.emis-overlay-icon-button:focus-visible { color: #fff !important; background: transparent !important; outline: 2px solid rgb(255 255 255 / 72%); outline-offset: 2px; }
.emis-overlay-icon-button:hover :deep(.el-button__text),
.emis-overlay-icon-button:focus-visible :deep(.el-button__text) { color: #fff !important; }
.emis-overlay-close-button { font-size: 29px; }
</style>
