<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElTable,
  ElTableColumn
} from 'element-plus';
import {EmisDrawer, Pagination, type PaginationModel} from '@emis/ui-vue';
import MassCasualtyEmergencyRegisterDialog from './MassCasualtyEmergencyRegisterDialog.vue';
import {
  deleteMassCasualtyMember,
  listMassCasualtyMembers,
  updateMassCasualtyMemberPrincipal,
  type MassCasualtyApiContext,
  type MassCasualtyMember
} from './mass-casualty-members-api';

const props = defineProps<{
  modelValue: boolean;
  context: MassCasualtyApiContext;
  eventId: number;
  eventTitle?: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  changed: [];
}>();

const rows = ref<MassCasualtyMember[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const errorMessage = ref('');
const editingId = ref(0);
const principalName = ref('');
const registerOpen = ref(false);
const filters = reactive({pageNum: 1, pageSize: 20});

const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
  set: value => {
    filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
    filters.pageSize = value.pageSize ?? filters.pageSize;
  }
});

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

async function loadMembers() {
  if (!props.modelValue || !props.eventId) return;
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await listMassCasualtyMembers(props.context, props.eventId, {
      pageNum: filters.pageNum,
      pageSize: filters.pageSize
    });
    rows.value = result.rows;
    total.value = result.total;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    errorMessage.value = errorText(error, '群伤人员列表请求失败');
  } finally {
    loading.value = false;
  }
}

function memberFromRow(row: unknown) {
  return row as MassCasualtyMember;
}

function startEdit(row: unknown) {
  const member = memberFromRow(row);
  editingId.value = member.id;
  principalName.value = member.principalName || '';
}

async function savePrincipal(row: unknown) {
  const member = memberFromRow(row);
  if (saving.value) return;
  saving.value = true;
  errorMessage.value = '';
  try {
    await updateMassCasualtyMemberPrincipal(props.context, props.eventId, member.id, {
      principalName: principalName.value,
      version: member.version
    });
    ElMessage.success('负责人已更新');
    editingId.value = 0;
    await loadMembers();
    emit('changed');
  } catch (error) {
    errorMessage.value = errorText(error, '负责人更新失败');
  } finally {
    saving.value = false;
  }
}

async function removeMember(row: unknown) {
  const member = memberFromRow(row);
  try {
    await ElMessageBox.confirm(`确认删除群伤人员 ${member.patientName || member.id} 吗？`, '删除确认', {type: 'warning'});
    await deleteMassCasualtyMember(props.context, props.eventId, member.id, member.version);
    ElMessage.success('群伤人员已删除');
    await loadMembers();
    emit('changed');
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    errorMessage.value = errorText(error, '群伤人员删除失败');
  }
}

function updatePage(value: PaginationModel) {
  filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
  filters.pageSize = value.pageSize ?? filters.pageSize;
  void loadMembers();
}

watch(() => [props.modelValue, props.eventId, props.context.projectId], () => {
  filters.pageNum = 1;
  editingId.value = 0;
  void loadMembers();
});
</script>

<template>
  <EmisDrawer :model-value="modelValue" :title="eventTitle ? `${eventTitle} 人员` : '群伤人员'" size="860px" @update:model-value="emit('update:modelValue', $event)">
    <div class="members-toolbar">
      <p>人员列表来自群伤人员 REST。负责人编辑和删除使用 memberId 与 version。</p>
      <ElButton type="primary" plain @click="registerOpen = true">急诊建档</ElButton>
    </div>
    <ElAlert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" />
    <div v-if="loading" class="members-state" role="status">正在加载群伤人员</div>
    <ElTable v-else :data="rows" stripe border empty-text="暂无群伤人员">
      <ElTableColumn prop="patientName" label="姓名" min-width="90" />
      <ElTableColumn prop="visitCard" label="就诊卡号" min-width="110" />
      <ElTableColumn prop="sexCode" label="性别" width="70" />
      <ElTableColumn label="年龄" width="80">
        <template #default="{row}">{{ row.ageValue }}{{ row.ageUnitCode || '' }}</template>
      </ElTableColumn>
      <ElTableColumn prop="triageLevelName" label="分级" min-width="80" />
      <ElTableColumn prop="departmentName" label="科室" min-width="100" />
      <ElTableColumn label="负责人" min-width="160">
        <template #default="{row}">
          <ElInput v-if="editingId === row.id" v-model="principalName" size="small" maxlength="200" />
          <span v-else>{{ row.principalName || '-' }}</span>
        </template>
      </ElTableColumn>
      <ElTableColumn label="操作" width="180" fixed="right">
        <template #default="{row}">
          <template v-if="editingId === row.id">
            <ElButton link type="primary" :loading="saving" @click="savePrincipal(row)">保存</ElButton>
            <ElButton link @click="editingId = 0">取消</ElButton>
          </template>
          <template v-else>
            <ElButton link type="primary" @click="startEdit(row)">改负责人</ElButton>
            <ElButton link type="danger" @click="removeMember(row)">删除</ElButton>
          </template>
        </template>
      </ElTableColumn>
    </ElTable>
    <footer class="members-pagination">
      <Pagination :model-value="pageConfig" :page-sizes="[20, 50, 100]" @update:model-value="updatePage" />
    </footer>
    <MassCasualtyEmergencyRegisterDialog
      v-model="registerOpen"
      :context="context"
      :event-id="eventId"
      @saved="loadMembers(); emit('changed')"
    />
  </EmisDrawer>
</template>

<style scoped>
.members-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.members-toolbar p { margin: 0; color: #64748b; font-size: 12px; }
.members-state { display: grid; min-height: 160px; place-items: center; color: #64748b; }
.members-pagination { display: flex; justify-content: flex-end; margin-top: 12px; }
</style>
