<script setup lang="ts">
import {ElButton} from 'element-plus';
import {useRouter} from 'vue-router';

const router = useRouter();
</script>

<template>
  <section class="context-state">
    <strong>页面不存在</strong>
    <span>当前地址未注册到 first-aid-web。</span>
    <ElButton type="primary" @click="router.replace('/first-aid/dashboard')">返回工作台</ElButton>
  </section>
</template>
