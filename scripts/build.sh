#!/usr/bin/env bash
# בונה אתר של קורס לפרסום, לתיקייה public/ שבשורש הקורס.
#
# שימוש: scripts/build.sh <שורש הקורס>
# build.sh של כל קורס קורא לסקריפט הזה.
set -euo pipefail
base="$(cd "$(dirname "$0")/.." && pwd)"
course="$(cd "${1:-$base}" && pwd)"

# קורס שהכספת שלו בתוך הריפו (vault/): content/ נוצר ממנה כאן. עם בעיה בכספת הבנייה
# נעצרת, והאתר נשאר כמו שהיה.
if [[ -d "$course/vault" ]]; then
  node "$base/scripts/import-notes.mjs" "$course" "$course/vault"
fi

"$base/scripts/setup-quartz.sh" "$course"

cd "$course/quartz"
npx quartz build -d ../content -o ../public
echo "האתר מוכן ב-public/"
