-- 在护士排班所在应用中增加“班次维护”菜单。
-- 如果项目尚未配置护士排班菜单，则回退到“系统设置”应用。
-- 可重复执行：菜单已存在时更新配置，不会产生重复记录。

START TRANSACTION;

INSERT INTO project_business_application_menus (
  project_id,
  application_id,
  menu_key,
  title,
  path,
  component_key,
  icon_key,
  group_name,
  permission_module,
  order_num,
  enabled,
  navigation_visible,
  patient_context_required
)
SELECT
  application.project_id,
  application.application_id,
  'personnel-shift-maintenance',
  '班次维护',
  '/personnel/shift-maintenance',
  'personnel-shift-maintenance',
  'operation',
  '人员维护',
  'PERSONNEL_SHIFT_MAINTENANCE',
  60,
  1,
  1,
  0
FROM project_business_applications AS application
WHERE EXISTS (
  SELECT 1
  FROM project_business_application_menus AS schedule_menu
  WHERE schedule_menu.project_id = application.project_id
    AND schedule_menu.application_id = application.application_id
    AND (
      schedule_menu.component_key = 'personnel-schedule'
      OR schedule_menu.path = '/personnel/schedules'
    )
)
OR (
  application.application_key = 'system-settings'
  AND NOT EXISTS (
    SELECT 1
    FROM project_business_application_menus AS schedule_menu
    WHERE schedule_menu.project_id = application.project_id
      AND (
        schedule_menu.component_key = 'personnel-schedule'
        OR schedule_menu.path = '/personnel/schedules'
      )
  )
)
ON DUPLICATE KEY UPDATE
  title = VALUES(title),
  path = VALUES(path),
  component_key = VALUES(component_key),
  icon_key = VALUES(icon_key),
  group_name = VALUES(group_name),
  permission_module = VALUES(permission_module),
  order_num = VALUES(order_num),
  enabled = VALUES(enabled),
  navigation_visible = VALUES(navigation_visible),
  patient_context_required = VALUES(patient_context_required),
  version = project_business_application_menus.version + 1;

INSERT INTO project_menus (
  project_id,
  parent_id,
  menu_name,
  path,
  component,
  menu_type,
  module_code,
  permission_code,
  icon,
  order_num,
  visible,
  status
)
SELECT
  application_menu.project_id,
  0,
  '班次维护',
  'personnel/shift-maintenance',
  'personnel-shift-maintenance',
  'C',
  'PERSONNEL_SHIFT_MAINTENANCE',
  CONCAT(application_menu.project_id, ':PERSONNEL_SHIFT_MAINTENANCE:0000'),
  'Operation',
  984,
  '0',
  '0'
FROM project_business_application_menus AS application_menu
WHERE application_menu.menu_key = 'personnel-shift-maintenance'
  AND NOT EXISTS (
    SELECT 1
    FROM project_menus AS existing
    WHERE existing.project_id = application_menu.project_id
      AND (
        existing.module_code = 'PERSONNEL_SHIFT_MAINTENANCE'
        OR existing.path IN ('personnel/shift-maintenance', '/personnel/shift-maintenance')
      )
  );

UPDATE project_menus
SET menu_name = '班次维护',
    path = 'personnel/shift-maintenance',
    component = 'personnel-shift-maintenance',
    menu_type = 'C',
    module_code = 'PERSONNEL_SHIFT_MAINTENANCE',
    permission_code = CONCAT(project_id, ':PERSONNEL_SHIFT_MAINTENANCE:0000'),
    icon = 'Operation',
    order_num = 984,
    visible = '0',
    status = '0'
WHERE module_code = 'PERSONNEL_SHIFT_MAINTENANCE'
   OR path IN ('personnel/shift-maintenance', '/personnel/shift-maintenance');

-- 1=查询、2=新增、4=修改、8=删除；127 为标准完整权限掩码。
INSERT INTO role_menu_permissions (
  role_id,
  menu_id,
  permission_mask
)
SELECT
  role.role_id,
  menu.menu_id,
  127
FROM roles AS role
JOIN project_menus AS menu
  ON menu.project_id = role.project_id
 AND menu.module_code = 'PERSONNEL_SHIFT_MAINTENANCE'
WHERE role.is_admin = 1
  AND role.status = '0'
ON DUPLICATE KEY UPDATE
  permission_mask = VALUES(permission_mask);

COMMIT;

SELECT
  application.application_key,
  application_menu.project_id,
  application_menu.menu_key,
  application_menu.title,
  application_menu.path,
  application_menu.component_key,
  application_menu.permission_module,
  application_menu.navigation_visible
FROM project_business_application_menus AS application_menu
JOIN project_business_applications AS application
  ON application.application_id = application_menu.application_id
 AND application.project_id = application_menu.project_id
WHERE application_menu.menu_key = 'personnel-shift-maintenance'
ORDER BY application_menu.project_id;
