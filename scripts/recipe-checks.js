/**
 * The rules the pre-commit check applies to a recipe. STANDARDS.md states them.
 *
 * recipes-service reads the same markers in lib/helpers/step-amounts.js. If the
 * marker format changes, change both.
 */

const MARKER = /\{\{(.*?)\}\}/g;
const AMOUNT = /^(\d+(?:\.\d+)?)(?: (\S(?:.*\S)?))?$/;

const isAmount = (text) => {
  const match = AMOUNT.exec(text);
  return match !== null && Number(match[1]) > 0 && (match[2] ?? '') === (match[2] ?? '').toLowerCase();
};

const listOf = (value) => (Array.isArray(value) ? value : []);
const textOf = (step) => (typeof step?.text === 'string' ? step.text : '');

/** Each marker in the recipe's steps that is not an amount, in words. */
const markerProblems = (recipe) => listOf(recipe.steps).flatMap((step, i) => {
  const malformed = [];
  const rest = textOf(step).replace(MARKER, (marker, content) => {
    if (!isAmount(content)) malformed.push(marker);
    return '';
  });
  malformed.push(...(rest.match(/\{\{|\}\}/g) ?? []));

  return malformed.map((marker) => `step ${i + 1}: "${marker}" is not an amount. Write it like {{0.5 cups}} or {{4}}.`);
});

/** `"2"` and `2` are the same amount, and so are a blank and 0. */
const amountOf = (quantity) => {
  const number = Number(quantity?.value ?? 0);
  const value = Number.isNaN(number) ? quantity.value : number;
  return `${value} ${String(quantity?.kind ?? '').trim().toLowerCase()}`.trim();
};

const nameOf = (ingredient) => String(ingredient?.name ?? '').trim();
const keyOf = (ingredient) => `${nameOf(ingredient).toLowerCase()}|${amountOf(ingredient?.quantity)}`;

/** The entries of `a` with no equal in `b`. A recipe can list one ingredient twice. */
const missingFrom = (a, b) => {
  const left = b.map(keyOf);
  return a.filter((ingredient) => {
    const at = left.indexOf(keyOf(ingredient));
    if (at === -1) return true;
    left.splice(at, 1);
    return false;
  });
};

const stepsOf = (recipe) => JSON.stringify(listOf(recipe.steps).map((step) => textOf(step).trim().replace(/\s+/g, ' ')));

/** Each ingredient that differs from `before` to `after`, in words. Empty when a step differs too. */
const changedIngredientProblems = (before, after) => {
  if (stepsOf(before) !== stepsOf(after)) {
    return [];
  }

  const removed = missingFrom(listOf(before.ingredients), listOf(after.ingredients));
  const added = missingFrom(listOf(after.ingredients), listOf(before.ingredients));
  const describe = (ingredient) => `${nameOf(ingredient)} (${amountOf(ingredient.quantity)})`;

  return [
    ...removed.map((ingredient) => `ingredient removed or changed, but no step was: ${describe(ingredient)}`),
    ...added.map((ingredient) => `ingredient added or changed, but no step was: ${describe(ingredient)}`),
  ];
};

module.exports = {
  changedIngredientProblems,
  markerProblems,
};
