<script setup lang="ts">
import {ElAlert} from 'element-plus';
</script>

<template>
  <section class="nursing-third-link-page">
    <h1>护理外部链接</h1>
    <ElAlert type="warning" :closable="false" title="旧版页面未提供可迁移的固定业务接口或安全外链地址，当前不生成外部跳转。" />
  </section>
</template>

<style scoped>
.nursing-third-link-page { min-height: 100%; padding: 22px; background: #fff; color: #203844; }
h1 { margin: 0 0 16px; font-size: 20px; }
</style>
