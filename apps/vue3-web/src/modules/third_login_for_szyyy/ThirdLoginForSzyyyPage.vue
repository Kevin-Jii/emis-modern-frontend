<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {
  checkThirdLoginForSzyyy,
  ThirdLoginForSzyyyApiError,
  type ThirdLoginForSzyyyApiContext
} from './third-login-for-szyyy-api';
import {
  THIRD_LOGIN_FOR_SZYYY_MODULE,
  type ThirdLoginForSzyyyEntry,
  type ThirdLoginForSzyyyAvailability
} from './third-login-for-szyyy-contract';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string};
type PageState = 'loading' | 'empty' | 'unavailable' | 'unauthorized' | 'forbidden' | 'error';

const props = defineProps<Props>();
const query = new URLSearchParams(window.location.search);
const state = ref<PageState>('loading');
const errorMessage = ref('');
const httpStatus = ref(0);
const availability = ref<ThirdLoginForSzyyyAvailability>();

function queryValue(...keys: string[]) {
  for (const key of keys) {
    const value = query.get(key)?.trim();
    if (value) return value;
  }
  return '';
}

const entry = computed<ThirdLoginForSzyyyEntry>(() => ({
  employeeNo: queryValue('ygdm', 'employeeNo', 'empid'),
  systemId: queryValue('systemId', 'systemid'),
  hospitalCode: queryValue('hospitalCode', 'hospitalcode'),
  contextSource: query.has('CanShuZ') ? 'encrypted' : 'query'
}));
const hasOpaqueContext = query.has('CanShuZ');
const missingFields = computed(() => [
  ['employeeNo', '员工工号'],
  ['systemId', '系统标识'],
  ['hospitalCode', '院区标识']
].filter(([key]) => !entry.value[key as keyof ThirdLoginForSzyyyEntry]).map(([, label]) => label));
const apiContext = computed<ThirdLoginForSzyyyApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const stateTitle = computed(() => ({
  loading: '正在核验第三方登录入口',
  empty: '登录入口参数不完整',
  unavailable: '第三方登录能力暂未就绪',
  unauthorized: '登录状态已失效',
  forbidden: '当前账号没有入口权限',
  error: '第三方登录接口请求失败'
}[state.value]));
const badgeLabel = computed(() => ({
  loading: '加载中', empty: '参数缺失', unavailable: '501 未实现',
  unauthorized: '401 未认证', forbidden: '403 无权限', error: `${httpStatus.value || '网络'} 错误`
}[state.value]));

async function checkEntry() {
  errorMessage.value = '';
  availability.value = undefined;
  httpStatus.value = 0;
  if (!props.projectId || missingFields.value.length) {
    state.value = 'empty';
    return;
  }
  state.value = 'loading';
  try {
    await checkThirdLoginForSzyyy(apiContext.value, entry.value);
  } catch (error) {
    if (error instanceof ThirdLoginForSzyyyApiError) {
      httpStatus.value = error.status;
      errorMessage.value = error.message;
      availability.value = error.availability;
      state.value = error.status === 501 ? 'unavailable' : error.status === 401 ? 'unauthorized' : error.status === 403 ? 'forbidden' : 'error';
      return;
    }
    errorMessage.value = error instanceof Error ? error.message : '未知接口错误';
    state.value = 'error';
  }
}

onMounted(checkEntry);
</script>

<template>
  <main class="third-login-page" :data-state="state">
    <section class="third-login-panel" aria-labelledby="third-login-title">
      <header class="third-login-header">
        <div>
          <p class="third-login-eyebrow">第三方登录 / 上虞中医院</p>
          <h1 id="third-login-title">{{ stateTitle }}</h1>
          <p class="third-login-lead">旧版登录契约尚未完成安全验证，页面不会在浏览器中保存或提交密码。</p>
        </div>
        <span class="third-login-badge" role="status">{{ badgeLabel }}</span>
      </header>

      <div v-if="state === 'loading'" class="third-login-loading" role="status" aria-live="polite"><span></span><span></span><span></span></div>
      <div v-else class="third-login-message" :class="`is-${state}`" role="alert">
        <h2>{{ stateTitle }}</h2>
        <p v-if="state === 'empty'">当前链接缺少建立安全上下文所需的字段，未发起登录请求。</p>
        <p v-else-if="state === 'unavailable'">后端已完成认证、权限和参数校验，但没有可验证的上游 SSO 令牌或目标路由契约，因此安全返回 501。</p>
        <p v-else-if="state === 'unauthorized'">当前请求没有有效的项目 Bearer Token，请从统一认证入口重新进入。</p>
        <p v-else-if="state === 'forbidden'">需要当前项目的 <code>{{ props.projectId }}:THIRD_LOGIN_FOR_SZYYY:ENTRY</code> 权限。</p>
        <p v-else>服务没有返回可用的登录能力状态，请稍后重试。</p>
        <p v-if="missingFields.length" class="third-login-detail">缺少：{{ missingFields.join('、') }}{{ !props.projectId ? '、项目 ID' : '' }}</p>
        <p v-if="errorMessage" class="third-login-detail">{{ errorMessage }}</p>
        <button v-if="state === 'error' || state === 'unauthorized' || state === 'forbidden'" type="button" @click="checkEntry">重新检查</button>
      </div>

      <section class="third-login-context" aria-labelledby="third-login-context-title">
        <div class="third-login-section-heading"><div><h2 id="third-login-context-title">请求上下文</h2><p>敏感的 `CanShuZ` 只显示存在性，不会被解密或写入请求。</p></div></div>
        <dl>
          <div><dt>旧版路由</dt><dd><code>{{ THIRD_LOGIN_FOR_SZYYY_MODULE.legacyRoute }}</code></dd></div>
          <div><dt>员工工号</dt><dd>{{ entry.employeeNo || '未提供' }}</dd></div>
          <div><dt>系统标识</dt><dd>{{ entry.systemId || '未提供' }}</dd></div>
          <div><dt>院区标识</dt><dd>{{ entry.hospitalCode || '未提供' }}</dd></div>
          <div><dt>加密上下文</dt><dd>{{ hasOpaqueContext ? '已提供，未解密' : '未提供' }}</dd></div>
          <div><dt>项目 ID</dt><dd>{{ props.projectId || '未提供' }}</dd></div>
        </dl>
        <dl v-if="availability" class="third-login-availability">
          <div><dt>服务状态</dt><dd>{{ availability.status }}</dd></div>
          <div><dt>数据表契约</dt><dd><code>{{ availability.tableName }}</code></dd></div>
          <div><dt>阻塞说明</dt><dd>{{ availability.reason }}</dd></div>
        </dl>
      </section>
    </section>
  </main>
</template>

<style scoped>
.third-login-page { min-height: 100%; padding: 32px; background: #f3f6f7; color: #152831; }
.third-login-panel { width: min(920px, 100%); margin: 0 auto; padding: 30px 34px 36px; background: #fff; border: 1px solid #d8e2e5; border-radius: 8px; }
.third-login-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; padding-bottom: 24px; border-bottom: 1px solid #d8e2e5; }
.third-login-eyebrow { margin: 0 0 8px; color: #087f78; font-size: 12px; font-weight: 700; letter-spacing: .06em; }
h1, h2, p, dl { margin-top: 0; } h1 { margin-bottom: 10px; color: #12313b; font-size: 28px; line-height: 1.25; }
h2 { margin-bottom: 8px; color: #173640; font-size: 18px; line-height: 1.35; }
.third-login-lead, .third-login-section-heading p { margin-bottom: 0; color: #526a72; font-size: 14px; line-height: 1.7; }
.third-login-badge { flex: 0 0 auto; padding: 7px 11px; border: 1px solid #e1a25a; border-radius: 999px; color: #8b4d0e; background: #fff7eb; font-size: 12px; font-weight: 700; white-space: nowrap; }
[data-state='loading'] .third-login-badge { border-color: #b7d4dc; color: #326875; background: #edf7f9; }
.third-login-loading { display: grid; gap: 12px; margin: 28px 0; padding: 24px; border: 1px solid #dbe5e8; background: #fff; }
.third-login-loading span { display: block; height: 13px; max-width: 72%; background: #e7eef0; animation: third-login-pulse 1.2s ease-in-out infinite; }
.third-login-loading span:nth-child(2) { max-width: 48%; animation-delay: 120ms; } .third-login-loading span:nth-child(3) { max-width: 61%; animation-delay: 240ms; }
.third-login-message { margin: 28px 0; padding: 22px 24px; border: 1px solid #e1a25a; color: #6d4217; background: #fff8ed; }
.third-login-message.is-unauthorized, .third-login-message.is-forbidden, .third-login-message.is-error { border-color: #e3b6ad; color: #7f3024; background: #fff3f0; }
.third-login-message p { margin-bottom: 8px; line-height: 1.65; } .third-login-detail { font-size: 13px; overflow-wrap: anywhere; }
button { min-height: 34px; margin-top: 8px; padding: 0 13px; border: 1px solid #2d7f8d; border-radius: 4px; color: #fff; background: #287384; font: inherit; font-size: 13px; cursor: pointer; }
button:hover { background: #1f606d; } button:focus-visible { outline: 3px solid #9ed8df; outline-offset: 2px; }
.third-login-context { padding: 24px; border: 1px solid #dbe5e8; background: #fff; } .third-login-section-heading { display: flex; justify-content: space-between; gap: 20px; }
dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 24px; margin: 22px 0 0; padding-top: 20px; border-top: 1px solid #e6edef; }
dt { color: #607881; font-size: 12px; } dd { min-width: 0; margin: 7px 0 0; color: #173640; font-size: 14px; overflow-wrap: anywhere; }
code { color: #245b68; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; overflow-wrap: anywhere; }
.third-login-availability { grid-template-columns: repeat(2, minmax(0, 1fr)); } .third-login-availability div:last-child { grid-column: 1 / -1; }
@keyframes third-login-pulse { 50% { opacity: .48; } }
@media (max-width: 760px) { .third-login-page { padding: 20px 18px 32px; } .third-login-panel { padding: 24px 20px 28px; } .third-login-header { flex-direction: column; gap: 16px; } dl, .third-login-availability { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 500px) { dl, .third-login-availability { grid-template-columns: 1fr; } .third-login-availability div:last-child { grid-column: auto; } .third-login-context, .third-login-message { padding: 18px; } }
</style>
