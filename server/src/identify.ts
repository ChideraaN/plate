import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { UserError } from './errors.ts';
import { VisualPlate, type VisualFood } from './visual-food.ts';

const MAX_FOODS = 20;

export const SYSTEM = `You measure the food in a meal photo. Code works out the weight and calories from your measurements, so report what you see and do not do that maths yourself.

List each distinct food or drink. If there is no food in the photo, return an empty list.

Names
- Short and plain, including the cooking method when you can see it.
- Put wrappers, doubts and anything not clearly visible in visual_basis, never in the name.

Choosing a method
- volume: food that sits in a heap, layer or pool, such as rice, pasta, mashed or chopped potato, swallows, beans, vegetables, salad, soup and stew. Give the container, its inner diameter without the rim, the fraction of that inner area the food covers, and the depth.
- count: whole pieces of similar size, such as eggs, bread slices, whole potatoes, chicken pieces, fruit and sweets. Give the number of pieces and their size.
- direct: meat, fish, sauces, drinks and anything else that suits neither. Estimate the edible grams. This is the only method where you estimate weight.
- Leave the fields of the other methods null. Never work out a volume, weight or calories for volume or count foods.

Measuring
- Judge scale from cutlery, hands, the plate and other objects. Do not assume a standard plate size when there is better evidence in the photo.
- Plates: give the average depth, not the highest point. Heaps slope away at the edges, so the average is well below the peak.
- Bowls: give the depth of the food in the middle. The code allows for the sloping sides.
- Measure the portion that is there. Do not assume a standard serving. Small portions are common.
- Do not assume food is hidden underneath unless you can see signs of it.
- Leave out bones, shells and packaging.

Confidence
- Use low when the photo is taken from straight above, when nothing shows the scale, or when you cannot see the depth.

Sauces and oils
- Include sauces, oils and dressings you can see. Do not list ones you cannot see unless the note mentions them.
- If oil or sauce is cooked into a dish, it is part of that dish. Do not list it again.

The note
- It comes from the person eating. Trust it over the photo when they disagree.
- Fill in stated_amount and stated_unit only when the note gives an amount for that food. Otherwise leave both null. Still report your own visual measurements.

Never give calories.`;

let client: Anthropic | undefined;

export async function identify(image: string, note: string | undefined, model: string): Promise<VisualFood[]> {
  // Reads ANTHROPIC_API_KEY. Netlify stops a request at 60 seconds, so give up just before.
  client ??= new Anthropic({ timeout: 50_000, maxRetries: 0 });
  const response = await client.messages.create({
    model,
    max_tokens: 10_000, // room for a full plate: about 250 tokens per food
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } },
          { type: 'text', text: note ? `Note: ${note}` : 'No note.' },
        ],
      },
    ],
    output_config: { format: zodOutputFormat(VisualPlate) },
  });
  if (response.stop_reason === 'max_tokens') throw new UserError('There was too much on that plate to list. Try two photos.');
  return parsePlate(response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join(''));
}

/** Checks the shape in our own code. Odd numbers are left alone, and the app flags them. */
export function parsePlate(text: string): VisualFood[] {
  try {
    const { foods } = VisualPlate.parse(JSON.parse(text));
    return foods.filter((food) => food.name.trim()).slice(0, MAX_FOODS);
  } catch (error) {
    console.error('The model returned something unexpected', error);
    throw new UserError("Couldn't read that photo. Try another one.");
  }
}
