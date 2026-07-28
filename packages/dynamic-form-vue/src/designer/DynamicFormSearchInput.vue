<script setup lang="ts">
import {onBeforeUnmount, ref, watch} from 'vue';
import {ElOption, ElSelect} from 'element-plus';
import type {DynamicFormField} from './dynamic-form-types';

const props = defineProps<{
  field: DynamicFormField;
  modelValue: unknown;
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();

const emit = defineEmits<{
  change: [value: string];
  focus: [];
  blur: [];
}>();

type SearchOption = {label: string; value: string};
const options = ref<SearchOption[]>([]);
const loading = ref(false);
const errorMessage = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;
let controller: AbortController | undefined;

watch(() => props.modelValue, value => {
  const selected = String(value ?? '');
  if (selected && !options.value.some(option => option.value === selected)) {
    options.value.unshift({label: selected, value: selected});
  }
}, {immediate: true});

function remoteSearch(keyword: string) {
  if (timer) clearTimeout(timer);
  const config = props.field.search!;
  const normalized = keyword.trim();
  if (normalized.length < config.minChars) {
    loading.value = false;
    return;
  }
  timer = setTimeout(() => { void requestOptions(normalized); }, config.debounceMs);
}

async function requestOptions(keyword: string) {
  const config = props.field.search!;
  if (!config.url.trim()) {
    errorMessage.value = '未配置检索接口';
    return;
  }
  controller?.abort();
  controller = new AbortController();
  loading.value = true;
  errorMessage.value = '';
  try {
    const url = resolveUrl(config.url, keyword);
    const headers: Record<string, string> = {Accept: 'application/json'};
    const sameOrigin = url.origin === window.location.origin;
    if (props.accessToken && sameOrigin) headers.Authorization = `Bearer ${props.accessToken}`;
    const init: RequestInit = {method: config.method, headers, credentials: sameOrigin ? 'include' : 'omit', signal: controller.signal};
    if (config.method === 'GET') {
      if (!config.url.includes('{keyword}')) url.searchParams.set(config.queryParam || 'keyword', keyword);
    } else {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify({[config.queryParam || 'keyword']: keyword});
    }
    const response = await fetch(url, init);
    const payload = await response.json() as unknown;
    if (!response.ok) throw new Error(responseMessage(payload) || `检索接口请求失败（HTTP ${response.status}）`);
    const rows = pathValue(payload, config.resultPath);
    if (!Array.isArray(rows)) throw new Error(`结果路径 ${config.resultPath || '(根节点)'} 不是数组`);
    options.value = rows
      .filter(item => item && typeof item === 'object')
      .map(item => {
        const record = item as Record<string, unknown>;
        return {label: String(record[config.labelField] ?? ''), value: String(record[config.valueField] ?? '')};
      })
      .filter(option => option.label && option.value);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') errorMessage.value = error instanceof Error ? error.message : '检索失败';
  } finally {
    loading.value = false;
  }
}

function resolveUrl(template: string, keyword: string) {
  const path = template
    .replaceAll('{projectId}', encodeURIComponent(props.projectId))
    .replaceAll('{keyword}', encodeURIComponent(keyword));
  if (/^https?:\/\//i.test(path)) return new URL(path);
  if (path.startsWith('/')) return new URL(path, window.location.origin);
  const base = props.apiBaseUrl.replace(/\/$/, '');
  return new URL(`${base}/${path.replace(/^\//, '')}`, window.location.origin);
}

function pathValue(source: unknown, path: string): unknown {
  if (!path.trim()) return source;
  return path.split('.').filter(Boolean).reduce<unknown>((value, key) => {
    return value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined;
  }, source);
}

function responseMessage(payload: unknown) {
  if (!payload || typeof payload !== 'object') return '';
  const record = payload as Record<string, unknown>;
  return String(record.message ?? record.msg ?? '');
}

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  controller?.abort();
});
</script>

<template>
  <div class="dynamic-search-input">
    <ElSelect
      :model-value="String(modelValue ?? '')"
      filterable
      remote
      clearable
      reserve-keyword
      :remote-method="remoteSearch"
      :loading="loading"
      :disabled="field.disabled || field.readonly"
      :placeholder="field.placeholder || '请输入关键词检索'"
      no-data-text="没有匹配数据"
      @focus="emit('focus')"
      @blur="emit('blur')"
      @update:model-value="value => emit('change', String(value ?? ''))"
    >
      <ElOption v-for="option in options" :key="option.value" :label="option.label" :value="option.value" />
    </ElSelect>
    <small v-if="errorMessage" class="search-error">{{ errorMessage }}</small>
  </div>
</template>

<style scoped>
.dynamic-search-input, .dynamic-search-input :deep(.el-select) { width: 100%; }
.search-error { display: block; margin-top: 4px; color: #d92d20; font-size: 11px; }
</style>
