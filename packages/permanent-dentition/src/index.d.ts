export type PermanentSurfaceCode = 'P' | 'L' | 'B' | 'D' | 'O' | 'M';
export type PermanentToothCode =
  | '18' | '17' | '16' | '15' | '14' | '13' | '12' | '11'
  | '21' | '22' | '23' | '24' | '25' | '26' | '27' | '28'
  | '48' | '47' | '46' | '45' | '44' | '43' | '42' | '41'
  | '31' | '32' | '33' | '34' | '35' | '36' | '37' | '38';

export interface PermanentDentitionValue {
  selections: Partial<Record<PermanentToothCode, PermanentSurfaceCode[]>>;
  selectedTeeth: PermanentToothCode[];
}

export interface PermanentDentitionOptions {
  value?: PermanentDentitionValue | { teeth: Array<{ tooth?: string; code?: string; selected?: boolean; surfaces?: string[] }> };
  readonly?: boolean;
  onChange?: (value: PermanentDentitionValue) => void;
}

export interface PermanentDentitionChart {
  getValue(): PermanentDentitionValue;
  setValue(value: PermanentDentitionOptions['value']): void;
  clear(): void;
  destroy(): void;
}

export const PERMANENT_UPPER_TEETH: readonly PermanentToothCode[];
export const PERMANENT_LOWER_TEETH: readonly PermanentToothCode[];
export const PERMANENT_TEETH: readonly PermanentToothCode[];
export const PERMANENT_QUADRANTS: ReadonlyArray<{ id: number; label: string; teeth: readonly PermanentToothCode[]; upper: boolean; patientRight: boolean }>;
export const PERMANENT_SURFACES: ReadonlyArray<{ code: PermanentSurfaceCode; label: string }>;

export function createPermanentDentitionChart(
  container: HTMLElement,
  options?: PermanentDentitionOptions,
): PermanentDentitionChart;

export default createPermanentDentitionChart;
