<script setup lang="ts">
import {computed} from 'vue';
import {ElAlert} from 'element-plus';

const path = computed(() => window.location.pathname);
</script>

<template>
  <section class="nursing-unavailable-page">
    <h1>护理业务暂未接入</h1>
    <ElAlert type="warning" :closable="false" title="旧版页面依赖护理子平台专属接口，Go 后端当前尚未注册该业务资源；页面不会发起推测接口请求或展示 mock 数据。" />
    <p>当前路径：{{ path }}</p>
  </section>
</template>

<style scoped>
.nursing-unavailable-page { min-height: 100%; padding: 22px; background: #fff; color: #203844; }
h1 { margin: 0 0 16px; font-size: 20px; }
p { margin: 16px 0 0; color: #657983; font-size: 12px; overflow-wrap: anywhere; }
</style>
