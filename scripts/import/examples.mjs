// דוגמאות ממוספרות, שהאתר מציג ברשימה בעמודה הצדדית (theme/components/Exercises.tsx).
// שתי שיטות, לפי examples ב-import.config.mjs של הקורס:
//   "inline"  "#### דוגמה N" בכספת, והתוכן נשאר כמו שהוא;
//   "files"   "#### דוגמה N.M — שם" בכספת, והפסקה שאחריה מוחלפת בקובץ
//             examples/<נושא ה-url>/<N.M>.md שבריפו של הקורס.

import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { scan } from "./markdown.mjs"

export const exampleId = (n) => `ex-${n.replace(/\./g, "-")}`
export const fileExampleHeading = (line) => line.match(/^#### דוגמה (\d+\.\d+) — (.+?)\s*$/)

const yamlString = (s) => JSON.stringify(s)
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

// "inline": הכותרת של כל דוגמה מקבלת id קבוע (ex-3, ובהופעה שנייה בחלק ex-3-2), שהכפתור
// בעמודה הצדדית והקישורים מצביעים אליו.
export function inlineExamples(part) {
  const counts = new Map()
  const lines = [...part.lines]
  for (const { i, line, code } of scan(part.lines)) {
    if (code) continue
    const m = line.match(/^####\s+(דוגמה\s+(\d+)\s*(.*?))\s*$/)
    if (!m) continue
    const [, text, n, rest] = m
    const note = rest.replace(/^\((.*)\)$/, "$1").trim()
    const seen = counts.get(n) ?? 0
    counts.set(n, seen + 1)
    const id = seen === 0 ? `ex-${n}` : `ex-${n}-${seen + 1}`
    part.exercises.push({ n, id, ...(note ? { note } : {}), ...(/^המשך/.test(note) ? { continued: true } : {}) })
    if (!part.examples.has(n)) part.examples.set(n, id)
    lines[i] = `<h4 class="hd-exercise" id="${id}">${text.replace(/\s+/g, " ").trim()}</h4>`
  }
  part.lines = lines
}

// "files": קובץ דוגמה. אופציונלי בראשו: ---\ntitle: …\n--- (כותרת אחרת מזו שבכספת).
function readExample(dir, topic, n) {
  const path = join(dir, topic.slug, `${n}.md`)
  if (!existsSync(path)) return null
  let text = readFileSync(path, "utf8").replace(/\r\n/g, "\n")
  let title
  const front = text.match(/^---\n([\s\S]*?)\n---\n/)
  if (front) {
    title = front[1].match(/^title:\s*(.+?)\s*$/m)?.[1]?.replace(/^"(.*)"$/, "$1")
    text = text.slice(front[0].length)
  }
  return { title, body: text.trim() }
}

// בכספת, דוגמה היא כותרת #### ואחריה פסקה או שתיים ושורת "הרצה צעד-אחר-צעד". הבלוק
// נגמר בשורה הזו, או לפני הכותרת, ה-___ או תיבת ההבלטה הבאה.
export function replaceExamples(body, { dir, topic, page, report }) {
  const lines = body.split("\n")
  const code = [...scan(lines)].map((s) => s.code)
  const out = []
  for (let i = 0; i < lines.length; i++) {
    const example = !code[i] && fileExampleHeading(lines[i])
    if (!example) {
      out.push(lines[i])
      continue
    }
    const [, n, vaultTitle] = example
    let end = i + 1
    let stepsLine = -1
    for (; end < lines.length; end++) {
      if (/^#{1,6} |^___\s*$|^> \[!/.test(lines[end])) break
      if (lines[end].includes("הרצה צעד-אחר-צעד")) {
        stepsLine = end
        end++
        break
      }
    }
    const replacement = readExample(dir, topic, n)
    let inner
    if (replacement) {
      inner = replacement.body
    } else {
      report.notes.push(`${page.slug}: אין גרסה לאתר לדוגמה ${n} (examples/${topic.slug}/${n}.md), עלתה הפסקה מהכספת`)
      inner = lines
        .slice(i + 1, end)
        .filter((_, k) => i + 1 + k !== stepsLine)
        .join("\n")
        .trim()
    }
    page.exercises.push({ n, id: exampleId(n) })
    out.push(`<h4 class="hd-exercise" id="${exampleId(n)}">דוגמה ${n} — ${escapeHtml(replacement?.title ?? vaultTitle)}</h4>`, "", inner, "")
    i = end - 1
  }
  return out.join("\n")
}

// קבצי דוגמה שאין להם דוגמה בכספת (מספר שהשתנה, או שגיאת הקלדה בשם הקובץ).
export function unusedExamples(dir, book, examplePages, report) {
  for (const topic of book) {
    if (!topic.slug || !existsSync(join(dir, topic.slug))) continue
    for (const name of readdirSync(join(dir, topic.slug))) {
      if (name.endsWith(".md") && !examplePages.has(name.slice(0, -3))) report.notes.push(`examples/${topic.slug}/${name}: אין דוגמה ${name.slice(0, -3)} בסיכום`)
    }
  }
}

// רשימת הדוגמאות בראש העמוד.
export function exercisesFrontmatter(exercises) {
  if (!exercises.length) return []
  const front = ["exercises:"]
  for (const ex of exercises) {
    front.push(`  - n: ${yamlString(ex.n)}`, `    id: ${ex.id}`)
    if (ex.note) front.push(`    note: ${yamlString(ex.note)}`)
    if (ex.continued) front.push(`    continued: true`)
  }
  return front
}
