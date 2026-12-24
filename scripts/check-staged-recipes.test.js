const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { afterEach, beforeEach, describe, it } = require('node:test');

const SCRIPT = path.join(__dirname, 'check-staged-recipes.js');
const ID = '3f2b8c1e-9d4a-4b6e-8f1a-2c3d4e5f6a7b';
const OTHER_ID = '5a9fe4d1-3718-4425-8c2b-4cd96f1cfaaa';

// Inside a hook, git sets GIT_DIR and others, which would point these at the real repo
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));

const aRecipe = (changes = {}) => ({
  recipeId: ID,
  ingredients: [{ name: 'Milk', quantity: { kind: 'cups', value: 1 }, notes: '' }],
  steps: [{ id: 1, text: 'Add the {{1 cups}} milk.' }],
  ...changes,
});

describe('check-staged-recipes', () => {
  let repo;

  const git = (...args) => execFileSync('git', args, { cwd: repo, env, stdio: 'pipe' });
  const write = (name, recipe) => fs.writeFileSync(
    path.join(repo, 'json', name),
    typeof recipe === 'string' ? recipe : JSON.stringify(recipe, null, 2),
  );
  const stage = (name, recipe) => {
    write(name, recipe);
    git('add', '-A');
  };
  const check = () => {
    const { status, stderr } = spawnSync(process.execPath, [SCRIPT], { cwd: repo, env, encoding: 'utf8' });
    return { status, stderr };
  };

  beforeEach(() => {
    repo = fs.mkdtempSync(path.join(os.tmpdir(), 'check-staged-recipes-'));
    git('init', '-q');
    git('config', 'core.autocrlf', 'false');
    fs.mkdirSync(path.join(repo, 'json'));
    stage('milk.json', aRecipe());
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-q', '--no-verify', '-m', 'Start');
  });

  afterEach(() => fs.rmSync(repo, { recursive: true, force: true }));

  it('passes when no recipe is staged', () => {
    assert.deepEqual(check(), { status: 0, stderr: '' });
  });

  it('passes a new recipe with its own id', () => {
    stage('cream.json', aRecipe({ recipeId: OTHER_ID }));
    assert.deepEqual(check(), { status: 0, stderr: '' });
  });

  it('stops a new recipe with the id of one already committed, and names it', () => {
    stage('cream.json', aRecipe());
    const { status, stderr } = check();
    assert.equal(status, 1);
    assert.match(stderr, /^json\/cream\.json\n.*recipeId is also in json\/milk\.json/);
  });

  it('stops a recipe with no id', () => {
    stage('milk.json', aRecipe({ recipeId: undefined }));
    const { status, stderr } = check();
    assert.equal(status, 1);
    assert.match(stderr, /recipeId is missing/);
  });

  it('passes a renamed recipe, which keeps its id', () => {
    git('mv', 'json/milk.json', 'json/warm-milk.json');
    assert.deepEqual(check(), { status: 0, stderr: '' });
  });

  it('stops an ingredient change with no step change', () => {
    stage('milk.json', aRecipe({ ingredients: [{ name: 'Milk', quantity: { kind: 'cups', value: 2 }, notes: '' }] }));
    const { status, stderr } = check();
    assert.equal(status, 1);
    assert.match(stderr, /no step was: Milk/);
  });

  it('stops a file that is not JSON', () => {
    stage('milk.json', '{');
    const { status, stderr } = check();
    assert.equal(status, 1);
    assert.match(stderr, /not valid JSON/);
  });

  it('reads what is staged, not the file on disk', () => {
    stage('milk.json', aRecipe({ recipeId: 'nope' }));
    write('milk.json', aRecipe());
    assert.equal(check().status, 1);
  });
});
