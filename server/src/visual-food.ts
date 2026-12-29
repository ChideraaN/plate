import { z } from 'zod';
import { FOOD_TYPES } from './food-types.ts';

// What the model must return. Ranges aren't enforced by the API, so the app
// checks every number before using it (app/src/app/food/portion.ts).
export const VisualFood = z.object({
  name: z.string().describe('Short, plain name including how it was cooked, such as "grilled chicken thigh". No wrappers or doubts.'),
  food_type: z.enum(FOOD_TYPES),
  method: z.enum(['volume', 'count', 'direct']),
  visual_basis: z.string().describe('One short sentence: what you can see that supports the numbers, and anything unclear.'),
  container: z.enum(['plate', 'bowl']).nullable().describe('Volume foods only.'),
  inner_diameter_cm: z.number().nullable().describe('Volume foods only. Plate or bowl, excluding the rim.'),
  fraction_covered: z.number().nullable().describe('Volume foods only. 0 to 1, share of the inner area this food covers.'),
  average_depth_cm: z.number().nullable().describe('Volume foods only. Plate: average depth of the food. Bowl: depth of the food in the middle.'),
  pieces: z.number().nullable().describe('Count foods only.'),
  size: z.enum(['small', 'medium', 'large']).nullable().describe('Count foods only.'),
  grams: z.number().nullable().describe('Direct foods only. Edible weight.'),
  confidence: z.enum(['low', 'medium', 'high']),
  stated_amount: z.number().nullable().describe("Only if the person's note gives an amount for this food."),
  stated_unit: z.enum(['g', 'kg', 'ml', 'l', 'cup', 'tbsp', 'tsp', 'piece']).nullable(),
});
export type VisualFood = z.infer<typeof VisualFood>;

export const VisualPlate = z.object({ foods: z.array(VisualFood) });
