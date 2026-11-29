// טקסט של כותרת מחוץ למאמר (תוכן העניינים, "בעמוד הזה", כותרת העמוד), באותו
// כיוון כמו הכותרות שבמאמר (theme/transforms/bidiDirection.ts): RTL, ומספר הסעיף
// מימין. כותרת שכולה באנגלית נעטפת ב-<span dir="ltr">, כדי שסימן שאלה או סוגריים
// בסופה יישארו במקומם.

import { isLatinHeading, SECTION_NUMBER } from "../transforms/bidiDirection"

export function HeadingText({ text }: { text: string }) {
  if (!isLatinHeading(text)) return <>{text}</>
  const number = text.match(SECTION_NUMBER)?.[0] ?? ""
  return (
    <>
      {number}
      <span dir="ltr">{text.slice(number.length)}</span>
    </>
  )
}
