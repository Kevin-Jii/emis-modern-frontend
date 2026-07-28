<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue';
import {EmisDrawer} from '@emis/ui-vue';
import {
  ElAlert,
  ElButton,
  ElDatePicker,
  ElForm,
  ElFormItem,
  ElInput,
  ElOption,
  ElSelect,
  type FormInstance,
  type FormRules
} from 'element-plus';
import {
  searchNotificationRecipients,
  type NotificationMaintenanceApiContext,
  type NotificationTask,
  type NotificationTaskInput,
  type ProjectNotificationRecipient
} from './notification-maintenance-api';
import {
  createNotificationTaskDraft,
  notificationTaskCategoryOptions,
  notificationTaskSeverityOptions,
  notificationTaskToDraft,
  type NotificationTaskDraft
} from './notification-maintenance';

const props = defineProps<{
  modelValue: boolean;
  context: NotificationMaintenanceApiContext;
  task?: NotificationTask | null;
  saving?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  submit: [input: NotificationTaskInput];
}>();

const formRef = ref<FormInstance>();
const draft = ref<NotificationTaskDraft>(createNotificationTaskDraft());
const recipientOptions = ref<ProjectNotificationRecipient[]>([]);
const recipientLoading = ref(false);
const recipientError = ref('');
let recipientRevision = 0;

const visible = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value)
});
const editing = computed(() => Boolean(props.task));
const drawerTitle = computed(() => editing.value ? '编辑消息任务' : '新增消息任务');
const submitLabel = computed(() => editing.value ? '保存修改' : '发布消息');

const rules = reactive<FormRules<NotificationTaskDraft>>({
  recipientUserId: [{required: true, message: '请选择接收人', trigger: 'change'}],
  category: [{required: true, message: '请选择通知类型', trigger: 'change'}],
  severity: [{required: true, message: '请选择通知级别', trigger: 'change'}],
  title: [{required: true, message: '请输入消息标题', trigger: 'blur'}],
  occurredAt: [{required: true, message: '请选择消息时间', trigger: 'change'}],
  targetUrl: [{
    validator: (_rule, value, callback) => {
      if (!value || String(value).startsWith('/')) callback();
      else callback(new Error('站内路径必须以 / 开头'));
    },
    trigger: 'blur'
  }]
});

function recipientLabel(recipient: ProjectNotificationRecipient) {
  const name = recipient.realName || recipient.userName || `用户 ${recipient.userId}`;
  return `${name} · ${recipient.departmentName || '未分配科室'}${recipient.employeeNo ? ` · ${recipient.employeeNo}` : ''}`;
}

function mergeCurrentRecipient(recipients: ProjectNotificationRecipient[]) {
  if (!props.task || recipients.some(recipient => recipient.userId === props.task?.recipientUserId)) return recipients;
  return [{
    userId: props.task.recipientUserId,
    employeeNo: props.task.recipientEmployeeNo,
    userName: props.task.recipientName,
    realName: props.task.recipientName,
    departmentId: 0,
    departmentName: ''
  }, ...recipients];
}

async function searchRecipients(query = '') {
  const revision = ++recipientRevision;
  recipientLoading.value = true;
  try {
    const recipients = await searchNotificationRecipients(props.context, query);
    if (revision !== recipientRevision) return;
    recipientOptions.value = mergeCurrentRecipient(recipients);
    recipientError.value = '';
  } catch (error) {
    if (revision !== recipientRevision) return;
    recipientError.value = error instanceof Error ? error.message : '接收人检索失败';
  } finally {
    if (revision === recipientRevision) recipientLoading.value = false;
  }
}

async function submit() {
  if (!formRef.value || props.saving) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;
  emit('submit', {
    ...draft.value,
    recipientUserId: Number(draft.value.recipientUserId),
    title: draft.value.title.trim(),
    content: draft.value.content.trim(),
    targetUrl: draft.value.targetUrl.trim(),
    version: props.task?.version
  });
}

watch(() => props.modelValue, open => {
  if (!open) return;
  draft.value = props.task ? notificationTaskToDraft(props.task) : createNotificationTaskDraft();
  recipientOptions.value = [];
  recipientError.value = '';
  formRef.value?.clearValidate();
  void searchRecipients();
});
</script>

<template>
  <EmisDrawer
    v-model="visible"
    :title="drawerTitle"
    size="min(620px, 96vw)"
    append-to-body
    destroy-on-close
    :close-on-click-modal="false"
    :before-close="(done: () => void) => { if (!saving) done(); }"
  >
    <ElAlert
      v-if="recipientError"
      class="notification-task-recipient-error"
      type="error"
      :closable="false"
      :title="recipientError"
      show-icon
    />
    <ElForm ref="formRef" :model="draft" :rules="rules" label-position="top" class="notification-task-form">
      <div class="notification-task-form-grid">
        <ElFormItem label="接收人" prop="recipientUserId" class="notification-task-form-wide">
          <ElSelect
            v-model="draft.recipientUserId"
            filterable
            remote
            :remote-method="searchRecipients"
            :loading="recipientLoading"
            placeholder="输入姓名、工号或账号检索"
            style="width: 100%"
          >
            <ElOption
              v-for="recipient in recipientOptions"
              :key="recipient.userId"
              :label="recipientLabel(recipient)"
              :value="recipient.userId"
            />
          </ElSelect>
        </ElFormItem>

        <ElFormItem label="通知类型" prop="category">
          <ElSelect v-model="draft.category" style="width: 100%">
            <ElOption
              v-for="option in notificationTaskCategoryOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </ElSelect>
        </ElFormItem>

        <ElFormItem label="通知级别" prop="severity">
          <ElSelect v-model="draft.severity" style="width: 100%">
            <ElOption
              v-for="option in notificationTaskSeverityOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </ElSelect>
        </ElFormItem>

        <ElFormItem label="消息标题" prop="title" class="notification-task-form-wide">
          <ElInput v-model="draft.title" maxlength="160" show-word-limit placeholder="填写接收人需要立即识别的标题" />
        </ElFormItem>

        <ElFormItem label="消息内容" prop="content" class="notification-task-form-wide">
          <ElInput
            v-model="draft.content"
            type="textarea"
            :rows="6"
            maxlength="1000"
            show-word-limit
            resize="vertical"
            placeholder="填写处置要求、业务结果或补充说明"
          />
        </ElFormItem>

        <ElFormItem label="消息时间" prop="occurredAt">
          <ElDatePicker
            v-model="draft.occurredAt"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="选择消息时间"
            style="width: 100%"
          />
        </ElFormItem>

        <ElFormItem label="站内跳转路径" prop="targetUrl">
          <ElInput v-model="draft.targetUrl" maxlength="500" placeholder="例如 /system/notifications" />
        </ElFormItem>
      </div>
    </ElForm>

    <template #footer>
      <div class="notification-task-drawer-footer">
        <ElButton :disabled="saving" @click="visible = false">取消</ElButton>
        <ElButton type="primary" :loading="saving" @click="submit">{{ submitLabel }}</ElButton>
      </div>
    </template>
  </EmisDrawer>
</template>

<style scoped>
.notification-task-recipient-error { margin-bottom: 14px; }
.notification-task-form { padding: 2px 2px 18px; }
.notification-task-form-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0 16px; }
.notification-task-form-wide { grid-column: 1 / -1; }
.notification-task-form :deep(.el-form-item) { margin-bottom: 18px; }
.notification-task-drawer-footer { display: flex; justify-content: flex-end; gap: 8px; }

@media (max-width: 640px) {
  .notification-task-form-grid { grid-template-columns: minmax(0, 1fr); }
  .notification-task-form-wide { grid-column: auto; }
}
</style>
