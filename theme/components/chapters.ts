// פרקי המדריך, לפי סדר הקריאה, והקבוצות שהם מחולקים אליהן.
//
// הסדר הוא סדר שמות הקבצים (01, 02, … 10, 11): שם הקובץ קובע את הסדר בלבד. כשהעמודים
// בתיקיות ("נושא/12-שם"), מסדרים לפי שם הקובץ, בלי התיקייה, וכך מספר שלא מתחיל מחדש
// בכל תיקייה קובע את הסדר בין התיקיות. עמודים עם אותו שם קובץ מסודרים לפי הכתובת המלאה.
// המספר שמוצג ליד פרק הוא המקום שלו בכל האתר, ברצף מ-01 ועד הפרק האחרון: הוא
// לא מתחיל מחדש בכל קבוצה. הקבוצה של פרק נכתבת בראש הקובץ שלו, בשדה group:
//
//   ---
//   title: התקנה והרצה
//   group: צעדים ראשונים
//   description: משפט אחד על מה שיש בפרק.
//   ---
//
// הקבוצות מופיעות לפי הפרק הראשון בכל אחת. פרק בלי group נכנס לקבוצה "עוד".
// אתר שאף פרק בו לא כתב group מקבל רשימה אחת, בלי כותרות.
//
// אותו מספר מופיע גם בכותרות הסעיפים שבתוך הפרק ("8.1", "8.2"…):
// theme/transforms/chapterNumbers.ts מחליף בזמן הבנייה את המספר הראשון של כל
// כותרת ממוספרת, ואת הקישורים אליה, במספר הפרק. הוא מסדר את הפרקים עם
// groupChapters שכאן, כך ששני המקומות תמיד מסכימים.
//
// כל מה שמציג מספר פרק לוקח אותו מ-chapterGroups או מ-findChapter, לא מ-chapterList.

import type { QuartzPluginData } from "../../quartz/plugins/vfile"

export interface Chapter {
  slug: string
  title: string
  description?: string
  /** המקום בכל האתר: "01", "02", … נקבע רק ב-groupChapters. */
  number?: string
  group?: string
}

export interface ChapterGroup {
  id: string
  /** undefined לרשימה היחידה של אתר בלי קבוצות. */
  title?: string
  chapters: Chapter[]
}

const OTHER = "עוד"

/** לא עמוד הבית, עמודי תיקיות, עמודי תגיות או עמוד 404. */
export const isChapterSlug = (slug: string) =>
  slug !== "" && slug !== "index" && slug !== "404" && !slug.endsWith("/index") && !slug.startsWith("tags/")

export function chapterList(allFiles: QuartzPluginData[]): Chapter[] {
  return allFiles
    .filter((file) => isChapterSlug(file.slug ?? ""))
    .filter((file) => file.frontmatter?.unlisted !== true)
    .map((file) => {
      const slug = file.slug as string
      const name = slug.split("/").pop() ?? slug
      const group = file.frontmatter?.group
      return {
        slug,
        title: String(file.frontmatter?.title ?? name),
        description: (file.frontmatter?.description as string | undefined) ?? file.description,
        group: typeof group === "string" && group.trim() ? group.trim() : undefined,
      }
    })
}

/**
 * מסדר פרקים לפי שם הקובץ, מחלק לקבוצות וממספר ברצף לפי סדר הקריאה.
 * theme/transforms/chapterNumbers.ts קורא לה עם הפרקים שהוא מוצא בתיקיית התוכן.
 */
export function groupChapters<T extends Chapter>(list: T[]): ChapterGroup[] {
  const compare = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true, sensitivity: "base" })
  const fileName = (slug: string) => slug.split("/").pop() ?? slug
  const chapters = [...list].sort((a, b) => compare(fileName(a.slug), fileName(b.slug)) || compare(a.slug, b.slug))

  let groups: ChapterGroup[]
  if (!chapters.some((chapter) => chapter.group)) {
    groups = [{ id: "all", chapters }]
  } else {
    const byTitle = new Map<string, ChapterGroup>()
    for (const chapter of chapters) {
      const title = chapter.group ?? OTHER
      if (!byTitle.has(title)) byTitle.set(title, { id: `g${byTitle.size + 1}`, title, chapters: [] })
      byTitle.get(title)!.chapters.push(chapter)
    }
    // "עוד" תמיד בסוף.
    groups = [...byTitle.values()].sort((a, b) => Number(a.title === OTHER) - Number(b.title === OTHER))
  }

  // מספור רציף לפי סדר הקריאה: הקבוצות לפי הסדר, והפרקים בכל קבוצה לפי הסדר.
  let n = 0
  return groups.map((group) => ({
    ...group,
    chapters: group.chapters.map((chapter) => ({ ...chapter, number: String(++n).padStart(2, "0") })),
  }))
}

export function chapterGroups(allFiles: QuartzPluginData[]): ChapterGroup[] {
  return groupChapters(chapterList(allFiles))
}

/** הפרק של העמוד, עם המספר שלו; undefined לעמוד שאינו פרק. */
export function findChapter(allFiles: QuartzPluginData[], slug: string): Chapter | undefined {
  return chapterGroups(allFiles)
    .flatMap((group) => group.chapters)
    .find((chapter) => chapter.slug === slug)
}

/** הפרק הקודם והבא לפי סדר הקריאה. */
export function neighbours(allFiles: QuartzPluginData[], slug: string) {
  const chapters = chapterGroups(allFiles).flatMap((group) => group.chapters)
  const index = chapters.findIndex((chapter) => chapter.slug === slug)
  if (index === -1) return { previous: undefined, next: undefined }
  return { previous: chapters[index - 1], next: chapters[index + 1] }
}
