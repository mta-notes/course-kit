#!/usr/bin/env bash
# פותח ריפו קורס חדש מהתבנית שב-course-template/.
#
# שימוש: scripts/new-course.sh <owner/name> "<שם הקורס>" <תיקיית יעד>
#   scripts/new-course.sh mta-notes/algorithms "אלגוריתמים" ../algorithms
#
# מעתיק את התבנית לתיקיית היעד (שלא קיימת או ריקה), כולל הכספת, בשם <name>-notes/
# (שם שונה לכל קורס, כדי להבדיל בין הכספות ב-Obsidian), ממלא את
# course.ts ואת עמוד הבית בשם, בריפו ובכתובת <owner>.github.io/<name>, ופותח ריפו Git.
# אחרי אישור הוא גם יוצר את הריפו ב-GitHub, מפעיל את Pages ומפרסם.
set -euo pipefail
if [[ $# -ne 3 ]]; then
  echo "שימוש: $0 <owner/name> \"<שם הקורס>\" <תיקיית יעד>" >&2
  exit 1
fi
repository="$1"
name="$2"
target="$3"
if [[ ! "$repository" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]]; then
  echo "הריפו צריך להיות בצורה owner/name, למשל mta-notes/algorithms." >&2
  exit 1
fi
if [[ -e "$target" && -n "$(ls -A "$target")" ]]; then
  echo "$target כבר קיימת ואינה ריקה." >&2
  exit 1
fi

base="$(cd "$(dirname "$0")/.." && pwd)"
owner="${repository%%/*}"
repo="${repository#*/}"
base_url="$(printf '%s' "$owner" | tr '[:upper:]' '[:lower:]').github.io/$repo"

notes="$repo-notes"

mkdir -p "$target"
cp -R "$base/course-template/." "$target/"
mv "$target/notes" "$target/$notes"

# ממלאים את המקומות שמסומנים ב-__…__. node ולא sed, כדי ששם בעברית (או עם / ו-&)
# לא ישבור את ההחלפה.
NAME="$name" REPOSITORY="$repository" BASEURL="$base_url" NOTES="$notes" node -e '
  const fs = require("node:fs"), path = require("node:path")
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(file) : [file]
  })
  for (const file of walk(process.argv[1])) {
    const text = fs.readFileSync(file, "utf8")
    const filled = text.replaceAll("__NAME__", process.env.NAME)
      .replaceAll("__REPOSITORY__", process.env.REPOSITORY)
      .replaceAll("__BASEURL__", process.env.BASEURL)
      .replaceAll("__NOTES__", process.env.NOTES)
    if (filled !== text) fs.writeFileSync(file, filled)
  }
' "$target"

# הכספת של התבנית נבדקת בייבוא, ו-Git מתחיל. הייבוא בא אחרי git init, כדי שיסתיר
# מ-Git את מה שהוא יוצר ב-content/.
git -C "$target" init -q -b main
node "$base/scripts/import-notes.mjs" "$target" --if-in-repo >/dev/null
git -C "$target" add -A
git -C "$target" commit -q -m "Start the $repo course site"
echo "הקורס \"$name\" מוכן ב-$target."

publish=""
if [[ -t 0 ]]; then
  read -r -p "ליצור את הריפו הציבורי $repository ולפרסם את האתר? [y/N] " publish
fi
if [[ "$publish" == [yY] ]]; then
  gh repo create "$repository" --public --source "$target" --push
  # מפעיל את GitHub Pages מ-Actions. הבנייה שה-push התחיל מגיעה לפרסום רק אחרי זה.
  gh api --silent -X POST "repos/$repository/pages" -f build_type=workflow
  echo "האתר יעלה בעוד כמה דקות: https://$base_url/"
else
  echo "לפרסום, אחר כך:"
  echo "  gh repo create $repository --public --source $target --push"
  echo "  gh api -X POST repos/$repository/pages -f build_type=workflow"
fi
echo "ומה שנשאר:"
echo "  לפתוח ב-Obsidian את $target/$notes, לאשר את התוספים של הקהילה (כדי שהתוסף Git יפרסם לבד), ולכתוב"
echo "  ב-course.ts: אייקון, צבע וטקסטים של עמוד הבית. ב-content/index.md: עמוד הבית"
echo "  להוסיף את הקורס ל-readme/courses.json של הבסיס, ולהריץ שם: node scripts/readme-banners.mjs $repo"
