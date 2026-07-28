<script setup lang="ts">
import {computed} from 'vue';
import {ElButton, ElTag} from 'element-plus';
import {useRoute, useRouter} from 'vue-router';

defineProps<{projectId: string}>();
const route = useRoute();
const router = useRouter();

const centerMap = {
  'chest-pain': {name: '胸痛中心', legacy: 'first-aid-chest', legacyType: '1'},
  stroke: {name: '卒中中心', legacy: 'apoplexy-patients', legacyType: '2'},
  trauma: {name: '创伤中心', legacy: 'traumatic-patients', legacyType: '3'}
} as const;
const center = computed(() => centerMap[route.params.centerType as keyof typeof centerMap] || null);
</script>

<template>
  <div class="workspace-page">
    <header class="page-heading">
      <div>
        <h1>{{ center?.name || '专病中心' }}</h1>
        <p>项目 {{ projectId }} · 急救类型 {{ center?.legacyType || '-' }}</p>
      </div>
      <ElButton @click="router.push('/first-aid/dashboard')">切换中心</ElButton>
    </header>
    <section v-if="center" class="workspace-section">
      <div class="section-heading"><h2>中心工作区</h2></div>
      <div class="domain-grid">
        <article class="domain-item">
          <div><strong>患者管理</strong><code>{{ center.legacy }}</code></div>
          <ElTag type="warning" effect="plain">迁移中</ElTag>
        </article>
        <article class="domain-item">
          <div><strong>动态表单</strong><code>center_type={{ center.legacyType }}</code></div>
          <ElButton type="primary" link @click="router.push({path: '/first-aid/dynamic-forms', query: {center_type: center.legacyType}})">进入</ElButton>
        </article>
      </div>
    </section>
    <section v-else class="state-panel" role="alert">
      <strong>未识别的急救中心</strong>
      <ElButton type="primary" @click="router.push('/first-aid/dashboard')">返回中心首页</ElButton>
    </section>
  </div>
</template>
