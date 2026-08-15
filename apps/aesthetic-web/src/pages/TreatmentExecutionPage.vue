<script setup lang="ts">
import {computed, nextTick, onMounted, reactive, ref} from 'vue';
import {ElButton, ElInput, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag, ElMessage} from 'element-plus';
import {Delete, EditPen, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {listTreatments, saveTreatmentSignature, type AestheticApiContext, type AestheticPermissions, type TreatmentTask} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string; user?: Record<string, unknown> | null}>();
const rows = ref<TreatmentTask[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const activeTreatment = ref<TreatmentTask | null>(null);
const drawerOpen = ref(false);
const signatureCanvas = ref<HTMLCanvasElement | null>(null);
const hasSignature = ref(false);
const isDrawing = ref(false);
const filters = reactive({keyword: '', status: 'DRAFT'});
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const apiContext = computed<AestheticApiContext>(() => props);

async function loadTreatments() {
  begin();
  try {
    const result = await listTreatments(apiContext.value, {...filters, q: filters.keyword.trim() || undefined, page: pageNum.value, pageSize: pageSize.value});
    rows.value = result.items;
    total.value = result.total;
    permissions.value = result.permissions;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '治疗任务加载失败');
  } finally {
    finish();
  }
}

function canvasPoint(event: PointerEvent) {
  const canvas = signatureCanvas.value;
  if (!canvas) {
    return {x: 0, y: 0};
  }
  const bounds = canvas.getBoundingClientRect();
  return {x: (event.clientX - bounds.left) * canvas.width / bounds.width, y: (event.clientY - bounds.top) * canvas.height / bounds.height};
}

function beginSignature(event: PointerEvent) {
  const canvas = signatureCanvas.value;
  const context = canvas?.getContext('2d');
  if (!canvas || !context) {
    return;
  }
  const point = canvasPoint(event);
  canvas.setPointerCapture(event.pointerId);
  context.beginPath();
  context.moveTo(point.x, point.y);
  isDrawing.value = true;
}

function drawSignature(event: PointerEvent) {
  const context = signatureCanvas.value?.getContext('2d');
  if (!context || !isDrawing.value) {
    return;
  }
  const point = canvasPoint(event);
  context.lineWidth = 3;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = '#183e42';
  context.lineTo(point.x, point.y);
  context.stroke();
  hasSignature.value = true;
}

function endSignature() {
  isDrawing.value = false;
}

function clearSignature() {
  const canvas = signatureCanvas.value;
  canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  hasSignature.value = false;
}

function openExecution(row: unknown) {
  const treatment = row as TreatmentTask;
  activeTreatment.value = treatment;
  drawerOpen.value = true;
  void nextTick(clearSignature);
}

async function sha256Text(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function submitExecution() {
  const treatment = activeTreatment.value;
  const canvas = signatureCanvas.value;
  if (!treatment || !canvas) {
    return;
  }
  if (!hasSignature.value) {
    ElMessage.warning('请先完成客户手写签名');
    return;
  }
  isSubmitting.value = true;
  try {
    const signatureData = canvas.toDataURL('image/png');
    await saveTreatmentSignature(apiContext.value, treatment.treatmentRecordId, {
      signerName: String(props.user?.empName || props.user?.userName || '当前操作人'),
      signerRole: 'PRACTITIONER',
      method: 'DRAWN_SIGNATURE',
      signedAt: new Date().toISOString(),
      signatureDigest: await sha256Text(signatureData),
      signedContentHash: await sha256Text(JSON.stringify({
        treatmentRecordId: treatment.treatmentRecordId,
        treatmentNo: treatment.treatmentNo,
        catalogItemId: treatment.catalogItemId,
        version: treatment.version
      }))
    }, treatment.version);
    ElMessage.success('治疗记录已完成签署');
    drawerOpen.value = false;
    await loadTreatments();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '治疗执行提交失败');
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadTreatments);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="治疗执行" description="核对治疗项目和签署内容，保留不可抵赖的客户确认摘要。" :meta="`${total} 项记录`">
      <template #actions><ElButton :icon="Refresh" circle title="刷新治疗任务" @click="loadTreatments" /></template>
    </PageHeader>
    <section class="filter-bar"><ElInput v-model="filters.keyword" clearable placeholder="客户、治疗单或项目" :prefix-icon="Search" @keyup.enter="loadTreatments" /><ElSelect v-model="filters.status" clearable placeholder="记录状态"><ElOption label="待签署" value="DRAFT" /><ElOption label="已签署" value="SIGNED" /><ElOption label="已更正" value="AMENDED" /></ElSelect><div class="filter-actions"><ElButton type="primary" @click="loadTreatments">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无治疗任务" empty-description="已支付并排期的治疗项目会进入执行列表。" @retry="loadTreatments">
      <section class="workspace-section table-section"><div class="table-scroll"><ElTable :data="rows" row-key="treatmentRecordId" stripe>
        <ElTableColumn prop="treatmentNo" label="治疗单号" min-width="140" />
        <ElTableColumn label="客户" min-width="110"><template #default="scope">客户 #{{ scope.row.customerId }}</template></ElTableColumn>
        <ElTableColumn label="治疗项目" min-width="180"><template #default="scope">{{ scope.row.procedureName || `目录项目 #${scope.row.catalogItemId}` }}</template></ElTableColumn>
        <ElTableColumn label="状态" width="100"><template #default="scope"><ElTag effect="plain">{{ scope.row.status }}</ElTag></template></ElTableColumn>
        <ElTableColumn v-if="permissions?.update" label="操作" width="100" fixed="right"><template #default="scope"><ElButton v-if="scope.row.status === 'DRAFT'" link type="primary" :icon="EditPen" @click="openExecution(scope.row)">签署</ElButton></template></ElTableColumn>
      </ElTable></div><footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadTreatments" /></footer></section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" title="治疗记录签署" width="680px">
      <section v-if="activeTreatment" class="treatment-summary"><div><span>客户</span><strong>客户 #{{ activeTreatment.customerId }}</strong></div><div><span>治疗项目</span><strong>{{ activeTreatment.procedureName || `目录项目 #${activeTreatment.catalogItemId}` }}</strong></div><div><span>签署人</span><strong>{{ String(props.user?.empName || props.user?.userName || '当前操作人') }}</strong></div></section>
      <section class="signature-section" aria-labelledby="signature-title">
        <header><div><h3 id="signature-title">经办人手写签署</h3><p>核对治疗记录后由当前登录经办人签署。</p></div><ElButton :icon="Delete" text @click="clearSignature">清除</ElButton></header>
        <canvas ref="signatureCanvas" width="900" height="240" aria-label="手写签名区域" @pointerdown="beginSignature" @pointermove="drawSignature" @pointerup="endSignature" @pointercancel="endSignature" @pointerleave="endSignature" />
        <span :class="{'is-complete': hasSignature}">{{ hasSignature ? '已采集签名' : '等待签名' }}</span>
      </section>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitExecution">提交签名</ElButton></template>
    </EmisDrawer>
  </section>
</template>
