// Builds app/src/app/food/foods.json from the official files in data/raw.
// Safe to run again: the same inputs always give the same output.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import readExcel from 'read-excel-file/node';
import { FOOD_TYPES } from '../app/src/app/food/food-types.ts';

const ROOT = join(import.meta.dirname, '..');
const RAW = join(ROOT, 'data/raw');
const OUT = join(ROOT, 'app/src/app/food/foods.json');
const ML_PER_CUP = 236.6;
const SPOONS_PER_CUP = 16; // US tablespoons, as in USDA portions
const FLOZ_PER_CUP = 8;

const problems: string[] = [];
const warnings: string[] = [];

// ---------- reading the sources

function rawFile(name: string): string {
  const path = join(RAW, name);
  if (!existsSync(path)) throw new Error(`Missing data/raw/${name}. Run "npm run download" first.`);
  return path;
}

/** Some source names contain odd spaces and degree signs. */
const tidy = (cell: unknown) => String(cell ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();

/** FAO marks weaker values with [brackets] and traces with "tr". */
function faoNumber(cell: unknown): number | null {
  const text = String(cell ?? '').replace(/[[\]]/g, '').trim();
  if (text === 'tr') return 0;
  return text === '' || Number.isNaN(Number(text)) ? null : Number(text);
}

interface SourceFood {
  id: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  portions: { label: string; grams: number }[];
}

async function readWestAfrica(): Promise<Map<string, SourceFood>> {
  const sheets = await readExcel(rawFile('wafct_2019.xlsx'));
  const sheet = sheets.find((s) => s.sheet.startsWith('05 NV_sum_57'));
  if (!sheet?.sheet.includes('per 100g EP')) throw new Error('WAFCT: the "per 100g EP" sheet has moved.');
  const [header, , ...rows] = sheet.data;
  const column = (start: string) => {
    const index = header.findIndex((h) => String(h ?? '').replace(/\s+/g, ' ').startsWith(start));
    if (index < 0) throw new Error(`WAFCT: no column starting "${start}".`);
    return index;
  };
  const at = {
    kcal: column('Energy (kcal)'), kj: column('Energy (kJ)'), protein: column('Protein, total'),
    fat: column('Fat, total'), carbs: column('Carbohydrate, available'),
  };
  const foods = new Map<string, SourceFood>();
  for (const row of rows) {
    const code = String(row[0] ?? '');
    if (!/^\d\d_\d{3}$/.test(code)) continue;
    const [kcal, kj, protein, fat, carbs] = [at.kcal, at.kj, at.protein, at.fat, at.carbs].map((i) => faoNumber(row[i]));
    if (kcal == null || protein == null || fat == null || carbs == null) continue;
    // 1 kcal is about 4.18 kJ, so this catches the two columns being swapped.
    if (kj && kcal > 20 && Math.abs(kj / kcal - 4.18) > 0.25) warnings.push(`WAFCT ${code}: kJ and kcal don't agree.`);
    foods.set(code, { id: code, name: String(row[1]).trim(), kcal, protein, carbs, fat, portions: [] });
  }
  return foods;
}

interface UsdaFood {
  fdcId: number;
  foodCode?: string;
  ndbNumber?: number;
  description: string;
  foodNutrients: { nutrient: { id: number; unitName: string }; amount?: number }[];
  foodPortions?: { portionDescription?: string; amount?: number; modifier?: string; gramWeight: number }[];
}

/** USDA amounts are per 100 g. Nutrient ids: 1008 kcal, 1003 protein, 1005 carbs, 1004 fat. */
function readUsda(file: string, key: string, idOf: (f: UsdaFood) => string): Map<string, SourceFood> {
  const files = unzipSync(readFileSync(rawFile(file)));
  const json = Object.keys(files).find((n) => n.endsWith('.json'));
  if (!json) throw new Error(`${file}: no JSON inside.`);
  const foods = new Map<string, SourceFood>();
  for (const food of JSON.parse(strFromU8(files[json]))[key] as UsdaFood[]) {
    const amount = (id: number, unit: string) =>
      food.foodNutrients.find((n) => n.nutrient.id === id && n.nutrient.unitName === unit)?.amount;
    const kcal = amount(1008, 'kcal');
    if (kcal == null) continue;
    foods.set(food.description.trim(), {
      id: idOf(food),
      name: food.description.trim(),
      kcal,
      protein: amount(1003, 'g') ?? 0,
      carbs: amount(1005, 'g') ?? 0,
      fat: amount(1004, 'g') ?? 0,
      portions: (food.foodPortions ?? []).map((p) => ({
        label: p.portionDescription ?? `${p.amount} ${p.modifier}`,
        grams: p.gramWeight,
      })),
    });
  }
  return foods;
}

async function readDensities(): Promise<Map<string, number>> {
  const sheets = await readExcel(rawFile('fao_density_v2.xlsx'));
  const sheet = sheets.find((s) => s.sheet === 'Density DB');
  if (!sheet || !String(sheet.data[0][1]).startsWith('Density in g/ml')) throw new Error('FAO density: the columns have moved.');
  const found = new Map<string, number>();
  for (const [name, density, , ref] of sheet.data) {
    const value = Number(density); // ranges such as 1-1.04 are skipped, not averaged
    if (name && density != null && value > 0) found.set(`${tidy(name)}@${tidy(ref)}`, value);
  }
  return found;
}

function readTable(file: string, separator: string): string[][] {
  return readFileSync(join(ROOT, 'data', file), 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.startsWith('#'))
    .map((line) => line.split(separator).map((cell) => cell.trim()));
}

// ---------- putting it together

const round = (n: number, places: number) => Number(n.toFixed(places));
const list = (text: string) => text.split(';').map((s) => s.trim()).filter(Boolean);

const westAfrica = await readWestAfrica();
const usda = readUsda('usda_fndds_2024-10-31.zip', 'SurveyFoods', (f) => `FNDDS ${f.foodCode}`);
const legacy = readUsda('usda_sr_legacy_2018-04.zip', 'SRLegacyFoods', (f) => `SR ${f.ndbNumber}`);
const densities = await readDensities();

function similar(name: string, names: Iterable<string>): string {
  const words = name.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
  return [...names]
    .map((n) => ({ n, score: words.filter((w) => n.toLowerCase().includes(w)).length - n.length / 200 }))
    .sort((a, b) => b.score - a.score).slice(0, 4).map((x) => `\n      ${x.n}`).join('');
}

function findSource(ref: string): { food: SourceFood; source: string } | null {
  const [kind, name] = [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1)];
  const sources: Record<string, [Map<string, SourceFood>, string]> = {
    waf: [westAfrica, 'FAO WAFCT 2019'], usda: [usda, 'USDA FNDDS 2021-2023'], sr: [legacy, 'USDA SR Legacy 2018'],
  };
  const [foods, source] = sources[kind] ?? [];
  const food = foods?.get(name);
  if (food) return { food, source };
  problems.push(`Not in the source: ${ref}${foods ? similar(name, foods.keys()) : ''}`);
  return null;
}

function portion(food: SourceFood, label: string, id: string): number | null {
  const match = food.portions.find((p) => p.label === label);
  if (match) return match.grams;
  problems.push(`${id}: no portion "${label}". It has: ${food.portions.map((p) => p.label).join(' | ')}`);
  return null;
}

/** "cup << usda:Fufu" borrows a cup or piece weight from a similar USDA food. The source text says so. */
function lender(rule: string, food: SourceFood): { rule: string; from: SourceFood; note: string } {
  const [own, ref] = rule.split('<<').map((s) => s.trim());
  const other = ref ? findSource(ref)?.food : undefined;
  return other ? { rule: own, from: other, note: `borrowed from ${other.name}, ` } : { rule: own, from: food, note: '' };
}

function findDensity(fullRule: string, food: SourceFood, id: string): { value: number; source: string } | null {
  if (!fullRule) return null;
  const { rule, from, note } = lender(fullRule, food);
  const [kind, name] = rule.includes(':') ? [rule.slice(0, rule.indexOf(':')), rule.slice(rule.indexOf(':') + 1)] : [rule, ''];
  if (kind === 'fao') {
    const value = densities.get(tidy(name));
    if (value) return { value: round(value, 3), source: `FAO density v2: ${name.replace('@', ' (')})` };
    problems.push(`${id}: no FAO density "${name}"${similar(name, densities.keys())}`);
    return null;
  }
  const perCup: Record<string, [string, number]> = {
    cup: [name || '1 cup', 1],
    halfcup: [name || '0.5 cup', 2],
    spoon: [name, SPOONS_PER_CUP],
    floz: [name, FLOZ_PER_CUP],
  };
  const [label, count] = perCup[kind] ?? [];
  if (!label || !count) {
    problems.push(`${id}: don't understand density "${rule}".`);
    return null;
  }
  const grams = portion(from, label, id);
  return grams == null ? null : { value: round((grams * count) / ML_PER_CUP, 3), source: `${note}${from.id}: ${label} = ${grams} g` };
}

const mine = new Map(readTable('my-measurements.csv', ',').slice(1).map((row) => [row[0], row]));
const DRY = /\b(raw|dry|dried|uncooked|flour)\b/i;
const SHOULD_BE_COOKED = ['rice', 'pasta', 'potato', 'swallow', 'yam_plantain'];

const foods = readTable('food-list.psv', '|').flatMap((row) => {
  const [id, name, foodType, state, ref, densityRule, pieceRule, flags, aliases] = row;
  if (row.length !== 9) {
    problems.push(`${id}: has ${row.length} columns, needs 9.`);
    return [];
  }
  if (!(FOOD_TYPES as readonly string[]).includes(foodType)) problems.push(`${id}: "${foodType}" isn't a food type.`);
  const found = findSource(ref);
  if (!found) return [];
  const { food, source } = found;

  if (SHOULD_BE_COOKED.includes(foodType) && (state !== 'cooked' || (DRY.test(food.name) && !food.name.startsWith('Porridge')))) {
    problems.push(`${id}: "${food.name}" is a raw or dry value. Use a cooked one.`);
  }
  const fromMacros = food.protein * 4 + food.carbs * 4 + food.fat * 9;
  if (food.kcal > 40 && Math.abs(fromMacros - food.kcal) / food.kcal > 0.3 && foodType !== 'drink') {
    warnings.push(`${id}: ${food.kcal} kcal, but its macros add up to ${Math.round(fromMacros)}.`);
  }

  let density = findDensity(densityRule, food, id);
  const pieces: Record<string, number> = {};
  let piecesSource: string | null = null;
  const piecesFrom = lender(pieceRule, food);
  for (const [size, label] of list(piecesFrom.rule).map((p) => [p.slice(0, p.indexOf('=')), p.slice(p.indexOf('=') + 1)])) {
    const grams = portion(piecesFrom.from, label, id);
    if (grams != null) pieces[size] = grams;
    piecesSource = piecesFrom.note + piecesFrom.from.id;
  }

  // Your own measurements win over everything.
  const own = mine.get(id);
  if (own?.[1]) density = { value: Number(own[1]), source: `My measurement: ${own[3] || 'no note'}` };
  if (own?.[2]) {
    for (const size of ['small', 'medium', 'large']) delete pieces[size];
    pieces['medium'] = Number(own[2]);
    piecesSource = `My measurement: ${own[3] || 'no note'}`;
  }
  mine.delete(id);
  if (density && !(density.value > 0.02 && density.value < 2.5)) problems.push(`${id}: density ${density.value} can't be right.`);

  return [{
    id, name, aliases: list(aliases), foodType, state,
    kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat,
    nutrientSource: `${source}: ${food.id}`, nutrientName: food.name,
    density: density?.value ?? null, densitySource: density?.source ?? null,
    pieces: Object.keys(pieces).length ? pieces : null, piecesSource,
    includesFat: list(flags).includes('fat'),
  }];
});
for (const id of mine.keys()) problems.push(`my-measurements.csv: there is no food called "${id}".`);

const ids = new Set(foods.map((f) => f.id));
if (ids.size !== foods.length) problems.push('Two foods share an id.');
const missing = readTable('missing-foods.psv', '|').map(([name, aliases, foodType, closest]) => {
  for (const id of list(closest)) if (!ids.has(id)) problems.push(`missing-foods: ${name} points to "${id}", which doesn't exist.`);
  return { name, aliases: list(aliases), foodType, closest: list(closest) };
});
const seen = new Map<string, string>();
for (const f of [...foods, ...missing.map((m) => ({ id: m.name, aliases: m.aliases }))]) {
  for (const alias of f.aliases) {
    if (seen.has(alias)) problems.push(`"${alias}" is an alias of both ${seen.get(alias)} and ${f.id}.`);
    seen.set(alias, f.id);
  }
}

if (problems.length) {
  console.error(`Stopped. Nothing was written.\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  process.exit(1);
}

const hash = createHash('sha256').update(JSON.stringify({ foods, missing })).digest('hex').slice(0, 8);
const output = {
  version: `1-${hash}`,
  sources: [
    'FAO/INFOODS Food Composition Table for Western Africa (2019). FAO, Rome, 2020. Non-commercial use only without permission from FAO.',
    'FAO/INFOODS Density Database Version 2.0 (2012). FAO, Rome. Non-commercial use only without permission from FAO.',
    'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. fdc.nal.usda.gov. Public domain (CC0).',
  ],
  foods,
  missing,
};
writeFileSync(OUT, `${JSON.stringify(output, null, 1)}\n`);

for (const w of warnings) console.warn(`Check: ${w}`);
const names = (list: { name: string }[]) => list.map((f) => f.name).join(', ') || 'none';
console.log(`\nWrote ${foods.length} foods, version ${output.version}.`);
console.log(`\nNo density (the app asks for grams or pieces): ${names(foods.filter((f) => !f.density && !['meat', 'poultry', 'fish', 'egg', 'bread', 'meal'].includes(f.foodType)))}`);
console.log(`\nNo entry of their own: ${names(missing)}`);
