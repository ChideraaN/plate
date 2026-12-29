import type { Food, FoodType, MissingFood } from './food-types';

export interface MatchResult {
  /** Set only when the match is reliable. */
  food: Food | null;
  /** Closest first. Shown when there is no reliable match, or to change it. */
  options: Food[];
  /** Set when we know the sources have no entry for this food. */
  missing: MissingFood | null;
}

const RELIABLE = 0.8;
// Words that don't change which food it is.
const FILLER = new Set([
  'a', 'an', 'the', 'of', 'with', 'and', 'in', 'on', 'some', 'plain', 'fresh', 'homemade', 'style',
  'piece', 'slice', 'portion', 'served', 'hot', 'small', 'medium', 'large', 'whole', 'side',
]);

export function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map(singular)
    .filter((w) => !FILLER.has(w));
}

function singular(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith('oes')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
  return word;
}

/** 1 means the same words, 0 means nothing in common. */
function similarity(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const [x, y] = [new Set(a), new Set(b)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return (2 * shared) / (x.size + y.size);
}

function score(query: string[], food: Food): number {
  return Math.max(...[food.name, ...food.aliases].map((name) => similarity(query, words(name))));
}

export function searchFoods(text: string, foods: Food[], limit = 12): Food[] {
  const query = words(text);
  if (!query.length) return [];
  const startsWith = (food: Food) =>
    query.every((q) => words([food.name, ...food.aliases].join(' ')).some((w) => w.startsWith(q))) ? 0.6 : 0;
  return foods
    .map((food) => ({ food, score: Math.max(score(query, food), startsWith(food)) }))
    .filter((x) => x.score > 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.food);
}

export function matchFood(name: string, type: FoodType, foods: Food[], missing: MissingFood[]): MatchResult {
  const query = words(name);
  const ranked = foods
    .map((food) => {
      const raw = score(query, food);
      const sameType = type === 'other' || food.foodType === type;
      return { food, raw, score: raw > 0 && sameType ? raw + 0.1 : raw };
    })
    .filter((x) => x.raw > 0.2)
    .sort((a, b) => b.score - a.score);
  const options = ranked.slice(0, 6).map((x) => x.food);

  // "Jollof rice with peas" is still jollof rice, which we know we don't have.
  const known = missing.find((m) =>
    [m.name, ...m.aliases].some((alias) => words(alias).every((w) => query.includes(w))),
  );
  const [best, second] = ranked;
  const exact = best?.raw === 1;
  if (known && !exact) {
    const closest = known.closest.flatMap((id) => foods.filter((f) => f.id === id));
    return { food: null, options: [...new Set([...closest, ...options])].slice(0, 6), missing: known };
  }

  const clear = !second || best.score - second.score > 0.05;
  const reliable = best && best.raw >= RELIABLE && (exact || clear);
  return { food: reliable ? best.food : null, options, missing: null };
}
