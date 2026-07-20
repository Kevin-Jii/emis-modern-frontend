<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {
  ElAlert,
  ElButton,
  ElInputNumber,
  ElMessage,
  ElTable,
  ElTableColumn
} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import {
  getTriageTimeoutRules,
  saveTriageTimeoutRules,
  TriageApiError,
  type TriageApiContext,
  type TriageTimeoutRule,
  type TriageTimeoutRuleInput
} from './triage-api';

type Props = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

const props = defineProps<Props>();
const apiContext = computed<TriageApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const levelNames: Record<string, string> = {
  '0': '一级',
  '1': '二级',
  '2': '三级',
  '3': '四级a',
  '4': '四级b'
};

const rules = ref<TriageTimeoutRule[]>([]);
const draftMinutes = reactive<Record<string, number | null>>({});
const loading = ref(false);
const saving = ref(false);
const errorMessage = ref('');
const loaded = ref(false);

const configuredCount = computed(() => Object.values(draftMinutes).filter(value => value !== null && value !== undefined).length);

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function normalizeRules(values: TriageTimeoutRule[]) {
  return Object.entries(levelNames).map(([code, name]) => values.find(rule => rule.triageLevelCode === code) || {
    id: 0,
    triageLevelCode: code,
    triageLevelName: name,
    timeoutMinutes: null,
    version: 0
  });
}

function applyRules(values: TriageTimeoutRule[]) {
  const normalized = normalizeRules(values);
  rules.value = normalized;
  Object.keys(draftMinutes).forEach(code => delete draftMinutes[code]);
  normalized.forEach(rule => {
    draftMinutes[rule.triageLevelCode] = rule.timeoutMinutes;
  });
}

async function loadRules() {
  loading.value = true;
  errorMessage.value = '';
  try {
    applyRules(await getTriageTimeoutRules(apiContext.value));
    loaded.value = true;
  } catch (error) {
    errorMessage.value = errorText(error, '分诊超时规则请求失败');
  } finally {
    loading.value = false;
  }
}

function setDraftMinutes(row: unknown, value: number | null | undefined) {
  const rule = row as TriageTimeoutRule;
  draftMinutes[rule.triageLevelCode] = value ?? null;
}

function buildPayload(): TriageTimeoutRuleInput[] {
  return rules.value.map(rule => ({
    triageLevelCode: rule.triageLevelCode,
    timeoutMinutes: draftMinutes[rule.triageLevelCode] ?? null,
    version: rule.version
  }));
}

async function saveRules() {
  if (saving.value || !loaded.value) return;
  if (configuredCount.value === 0) {
    errorMessage.value = '至少配置一个分诊等级的超时时间';
    return;
  }

  saving.value = true;
  errorMessage.value = '';
  try {
    applyRules(await saveTriageTimeoutRules(apiContext.value, buildPayload()));
    ElMessage.success('分诊超时规则已保存');
  } catch (error) {
    if (error instanceof TriageApiError && error.status === 409) {
      errorMessage.value = '规则已被其他用户修改，请先刷新并确认最新配置后再保存';
    } else {
      errorMessage.value = errorText(error, '分诊超时规则保存失败');
    }
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  void loadRules();
});
</script>

<template>
  <section class="triage-rules-page">
    <div class="triage-rules-actions">
      <ElButton :loading="loading" @click="loadRules">刷新</ElButton>
      <ElButton type="primary" :loading="saving" :disabled="loading || !loaded" @click="saveRules">保存规则</ElButton>
    </div>

    <ElAlert
      class="triage-rules-help"
      type="info"
      :closable="false"
      title="超时时间单位为分钟，清空表示该等级不提醒；项目至少需要配置一个有效阈值。"
    />
    <ElAlert v-if="errorMessage" class="triage-rules-error" type="error" :closable="false" :title="errorMessage" />

    <section class="triage-rules-table" :aria-busy="loading">
      <div v-if="loading" class="triage-rules-loading" role="status">正在加载分诊超时规则</div>
      <ElTable v-else :data="rules" border stripe row-key="triageLevelCode" empty-text="暂无分诊超时规则">
        <ElTableColumn type="index" label="#" width="52" />
        <ElTableColumn prop="triageLevelName" label="分诊等级" width="120" />
        <ElTableColumn label="超时时间" min-width="220">
          <template #default="{row}">
            <div class="triage-rules-input">
              <ElInputNumber
                :model-value="draftMinutes[row.triageLevelCode]"
                :min="1"
                :max="1440"
                :step="1"
                :controls="false"
                clearable
                placeholder="不提醒"
                @update:model-value="setDraftMinutes(row, $event)"
              />
              <span>分钟</span>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="当前状态" width="120">
          <template #default="{row}">{{ draftMinutes[row.triageLevelCode] === null ? '未启用' : '已启用' }}</template>
        </ElTableColumn>
        <ElTableColumn prop="version" label="版本" width="80" />
        <ElTableColumn prop="updatedAt" label="最近更新" min-width="160" show-overflow-tooltip />
      </ElTable>
    </section>

    <footer class="triage-rules-footer">
      <span>已配置 {{ configuredCount }} / {{ rules.length }} 个等级</span>
      <span>保存时会校验最新版本，避免覆盖其他用户的修改。</span>
    </footer>
  </section>
</template>

<style scoped>
.triage-rules-page {
  display: flex;
  min-width: 0;
  min-height: 100%;
  flex-direction: column;
  background: #fff;
  color: #172033;
}

.triage-rules-actions { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 22px; border-bottom: 1px solid #e2e8f0; background: #fff; }
.triage-rules-help, .triage-rules-error { margin: 12px 22px 0; }
.triage-rules-table { flex: 1 1 auto; min-height: 260px; padding: 0 22px; overflow: auto; }
.triage-rules-table :deep(.el-table) { width: 100%; margin-top: 12px; }
.triage-rules-input { display: flex; align-items: center; gap: 8px; }
.triage-rules-input :deep(.el-input-number) { width: 160px; }
.triage-rules-input span { color: #64748b; font-size: 12px; }
.triage-rules-loading { display: grid; min-height: 220px; place-items: center; color: #64748b; font-size: 13px; }
.triage-rules-footer { display: flex; justify-content: space-between; gap: 16px; min-height: 48px; padding: 14px 22px; border-top: 1px solid #e2e8f0; color: #64748b; font-size: 12px; }

@media (max-width: 760px) {
  .triage-rules-actions { padding-right: 16px; padding-left: 16px; }
  .triage-rules-help, .triage-rules-error, .triage-rules-table { margin-left: 16px; margin-right: 16px; }
  .triage-rules-table { padding-left: 0; padding-right: 0; }
  .triage-rules-footer { display: block; padding-left: 16px; padding-right: 16px; }
  .triage-rules-footer span { display: block; }
  .triage-rules-footer span + span { margin-top: 6px; }
}
</style>
