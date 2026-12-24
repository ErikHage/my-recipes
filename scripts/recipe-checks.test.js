const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { changedIngredientProblems, idProblems, markerProblems } = require('./recipe-checks');

const aRecipe = ({ ingredients = [['Milk', 1, 'cups']], steps = ['Add the {{1 cups}} milk.'], notes = '' } = {}) => ({
  ingredients: ingredients.map(([name, value, kind]) => ({ name, quantity: { kind, value }, notes })),
  steps: steps.map((text, i) => ({ id: i + 1, text })),
});

describe('markerProblems', () => {
  ['Add {{0.5 cups}} milk.', 'Add {{4}} eggs.', 'Add {{2 15 oz cans}} beans.', 'Mix well.'].forEach((text) => {
    it(`accepts "${text}"`, () => {
      assert.deepEqual(markerProblems(aRecipe({ steps: [text] })), []);
    });
  });

  ['{{half cup}}', '{{}}', '{{0 cups}}', '{{1/2 cups}}', '{{0.5  cups}}', '{{ 0.5 cups }}', '{{0.5 cups', '0.5 cups}}', '{{0.5 Cups}}'].forEach((marker) => {
    it(`reports "${marker}" and its step`, () => {
      const problems = markerProblems(aRecipe({ steps: ['Mix.', `Add ${marker} milk.`] }));
      assert.equal(problems.length, 1);
      assert.match(problems[0], /^step 2: /);
    });
  });
});

describe('markerProblems, with stray braces', () => {
  ['{{1 cups flour and {{2 cups}}', '{{{1 cups}}}', '{1 cups}'].forEach((text) => {
    it(`reports "${text}"`, () => {
      assert.notEqual(markerProblems(aRecipe({ steps: [text] })).length, 0);
    });
  });
});

describe('idProblems', () => {
  const id = '3f2b8c1e-9d4a-4b6e-8f1a-2c3d4e5f6a7b';
  const lines = (...paths) => paths.map((path) => ({ path, text: `  "recipeId": "${id}",` }));

  it('accepts an id that only this recipe has', () => {
    assert.deepEqual(idProblems('json/a.json', { recipeId: id }, lines('json/a.json')), []);
  });

  [undefined, null, '', 7, 'nope', id.toUpperCase(), '3f2b8c1e-9d4a-1b6e-8f1a-2c3d4e5f6a7b', ` ${id}`].forEach((bad) => {
    it(`reports an id of ${JSON.stringify(bad)}`, () => {
      const problems = idProblems('json/a.json', { recipeId: bad }, []);
      assert.equal(problems.length, 1);
      assert.match(problems[0], /^recipeId /);
    });
  });

  it('names each other recipe that has the id', () => {
    const problems = idProblems('json/b.json', { recipeId: id }, lines('json/a.json', 'json/b.json', 'json/c.json'));
    assert.equal(problems.length, 2);
    assert.match(problems[0], /json\/a\.json/);
    assert.match(problems[1], /json\/c\.json/);
  });
});

describe('changedIngredientProblems', () => {
  const before = aRecipe();
  const count = (after, from = before) => changedIngredientProblems(from, after).length;

  it('reports a new amount, unit or name as the old and the new ingredient', () => {
    assert.equal(count(aRecipe({ ingredients: [['Milk', 2, 'cups']] })), 2);
    assert.equal(count(aRecipe({ ingredients: [['Milk', 1, 'pints']] })), 2);
    assert.equal(count(aRecipe({ ingredients: [['Cream', 1, 'cups']] })), 2);
  });

  it('reports an ingredient added or removed', () => {
    assert.equal(count(aRecipe({ ingredients: [['Milk', 1, 'cups'], ['Salt', 1, 'pinches']] })), 1);
    assert.equal(count(aRecipe({ ingredients: [] })), 1);
  });

  it('reports one of two equal ingredients removed', () => {
    const twice = aRecipe({ ingredients: [['Milk', 1, 'cups'], ['Milk', 1, 'cups']] });
    assert.equal(count(before, twice), 1);
  });

  it('accepts an ingredient change when a step changed too', () => {
    assert.equal(count(aRecipe({ ingredients: [['Milk', 2, 'cups']], steps: ['Add the {{2 cups}} milk.'] })), 0);
  });

  it('does not count a change of spaces as a step change', () => {
    assert.equal(count(aRecipe({ ingredients: [['Milk', 2, 'cups']], steps: ['Add  the {{1 cups}} milk. '] })), 2);
  });

  it('ignores notes, order, letter case and an amount stored another way', () => {
    assert.equal(count(aRecipe({ notes: 'warm' })), 0);
    assert.equal(count(aRecipe({ ingredients: [['milk', '1', 'cups']] })), 0);
    assert.equal(count(aRecipe({ ingredients: [['Salt', 0, '']] }), aRecipe({ ingredients: [['Salt', '', '']] })), 0);
    assert.equal(
      count(aRecipe({ ingredients: [['B', 1, ''], ['A', 1, '']] }), aRecipe({ ingredients: [['A', 1, ''], ['B', 1, '']] })),
      0,
    );
  });
});
