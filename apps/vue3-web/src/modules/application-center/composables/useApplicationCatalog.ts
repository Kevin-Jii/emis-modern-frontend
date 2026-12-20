import {computed, reactive, ref} from 'vue';
import {ElMessage} from 'element-plus';
import {useEmisLoading} from '@emis/ui-vue';
import {
  listApplicationConfigurations,
  type ApplicationCenterContext,
  type ApplicationConfiguration,
  type ApplicationMenuConfiguration
} from '../application-center-api';
import {compareMenuOrder, type ApplicationMenuTreeRow} from './application-center-shared';

export interface ApplicationCatalogProps {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}

export function useApplicationCatalog(props: ApplicationCatalogProps) {
  const loadingService = useEmisLoading();
  const loadingScope = 'application-config';

  const context = computed<ApplicationCenterContext>(() => ({
    projectId: props.projectId,
    apiBaseUrl: props.apiBaseUrl,
    accessToken: props.accessToken
  }));
  const applications = ref<ApplicationConfiguration[]>([]);
  const selectedApplicationId = ref(0);
  const loading = computed(() => loadingService.state(loadingScope).pending > 0);
  const saving = ref(false);
  const expandedDirectoryIds = reactive<Record<number, string[]>>({});
  const selectedApplication = computed(() => applications.value.find(item => item.applicationId === selectedApplicationId.value));
  const selectedMenus = computed(() => selectedApplication.value?.menus || []);
  const directoryOptions = computed(() => selectedMenus.value.filter(menu => menu.nodeType === 'DIRECTORY'));
  const selectedExpandedDirectoryIds = computed(() => expandedDirectoryIds[selectedApplicationId.value] || []);
  const selectedMenuTree = computed<ApplicationMenuTreeRow[]>(() => {
    const rows: ApplicationMenuTreeRow[] = selectedMenus.value.map(menu => ({...menu}));
    const directories = new Map(rows.filter(menu => menu.nodeType === 'DIRECTORY').map(menu => [menu.menuId, menu]));
    const children = new Map<number, ApplicationMenuTreeRow[]>();
    const roots: ApplicationMenuTreeRow[] = [];
    for (const row of rows) {
      if (row.nodeType === 'PAGE' && row.parentMenuId && directories.has(row.parentMenuId)) {
        children.set(row.parentMenuId, [...(children.get(row.parentMenuId) || []), row]);
        continue;
      }
      roots.push(row);
    }
    roots.sort(compareMenuOrder);
    for (const directory of directories.values()) {
      const directoryChildren = children.get(directory.menuId);
      if (directoryChildren?.length) directory.children = directoryChildren.sort(compareMenuOrder);
    }
    return roots;
  });

  function synchronizeExpandedDirectories(rows: ApplicationConfiguration[]) {
    for (const application of rows) {
      const directoryIds = application.menus.filter(menu => menu.nodeType === 'DIRECTORY').map(menu => String(menu.menuId));
      const current = expandedDirectoryIds[application.applicationId];
      expandedDirectoryIds[application.applicationId] = current === undefined
        ? directoryIds
        : current.filter(menuId => directoryIds.includes(menuId));
    }
  }

  async function loadConfigurations(preserveSelection = true) {
    try {
      const rows = await loadingService.track(
        () => listApplicationConfigurations(context.value),
        {
          mode: 'local',
          scope: loadingScope,
          message: '正在加载应用配置...',
          description: '正在同步应用与菜单数据',
          animation: 'dots'
        }
      );
      applications.value = rows;
      synchronizeExpandedDirectories(rows);
      if (!preserveSelection || !rows.some(item => item.applicationId === selectedApplicationId.value)) {
        selectedApplicationId.value = rows[0]?.applicationId || 0;
      }
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '应用配置加载失败');
    }
  }

  function menuRowKey(row: ApplicationMenuTreeRow) {
    return String(row.menuId);
  }

  function handleDirectoryExpand(row: unknown, expanded: boolean | ApplicationMenuTreeRow[]) {
    const menu = row as ApplicationMenuConfiguration;
    if (menu.nodeType !== 'DIRECTORY') return;
    const applicationId = selectedApplicationId.value;
    const ids = new Set(expandedDirectoryIds[applicationId] || []);
    const isExpanded = Array.isArray(expanded) ? expanded.some(item => item.menuId === menu.menuId) : expanded;
    if (isExpanded) ids.add(String(menu.menuId));
    else ids.delete(String(menu.menuId));
    expandedDirectoryIds[applicationId] = [...ids];
  }

  function nextApplicationOrder() {
    return applications.value.reduce((value, item) => Math.max(value, item.orderNum), 0) + 10;
  }

  function nextMenuOrder() {
    return selectedMenus.value.reduce((value, item) => Math.max(value, item.orderNum), 0) + 10;
  }

  return {
    loadingScope, context, applications, selectedApplicationId, loading, saving,
    expandedDirectoryIds, selectedApplication, selectedMenus, directoryOptions,
    selectedExpandedDirectoryIds, selectedMenuTree, loadConfigurations,
    menuRowKey, handleDirectoryExpand, nextApplicationOrder, nextMenuOrder
  };
}

