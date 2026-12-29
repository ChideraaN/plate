import type { Food, MeasuredHow, PieceSize, SavedMeasure, StatedUnit } from './food-types';

export const ML_PER_CUP = 236.6;
const ML_PER: Partial<Record<StatedUnit, number>> = {
  ml: 1, l: 1000, cup: ML_PER_CUP, tbsp: ML_PER_CUP / 16, tsp: ML_PER_CUP / 48,
};

/** 'g', 'ml', 'cup', 'piece', or a saved measure as 'measure:<id>'. */
export type Unit = 'g' | 'ml' | 'cup' | 'piece' | `measure:${string}`;
export interface UnitOption {
  unit: Unit;
  label: string;
}

export function pieceGrams(food: Food, size: PieceSize | null): number | null {
  return food.pieces?.[size ?? 'medium'] ?? null;
}

/** How many grams one of this unit weighs, or null if we can't convert it for this food. */
export function gramsPer(unit: Unit | StatedUnit, food: Food, size: PieceSize | null, measures: SavedMeasure[]): number | null {
  if (unit === 'g') return 1;
  if (unit === 'kg') return 1000;
  if (unit === 'piece') return pieceGrams(food, size);
  const ml = unit.startsWith('measure:')
    ? measures.find((m) => `measure:${m.id}` === unit)?.ml
    : ML_PER[unit as StatedUnit];
  return ml != null && food.density != null ? ml * food.density : null;
}

/** Only the units we can really convert for this food. */
export function unitOptions(food: Food, size: PieceSize | null, measures: SavedMeasure[]): UnitOption[] {
  const all: UnitOption[] = [
    { unit: 'g', label: 'grams' },
    { unit: 'ml', label: 'ml' },
    { unit: 'cup', label: 'cups' },
    { unit: 'piece', label: size ? `${size} pieces` : 'pieces' },
    ...measures.map((m) => ({ unit: `measure:${m.id}` as Unit, label: m.name })),
  ];
  return all.filter((o) => gramsPer(o.unit, food, size, measures) != null);
}

const NO_JUG = ['meat', 'poultry', 'fish', 'egg', 'bread', 'meal'];

/** How this amount could have been measured. A jug makes no sense for meat, fish or whole pieces. */
export function measuringMethods(food: Food, unit: Unit, countedByEye: boolean): MeasuredHow[] {
  const methods: MeasuredHow[] = ['scale'];
  if (food.density != null && !NO_JUG.includes(food.foodType) && unit !== 'piece' && !countedByEye) methods.push('jug');
  if (food.pieces) methods.push('counted');
  return methods;
}
