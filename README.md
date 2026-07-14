# EMIS Modern Monorepo

This is a standalone frontend workspace for the Vue 3 migration and framework-neutral Web Components. It can be developed and built independently from the legacy Vue 2 application.

## Structure

- `apps/vue3-web`: Vue 3 + Vite migration host.
- `packages/ui-wc`: Lit-based custom elements. This is the source of truth for shared behavior and styles.
- `packages/ui-vue`: Vue 3 adapters for the Web Components. The admin shell's left navigation uses Element Plus `el-menu` to ease migration from the legacy Vue 2 menu.
- `packages/config`: shared TypeScript configuration and development fixtures.

## Commands

```bash
pnpm install
pnpm dev
pnpm build
pnpm typecheck
```

The Vue app runs on `8706`.

The legacy route SQL generator remains in the legacy application's `tools/` directory because it reads the legacy `src/views` tree. It is intentionally not part of this standalone workspace's runtime or build graph.

## Migration rule

Shared shell behavior, permission fetching, and cross-boundary events should be implemented in `packages/ui-wc` first. The Vue package remains a thin adapter, while its left navigation renders the fetched tree with Element Plus `el-menu`, `el-sub-menu`, and `el-menu-item`. Vue-specific application state, routing, and page composition stay in `apps/vue3-web`.

## First migration sample

`packages/ui-wc/src/modules/admin-shell/` is the first backend-admin migration sample. It mirrors the legacy layout contract: the top bar and shell are shared Web Components, while the Vue host renders the left navigation with Element Plus. The menu is loaded from `POST /emis/sso/getSsoSystemByEmpidAndSystemidDtoWbXt.json` using the `data.menuDTO.menuList` response shape.

The local Vite hosts enable a development-only permission mock by default so the request-to-menu-rendering flow can be inspected without the legacy backend. Set `VITE_ENABLE_MENU_MOCK=false` to test against a real backend or a configured proxy; production builds do not include the mock middleware.

## Backend menu contract

The shell posts `application/x-www-form-urlencoded` data to `/emis/sso/getSsoSystemByEmpidAndSystemidDtoWbXt.json` and reads `data.menuDTO.menuList`. The legacy request interceptor also sends the authenticated request fields, so a real host should pass them as the Web Component property `requestParams`:

```ts
const requestParams = {
  access_token: auth.accessToken,
  empid: auth.empid,
  hospitalrdn: auth.hospitalRdn
};
```

The Vue adapter forwards this object to the Lit element. It does not own menu fetching or route transformation. `systemId` is always sent as `systemid`; the remaining fields are supplied by the host's existing authentication store.

## Module naming convention

- A module lives under `packages/ui-wc/src/modules/<domain>/` and its page entry is `<domain>-page.ts` (for example `admin-shell-page.ts`).
- Dialogs live in `<domain>/dialog/` and use `<domain>-<purpose>-dialog.ts`.
- Drawers live in `<domain>/drawer/` and use `<domain>-<purpose>-drawer.ts`.
- When a module has multiple dialogs or drawers, each gets its own file and custom-element tag. Do not put unrelated business dialogs into one `index` component.
- `index.ts` only registers and exports the module; it is not a page component.
- Vue files under the adapter package bind properties and re-emit custom events; the admin shell adapter also renders the Element Plus navigation bridge. They do not duplicate request, dialog, drawer, or business behavior.
