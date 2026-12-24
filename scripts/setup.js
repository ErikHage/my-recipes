/** Turns on this repo's git hooks. Run it once in each clone: node scripts/setup.js */

const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');

execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { cwd: root, stdio: 'inherit' });

console.log('The pre-commit check is on. It runs each time you commit in this clone.');
