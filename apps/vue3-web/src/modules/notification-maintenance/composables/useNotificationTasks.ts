import {ElMessage, ElMessageBox} from 'element-plus';
import {computed, reactive, ref, type Ref} from 'vue';
import {announceNotificationChanged} from '../../../components/notification-center-api';
import {
  createNotificationTask,
  deleteNotificationTask,
  listNotificationTasks,
  updateNotificationTask,
  type NotificationMaintenanceApiContext,
  type NotificationTask,
  type NotificationTaskInput,
  type NotificationTaskPermissions,
  type NotificationTaskQuery
} from '../notification-maintenance-api';
import {
  emptyTaskPermissions,
  type NotificationMaintenancePageProps
} from './notification-maintenance-shared';

export function useNotificationTasks(
  props: NotificationMaintenancePageProps,
  lastSyncedAt: Ref<Date | null>
) {
  const taskRows = ref<NotificationTask[]>([]);
  const taskTotal = ref(0);
  const taskPermissions = ref<NotificationTaskPermissions>({...emptyTaskPermissions});
  const taskQuery = reactive<NotificationTaskQuery>({
    category: '',
    severity: '',
    status: 'ACTIVE',
    keyword: '',
    pageNum: 1,
    pageSize: 20
  });
  const taskLoading = ref(true);
  const taskRefreshing = ref(false);
  const taskError = ref('');
  const taskDrawerOpen = ref(false);
  const editingTask = ref<NotificationTask | null>(null);
  const taskSaving = ref(false);
  let taskRequestRevision = 0;

  const taskApiContext = computed<NotificationMaintenanceApiContext>(() => ({
    apiBaseUrl: props.apiBaseUrl,
    projectId: props.projectId,
    accessToken: props.accessToken
  }));

  const activeTaskCount = computed(() => taskRows.value.filter(task => task.status === 'ACTIVE').length);
  const unreadTaskCount = computed(() => taskRows.value.filter(task => task.status === 'ACTIVE' && !task.read).length);
  const criticalTaskCount = computed(() => taskRows.value.filter(task => task.status === 'ACTIVE' && task.severity === 'CRITICAL').length);

  async function loadTasks(silent = false) {
    const revision = ++taskRequestRevision;
    taskRefreshing.value = true;
    if (!silent) taskLoading.value = true;
    try {
      const page = await listNotificationTasks(taskApiContext.value, taskQuery);
      if (revision !== taskRequestRevision) return;
      taskRows.value = page.rows;
      taskTotal.value = page.total;
      taskPermissions.value = page.permissions;
      taskError.value = '';
      lastSyncedAt.value = new Date();
    } catch (error) {
      if (revision !== taskRequestRevision) return;
      taskError.value = error instanceof Error ? error.message : '消息任务加载失败';
    } finally {
      if (revision === taskRequestRevision) {
        taskRefreshing.value = false;
        taskLoading.value = false;
      }
    }
  }

  function applyTaskFilters() {
    taskQuery.pageNum = 1;
    void loadTasks();
  }

  function resetTaskFilters() {
    taskQuery.category = '';
    taskQuery.severity = '';
    taskQuery.status = 'ACTIVE';
    taskQuery.keyword = '';
    taskQuery.pageNum = 1;
    void loadTasks();
  }

  function openCreateTask() {
    if (!taskPermissions.value.create) {
      ElMessage.warning('当前账号没有新增消息任务权限');
      return;
    }
    editingTask.value = null;
    taskDrawerOpen.value = true;
  }

  function openEditTask(task: NotificationTask) {
    if (!taskPermissions.value.update || task.status !== 'ACTIVE') return;
    editingTask.value = task;
    taskDrawerOpen.value = true;
  }

  async function saveTask(input: NotificationTaskInput) {
    if (taskSaving.value) return;
    taskSaving.value = true;
    try {
      if (editingTask.value) {
        await updateNotificationTask(taskApiContext.value, editingTask.value.notificationId, input);
        ElMessage.success('消息任务已更新并重新通知接收人');
      } else {
        await createNotificationTask(taskApiContext.value, input);
        ElMessage.success('消息任务已发布');
      }
      taskDrawerOpen.value = false;
      editingTask.value = null;
      announceNotificationChanged();
      await loadTasks(true);
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '消息任务保存失败');
    } finally {
      taskSaving.value = false;
    }
  }

  async function removeTask(task: NotificationTask) {
    if (!taskPermissions.value.delete || task.status !== 'ACTIVE') return;
    try {
      await ElMessageBox.confirm(
        `删除后“${task.recipientName || task.recipientEmployeeNo}”将不再看到该消息，是否继续？`,
        '删除消息任务',
        {type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'}
      );
    } catch {
      return;
    }
    try {
      await deleteNotificationTask(taskApiContext.value, task.notificationId, task.version);
      ElMessage.success('消息任务已删除');
      announceNotificationChanged();
      if (taskRows.value.length === 1 && taskQuery.pageNum > 1) taskQuery.pageNum -= 1;
      await loadTasks(true);
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '消息任务删除失败');
    }
  }

  function changeTaskPage(page: number) {
    taskQuery.pageNum = page;
    void loadTasks();
  }

  function changeTaskPageSize(size: number) {
    taskQuery.pageSize = size;
    taskQuery.pageNum = 1;
    void loadTasks();
  }

  return {
    taskRows,
    taskTotal,
    taskPermissions,
    taskQuery,
    taskLoading,
    taskRefreshing,
    taskError,
    taskDrawerOpen,
    editingTask,
    taskSaving,
    taskApiContext,
    activeTaskCount,
    unreadTaskCount,
    criticalTaskCount,
    loadTasks,
    applyTaskFilters,
    resetTaskFilters,
    openCreateTask,
    openEditTask,
    saveTask,
    removeTask,
    changeTaskPage,
    changeTaskPageSize
  };
}
