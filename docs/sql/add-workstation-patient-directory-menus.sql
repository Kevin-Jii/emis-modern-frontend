-- 为医生工作站、护士工作站增加独立的“患者列表”顶部菜单。
-- 适用于已执行 055_nursing_patient_context_navigation.sql 的数据库。
-- 可重复执行：已有相同菜单标识或路由时不会重复插入。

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
  seed.menu_key,
  '患者列表',
  seed.path,
  seed.component_key,
  'list',
  '患者管理',
  seed.permission_module,
  seed.order_num,
  1,
  1,
  0
FROM project_business_applications AS application
JOIN (
  SELECT
    'doctor-workstation' AS application_key,
    'doctor-patients' AS menu_key,
    '/doctor/patients' AS path,
    'doctor-patient-directory' AS component_key,
    'DOCTOR_ORDER' AS permission_module,
    40 AS order_num
  UNION ALL
  SELECT
    'nurse-workstation',
    'nurse-patients',
    '/nurse/patients',
    'nurse-patient-directory',
    'NURSE_ORDER_EXECUTION',
    55
) AS seed ON seed.application_key = application.application_key
WHERE NOT EXISTS (
  SELECT 1
  FROM project_business_application_menus AS existing
  WHERE existing.project_id = application.project_id
    AND (
      existing.path = seed.path
      OR (
        existing.application_id = application.application_id
        AND existing.menu_key = seed.menu_key
      )
    )
);

COMMIT;

-- 菜单能否返回给当前用户仍由 permission_module 控制；患者数据接口还会校验 PATIENT 查询权限。
SELECT
  application.project_id,
  application.application_key,
  menu.menu_key,
  menu.title,
  menu.path,
  menu.component_key,
  menu.permission_module,
  menu.navigation_visible
FROM project_business_application_menus AS menu
JOIN project_business_applications AS application
  ON application.application_id = menu.application_id
 AND application.project_id = menu.project_id
WHERE menu.menu_key IN ('doctor-patients', 'nurse-patients')
ORDER BY application.project_id, application.order_num, menu.order_num;
