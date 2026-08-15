<script setup lang="ts">
import {useRouter} from 'vue-router';
import {ElButton} from 'element-plus';

const router = useRouter();
</script>

<template>
  <section class="not-found-page">
    <strong>页面不存在</strong>
    <span>当前地址未登记在医美运营系统路由中。</span>
    <ElButton type="primary" @click="router.push('/aesthetic/dashboard')">返回运营首页</ElButton>
  </section>
</template>
