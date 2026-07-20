<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {NOT_THIRD_LOGIN_MODULE, type NotThirdLoginApiContext, type NotThirdLoginEntry} from './not-third-login-contract';
import {NotThirdLoginApiError, resolveNotThirdLogin} from './not-third-login-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string};
type PageState = 'loading' | 'empty' | 'unavailable' | 'unauthorized' | 'forbidden' | 'error';

const props = defineProps<Props>();
const state = ref<PageState>('loading');
const errorMessage = ref('');
const requestStarted = ref(false);
const requestStatus = ref(0);
const query = new URLSearchParams(window.location.search);

const entry = computed<NotThirdLoginEntry>(() => ({
  employeeNo: (query.get('ygdm') || query.get('employeeNo') || query.get('empid') || '').trim(),
  systemId: (query.get('systemId') || query.get('systemid') || '').trim(),
  hospitalCode: (query.get('hospitalCode') || query.get('hospital_code') || '').trim(),
  legacyContextPresent: Boolean((query.get('CanShuZ') || '').trim())
}));

const missingFields = computed(() => [
  ['employeeNo', '员工工号'],
  ['systemId', '目标系统'],
  ['hospitalCode', '院区编码']
].filter(([key]) => !entry.value[key as keyof NotThirdLoginEntry]).map(([, label]) => label));

const apiContext = computed<NotThirdLoginApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const stateLabel = computed(() => ({
  loading: '正在核验入口',
  empty: '链接信息不完整',
  unavailable: '后端能力未就绪',
  unauthorized: '需要重新登录',
  forbidden: '没有入口权限',
  error: `${requestStatus.value || '网络'} 错误`
}[state.value]));

const stateTitle = computed(() => ({
  loading: '正在核验第三方登录入口',
  empty: '无法安全建立登录上下文',
  unavailable: '第三方登录暂未接入',
  unauthorized: '登录状态已失效',
  forbidden: '当前账号没有入口权限',
  error: '入口请求失败'
}[state.value]));

const stateDescription = computed(() => ({
  loading: '正在请求项目级真实接口，不会在浏览器生成令牌或猜测目标地址。',
  empty: '当前链接缺少旧版入口所需的非密钥参数，或包含尚未验证的加密上下文。',
  unavailable: '旧版依赖的免密身份提供方、令牌签发和动态菜单契约尚未形成可验证的 Go 服务边界。',
  unauthorized: '当前标签页没有有效的项目 Bearer Token，请返回统一认证入口重新进入。',
  forbidden: '后端已拒绝本项目的入口访问，请联系管理员授予项目级入口权限。',
  error: errorMessage.value || '服务没有返回可用的入口响应。'
}[state.value]));

async function checkEntry() {
  errorMessage.value = '';
  requestStatus.value = 0;
  if (!props.projectId || missingFields.value.length) {
    state.value = 'empty';
    return;
  }
  state.value = 'loading';
  requestStarted.value = true;
  try {
    await resolveNotThirdLogin(apiContext.value, entry.value);
    state.value = 'unavailable';
    errorMessage.value = '接口未返回登录结果。';
  } catch (error) {
    requestStatus.value = error instanceof NotThirdLoginApiError ? error.status : 0;
    errorMessage.value = error instanceof Error ? error.message : '无法读取第三方登录接口响应';
    if (error instanceof NotThirdLoginApiError && (error.status === 501 || error.errorCode === 'NOT_IMPLEMENTED')) {
      state.value = 'unavailable';
    } else if (requestStatus.value === 401) {
      state.value = 'unauthorized';
    } else if (requestStatus.value === 403) {
      state.value = 'forbidden';
    } else {
      state.value = 'error';
    }
  }
}

onMounted(checkEntry);
</script>

<template>
  <main class="not-third-login" :data-state="state" aria-labelledby="not-third-login-title">
    <div class="not-third-login__content">
      <header class="not-third-login__header">
        <div>
          <p class="not-third-login__eyebrow">第三方登录 / 安全入口</p>
          <h1 id="not-third-login-title">{{ stateTitle }}</h1>
          <p class="not-third-login__lead">{{ stateDescription }}</p>
        </div>
        <span class="not-third-login__badge" role="status">{{ stateLabel }}</span>
      </header>

      <div v-if="state === 'loading'" class="not-third-login__loading" aria-live="polite">
        <span class="not-third-login__loading-bar" aria-hidden="true"></span>
        <span>正在读取真实服务状态，请稍候。</span>
      </div>

      <section v-else class="not-third-login__section" aria-labelledby="not-third-login-context-title">
        <div class="not-third-login__section-heading">
          <div>
            <h2 id="not-third-login-context-title">入口上下文</h2>
            <p>仅展示非密码参数；旧版 `CanShuZ` 加密值不会在页面解密、存储或回显。</p>
          </div>
          <button v-if="requestStarted" type="button" @click="checkEntry">重新检查</button>
        </div>

        <dl class="not-third-login__details">
          <div><dt>员工工号</dt><dd>{{ entry.employeeNo || '未提供' }}</dd></div>
          <div><dt>目标系统</dt><dd><code>{{ entry.systemId || '未提供' }}</code></dd></div>
          <div><dt>院区编码</dt><dd><code>{{ entry.hospitalCode || '未提供' }}</code></dd></div>
          <div><dt>项目 ID</dt><dd><code>{{ props.projectId || '未提供' }}</code></dd></div>
          <div><dt>加密上下文</dt><dd>{{ entry.legacyContextPresent ? '已提供，未解密' : '未提供' }}</dd></div>
          <div><dt>模块表</dt><dd><code>{{ NOT_THIRD_LOGIN_MODULE.tableName }}</code></dd></div>
        </dl>

        <div v-if="state === 'empty'" class="not-third-login__message is-warning" role="alert">
          <h2>缺少必要参数</h2>
          <p>请从已登录的统一平台重新打开，不要手工拼接登录参数。</p>
          <p class="not-third-login__detail">缺少：{{ missingFields.length ? missingFields.join('、') : '项目 ID' }}</p>
        </div>
        <div v-else-if="state === 'unavailable'" class="not-third-login__message is-warning" role="alert">
          <h2>服务已明确停止在安全边界</h2>
          <p>后端未创建会话，也未返回密码、令牌、第三方地址或业务数据。</p>
          <p class="not-third-login__detail">{{ errorMessage }}</p>
        </div>
        <div v-else-if="state === 'unauthorized' || state === 'forbidden'" class="not-third-login__message is-danger" role="alert">
          <h2>{{ stateTitle }}</h2>
          <p>{{ stateDescription }}</p>
          <p class="not-third-login__detail">{{ errorMessage }}</p>
        </div>
        <div v-else class="not-third-login__message is-danger" role="alert">
          <h2>{{ stateTitle }}</h2>
          <p>{{ stateDescription }}</p>
          <p class="not-third-login__detail">{{ errorMessage }}</p>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.not-third-login { min-height: 100%; padding: 32px 36px 48px; background: #f4f7f8; color: #172a33; }
.not-third-login__content { width: min(1040px, 100%); margin: 0 auto; }
.not-third-login__header { display: flex; align-items: flex-start; justify-content: space-between; gap: 28px; padding: 22px 0 24px; border-bottom: 1px solid #dbe5e8; }
.not-third-login__eyebrow { margin: 0 0 9px; color: #59737c; font-size: 12px; font-weight: 700; letter-spacing: .06em; }
h1, h2, p, dl { margin-top: 0; } h1 { margin-bottom: 10px; color: #12313b; font-size: 28px; line-height: 1.25; text-wrap: balance; } h2 { margin-bottom: 8px; color: #173640; font-size: 18px; line-height: 1.35; text-wrap: balance; } p { color: #48616a; font-size: 13px; line-height: 1.65; }
.not-third-login__lead { max-width: 68ch; margin-bottom: 0; font-size: 14px; }
.not-third-login__badge { flex: 0 0 auto; padding: 7px 11px; border: 1px solid #e1a25a; border-radius: 999px; color: #8b4d0e; background: #fff7eb; font-size: 12px; font-weight: 700; white-space: nowrap; }
.not-third-login[data-state='loading'] .not-third-login__badge { border-color: #b7d4dc; color: #326875; background: #edf7f9; }
.not-third-login[data-state='unavailable'] .not-third-login__badge, .not-third-login[data-state='empty'] .not-third-login__badge { border-color: #e1a25a; color: #8b4d0e; background: #fff7eb; }
.not-third-login[data-state='unauthorized'] .not-third-login__badge, .not-third-login[data-state='forbidden'] .not-third-login__badge, .not-third-login[data-state='error'] .not-third-login__badge { border-color: #e3b6ad; color: #8b3427; background: #fff3f0; }
.not-third-login__loading { display: flex; align-items: center; gap: 12px; min-height: 112px; margin-top: 28px; padding: 24px; border: 1px solid #dbe5e8; background: #fff; color: #48616a; font-size: 13px; }
.not-third-login__loading-bar { width: 120px; height: 5px; overflow: hidden; background: #dceeed; border-radius: 3px; }
.not-third-login__loading-bar::after { display: block; width: 48px; height: 100%; content: ''; background: #0b9188; animation: not-third-login-loading 1.1s ease-in-out infinite; }
.not-third-login__section { margin-top: 28px; padding: 24px; border: 1px solid #dbe5e8; background: #fff; }
.not-third-login__section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; }
.not-third-login__section-heading p { margin-bottom: 0; }
button { flex: 0 0 auto; min-height: 34px; padding: 0 13px; border: 1px solid #2d7f8d; border-radius: 4px; color: #fff; background: #287384; font: inherit; font-size: 13px; cursor: pointer; }
button:hover { background: #1f606d; } button:focus-visible { outline: 3px solid #9ed8df; outline-offset: 2px; }
.not-third-login__details { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 28px; margin: 24px 0 0; padding-top: 20px; border-top: 1px solid #e6edef; }
.not-third-login__details div { min-width: 0; } dt { color: #607881; font-size: 12px; } dd { margin: 7px 0 0; color: #173640; font-size: 14px; overflow-wrap: anywhere; } code { color: #245b68; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; overflow-wrap: anywhere; }
.not-third-login__message { margin-top: 24px; padding: 18px 20px; border: 1px solid #e3b6ad; background: #fff3f0; } .not-third-login__message.is-warning { border-color: #e1a25a; background: #fffaf0; } .not-third-login__message h2 { color: #42352b; } .not-third-login__message p:last-child { margin-bottom: 0; } .not-third-login__detail { color: #6d5252; overflow-wrap: anywhere; }
@keyframes not-third-login-loading { from { transform: translateX(-48px); } to { transform: translateX(120px); } }
@media (max-width: 760px) { .not-third-login { padding: 20px 18px 32px; } .not-third-login__header { flex-direction: column; gap: 16px; } .not-third-login__details { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 500px) { .not-third-login__section { padding: 18px; } .not-third-login__section-heading { flex-direction: column; } .not-third-login__details { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) { .not-third-login__loading-bar::after { animation: none; } }
</style>
