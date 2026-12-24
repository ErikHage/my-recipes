/** The pre-commit check. It reads what is staged, not the files on disk. */

const { execFileSync } = require('node:child_process');

const { changedIngredientProblems, markerProblems } = require('./recipe-checks');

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

const parsed = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const problemsOf = ({ path, oldPath }) => {
  const after = parsed(git('show', `:${path}`));
  if (after === undefined || after === null) {
    return ['this is not valid JSON'];
  }

  const before = oldPath === undefined ? undefined : parsed(git('show', `HEAD:${oldPath}`));

  return [
    ...markerProblems(after),
    ...(before ? changedIngredientProblems(before, after) : []),
  ];
};

const failures = stagedRecipes()
  .map((recipe) => ({ path: recipe.path, problems: problemsOf(recipe) }))
  .filter(({ problems }) => problems.length > 0);

if (failures.length > 0) {
  failures.forEach(({ path, problems }) => {
    console.error(`${path}\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
  });
  console.error('\nCommit stopped. Fix the recipes and stage them again.');
  console.error('If no step needs to change, commit with: git commit --no-verify');
  process.exitCode = 1;
}
