#!/usr/bin/env bash
# בונה אתר של קורס לפרסום, לתיקייה public/ שבשורש הקורס.
#
# שימוש: scripts/build.sh <שורש הקורס>
# build.sh של כל קורס קורא לסקריפט הזה.
set -euo pipefail
base="$(cd "$(dirname "$0")/.." && pwd)"
course="$(cd "${1:-$base}" && pwd)"

# קורס שהכספת שלו בתוך הריפו: content/ נוצר ממנה כאן. עם בעיה בכספת הבנייה נעצרת,
# והאתר נשאר כמו שהיה. כשהכספת מחוץ לריפו הייבוא לא עושה כלום.
if [[ -f "$course/import.config.mjs" ]]; then
  node "$base/scripts/import-notes.mjs" "$course" --if-in-repo
fi

"$base/scripts/setup-quartz.sh" "$course"

cd "$course/quartz"
npx quartz build -d ../content -o ../public
echo "האתר מוכן ב-public/"
