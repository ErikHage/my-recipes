# recipies
Repo to store recipes. [STANDARDS.md](STANDARDS.md) has the rules for a recipe file.

## Setup

Run this once in each clone. It needs Node.js and installs nothing:

```sh
node scripts/setup.js
```

It turns on the pre-commit check, which looks at the recipes you are committing and stops the commit when:

- **a `recipeId` is missing, is not a lowercase version 4 UUID, or is in another recipe too.** The site leaves such a recipe out
- **a step has a marker that is not an amount**, e.g. `{{half cup}}`
- **an ingredient changed but no step did.** That is an ingredient that was added, removed or renamed, or that has a new amount. A change to its notes does not count

If only an ingredient is reported, and no step needs to change, commit with `git commit --no-verify`.

The check cannot tell which step an ingredient belongs to. When any step changed, it passes.

GitHub Actions runs the check too, on every push to `master` and every pull request (`.github/workflows/check-recipes.yml`). It checks every recipe, and fails for a bad `recipeId` or marker. It only reports an ingredient that changed when no step did, and does not fail for it.

To test the check itself, run `node --test`.
