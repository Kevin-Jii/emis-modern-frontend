<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElInput, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag, ElMessage} from 'element-plus';
import {Phone, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {listFollowups, saveFollowupResult, type AestheticApiContext, type AestheticPermissions, type FollowupTask} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiLocalDateTime} from '../business-date';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<FollowupTask[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const activeTask = ref<FollowupTask | null>(null);
const drawerOpen = ref(false);
const filters = reactive({keyword: '', status: 'PENDING'});
const result = reactive({status: 'COMPLETED', outcome: ''});
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const apiContext = computed<AestheticApiContext>(() => props);

async function loadFollowups() {
  begin();
  try {
    const response = await listFollowups(apiContext.value, {...filters, q: filters.keyword.trim() || undefined, page: pageNum.value, pageSize: pageSize.value});
    rows.value = response.items;
    total.value = response.total;
    permissions.value = response.permissions;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '随访队列加载失败');
  } finally {
    finish();
  }
}

function openFollowup(row: unknown) {
  const task = row as FollowupTask;
  activeTask.value = task;
  Object.assign(result, {status: 'COMPLETED', outcome: task.outcome || ''});
  drawerOpen.value = true;
}

async function submitFollowup() {
  if (!activeTask.value || !result.outcome.trim()) {
    ElMessage.warning('请填写本次随访结果');
    return;
  }
  isSubmitting.value = true;
  try {
    await saveFollowupResult(apiContext.value, activeTask.value.followUpId, {status: result.status, outcome: result.outcome.trim(), version: activeTask.value.version});
    ElMessage.success('随访结果已保存');
    drawerOpen.value = false;
    await loadFollowups();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '随访结果保存失败');
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadFollowups);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="随访队列" description="按到期时间和优先级处理术后回访，避免遗漏风险反馈。" :meta="`${total} 项任务`"><template #actions><ElButton :icon="Refresh" circle title="刷新随访队列" @click="loadFollowups" /></template></PageHeader>
    <section class="filter-bar"><ElInput v-model="filters.keyword" clearable placeholder="渠道或任务标识" :prefix-icon="Search" @keyup.enter="loadFollowups" /><ElSelect v-model="filters.status" clearable placeholder="随访状态"><ElOption label="待随访" value="PENDING" /><ElOption label="已完成" value="COMPLETED" /><ElOption label="已取消" value="CANCELLED" /></ElSelect><div class="filter-actions"><ElButton type="primary" @click="loadFollowups">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="当前没有待随访客户" empty-description="治疗完成后，服务端会按随访计划生成任务。" @retry="loadFollowups">
      <section class="workspace-section table-section"><div class="table-scroll"><ElTable :data="rows" row-key="followUpId" stripe>
        <ElTableColumn label="计划时间" min-width="160"><template #default="scope">{{ shanghaiLocalDateTime(scope.row.scheduledAt) }}</template></ElTableColumn>
        <ElTableColumn label="客户" min-width="110"><template #default="scope">客户 #{{ scope.row.customerId }}</template></ElTableColumn>
        <ElTableColumn prop="channel" label="随访渠道" min-width="110" />
        <ElTableColumn label="治疗记录" min-width="120"><template #default="scope">{{ scope.row.treatmentRecordId ? `#${scope.row.treatmentRecordId}` : '—' }}</template></ElTableColumn>
        <ElTableColumn label="负责人" min-width="110"><template #default="scope">{{ scope.row.assigneeUserId ? `员工 #${scope.row.assigneeUserId}` : '未分配' }}</template></ElTableColumn>
        <ElTableColumn label="状态" width="100"><template #default="scope"><ElTag effect="plain">{{ scope.row.status }}</ElTag></template></ElTableColumn>
        <ElTableColumn v-if="permissions?.update" label="操作" width="108" fixed="right"><template #default="scope"><ElButton v-if="scope.row.status === 'PENDING'" link type="primary" :icon="Phone" @click="openFollowup(scope.row)">记录随访</ElButton></template></ElTableColumn>
      </ElTable></div><footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadFollowups" /></footer></section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" title="记录随访结果" width="520px">
      <section v-if="activeTask" class="followup-summary"><strong>客户 #{{ activeTask.customerId }}</strong><span>{{ activeTask.channel }} · 治疗记录 #{{ activeTask.treatmentRecordId || '—' }}</span><em>计划 {{ shanghaiLocalDateTime(activeTask.scheduledAt) }}</em></section>
      <div class="form-stack"><label>随访状态<ElSelect v-model="result.status"><ElOption label="已完成" value="COMPLETED" /><ElOption label="已取消" value="CANCELLED" /></ElSelect></label><label>随访结果<ElInput v-model="result.outcome" type="textarea" :rows="5" maxlength="1500" show-word-limit /></label></div>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitFollowup">保存结果</ElButton></template>
    </EmisDrawer>
  </section>
</template>
