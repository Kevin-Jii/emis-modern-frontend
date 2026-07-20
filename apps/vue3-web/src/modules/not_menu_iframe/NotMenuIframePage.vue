<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {ElButton, ElSkeleton} from 'element-plus';
import {
  getNotMenuIframeAvailability,
  NotMenuIframeApiError,
  type NotMenuIframeApiContext,
  type NotMenuIframeAvailability
} from './not-menu-iframe-api';

type Props = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
};

type PageState = 'loading' | 'ready' | 'empty' | 'unavailable' | 'permission' | 'error';

const props = defineProps<Props>();
const state = ref<PageState>('loading');
const errorMessage = ref('');
const availability = ref<NotMenuIframeAvailability | null>(null);
const iframeLoaded = ref(false);

const context = computed<NotMenuIframeApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const iframeUrl = computed(() => {
  const rawUrl = availability.value?.targetUrl?.trim();
  if (!rawUrl) return '';
  try {
    const url = new URL(rawUrl, window.location.origin);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
});

const stateTitle = computed(() => ({
  loading: '正在核验嵌入页面',
  ready: '嵌入页面已就绪',
  empty: '暂无可嵌入地址',
  unavailable: '嵌入页面暂未接入',
  permission: '无权访问嵌入页面',
  error: '嵌入页面加载失败'
}[state.value]));

const stateDescription = computed(() => {
  if (state.value === 'unavailable') return availability.value?.reason || '当前后端没有可验证的第三方页面地址契约。';
  if (state.value === 'permission') return '当前项目会话没有 NOT_MENU_IFRAME 的查询权限，请联系项目管理员。';
  if (state.value === 'empty') return '权限接口已响应，但没有返回可安全加载的页面地址。';
  if (state.value === 'error') return errorMessage.value || '请稍后重试，或联系系统管理员。';
  return '';
});

function isSafeIframeUrl(value: string) {
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

async function load() {
  state.value = 'loading';
  errorMessage.value = '';
  availability.value = null;
  iframeLoaded.value = false;
  try {
    const data = await getNotMenuIframeAvailability(context.value);
    availability.value = data;
    if (!data || !data.targetUrl?.trim()) {
      state.value = 'empty';
      return;
    }
    if (!isSafeIframeUrl(data.targetUrl)) {
      state.value = 'error';
      errorMessage.value = '接口返回的嵌入地址协议无效，页面未加载。';
      return;
    }
    state.value = 'ready';
  } catch (error) {
    if (error instanceof NotMenuIframeApiError && error.status === 403) {
      state.value = 'permission';
      errorMessage.value = error.message;
      return;
    }
    if (error instanceof NotMenuIframeApiError && error.errorCode === 'NOT_IMPLEMENTED') {
      availability.value = error.data || null;
      state.value = 'unavailable';
      return;
    }
    state.value = 'error';
    errorMessage.value = error instanceof Error ? error.message : '嵌入页面接口请求失败';
  }
}

onMounted(() => void load());
</script>

<template>
  <section class="not-menu-iframe" data-testid="not-menu-iframe-page" aria-labelledby="not-menu-iframe-title">
    <header class="not-menu-iframe__header">
      <div>
        <p class="not-menu-iframe__kicker">not-menu-iframe / 嵌入页面</p>
        <h1 id="not-menu-iframe-title">{{ stateTitle }}</h1>
        <p v-if="stateDescription" class="not-menu-iframe__description">{{ stateDescription }}</p>
      </div>
      <ElButton
        v-if="state !== 'loading' && state !== 'ready'"
        type="primary"
        plain
        aria-label="重新加载嵌入页面"
        @click="load"
      >
        重新加载
      </ElButton>
    </header>

    <div v-if="state === 'loading'" class="not-menu-iframe__loading" data-testid="not-menu-iframe-loading" aria-live="polite">
      <ElSkeleton :rows="5" animated />
      <span>正在请求项目级嵌入页面能力</span>
    </div>

    <div v-else-if="state === 'ready' && iframeUrl" class="not-menu-iframe__frame-wrap" data-testid="not-menu-iframe-frame">
      <div v-if="!iframeLoaded" class="not-menu-iframe__frame-loading" aria-live="polite">正在加载嵌入页面</div>
      <iframe
        :src="iframeUrl"
        title="EMIS 嵌入页面"
        referrerpolicy="strict-origin-when-cross-origin"
        @load="iframeLoaded = true"
      />
    </div>

    <div v-else class="not-menu-iframe__state" :class="`is-${state}`" data-testid="not-menu-iframe-state" role="status">
      <span class="not-menu-iframe__state-mark" aria-hidden="true">!</span>
      <strong>{{ stateTitle }}</strong>
      <p>{{ stateDescription }}</p>
      <dl>
        <div><dt>模块</dt><dd><code>NOT_MENU_IFRAME</code></dd></div>
        <div><dt>来源前缀</dt><dd><code>not-menu-iframe</code></dd></div>
        <div><dt>数据表登记</dt><dd><code>emis_not_menu_iframe</code></dd></div>
      </dl>
    </div>
  </section>
</template>

<style scoped>
.not-menu-iframe {
  min-height: 100%;
  padding: 24px 28px 28px;
  background: #f4f7f8;
  color: #18242b;
}

.not-menu-iframe__header,
.not-menu-iframe__frame-wrap,
.not-menu-iframe__loading,
.not-menu-iframe__state {
  width: min(1240px, 100%);
  margin: 0 auto;
}

.not-menu-iframe__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 18px;
  border-bottom: 1px solid #d9e2e5;
}

.not-menu-iframe__kicker { margin: 0 0 6px; color: #087f78; font-size: 12px; font-weight: 700; }
h1 { margin: 0; font-size: 22px; line-height: 1.35; font-weight: 700; text-wrap: balance; }
.not-menu-iframe__description { max-width: 70ch; margin: 8px 0 0; color: #52636a; font-size: 13px; line-height: 1.6; }
.not-menu-iframe__frame-wrap { position: relative; min-height: calc(100vh - 126px); margin-top: 18px; overflow: hidden; background: #fff; border: 1px solid #d5e0e2; }
.not-menu-iframe__frame-wrap iframe { display: block; width: 100%; min-height: calc(100vh - 126px); border: 0; background: #fff; }
.not-menu-iframe__frame-loading { position: absolute; inset: 0 auto auto 0; z-index: 1; width: 100%; padding: 8px 12px; color: #52636a; background: #f7faf9; border-bottom: 1px solid #d5e0e2; font-size: 12px; }
.not-menu-iframe__loading { display: grid; gap: 14px; margin-top: 18px; padding: 28px; background: #fff; border: 1px solid #d5e0e2; }
.not-menu-iframe__loading span { color: #52636a; font-size: 13px; }
.not-menu-iframe__state { display: grid; justify-items: start; gap: 10px; margin-top: 18px; padding: 34px; background: #fff; border: 1px solid #d5e0e2; }
.not-menu-iframe__state-mark { color: #087f78; font-size: 24px; }
.not-menu-iframe__state strong { font-size: 18px; }
.not-menu-iframe__state p { max-width: 70ch; margin: 0; color: #52636a; font-size: 13px; line-height: 1.65; }
.not-menu-iframe__state dl { display: grid; width: 100%; max-width: 680px; margin: 10px 0 0; }
.not-menu-iframe__state dl div { display: grid; grid-template-columns: 100px 1fr; gap: 12px; padding: 10px 0; border-top: 1px solid #edf2f2; }
.not-menu-iframe__state dt { color: #66777d; font-size: 12px; }
.not-menu-iframe__state dd { margin: 0; color: #30434a; font-size: 13px; overflow-wrap: anywhere; }
.not-menu-iframe__state.is-permission { border-color: #e6c7a4; }
.not-menu-iframe__state.is-error { border-color: #e4b8b8; }

@media (max-width: 640px) {
  .not-menu-iframe { padding: 18px 16px 22px; }
  .not-menu-iframe__header { flex-direction: column; }
  .not-menu-iframe__header .el-button { align-self: flex-start; }
  .not-menu-iframe__state { padding: 24px 20px; }
  .not-menu-iframe__state dl div { grid-template-columns: 1fr; gap: 4px; }
}

@media (prefers-reduced-motion: reduce) {
  .not-menu-iframe :deep(*) { animation: none !important; transition: none !important; }
}
</style>
