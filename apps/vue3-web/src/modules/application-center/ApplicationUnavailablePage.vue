<script setup lang="ts">
import {Warning} from '@element-plus/icons-vue';
</script>

<template>
  <section class="unavailable-page" role="status">
    <Warning aria-hidden="true" />
    <strong>功能组件未发布</strong>
    <span>当前菜单引用的组件不在本版本可执行清单中。</span>
  </section>
</template>

<style scoped>
.unavailable-page { display: grid; min-height: 420px; place-content: center; justify-items: center; gap: 10px; padding: 32px; color: #71808e; text-align: center; }
.unavailable-page svg { width: 30px; height: 30px; color: #b7791f; }
.unavailable-page strong { color: #2d3c49; font-size: 17px; }
.unavailable-page span { font-size: 13px; }
</style>
