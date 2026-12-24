/** The pre-commit check. It reads what is staged, not the files on disk. */

const { execFileSync } = require('node:child_process');

const { changedIngredientProblems, idProblems, markerProblems } = require('./recipe-checks');

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

/** `{ path, oldPath }` for each recipe staged; `oldPath` is undefined for a new one. */
const stagedRecipes = () => {
  const fields = git('diff', '--cached', '--name-status', '-z', '-M', '--diff-filter=AMR', '--', 'json').split('\0');
  const recipes = [];

  while (fields.length > 1) {
    const change = fields.shift();
    const first = fields.shift();
    const path = change.startsWith('R') ? fields.shift() : first;
    recipes.push({ path, oldPath: change === 'A' ? undefined : first });
  }

  return recipes.filter(({ path }) => path.endsWith('.json'));
};

/** `{ path, text }` for each line with a `recipeId`, in every recipe as it would be committed. */
const readIdLines = () => {
  let found;

  try {
    found = git('grep', '--cached', '-z', '-F', '"recipeId"', '--', 'json/*.json');
  } catch (err) {
    // git grep exits with 1 when nothing matches
    if (err.status !== 1) throw err;
    return [];
  }

  return found.split('\n').filter(Boolean).map((line) => {
    const [path, text] = line.split('\0');
    return { path, text };
  });
};

const parsed = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const problemsOf = ({ path, oldPath }, idLines) => {
  const after = parsed(git('show', `:${path}`));
  if (after === undefined || after === null) {
    return ['this is not valid JSON'];
  }

  const before = oldPath === undefined ? undefined : parsed(git('show', `HEAD:${oldPath}`));

  return [
    ...idProblems(path, after, idLines),
    ...markerProblems(after),
    ...(before ? changedIngredientProblems(before, after) : []),
  ];
};

const staged = stagedRecipes();
const idLines = staged.length > 0 ? readIdLines() : [];

const failures = staged
  .map((recipe) => ({ path: recipe.path, problems: problemsOf(recipe, idLines) }))
  .filter(({ problems }) => problems.length > 0);

if (failures.length > 0) {
  failures.forEach(({ path, problems }) => {
    console.error(`${path}\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
  });
  console.error('\nCommit stopped. Fix the recipes and stage them again.');
  console.error('If only an ingredient is reported, and no step needs to change, commit with: git commit --no-verify');
  process.exitCode = 1;
}
