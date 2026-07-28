import type {App, Plugin} from 'vue';
import EmisDialog from './components/EmisDialog.vue';
import EmisDrawer from './components/EmisDrawer.vue';

export function registerEmisOverlays(app: App) {
  app.component('EmisDialog', EmisDialog);
  app.component('EmisDrawer', EmisDrawer);
  return app;
}

export const EmisOverlayPlugin: Plugin = {
  install: registerEmisOverlays
};
