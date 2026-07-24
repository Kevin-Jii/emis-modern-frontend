import {reactive, readonly, type DeepReadonly} from 'vue';

export type LoadingPhase = 'idle' | 'delaying' | 'visible' | 'settling';
export type LoadingMode = 'global' | 'local';
export type LoadingAnimation = 'orbit' | 'dots' | 'ring' | 'heartbeat';

export interface LoadingRequestOptions {
  mode?: LoadingMode;
  scope?: string;
  message?: string;
  description?: string;
  animation?: LoadingAnimation;
  delayMs?: number;
  minVisibleMs?: number;
  progress?: number;
}

export interface LoadingSnapshot {
  scope: string;
  mode: LoadingMode;
  phase: LoadingPhase;
  pending: number;
  visible: boolean;
  message: string;
  description: string;
  animation: LoadingAnimation;
  progress?: number;
}

export interface LoadingHandle {
  readonly id: string;
  readonly scope: string;
  stop(): void;
  update(options: Pick<LoadingRequestOptions, 'message' | 'description' | 'animation' | 'progress'>): void;
}

export interface LoadingMachineOptions {
  delayMs?: number;
  minVisibleMs?: number;
  animation?: LoadingAnimation;
  message?: string;
  description?: string;
}

interface ActiveRequest extends Required<Pick<LoadingRequestOptions, 'message' | 'description' | 'animation' | 'delayMs' | 'minVisibleMs'>> {
  id: string;
  progress?: number;
  startedAt: number;
}

interface ScopeRuntime {
  scope: string;
  mode: LoadingMode;
  requests: Map<string, ActiveRequest>;
  lastRequest?: ActiveRequest;
  phase: LoadingPhase;
  visibleAt: number;
  delayTimer?: ReturnType<typeof setTimeout>;
  settleTimer?: ReturnType<typeof setTimeout>;
}

const DEFAULT_OPTIONS: Required<LoadingMachineOptions> = {
  delayMs: 180,
  minVisibleMs: 320,
  animation: 'orbit',
  message: '加载中...',
  description: '数据加载中，请稍候'
};

function clampProgress(progress: number | undefined) {
  if (progress === undefined || Number.isNaN(progress)) return undefined;
  return Math.min(100, Math.max(0, progress));
}

export class LoadingStateMachine {
  private readonly defaults: Required<LoadingMachineOptions>;
  private readonly runtimes = new Map<string, ScopeRuntime>();
  private requestSequence = 0;
  private readonly mutableSnapshots = reactive(new Map<string, LoadingSnapshot>());

  readonly snapshots: DeepReadonly<Map<string, LoadingSnapshot>> = readonly(this.mutableSnapshots);

  constructor(options: LoadingMachineOptions = {}) {
    this.defaults = {...DEFAULT_OPTIONS, ...options};
  }

  state(scope = 'global'): LoadingSnapshot {
    return this.mutableSnapshots.get(scope) || this.idleSnapshot(scope, scope === 'global' ? 'global' : 'local');
  }

  start(options: LoadingRequestOptions = {}): LoadingHandle {
    const mode = options.mode || (options.scope && options.scope !== 'global' ? 'local' : 'global');
    const scope = mode === 'global' ? 'global' : (options.scope || 'local');
    const runtime = this.runtime(scope, mode);
    const id = `loading-${++this.requestSequence}`;
    const request: ActiveRequest = {
      id,
      message: options.message || this.defaults.message,
      description: options.description ?? this.defaults.description,
      animation: options.animation || this.defaults.animation,
      delayMs: Math.max(0, options.delayMs ?? this.defaults.delayMs),
      minVisibleMs: Math.max(0, options.minVisibleMs ?? this.defaults.minVisibleMs),
      progress: clampProgress(options.progress),
      startedAt: Date.now()
    };

    runtime.requests.set(id, request);
    runtime.lastRequest = request;
    if (runtime.phase === 'idle') this.enterDelaying(runtime, request.delayMs);
    if (runtime.phase === 'settling') {
      this.clearTimer(runtime, 'settleTimer');
      runtime.phase = 'visible';
    }
    this.publish(runtime);

    let stopped = false;
    return {
      id,
      scope,
      stop: () => {
        if (stopped) return;
        stopped = true;
        this.stop(scope, id);
      },
      update: update => {
        if (stopped) return;
        this.update(scope, id, update);
      }
    };
  }

  async track<T>(task: Promise<T> | (() => Promise<T>), options: LoadingRequestOptions = {}): Promise<T> {
    const handle = this.start(options);
    try {
      return await (typeof task === 'function' ? task() : task);
    } finally {
      handle.stop();
    }
  }

  reset(scope?: string) {
    const scopes = scope ? [scope] : [...this.runtimes.keys()];
    for (const currentScope of scopes) {
      const runtime = this.runtimes.get(currentScope);
      if (!runtime) continue;
      this.clearTimer(runtime, 'delayTimer');
      this.clearTimer(runtime, 'settleTimer');
      runtime.requests.clear();
      this.runtimes.delete(currentScope);
      this.mutableSnapshots.delete(currentScope);
    }
  }

  private runtime(scope: string, mode: LoadingMode) {
    const existing = this.runtimes.get(scope);
    if (existing) return existing;
    const runtime: ScopeRuntime = {
      scope,
      mode,
      requests: new Map(),
      phase: 'idle',
      visibleAt: 0
    };
    this.runtimes.set(scope, runtime);
    return runtime;
  }

  private enterDelaying(runtime: ScopeRuntime, delayMs: number) {
    runtime.phase = 'delaying';
    this.clearTimer(runtime, 'delayTimer');
    if (delayMs === 0) {
      this.enterVisible(runtime);
      return;
    }
    runtime.delayTimer = setTimeout(() => {
      runtime.delayTimer = undefined;
      if (!runtime.requests.size) return;
      this.enterVisible(runtime);
      this.publish(runtime);
    }, delayMs);
  }

  private enterVisible(runtime: ScopeRuntime) {
    runtime.phase = 'visible';
    runtime.visibleAt = Date.now();
  }

  private stop(scope: string, id: string) {
    const runtime = this.runtimes.get(scope);
    const request = runtime?.requests.get(id);
    if (!runtime || !request || !runtime.requests.delete(id)) return;
    runtime.lastRequest = request;
    if (runtime.requests.size) {
      this.publish(runtime);
      return;
    }

    if (runtime.phase === 'delaying') {
      this.clearTimer(runtime, 'delayTimer');
      this.removeRuntime(runtime);
      return;
    }

    const visibleFor = Date.now() - runtime.visibleAt;
    const minimum = request.minVisibleMs;
    const remaining = Math.max(0, minimum - visibleFor);
    if (remaining === 0) {
      this.removeRuntime(runtime);
      return;
    }

    runtime.phase = 'settling';
    this.publish(runtime);
    runtime.settleTimer = setTimeout(() => {
      runtime.settleTimer = undefined;
      if (runtime.requests.size) {
        runtime.phase = 'visible';
        this.publish(runtime);
        return;
      }
      this.removeRuntime(runtime);
    }, remaining);
  }

  private update(scope: string, id: string, options: Pick<LoadingRequestOptions, 'message' | 'description' | 'animation' | 'progress'>) {
    const runtime = this.runtimes.get(scope);
    const request = runtime?.requests.get(id);
    if (!runtime || !request) return;
    if (options.message !== undefined) request.message = options.message;
    if (options.description !== undefined) request.description = options.description;
    if (options.animation !== undefined) request.animation = options.animation;
    if (options.progress !== undefined) request.progress = clampProgress(options.progress);
    this.publish(runtime);
  }

  private publish(runtime: ScopeRuntime) {
    const request = this.latestRequest(runtime) || runtime.lastRequest;
    this.mutableSnapshots.set(runtime.scope, {
      scope: runtime.scope,
      mode: runtime.mode,
      phase: runtime.phase,
      pending: runtime.requests.size,
      visible: runtime.phase === 'visible' || runtime.phase === 'settling',
      message: request?.message || this.defaults.message,
      description: request?.description ?? this.defaults.description,
      animation: request?.animation || this.defaults.animation,
      progress: request?.progress
    });
  }

  private latestRequest(runtime: ScopeRuntime) {
    return [...runtime.requests.values()].sort((left, right) => right.startedAt - left.startedAt)[0];
  }

  private removeRuntime(runtime: ScopeRuntime) {
    this.clearTimer(runtime, 'delayTimer');
    this.clearTimer(runtime, 'settleTimer');
    this.runtimes.delete(runtime.scope);
    this.mutableSnapshots.delete(runtime.scope);
  }

  private clearTimer(runtime: ScopeRuntime, key: 'delayTimer' | 'settleTimer') {
    const timer = runtime[key];
    if (timer) clearTimeout(timer);
    runtime[key] = undefined;
  }

  private idleSnapshot(scope: string, mode: LoadingMode): LoadingSnapshot {
    return {
      scope,
      mode,
      phase: 'idle',
      pending: 0,
      visible: false,
      message: this.defaults.message,
      description: this.defaults.description,
      animation: this.defaults.animation
    };
  }
}

export function createLoadingStateMachine(options?: LoadingMachineOptions) {
  return new LoadingStateMachine(options);
}
