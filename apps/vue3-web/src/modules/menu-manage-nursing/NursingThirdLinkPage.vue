<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {ElButton, ElTag} from 'element-plus';
import {Link} from '@element-plus/icons-vue';
import NursingPatientContextMenu from './components/NursingPatientContextMenu.vue';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string};

const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const isLoading = ref(false);
const statusCode = ref<number | null>(null);
const errorCode = ref('');
const message = ref('正在核对护理外部链接契约。');

const hasProject = computed(() => Boolean(props.projectId.trim()));

async function loadExternalFormsStatus() {
  statusCode.value = null;
  errorCode.value = '';
  if (!hasProject.value) {
    message.value = '未配置项目 ID，无法核对护理外部链接契约。';
    return;
  }
  isLoading.value = true;
  try {
    const base = props.apiBaseUrl.replace(/\/$/, '');
    const target = `${base}/v1/projects/${encodeURIComponent(props.projectId)}/nursing-management/external-forms`;
    const headers: Record<string, string> = {Accept: 'application/json'};
    if (props.accessToken) headers.Authorization = `Bearer ${props.accessToken}`;
    const response = await fetch(target, {credentials: 'include', headers});
    statusCode.value = response.status;
    let payload: {message?: string; msg?: string; errorCode?: string} = {};
    try {
      payload = await response.json() as {message?: string; msg?: string; errorCode?: string};
    } catch {
      message.value = `护理外部链接接口返回了无法识别的响应（HTTP ${response.status}）`;
      return;
    }
    errorCode.value = payload.errorCode || '';
    message.value = payload.message || payload.msg || `护理外部链接接口返回 HTTP ${response.status}`;
  } catch (error) {
    message.value = error instanceof Error ? error.message : '护理外部链接接口请求失败';
  } finally {
    isLoading.value = false;
  }
}

function openNurseWorkstation() {
  void router.push({path: '/nurse/order-execution', query: route.query});
}

watch(() => [props.projectId, props.accessToken], () => { void loadExternalFormsStatus(); });
onMounted(loadExternalFormsStatus);
</script>

<template>
  <section class="nursing-third-link-page">
    <NursingPatientContextMenu />

    <div class="nursing-third-link-page__body">
      <header class="nursing-third-link-page__header">
        <div>
          <p class="nursing-third-link-page__kicker">护理管理 / 外部依赖</p>
          <h1>护理外部链接</h1>
          <p class="nursing-third-link-page__lead">旧版第三方护理单没有可验证的固定服务地址和鉴权契约。本页只展示后端真实阻塞结果，不生成外部跳转。</p>
        </div>
        <ElTag type="warning" effect="plain">WAITING_EXTERNAL</ElTag>
      </header>

      <section class="nursing-third-link-page__notice" role="status" :aria-busy="isLoading">
        <span class="nursing-third-link-page__icon" aria-hidden="true"><Link /></span>
        <div>
          <strong>{{ isLoading ? '正在核对外部契约' : '外部护理单当前不可用' }}</strong>
          <p>{{ message }}</p>
        </div>
      </section>

      <dl class="nursing-third-link-page__details">
        <div>
          <dt>核对接口</dt>
          <dd>GET /api/v1/projects/{projectId}/nursing-management/external-forms</dd>
        </div>
        <div>
          <dt>HTTP 状态</dt>
          <dd>{{ statusCode === null ? '尚未返回' : statusCode }}</dd>
        </div>
        <div>
          <dt>错误码</dt>
          <dd>{{ errorCode || '后端未返回错误码' }}</dd>
        </div>
        <div>
          <dt>当前路径</dt>
          <dd>{{ route.path }}</dd>
        </div>
        <div>
          <dt>接入条件</dt>
          <dd>提供可验证的第三方服务地址、鉴权方式和失败契约后，才允许生成受控外链。</dd>
        </div>
      </dl>

      <div class="nursing-third-link-page__actions">
        <ElButton type="primary" @click="openNurseWorkstation">返回护士工作站</ElButton>
        <ElButton :loading="isLoading" @click="loadExternalFormsStatus">重新核对契约</ElButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.nursing-third-link-page { min-height: 100%; color: #233944; background: #f4f7f9; }
.nursing-third-link-page__body { width: min(880px, calc(100% - 48px)); margin: 0 auto; padding: 28px 0 40px; }
.nursing-third-link-page__header { display: flex; justify-content: space-between; gap: 18px; align-items: flex-start; }
.nursing-third-link-page__kicker { margin: 0 0 8px; color: #0b67b2; font-size: 12px; font-weight: 700; }
.nursing-third-link-page h1 { margin: 0; font-size: 24px; line-height: 1.3; }
.nursing-third-link-page__lead { max-width: 640px; margin: 10px 0 0; color: #5d717a; font-size: 13px; line-height: 1.7; }
.nursing-third-link-page__notice {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 14px;
  margin-top: 22px;
  padding: 16px 18px;
  border: 1px solid #f0d7a8;
  background: #fff8eb;
}
.nursing-third-link-page__icon {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  color: #a15c07;
  background: #fff;
}
.nursing-third-link-page__icon svg { width: 22px; height: 22px; }
.nursing-third-link-page__notice strong { color: #7a4b08; font-size: 14px; }
.nursing-third-link-page__notice p { margin: 6px 0 0; color: #7a5a2a; font-size: 12px; line-height: 1.65; overflow-wrap: anywhere; }
.nursing-third-link-page__details { display: grid; gap: 0; margin: 22px 0 0; border: 1px solid #dbe4e8; background: #fff; }
.nursing-third-link-page__details div { display: grid; grid-template-columns: 108px minmax(0, 1fr); gap: 12px; padding: 12px 16px; border-top: 1px solid #eef3f5; }
.nursing-third-link-page__details div:first-child { border-top: 0; }
.nursing-third-link-page__details dt { color: #6b7c84; font-size: 12px; }
.nursing-third-link-page__details dd { margin: 0; color: #294752; font-size: 13px; line-height: 1.55; overflow-wrap: anywhere; }
.nursing-third-link-page__actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }

@media (max-width: 640px) {
  .nursing-third-link-page__body { width: calc(100% - 32px); padding-top: 20px; }
  .nursing-third-link-page__header { display: block; }
  .nursing-third-link-page__header :deep(.el-tag) { margin-top: 12px; }
  .nursing-third-link-page__notice { grid-template-columns: 1fr; }
  .nursing-third-link-page__details div { grid-template-columns: 1fr; gap: 4px; }
}
</style>
