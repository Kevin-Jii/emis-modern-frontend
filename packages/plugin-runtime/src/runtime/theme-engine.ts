import type {RuntimeThemeSchema} from '@emis/plugin-contract';
import {RuntimeExtensionRegistry} from './extension-registry.js';

export class RuntimeThemeEngine {
  constructor(readonly extensions: RuntimeExtensionRegistry) {}

  resolve(theme: string | RuntimeThemeSchema, mode?: string) {
    const definition = typeof theme === 'string' ? this.extensions.theme(theme) : theme;
    if (!definition) throw new Error(`未注册 Theme ${theme}`);
    return {
      ...definition,
      tokens: {
        ...definition.tokens,
        ...(mode ? definition.modes?.[mode] : {})
      }
    };
  }
}
