<script setup lang="ts">
import {onMounted, ref} from 'vue';
import {ElButton, ElTag, vLoading} from 'element-plus';
import {Refresh} from '@element-plus/icons-vue';
import {fetchFirstAidBootstrap, type FirstAidBootstrap, type FirstAidCapabilityStatus} from '../api/first-aid-api';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const data = ref<FirstAidBootstrap | null>(null);
const loading = ref(false);
const errorMessage = ref('');
const statusType: Record<FirstAidCapabilityStatus, 'success' | 'warning' | 'info'> = {
  READY: 'success', MIGRATING: 'warning', WAITING_BACKEND: 'info'
};

async function load() {
  loading.value = true;
  errorMessage.value = '';
  try {
    data.value = await fetchFirstAidBootstrap(props);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '迁移信息加载失败';
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="workspace-page" v-loading="loading">
    <header class="page-heading">
      <div><h1>迁移进度</h1><p>旧项目 emergency-vue</p></div>
      <ElButton :icon="Refresh" circle title="刷新" @click="load" />
    </header>
    <section v-if="errorMessage" class="state-panel is-error" role="alert">
      <strong>迁移信息加载失败</strong><span>{{ errorMessage }}</span>
    </section>
    <section v-else-if="data" class="workspace-section migration-list">
      <article v-for="item in data.capabilities" :key="item.key" class="migration-item">
        <div class="migration-title">
          <strong>{{ item.name }}</strong>
          <ElTag :type="statusType[item.status]" effect="plain">{{ item.status }}</ElTag>
        </div>
        <dl>
          <dt>旧模块</dt><dd>{{ item.legacyArea }}</dd>
          <dt>新路由</dt><dd><code>{{ item.route }}</code></dd>
          <dt>接口</dt><dd><code>{{ item.backendContract }}</code></dd>
        </dl>
      </article>
    </section>
  </div>
</template>
