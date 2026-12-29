import data from '../food/foods.json';
import type { Food, MissingFood } from '../food/food-types';

export const FOODS = data.foods as Food[];
export const MISSING_FOODS = data.missing as MissingFood[];
export const DATA_VERSION = data.version;
export const DATA_SOURCES = data.sources;
