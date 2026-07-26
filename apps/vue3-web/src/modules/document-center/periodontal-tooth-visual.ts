import type {PeriodontalToothCode} from './periodontal-chart';

export type PeriodontalToothKind = 'incisor' | 'canine' | 'premolar' | 'molar';

export type PeriodontalToothVisual = {
  kind: PeriodontalToothKind;
  isUpper: boolean;
  bodyPath: string;
  detailPaths: readonly string[];
};

const CROWN_AND_ROOTS: Record<PeriodontalToothKind, {
  common: string;
  upperRoots?: string;
  lowerRoots?: string;
  details: readonly string[];
}> = {
  incisor: {
    common: 'M10 7C8 10 8 17 9 21C10 26 14 29 20 29C26 29 30 26 31 21C32 17 32 10 30 7C26 4 14 4 10 7Z',
    lowerRoots: 'M15 28C15 37 16.5 51 18 59C18.7 63 21.3 63 22 59C23.5 51 25 37 25 28Z',
    details: ['M13 21C17 23.5 23 23.5 27 21']
  },
  canine: {
    common: 'M10 17C10 12 14 9 20 3C26 9 30 12 30 17C30 25 26 29 20 29C14 29 10 25 10 17Z',
    lowerRoots: 'M15.5 28C15.5 38 17 52 18.5 60C19.2 63.5 20.8 63.5 21.5 60C23 52 24.5 38 24.5 28Z',
    details: ['M13 20C17 23 23 23 27 20', 'M20 7V21']
  },
  premolar: {
    common: 'M7 15C7 10 10 6 14 6C17 6 18 3 20 3C22 3 23 6 26 6C30 6 33 10 33 15C33 24 29 29 20 29C11 29 7 24 7 15Z',
    upperRoots: 'M13 28C13 37 13.5 48 14.5 58C15 62 17 63 18 59L20 31L22 59C23 63 25 62 25.5 58C26.5 48 27 37 27 28Z',
    lowerRoots: 'M15 28C15 38 16.5 51 18 59C18.7 63 21.3 63 22 59C23.5 51 25 38 25 28Z',
    details: ['M11 18C15 21 25 21 29 18', 'M20 7V23']
  },
  molar: {
    common: 'M4 15C4 10 7 7 11 7C14 7 15 3 18 5C20 6.5 21 6.5 23 5C26 3 27 7 30 7C34 7 36 10 36 15C36 24 31 29 20 29C9 29 4 24 4 15Z',
    upperRoots: 'M9 28C9 37 7.5 49 6 58C5.5 61.5 8 63 10 60L16.5 31L18 58C18.5 62 21.5 62 22 58L23.5 31L30 60C32 63 34.5 61.5 34 58C32.5 49 31 37 31 28Z',
    lowerRoots: 'M10 28C10 38 9 50 9 58C9 62 12 63 14 59L18 31L22 31L26 59C28 63 31 62 31 58C31 50 30 38 30 28Z',
    details: ['M8 18C13 21 27 21 32 18', 'M14 9L18 22', 'M26 9L22 22']
  }
};

function toothKind(tooth: PeriodontalToothCode): PeriodontalToothKind {
  const position = Number(tooth[1]);
  if (position <= 2) return 'incisor';
  if (position === 3) return 'canine';
  if (position <= 5) return 'premolar';
  return 'molar';
}

export function periodontalToothVisual(tooth: PeriodontalToothCode): PeriodontalToothVisual {
  const kind = toothKind(tooth);
  const definition = CROWN_AND_ROOTS[kind];
  const isUpper = tooth[0] === '1' || tooth[0] === '2';
  const roots = isUpper ? definition.upperRoots || definition.lowerRoots : definition.lowerRoots || definition.upperRoots;
  return {
    kind,
    isUpper,
    bodyPath: `${definition.common}${roots || ''}`,
    detailPaths: definition.details
  };
}
