<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {useRouter} from 'vue-router';
import {ElButton, ElTag} from 'element-plus';
import {Refresh, Warning} from '@element-plus/icons-vue';
import {
  fetchAestheticBootstrap,
  fetchDashboard,
  type AestheticApiContext,
  type AestheticBootstrap,
  type DashboardSnapshot
} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate} from '../business-date';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const router = useRouter();
const businessDate = ref(shanghaiBusinessDate());
const bootstrap = ref<AestheticBootstrap | null>(null);
const snapshot = ref<DashboardSnapshot | null>(null);
const bootstrapError = ref('');
const {isLoading, isForbidden, accessError, begin, fail, finish} = useRequestState();
const apiContext = computed<AestheticApiContext>(() => props);
const hasOperationalData = computed(() => Boolean(snapshot.value?.metrics.length || snapshot.value?.queues.length || snapshot.value?.alerts.length));

function statusLabel(status: string) {
  const labels: Record<string, string> = {ready: '已开放', planned: '待建设', migrating: '迁移中'};
  return labels[status.toLowerCase()] || status;
}

async function loadDashboard() {
  begin();
  bootstrapError.value = '';
  try {
    const [bootstrapResult, snapshotResult] = await Promise.allSettled([
      fetchAestheticBootstrap(apiContext.value),
      fetchDashboard(apiContext.value, businessDate.value)
    ]);
    if (bootstrapResult.status === 'fulfilled') {
      bootstrap.value = bootstrapResult.value;
    } else {
      bootstrap.value = null;
      bootstrapError.value = bootstrapResult.reason instanceof Error ? bootstrapResult.reason.message : '服务能力加载失败';
    }
    if (snapshotResult.status === 'fulfilled') {
      snapshot.value = snapshotResult.value;
    } else if (bootstrapResult.status === 'fulfilled') {
      snapshot.value = null;
      fail(snapshotResult.reason, '运营数据加载失败');
    } else {
      throw snapshotResult.reason;
    }
  } catch (error) {
    snapshot.value = null;
    fail(error, '运营首页加载失败');
  } finally {
    finish();
  }
}

function openQueue(route?: string) {
  if (route) {
    void router.push(route);
  }
}

onMounted(loadDashboard);
</script>

<template>
  <section class="workspace-page dashboard-page">
    <PageHeader title="运营首页" description="聚合今日到店、预约履约、治疗执行和待跟进事项。" :meta="`项目 ${projectId}`">
      <template #actions>
        <ElButton :icon="Refresh" circle title="刷新运营数据" @click="loadDashboard" />
      </template>
    </PageHeader>

    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" @retry="loadDashboard">
      <div v-if="snapshot?.metrics.length" class="metric-strip" aria-label="运营指标">
        <article v-for="metric in snapshot.metrics" :key="metric.key">
          <span>{{ metric.label }}</span>
          <strong>{{ metric.value }}<small v-if="metric.unit">{{ metric.unit }}</small></strong>
          <em v-if="metric.trend">{{ metric.trend }}</em>
        </article>
      </div>

      <div class="dashboard-grid">
        <section class="workspace-section">
          <header class="section-heading"><h2>待办队列</h2><span>{{ businessDate }}</span></header>
          <div v-if="snapshot?.queues.length" class="queue-list">
            <button v-for="queue in snapshot.queues" :key="queue.key" type="button" :disabled="!queue.route" @click="openQueue(queue.route)">
              <span>{{ queue.label }}</span>
              <strong>{{ queue.count }}</strong>
              <small v-if="queue.dueCount">其中逾期 {{ queue.dueCount }}</small>
            </button>
          </div>
          <div v-else class="inline-empty">当前日期没有待办队列数据</div>
        </section>

        <section class="workspace-section">
          <header class="section-heading"><h2>风险提醒</h2><span>按业务时间排序</span></header>
          <div v-if="snapshot?.alerts.length" class="alert-list">
            <article v-for="alert in snapshot.alerts" :key="alert.id">
              <Warning aria-hidden="true" />
              <div><strong>{{ alert.title }}</strong><span>{{ alert.description || '请进入对应业务核实。' }}</span></div>
              <time>{{ alert.occurredAt || '' }}</time>
            </article>
          </div>
          <div v-else class="inline-empty">当前没有需要处理的风险提醒</div>
        </section>
      </div>

      <section class="workspace-section capability-section">
        <header class="section-heading"><h2>服务能力</h2><span>数据来自医美服务 bootstrap</span></header>
        <div v-if="bootstrap?.modules.length" class="capability-list">
          <article v-for="module in bootstrap.modules" :key="module.key">
            <div><strong>{{ module.name }}</strong><code>{{ module.key }}</code></div>
            <ElTag :type="module.status.toLowerCase() === 'ready' ? 'success' : 'info'" effect="plain">{{ statusLabel(module.status) }}</ElTag>
          </article>
        </div>
        <div v-else class="inline-empty">{{ bootstrapError || '服务未返回能力清单' }}</div>
      </section>

      <section v-if="!hasOperationalData && accessError" class="service-notice" role="status">
        <strong>运营接口尚不可用</strong><span>{{ accessError }}</span>
      </section>
    </RequestState>
  </section>
</template>
