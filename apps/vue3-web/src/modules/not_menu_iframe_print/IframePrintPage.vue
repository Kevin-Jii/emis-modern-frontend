<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref} from 'vue';
import {getIframePrintCapability, IframePrintApiError, type IframePrintApiContext, type IframePrintCapability} from './iframe-print-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string};
type ViewState = 'loading' | 'no-context' | 'forbidden' | 'unavailable' | 'error' | 'empty' | 'ready';
type PrintMessage = {
  type: 'emis-iframe-print';
  payload?: {html?: unknown; styles?: unknown; title?: unknown; autoPrint?: unknown};
};

const props = defineProps<Props>();
const state = ref<ViewState>('loading');
const errorMessage = ref('');
const content = ref('');
const capability = ref<IframePrintCapability>();
const printTitle = ref('EMIS 打印页面');
const surface = ref<HTMLElement>();
const isPrinting = ref(false);
const canReceiveMessages = ref(false);
let previousTitle = document.title;
let printTimer: number | undefined;

const apiContext = computed<IframePrintApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const stateTitle = computed(() => ({
  loading: '正在检查打印页面',
  'no-context': '缺少项目上下文',
  forbidden: '没有打印页面权限',
  unavailable: '服务端打印数据未接入',
  error: '打印页面暂时不可用',
  empty: '等待打印内容',
  ready: '打印内容已就绪'
}[state.value]));

const stateDescription = computed(() => ({
  loading: '正在读取项目权限和服务端能力状态。',
  'no-context': '该隐藏页面可以接收父窗口打印内容，但当前没有可校验的项目 ID。',
  forbidden: '当前登录用户没有 NOT_MENU_IFRAME_PRINT 的查询权限。',
  unavailable: '旧版只定义了父页面注入 DOM 后的浏览器打印，没有可验证的服务端数据契约。',
  error: errorMessage.value || '能力检查失败，请稍后重试。',
  empty: '父页面尚未注入 HTML 内容。',
  ready: '父页面内容已注入，浏览器打印任务可以开始。'
}[state.value]));

function isTrustedMessage(event: MessageEvent) {
  return event.origin === window.location.origin && (event.source === window.parent || event.source === window);
}

function notifyParent(type: string, extra: Record<string, unknown> = {}) {
  if (window.parent === window) return;
  window.parent.postMessage({type, ...extra}, window.location.origin);
}

function clearPrintStyle() {
  document.querySelector('style[data-iframe-print-payload]')?.remove();
}

function sanitizeHtml(html: string) {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  parsed.querySelectorAll('script, iframe, object, embed, base, link, meta, form').forEach(node => node.remove());
  parsed.body.querySelectorAll('*').forEach((node) => {
    for (const attribute of Array.from(node.attributes)) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.toLowerCase();
      if (
        name.startsWith('on')
        || ['src', 'srcset', 'href', 'xlink:href', 'formaction', 'action', 'poster', 'srcdoc'].includes(name)
        || (name === 'style' && /url\s*\(|@import|expression\s*\(|-moz-binding|behavior\s*:/.test(value))
      ) {
        node.removeAttribute(attribute.name);
      }
    }
  });
  return parsed.body.innerHTML;
}

function sanitizeCss(css: string) {
  if (/@import|url\s*\(|expression\s*\(|-moz-binding|behavior\s*:/i.test(css)) return '';
  return css;
}

function schedulePrint(autoPrint: boolean) {
  if (!autoPrint) return;
  if (printTimer) window.clearTimeout(printTimer);
  printTimer = window.setTimeout(() => {
    isPrinting.value = true;
    window.print();
    notifyParent('emis-iframe-print-complete');
    isPrinting.value = false;
  }, 40);
}

async function receivePrintMessage(event: MessageEvent<PrintMessage>) {
  if (!canReceiveMessages.value || !isTrustedMessage(event) || event.data?.type !== 'emis-iframe-print') return;
  const payload = event.data.payload || {};
  const html = typeof payload.html === 'string' ? payload.html.trim() : '';
  clearPrintStyle();
  const safeStyles = typeof payload.styles === 'string' ? sanitizeCss(payload.styles.trim()) : '';
  if (safeStyles) {
    const style = document.createElement('style');
    style.dataset.iframePrintPayload = 'true';
    style.textContent = safeStyles;
    document.head.appendChild(style);
  }
  if (typeof payload.title === 'string' && payload.title.trim()) {
    printTitle.value = payload.title.trim();
    document.title = printTitle.value;
  }
  content.value = html ? sanitizeHtml(html) : '';
  state.value = content.value ? 'ready' : 'empty';
  errorMessage.value = '';
  await nextTick();
  if (surface.value && content.value) schedulePrint(payload.autoPrint !== false);
}

async function loadCapability() {
  if (!props.projectId.trim()) {
    state.value = 'no-context';
    return;
  }
  state.value = 'loading';
  errorMessage.value = '';
  canReceiveMessages.value = false;
  try {
    capability.value = await getIframePrintCapability(apiContext.value);
    canReceiveMessages.value = true;
    notifyParent('emis-iframe-print-ready');
    if (content.value) return;
    state.value = 'unavailable';
  } catch (error) {
    if (content.value) return;
    if (error instanceof IframePrintApiError && error.status === 403) {
      state.value = 'forbidden';
    } else if (error instanceof IframePrintApiError && error.status === 501) {
      state.value = 'unavailable';
      capability.value = error.capability;
      canReceiveMessages.value = Boolean(error.capability);
      if (canReceiveMessages.value) notifyParent('emis-iframe-print-ready');
    } else {
      state.value = 'error';
      errorMessage.value = error instanceof Error ? error.message : '打印页面能力检查失败';
    }
  }
}

function retry() {
  void loadCapability();
}

onMounted(() => {
  previousTitle = document.title;
  window.addEventListener('message', receivePrintMessage);
  document.body.classList.add('iframe-print-active');
  void loadCapability();
});

onBeforeUnmount(() => {
  window.removeEventListener('message', receivePrintMessage);
  if (printTimer) window.clearTimeout(printTimer);
  clearPrintStyle();
  document.body.classList.remove('iframe-print-active');
  document.title = previousTitle;
});
</script>

<template>
  <main class="iframe-print-page" :class="{ 'iframe-print-page--printing': isPrinting }">
    <section v-if="state !== 'ready'" class="iframe-print-state" :aria-busy="state === 'loading'" aria-live="polite">
      <div class="iframe-print-state__marker" aria-hidden="true">
        <span v-if="state === 'loading'" class="iframe-print-state__pulse"></span>
        <span v-else class="iframe-print-state__symbol">{{ state === 'forbidden' ? '!' : state === 'empty' ? '·' : 'i' }}</span>
      </div>
      <div>
        <p class="iframe-print-state__eyebrow">NOT MENU / IFRAME PRINT</p>
        <h1>{{ stateTitle }}</h1>
        <p>{{ stateDescription }}</p>
        <button v-if="state === 'error'" type="button" class="iframe-print-state__action" @click="retry">重试</button>
        <small v-if="state === 'unavailable' && capability" class="iframe-print-state__note">
          {{ capability.message }} 客户端仍可接收同源父窗口的打印内容。
        </small>
      </div>
    </section>
    <article v-show="state === 'ready'" ref="surface" class="iframe-print-surface" aria-label="待打印内容" v-html="content"></article>
  </main>
</template>

<style scoped>
.iframe-print-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 32px;
  color: #20333b;
  background: #f3f7f7;
  font-family: Inter, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
}

.iframe-print-state {
  display: grid;
  grid-template-columns: 42px minmax(0, 560px);
  gap: 18px;
  align-items: start;
  max-width: 760px;
  margin: 12vh auto 0;
  padding: 28px;
  border: 1px solid #d2e1e2;
  border-radius: 10px;
  background: #fff;
}

.iframe-print-state__marker {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  background: #2a7f83;
  font-weight: 700;
}

.iframe-print-state__pulse {
  width: 12px;
  height: 12px;
  border: 2px solid rgba(255, 255, 255, .95);
  border-top-color: transparent;
  border-radius: 50%;
  animation: iframe-print-spin .8s linear infinite;
}

.iframe-print-state__eyebrow {
  margin: 0 0 8px;
  color: #7a5a22;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .08em;
}

h1 {
  margin: 0 0 8px;
  color: #183037;
  font-size: 22px;
  line-height: 1.3;
  text-wrap: balance;
}

.iframe-print-state p:not(.iframe-print-state__eyebrow) {
  max-width: 65ch;
  margin: 0;
  color: #4b5f65;
  font-size: 14px;
  line-height: 1.65;
}

.iframe-print-state__note {
  display: block;
  margin-top: 16px;
  color: #60767b;
  font-size: 12px;
  line-height: 1.6;
}

.iframe-print-state__action {
  min-height: 36px;
  margin-top: 18px;
  padding: 0 14px;
  border: 1px solid #2a7f83;
  border-radius: 6px;
  color: #21666a;
  background: #fff;
  font: inherit;
  cursor: pointer;
}

.iframe-print-state__action:hover { background: #edf7f7; }
.iframe-print-state__action:focus-visible { outline: 3px solid rgba(215, 140, 39, .45); outline-offset: 2px; }

.iframe-print-surface {
  min-height: 1px;
  color: #111;
  background: #fff;
}

:global(body.iframe-print-active > #app *) { visibility: hidden !important; }
:global(body.iframe-print-active .iframe-print-page),
:global(body.iframe-print-active .iframe-print-page *) { visibility: visible !important; }

@keyframes iframe-print-spin { to { transform: rotate(360deg); } }

@media (max-width: 600px) {
  .iframe-print-page { padding: 18px; }
  .iframe-print-state { grid-template-columns: 1fr; margin-top: 8vh; padding: 22px; }
}

@media print {
  .iframe-print-page { min-height: 0; padding: 0; background: #fff; }
  .iframe-print-state { display: none; }
  .iframe-print-surface { display: block !important; }
}

@media (prefers-reduced-motion: reduce) {
  .iframe-print-state__pulse { animation: none; }
}
</style>
