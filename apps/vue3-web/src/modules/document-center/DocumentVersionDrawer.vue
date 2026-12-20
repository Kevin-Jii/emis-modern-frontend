<script setup lang="ts">
import {ref, watch} from 'vue';
import {EmisDrawer} from '@emis/ui-vue';
import {ElButton, ElEmpty, ElSkeleton} from 'element-plus';
import {
  getDocumentVersion, listDocumentVersions,
  type DocumentCenterContext, type DocumentVersion
} from './document-center-api';

const props = defineProps<{modelValue: boolean; context: DocumentCenterContext; documentId?: number}>();
const emit = defineEmits<{'update:modelValue': [value: boolean]}>();
const loading = ref(false);
const error = ref('');
const versions = ref<DocumentVersion[]>([]);
const detail = ref<DocumentVersion>();

async function load() {
  if (!props.documentId) { versions.value = []; return; }
  loading.value = true;
  error.value = '';
  detail.value = undefined;
  try {
    versions.value = await listDocumentVersions(props.context, props.documentId);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '版本历史加载失败';
  } finally { loading.value = false; }
}
async function openVersion(version: DocumentVersion) {
  if (!props.documentId) return;
  if (version.contentHtml !== undefined) { detail.value = version; return; }
  try { detail.value = await getDocumentVersion(props.context, props.documentId, version.version); }
  catch (err) { error.value = err instanceof Error ? err.message : '版本详情加载失败'; }
}
watch(() => props.modelValue, visible => { if (visible) void load(); });
</script>

<template>
  <EmisDrawer :model-value="modelValue" title="文书版本历史" size="min(760px, 96vw)" append-to-body destroy-on-close @update:model-value="emit('update:modelValue', $event)">
    <ElSkeleton v-if="loading" :rows="6" animated />
    <ElEmpty v-else-if="error" :description="error" />
    <ElEmpty v-else-if="!documentId" description="文书保存后才有版本历史" />
    <ElEmpty v-else-if="!versions.length" description="暂无版本记录" />
    <template v-else>
      <div class="version-list">
        <button v-for="version in versions" :key="version.version" type="button" class="version-row" :class="{active: detail?.version === version.version}" @click="openVersion(version)">
          <strong>v{{ version.version }}</strong>
          <span>{{ version.status || '' }} {{ version.signedAt ? `· 签名 ${String(version.signedAt).replace('T', ' ').slice(0, 16)}` : '' }}</span>
          <small>{{ version.updatedBy || '' }} {{ String(version.updatedAt || '').replace('T', ' ').slice(0, 16) }}</small>
        </button>
      </div>
      <article v-if="detail" class="version-detail">
        <header><strong>{{ detail.title || '文书' }} · v{{ detail.version }}</strong><ElButton text @click="detail = undefined">收起</ElButton></header>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div v-if="detail.contentHtml" v-html="detail.contentHtml"></div>
        <pre v-if="detail.fieldValues">{{ JSON.stringify(detail.fieldValues, null, 2) }}</pre>
      </article>
    </template>
  </EmisDrawer>
</template>

<style scoped>
.version-list { display: grid; gap: 6px; }
.version-row { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid #e5eaee; background: #fff; color: #354b56; text-align: left; cursor: pointer; }
.version-row.active { border-color: #1779ad; background: #eaf4f7; }
.version-row span { flex: 1; font-size: 12px; }
.version-row small { color: #82919b; }
.version-detail { margin-top: 14px; padding: 14px; border: 1px solid #dfe5ea; background: #fff; }
.version-detail header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.version-detail pre { padding: 10px; background: #f6f9fa; font-size: 12px; overflow: auto; }
</style>
