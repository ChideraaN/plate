# Checking the portion guesses

Compares the old prompt with the new one, using food you weighed.

1. Weigh each food on its own, cooked, before or as you plate it. Leave out bones.
2. Take a photo from an angle with a fork or hand in view.
3. Save it as a JPEG in `eval/photos`. To shrink it to the size the app sends, run `sips -Z 1280 photo.jpg` in that folder.
4. Add one line per food to `eval/actual.csv`:

        photo,food_id,actual_grams
        monday.jpg,white-rice,<grams from your scale>
        monday.jpg,chicken-thigh,<grams from your scale>

   The `food_id` values are the first column of `data/food-list.psv`.
5. From the server folder run `npm run evaluate`. It says how many paid calls it will make and waits for a yes.

Ten or more photos per food type gives a fair picture. Two or three will mostly show luck.
Photos and `actual.csv` stay on your laptop: both are in `.gitignore`.
