# Plate

Take a photo of your meal and get the calories, protein, carbs and fat. Built for home cooking, including West African food.

## How it works

1. **You take a photo.** You can add a note, such as "fried in palm oil" or "1 cup of rice".
2. **Claude describes what it sees**, such as how much of the plate the rice covers and how deep it is.
3. **The app turns that into grams**, using published weights for each food.
4. **You check it** and fix anything that's off.
5. **The app works out the calories** and saves the meal on your phone.

Claude never works out calories. They come from official food tables built into the app.

## Using it

**Getting set up.** Open the app in Safari on your iPhone, tap Share, then Add to Home Screen. Always open it from that icon, because Safari keeps its own separate data. In Settings, enter your name and the passcode you were given.

**Taking a good photo.** Shoot from an angle, not straight above, with a fork or your hand in view. That helps it judge the size.

**Checking a meal.** You can change the amount or unit, swap the food, or add and remove foods. Foods outlined in yellow need a closer look. If the food tables don't have your dish, the app says so and lets you pick the closest one.

**Teaching it your portions.** When you've weighed or measured a food, tick "I measured this". After five measured meals of one type of food, the app corrects its guesses for you.

**Your own measures.** Save things like "my rice spoon, 120 ml" in Settings, then pick them as a unit.

**History.** See your daily totals for this month and the two before it. Older meals are cleared, so export a CSV in Settings if you want to keep them.

## Your data

- Meals, corrections and measures are saved only on your phone. Deleting the app deletes them.
- Your photo and note are sent to Claude to identify the food. The app doesn't save the photo.
- You can back up your measures and corrections in Settings.

Calories are estimates, not medical advice.

## Running it yourself

You need Node 24 and a Claude API key.

Copy `server/.env.example` to `server/.env`, then fill in your key and a passcode of your choice. In one terminal:

    cd server
    npm install
    npm run dev

In a second terminal, then open http://localhost:4200:

    cd app
    npm install
    npm start

To test on a phone on the same Wi-Fi, run `npx ionic serve --external` in `app` instead of `npm start`.

Run `npm test` in `app` or `server` for the tests. `server/eval/README.md` explains how to check portion guesses against weighed food.

## For developers

Ionic and Angular, with a small Hono server that keeps the Claude key off the phone.

| File | What it does |
| --- | --- |
| `server/src/identify.ts` | The Claude call and its prompt |
| `app/src/app/food/portion.ts` | Plate or bowl measurements into grams |
| `app/src/app/food/match.ts` | Finds the food Claude named in the food list |
| `app/src/app/food/learning.ts` | The "I measured this" corrections |
| `app/src/app/pages/add-meal.page.ts` | Photo, then review and save |
| `app/src/app/core/plate-store.ts` | Where everything is saved |
| `data/food-list.psv` | Which foods the app knows, and the source of each number |

To change the food list, run `bash scripts/download-food-data.sh` once and edit `data/food-list.psv`. Your own weights go in `data/my-measurements.csv` and win over every source. Then, in `scripts`, run `npm install` and `npm run import`. If a name doesn't match its source, the import stops and writes nothing.

## Food data and credits

- FAO/INFOODS Food Composition Table for Western Africa (2019). FAO, Rome, 2020.
- FAO/INFOODS Density Database Version 2.0 (2012). FAO, Rome.
- U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. https://fdc.nal.usda.gov

The two FAO tables are free for non-commercial use only. Commercial use needs FAO's permission (copyright@fao.org). FAO does not endorse this app.
