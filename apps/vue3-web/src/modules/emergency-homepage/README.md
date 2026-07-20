# emergency_homepage

## Legacy mapping

- `/index` -> `homePage-index/index.vue` -> modern homepage mode
- `/home/dashboard` -> `homePage-index/index.vue` -> modern homepage mode (`EMERGENCY_DASHBOARD`)
- `/fullScreen` -> `homePage-full-screen/index.vue` -> modern screen mode
- `/fullScreenYH` -> `homePage-full-screen/index-yh.vue` -> modern screen mode
- `/home/full-screen` -> `homePage-full-screen/index.vue` -> modern screen mode (`EMERGENCY_FULL_SCREEN`)
- Legacy access was controlled by the authenticated backend menu and its permission code; the Vue 3 host keeps that rule in `AdminShell` and only registers known component paths locally.

## API mapping

The page calls the REST paths documented in `emis-Unified/docs/api-contracts/modules/emergency-screen.md`. It does not seed data when an endpoint is unavailable. `hospitalrdn` comes from the authenticated project user and is sent as a query parameter where the legacy request required it.

## Module metadata

- `module_code`: `emergency_homepage`
- `source_prefix`: `emergency-homePage`
- `table_name`: `emis_emergency_homepage`
