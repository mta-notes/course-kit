// הדוגמאות (התרגילים) של העמוד, בעמודה הצדדית מתחת לתוכן העניינים: שורת טקסט
// לכל דוגמה, כמו בתוכן העניינים, שקופצת לכותרת שלה בטקסט (האלמנט עם ה-id). הרכיב קורא את הדוגמאות
// מ-exercises בראש הקובץ:
//
//   exercises:
//     - n: "3"            המספר שמוצג (כמו בקובץ ההרצאה)
//       id: ex-3          ה-id של העוגן בעמוד
//     - n: "3"
//       id: ex-3-2
//       continued: true   המשך של דוגמה שכבר הופיעה
//       note: "המשך"      אופציונלי: מוצג בסוגריים אחרי המספר
//
// עמוד בלי exercises לא מציג כלום, ולכן קורס שלא משתמש בזה לא מרגיש בו.
// הרשימה לא עוקבת אחרי הגלילה: שום שורה לא מסומנת לפי המיקום בעמוד. כשהיא ארוכה
// מהמקום שיש לה בעמודה הצדדית היא נגללת בתוך עצמה (ScrollArea.tsx).

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"
import { ScrollArea } from "./ScrollArea"

interface Exercise {
  n: string | number
  id: string
  note?: string
  continued?: boolean
}

const isExercise = (value: unknown): value is Exercise =>
  typeof value === "object" && value !== null && "id" in value && "n" in value

const Exercises: QuartzComponent = ({ fileData }: QuartzComponentProps) => {
  const raw = fileData.frontmatter?.exercises
  const exercises = Array.isArray(raw) ? raw.filter(isExercise) : []
  if (exercises.length === 0) return null
  return (
    <nav class="hd-exercises" aria-labelledby="hd-exercises-title">
      <h3 id="hd-exercises-title">דוגמאות בעמוד</h3>
      <ScrollArea>
        <ul>
          {exercises.map((ex) => {
            const note = ex.note ?? (ex.continued ? "המשך" : undefined)
            const label = note ? `דוגמה ${ex.n} (${note})` : `דוגמה ${ex.n}`
            return (
              <li>
                <a href={`#${ex.id}`} class={ex.continued ? "is-continued" : undefined}>
                  {label}
                </a>
              </li>
            )
          })}
        </ul>
      </ScrollArea>
    </nav>
  )
}

export default (() => Exercises) satisfies QuartzComponentConstructor
