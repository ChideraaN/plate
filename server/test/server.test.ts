import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOOD_TYPES as APP_TYPES } from '../../app/src/app/food/food-types.ts';
import { statedGrams } from '../eval/old-version.ts';
import { parseTruth, scoreAll } from '../eval/scoring.ts';
import { FOOD_TYPES } from '../src/food-types.ts';
import { parsePlate, SYSTEM } from '../src/identify.ts';

const rice = {
  name: 'boiled rice', food_type: 'rice', method: 'volume', visual_basis: 'Thin layer by a fork.', container: 'plate',
  inner_diameter_cm: 20, fraction_covered: 0.2, average_depth_cm: 1, pieces: null, size: null, grams: null,
  confidence: 'medium', stated_amount: null, stated_unit: null,
};
const plate = (...foods: unknown[]) => JSON.stringify({ foods });

test('server and app agree on the food types', () => assert.deepEqual([...FOOD_TYPES], [...APP_TYPES]));

test('accepts a good answer and an empty plate', () => {
  assert.deepEqual(parsePlate(plate(rice)), [rice]);
  assert.deepEqual(parsePlate(plate()), []);
});

test('rejects an answer with the wrong shape', () => {
  for (const bad of ['not json', plate({ ...rice, food_type: 'sushi' }), plate({ ...rice, average_depth_cm: 'deep' }), plate({ name: 'rice' })]) {
    assert.throws(() => parsePlate(bad), /Couldn't read that photo/);
  }
});

test('leaves odd numbers alone for the app to flag', () => {
  assert.equal(parsePlate(plate({ ...rice, fraction_covered: 3 }))[0].fraction_covered, 3);
});

test('the prompt has no example weights to anchor on', () => {
  assert.doesNotMatch(SYSTEM, /\d+\s*(g|grams?|ml|cups?)\b/i);
});

test('reads weighed food and scores it', () => {
  const truth = parseTruth('photo,food_id,actual_grams\na.jpg,white-rice,100\n');
  assert.deepEqual(truth, [{ photo: 'a.jpg', foodId: 'white-rice', grams: 100 }]);
  assert.throws(() => parseTruth('photo,food_id,actual_grams\na.jpg,white-rice,lots'), /Line 2/);
  const [score] = scoreAll([{ foodType: 'rice', actual: 100, guessed: 150 }, { foodType: 'rice', actual: 100, guessed: 90 }]);
  assert.deepEqual(score, { foodType: 'rice', foods: 2, errorGrams: 30, errorPercent: 30, biasGrams: 20, biasPercent: 20 });
  assert.equal(statedGrams('180 g, about 1 cup'), 180);
  assert.equal(statedGrams('1 cup'), null);
});
