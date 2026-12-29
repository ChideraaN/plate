# Plate

Photo of a meal in, calories out. An Ionic Angular app plus one small server that holds the Claude key.

    photo -> Claude measures what it sees -> code works out grams -> you check -> code works out calories -> saved on your phone

## Run it

Needs Node 24.

First time only: copy `server/.env.example` to `server/.env` and fill in the two values.
Don't repeat this later, it would overwrite your keys.

From the plate folder:

    cd server
    npm install
    npm run dev

In a second terminal, from the plate folder, then open http://localhost:4200:

    cd app
    npm install
    npm start

To expose the Ionic dev server to a phone or another device on the same network:

    cd app && npx ionic serve --external

The Ionic CLI is installed locally by `npm install`; `npx` avoids requiring a global
`ionic` command.

Open Settings in the app and type in your APP_PASSCODE.

## Put it online (Netlify)

The project is called `plate-meal-log-etv6`. First time only, from the plate folder:

    npx netlify-cli login
    npx netlify-cli link --name plate-meal-log-etv6
    npx netlify-cli env:import server/.env

To put a new version online, from the plate folder:

    npx netlify-cli deploy --prod

The `Dockerfile` and `fly.toml` are a spare option for Fly.io. Netlify doesn't use them.

## Put it on an iPhone

Open the https address in Safari, tap Share, then Add to Home Screen.
Open it from the new icon BEFORE logging anything: the icon and Safari keep separate storage.

## Where things are

| File | What it does |
| --- | --- |
| `server/src/app.ts` | The API. `server/netlify/api.ts` runs it on Netlify |
| `server/src/identify.ts` | The Claude call and its prompt |
| `app/src/app/food/portion.ts` | Plate or bowl measurements into grams |
| `app/src/app/food/match.ts` | Finds the food Claude named in our food list |
| `app/src/app/food/learning.ts` | The "I measured this" corrections |
| `app/src/app/food/foods.json` | The food data. Generated, so don't edit it by hand |
| `app/src/app/pages/add-meal.page.ts` | Photo, then review and save |
| `app/src/app/core/plate-store.ts` | Where everything is saved. Swap this one file to move to Supabase |
| `app/src/app/core/meal-log.service.ts` | Totals and history. `MONTHS_KEPT` is 3 |
| `scripts/download-food-data.sh` | Downloads the official food data into `data/raw` |

## Food data

The app uses its own food list, so it never contacts a food site while you log a meal. To change it:

1. Run `bash scripts/download-food-data.sh` once, from the plate folder.
2. Edit `data/food-list.psv` (foods and their sources), or `data/my-measurements.csv` (your own weights, which win over every source). One line per food, for example `food_id,density_g_per_ml,piece_grams,how_measured`.
3. From the `scripts` folder, run `npm install` once, then `npm run import`.

If a name doesn't match the source, the import stops and writes nothing.

**Using it commercially:** the two FAO tables are free for non-commercial use only. Ask FAO first
(copyright@fao.org) if you ever charge for the app. The USDA data is public domain.

## Tests

Run `npm test` in `app` or in `server`. `server/eval/README.md` explains how to check portion guesses against weighed food.

Meals live only on each phone. Deleting the app deletes them, so export a CSV if you want a copy.
