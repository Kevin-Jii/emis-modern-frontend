<script setup lang="ts">
import {computed} from 'vue';
import {Plus, Refresh, Search} from '@element-plus/icons-vue';
import {ElAlert, ElButton, ElDatePicker, ElInput, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn} from 'element-plus';
import type {PersonnelMaintainApiContext} from './personnel-maintain-api';
import type {PersonnelMorningMeeting} from './personnel-meeting-api';
import PersonnelMeetingHandoverDialog from './PersonnelMeetingHandoverDialog.vue';
import {usePersonnelMeetingPage} from './composables/personnel-meeting-use-page';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const context = computed<PersonnelMaintainApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const page = usePersonnelMeetingPage(context);

function rowFromScope(row: unknown) {
  return row as PersonnelMorningMeeting;
}

function patientSummary(row: PersonnelMorningMeeting) {
  return [
    row.vstCad ? `就诊卡号：${row.vstCad}` : '',
    row.ryDate ? `入院时间：${row.ryDate}` : '',
    row.cstSex ? `性别：${row.cstSex === '0' ? '男' : row.cstSex === '1' ? '女' : row.cstSex}` : '',
    row.cstAge ? `年龄：${row.cstAge}` : '',
    row.rqDate ? `入抢时间：${row.rqDate}` : '',
    row.hzzd ? `诊断：${row.hzzd}` : ''
  ].filter(Boolean).join('；') || '暂无补充信息';
}
</script>

<template>
  <section class="meeting-page">
    <header class="meeting-header">
      <div>
        <p class="meeting-kicker">人员维护</p>
        <h1>会议交接</h1>
        <p>维护晨会交接中的在床患者记录</p>
      </div>
      <div class="meeting-header-actions">
        <ElButton :icon="Refresh" :loading="page.isLoading.value" @click="page.loadRows">刷新</ElButton>
        <ElButton v-if="page.canCreate.value" type="primary" :icon="Plus" @click="page.openCreate">新增</ElButton>
      </div>
    </header>

    <div class="meeting-toolbar">
      <ElInput v-model="page.patientName.value" clearable placeholder="患者姓名" class="meeting-search" @keyup.enter="page.search" />
      <ElDatePicker v-model="page.beginDate.value" type="date" value-format="YYYY-MM-DD" :clearable="false" />
      <ElSelect v-model="page.bedPlace.value" clearable placeholder="病区" class="meeting-place">
        <ElOption label="全部" value="" />
        <ElOption label="抢救室" value="291" />
        <ElOption label="留观室" value="290" />
      </ElSelect>
      <ElButton type="primary" :icon="Search" @click="page.search">查询</ElButton>
      <ElButton v-if="page.canCreate.value" @click="page.importPatients()">导入在床患者</ElButton>
      <ElButton v-if="page.canCreate.value" @click="page.importPatients('291')">导入抢救室</ElButton>
      <ElButton v-if="page.canCreate.value" @click="page.importPatients('290')">导入留观室</ElButton>
    </div>

    <ElAlert v-if="page.errorMessage.value" class="meeting-alert" type="error" :closable="false" :title="page.errorMessage.value" show-icon />

    <div class="meeting-table-wrap">
      <ElTable v-loading="page.isLoading.value" :data="page.rows.value" row-key="id" empty-text="暂无晨会交接记录">
        <ElTableColumn prop="bedNum" label="床号" width="90" />
        <ElTableColumn prop="cstNam" label="患者姓名" width="120" />
        <ElTableColumn label="患者信息" min-width="240">
          <template #default="scope">{{ patientSummary(rowFromScope(scope.row)) }}</template>
        </ElTableColumn>
        <ElTableColumn prop="ycxm" label="异常及特殊项目" min-width="140" show-overflow-tooltip />
        <ElTableColumn prop="bqbh" label="病情变化" min-width="120" show-overflow-tooltip />
        <ElTableColumn prop="zdnr" label="专科护理内容" min-width="140" show-overflow-tooltip />
        <ElTableColumn label="操作" width="220" fixed="right">
          <template #default="scope">
            <ElButton link type="primary" @click="page.importClinicalInfo(rowFromScope(scope.row))">导入</ElButton>
            <ElButton v-if="page.canUpdate.value" link type="primary" @click="page.openEdit(rowFromScope(scope.row))">编辑</ElButton>
            <ElButton
              v-if="page.canDelete.value"
              link
              type="danger"
              :loading="page.deletingId.value === rowFromScope(scope.row).id"
              @click="page.remove(rowFromScope(scope.row))"
            >删除</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
    </div>

    <footer class="meeting-footer">
      <ElPagination
        v-model:current-page="page.pageNum.value"
        v-model:page-size="page.pageSize.value"
        background
        layout="total, sizes, prev, pager, next"
        :total="page.total.value"
        :page-sizes="[20, 50, 100]"
        @current-change="page.loadRows"
        @size-change="page.search"
      />
    </footer>

    <PersonnelMeetingHandoverDialog
      v-model="page.dialogOpen.value"
      :title="page.dialog.value === 'edit' ? '编辑晨会记录' : '新增晨会记录'"
      :saving="page.isSaving.value"
      :form-error="page.formError.value"
      :form="page.form"
      :creating="page.dialog.value === 'create'"
      @save="page.save"
    />
  </section>
</template>

<style scoped>
.meeting-page { display: flex; min-height: 100%; flex-direction: column; color: #172b36; background: #f6f9fb; }
.meeting-header { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 20px 24px 16px; border-bottom: 1px solid #dfe8ed; background: #fff; }
.meeting-kicker { margin: 0; color: #0c72b8; font-size: 11px; font-weight: 700; letter-spacing: .08em; }
.meeting-header h1 { margin: 5px 0 0; font-size: 20px; }
.meeting-header p { margin: 5px 0 0; color: #71818a; font-size: 12px; }
.meeting-header-actions { display: flex; gap: 6px; }
.meeting-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 24px; border-bottom: 1px solid #e5ecef; background: #fff; }
.meeting-search { width: min(220px, 100%); }
.meeting-place { width: 140px; }
.meeting-alert { margin: 14px 24px 0; }
.meeting-table-wrap { min-height: 360px; flex: 1 1 auto; padding: 16px 24px 0; }
.meeting-footer { display: flex; justify-content: flex-end; padding: 14px 24px 18px; background: #fff; }
@media (max-width: 720px) {
  .meeting-header { align-items: flex-start; flex-direction: column; padding: 16px; }
  .meeting-toolbar, .meeting-table-wrap, .meeting-footer, .meeting-alert { padding-inline: 16px; }
  .meeting-search, .meeting-place { width: 100%; }
}
</style>
