import { Meal } from './models';

const HEADER = [
  'meal_id', 'eaten_at', 'person', 'food', 'food_type', 'original_grams', 'suggested_grams', 'confirmed_grams',
  'calories_kcal', 'protein_g', 'carbs_g', 'fat_g', 'edited', 'measured', 'measured_how', 'food_changed',
  'amount_from_note', 'raw_visual_guess', 'food_data_version', 'old_amount', 'not_counted',
];
type Cell = string | number | boolean | null | undefined;

/** One row per food. Meals from before the change get one row each, with their old totals. */
export function toCsv(meals: Meal[]): string {
  const rows = meals.flatMap((m): Cell[][] => {
    if (!m.foods) {
      const old = (m.items ?? []).map((i) => `${i.name} (${i.amount})`).join('; ');
      const n = m.nutrition;
      return [[m.id, m.eatenAt, '', '', '', '', '', '', n.calories, n.protein, n.carbs, n.fat, '', '', '', '', '', '', '', old, n.unmatched.join('; ')]];
    }
    return m.foods.map((f) => [
      m.id, m.eatenAt, m.person, f.name, f.foodType, grams(f.originalGrams), grams(f.suggestedGrams), grams(f.confirmedGrams),
      grams(f.calories), grams(f.protein), grams(f.carbs), grams(f.fat), f.edited, f.measuredHow != null, f.measuredHow,
      f.foodChanged, f.fromNote, f.guess ? JSON.stringify(f.guess) : '', m.dataVersion, '', '',
    ]);
  });
  return [HEADER, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}

function grams(value: number | null): number | null {
  return value == null ? null : Math.round(value * 10) / 10;
}

function cell(value: Cell): string {
  let text = String(value ?? '');
  // Stops a spreadsheet treating typed text as a formula.
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
