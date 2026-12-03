# A course site of mta-notes

This repo holds only what is specific to this course. Everything else (design, components, build, numbering) comes from the base repo, `mta-notes/quartz-hebrew`, which `./dev.sh` and `./build.sh` clone into `.theme/`.

The full guide is in the base: @.theme/GUIDE.md
(If `.theme/` does not exist yet, run `./build.sh` once, or read https://github.com/mta-notes/quartz-hebrew/blob/main/GUIDE.md.)

- A change that should reach every course belongs in the base, not here.
- The folders in `content/` are generated from the course's Obsidian vault (`import.config.mjs`) and wiped on every import: edit the vault, then run `node scripts/import-notes.mjs`. Only `content/index.md` is written here.
- Preview with the local base: `THEME_DIR=../quartz-hebrew ./dev.sh`.
