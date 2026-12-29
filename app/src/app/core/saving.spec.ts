import { TestBed } from '@angular/core/testing';
import { toCsv } from './csv';
import { LearningService } from './learning.service';
import { MealLogService } from './meal-log.service';
import { foodNames, type Meal, type MealFood } from './models';

const recent = new Date().toISOString();
const oldMeal: Meal = {
  id: 'old', eatenAt: recent, items: [{ name: 'jollof rice', amount: '1 cup' }],
  nutrition: { calories: 642, protein: 38, carbs: 71, fat: 22, unmatched: ['suya spice'] },
};
const newFood: MealFood = {
  foodId: 'white-rice', name: 'White rice, boiled', foodType: 'rice', guess: null, originalGrams: 300, suggestedGrams: 300,
  confirmedGrams: 43, edited: true, foodChanged: false, fromNote: false, measuredHow: 'jug', calories: 55.5, protein: 1, carbs: 12, fat: 0,
};
const tick = () => new Promise((done) => setTimeout(done));

describe('saving', () => {
  beforeEach(() => localStorage.clear());

  it('clearing meals leaves corrections and measures alone', async () => {
    const [log, learning] = [TestBed.inject(MealLogService), TestBed.inject(LearningService)];
    await learning.addMeasure('My rice spoon', 120);
    await learning.learn([{ person: 'A', foodType: 'rice', measured: true, originalGrams: 300, confirmedGrams: 43, foodChanged: false, fromNote: false, extremeConfirmed: false }]);
    await log.add({ person: 'A', dataVersion: 'v', foods: [newFood], nutrition: { calories: 55.5, protein: 1, carbs: 12, fat: 0, unmatched: [] } });
    const before = localStorage.getItem('plate.learning');
    toCsv(log.meals());
    await log.clear();
    expect(log.meals()).toEqual([]);
    expect(localStorage.getItem('plate.learning')).toBe(before);
    expect(learning.data().corrections[0].count).toBe(1);
  });

  it('removes meals after three months, but not what was learned', async () => {
    localStorage.setItem('plate.meals', JSON.stringify([oldMeal, { ...oldMeal, id: 'ancient', eatenAt: '2020-01-01T00:00:00Z' }]));
    localStorage.setItem('plate.learning', JSON.stringify({ corrections: [], measures: [{ id: 's', name: 'Spoon', ml: 120 }] }));
    const [log, learning] = [TestBed.inject(MealLogService), TestBed.inject(LearningService)];
    await tick();
    expect(log.meals().map((m) => m.id)).toEqual(['old']);
    expect(learning.data().measures).toHaveLength(1);
  });

  it('still loads, shows and exports old meals', async () => {
    localStorage.setItem('plate.meals', JSON.stringify([oldMeal]));
    const log = TestBed.inject(MealLogService);
    await tick();
    expect(foodNames(log.meals()[0])).toBe('jollof rice');
    expect(log.months()[0].days[0].calories).toBe(642);
    const [header, row] = toCsv(log.meals()).split('\r\n');
    expect(row).toContain('642');
    expect(row).toContain('jollof rice (1 cup)');
    expect(row).toContain('suya spice');
    expect(row.split(',')).toHaveLength(header.split(',').length);
  });

  it('exports one row per new food', () => {
    const meal: Meal = { ...oldMeal, items: undefined, person: 'A', dataVersion: 'v1', foods: [newFood, newFood] };
    const lines = toCsv([meal]).split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('300,300,43');
  });
});
