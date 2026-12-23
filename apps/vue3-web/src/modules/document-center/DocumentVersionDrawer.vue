<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {EmisDrawer} from '@emis/ui-vue';
import {ElButton, ElEmpty, ElSkeleton, ElSwitch} from 'element-plus';
import {
  getDocumentVersion, isEndpointUnavailable, listDocumentVersions,
  type DocumentCenterContext, type DocumentVersion
} from './document-center-api';
import {diffDocumentHtml, sanitizeDocumentHtml} from './document-revision';

const props = defineProps<{modelValue: boolean; context: DocumentCenterContext; documentId?: number}>();
const emit = defineEmits<{'update:modelValue': [value: boolean]}>();
const loading = ref(false);
const error = ref('');
const versions = ref<DocumentVersion[]>([]);
const detail = ref<DocumentVersion>();
const previous = ref<DocumentVersion>();
const showTraces = ref(false);

const detailHtml = computed(() => {
  if (!detail.value?.contentHtml) return '';
  if (showTraces.value && previous.value?.contentHtml) {
    return diffDocumentHtml(previous.value.contentHtml, detail.value.contentHtml);
  }
  return sanitizeDocumentHtml(detail.value.contentHtml);
});
const fieldRows = computed(() => Object.entries(detail.value?.fieldValues || {})
  .map(([key, value]) => ({
    key,
    value: Array.isArray(value) ? value.join('、') : value === null || value === undefined ? '' : String(value)
  })));

async function load() {
  if (!props.documentId) { versions.value = []; return; }
  loading.value = true;
  error.value = '';
  detail.value = undefined;
  previous.value = undefined;
  showTraces.value = false;
  try {
    versions.value = await listDocumentVersions(props.context, props.documentId);
  } catch (err) {
    error.value = isEndpointUnavailable(err)
      ? '后端版本接口尚未就绪（versions），暂无版本历史。'
      : err instanceof Error ? err.message : '版本历史加载失败';
  } finally { loading.value = false; }
}

async function fetchVersion(version: DocumentVersion) {
  if (!props.documentId) return version;
  if (version.contentHtml !== undefined) return version;
  return getDocumentVersion(props.context, props.documentId, version.version);
}

async function openVersion(version: DocumentVersion) {
  if (!props.documentId) return;
  try {
    detail.value = await fetchVersion(version);
    const index = versions.value.findIndex(item => item.version === version.version);
    const older = versions.value[index + 1];
    previous.value = older ? await fetchVersion(older) : undefined;
    showTraces.value = Boolean(previous.value?.contentHtml);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '版本详情加载失败';
  }
}
watch(() => props.modelValue, visible => { if (visible) void load(); });
</script>

<template>
  <EmisDrawer :model-value="modelValue" title="文书版本历史" size="min(760px, 96vw)" append-to-body destroy-on-close @update:model-value="emit('update:modelValue', $event)">
    <div class="version-drawer emr-shell">
      <ElSkeleton v-if="loading" :rows="6" animated />
      <ElEmpty v-else-if="error" :description="error" />
      <ElEmpty v-else-if="!documentId" description="文书保存后才有版本历史" />
      <ElEmpty v-else-if="!versions.length" description="暂无版本记录" />
      <template v-else>
        <div class="version-list">
          <button v-for="version in versions" :key="version.version" type="button" class="version-row" :class="{active: detail?.version === version.version}" @click="openVersion(version)">
            <strong>v{{ version.version }}</strong>
            <span>{{ version.status || '' }}{{ version.signedAt ? ` · 签名 ${String(version.signedAt).replace('T', ' ').slice(0, 16)}` : '' }}{{ version.revisionReason ? ` · 修订：${version.revisionReason}` : '' }}</span>
            <small>{{ version.updatedBy || '' }} {{ String(version.updatedAt || '').replace('T', ' ').slice(0, 16) }}</small>
          </button>
        </div>
        <article v-if="detail" class="version-detail">
          <header>
            <strong>{{ detail.title || '文书' }} · v{{ detail.version }}</strong>
            <label v-if="previous?.contentHtml" class="trace-toggle">
              修订痕迹
              <ElSwitch v-model="showTraces" size="small" />
            </label>
            <ElButton text @click="detail = undefined">收起</ElButton>
          </header>
          <p v-if="showTraces && previous" class="trace-legend">
            与 v{{ previous.version }} 对比：<ins class="emr-revision-ins">新增</ins> <del class="emr-revision-del">删除</del>
          </p>
          <!-- Sanitized allowlist HTML (document-rendering); never raw. -->
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div v-if="detailHtml" class="version-body" v-html="detailHtml" />
          <table v-if="fieldRows.length" class="field-table">
            <tbody>
              <tr v-for="row in fieldRows" :key="row.key"><th>{{ row.key }}</th><td>{{ row.value }}</td></tr>
            </tbody>
          </table>
        </article>
      </template>
    </div>
  </EmisDrawer>
</template>

<style scoped>
.version-list { display: grid; gap: 6px; }
.version-row {
  display: flex; align-items: center; gap: 12px; padding: 10px 12px;
  border: 1px solid var(--emr-border); border-radius: var(--emr-radius);
  background: var(--emr-surface); color: var(--emr-text); text-align: left; cursor: pointer; font: inherit;
}
.version-row.active { border-color: var(--emr-accent); background: var(--emr-accent-soft); }
.version-row span { flex: 1; font-size: 12px; }
.version-row small { color: var(--emr-muted); }
.version-detail { margin-top: 14px; padding: 14px; border: 1px solid var(--emr-border); border-radius: var(--emr-radius); background: var(--emr-paper); color: var(--emr-paper-text); }
.version-detail header { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.version-detail header strong { flex: 1; }
.trace-toggle { display: flex; align-items: center; gap: 6px; color: var(--emr-muted); font-size: 12px; }
.trace-legend { color: var(--emr-muted); font-size: 12px; }
.version-body { line-height: 1.75; overflow-wrap: anywhere; }
.version-body :deep(table) { width: 100%; border-collapse: collapse; }
.version-body :deep(th), .version-body :deep(td) { padding: 6px; border: 1px solid #c9d4dd; vertical-align: top; }
.field-table { width: 100%; margin-top: 12px; border-collapse: collapse; font-size: 12px; }
.field-table th, .field-table td { padding: 6px 8px; border: 1px solid var(--emr-border); text-align: left; vertical-align: top; }
.field-table th { width: 180px; color: var(--emr-muted); font-family: ui-monospace, Menlo, monospace; font-weight: 500; background: var(--emr-surface-muted); }
</style>
