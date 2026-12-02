// מה שעוזר למנועי חיפוש ולסוכני AI להבין את האתר. לא משנה כלום במה שהגולש רואה.
// theme/site.ts מוסיף את שני התוספים שכאן לכל אתר קורס.
//
//   - <link rel="canonical">: הכתובת הרשמית של כל עמוד, אותה כתובת כמו במפת האתר
//     (GitHub Pages מגיש כל עמוד גם עם .html וגם בלי).
//   - JSON-LD לפי schema.org: עמוד הבית הוא Course, וכל פרק הוא Article ו-
//     LearningResource ששייך לקורס, עם BreadcrumbList. לא כותבים מחבר או מוסד:
//     הבנייה לא יודעת אותם, ולא ממציאים.
//   - llms.txt בשורש האתר של הקורס: שם, תיאור ורשימת הפרקים לפי נושאים, במבנה
//     שמציע https://llmstxt.org. השם, התיאור (hero.lead) והכתובת באים מ-course.ts.

import { write } from "../quartz/plugins/emitters/helpers"
import type { QuartzEmitterPluginInstance, QuartzTransformerPluginInstance } from "../quartz/plugins/types"
import type { QuartzPluginData } from "../quartz/plugins/vfile"
import { unescapeHTML } from "../quartz/util/escape"
import { joinSegments, simplifySlug, type FullSlug } from "../quartz/util/path"
import { chapterList, groupChapters, isChapterSlug } from "./components/chapters"

export interface CourseInfo {
  name: string
  description: string
  /** כמו ב-course.ts: בלי https://. */
  baseUrl: string
}

/** הכתובת הרשמית של עמוד: ל-canonical, ל-llms.txt ולבקשה שב-components/AskAI.tsx. */
export const pageUrl = (baseUrl: string, slug: string) =>
  `https://${joinSegments(baseUrl, encodeURI(simplifySlug(slug as FullSlug)))}`

// אותו תיאור ש-Quartz כותב ב-<meta name="description">.
function describe(page: QuartzPluginData) {
  const authored = page.frontmatter?.socialDescription ?? page.frontmatter?.description
  return String(authored ?? unescapeHTML(String(page.description ?? "").trim()))
}

// ---------------------------------------------------------------- <head>

function structuredData(course: CourseInfo, page: QuartzPluginData) {
  const slug = page.slug ?? ""
  const home = pageUrl(course.baseUrl, "index")
  const courseNode = {
    "@type": "Course",
    name: course.name,
    description: course.description,
    url: home,
    inLanguage: "he",
  }
  if (slug === "index") return { "@context": "https://schema.org", ...courseNode, isAccessibleForFree: true }
  if (!isChapterSlug(slug) || page.frontmatter?.unlisted === true) return undefined

  const url = pageUrl(course.baseUrl, slug)
  const title = String(page.frontmatter?.title ?? slug)
  const group = page.frontmatter?.group
  const modified = (page.dates as { modified?: Date } | undefined)?.modified
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Article", "LearningResource"],
        headline: title,
        description: describe(page),
        url,
        mainEntityOfPage: url,
        inLanguage: "he",
        dateModified: modified?.toISOString(),
        articleSection: typeof group === "string" ? group.trim() : undefined,
        isAccessibleForFree: true,
        isPartOf: courseNode,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: course.name, item: home },
          { "@type": "ListItem", position: 2, name: title, item: url },
        ],
      },
    ],
  }
}

/** canonical ו-JSON-LD ב-<head> של כל עמוד, חוץ מעמוד 404 (הוא מוגש בכל כתובת חסרה). */
export const DiscoveryHead = (course: CourseInfo): QuartzTransformerPluginInstance => ({
  name: "DiscoveryHead",
  externalResources() {
    return {
      additionalHead: [
        (page: QuartzPluginData) =>
          page.slug === "404" ? <></> : <link rel="canonical" href={pageUrl(course.baseUrl, page.slug ?? "index")} />,
        (page: QuartzPluginData) => {
          const data = structuredData(course, page)
          if (!data) return <></>
          // "<" בתוך כותרת או תיאור לא יכול לסגור את תגית הסקריפט.
          const json = JSON.stringify(data).replace(/</g, "\\u003c")
          return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
        },
      ],
    }
  },
})

// ---------------------------------------------------------------- llms.txt

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim()
const linkText = (text: string) => oneLine(text).replace(/[[\]]/g, "\\$&")

function llmsTxt(course: CourseInfo, pages: QuartzPluginData[]) {
  const bySlug = new Map(pages.map((page) => [String(page.slug), page]))
  const lines = [
    `# ${oneLine(course.name)}`,
    "",
    `> ${oneLine(course.description)}`,
    "",
    "הערות הקורס, בעברית. כל קישור הוא פרק, והפרקים ממוספרים לפי סדר הקריאה.",
  ]
  for (const group of groupChapters(chapterList(pages))) {
    lines.push("", `## ${group.title ?? "פרקים"}`, "")
    for (const chapter of group.chapters) {
      // רק תיאור שנכתב בראש הקובץ: התיאור האוטומטי הוא תחילת הטקסט, קטוע.
      const description = bySlug.get(chapter.slug)?.frontmatter?.description
      const note = typeof description === "string" ? `: ${oneLine(description)}` : ""
      lines.push(`- [${chapter.number}. ${linkText(chapter.title)}](${pageUrl(course.baseUrl, chapter.slug)})${note}`)
    }
  }
  return lines.join("\n") + "\n"
}

export const LlmsTxt = (course: CourseInfo): QuartzEmitterPluginInstance => ({
  name: "LlmsTxt",
  async emit(ctx, content) {
    const pages = content.map(([, file]) => file.data as QuartzPluginData).filter((page) => page.unlisted !== true)
    return [await write({ ctx, slug: "llms" as FullSlug, ext: ".txt", content: llmsTxt(course, pages) })]
  },
})
