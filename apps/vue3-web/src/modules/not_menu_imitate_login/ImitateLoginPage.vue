<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {
  ImitateLoginApiError,
  resolveImitateLogin,
  type ImitateLoginApiContext,
  type ImitateLoginEntry
} from './imitate-login-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string};
type PageStatus = 'loading' | 'empty' | 'ready' | 'unauthorized' | 'forbidden' | 'unavailable' | 'error';

const props = defineProps<Props>();
const status = ref<PageStatus>('loading');
const errorMessage = ref('');
const requestStarted = ref(false);
const query = new URLSearchParams(window.location.search);

function decodeLegacyValue(value: string | null) {
  const raw = (value || '').trim();
  if (!raw || raw.length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) return raw;
  try {
    const decoded = atob(raw);
    return decoded && /^[\x20-\x7e]*$/.test(decoded) ? decoded : raw;
  } catch {
    return raw;
  }
}

const entry = computed<ImitateLoginEntry>(() => ({
  employeeNo: decodeLegacyValue(query.get('empid') || query.get('employeeNo')),
  visitCard: decodeLegacyValue(query.get('vstCad') || query.get('visitCard')),
  mode: decodeLegacyValue(query.get('type') || query.get('mode')),
  systemId: decodeLegacyValue(query.get('systemId') || query.get('systemid')),
  patientNumber: decodeLegacyValue(query.get('mzhm') || query.get('patientNumber')) || undefined
}));
const missingFields = computed(() => [
  ['employeeNo', '员工工号'], ['visitCard', '就诊卡号'], ['mode', '业务类型'], ['systemId', '目标系统']
].filter(([key]) => !entry.value[key as keyof ImitateLoginEntry]).map(([, label]) => label));
const modeLabel = computed(() => ({'1': '文书管理', '2': '护理单管理', '3': '文书管理', '4': '高危跌倒告知书', '5': '转运交接单', '6': '转运交接单'}[entry.value.mode] || '未识别业务类型'));
const apiContext = computed<ImitateLoginApiContext>(() => ({apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken}));
const statusLabel = computed(() => ({loading: '正在核验入口', empty: '链接信息不完整', ready: '入口已响应', unauthorized: '需要重新登录', forbidden: '没有入口权限', unavailable: '后端能力未就绪', error: '接口请求失败'}[status.value]));

async function checkEntry() {
  errorMessage.value = '';
  if (!props.projectId || missingFields.value.length) { status.value = 'empty'; return; }
  status.value = 'loading';
  requestStarted.value = true;
  try {
    await resolveImitateLogin(apiContext.value, entry.value);
    status.value = 'ready';
  } catch (error) {
    if (error instanceof ImitateLoginApiError) {
      errorMessage.value = error.message;
      status.value = error.status === 401 ? 'unauthorized' : error.status === 403 ? 'forbidden' : error.status === 501 || error.errorCode === 'NOT_IMPLEMENTED' ? 'unavailable' : 'error';
      return;
    }
    errorMessage.value = error instanceof Error ? error.message : '无法读取模拟登录接口响应';
    status.value = 'error';
  }
}

onMounted(checkEntry);
</script>

<template>
  <main class="imitate-login-page">
    <section class="imitate-login-panel" aria-labelledby="imitate-login-title">
      <header class="imitate-login-header">
        <div>
          <p class="imitate-login-kicker">第三方免登 · {{ modeLabel }}</p>
          <h1 id="imitate-login-title">模拟登录入口</h1>
          <p class="imitate-login-lead">该页面只负责接收受保护的业务跳转上下文，不在浏览器中保存密码或生成患者信息。</p>
        </div>
        <span class="imitate-login-status" :class="`is-${status}`" role="status">{{ statusLabel }}</span>
      </header>

      <div v-if="status === 'loading'" class="imitate-login-loading" aria-live="polite"><span class="loading-bar" aria-hidden="true"></span><span>正在请求项目级模拟登录入口，请稍候。</span></div>
      <div v-else-if="status === 'empty'" class="imitate-login-message is-warning" role="alert"><h2>缺少必要的跳转参数</h2><p>当前链接无法安全建立业务上下文。请从已登录的业务系统重新打开，不要手工拼接参数。</p><p v-if="missingFields.length" class="message-detail">缺少：{{ missingFields.join('、') }}{{ !props.projectId ? '、项目 ID' : '' }}</p></div>
      <div v-else-if="status === 'unavailable'" class="imitate-login-message is-warning" role="alert"><h2>后端能力暂未具备</h2><p>旧版依赖的免登密钥、患者就诊上下文和目标业务路由尚未形成可验证的 Go 服务契约。请求已被后端明确拒绝，未创建会话，也未返回模拟数据。</p><p class="message-detail">{{ errorMessage }}</p></div>
      <div v-else-if="status === 'unauthorized'" class="imitate-login-message is-danger" role="alert"><h2>登录状态已失效</h2><p>当前标签页没有可用的项目访问令牌，请返回认证中心重新登录。</p><p class="message-detail">{{ errorMessage }}</p></div>
      <div v-else-if="status === 'forbidden'" class="imitate-login-message is-danger" role="alert"><h2>当前账号没有入口权限</h2><p>需要当前项目的 `IMITATE_LOGIN:ENTRY` 权限。权限由后端项目会话和角色授权决定。</p><p class="message-detail">{{ errorMessage }}</p></div>
      <div v-else-if="status === 'error'" class="imitate-login-message is-danger" role="alert"><h2>入口请求失败</h2><p>服务没有返回可用的模拟登录结果，请稍后重试或联系系统管理员。</p><p class="message-detail">{{ errorMessage }}</p></div>
      <div v-else class="imitate-login-message is-success" role="status"><h2>入口已响应</h2><p>后端已返回入口结果。当前页面不会自行猜测目标路由，后续跳转由正式接口契约提供。</p></div>

      <section class="imitate-login-context" aria-labelledby="imitate-login-context-title">
        <div class="section-heading"><div><h2 id="imitate-login-context-title">已接收的上下文</h2><p>仅展示非密码字段，敏感值不会写入本地存储或日志。</p></div><button v-if="status !== 'loading' && requestStarted" type="button" class="retry-button" @click="checkEntry">重新检查</button></div>
        <dl><div><dt>员工工号</dt><dd>{{ entry.employeeNo || '未提供' }}</dd></div><div><dt>就诊卡号</dt><dd>{{ entry.visitCard || '未提供' }}</dd></div><div><dt>业务类型</dt><dd>{{ entry.mode || '未提供' }} · {{ modeLabel }}</dd></div><div><dt>目标系统</dt><dd>{{ entry.systemId || '未提供' }}</dd></div><div><dt>患者号码</dt><dd>{{ entry.patientNumber || '未提供' }}</dd></div><div><dt>项目 ID</dt><dd>{{ props.projectId || '未提供' }}</dd></div></dl>
      </section>
    </section>
  </main>
</template>

<style scoped>
.imitate-login-page { min-height: 100%; padding: 32px; background: #f3f6f7; color: #152831; }
.imitate-login-panel { width: min(920px, 100%); margin: 0 auto; padding: 30px 34px 36px; background: #fff; border: 1px solid #d8e2e5; border-radius: 8px; }
.imitate-login-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; padding-bottom: 24px; border-bottom: 1px solid #d8e2e5; }
.imitate-login-kicker { margin: 0 0 8px; color: #087f78; font-size: 13px; font-weight: 700; }
h1, h2, p, dl { margin-top: 0; } h1 { margin-bottom: 10px; font-size: 28px; line-height: 1.25; text-wrap: balance; } h2 { margin-bottom: 8px; font-size: 17px; line-height: 1.35; text-wrap: balance; } p { color: #52636b; font-size: 13px; line-height: 1.65; }
.imitate-login-lead { max-width: 620px; margin-bottom: 0; font-size: 14px; }
.imitate-login-status { flex: 0 0 auto; padding: 7px 10px; border: 1px solid #c8d5d8; border-radius: 4px; color: #52636b; background: #f7fafb; font-size: 12px; font-weight: 700; white-space: nowrap; }
.imitate-login-status.is-loading { border-color: #89c8c2; color: #087f78; background: #effaf8; } .imitate-login-status.is-unavailable, .imitate-login-status.is-empty { border-color: #e4c578; color: #805c16; background: #fff9e9; } .imitate-login-status.is-danger, .imitate-login-status.is-error { border-color: #e6b4b4; color: #a33b3b; background: #fff5f5; } .imitate-login-status.is-success { border-color: #a7d3b0; color: #27713b; background: #f2fbf4; }
.imitate-login-loading { display: flex; align-items: center; gap: 12px; min-height: 116px; color: #52636b; font-size: 13px; } .loading-bar { width: 120px; height: 5px; overflow: hidden; background: #dceeed; border-radius: 3px; } .loading-bar::after { display: block; width: 48px; height: 100%; content: ''; background: #0b9188; animation: loading 1.1s ease-in-out infinite; }
.imitate-login-message { margin: 24px 0; padding: 18px 20px; border: 1px solid #c8d5d8; background: #f7fafb; } .imitate-login-message h2 { color: #203842; } .imitate-login-message p:last-child { margin-bottom: 0; } .imitate-login-message.is-warning { border-color: #e4c578; background: #fffaf0; } .imitate-login-message.is-danger { border-color: #e6b4b4; background: #fff7f7; } .imitate-login-message.is-success { border-color: #a7d3b0; background: #f4fbf5; } .message-detail { color: #6d5252; overflow-wrap: anywhere; }
.imitate-login-context { margin-top: 26px; padding-top: 22px; border-top: 1px solid #d8e2e5; } .section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; margin-bottom: 16px; } .section-heading p { margin-bottom: 0; }
.retry-button { flex: 0 0 auto; min-height: 34px; padding: 7px 12px; border: 1px solid #0b827a; border-radius: 4px; color: #08746d; background: #fff; font: inherit; font-size: 13px; cursor: pointer; } .retry-button:hover { color: #fff; background: #087f78; } .retry-button:focus-visible { outline: 3px solid rgba(8, 127, 120, .28); outline-offset: 2px; }
dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 28px; margin-bottom: 0; } dl div { min-width: 0; padding: 12px 0; border-top: 1px solid #edf1f2; } dt { color: #64767e; font-size: 12px; } dd { margin: 6px 0 0; color: #203842; font-size: 13px; overflow-wrap: anywhere; }
@keyframes loading { from { transform: translateX(-48px); } to { transform: translateX(120px); } } @media (max-width: 640px) { .imitate-login-page { padding: 18px 16px; } .imitate-login-panel { padding: 22px 20px 26px; } .imitate-login-header, .section-heading { flex-direction: column; gap: 14px; } dl { grid-template-columns: 1fr; } } @media (prefers-reduced-motion: reduce) { .loading-bar::after { animation: none; } }
</style>
