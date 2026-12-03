# A course site of mta-notes

This repo holds only what is specific to this course. Everything else (design, components, build, numbering) comes from the base repo, `mta-notes/quartz-hebrew`, which `./dev.sh` and `./build.sh` clone into `.theme/`.

The full guide is in the base: @.theme/GUIDE.md
(If `.theme/` does not exist yet, run `./build.sh` once, or read https://github.com/mta-notes/quartz-hebrew/blob/main/GUIDE.md.)

- A change that should reach every course belongs in the base, not here.
- The course's Obsidian vault is `__NOTES__/`, and it is the only place content is edited. The folders in `content/` are generated from it by every build and are not in Git; only `content/index.md` is written by hand.
- A push to `main` publishes the site. The repo is public: everything committed under `__NOTES__/` is visible to anyone.
- Preview with the local base: `THEME_DIR=../quartz-hebrew ./dev.sh`.
