<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import {useRoute} from 'vue-router';
import {ElAlert, ElButton, ElEmpty, ElInput, ElSkeleton, ElTable, ElTableColumn, ElTag} from 'element-plus';
import {Refresh, Search} from '@element-plus/icons-vue';
import type {AuthUser} from '@emis/shared-store';
import {
  listDocuments,
  listTemplates,
  type DocumentCenterContext,
  type DocumentRecord,
  type DocumentTemplate
} from './document-center-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
type ViewMode = 'records' | 'templates' | 'print-jobs';

const props = defineProps<Props>();
const route = useRoute();
const loading = ref(false);
const errorMessage = ref('');
const keyword = ref('');
const documents = ref<DocumentRecord[]>([]);
const templates = ref<DocumentTemplate[]>([]);

const mode = computed<ViewMode>(() => {
  if (route.path.endsWith('/templates')) return 'templates';
  if (route.path.endsWith('/print-jobs')) return 'print-jobs';
  return 'records';
});
const title = computed(() => ({records: '临床文书', templates: '文书模板', 'print-jobs': '打印任务'}[mode.value]));
const description = computed(() => ({
  records: '管理患者临床文书及其当前状态',
  templates: '管理文书模板、版本和纸张规格',
  'print-jobs': '查看正在生成或等待打印的文书'
}[mode.value]));
const context = computed<DocumentCenterContext>(() => ({
  projectId: props.projectId,
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));

function statusType(status: string): 'success' | 'warning' | 'info' | undefined {
  if (status === 'FINAL' || status === 'PUBLISHED') return 'success';
  if (status === 'DRAFT') return 'warning';
  if (status === 'ARCHIVED') return 'info';
  return undefined;
}

function statusLabel(status: string) {
  return ({DRAFT: '草稿', FINAL: '已定稿', VOID: '已作废', PUBLISHED: '已发布', ARCHIVED: '已归档'} as Record<string, string>)[status] || status;
}

async function loadData() {
  if (!props.projectId) {
    errorMessage.value = '缺少项目上下文，无法加载文书数据';
    return;
  }
  loading.value = true;
  errorMessage.value = '';
  try {
    if (mode.value === 'templates') {
      const result = await listTemplates(context.value, {keyword: keyword.value});
      templates.value = result.rows || [];
    } else {
      const result = await listDocuments(context.value, {
        keyword: keyword.value,
        status: mode.value === 'print-jobs' ? 'FINAL' : undefined,
        pageSize: 50
      });
      documents.value = result.rows || [];
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '文书数据加载失败';
  } finally {
    loading.value = false;
  }
}

watch(() => route.path, loadData);
onMounted(loadData);
</script>

<template>
  <section class="document-page">
    <header class="document-page-header">
      <div><h1>{{ title }}</h1><p>{{ description }}</p></div>
      <div class="document-tools">
        <ElInput v-model="keyword" clearable placeholder="搜索名称" @keyup.enter="loadData"><template #prefix><Search /></template></ElInput>
        <ElButton :icon="Refresh" :loading="loading" title="刷新" aria-label="刷新" @click="loadData" />
      </div>
    </header>
    <ElAlert v-if="errorMessage" :title="errorMessage" type="error" show-icon :closable="false" />
    <ElSkeleton v-if="loading" :rows="8" animated />
    <template v-else-if="mode === 'templates'">
      <ElTable v-if="templates.length" :data="templates" stripe>
        <ElTableColumn prop="name" label="模板名称" min-width="180" />
        <ElTableColumn prop="code" label="模板编码" min-width="140" />
        <ElTableColumn prop="version" label="版本" width="80" />
        <ElTableColumn prop="paperSize" label="纸张" width="80" />
        <ElTableColumn label="方向" width="90"><template #default="scope">{{ scope.row.orientation === 'landscape' ? '横向' : '纵向' }}</template></ElTableColumn>
        <ElTableColumn label="状态" width="100"><template #default="scope"><ElTag :type="statusType(scope.row.status)">{{ statusLabel(scope.row.status) }}</ElTag></template></ElTableColumn>
        <ElTableColumn prop="updatedBy" label="更新人" width="100" />
        <ElTableColumn prop="updatedAt" label="更新时间" min-width="160" />
      </ElTable>
      <ElEmpty v-else description="暂无文书模板" />
    </template>
    <template v-else>
      <ElTable v-if="documents.length" :data="documents" stripe>
        <ElTableColumn prop="title" label="文书标题" min-width="200" />
        <ElTableColumn prop="patientName" label="患者" width="100" />
        <ElTableColumn prop="visitNo" label="就诊号" min-width="130" />
        <ElTableColumn prop="templateCode" label="模板" min-width="130" />
        <ElTableColumn prop="templateVersion" label="版本" width="80" />
        <ElTableColumn label="状态" width="100"><template #default="scope"><ElTag :type="statusType(scope.row.status)">{{ statusLabel(scope.row.status) }}</ElTag></template></ElTableColumn>
        <ElTableColumn prop="updatedBy" label="更新人" width="100" />
        <ElTableColumn prop="updatedAt" label="更新时间" min-width="160" />
      </ElTable>
      <ElEmpty v-else :description="mode === 'print-jobs' ? '暂无打印任务' : '暂无临床文书'" />
    </template>
  </section>
</template>

<style scoped>
.document-page { display: grid; gap: 18px; min-width: 0; min-height: 100%; padding: 24px; align-content: start; background: #f5f7fa; }
.document-page-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; }
.document-page-header h1 { margin: 0; color: #25313d; font-size: 21px; letter-spacing: 0; }
.document-page-header p { margin: 7px 0 0; color: #7c8998; font-size: 12px; }
.document-tools { display: flex; width: min(340px, 100%); align-items: center; gap: 8px; }
.document-tools :deep(.el-input) { flex: 1; }
.document-page :deep(.el-table) { border: 1px solid #e2e6ec; border-radius: 7px; }
.document-page :deep(.el-empty) { min-height: 320px; background: #fff; border: 1px solid #e2e6ec; border-radius: 7px; }
@media (max-width: 720px) { .document-page { padding: 16px; } .document-page-header { align-items: stretch; flex-direction: column; } .document-tools { width: 100%; } }
</style>
