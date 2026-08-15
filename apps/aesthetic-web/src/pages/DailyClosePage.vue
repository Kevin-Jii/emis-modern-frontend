<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElDatePicker, ElInput, ElInputNumber, ElMessage, ElMessageBox, ElTag} from 'element-plus';
import {Checked, Refresh, Unlock} from '@element-plus/icons-vue';
import {approveDailyCloseReopen, closeBusinessDay, fetchDailyClose, formatMoney, requestDailyCloseReopen, type AestheticApiContext, type DailyCloseReopenRequest, type DailyCloseSummary} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate} from '../business-date';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const businessDate = ref(shanghaiBusinessDate());
const summary = ref<DailyCloseSummary | null>(null);
const reopenMode = ref<'request' | 'approve' | null>(null);
const reopenRequest = ref<DailyCloseReopenRequest | null>(null);
const reopenForm = reactive({requestId: 0, version: 1, reason: ''});
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const apiContext = computed<AestheticApiContext>(() => props);

async function loadDailyClose() {
  begin();
  try {
    summary.value = await fetchDailyClose(apiContext.value, businessDate.value);
  } catch (error) {
    if (error instanceof Error && 'status' in error && error.status === 404) {
      summary.value = {dailyClosureId: 0, businessDate: businessDate.value, orderCount: 0, paymentCount: 0, gross: '0.00', refund: '0.00', net: '0.00', status: 'OPEN', version: 0};
    } else {
      summary.value = null;
      fail(error, '日结数据加载失败');
    }
  } finally {
    finish();
  }
}

function openReopenAction(mode: 'request' | 'approve') {
  reopenMode.value = mode;
  reopenForm.reason = '';
  if (mode === 'approve' && reopenRequest.value) {
    reopenForm.requestId = reopenRequest.value.reopenRequestId;
    reopenForm.version = reopenRequest.value.version;
  }
}

async function submitReopen() {
  if (!summary.value || !reopenForm.reason.trim()) {
    ElMessage.warning('请填写重开原因');
    return;
  }
  if (reopenMode.value === 'approve' && (!reopenForm.requestId || !reopenForm.version)) {
    ElMessage.warning('请填写申请编号和版本');
    return;
  }
  isSubmitting.value = true;
  try {
    if (reopenMode.value === 'request') {
      reopenRequest.value = await requestDailyCloseReopen(apiContext.value, summary.value.dailyClosureId, reopenForm.reason.trim());
      reopenForm.requestId = reopenRequest.value.reopenRequestId;
      reopenForm.version = reopenRequest.value.version;
      reopenMode.value = null;
      ElMessage.success(`重开申请 #${reopenRequest.value.reopenRequestId} 已提交`);
    } else if (reopenMode.value === 'approve') {
      reopenRequest.value = await approveDailyCloseReopen(apiContext.value, reopenForm.requestId, reopenForm.version, reopenForm.reason.trim());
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
          <div class="reopen-panel__form">
            <template v-if="reopenMode === 'approve'">
              <label>申请编号<ElInputNumber v-model="reopenForm.requestId" :min="1" controls-position="right" /></label>
              <label>申请版本<ElInputNumber v-model="reopenForm.version" :min="1" controls-position="right" /></label>
            </template>
            <label class="reopen-panel__reason">{{ reopenMode === 'request' ? '申请原因' : '审批原因' }}<ElInput v-model="reopenForm.reason" type="textarea" :rows="2" maxlength="500" show-word-limit /></label>
            <div class="reopen-panel__actions"><ElButton @click="reopenMode = null">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitReopen">{{ reopenMode === 'request' ? '提交申请' : '批准重开' }}</ElButton></div>
          </div>
        </section>
        <section v-if="reopenRequest" class="reopen-result" aria-live="polite"><strong>重开申请 #{{ reopenRequest.reopenRequestId }}</strong><span>{{ reopenRequest.status }} · 版本 {{ reopenRequest.version }}</span></section>
      </div>
      <footer v-if="summary" class="sticky-action-bar"><span v-if="summary.status === 'LOCKED'">该营业日已经关闭，重开必须提交原因并经过审批。</span><span v-else>日结由服务端按事实流水重新汇总，提交时校验 Approve 权限。</span><template v-if="summary.status === 'LOCKED'"><ElButton @click="openReopenAction('approve')">审批重开</ElButton><ElButton type="primary" :icon="Unlock" @click="openReopenAction('request')">申请重开</ElButton></template><ElButton v-else type="primary" :icon="Checked" :loading="isSubmitting" @click="submitDailyClose">确认日结</ElButton></footer>
    </RequestState>
  </section>
</template>
