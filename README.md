# FluidWorkout

A calorie tracker and a workout app in one, for iPhone and Android. Local first: no account, no ads, no tracking.

## Run it

```
npm install
sh scripts/setup.sh    # once: unpacks pictures, downloads the photo AI (63 MB)
npm run dev            # in a browser
npm test
npm run build          # type check and bundle into dist/
npx cap sync           # copy into the phone projects (needs Node 24 or newer)
cd android && ./gradlew assembleDebug
```

GitHub Actions builds the Android APK on every push to `main`, except when only Markdown files change.
To download it, sign in to GitHub, then open the Actions tab, the latest Android build run, and Artifacts.

Android needs JDK 21 and SDK 37. iPhone needs a Mac with Xcode: open `ios/App/App.xcodeproj`, choose your team, run.

`npm run build:preview` makes `dist-web/`, a packed browser version without GPS, health apps or outside databases.

## Where things are

- `src/lib`: calorie maths, food search, on-device photo recognition, plan builder, spreadsheet import, GPS, health, labs
- `src/views`: the screens
- `src/ui`: shared controls, the buddies, exercise demos and muscle map
- `public/foods.json`, `public/exercises.json`: built by `scripts/build-data.py`
- `android/.../FluidHealth.kt`: writes foods by name and workouts to Health Connect

## Photo scanning

The phone app names the food itself. SigLIP 2 (q4, 63 MB) runs in a web worker and compares the photo with the 489 dishes in `scripts/food-labels.txt`; calories come from the matching entry in the food list and a typical portion range. No key, no account, no upload. On 900 Food-101 photos (35 dishes) the right dish came first 79% of the time and was in the top five 91% of the time. A photo cannot show weight, so the app always gives a low, likely and high figure.

Nutrition labels and lab reports are read on the phone with Tesseract. With an optional Claude API key in Settings, Claude does those instead and can judge portions. The browser version uses Claude for photos.

## Food data

1. `scripts/build-data.py` writes the basics and exercises.
2. `scripts/build-foods.py` adds USDA survey foods, restaurant items and the photo labels.
3. `scripts/fetch-off.py` and `scripts/build-brands.py` write `public/brands.bin`, the packaged products.
4. `scripts/build-labels.py` turns the photo labels into `public/ai/labels.bin`.

The built files are in the repository, so none of this is needed to run the app.

## Credits

Food data from [TempoLife](https://tempolife.app), CC-BY-4.0, built on USDA SR Legacy, plus USDA FoodData Central (public domain). `public/brands.bin` is a derivative database of [Open Food Facts](https://world.openfoodfacts.org) and USDA Branded Foods, available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Restaurant items from the [Snackly Coach Score Index](https://caloaiapp.com/coach-score-index), CC-BY-4.0, trimmed. SigLIP 2 by Google (Apache-2.0), ONNX Runtime (MIT). Tesseract (Apache-2.0). Exercises from free-exercise-db (public domain). Muscle map from body-highlighter (MIT). Figtree (OFL).

General fitness information, not medical advice. Apache-2.0, except the data files listed above.
