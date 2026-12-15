#!/usr/bin/env bash
# תצוגה מקומית של אתר קורס: http://localhost:8080 (או PORT=…).
#
# שימוש: scripts/dev.sh <שורש הקורס>
# dev.sh של כל קורס קורא לסקריפט הזה.
#
# עמודים (content/) מתעדכנים בדפדפן מיד כששומרים. אחרי שינוי ב-theme/,
# ב-course.ts, ב-quartz.config.yaml או ב-overrides/, עצרו (Ctrl+C) והריצו שוב.
# כשהכספת בתוך הריפו הייבוא רץ בעלייה, ואחר כך שוב בכל שמירה בכספת
# (scripts/watch-notes.mjs), והדפדפן מתעדכן.
set -euo pipefail
base="$(cd "$(dirname "$0")/.." && pwd)"
course="$(cd "${1:-$base}" && pwd)"

if [[ -f "$course/import.config.mjs" ]]; then
  node "$base/scripts/import-notes.mjs" "$course" --if-in-repo ||
    echo "יש בעיות בכספת (למעלה). התצוגה עולה בכל זאת, אבל האתר לא יתפרסם עד שיתוקנו."
fi

"$base/scripts/setup-quartz.sh" "$course"

# ברקע: מייבא מחדש בכל שמירה בכספת, ונסגר יחד עם התצוגה.
node "$base/scripts/watch-notes.mjs" "$course" &

cd "$course/quartz"
exec npx quartz build --serve -d ../content --port "${PORT:-8080}" --wsPort "${WS_PORT:-3001}"
