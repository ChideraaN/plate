// Compares the old and new versions on photos of food you weighed.
// See eval/README.md for what to put in this folder.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import data from '../../app/src/app/food/foods.json' with { type: 'json' };
import type { Food, MissingFood } from '../../app/src/app/food/food-types.ts';
import { matchFood } from '../../app/src/app/food/match.ts';
import { estimatePortion } from '../../app/src/app/food/portion.ts';
import { identify } from '../src/identify.ts';
import { identifyOld } from './old-version.ts';
import { parseTruth, scoreAll, type Result, type Truth } from './scoring.ts';

const HERE = import.meta.dirname;
const foods = data.foods as Food[];
const missing = data.missing as MissingFood[];
const model = process.env.CLAUDE_MODEL || 'claude-sonnet-5-6';

const file = join(HERE, 'actual.csv');
if (!existsSync(file)) stop('No eval/actual.csv yet. See eval/README.md for what to put in it.');
const truth = parseTruth(readFileSync(file, 'utf8'));
const photos = [...new Set(truth.map((t) => t.photo))];
for (const t of truth) if (!foods.some((f) => f.id === t.foodId)) stop(`Unknown food_id "${t.foodId}". Use an id from data/food-list.psv.`);
for (const p of photos) {
  if (!/\.jpe?g$/i.test(p)) stop(`${p} isn't a JPEG.`);
  if (!existsSync(join(HERE, 'photos', p))) stop(`eval/photos/${p} is missing.`);
}

const ask = createInterface({ input: process.stdin, output: process.stdout });
const answer = await ask.question(`${photos.length} photos x 2 versions = ${photos.length * 2} paid Claude calls with ${model}. Go ahead? (y/n) `);
ask.close();
if (answer.trim().toLowerCase() !== 'y') stop('Stopped. No calls were made.');

const results: Record<'old' | 'new', Result[]> = { old: [], new: [] };
const missed: string[] = [];
for (const photo of photos) {
  console.log(photo);
  const image = readFileSync(join(HERE, 'photos', photo)).toString('base64');
  const wanted = truth.filter((t) => t.photo === photo);

  compare('old', wanted, (await identifyOld(image, model)).map((i) => ({ name: i.name, type: 'other' as const, grams: () => i.grams })));
  compare('new', wanted, (await identify(image, undefined, model)).map((g) => ({
    name: g.name, type: g.food_type, grams: (food: Food) => estimatePortion(g, food).originalGrams,
  })));
}

for (const version of ['old', 'new'] as const) {
  console.log(`\n${version.toUpperCase()} VERSION`);
  console.table(scoreAll(results[version]).map((s) => ({
    'food type': s.foodType, foods: s.foods, 'average error (g)': Math.round(s.errorGrams),
    'average error (%)': Math.round(s.errorPercent), 'bias (g)': Math.round(s.biasGrams), 'bias (%)': Math.round(s.biasPercent),
  })));
}
console.log('Bias above zero means it guesses too much. New version numbers are before any learned correction.');
if (missed.length) console.log(`\nLeft out, because there was no guess to compare:\n  ${missed.join('\n  ')}`);

interface Guess {
  name: string;
  type: Food['foodType'];
  grams: (food: Food) => number | null;
}

/** Pairs each weighed food with the guess that best fits it, using each guess once. */
function compare(version: 'old' | 'new', wanted: Truth[], guesses: Guess[]): void {
  const left = [...guesses];
  for (const t of wanted) {
    const food = foods.find((f) => f.id === t.foodId)!;
    const rank = (g: Guess) => {
      const m = matchFood(g.name, g.type, foods, missing);
      if (m.food?.id === food.id) return 0;
      if (m.options.some((o) => o.id === food.id)) return 1;
      return g.type === food.foodType || m.options[0]?.foodType === food.foodType ? 2 : 9;
    };
    const best = left.map((g) => ({ g, rank: rank(g) })).filter((x) => x.rank < 9).sort((a, b) => a.rank - b.rank)[0]?.g;
    const guessed = best?.grams(food);
    if (best) left.splice(left.indexOf(best), 1);
    if (guessed == null) missed.push(`${version}: ${t.photo}, ${food.name}`);
    else results[version].push({ foodType: food.foodType, actual: t.grams, guessed });
  }
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}
