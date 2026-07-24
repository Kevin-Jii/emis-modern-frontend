import type {RuntimeMaybePromise} from './common.js';

export type RuntimeTaskLane = 'sync' | 'interaction' | 'normal' | 'idle';

export type RuntimeScheduledTask<T = unknown> = {
  id: number;
  lane: RuntimeTaskLane;
  done: Promise<T>;
  cancel(): void;
};

export type RuntimeScheduler = {
  schedule<T>(lane: RuntimeTaskLane, task: () => RuntimeMaybePromise<T>): RuntimeScheduledTask<T>;
  flush(lane?: RuntimeTaskLane): Promise<void>;
  dispose(): void;
};
