<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import {useRoute} from 'vue-router';
import {ElAlert, ElButton, ElEmpty, ElSkeleton, ElTable, ElTableColumn, ElTag} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import {getAdmissionAssessment, listSystemAssessments, NursingApiError, type NursingApiContext, type NursingRecord} from './nursing-api';
import NursingPatientContextMenu from './components/NursingPatientContextMenu.vue';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
const props = defineProps<Props>();
const route = useRoute();
const context = computed<NursingApiContext>(() => ({apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken}));
const isSystemAssessment = computed(() => {
  const path = route.path.toLowerCase();
  return path.includes('nursing-sys-assessment') || path.includes('nursing_sys_assessment')
    || path.includes('system-assessment') || path.includes('sysassess');
});
const title = computed(() => isSystemAssessment.value ? '系统评估' : '入院护理评估单');
const emgSeq = computed(() => String(route.query.emgSeq || '').trim());
const rows = ref<NursingRecord[]>([]);
const fields = ref<Array<{key: string; value: string}>>([]);
const isLoading = ref(false);
const errorMessage = ref('');

function errorText(error: unknown, fallback: string) { return error instanceof NursingApiError ? error.message : error instanceof Error ? error.message : fallback; }
function valueOf(record: NursingRecord, key: string) { const value = record[key]; return value === undefined || value === null || value === '' ? '未填写' : String(value); }
function rowKey(record: NursingRecord) { return String(record.xtpgSeq ?? record.id ?? JSON.stringify(record)); }

async function loadAssessment() {
  errorMessage.value = '';
  rows.value = [];
  fields.value = [];
  if (!emgSeq.value.trim()) { errorMessage.value = '当前页面缺少患者就诊序号 emgSeq，请从患者详情进入。'; return; }
  isLoading.value = true;
  try {
    if (isSystemAssessment.value) {
      const page = await listSystemAssessments(context.value, emgSeq.value, 1, 100);
      rows.value = page.rows;
    } else {
      const record = await getAdmissionAssessment(context.value, emgSeq.value);
      fields.value = Object.entries(record)
        .filter(([, value]) => value !== undefined && value !== null && value !== '')
        .map(([key, value]) => ({key, value: typeof value === 'string' ? value : JSON.stringify(value)}));
    }
  } catch (error) { errorMessage.value = errorText(error, `${title.value}加载失败`); }
  finally { isLoading.value = false; }
}

watch(() => [props.projectId, props.accessToken, route.query.emgSeq], () => { void loadAssessment(); });
onMounted(loadAssessment);
</script>

<template>
  <section class="nursing-assessment-page">
    <NursingPatientContextMenu />
    <div class="nursing-assessment-toolbar"><ElButton :loading="isLoading" @click="loadAssessment">刷新</ElButton></div>
    <ElAlert v-if="errorMessage" class="nursing-assessment-alert" type="error" :closable="false" :title="errorMessage" />
    <section class="nursing-assessment-content" :aria-busy="isLoading">
      <ElSkeleton v-if="isLoading" :rows="8" animated />
      <ElTable v-else-if="isSystemAssessment && rows.length" :data="rows" :row-key="rowKey" border stripe>
        <ElTableColumn type="index" label="#" width="52" />
        <ElTableColumn label="护理单时间" min-width="150"><template #default="{row}">{{ valueOf(row, 'hlDate') }}</template></ElTableColumn>
        <ElTableColumn label="评估情况" min-width="240" show-overflow-tooltip><template #default="{row}">{{ valueOf(row, 'xtpgJlhz') }}</template></ElTableColumn>
        <ElTableColumn label="护士" min-width="110"><template #default="{row}">{{ valueOf(row, 'xtpgHs') }}</template></ElTableColumn>
        <ElTableColumn label="上级护士" min-width="110"><template #default="{row}">{{ valueOf(row, 'xtpgSjhs') }}</template></ElTableColumn>
        <ElTableColumn label="安全措施" min-width="180" show-overflow-tooltip><template #default="{row}">{{ valueOf(row, 'xtpgAqcsCod') }}</template></ElTableColumn>
      </ElTable>
      <div v-else-if="!isSystemAssessment && fields.length" class="nursing-assessment-fields">
        <div v-for="field in fields" :key="field.key" class="nursing-assessment-field"><span>{{ field.key }}</span><strong>{{ field.value }}</strong></div>
      </div>
      <ElEmpty v-else :description="isSystemAssessment ? '暂无系统评估记录' : '暂无入院护理评估内容'" />
    </section>
    <footer class="nursing-assessment-footer"><ElTag type="info" effect="plain">只读迁移版</ElTag><span>新增、编辑、签名和打印需等待后端护理业务接口迁移。</span></footer>
  </section>
</template>

<style scoped>
.nursing-assessment-page { min-height: 100%; background: #fff; color: #172b36; }
.nursing-assessment-toolbar { display: flex; justify-content: flex-end; padding: 12px 22px; border-bottom: 1px solid #dbe4e8; background: #fff; }
.nursing-assessment-alert { margin: 14px 22px 0; }
.nursing-assessment-content { min-height: 320px; padding: 14px 22px; overflow: auto; }
.nursing-assessment-content :deep(.el-skeleton) { padding-top: 8px; }
.nursing-assessment-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1px; margin-top: 2px; border: 1px solid #dbe4e8; background: #dbe4e8; }
.nursing-assessment-field { min-width: 0; padding: 12px 14px; background: #fff; }
.nursing-assessment-field span, .nursing-assessment-field strong { display: block; overflow-wrap: anywhere; }
.nursing-assessment-field span { color: #657983; font-size: 12px; }
.nursing-assessment-field strong { margin-top: 5px; color: #233d49; font-size: 13px; font-weight: 600; }
.nursing-assessment-footer { display: flex; align-items: center; gap: 10px; padding: 12px 22px 18px; border-top: 1px solid #dbe4e8; color: #657983; font-size: 12px; }
@media (max-width: 700px) { .nursing-assessment-toolbar { padding-right: 16px; padding-left: 16px; } .nursing-assessment-alert, .nursing-assessment-content { margin-right: 16px; margin-left: 16px; } .nursing-assessment-content { padding-right: 0; padding-left: 0; } .nursing-assessment-footer { display: block; padding-right: 16px; padding-left: 16px; } .nursing-assessment-footer span { display: block; margin-top: 8px; } }
</style>
