<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import type {AuthUser} from '@emis/shared-store';
import {
  getNotMenuPermissionAvailability,
  NotMenuPermissionApiError
} from './not-menu-permission-api';
import {
  NOT_MENU_PERMISSION_MODULE,
  type NotMenuPermissionApiContext,
  type NotMenuPermissionAvailability
} from './not-menu-permission-contract';

type Props = {
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

const props = defineProps<Props>();
const state = ref<'loading' | 'unavailable' | 'empty' | 'unauthorized' | 'forbidden' | 'error' | 'ready'>('loading');
const errorMessage = ref('');
const availability = ref<NotMenuPermissionAvailability>();
const requestStatus = ref(0);
const apiContext = computed<NotMenuPermissionApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));

const query = new URLSearchParams(window.location.search);
const systemId = query.get('systemId') || query.get('systemid') || '未传入';
const projectId = query.get('projectId') || query.get('project_id') || '未传入';

const stateTitle = computed(() => ({
  loading: '正在核验权限中转能力',
  unavailable: '当前后端暂不提供权限中转业务',
  empty: '后端未返回迁移能力描述',
  unauthorized: '登录已失效',
  forbidden: '当前账号没有访问权限',
  error: '权限中转接口暂时不可用',
  ready: '权限中转能力已登记'
}[state.value]));

const stateDescription = computed(() => ({
  loading: '正在读取真实服务状态，不会生成本地菜单或权限数据。',
  unavailable: '旧版页面只有平台状态初始化和动态菜单跳转逻辑，缺少可验证的业务 REST 契约。',
  empty: '服务已响应，但没有返回可用于继续跳转的能力描述。',
  unauthorized: '当前请求没有有效的 Bearer Token，请重新从统一平台进入。',
  forbidden: '服务拒绝了当前账号的请求，请联系管理员确认项目会话权限。',
  error: errorMessage.value || '请稍后重试；页面不会使用模拟数据替代服务响应。',
  ready: '服务已返回能力描述，但旧版中转页仍不包含可渲染的业务数据。'
}[state.value]));

const badgeLabel = computed(() => ({
  loading: '加载中', unavailable: '501 未实现', empty: '空响应', unauthorized: '401 未认证',
  forbidden: '403 无权限', error: `${requestStatus.value || '网络'} 错误`, ready: '已登记'
}[state.value]));

async function load() {
  state.value = 'loading';
  errorMessage.value = '';
  try {
    const result = await getNotMenuPermissionAvailability(apiContext.value);
    requestStatus.value = result.httpStatus;
    availability.value = result.availability;
    if (!result.availability) {
      state.value = 'empty';
    } else if (result.httpStatus === 501 || result.availability.status === 'unavailable') {
      state.value = 'unavailable';
    } else {
      state.value = 'ready';
    }
  } catch (error) {
    requestStatus.value = error instanceof NotMenuPermissionApiError ? error.status : 0;
    errorMessage.value = error instanceof Error ? error.message : '未知接口错误';
    state.value = requestStatus.value === 401 ? 'unauthorized' : requestStatus.value === 403 ? 'forbidden' : 'error';
  }
}

onMounted(load);
</script>

<template>
  <section class="not-menu-permission" :data-state="state" aria-labelledby="not-menu-permission-title">
    <div class="not-menu-permission__content">
      <header class="not-menu-permission__header">
        <div>
          <p class="not-menu-permission__eyebrow">权限中转 / 服务状态</p>
          <h1 id="not-menu-permission-title">{{ stateTitle }}</h1>
          <p class="not-menu-permission__lead">{{ stateDescription }}</p>
        </div>
        <span class="not-menu-permission__badge" role="status">{{ badgeLabel }}</span>
      </header>

      <div v-if="state === 'loading'" class="not-menu-permission__loading" aria-label="正在加载">
        <span></span><span></span><span></span>
      </div>

      <template v-else>
        <dl class="not-menu-permission__context">
          <div><dt>模块</dt><dd><code>{{ NOT_MENU_PERMISSION_MODULE.moduleCode }}</code></dd></div>
          <div><dt>旧版路由</dt><dd><code>{{ NOT_MENU_PERMISSION_MODULE.legacyRoute }}</code></dd></div>
          <div><dt>系统参数</dt><dd><code>{{ systemId }}</code></dd></div>
          <div><dt>项目参数</dt><dd><code>{{ projectId }}</code></dd></div>
        </dl>

        <section class="not-menu-permission__section" aria-labelledby="boundary-title">
          <div class="not-menu-permission__section-heading">
            <div>
              <h2 id="boundary-title">迁移边界</h2>
              <p>当前页面只反映服务真实响应；它不展示虚构的菜单、角色或权限列表。</p>
            </div>
            <button v-if="state === 'error' || state === 'unauthorized' || state === 'forbidden'" type="button" @click="load">重新检查</button>
          </div>
          <dl v-if="availability" class="not-menu-permission__details">
            <div><dt>服务状态</dt><dd>{{ availability.status }}</dd></div>
            <div><dt>接口响应</dt><dd>HTTP {{ requestStatus }}</dd></div>
            <div><dt>来源前缀</dt><dd><code>{{ availability.sourcePrefix }}</code></dd></div>
            <div><dt>数据表契约</dt><dd><code>{{ availability.tableName }}</code></dd></div>
            <div><dt>状态说明</dt><dd>{{ availability.message }}</dd></div>
          </dl>
          <p v-else class="not-menu-permission__empty">没有可显示的迁移能力数据。</p>
        </section>

        <p v-if="errorMessage" class="not-menu-permission__error" role="alert">{{ errorMessage }}</p>
      </template>
    </div>
  </section>
</template>

<style scoped>
.not-menu-permission {
  min-height: 100%;
  padding: 32px 36px 48px;
  background: #f4f7f8;
  color: #172a33;
}

.not-menu-permission__content { width: min(1040px, 100%); margin: 0 auto; }
.not-menu-permission__header {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 28px;
  padding: 22px 0 24px; border-bottom: 1px solid #dbe5e8;
}
.not-menu-permission__eyebrow { margin: 0 0 9px; color: #59737c; font-size: 12px; font-weight: 700; letter-spacing: .06em; }
h1 { margin: 0; color: #12313b; font-size: 28px; font-weight: 700; line-height: 1.25; text-wrap: balance; }
.not-menu-permission__lead { max-width: 68ch; margin: 12px 0 0; color: #48616a; font-size: 14px; line-height: 1.7; }
.not-menu-permission__badge { flex: 0 0 auto; padding: 7px 11px; border: 1px solid #e1a25a; border-radius: 999px; color: #8b4d0e; background: #fff7eb; font-size: 12px; font-weight: 700; white-space: nowrap; }
.not-menu-permission[data-state='loading'] .not-menu-permission__badge { border-color: #b7d4dc; color: #326875; background: #edf7f9; }
.not-menu-permission[data-state='ready'] .not-menu-permission__badge { border-color: #9bc9ad; color: #21633a; background: #eff9f2; }
.not-menu-permission__context { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px; margin: 28px 0; background: #dbe5e8; border: 1px solid #dbe5e8; }
.not-menu-permission__context div { min-width: 0; padding: 16px; background: #fff; }
dt { color: #607881; font-size: 12px; }
dd { margin: 7px 0 0; color: #173640; font-size: 14px; overflow-wrap: anywhere; }
code { color: #245b68; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; overflow-wrap: anywhere; }
.not-menu-permission__section { padding: 24px; border: 1px solid #dbe5e8; background: #fff; }
.not-menu-permission__section-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; }
h2 { margin: 0; color: #173640; font-size: 18px; line-height: 1.35; }
.not-menu-permission__section-heading p { margin: 7px 0 0; color: #607881; font-size: 13px; line-height: 1.6; }
button { flex: 0 0 auto; min-height: 34px; padding: 0 13px; border: 1px solid #2d7f8d; border-radius: 4px; color: #fff; background: #287384; font: inherit; font-size: 13px; cursor: pointer; }
button:hover { background: #1f606d; }
button:focus-visible { outline: 3px solid #9ed8df; outline-offset: 2px; }
.not-menu-permission__details { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 28px; margin: 24px 0 0; padding-top: 20px; border-top: 1px solid #e6edef; }
.not-menu-permission__details div { min-width: 0; }
.not-menu-permission__empty { margin: 22px 0 0; padding: 18px; color: #607881; background: #f4f7f8; font-size: 13px; }
.not-menu-permission__error { margin: 16px 0 0; padding: 12px 14px; border: 1px solid #e3b6ad; color: #8b3427; background: #fff3f0; font-size: 13px; line-height: 1.6; }
.not-menu-permission__loading { display: grid; gap: 12px; margin: 28px 0; padding: 24px; border: 1px solid #dbe5e8; background: #fff; }
.not-menu-permission__loading span { display: block; height: 13px; max-width: 72%; background: #e7eef0; animation: not-menu-permission-pulse 1.2s ease-in-out infinite; }
.not-menu-permission__loading span:nth-child(2) { max-width: 48%; animation-delay: 120ms; }
.not-menu-permission__loading span:nth-child(3) { max-width: 61%; animation-delay: 240ms; }
@keyframes not-menu-permission-pulse { 50% { opacity: .48; } }
@media (max-width: 760px) {
  .not-menu-permission { padding: 20px 18px 32px; }
  .not-menu-permission__header { flex-direction: column; gap: 16px; }
  .not-menu-permission__context { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 500px) {
  .not-menu-permission__context, .not-menu-permission__details { grid-template-columns: 1fr; }
  .not-menu-permission__section { padding: 18px; }
  .not-menu-permission__section-heading { flex-direction: column; }
}
@media (prefers-reduced-motion: reduce) { .not-menu-permission__loading span { animation: none; } }
</style>
