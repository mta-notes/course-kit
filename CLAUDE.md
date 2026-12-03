# quartz-hebrew: the shared base of the mta-notes course sites

@GUIDE.md

## Working here

- Every course repo (`~/Documents/GitHub/<course>`) builds against this repo, so a push to `main` here rebuilds and republishes every course site. Ask before pushing.
- Before pushing a base change, build several courses with it: `THEME_DIR=../quartz-hebrew ./build.sh` in each course folder, and check the output in `public/`.
- In every course, the folders in `content/` are generated from the course's Obsidian vault and wiped on every import (only `content/index.md` is written in the course repo). Fix content in the vault, in the shared importer here (`scripts/import-notes.mjs`, `scripts/import/`) or in the course's `import.config.mjs`, not in `content/`.
- A course whose vault is inside its own repo (`<course>-notes/`, named by `vault` in its `import.config.mjs`) is imported by every build: `content/` is not in Git, a push to that repo publishes the site, and everything committed there is public.
- A course's local working copy may hold uncommitted work. Check `git status` there before touching it.
- Code comments and docs are in Hebrew; commit messages are in English, short and imperative ("Add the deep-learning course to the rebuild list").
- CSS uses logical properties (`inline-start`/`inline-end`), never left/right, except where it overrides Quartz (marked `RTL:`).
