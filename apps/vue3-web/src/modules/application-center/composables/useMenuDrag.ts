import {computed, ref, type ComputedRef} from 'vue';
import {ElMessage} from 'element-plus';
import {
  reorderApplicationMenus,
  type ApplicationCenterContext,
  type ApplicationConfiguration,
  type ApplicationMenuConfiguration,
  type ApplicationMenuReorderItem
} from '../application-center-api';
import {compareMenuOrder, notifyCatalogChanged} from './application-center-shared';

export interface MenuDragDeps {
  context: ComputedRef<ApplicationCenterContext>;
  selectedApplication: ComputedRef<ApplicationConfiguration | undefined>;
  selectedMenus: ComputedRef<ApplicationMenuConfiguration[]>;
  expandedDirectoryIds: Record<number, string[]>;
  loadConfigurations: (preserveSelection?: boolean) => Promise<void>;
}

export function useMenuDrag(deps: MenuDragDeps) {
  const {context, selectedApplication, selectedMenus, expandedDirectoryIds, loadConfigurations} = deps;
  const menuReordering = ref(false);
  const draggingMenuId = ref<number | null>(null);
  const dragTargetMenuId = ref<number | null>(null);
  const dragTargetPlacement = ref<'before' | 'inside' | 'after' | 'root' | null>(null);
  const draggingMenu = computed(() => selectedMenus.value.find(menu => menu.menuId === draggingMenuId.value));

  function startMenuDrag(event: DragEvent, row: unknown) {
    const menu = row as ApplicationMenuConfiguration;
    if (menuReordering.value) {
      event.preventDefault();
      return;
    }
    draggingMenuId.value = menu.menuId;
    dragTargetMenuId.value = null;
    dragTargetPlacement.value = null;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(menu.menuId));
    }
  }

  function clearMenuDragState() {
    draggingMenuId.value = null;
    dragTargetMenuId.value = null;
    dragTargetPlacement.value = null;
  }

  function menuDropPlacement(event: DragEvent, target: ApplicationMenuConfiguration) {
    const dragged = draggingMenu.value;
    if (!dragged || dragged.menuId === target.menuId) return null;
    const element = event.currentTarget as HTMLElement | null;
    const rect = element?.getBoundingClientRect();
    const ratio = rect?.height ? (event.clientY - rect.top) / rect.height : 0.5;
    if (target.nodeType === 'DIRECTORY' && dragged.nodeType === 'PAGE' && ratio >= 0.24 && ratio <= 0.76) {
      return 'inside' as const;
    }
    const placement = ratio < 0.5 ? 'before' as const : 'after' as const;
    const targetParentId = target.nodeType === 'PAGE' ? target.parentMenuId : null;
    if (dragged.nodeType === 'DIRECTORY' && targetParentId !== null) return null;
    return placement;
  }

  function handleMenuDragOver(event: DragEvent, row: unknown) {
    const target = row as ApplicationMenuConfiguration;
    const placement = menuDropPlacement(event, target);
    if (!placement) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    dragTargetMenuId.value = target.menuId;
    dragTargetPlacement.value = placement;
  }

  function handleMenuDrop(event: DragEvent, row: unknown) {
    const target = row as ApplicationMenuConfiguration;
    const placement = menuDropPlacement(event, target);
    if (!placement) return;
    event.preventDefault();
    event.stopPropagation();
    void moveDraggedMenu(target, placement);
  }

  function handleRootDragOver(event: DragEvent) {
    if (draggingMenu.value?.nodeType !== 'PAGE') return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    dragTargetMenuId.value = null;
    dragTargetPlacement.value = 'root';
  }

  function handleRootDrop(event: DragEvent) {
    if (draggingMenu.value?.nodeType !== 'PAGE') return;
    event.preventDefault();
    void moveDraggedMenu(null, 'root');
  }

  function menuDropClass(row: unknown) {
    const menu = row as ApplicationMenuConfiguration;
    if (dragTargetMenuId.value !== menu.menuId) return {};
    return {
      'is-drop-before': dragTargetPlacement.value === 'before',
      'is-drop-inside': dragTargetPlacement.value === 'inside',
      'is-drop-after': dragTargetPlacement.value === 'after'
    };
  }

  async function moveDraggedMenu(target: ApplicationMenuConfiguration | null, placement: 'before' | 'inside' | 'after' | 'root') {
    const application = selectedApplication.value;
    const dragged = draggingMenu.value;
    if (!application || !dragged || (target && target.menuId === dragged.menuId)) {
      clearMenuDragState();
      return;
    }
    const originalMenus = selectedMenus.value;
    const menuById = new Map(originalMenus.map(menu => [menu.menuId, {...menu}]));
    const directoryIds = new Set(originalMenus.filter(menu => menu.nodeType === 'DIRECTORY').map(menu => menu.menuId));
    const groups = new Map<number | null, ApplicationMenuConfiguration[]>();
    groups.set(null, []);
    for (const directoryId of directoryIds) groups.set(directoryId, []);
    const parentFor = (menu: ApplicationMenuConfiguration) => menu.nodeType === 'PAGE' && menu.parentMenuId && directoryIds.has(menu.parentMenuId)
      ? menu.parentMenuId
      : null;
    for (const menu of menuById.values()) groups.get(parentFor(menu))?.push(menu);
    for (const rows of groups.values()) rows.sort(compareMenuOrder);

    const moved = menuById.get(dragged.menuId);
    if (!moved) return;
    const source = groups.get(parentFor(moved));
    const sourceIndex = source?.findIndex(menu => menu.menuId === moved.menuId) ?? -1;
    if (source && sourceIndex >= 0) source.splice(sourceIndex, 1);

    let destinationParentId: number | null = null;
    if (placement === 'inside' && target?.nodeType === 'DIRECTORY') destinationParentId = target.menuId;
    else if (placement !== 'root' && target?.nodeType === 'PAGE') destinationParentId = parentFor(target);
    if (moved.nodeType === 'DIRECTORY') destinationParentId = null;
    const destination = groups.get(destinationParentId);
    if (!destination) {
      clearMenuDragState();
      return;
    }
    moved.parentMenuId = destinationParentId;
    if (placement === 'inside' || placement === 'root') {
      destination.push(moved);
    } else if (target) {
      const targetIndex = destination.findIndex(menu => menu.menuId === target.menuId);
      destination.splice(targetIndex < 0 ? destination.length : targetIndex + (placement === 'after' ? 1 : 0), 0, moved);
    }

    const changes: ApplicationMenuReorderItem[] = [];
    for (const rows of groups.values()) {
      rows.forEach((menu, index) => {
        const original = originalMenus.find(item => item.menuId === menu.menuId);
        const orderNum = (index + 1) * 10;
        if (original && (original.parentMenuId !== menu.parentMenuId || original.orderNum !== orderNum)) {
          changes.push({menuId: menu.menuId, parentMenuId: menu.parentMenuId, orderNum, version: original.version});
        }
      });
    }
    clearMenuDragState();
    if (!changes.length) return;
    menuReordering.value = true;
    try {
      await reorderApplicationMenus(context.value, application.applicationId, changes);
      if (destinationParentId !== null) {
        const ids = new Set(expandedDirectoryIds[application.applicationId] || []);
        ids.add(String(destinationParentId));
        expandedDirectoryIds[application.applicationId] = [...ids];
      }
      await loadConfigurations();
      notifyCatalogChanged();
      ElMessage.success('菜单位置已更新');
    } catch (error) {
      await loadConfigurations();
      ElMessage.error(error instanceof Error ? error.message : '菜单移动失败');
    } finally {
      menuReordering.value = false;
    }
  }

  return {
    menuReordering, draggingMenu, dragTargetPlacement,
    startMenuDrag, clearMenuDragState, handleMenuDragOver, handleMenuDrop,
    handleRootDragOver, handleRootDrop, menuDropClass
  };
}
