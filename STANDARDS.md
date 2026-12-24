# Recipe Standards

Every recipe is one JSON file in `json/`. recipes-service and voracious-appetite-app read these
files, and recipes-service scales them, so the rules below are what those readers rely on.

recipes-service checks a recipe against these rules at `POST /api/recipes-service/recipes/validate`,
and voracious-appetite-app's Recipe editor calls it. Each problem it reports names the heading
its rule comes from here.

## File

- **Name:** the recipe name in lowercase kebab case, e.g. `leftover-turkey-pot-pie.json`. The
  service builds the display name from the filename, so the two should match.
- **Format:** two-space indented JSON.
- **Top-level keys, in this order:** `recipeId`, `recipeName`, `source`, `prep`, `cook`, `yield`,
  `ingredients`, `steps`, `keywords`, `nutrition`. Only `source` is optional.

## Fields

### `recipeId`

A new random (version 4) UUID, in lowercase. No two recipes share an id.

### `recipeName`

Title case, e.g. `Caramelized Sweet Potatoes`.

### `source`

Optional. Where the recipe came from: `{ "name": <text>, "url": <web address> }`, e.g.
`{ "name": "Good Eats", "url": "https://example.com/turkey" }` or `{ "name": "Grandma" }`.

- **`name`:** the website, book or person, as it should be shown.
- **`url`:** optional, and starts with `http://` or `https://`.
- **Leave out `source`, or `url`, when there is none.** Don't write `""` or `null`.

### `prep` and `cook`

`{ "kind": "minutes" | "hours", "value": <number> }`. The kind is always plural, even for 1.

### `yield`

`{ "kind": <plural noun>, "value": <number> }`, e.g. `servings`, `cups`, `loaves`, `cookies`.
The kind is lowercase and plural whatever the value. Scaling multiplies the value but keeps the
kind, so a singular kind reads wrong ("2 loaf").

### `ingredients`

Each ingredient is `{ "name", "quantity": { "kind", "value" }, "notes" }`.

- **`name`:** title case, e.g. `Ground Black Pepper`.
- **`quantity.value`:** a number, e.g. `0.5`, not `"0.5"`. Write thirds as `0.33` or `0.67`.
  The scaler snaps values near a third or an eighth to the exact amount.
- **`quantity.kind`:**
  - **Always lowercase, trimmed and plural**, whatever the value: `1` is stored as `cups`, not
    `cup`. Whether to show the singular is up to the app.
  - **Units of measure use their full name**, not an abbreviation: `teaspoons`, `tablespoons`,
    `cups`, `pints`, `quarts`, `gallons`, `ounces`, `fluid ounces`, `pounds`, `grams`,
    `pinches`, `dashes`.
  - **`ounces` is weight and `fluid ounces` is volume.** Use `fluid ounces` for liquids (milk,
    broth, beer, tomato sauce, syrups), because the scaler converts the two differently.
    Something measured by weight stays `ounces`, and its notes should say "by weight".
  - **Count nouns are plural too:** `cloves`, `cans`, `packages`, `sticks`, `slices`, `sprigs`.
  - **A size word goes in the kind as is:** `large`, `medium`, `small`.
  - **A plain count has an empty kind:** `""` with value `4` for 4 sweet potatoes.
- **`notes`:** lowercase preparation or alternatives, e.g. `"diced"`, `"or half and half"`,
  `"optional"`. Use `""` when there is nothing to say.

### `steps`

`{ "id": <number>, "text": <string> }`, numbered from 1 with no gaps.

- **One action, or a short group of actions, per step**, written as full sentences that end
  with a full stop.
- **Temperatures are written like `400°F`.**
- **Times and ranges are written like `15-20 minutes`**, lowest first.
- **Refer only to ingredients in the list.** If a step mentions optional ingredients, the list
  has them, with `"optional"` in their notes.
- **Give an ingredient's amount where a step first uses it**, so a step makes sense without the
  list: `Add the {{0.5 cups}} brown sugar.` Later mentions of the same ingredient have no amount.
- **Write an amount that grows with the recipe as a marker**, `{{<value> <kind>}}`. recipes-service
  scales it and shows it as a cook writes it (`1/2 cup`).
  - The value is a number more than 0, e.g. `0.5`, not `1/2`. Write thirds as `0.33` or `0.67`.
  - The kind is spelled as in the ingredient list: `{{1 cups}}`, `{{2 large}}`. A plain count has
    none: `{{4}}`. For a count that can be 1, put the plural noun in the marker, so that it reads right at
    every scale: `{{1 eggs}}` shows as `1 egg`, then `2 eggs`.
  - One space goes between them, and none inside the braces.
- **Split an ingredient by giving each step its own amount**, e.g. `{{3 tablespoons}} of the butter`,
  then `the remaining {{1 tablespoons}} butter`.
- **Write an amount that does not grow with plain text**, e.g. `1 tablespoon at a time`.
- **An ingredient with no amount** (value `0`) has none in the steps either: `salt to taste`.

### `keywords`

A list of lowercase words or short phrases for search, usually 2 to 5, e.g. `sweet potato`,
`oven`, `dessert`.

### `nutrition`

```json
"nutrition": {
  "servingSize": { "type": "cup", "value": 0.75 },
  "calories": 225,
  "fats": 9.4,
  "carbohydrates": 32.6,
  "sugars": 8.4,
  "protein": 2.7
}
```

- **Every recipe has a `nutrition` block, with all six keys.**
- **`servingSize.type` is lowercase and singular**, e.g. `serving`, `slice`, `cup`, `cookie`,
  `half`. `servingSize.value` is a number, e.g. `0.75` for ¾ cup or `2` for two halves.
- **Calories are kilocalories, and the other values are grams**, all for one serving size.
- **The numbers are for the recipe as written**, divided by the yield. They are not scaled.

## Known exceptions

Some older recipes were written before these rules and haven't been brought up to them yet.
Copy these rules, not an existing file:

- Some serving size types are capitalised or empty (`Tablespoon`, `""`).
- A few kinds have a size in them (`4 oz`, `15 oz cans`).
