// קישורים: מהצורה של Obsidian (נתיבים בעברית) לכתובות של העמודים באתר.

import { exampleId, fileExampleHeading } from "./examples.mjs"
import { normal, scan } from "./markdown.mjs"

// אוסף לכל חלק את הכותרות שאפשר לקשר אליהן, ולכל נושא את הסעיפים והפרקים הממוספרים
// (בשביל linkReferences). מחזיר את העמוד של כל דוגמה "N.M".
export function indexHeadings(book, config) {
  const examplePages = new Map()
  for (const topic of book) {
    topic.sections = new Map() // "2.7" → { part, text }
    topic.chapterPages = new Map() // "8" → העמוד הראשון של הפרק
    for (const part of topic.parts) {
      part.headings = new Map() // טקסט כותרת בלי סימנים → הכותרת כמו שהיא
      part.own = new Set() // הכותרות כמו שהן, ל"ראו גם"
      const lines = [...part.lines]
      for (const { i, line, code } of scan(part.lines)) {
        if (code) continue
        const example = config.examples === "files" && fileExampleHeading(line)
        if (example) {
          examplePages.set(example[1], part)
          part.examples.set(example[1], exampleId(example[1]))
          continue
        }
        const h = line.match(/^#{2,6}\s+(.+?)\s*$/)
        if (!h) continue
        // כותרת זמנית ("## 3.2 חסר כותרת") לא מגיעה לאתר.
        if (h[1].replace(/^[\d.a-z]+\s+/, "") === "חסר כותרת") {
          lines[i] = ""
          continue
        }
        part.headings.set(normal(h[1]), h[1])
        part.own.add(h[1])
        const number = h[1].match(/^(\d+)\.(\d+)\s/)
        if (number) {
          topic.sections.set(`${number[1]}.${number[2]}`, { part, text: h[1] })
          // מספר הפרק של העמוד הוא המספר של הסעיף הממוספר הראשון שבו.
          part.chapterNumber ??= number[1]
        }
      }
      part.lines = lines
      if (part.chapterNumber && !topic.chapterPages.has(part.chapterNumber)) topic.chapterPages.set(part.chapterNumber, part)
    }
  }
  return examplePages
}

const isTableRow = (line) => /^\s*(>\s*)*\|/.test(line)

// "05 - Plugins" או "א - Maven/05 - Plugins": בלי תיקייה, קודם באותו נושא ואחר כך בכל
// הכספת (כמו ש-Obsidian מחפש קובץ לפי שמו).
function findPart(book, topic, target) {
  const [folder, file] = target.includes("/") ? target.split("/").map((s) => s.trim()) : [undefined, target]
  const within = (t) => t?.parts.find((p) => p.file === file)
  if (folder) return within(book.find((t) => t.folder === folder))
  return within(topic) ?? book.map(within).find(Boolean)
}

// [[#כותרת|טקסט]] מצביע לכותרת באותו חלק, ו-[[ב - נושא/09 - חלק#כותרת|טקסט]] (או בלי
// התיקייה) לחלק אחר. כל קישור מקבל את הכתובת של העמוד באתר ואת הכותרת כמו שהיא כתובה בו.
export function fixLinks(text, line, { book, topic, page, slugs, report }) {
  const inTable = isTableRow(line)
  return text.replace(/(!?)\[\[([^\]|#]*)(#[^\]|]+)?(\|[^\]]*)?\]\]/g, (all, embed, target, anchor, alias) => {
    if (embed) return all
    // בתוך טבלה ה-| שבתוך קישור נכתב \| , אחרת הוא מפצל את התא. ה-\ נתפס בסוף הכתובת
    // או העוגן שלפני ה-|.
    const bar = inTable || (alias && (anchor ?? target).endsWith("\\")) ? "\\|" : "|"
    const shown = alias?.slice(1)
    target = target.trim().replace(/\\$/, "")
    anchor = anchor?.slice(1).replace(/\\$/, "").trim()
    // כתובת של עמוד באתר ([[maven/05-plugins#…]], כמו בקבצי הדוגמאות) ועוגן של דוגמה
    // (#ex-1-5) כבר כתובים כמו באתר.
    if (target && slugs.has(target)) return all
    if (!target && anchor && /^ex-\d/.test(anchor)) return all

    let linked = page
    if (target) {
      linked = findPart(book, topic, target)
      if (!linked) {
        report.problems.push(`${page.slug}: קישור לחלק שלא קיים בכספת, ${all}`)
        return shown ?? anchor ?? target
      }
      if (!linked.published) {
        report.pending.add(`${linked.folder}/${linked.file}`)
        return shown ?? anchor ?? target
      }
    }
    if (!anchor || (linked.heading && normal(anchor) === normal(linked.heading))) {
      if (linked === page && !target) report.problems.push(`${page.slug}: קישור ריק, ${all}`)
      return `[[${linked.slug}${bar}${shown ?? linked.title}]]`
    }
    const where = linked === page ? "" : linked.slug
    if (/^ex-\d/.test(anchor)) return `[[${where}#${anchor}${bar}${shown ?? anchor}]]`
    const heading = linked.headings.get(normal(anchor))
    if (heading) return `[[${where}#${heading}${bar}${shown ?? anchor}]]`
    const example = anchor.match(/^דוגמה\s+(\d+(?:\.\d+)?)/)
    const id = example && linked.examples.get(example[1])
    if (id) return `[[${where}#${id}${bar}${shown ?? anchor}]]`
    // קישור שבור גם ב-Obsidian: נשאר רק הטקסט.
    report.problems.push(`${page.slug}: לא נמצאה הכותרת, ${all}`)
    return shown ?? anchor
  })
}

// הפניות בטקסט רגיל הופכות לקישורים (linkReferences ב-import.config.mjs). האות שלפני
// המילה (ב, ו, ש…) נכנסת לקישור.
//   "בפרק 8"      → העמוד הראשון של פרק 8, עם המספר שלו באתר.
//   "בסעיף 2.7"   → הכותרת של הסעיף. המספר נשאר כמו בכספת, והבנייה מתקנת אותו.
//   "בדוגמה 1.5"  → הדוגמה, בכל עמוד שהיא נמצאת.
const REFERENCE = new RegExp(
  String.raw`(?<![\p{L}\d])([ובלמשהכ]{0,3})(פרקים|פרק|סעיפים|סעיף|דוגמאות|דוגמה)\s+(\d+(?:\.\d+)?)(?!\d|\.\d)`,
  "gu",
)

export function linkReferences(text, line, context) {
  const bar = isTableRow(line) ? "\\|" : "|"
  // קישורים שכבר קיימים ([[…]] או [טקסט](כתובת)) לא נוגעים בהם.
  return text
    .split(/(\[\[[^\]]*\]\]|\[[^\]]*\]\([^)]*\))/)
    .map((piece, i) => (i % 2 ? piece : piece.replace(REFERENCE, (all, lead, word, number) => linkOne(all, word, number, bar, context))))
    .join("")
}

function linkOne(all, word, number, bar, { topic, page, examplePages, siteNumber, report }) {
  const where = (target) => (target === page ? "" : target.slug)
  // עמוד שעוד לא באתר: ההפניה נשארת טקסט, ותהפוך לקישור כשהעמוד יתפרסם.
  const live = (target) => {
    if (target.published) return true
    report.pending.add(`${target.folder}/${target.file}`)
    return false
  }
  if (word.startsWith("דוגמ")) {
    const target = examplePages.get(number)
    if (!target) {
      if (number.includes(".")) report.problems.push(`${page.slug}: הפניה לדוגמה שלא נמצאה, "${all}"`)
      return all
    }
    return live(target) ? `[[${where(target)}#${exampleId(number)}${bar}${all}]]` : all
  }
  if (number.includes(".")) {
    const found = topic.sections.get(number)
    if (!found) {
      report.problems.push(`${page.slug}: הפניה לסעיף שלא נמצא, "${all}"`)
      return all
    }
    return live(found.part) ? `[[${where(found.part)}#${found.text}${bar}${all}]]` : all
  }
  const target = topic.chapterPages.get(number)
  if (!target) {
    report.problems.push(`${page.slug}: הפניה לפרק שלא נמצא, "${all}"`)
    return all
  }
  if (target === page || !live(target)) return all
  return `[[${target.slug}${bar}${all.replace(new RegExp(`${number}$`), String(siteNumber.get(target.slug)))}]]`
}

// בעמוד זמני (placeholders) ובקישורי "ראו גם" (related) כותבים את העמוד בלי מספר החלק,
// "נושא/עמוד", כדי שהם לא ישתנו כשחלקים נוספים או זזים.
export const keyOf = (slug) => slug.replace(/\/\d+-/, "/") // "testing/30-mockito" → "testing/mockito"

export function resolveKeys(text, { page, byKey, report }) {
  return text.replace(/\[\[([a-z0-9-]+\/[a-z0-9-]+)(\|[^\]]*)?\]\]/g, (all, key, alias = "") => {
    const target = byKey.get(key)
    if (!target) {
      report.problems.push(`${page.slug}: קישור לעמוד שלא באתר, ${all}`)
      return alias ? alias.slice(1) : key
    }
    return `[[${target.slug}${alias || `|${target.title}`}]]`
  })
}

// "ראו גם" בסוף העמוד, לפי related ב-import.config.mjs.
export function relatedSection({ related, page, byKey, report }) {
  const links = related[keyOf(page.slug)]
  if (!links) {
    report.problems.push(`${page.slug}: אין קישורים ב-related`)
    return ""
  }
  const lines = links.map(([key, heading, text, why]) => {
    const target = byKey.get(key)
    if (!target) {
      report.problems.push(`${page.slug}: ראו גם לעמוד שלא קיים, ${key}`)
      return `- ${text}: ${why}`
    }
    if (heading && !target.own?.has(heading)) report.problems.push(`${page.slug}: ראו גם לכותרת שלא קיימת, ${key}#${heading}`)
    return `- [[${target.slug}${heading ? `#${heading}` : ""}|${text}]]: ${why}`
  })
  return `\n\n## ראו גם\n\n${lines.join("\n")}`
}
