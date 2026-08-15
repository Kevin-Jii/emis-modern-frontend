<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import {ElButton, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag, ElUpload, ElMessage, type UploadFile} from 'element-plus';
import {Download, Refresh, UploadFilled} from '@element-plus/icons-vue';
import {commitImport, downloadImportErrors, listImportJobs, parseAestheticImportFile, previewImport, uploadPlatformImportFile, type AestheticApiContext, type AestheticImportType, type AestheticPermissions, type ImportJob, type ImportPreview} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiLocalDateTime} from '../business-date';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<ImportJob[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const importType = ref<AestheticImportType>('CUSTOMERS');
const selectedFile = ref<File | null>(null);
const preview = ref<ImportPreview | null>(null);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const apiContext = computed<AestheticApiContext>(() => props);

async function loadImports() {
  begin();
  try {
    const result = await listImportJobs(apiContext.value, {page: pageNum.value, pageSize: pageSize.value});
    rows.value = result.items;
    total.value = result.total;
    permissions.value = result.permissions;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '导入任务加载失败');
  } finally {
    finish();
  }
}

function selectFile(uploadFile: UploadFile) {
  selectedFile.value = uploadFile.raw || null;
  preview.value = null;
}

async function runPreflight() {
  if (!selectedFile.value) {
    ElMessage.warning('请先选择 Excel 或 CSV 文件');
    return;
  }
  isSubmitting.value = true;
  try {
    const parsedRows = await parseAestheticImportFile(selectedFile.value, importType.value);
    const uploaded = await uploadPlatformImportFile(apiContext.value, selectedFile.value);
    preview.value = await previewImport(apiContext.value, {importType: importType.value, rows: parsedRows, ...uploaded});
    ElMessage.success('预检完成，请核对结果后提交');
    await loadImports();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '文件导入失败');
  } finally {
    isSubmitting.value = false;
  }
}

async function submitImport() {
  if (!preview.value || preview.value.failedRows > 0) {
    ElMessage.warning('预检存在错误，修正文件后重新预检');
    return;
  }
  isSubmitting.value = true;
  try {
    await commitImport(apiContext.value, preview.value.importJobId, preview.value.version);
    ElMessage.success('导入任务已提交');
    preview.value = null;
    selectedFile.value = null;
    await loadImports();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '导入提交失败');
  } finally {
    isSubmitting.value = false;
  }
}

async function downloadErrors(value: unknown) {
  const job = value as ImportJob;
  try {
    const blob = await downloadImportErrors(apiContext.value, job.importJobId);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `aesthetic-import-${job.importJobId}-errors.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '错误报告下载失败');
  }
}

onMounted(loadImports);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="导入中心" description="读取迁移模板对应工作表，逐行提交服务端校验并保留错误报告。" :meta="`${total} 个任务`"><template #actions><ElButton :icon="Refresh" circle title="刷新任务" @click="loadImports" /></template></PageHeader>
    <section v-if="permissions?.import" class="import-console workspace-section">
      <div class="import-controls"><label>数据类型<ElSelect v-model="importType" @change="preview = null"><ElOption label="客户档案" value="CUSTOMERS" /><ElOption label="项目目录" value="CATALOG" /><ElOption label="套餐目录" value="PACKAGES" /><ElOption label="余额权益" value="ENTITLEMENTS" /><ElOption label="未来预约" value="APPOINTMENTS" /><ElOption label="历史订单流水" value="TRANSACTIONS" /><ElOption label="治疗记录" value="TREATMENTS" /><ElOption label="待办随访" value="FOLLOWUPS" /></ElSelect></label><label>导入文件<ElUpload :auto-upload="false" :limit="1" accept=".xlsx,.csv" :on-change="selectFile" :on-remove="() => { selectedFile = null; preview = null; }"><ElButton :icon="UploadFilled">选择文件</ElButton><template #tip><span class="upload-tip">Excel 按所选类型读取对应工作表；CSV 读取首行表头。文件校验后再上传平台。</span></template></ElUpload></label><div class="import-actions"><ElButton :loading="isSubmitting" :disabled="!selectedFile" @click="runPreflight">预检文件</ElButton><ElButton v-if="permissions?.approve" type="primary" :loading="isSubmitting" :disabled="!preview || preview.failedRows > 0" @click="submitImport">确认导入</ElButton></div></div>
      <div v-if="preview" class="import-preview" role="status"><strong>{{ preview.fileName }}</strong><span>共 {{ preview.totalRows }} 行，预检通过 {{ preview.succeededRows }} 行，错误 {{ preview.failedRows }} 行</span><ElTag :type="preview.failedRows ? 'danger' : 'success'" effect="plain">{{ preview.failedRows ? '需修正' : '可提交' }}</ElTag></div>
    </section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无导入任务" empty-description="上传文件后，校验进度与结果会显示在这里。" @retry="loadImports">
      <section class="workspace-section table-section"><div class="table-scroll"><ElTable :data="rows" row-key="importJobId" stripe>
        <ElTableColumn prop="fileName" label="文件名" min-width="220" show-overflow-tooltip />
        <ElTableColumn prop="importType" label="数据类型" min-width="130" />
        <ElTableColumn prop="createdBy" label="提交人" min-width="100" />
        <ElTableColumn label="提交时间" min-width="160"><template #default="scope">{{ shanghaiLocalDateTime(scope.row.createdAt) || '—' }}</template></ElTableColumn>
        <ElTableColumn label="处理结果" min-width="190"><template #default="scope"><span class="import-result">共 {{ scope.row.totalRows }} 行 · 成功 {{ scope.row.succeededRows }} · 失败 {{ scope.row.failedRows }}</span></template></ElTableColumn>
        <ElTableColumn label="状态" width="100"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'COMPLETED' ? 'success' : scope.row.status === 'FAILED' ? 'danger' : 'warning'">{{ scope.row.status }}</ElTag></template></ElTableColumn>
        <ElTableColumn label="结果" width="90"><template #default="scope"><ElButton v-if="scope.row.failedRows > 0" link type="primary" :icon="Download" @click="downloadErrors(scope.row)">错误表</ElButton></template></ElTableColumn>
      </ElTable></div><footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadImports" /></footer></section>
    </RequestState>
  </section>
</template>
