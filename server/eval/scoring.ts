export interface Truth {
  photo: string;
  foodId: string;
  grams: number;
}
export interface Result {
  foodType: string;
  actual: number;
  guessed: number;
}
export interface Score {
  foodType: string;
  foods: number;
  /** Average size of the miss, ignoring direction. */
  errorGrams: number;
  errorPercent: number;
  /** Above zero means it guesses too much. */
  biasGrams: number;
  biasPercent: number;
}

/** photo,food_id,actual_grams with a header row */
export function parseTruth(csv: string): Truth[] {
  const [header, ...lines] = csv.split(/\r?\n/).filter((l) => l.trim());
  if (header?.replace(/\s/g, '') !== 'photo,food_id,actual_grams') throw new Error('The first line must be: photo,food_id,actual_grams');
  return lines.map((line, i) => {
    const [photo, foodId, grams] = line.split(',').map((c) => c.trim());
    if (!photo || !foodId || !(Number(grams) > 0)) throw new Error(`Line ${i + 2} is not photo,food_id,actual_grams: ${line}`);
    return { photo, foodId, grams: Number(grams) };
  });
}

export function scoreAll(results: Result[]): Score[] {
  const types = [...new Set(results.map((r) => r.foodType))].sort();
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const row = (foodType: string, rows: Result[]): Score => {
    const misses = rows.map((r) => r.guessed - r.actual);
    const percents = rows.map((r) => ((r.guessed - r.actual) / r.actual) * 100);
    return {
      foodType, foods: rows.length,
      errorGrams: mean(misses.map(Math.abs)), errorPercent: mean(percents.map(Math.abs)),
      biasGrams: mean(misses), biasPercent: mean(percents),
    };
  };
  const scores = types.map((t) => row(t, results.filter((r) => r.foodType === t)));
  return results.length ? [...scores, row('ALL', results)] : [];
}
