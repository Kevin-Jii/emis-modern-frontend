<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {Delete, EditPen, Plus, Refresh, Search, View} from '@element-plus/icons-vue';
import {
  ElAlert,
  ElButton,
  ElEmpty,
  ElInput,
  ElMenu,
  ElMenuItem,
  ElMessage,
  ElMessageBox,
  ElPagination,
  ElPopconfirm,
  ElSkeleton,
  ElSubMenu,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import SysAssessEditor from './SysAssessEditor.vue';
import {
  assessmentDefinitionMap,
  assessmentDefinitions,
  hydrateAssessmentValues,
  recordFields,
  serializeAssessmentValues
} from './assessment-data';
import {configureNrsClinicalDictionaries, nrsDictionaryTypeCodes} from './scale-definitions';
import type {
  AssessmentDefinition,
  AssessmentRecordPermissions,
  AssessmentValues
} from './assessment-types';
import {
  createGradeRecord,
  deleteGradeRecord,
  getGradeRecord,
  getGradeformDictionaries,
  GradeformsApiError,
  listGradeRecords,
  updateGradeRecord,
  type GradeformsApiContext,
  type GradeRecord
} from './gradeforms-api';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
}>();

type WorkspaceMode = 'list' | 'create' | 'view' | 'edit';

const categoryOrder: AssessmentDefinition['category'][] = ['综合评估', '基础能力', '风险评估', '专科评分'];
const emptyPermissions = (): AssessmentRecordPermissions => ({query: false, create: false, update: false, delete: false});

const pageContext = computed<GradeformsApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const definitionGroups = computed(() => categoryOrder.map((category) => ({
  category,
  definitions: assessmentDefinitions.filter((definition) => definition.category === category)
})));
const selectedKind = ref(assessmentDefinitions[0]?.kind || 'daily-system-assessment');
const selectedDefinition = computed(() => assessmentDefinitionMap.get(selectedKind.value) || assessmentDefinitions[0]!);
const openCategories = categoryOrder.slice();
const emgSeq = ref(readPatientSequence());
const rows = ref<GradeRecord[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AssessmentRecordPermissions>(emptyPermissions());
const workspaceMode = ref<WorkspaceMode>('list');
const activeRecord = ref<GradeRecord | null>(null);
const editorValues = ref<AssessmentValues>({});
const isLoading = ref(false);
const isSaving = ref(false);
const deletingRecordId = ref('');
const errorMessage = ref('');
const hasLoaded = ref(false);
const nrsDictionariesLoading = ref(true);

async function loadNrsDictionaries() {
  nrsDictionariesLoading.value = true;
  try {
    const dictionaries = await getGradeformDictionaries(pageContext.value, nrsDictionaryTypeCodes);
    configureNrsClinicalDictionaries(dictionaries);
  } catch (error) {
    configureNrsClinicalDictionaries({}, errorText(error, 'NRS 临床评分字典加载失败，相关评分方式已禁止录入。'));
  } finally {
    nrsDictionariesLoading.value = false;
  }
}

function nrsEditorReady() {
  if (selectedDefinition.value.kind !== 'nrs' || !nrsDictionariesLoading.value) return true;
  ElMessage.warning('NRS 临床评分字典正在加载，请稍后重试');
  return false;
}

const editorMode = computed<'create' | 'view' | 'edit'>(() => {
  if (workspaceMode.value === 'create') return 'create';
  if (workspaceMode.value === 'edit') return 'edit';
  return 'view';
});
const canSave = computed(() => workspaceMode.value === 'create' ? permissions.value.create : permissions.value.update);
const validPatientSequence = computed(() => /^\d+$/.test(emgSeq.value.trim()) && Number(emgSeq.value.trim()) > 0);

function readPatientSequence() {
  const query = new URLSearchParams(window.location.search);
  return query.get('emgSeq') || query.get('emg_seq') || '';
}

function errorText(error: unknown, fallback: string) {
  if (error instanceof GradeformsApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

function rowRecordId(record: GradeRecord) {
  const value = record.recordId ?? record.id ?? record.xtpgSeq ?? record.gcsSeq ?? record.pgId;
  return value === undefined || value === null ? '' : String(value);
}

function rowKey(record: GradeRecord) {
  return rowRecordId(record) || JSON.stringify(record);
}

function isCurrentAssessment(record: GradeRecord) {
  const kind = String(recordFields(record).assessmentKind || '').trim();
  if (selectedDefinition.value.kind === 'daily-system-assessment') {
    return !kind || kind === 'daily-system-assessment';
  }
  return kind === selectedDefinition.value.kind;
}

function rowField(record: GradeRecord, key: string) {
  const value = recordFields(record)[key];
  return value === undefined || value === null ? '' : String(value);
}

function rowTime(record: GradeRecord) {
  return rowField(record, selectedDefinition.value.timestampKey)
    || rowField(record, 'crtDat')
    || String(record.createTime || '');
}

function rowScore(record: GradeRecord) {
  const scoreField = selectedDefinition.value.scoreField;
  if (scoreField) return rowField(record, scoreField);
  return rowField(record, 'assessmentScore');
}

function rowSummary(record: GradeRecord) {
  return rowField(record, 'xtpgJlhz') || rowField(record, 'assessmentTitle') || selectedDefinition.value.shortTitle;
}

function rowEvaluator(record: GradeRecord) {
  return rowField(record, 'xtpgHs')
    || rowField(record, 'cratName')
    || rowField(record, 'dzqmNur')
    || String(record.ownerUserId || '');
}

function riskTagType(record: GradeRecord) {
  const risk = rowField(record, 'assessmentRiskLevel');
  if (/极高|高危|高风险|重度|存在/.test(risk)) return 'danger';
  if (/中危|中风险/.test(risk)) return 'warning';
  if (/低危|低风险|正常|自理|清楚|无痛|暂无/.test(risk)) return 'success';
  return 'info';
}

async function confirmDiscard() {
  if (!['create', 'edit'].includes(workspaceMode.value)) return true;
  try {
    await ElMessageBox.confirm('当前填写内容尚未保存，确认离开？', '未保存内容', {
      confirmButtonText: '确认离开',
      cancelButtonText: '继续填写',
      type: 'warning'
    });
    return true;
  } catch {
    return false;
  }
}

function resetEditor() {
  workspaceMode.value = 'list';
  activeRecord.value = null;
  editorValues.value = {};
}

async function loadRecords() {
  errorMessage.value = '';
  if (!validPatientSequence.value) {
    rows.value = [];
    total.value = 0;
    permissions.value = emptyPermissions();
    hasLoaded.value = false;
    errorMessage.value = '请输入有效的患者就诊序号 emgSeq。';
    return;
  }

  isLoading.value = true;
  try {
    const definition = selectedDefinition.value;
    const result = await listGradeRecords(pageContext.value, 'sys-assess', emgSeq.value.trim(), {
      assessmentKind: definition.kind === 'daily-system-assessment' ? undefined : definition.kind,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    });
    const filteredRows = result.rows.filter(isCurrentAssessment);
    rows.value = filteredRows;
    total.value = filteredRows.length === result.rows.length ? result.total : filteredRows.length;
    permissions.value = result.permissions;
    hasLoaded.value = true;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    permissions.value = emptyPermissions();
    hasLoaded.value = false;
    errorMessage.value = errorText(error, '系统评估记录加载失败');
  } finally {
    isLoading.value = false;
  }
}

async function queryRecords() {
  if (!await confirmDiscard()) return;
  resetEditor();
  pageNum.value = 1;
  const query = new URL(window.location.href);
  if (emgSeq.value.trim()) query.searchParams.set('emgSeq', emgSeq.value.trim());
  else query.searchParams.delete('emgSeq');
  query.searchParams.delete('emg_seq');
  window.history.replaceState(window.history.state, '', query);
  await loadRecords();
}

async function selectAssessment(kind: string) {
  if (kind === selectedKind.value) return;
  if (!await confirmDiscard()) return;
  selectedKind.value = kind;
  pageNum.value = 1;
  permissions.value = emptyPermissions();
  resetEditor();
  if (validPatientSequence.value) await loadRecords();
}

async function startCreate() {
  if (!nrsEditorReady()) return;
  if (!validPatientSequence.value) {
    ElMessage.warning('请先输入有效的患者就诊序号并查询');
    return;
  }
  if (!permissions.value.create) {
    ElMessage.error('当前账号没有系统评估新增权限');
    return;
  }
  if (!await confirmDiscard()) return;
  activeRecord.value = null;
  editorValues.value = {};
  workspaceMode.value = 'create';
}

async function openRecord(record: GradeRecord, mode: 'view' | 'edit') {
  if (!nrsEditorReady()) return;
  if (mode === 'edit' && !permissions.value.update) {
    ElMessage.error('当前账号没有系统评估编辑权限');
    return;
  }
  if (!await confirmDiscard()) return;
  const recordId = rowRecordId(record);
  if (!recordId) {
    errorMessage.value = '记录缺少主键，无法加载详情。';
    return;
  }

  isLoading.value = true;
  errorMessage.value = '';
  try {
    const detail = await getGradeRecord(pageContext.value, 'sys-assess', recordId);
    if (!isCurrentAssessment(detail)) {
      throw new Error('记录类型与当前量表不一致，已阻止打开。');
    }
    activeRecord.value = detail;
    editorValues.value = hydrateAssessmentValues(selectedDefinition.value, recordFields(detail));
    workspaceMode.value = mode;
  } catch (error) {
    errorMessage.value = errorText(error, '系统评估详情加载失败');
  } finally {
    isLoading.value = false;
  }
}

async function saveRecord(values: AssessmentValues) {
  if (isSaving.value) return;
  isSaving.value = true;
  errorMessage.value = '';
  try {
    const definition = selectedDefinition.value;
    const fields = serializeAssessmentValues({
      ...values,
      assessmentKind: definition.kind,
      legacyFormKey: definition.legacyFormKey
    });
    if (workspaceMode.value === 'create') {
      await createGradeRecord(pageContext.value, 'sys-assess', emgSeq.value.trim(), fields);
      ElMessage.success('评估记录已新增');
    } else {
      const record = activeRecord.value;
      const recordId = record ? rowRecordId(record) : '';
      const version = Number(record?.version);
      if (!recordId || !Number.isInteger(version) || version <= 0) {
        throw new Error('记录缺少有效主键或 version，请返回列表刷新后重试。');
      }
      await updateGradeRecord(pageContext.value, 'sys-assess', recordId, emgSeq.value.trim(), version, fields);
      ElMessage.success('评估记录已更新');
    }
    resetEditor();
    await loadRecords();
  } catch (error) {
    errorMessage.value = errorText(error, '系统评估记录保存失败');
  } finally {
    isSaving.value = false;
  }
}

async function removeRecord(record: GradeRecord) {
  if (!permissions.value.delete) {
    ElMessage.error('当前账号没有系统评估删除权限');
    return;
  }
  const recordId = rowRecordId(record);
  if (!recordId || deletingRecordId.value) return;
  deletingRecordId.value = recordId;
  errorMessage.value = '';
  try {
    await deleteGradeRecord(pageContext.value, 'sys-assess', record);
    ElMessage.success('评估记录已删除');
    await loadRecords();
  } catch (error) {
    errorMessage.value = errorText(error, '系统评估记录删除失败');
  } finally {
    deletingRecordId.value = '';
  }
}

function changePage(value: number) {
  pageNum.value = value;
  void loadRecords();
}

function changePageSize(value: number) {
  pageSize.value = value;
  pageNum.value = 1;
  void loadRecords();
}

onMounted(() => {
  void loadNrsDictionaries();
  if (validPatientSequence.value) void loadRecords();
});
</script>

<template>
  <section class="sys-assess-page">
    <div class="sys-assess-toolbar" aria-label="患者查询与记录操作">
      <label for="sys-assess-emg-seq">患者就诊序号</label>
      <ElInput
        id="sys-assess-emg-seq"
        v-model="emgSeq"
        class="sys-assess-query"
        clearable
        placeholder="输入 emgSeq"
        @keyup.enter="queryRecords"
      />
      <ElButton type="primary" :icon="Search" :loading="isLoading" @click="queryRecords">查询</ElButton>
      <ElButton :icon="Plus" :disabled="!permissions.create || !validPatientSequence" @click="startCreate">新增</ElButton>
      <ElButton :icon="Refresh" :loading="isLoading" :disabled="!hasLoaded" @click="loadRecords">刷新</ElButton>
    </div>

    <div class="sys-assess-workspace">
      <aside class="sys-assess-catalog" aria-label="量表目录">
        <ElMenu
          :default-active="selectedKind"
          :default-openeds="openCategories"
          class="sys-assess-menu"
          @select="selectAssessment"
        >
          <ElSubMenu v-for="group in definitionGroups" :key="group.category" :index="group.category">
            <template #title>{{ group.category }}</template>
            <ElMenuItem v-for="definition in group.definitions" :key="definition.kind" :index="definition.kind">
              {{ definition.shortTitle }}
            </ElMenuItem>
          </ElSubMenu>
        </ElMenu>
      </aside>

      <main class="sys-assess-main">
        <ElAlert
          v-if="errorMessage"
          class="sys-assess-alert"
          type="error"
          :closable="false"
          :title="errorMessage"
        />

        <SysAssessEditor
          v-if="workspaceMode !== 'list'"
          :definition="selectedDefinition"
          :initial-values="editorValues"
          :user="user"
          :mode="editorMode"
          :saving="isSaving"
          :can-save="canSave"
          @save="saveRecord"
          @cancel="resetEditor"
          @edit="workspaceMode = 'edit'"
        />

        <template v-else>
          <div class="sys-assess-listbar">
            <strong>{{ selectedDefinition.title }}</strong>
            <span v-if="hasLoaded">共 {{ total }} 条</span>
          </div>

          <div class="sys-assess-table" :aria-busy="isLoading">
            <ElSkeleton v-if="isLoading" :rows="7" animated />
            <ElTable v-else-if="rows.length" :data="rows" :row-key="rowKey" height="100%" border stripe>
              <ElTableColumn type="index" label="#" width="52" />
              <ElTableColumn label="评估时间" min-width="158" show-overflow-tooltip>
                <template #default="{row}">{{ rowTime(row) || '未填写' }}</template>
              </ElTableColumn>
              <ElTableColumn label="评分" width="92" align="center">
                <template #default="{row}">{{ rowScore(row) || '未计分' }}</template>
              </ElTableColumn>
              <ElTableColumn label="风险分层" min-width="118">
                <template #default="{row}">
                  <ElTag v-if="rowField(row, 'assessmentRiskLevel')" :type="riskTagType(row)" effect="plain">
                    {{ rowField(row, 'assessmentRiskLevel') }}
                  </ElTag>
                  <span v-else>未分层</span>
                </template>
              </ElTableColumn>
              <ElTableColumn label="评估摘要" min-width="250" show-overflow-tooltip>
                <template #default="{row}">{{ rowSummary(row) }}</template>
              </ElTableColumn>
              <ElTableColumn label="评估人员" min-width="108" show-overflow-tooltip>
                <template #default="{row}">{{ rowEvaluator(row) || '未填写' }}</template>
              </ElTableColumn>
              <ElTableColumn prop="updateTime" label="更新时间" min-width="158" show-overflow-tooltip />
              <ElTableColumn label="操作" width="190" fixed="right">
                <template #default="{row}">
                  <ElButton link type="primary" :icon="View" @click="openRecord(row, 'view')">查看</ElButton>
                  <ElButton v-if="permissions.update" link type="primary" :icon="EditPen" @click="openRecord(row, 'edit')">编辑</ElButton>
                  <ElPopconfirm
                    v-if="permissions.delete"
                    title="确认删除这条评估记录？"
                    confirm-button-text="删除"
                    cancel-button-text="取消"
                    @confirm="removeRecord(row)"
                  >
                    <template #reference>
                      <ElButton
                        link
                        type="danger"
                        :icon="Delete"
                        :loading="deletingRecordId === rowRecordId(row)"
                      >
                        删除
                      </ElButton>
                    </template>
                  </ElPopconfirm>
                </template>
              </ElTableColumn>
            </ElTable>
            <ElEmpty v-else :description="hasLoaded ? '暂无该量表记录' : '请输入患者就诊序号后查询'" />
          </div>

          <footer class="sys-assess-pagination">
            <ElPagination
              v-if="hasLoaded"
              :current-page="pageNum"
              :page-size="pageSize"
              :page-sizes="[20, 50, 100]"
              :total="total"
              layout="total, sizes, prev, pager, next"
              @update:current-page="changePage"
              @update:page-size="changePageSize"
            />
          </footer>
        </template>
      </main>
    </div>
  </section>
</template>

<style scoped>
.sys-assess-page {
  display: flex;
  min-width: 0;
  min-height: 560px;
  height: 100%;
  flex-direction: column;
  background: #fff;
  color: #172033;
}

.sys-assess-toolbar {
  display: flex;
  align-items: center;
  flex: 0 0 52px;
  gap: 8px;
  padding: 8px 16px;
  border-bottom: 1px solid #dfe5ec;
  background: #fff;
}

.sys-assess-toolbar label {
  color: #344054;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.sys-assess-query { width: 220px; }

.sys-assess-workspace {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex: 1 1 auto;
  overflow: hidden;
}

.sys-assess-catalog {
  flex: 0 0 224px;
  min-width: 0;
  overflow: auto;
  border-right: 1px solid #dfe5ec;
  background: #fff;
}

.sys-assess-menu { border-right: 0; }
.sys-assess-menu :deep(.el-sub-menu__title) { height: 40px; color: #344054; font-size: 13px; font-weight: 600; }
.sys-assess-menu :deep(.el-menu-item) { height: 36px; min-width: 0; padding-right: 12px; color: #475467; font-size: 13px; line-height: 36px; }
.sys-assess-menu :deep(.el-menu-item:hover) { background: #fff; color: #0c68d6; }
.sys-assess-menu :deep(.el-menu-item.is-active) { background: #edf5ff; color: #0c68d6; font-weight: 600; }

.sys-assess-main {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
  overflow: hidden;
  background: #fff;
}

.sys-assess-alert { flex: 0 0 auto; margin: 10px 16px 0; }

.sys-assess-listbar {
  display: flex;
  align-items: center;
  flex: 0 0 46px;
  justify-content: space-between;
  gap: 16px;
  padding: 0 16px;
  border-bottom: 1px solid #e7ebf0;
}

.sys-assess-listbar strong { overflow: hidden; color: #263244; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }
.sys-assess-listbar span { color: #667085; font-size: 12px; white-space: nowrap; }

.sys-assess-table {
  min-width: 0;
  min-height: 0;
  flex: 1 1 auto;
  padding: 12px 16px 0;
  overflow: hidden;
}

.sys-assess-table :deep(.el-skeleton) { padding-top: 6px; }
.sys-assess-table :deep(.el-empty) { height: 100%; min-height: 240px; }
.sys-assess-table :deep(.el-table) { width: 100%; }

.sys-assess-pagination {
  display: flex;
  align-items: center;
  flex: 0 0 52px;
  justify-content: flex-end;
  padding: 0 16px;
  border-top: 1px solid #e7ebf0;
  background: #fff;
}

@media (max-width: 900px) {
  .sys-assess-catalog { flex-basis: 196px; }
}

@media (max-width: 700px) {
  .sys-assess-toolbar { min-height: 52px; height: auto; flex-wrap: wrap; flex-basis: auto; }
  .sys-assess-query { width: min(100%, 220px); }
  .sys-assess-workspace { flex-direction: column; overflow: visible; }
  .sys-assess-catalog { flex: 0 0 176px; width: 100%; border-right: 0; border-bottom: 1px solid #dfe5ec; }
  .sys-assess-main { min-height: 520px; }
  .sys-assess-pagination { justify-content: flex-start; overflow-x: auto; }
}
</style>
