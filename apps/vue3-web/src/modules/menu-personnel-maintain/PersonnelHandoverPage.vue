<script setup lang="ts">
import {computed} from 'vue';
import {Plus, Refresh, Search} from '@element-plus/icons-vue';
import {ElAlert, ElButton, ElDatePicker, ElPagination, ElTable, ElTableColumn} from 'element-plus';
import type {PersonnelMaintainApiContext} from './personnel-maintain-api';
import type {PersonnelHandover, PersonnelHandoverKind} from './personnel-handover-api';
import PersonnelHandoverDialog from './PersonnelHandoverDialog.vue';
import {handoverTitle} from './composables/personnel-handover-shared';
import {usePersonnelHandoverPage} from './composables/personnel-handover-use-page';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  kind: PersonnelHandoverKind;
}>();

const context = computed<PersonnelMaintainApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const kind = computed(() => props.kind);
const page = usePersonnelHandoverPage(context, kind);
const title = computed(() => handoverTitle(props.kind));

function rowFromScope(row: unknown) {
  return row as PersonnelHandover;
}
</script>

<template>
  <section class="handover-page">
    <header class="handover-header">
      <div>
        <p class="handover-kicker">人员维护</p>
        <h1>{{ title }}</h1>
        <p>查询、新增和确认当前项目的交接班记录</p>
      </div>
      <div class="handover-header-actions">
        <ElButton :icon="Refresh" :loading="page.isLoading.value" @click="page.loadRows">刷新</ElButton>
        <ElButton v-if="page.canCreate.value" type="primary" :icon="Plus" @click="page.openCreate">新增</ElButton>
      </div>
    </header>

    <div class="handover-toolbar">
      <ElDatePicker
        v-model="page.dateRange.value"
        type="daterange"
        value-format="YYYY-MM-DD"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        :clearable="false"
      />
      <ElButton type="primary" :icon="Search" @click="page.search">查询</ElButton>
      <span class="handover-total">共 {{ page.total.value }} 条</span>
    </div>

    <ElAlert v-if="page.errorMessage.value" class="handover-alert" type="error" :closable="false" :title="page.errorMessage.value" show-icon />

    <div class="handover-table-wrap">
      <ElTable v-loading="page.isLoading.value" :data="page.rows.value" row-key="jjid" empty-text="暂无交接班记录">
        <ElTableColumn prop="createTime" label="交班时间" min-width="160" />
        <ElTableColumn prop="jiaoName" label="交班人" min-width="140" show-overflow-tooltip />
        <ElTableColumn prop="jbrName" label="接班人" min-width="140" show-overflow-tooltip />
        <ElTableColumn prop="jbhzrs" label="患者人数" width="100" />
        <ElTableColumn v-if="props.kind === 'doctor'" prop="affirmTime" label="接班时间" min-width="160" />
        <ElTableColumn label="操作" width="260" fixed="right">
          <template #default="scope">
            <ElButton link type="primary" @click="page.openRecord(rowFromScope(scope.row), 'view')">查看</ElButton>
            <ElButton v-if="page.canUpdate.value" link type="primary" @click="page.openRecord(rowFromScope(scope.row), 'edit')">编辑</ElButton>
            <ElButton
              v-if="props.kind === 'doctor' && page.canUpdate.value && !rowFromScope(scope.row).affirmTime"
              link
              type="primary"
              @click="page.affirm(rowFromScope(scope.row))"
            >确认接班</ElButton>
            <ElButton
              v-if="page.canDelete.value"
              link
              type="danger"
              :loading="page.deletingId.value === rowFromScope(scope.row).jjid"
              @click="page.remove(rowFromScope(scope.row))"
            >删除</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
    </div>

    <footer class="handover-footer">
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

    <PersonnelHandoverDialog
      v-model="page.dialogOpen.value"
      :title="page.dialogTitle.value"
      :kind="props.kind"
      :read-only="page.readOnly.value"
      :saving="page.isSaving.value"
      :form-error="page.formError.value"
      :form="page.form"
      :doctors="page.doctors.value"
      :shifts="page.shifts.value"
      @save="page.save"
      @import-patients="page.importPatients"
      @add-detail="page.addDetail"
      @remove-detail="page.removeDetail"
    />
  </section>
</template>

<style scoped>
.handover-page { display: flex; min-height: 100%; flex-direction: column; color: #172b36; background: #f6f9fb; }
.handover-header { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 20px 24px 16px; border-bottom: 1px solid #dfe8ed; background: #fff; }
.handover-kicker { margin: 0; color: #0c72b8; font-size: 11px; font-weight: 700; letter-spacing: .08em; }
.handover-header h1 { margin: 5px 0 0; font-size: 20px; }
.handover-header p { margin: 5px 0 0; color: #71818a; font-size: 12px; }
.handover-header-actions { display: flex; gap: 6px; }
.handover-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 24px; border-bottom: 1px solid #e5ecef; background: #fff; }
.handover-total { margin-left: auto; color: #73828a; font-size: 12px; }
.handover-alert { margin: 14px 24px 0; }
.handover-table-wrap { min-height: 360px; flex: 1 1 auto; padding: 16px 24px 0; }
.handover-footer { display: flex; justify-content: flex-end; padding: 14px 24px 18px; background: #fff; }
@media (max-width: 720px) {
  .handover-header { align-items: flex-start; flex-direction: column; padding: 16px; }
  .handover-toolbar, .handover-table-wrap, .handover-footer, .handover-alert { padding-inline: 16px; }
}
</style>
