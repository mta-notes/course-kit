// כלים לטקסט של Markdown: זיהוי בלוקי קוד, והתיקונים שהייבוא עושה לגוף של כל עמוד.

// שורה שפותחת או סוגרת בלוק קוד, גם בתוך callout (עם ה-> שלו).
export const fenceMarker = (line) => line.match(/^(?:>\s?)*\s*(`{3,}|~{3,})/)?.[1]

// עובר על השורות ואומר על כל אחת אם היא קוד (כולל שורות הפתיחה והסגירה של הבלוק).
export function* scan(lines) {
  let fence = null
  for (const [i, line] of lines.entries()) {
    const marker = fenceMarker(line)
    if (marker) {
      if (!fence) fence = marker
      else if (line.replace(/^(?:>\s?)*\s*/, "").startsWith(fence)) fence = null
      yield { i, line, code: true }
    } else {
      yield { i, line, code: fence !== null }
    }
  }
}

// מפעיל fn רק על הטקסט שמחוץ לבלוקי קוד ולקוד בתוך שורה, כדי ש-[[...]] בקוד יישאר כמו
// שהוא. עם skipHeadings, גם כותרות ושורות HTML נשארות כמו שהן.
export function outsideCode(body, fn, { skipHeadings = false } = {}) {
  const out = []
  for (const { line, code } of scan(body.split("\n"))) {
    if (code || (skipHeadings && /^(#{1,6} |<)/.test(line))) out.push(line)
    else out.push(line.split(/(`[^`]*`)/).map((part, i) => (i % 2 ? part : fn(part, line))).join(""))
  }
  return out.join("\n")
}

// מפעיל fn על כל רצף שורות שבין בלוקי קוד (טקסט שלם, כולל שורות ריקות).
function betweenFences(body, fn) {
  const out = []
  let text = []
  const flush = () => {
    if (text.length) out.push(fn(text.join("\n") + "\n").replace(/\n$/, ""))
    text = []
  }
  for (const { line, code } of scan(body.split("\n"))) {
    if (code) {
      flush()
      out.push(line)
    } else text.push(line)
  }
  flush()
  return out.join("\n")
}

// Obsidian משמיט מקישור לכותרת סימנים כמו ":" ו-"?", אז משווים בלעדיהם.
export const normal = (s) => s.replace(/[:?!,"'׳״]/g, "").replace(/\s+/g, " ").trim()

// דברים ש-Obsidian סולח עליהם והאתר לא:
//   - רווח קשיח (nbsp) אחרי סוג תיבת ההבלטה, "> [!משפט] ": Quartz לא מזהה את התיבה;
//   - <div class="page-break">, שנועד רק לייצוא ל-PDF;
//   - הסביבה multline של MathJax, שאין ב-KaTeX: gather* הכי קרובה אליה.
export function obsidianOnly(body) {
  return body
    .replace(/^((?:>\s*)+\[![^\]]+\][+-]?)[ \t ]+$/gm, "$1")
    .replace(/^((?:>\s*)+\[![^\]]+\][+-]?)[  ]+/gm, "$1 ")
    .replace(/^<div class="page-break"><\/div>\s*$/gm, "")
    .replace(/\\(begin|end)\{multline\*?\}/g, "\\$1{gather*}")
}

// בלוק HTML (למשל טבלה בתוך <div class="...">) נגמר ב-Markdown בשורה הריקה הראשונה,
// ושורות מוזחות אחריה הופכות לבלוק קוד. אז מוחקים מתוכו שורות ריקות והערות HTML,
// ומבטלים את ההזחה.
export function compactHtml(body) {
  const lines = body.split("\n")
  const code = [...scan(lines)].map((s) => s.code)
  const out = []
  for (let i = 0; i < lines.length; i++) {
    const end = !code[i] && /^<div class="[^"]*">$/.test(lines[i]) ? lines.indexOf("</div>", i + 2) : -1
    if (end === -1) {
      out.push(lines[i])
      continue
    }
    const block = lines.slice(i, end + 1).join("\n").replace(/<!--[\s\S]*?-->/g, "")
    out.push(block.split("\n").map((line) => line.trim()).filter(Boolean).join("\n"))
    i = end
  }
  return out.join("\n")
}

// הערות לעצמך: ==🔴…== נשאר ב-Obsidian ולא עולה לאתר. ההערה נגמרת ב-== באותה פסקה.
// הערה שלא נסגרה יורדת עד סוף הפסקה, ומונעת פרסום: אי אפשר לדעת איפה היא נגמרת.
// 🔴 בלי == עולה לאתר כמו שהוא, אז מזכירים לבדוק גם אותו (חוץ מבטבלאות, שבהן הוא סימון).
const PARAGRAPH = String.raw`(?:(?!\n[ \t>]*\n)[\s\S])`
const CLOSED_NOTE = new RegExp(`==🔴(${PARAGRAPH}*?)==[ \\t]*\\n?`, "g")
const OPEN_NOTE = new RegExp(`==🔴(${PARAGRAPH}*)`, "g")
const short = (s) => s.replace(/\s+/g, " ").trim().slice(0, 60)

export function removeNotes(body, page, report) {
  return betweenFences(body, (text) =>
    text
      .replace(CLOSED_NOTE, (all, note) => {
        report.notes.push(`${page.slug}: הערה לעצמך (לא עלתה לאתר), ${short(note)}…`)
        return ""
      })
      .replace(OPEN_NOTE, (all, note) => {
        report.problems.push(`${page.slug}: הערה לעצמך שלא נסגרה ב-== (סגרו אותה בכספת), ${short(note)}…`)
        return ""
      })
      .replace(/^(?![ \t>]*\|).*🔴.*$/gm, (line) => {
        report.notes.push(`${page.slug}: 🔴 בלי == מסביב (עלה לאתר), ${short(line)}…`)
        return line
      }),
  )
}
