// The prompt the app used before it measured portions. Kept only to compare against.
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';

const Plate = z.object({ items: z.array(z.object({ name: z.string(), amount: z.string() })) });

const SYSTEM = `You identify food in a meal photo so its nutrition can be looked up.
List each distinct food or drink with an estimated portion.
- name: plain and specific, including how it was cooked when visible ("grilled chicken thigh, skin on").
- amount: grams where you can judge them, plus an everyday measure ("180 g, about 1 cup").
- Use the plate, cutlery or hands for scale.
- Include sauces, oils and dressings you can see. Do not list ones you cannot see unless the note mentions them.
- Never give calories.
- The note comes from the person eating. Trust it over the photo when they disagree.
- If there is no food in the photo, return an empty list.`;

export async function identifyOld(image: string, model: string): Promise<{ name: string; grams: number | null }[]> {
  const response = await new Anthropic({ timeout: 90_000 }).messages.parse({
    model,
    max_tokens: 4096,
    system: SYSTEM,
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } },
      { type: 'text', text: 'No note.' },
    ] }],
    output_config: { format: zodOutputFormat(Plate) },
  });
  return (response.parsed_output?.items ?? []).map((i) => ({ name: i.name, grams: statedGrams(i.amount) }));
}

/** "180 g, about 1 cup" gives 180. No grams gives null, and the food is skipped. */
export function statedGrams(amount: string): number | null {
  const match = /(\d+(?:\.\d+)?)\s*(?:g|grams?)\b/i.exec(amount);
  return match ? Number(match[1]) : null;
}
