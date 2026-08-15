<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElDatePicker, ElInput, ElMessage, ElMessageBox, ElTag} from 'element-plus';
import {Checked, Refresh, Unlock} from '@element-plus/icons-vue';
import {
  approveDailyCloseReopen,
  closeBusinessDay,
  fetchDailyClose,
  formatMoney,
  listAllDailyCloseReopenRequests,
  requestDailyCloseReopen,
  type AestheticApiContext,
  type AestheticPermissions,
  type DailyCloseReopenRequest,
  type DailyCloseSummary
} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate} from '../business-date';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const businessDate = ref(shanghaiBusinessDate());
const summary = ref<DailyCloseSummary | null>(null);
const permissions = ref<AestheticPermissions | null>(null);
const reopenMode = ref<'request' | 'approve' | null>(null);
const reopenRequest = ref<DailyCloseReopenRequest | null>(null);
const reopenForm = reactive({reason: ''});
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const apiContext = computed<AestheticApiContext>(() => props);

async function loadDailyClose() {
  begin();
  try {
    const requests = await listAllDailyCloseReopenRequests(apiContext.value, {status: 'PENDING'});
    permissions.value = requests.permissions;
    try {
      summary.value = await fetchDailyClose(apiContext.value, businessDate.value);
    } catch (error) {
      if (error instanceof Error && 'status' in error && error.status === 404) {
        summary.value = {dailyClosureId: 0, businessDate: businessDate.value, orderCount: 0, paymentCount: 0, gross: '0.00', refund: '0.00', net: '0.00', status: 'OPEN', version: 0};
      } else {
        throw error;
      }
    }
    reopenRequest.value = requests.items.find((request) => request.dailyClosureId === summary.value?.dailyClosureId) || null;
    reopenMode.value = null;
  } catch (error) {
    summary.value = null;
    permissions.value = null;
    reopenRequest.value = null;
    fail(error, '日结数据加载失败');
  } finally {
    finish();
  }
}

function openReopenAction(mode: 'request' | 'approve') {
  if (mode === 'approve' && !reopenRequest.value) {
    ElMessage.warning('当前营业日没有待审批的重开申请');
    return;
  }
  reopenMode.value = mode;
  reopenForm.reason = '';
}

async function submitReopen() {
  if (!summary.value || !reopenForm.reason.trim()) {
    ElMessage.warning('请填写重开原因');
    return;
  }
  if (reopenMode.value === 'approve' && !reopenRequest.value) {
    ElMessage.warning('待审批申请已变化，请刷新后重试');
    return;
  }
  isSubmitting.value = true;
  try {
    if (reopenMode.value === 'request') {
      reopenRequest.value = await requestDailyCloseReopen(apiContext.value, summary.value.dailyClosureId, reopenForm.reason.trim());
      reopenMode.value = null;
      ElMessage.success(`重开申请 #${reopenRequest.value.reopenRequestId} 已提交`);
    } else if (reopenMode.value === 'approve') {
      const pending = reopenRequest.value!;
      await approveDailyCloseReopen(apiContext.value, pending.reopenRequestId, pending.version, reopenForm.reason.trim());
      reopenMode.value = null;
      ElMessage.success('重开申请已批准');
      await loadDailyClose();
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '重开操作失败');
  } finally {
    isSubmitting.value = false;
  }
}

async function submitDailyClose() {
  if (!summary.value) {
    return;
  }
  try {
    await ElMessageBox.confirm(
      `确认关闭 ${businessDate.value} 营业日？关闭后资金记录需走冲正流程。`,
      '确认日结',
      {confirmButtonText: '确认关闭', cancelButtonText: '取消', type: 'warning'}
    );
  } catch {
    return;
  }
  isSubmitting.value = true;
  try {
    summary.value = await closeBusinessDay(apiContext.value, businessDate.value);
    ElMessage.success('营业日已完成日结');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '日结提交失败');
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadDailyClose);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="日结" description="按上海业务日汇总订单、收款和退款后执行关账。" :meta="summary?.status || '待加载'">
      <template #actions><ElDatePicker v-model="businessDate" type="date" value-format="YYYY-MM-DD" aria-label="营业日" @change="loadDailyClose" /><ElButton :icon="Refresh" circle title="刷新日结" @click="loadDailyClose" /></template>
    </PageHeader>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!summary" empty-title="暂无日结数据" empty-description="该营业日尚未产生可汇总的资金记录。" @retry="loadDailyClose">
      <div v-if="summary" class="daily-close-layout">
        <section class="daily-close-summary">
          <header><div><span>营业日</span><strong>{{ summary.businessDate }}</strong></div><ElTag :type="summary.status === 'LOCKED' ? 'success' : 'warning'" effect="plain">{{ summary.status }}</ElTag></header>
          <dl>
            <div><dt>订单数</dt><dd>{{ summary.orderCount }}</dd></div>
            <div><dt>支付笔数</dt><dd>{{ summary.paymentCount }}</dd></div>
            <div><dt>收款金额</dt><dd>{{ formatMoney(summary.gross) }}</dd></div>
            <div><dt>退款金额</dt><dd>− {{ formatMoney(summary.refund) }}</dd></div>
            <div class="is-primary"><dt>净收金额</dt><dd>{{ formatMoney(summary.net) }}</dd></div>
          </dl>
          <footer v-if="summary.status === 'LOCKED'"><span>关账人 #{{ summary.closedBy || '—' }}</span><time>{{ summary.closedAt || '' }}</time></footer>
        </section>
        <section v-if="summary.status === 'LOCKED' && reopenMode" class="workspace-section reopen-panel">
          <header class="section-heading"><h2>{{ reopenMode === 'request' ? '申请重开营业日' : '审批重开申请' }}</h2><span>所有动作写入审计记录</span></header>
          <div class="reopen-panel__form daily-reopen-form">
            <section v-if="reopenMode === 'approve' && reopenRequest" class="pending-reopen-summary">
              <div><span>申请编号</span><strong>#{{ reopenRequest.reopenRequestId }}</strong></div>
              <div><span>申请人</span><strong>#{{ reopenRequest.requestedBy }}</strong></div>
              <div><span>申请原因</span><strong>{{ reopenRequest.reason }}</strong></div>
              <div><span>提交时间</span><strong>{{ reopenRequest.requestedAt }}</strong></div>
            </section>
            <label class="reopen-panel__reason">{{ reopenMode === 'request' ? '申请原因' : '审批原因' }}<ElInput v-model="reopenForm.reason" type="textarea" :rows="2" maxlength="500" show-word-limit /></label>
            <div class="reopen-panel__actions"><ElButton @click="reopenMode = null">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitReopen">{{ reopenMode === 'request' ? '提交申请' : '批准重开' }}</ElButton></div>
          </div>
        </section>
        <section v-if="reopenRequest" class="reopen-result" aria-live="polite"><strong>待审批重开申请 #{{ reopenRequest.reopenRequestId }}</strong><span>申请人 #{{ reopenRequest.requestedBy }} · {{ reopenRequest.requestedAt }}</span></section>
      </div>
      <footer v-if="summary && permissions?.approve" class="sticky-action-bar"><span v-if="summary.status === 'LOCKED'">该营业日已经关闭，重开必须提交原因并经过审批。</span><span v-else>日结由服务端按事实流水重新汇总，提交时校验 Approve 权限。</span><template v-if="summary.status === 'LOCKED'"><ElButton v-if="reopenRequest" @click="openReopenAction('approve')">审批重开</ElButton><ElButton v-else type="primary" :icon="Unlock" @click="openReopenAction('request')">申请重开</ElButton></template><ElButton v-else type="primary" :icon="Checked" :loading="isSubmitting" @click="submitDailyClose">确认日结</ElButton></footer>
    </RequestState>
  </section>
</template>

<style scoped>
.daily-reopen-form { grid-template-columns: minmax(0, 1fr) auto; }
.daily-reopen-form .reopen-panel__reason { grid-column: 1 / 2; }
.pending-reopen-summary { display: grid; grid-template-columns: 120px 120px minmax(220px, 1fr) minmax(170px, .7fr); grid-column: 1 / -1; border: 1px solid #dce4e5; background: #f7f9f9; }
.pending-reopen-summary div { display: grid; min-width: 0; gap: 4px; padding: 10px 12px; border-right: 1px solid #e4e9ea; }
.pending-reopen-summary div:last-child { border-right: 0; }
.pending-reopen-summary span { color: #687980; font-size: 10px; }
.pending-reopen-summary strong { overflow-wrap: anywhere; color: #263b40; font-size: 12px; }
@media (max-width: 720px) {
  .daily-reopen-form { grid-template-columns: minmax(0, 1fr); }
  .daily-reopen-form .reopen-panel__reason { grid-column: auto; }
  .pending-reopen-summary { grid-template-columns: minmax(0, 1fr); }
  .pending-reopen-summary div { border-right: 0; border-bottom: 1px solid #e4e9ea; }
}
</style>
