---
name: working-on-a-fork
description: Use in a clone of this repo whose origin is not LSanten/bloob-haus-webapp (Alter Engineers' fork, or anyone else's) before committing, syncing with upstream or sending a shared fix back, and when a deploy workflow is gone after an upstream merge.
---

# Working on a fork of this repo

Written for the Alter Engineers fork; for another fork, read its own theme, site file and workflow where this says
AE. The three rules that hold always are in the root `CLAUDE.md` under "Git Remotes".

## AE fork clone workflow

On the AE fork clone, two remotes are set:

| Remote | Repo | Purpose |
|--------|------|---------|
| `origin` | `altron-alters/bloob-haus-webapp` | AE's fork — primary push target |
| `upstream` | `LSanten/bloob-haus-webapp` | Leon's personal repo — sync shared fixes |

**Never run `git push upstream main`** — it overwrites Leon's personal repo with AE-specific commits.

## Commit hygiene: keep shared and AE-specific changes in SEPARATE commits

**This is the rule that makes upstreaming possible.** When a piece of work touches both shared infrastructure and AE-specific files, split it into separate commits — never mix the two in one commit:

- **Shared / bloob-haus-wide** (`lib/**`, `scripts/**`, `eleventy.config.js`, `tests/**`, `themes/_base/**`) → their own commits. These are the ones eligible to cherry-pick upstream.
- **AE-specific** (`themes/alter-engineers/**`, `sites/alter-engineers.yaml`, `.github/workflows/`, generated content stubs) → separate commits. These stay on the fork forever.

If shared and AE changes land in one commit, the eventual cherry-pick becomes manual diff surgery. Separating them up front means a future shared feature (e.g. the `collection` shape) can be cherry-picked upstream in one clean batch. See `docs/implementation-plans/_completed/2026-06-17_collection-shape-unified-search.md` → "Upstreaming strategy".

## Pushing a shared fix upstream (cherry-pick workflow)

Only cherry-pick **shared pipeline commits** (scripts, lib, eleventy.config.js, tests). Never cherry-pick AE-specific commits (sites/alter-engineers.yaml, .github/workflows/, themes/alter-engineers/).

```bash
git checkout -b upstream-sync upstream/main
git cherry-pick <hash>
git push upstream upstream-sync      # then open a pull request into LSanten/bloob-haus-webapp main
git checkout main
git branch -d upstream-sync          # once the pull request is merged
```

Leon's `main` takes pull requests only (a GitHub rule), so a direct push to it is refused. Without write access,
push the branch to your fork and open the pull request from there.

## Pulling improvements from upstream into the fork

```bash
git fetch upstream
git merge upstream/main
git push
```

Enable the ours merge driver once per clone: `git config merge.ours.driver true`

**Warning — workflow deletion bug:** `merge=ours` in `.gitattributes` protects `.github/workflows/` against conflicting *modifications* but NOT upstream *deletions*. If upstream deletes a file that exists only in the fork, the merge silently drops it. After every upstream merge, verify the AE deploy workflow is still present:

```bash
ls .github/workflows/
# Must include: deploy-alter-engineers.yml
```

If it was deleted, restore it:
```bash
git show HEAD~1:.github/workflows/deploy-alter-engineers.yml > .github/workflows/deploy-alter-engineers.yml
git add .github/workflows/deploy-alter-engineers.yml
git commit -m "chore(ci): restore AE deploy workflow deleted by upstream merge"
git push
```
