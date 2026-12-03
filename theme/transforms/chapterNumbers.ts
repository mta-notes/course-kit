// מספור רציף של סעיפים: בכל כותרת ממוספרת ("## 2.1 מסלולים") המספר הראשון
// מוחלף בזמן הבנייה במספר הפרק באתר, שרץ ברצף על כל הקורס
// (theme/components/chapters.ts). בעמוד שהוא הפרק השמיני, "2.1" הופך ל-"8.1".
//
// הקבצים עצמם לא משתנים: הם יכולים להמשיך להיות ממוספרים לפי הנושא או ההרצאה
// בכספת (כל נושא מתחיל מ-1.1), וסקריפט הייבוא יכול לכתוב אותם מחדש מתי שרוצים.
// מספר שכבר נכון נשאר כמו שהוא, ופרק חדש באמצע הקורס מזיז את כל מה שאחריו לבד.
//
// מה מתעדכן, כדי שהכול יישאר נכון ותקין:
//   - הכותרות עצמן (ומהן תוכן העניינים והעוגנים: #21-מסלולים → #81-מסלולים);
//   - קישורים לכותרות, בעמוד ובין עמודים: [[#2.1 מסלולים]], [[03-graph/02-paths#2.1 מסלולים]];
//   - המספר בטקסט של קישור כזה: [[#2.4 …|בפרק 2.4]] → "בפרק 8.4";
//   - הפניות בטקסט רגיל, "בפרק 3.7" או "סעיף 2.1", כשברור לאיזה פרק הן מתכוונות:
//     בלי הקשר, זה הנושא של העמוד; עם "נושא N" או "קובץ N" ממש לידן (וגם "בקובץ
//     הראשון", "בקובץ הקודם", "בקובץ הבא"), זה הנושא ה-N. הפניה שלא ברור למה היא
//     מתכוונת (נושא שעוד לא באתר, מילה אחרת לידה) נשארת כמו שהיא.
//
// פרק שהמשיך באמצע פרק בכספת (פרק ארוך שסקריפט הייבוא פיצל לשני עמודים) מתחיל
// בכותרת כמו "5.5". כאן הוא פרק בפני עצמו, ולכן הסעיפים שלו מתחילים מחדש:
// "5.5, 5.6, 5.7" הופכים ל-"N.1, N.2, N.3".
//
// רק מספרים עם נקודה (2.1, 1.2.3) נחשבים מספרי סעיפים. "פרק 3" או "סעיף 2" לבד
// לא משתנים: ב-Markdown "סעיף 2" הוא לרוב פריט ברשימה.
//
// מספר יכול להסתיים באות לטינית אחת, לסעיף שחולק לחלקים ("3.3a", "3.3b"): האות
// נשארת, והמספר הראשון מוחלף כרגיל ("13.3a"). הפניה לסעיף בלי האות ("בפרק 3.3")
// מתעדכנת גם היא, כל עוד אין בנושא סעיף שהוא באמת "3.3".

import { readFileSync, statSync } from "node:fs"
import matter from "gray-matter"
import { SKIP, visit } from "unist-util-visit"
import type { Root } from "mdast"
import type { QuartzTransformerPluginInstance } from "../../quartz/plugins/types"
import type { BuildCtx } from "../../quartz/util/ctx"
import { joinSegments, slugifyFilePath, type FilePath } from "../../quartz/util/path"
import { groupChapters, isChapterSlug, type Chapter } from "../components/chapters"

interface Entry {
  slug: string
  /** המקום של הקבוצה (הנושא) באתר, מ-1. */
  group: number
  /** מספר הפרק באתר, מ-1. */
  number: number
  /** כמה להוריד מהמספר השני של כל סעיף (5.5 → N.1: 4). */
  offset: number
  /** מספרי הסעיפים כפי שהם כתובים בקובץ, לפי הסדר. */
  sections: string[]
}

interface Index {
  bySlug: Map<string, Entry>
  /** לכל נושא: מספר סעיף כפי שהוא כתוב → המספר החדש; null כשהוא מופיע ביותר מעמוד אחד. */
  byGroup: Map<number, Map<string, string | null>>
}

// "2.1", "1.2.3" (לפחות נקודה אחת), ואולי אות אחת בסוף: "3.3a".
const NUMBER = String.raw`\d+(?:\.\d+)+[a-z]?`
// מה שאסור שיבוא מיד אחרי מספר שלם: עוד ספרה, אות ("3.3" בתוך "3.3a") או עוד חלק.
const NUMBER_END = String.raw`(?![\da-z]|\.\d)`
const LETTER_SUFFIX = /[a-z]$/
const HEADING_LINE = new RegExp(String.raw`^ {0,3}#{1,6}[ \t]+(${NUMBER})\.?(?=\s|$)`)
const LEADING_NUMBER = new RegExp(String.raw`^(\s*)(${NUMBER})(?=\.?(?:\s|$))`)
const FENCE = /^ {0,3}(`{3,}|~{3,})/

function sectionsOf(source: string): string[] {
  const sections: string[] = []
  let fence: string | undefined
  for (const line of source.split("\n")) {
    const marker = line.match(FENCE)?.[1]
    if (marker) {
      if (!fence) fence = marker[0].repeat(3)
      else if (marker.startsWith(fence)) fence = undefined
      continue
    }
    if (fence) continue
    const number = line.match(HEADING_LINE)?.[1]
    if (number) sections.push(number)
  }
  return sections
}

/** המספר החדש של סעיף בעמוד: הראשון הוא מספר הפרק, השני מוזז ב-offset, השאר (וגם אות בסוף) כמו שהם. */
function renumber(entry: Entry, old: string): string {
  const [, minor, ...rest] = old.split(".")
  const letter = minor.match(LETTER_SUFFIX)?.[0] ?? ""
  const digits = Number(minor.slice(0, minor.length - letter.length))
  const shifted = digits - entry.offset
  return [String(entry.number), String(shifted >= 0 ? shifted : digits) + letter, ...rest].join(".")
}

function isDraft(data: Record<string, unknown>) {
  return data.draft === true || data.draft === "true"
}

let cached: { key: string; index: Index } | undefined

/** כל הפרקים באתר, מהקבצים שבתיקיית התוכן. נבנה מחדש רק כשקובץ נוסף, נמחק או השתנה. */
function indexOf(ctx: BuildCtx): Index {
  const files = (ctx.allFiles ?? []).filter((file) => file.endsWith(".md"))
  const paths = files.map((file) => joinSegments(ctx.argv.directory, file) as FilePath)
  const key = paths
    .map((path) => {
      try {
        return `${path}:${statSync(path).mtimeMs}`
      } catch {
        return path
      }
    })
    .join("|")
  if (cached?.key === key) return cached.index

  const chapters: (Chapter & { sections: string[] })[] = []
  files.forEach((file, i) => {
    const slug = slugifyFilePath(file as FilePath) as string
    if (!isChapterSlug(slug)) return
    let source: string
    try {
      source = readFileSync(paths[i], "utf8")
    } catch {
      return
    }
    const { data, content } = matter(source)
    if (isDraft(data) || data.unlisted === true) return
    const group = typeof data.group === "string" && data.group.trim() ? data.group.trim() : undefined
    chapters.push({ slug, title: String(data.title ?? slug), group, sections: sectionsOf(content) })
  })

  const index: Index = { bySlug: new Map(), byGroup: new Map() }
  groupChapters(chapters).forEach((group, g) => {
    const table = new Map<string, string | null>()
    index.byGroup.set(g + 1, table)
    // "3.3" של סעיף שחולק ל-"3.3a", "3.3b"; null כשהוא בא מיותר מעמוד אחד.
    const stems = new Map<string, string | null>()
    for (const chapter of group.chapters) {
      const sections = (chapter as (typeof chapters)[number]).sections
      const first = parseInt(sections[0]?.split(".")[1] ?? "1", 10)
      const entry: Entry = {
        slug: chapter.slug,
        group: g + 1,
        number: Number(chapter.number),
        offset: first > 1 ? first - 1 : 0,
        sections,
      }
      index.bySlug.set(chapter.slug, entry)
      for (const old of sections) {
        table.set(old, table.has(old) ? null : renumber(entry, old))
        const stem = old.replace(LETTER_SUFFIX, "")
        if (stem === old) continue
        const fresh = renumber(entry, stem)
        stems.set(stem, stems.has(stem) && stems.get(stem) !== fresh ? null : fresh)
      }
    }
    for (const [stem, fresh] of stems) if (!table.has(stem)) table.set(stem, fresh)
  })
  cached = { key, index }
  return index
}

/** העמוד שקישור מצביע אליו: נתיב מלא, או (כמו ב-Obsidian) רק סוף הנתיב. */
function resolve(index: Index, current: Entry | undefined, path: string): Entry | undefined {
  const target = path.trim().replace(/\\/g, "/").replace(/\.md$/i, "").replace(/^(\.\/|\/)+/, "")
  if (target === "") return current
  const slug = slugifyFilePath(`${target}.md` as FilePath) as string
  const exact = index.bySlug.get(slug)
  if (exact) return exact
  const name = slug.split("/").filter((part) => part !== "..").join("/")
  const matches = [...index.bySlug.values()].filter((entry) => entry.slug === name || entry.slug.endsWith(`/${name}`))
  return matches.length === 1 ? matches[0] : undefined
}

// מספר כמילה שלמה: לא חלק ממספר ארוך יותר ("2.1" לא בתוך "12.1", "2.10" או "2.1a").
const exactly = (number: string) =>
  new RegExp(String.raw`(?<![\d.])${number.replace(/\./g, "\\.")}${NUMBER_END}`, "g")

// "בפרק 3.7", "מפרק 2.3", "ובסעיף 1.4", "פרקים 2.1", "בפרק 3.3a".
const PROSE = new RegExp(String.raw`(?<![\p{L}\d])([ובלמשהכ]{0,3}(?:פרקים|פרק|סעיפים|סעיף)\s+)(${NUMBER})${NUMBER_END}`, "gu")
const GROUP_NUMBER = /(?:קובץ|נושא)\s+(?:מספר\s+)?(\d+)/u
const NOT_LETTER = String.raw`(?![\p{L}])`
const FIRST_FILE = new RegExp(String.raw`קובץ\s+ה?ראשון${NOT_LETTER}`, "u")
const PREVIOUS_FILE = new RegExp(String.raw`קובץ\s+ה?קודם${NOT_LETTER}`, "u")
const NEXT_FILE = new RegExp(String.raw`קובץ\s+ה?בא${NOT_LETTER}`, "u")
const OTHER_CONTEXT = /קובץ|נושא|הרצאה/u

/** לאיזה נושא הפניה בטקסט מתכוונת, לפי מה שכתוב ממש לפניה או אחריה. null: לא ברור. */
function contextGroup(text: string, current: number): number | null | undefined {
  if (GROUP_NUMBER.test(text)) return Number(text.match(GROUP_NUMBER)![1])
  if (FIRST_FILE.test(text)) return 1
  if (PREVIOUS_FILE.test(text)) return current - 1
  if (NEXT_FILE.test(text)) return current + 1
  if (OTHER_CONTEXT.test(text)) return null
  return undefined
}

function renumberProse(index: Index, current: Entry, text: string): string {
  return text.replace(PROSE, (match, lead: string, old: string, offset: number) => {
    const before = text.slice(Math.max(0, offset - 25), offset)
    const after = text.slice(offset + match.length, offset + match.length + 20)
    const fromBefore = contextGroup(before, current.group)
    const group = fromBefore !== undefined ? fromBefore : contextGroup(after, current.group)
    if (group === null) return match
    const replacement = index.byGroup.get(group ?? current.group)?.get(old)
    return replacement ? lead + replacement : match
  })
}

interface WikilinkNode {
  type: "wikilink"
  path?: string
  heading?: string
  alias?: string
  value?: string
}

export const ChapterNumbers = (): QuartzTransformerPluginInstance => ({
  name: "HebrewChapterNumbers",
  markdownPlugins(ctx) {
    return [
      () => (tree: Root, file) => {
        const index = indexOf(ctx)
        const current = index.bySlug.get(String(file.data.slug ?? ""))
        // ל-components/AskAI.tsx. תוכן העניינים לא מספיק לזה: בעמוד עם כותרת אחת אין כזה.
        file.data.numberedSections = Boolean(current?.sections.length)

        visit(tree, (node) => {
          switch (node.type) {
            case "code":
            case "inlineCode":
            case "html":
            case "link":
            case "linkReference":
              return SKIP

            case "heading": {
              const first = node.children[0]
              if (current && first?.type === "text") {
                first.value = first.value.replace(LEADING_NUMBER, (_, space: string, old: string) => space + renumber(current, old))
              }
              return
            }

            case "text":
              if (current) node.value = renumberProse(index, current, node.value)
              return

            default: {
              if ((node.type as string) !== "wikilink") return
              const link = node as unknown as WikilinkNode
              const heading = link.heading?.match(LEADING_NUMBER)
              const target = heading && resolve(index, current, link.path ?? "")
              if (!heading || !target) return SKIP
              const old = heading[2]
              const fresh = renumber(target, old)
              if (fresh === old) return SKIP
              link.heading = link.heading!.replace(LEADING_NUMBER, (_, space: string) => space + fresh)
              if (link.alias) link.alias = link.alias.replace(exactly(old), fresh)
              if (link.value) link.value = link.value.replace(exactly(old), fresh)
              return SKIP
            }
          }
        })
      },
    ]
  },
})
