<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {ElAlert, ElButton, ElEmpty, ElInput, ElMessage, ElPopconfirm, ElSkeleton, ElTable, ElTableColumn} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import {
  deleteGradeRecord,
  GradeformsApiError,
  listGradeRecords,
  type GradeformsApiContext,
  type GradeformsMode,
  type GradeRecord
} from './gradeforms-api';

type Props = {
  mode: GradeformsMode;
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

const props = defineProps<Props>();

const pageMeta: Record<GradeformsMode, {contextLabel: string}> = {
  braden: {
    contextLabel: 'Braden 记录'
  },
  rating: {
    contextLabel: '跌倒记录'
  },
  'sys-assess': {
    contextLabel: '系统评估'
  }
};

const bradenLabels: Record<string, Record<string, string>> = {
  bradenGjCod: {'1': '完全受限', '2': '非常受限', '3': '轻度受限', '4': '没有改变'},
  bradenCsCod: {'1': '持续潮湿', '2': '非常潮湿', '3': '偶尔潮湿', '4': '极少潮湿'},
  bradenHdnlCod: {'1': '卧床不起', '2': '局限于椅', '3': '偶尔行走', '4': '经常行走'},
  bradenYdnlCod: {'1': '完全受限', '2': '严重受限', '3': '轻度受限', '4': '不受限'},
  bradenYyCod: {'1': '重度营养摄入不足', '2': '可能营养摄入不足', '3': '营养摄入适当', '4': '营养摄入良好'}
};

const pageContext = computed<GradeformsApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));
const contextLabel = computed(() => pageMeta[props.mode].contextLabel);
const emgSeq = ref(new URLSearchParams(window.location.search).get('emgSeq') || new URLSearchParams(window.location.search).get('emg_seq') || '');
const rows = ref<GradeRecord[]>([]);
const total = ref(0);
const isLoading = ref(false);
const isDeleting = ref(false);
const errorMessage = ref('');
const hasLoaded = ref(false);

const columns = computed(() => {
  if (props.mode === 'braden') {
    return [
      {key: 'hlDate', label: '填写时间', minWidth: 150},
      {key: 'bradenGjCod', label: '感知', minWidth: 120},
      {key: 'bradenCsCod', label: '潮湿', minWidth: 120},
      {key: 'bradenHdnlCod', label: '活动能力', minWidth: 120},
      {key: 'bradenYdnlCod', label: '移动能力', minWidth: 120},
      {key: 'bradenYyCod', label: '营养', minWidth: 150},
      {key: 'bradenSco', label: '总分', width: 72},
      {key: 'zhuangRuDate', label: '转入日期', minWidth: 130},
      {key: 'hsName', label: '护士签名', minWidth: 110}
    ];
  }
  if (props.mode === 'rating') {
    return [
      {key: 'hlDate', label: '填写时间', minWidth: 150},
      {key: 'zcddexpfYsza', label: '意识障碍', minWidth: 110},
      {key: 'zcddexpfZsty', label: '主诉头晕', minWidth: 110},
      {key: 'measureZtys', label: '给予肢体约束', minWidth: 130},
      {key: 'other', label: '其他', minWidth: 160},
      {key: 'cratName', label: '护士签名', minWidth: 110}
    ];
  }
  return [
    {key: 'crtDat', label: '创建时间', minWidth: 150},
    {key: 'xtpgJlhz', label: '评估情况', minWidth: 220},
    {key: 'xtpgHs', label: '护士', minWidth: 110},
    {key: 'xtpgSjhs', label: '上级护士', minWidth: 110},
    {key: 'xtpgAqcsCod', label: '安全措施', minWidth: 180}
  ];
});

function errorText(error: unknown, fallback: string) {
  if (error instanceof GradeformsApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

function valueOf(record: GradeRecord, key: string) {
  const value = record[key];
  return value === undefined || value === null ? '' : String(value);
}

function formatCell(record: GradeRecord, key: string) {
  const value = valueOf(record, key);
  if (!value) return '未填写';
  if (props.mode === 'braden' && bradenLabels[key]?.[value]) return bradenLabels[key][value];
  if (props.mode === 'rating' && ['zcddexpfYsza', 'zcddexpfZsty', 'measureZtys'].includes(key)) {
    return Number(value) > 0 ? '是' : '否';
  }
  if (key === 'xtpgAqcsCod') return value.split(',').filter(Boolean).join('、') || '未填写';
  return value;
}

function rowKey(record: GradeRecord) {
  return String(record.xtpgSeq ?? record.pgId ?? record.id ?? record.seqno ?? JSON.stringify(record));
}

async function loadRecords() {
  const currentEmgSeq = emgSeq.value.trim();
  errorMessage.value = '';
  if (!currentEmgSeq) {
    rows.value = [];
    total.value = 0;
    hasLoaded.value = false;
    errorMessage.value = '当前页面缺少患者就诊序号 emgSeq，请从患者详情进入或输入有效序号后查询。';
    return;
  }

  isLoading.value = true;
  try {
    const result = await listGradeRecords(pageContext.value, props.mode, currentEmgSeq);
    rows.value = result.rows;
    total.value = result.total;
    hasLoaded.value = true;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    hasLoaded.value = false;
    errorMessage.value = errorText(error, '评分评估记录加载失败');
  } finally {
    isLoading.value = false;
  }
}

async function removeRecord(record: GradeRecord) {
  if (isDeleting.value) return;
  isDeleting.value = true;
  errorMessage.value = '';
  try {
    await deleteGradeRecord(pageContext.value, props.mode, record);
    ElMessage.success('记录已删除');
    await loadRecords();
  } catch (error) {
    errorMessage.value = errorText(error, '评分评估记录删除失败');
  } finally {
    isDeleting.value = false;
  }
}

onMounted(() => {
  void loadRecords();
});
</script>

<template>
  <section class="gradeforms-page">
    <section class="gradeforms-toolbar" aria-label="患者上下文">
      <label class="gradeforms-query-label" for="gradeforms-emg-seq">患者就诊序号</label>
      <ElInput
        id="gradeforms-emg-seq"
        v-model="emgSeq"
        class="gradeforms-query-input"
        clearable
        placeholder="输入 emgSeq"
        @keyup.enter="loadRecords"
      />
      <ElButton type="primary" :loading="isLoading" @click="loadRecords">查询记录</ElButton>
      <span class="gradeforms-contract-note">数据来自旧版评分接口；当前 Go 后端尚未迁移新增、编辑和打印契约。</span>
      <div class="gradeforms-heading-actions">
        <span class="gradeforms-context">{{ contextLabel }} · {{ total }} 条</span>
        <ElButton :loading="isLoading" @click="loadRecords">刷新</ElButton>
      </div>
    </section>

    <ElAlert v-if="errorMessage" class="gradeforms-alert" type="error" :closable="false" :title="errorMessage" />

    <section class="gradeforms-table" :aria-busy="isLoading">
      <ElSkeleton v-if="isLoading" :rows="6" animated />
      <ElTable v-else-if="rows.length" :data="rows" :row-key="rowKey" border stripe>
        <ElTableColumn type="index" label="#" width="52" />
        <ElTableColumn v-for="column in columns" :key="column.key" :label="column.label" :min-width="column.minWidth" :width="column.width" show-overflow-tooltip>
          <template #default="{row}">{{ formatCell(row, column.key) }}</template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="96" fixed="right">
          <template #default="{row}">
            <ElPopconfirm title="确认删除这条记录？" confirm-button-text="删除" cancel-button-text="取消" @confirm="removeRecord(row)">
              <template #reference>
                <ElButton link type="danger" :loading="isDeleting">删除</ElButton>
              </template>
            </ElPopconfirm>
          </template>
        </ElTableColumn>
      </ElTable>
      <ElEmpty v-else description="暂无评分评估记录" />
    </section>

    <footer class="gradeforms-footer">
      <span v-if="hasLoaded">已加载 {{ rows.length }} 条记录</span>
      <span>页面访问权限由当前项目菜单会话控制。</span>
    </footer>
  </section>
</template>

<style scoped>
.gradeforms-page { display: flex; min-width: 0; min-height: 100%; flex-direction: column; background: #fff; color: #172033; }
.gradeforms-heading-actions { display: flex; align-items: center; flex: 0 0 auto; gap: 10px; }
.gradeforms-heading-actions { margin-left: auto; }
.gradeforms-context { color: #526173; font-size: 12px; white-space: nowrap; }
.gradeforms-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 12px 22px; border-bottom: 1px solid #e2e8f0; background: #f8fafc; }
.gradeforms-query-label { color: #344054; font-size: 12px; font-weight: 600; }
.gradeforms-query-input { width: 220px; }
.gradeforms-contract-note { color: #64748b; font-size: 12px; }
.gradeforms-alert { margin: 12px 22px 0; }
.gradeforms-table { position: relative; flex: 1 1 auto; min-height: 260px; padding: 0 22px; overflow: auto; }
.gradeforms-table :deep(.el-table) { width: 100%; margin-top: 12px; }
.gradeforms-table :deep(.el-skeleton) { padding-top: 22px; }
.gradeforms-table :deep(.el-empty) { min-height: 240px; }
.gradeforms-footer { display: flex; justify-content: space-between; gap: 16px; min-height: 48px; padding: 14px 22px; border-top: 1px solid #e2e8f0; color: #64748b; font-size: 12px; }

@media (max-width: 760px) {
  .gradeforms-heading-actions { width: 100%; justify-content: space-between; margin-top: 4px; margin-left: 0; }
  .gradeforms-toolbar, .gradeforms-table { padding-left: 16px; padding-right: 16px; }
  .gradeforms-query-input { width: min(100%, 260px); }
  .gradeforms-contract-note { flex-basis: 100%; }
  .gradeforms-alert { margin-left: 16px; margin-right: 16px; }
  .gradeforms-footer { display: block; padding-left: 16px; padding-right: 16px; }
  .gradeforms-footer span { display: block; }
  .gradeforms-footer span + span { margin-top: 6px; }
}
</style>
