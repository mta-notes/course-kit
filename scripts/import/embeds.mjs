// פתק מוטמע: שורה ![[שם]] (או ![[תיקייה/שם]]) שמצביעה על פתק .md בכספת, ושהפתק הזה
// הוא רק ציורי SketchBit. Obsidian מציג את הפתק במקום השורה, והאתר כמוהו: הייבוא מחליף
// את השורה בציורים עצמם, לפני שהם מצוירים. כך אפשר לשמור ציור ארוך (למשל הרצה של
// אלגוריתם, בלוק עם שלבים) בפתק משלו, ולהשאיר בחלק רק את ההטמעה.
//
// שורה עם סיומת (![[ציור.png]]) היא תמונה, ולא נוגעים בה. שורה בתוך בלוק קוד נשארת כמו
// שהיא. שורה בתוך callout (עם > בהתחלה) מקבלת את אותו > בכל שורה שנכנסת במקומה.

import { readdirSync, readFileSync } from "node:fs"
import { basename, join } from "node:path"
import { scan } from "./markdown.mjs"

const EMBED = /^((?:>\s?)*)\s*!\[\[([^\]|#]+?)(?:\|[^\]]*)?\]\]\s*$/

// כל פתקי ה-Markdown בכספת (בלי תיקיות נסתרות), לפי הנתיב בלי .md. נבנה רק כשיש הטמעה.
// macOS שומר שמות בעברית לפעמים מפורקים (NFD), אז משווים בצורה אחת.
function notesOf(vault) {
  const notes = []
  for (const entry of readdirSync(vault, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue
    const folder = entry.parentPath.slice(vault.length + 1)
    if (/(^|\/)\.[^/]+(\/|$)/.test(folder)) continue
    const path = join(folder, entry.name.slice(0, -3)).normalize()
    notes.push({ path, file: join(entry.parentPath, entry.name) })
  }
  return notes
}

// הגוף של פתק מוטמע: בלי המאפיינים שבראשו. הוא חייב להכיל רק בלוקי sketchbit, כי זה
// מה שההטמעה בנויה בשבילו, ופתק עם טקסט, כותרות או הטמעות משלו לא היה מתנהג באתר כמו
// ב-Obsidian.
function bodyOf(file, where, report) {
  let lines = readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n")
  if (lines[0]?.trim() === "---") {
    const end = lines.findIndex((line, i) => i > 0 && line.trim() === "---")
    if (end !== -1) lines = lines.slice(end + 1)
  }
  while (lines.length && !lines[0].trim()) lines.shift()
  while (lines.length && !lines.at(-1).trim()) lines.pop()
  const stray = [...scan(lines)].find(({ line, code }) => !code && line.trim())
  if (stray) {
    report.problems.push(`${where}: הפתק המוטמע צריך להכיל רק בלוקי sketchbit, ויש בו גם "${stray.line.trim().slice(0, 40)}"`)
    return null
  }
  return lines
}

// מחליף בכל חלק מפורסם את ההטמעות של פתקים בתוכן שלהם.
export function embedNotes(book, vault, report) {
  let notes
  for (const part of book.flatMap((topic) => topic.parts).filter((part) => part.published)) {
    const where = `${part.folder}/${part.file}`
    const out = []
    for (const { line, code } of scan(part.lines)) {
      const embed = !code && line.match(EMBED)
      // בלי סיומת: תמונה היא תמיד עם סיומת, ולכן זה פתק.
      if (!embed || /\.[A-Za-z0-9]{2,5}$/.test(embed[2].trim())) {
        out.push(line)
        continue
      }
      notes ??= notesOf(vault)
      const target = embed[2].trim().normalize()
      const found = target.includes("/")
        ? notes.filter((note) => note.path === target)
        : notes.filter((note) => basename(note.path) === target)
      if (found.length !== 1) {
        report.problems.push(`${where}: ${found.length ? `כמה פתקים בשם ${target}` : `הפתק המוטמע חסר`}, ${line.trim().slice(0, 60)}`)
        out.push(line)
        continue
      }
      const body = bodyOf(found[0].file, `${where}, ${target}`, report)
      if (!body) {
        out.push(line)
        continue
      }
      out.push(...body.map((text) => (text ? embed[1] + text : embed[1].trimEnd())))
    }
    part.lines = out
  }
}
