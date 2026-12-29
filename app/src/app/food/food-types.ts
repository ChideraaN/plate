/** The fixed list the model has to pick from. server/src/visual-food.ts uses it too. */
export const FOOD_TYPES = [
  'rice', 'pasta', 'potato', 'swallow', 'yam_plantain', 'bread', 'cereal', 'beans',
  'vegetables', 'salad', 'fruit', 'poultry', 'meat', 'fish', 'egg', 'dairy',
  'soup_stew', 'sauce', 'oil_fat', 'drink', 'sweets', 'snack', 'meal', 'other',
] as const;
export type FoodType = (typeof FOOD_TYPES)[number];

export type PieceSize = 'small' | 'medium' | 'large';
export type StatedUnit = 'g' | 'kg' | 'ml' | 'l' | 'cup' | 'tbsp' | 'tsp' | 'piece';
export type MeasuredHow = 'scale' | 'jug' | 'counted';

/** One food as the model sees it: measurements, not weights. */
export interface VisualFood {
  name: string;
  food_type: FoodType;
  method: 'volume' | 'count' | 'direct';
  visual_basis: string;
  container: 'plate' | 'bowl' | null;
  inner_diameter_cm: number | null;
  fraction_covered: number | null;
  average_depth_cm: number | null;
  pieces: number | null;
  size: PieceSize | null;
  grams: number | null;
  confidence: 'low' | 'medium' | 'high';
  stated_amount: number | null;
  stated_unit: StatedUnit | null;
}

/** One entry in foods.json. Nutrients are per 100 g as eaten. */
export interface Food {
  id: string;
  name: string;
  aliases: string[];
  foodType: FoodType;
  state: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  nutrientSource: string;
  nutrientName: string;
  /** g per ml. Null when no source gives one. */
  density: number | null;
  densitySource: string | null;
  pieces: Partial<Record<PieceSize, number>> | null;
  piecesSource: string | null;
  includesFat: boolean;
}

/** A food we looked for that has no entry of its own. */
export interface MissingFood {
  name: string;
  aliases: string[];
  foodType: FoodType;
  closest: string[];
}

/** For example "my rice spoon" = 120 ml. */
export interface SavedMeasure {
  id: string;
  name: string;
  ml: number;
}
