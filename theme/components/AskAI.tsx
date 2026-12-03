// "ללמוד עם AI": כפתור לכל עוזר AI, שפותח אותו בלשונית חדשה עם בקשה מוכנה על
// הפרק: לקרוא את הקישור, להסביר בעברית ולענות רק לפיו. רק בפרקים (לא בעמוד הבית
// או ב-404). theme/site.ts מציב את הרכיב פעמיים, כמו את PageActions.tsx:
//   - "rail": בעמודה הצדדית, בקבוצה משלה מתחת ל"העמוד הזה".
//   - "end": מתחת למאמר, ברוחבים שבהם העמודה הצדדית מוסתרת.
//
// בבקשה יש גם קישור לקובץ ה-Markdown של הפרק ב-GitHub (הריפו של הקורס ציבורי),
// למקרה שהעמוד לא נפתח לעוזר או נחתך: הקובץ קטן בהרבה מהעמוד, והנוסחאות בו הן
// ה-LaTeX עצמו. מספרי הסעיפים בקובץ עשויים להיות אחרים מאלה שבאתר
// (theme/transforms/chapterNumbers.ts), ולכן הבקשה אומרת את זה ונותנת את מספר הפרק.
//
// ChatGPT, ‏Claude ו-Perplexity מקבלים את הבקשה בפרמטר q בכתובת (יש שרק ממלאים את
// תיבת ההודעה, ויש ששולחים מיד). ל-Gemini אין פרמטר כזה, ולכן בלחיצה הבקשה מועתקת
// ללוח, ונשאר להדביק אותה שם. הפרמטרים לא מתועדים רשמית: אם שירות מפסיק לקבל את
// הבקשה, מתקנים כאן.
//
// בלי לוגואים ואייקונים: רק שמות השירותים. העיצוב ב-custom.scss ("ללמוד עם AI").

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"
import { pageUrl } from "../discovery"
import { findChapter, isChapterSlug } from "./chapters"
import { WRITE_CLIPBOARD } from "./clipboard"
import { keepHebrew, repoFile } from "./source"

interface Options {
  /** שם הקורס, כמו ב-course.ts. */
  course: string
  /** הכתובת של האתר בלי https://. */
  baseUrl: string
  /** הריפו, הענף ותיקיית העמודים, כמו ב-course.ts: לקישור לקובץ המקור. */
  repository: string
  branch: string
  contentDir: string
  place: "rail" | "end"
}

interface Request {
  course: string
  /** מספר הפרק באתר; חסר בעמוד unlisted. */
  chapter?: number
  /** האם יש בעמוד סעיפים ממוספרים ("16.1"). */
  numbered: boolean
  page: string
  source: string
}

// הבקשה שנשלחת. כל הכתובת המקודדת צריכה להישאר קצרה (בערך עד 2000 תווים), וכל אות
// בעברית תופסת בה 6.
function prompt({ course, chapter, numbered, page, source }: Request) {
  const numbering = chapter && numbered ? ` (שם הסעיפים עשויים להיות ממוספרים אחרת; באתר הם ${chapter}.1, ${chapter}.2...)` : ""
  return [
    `תקרא בבקשה את ${chapter ? `פרק ${chapter}` : "הפרק הזה"} מהערות הקורס "${course}":`,
    page,
    `אם העמוד לא נפתח או נחתך, תקרא את קובץ המקור${numbering}:`,
    source,
    "אחר כך תסביר לי אותו בעברית ותענה על שאלות רק לפיו. אם לא הצלחת לקרוא, תגיד ואל תנחש.",
  ].join("\n")
}

const PREFILL = [
  { name: "ChatGPT", url: "https://chatgpt.com/?q=" },
  { name: "Claude", url: "https://claude.ai/new?q=" },
  { name: "Perplexity", url: "https://www.perplexity.ai/search?q=" },
]
const GEMINI = "https://gemini.google.com/app"

export default ((opts: Options) => {
  const AskAI: QuartzComponent = ({ fileData, allFiles }: QuartzComponentProps) => {
    const slug = String(fileData.slug ?? "")
    // שמות הקבצים בכספת בעברית. הבקשה כולה מקודדת בהמשך, וקידוד כפול היה מאריך אותה מדי.
    const file = repoFile(fileData, opts.contentDir, keepHebrew)
    if (!file || !isChapterSlug(slug)) return null
    const number = findChapter(allFiles, slug)?.number
    const text = prompt({
      course: opts.course,
      chapter: number ? Number(number) : undefined,
      // נקבע ב-theme/transforms/chapterNumbers.ts.
      numbered: fileData.numberedSections === true,
      page: pageUrl(opts.baseUrl, slug),
      source: `https://raw.githubusercontent.com/${opts.repository}/${opts.branch}/${file}`,
    })
    const titleId = `hd-ai-title-${opts.place}`

    return (
      <aside class={`hd-ai hd-ai-${opts.place}`} aria-labelledby={titleId}>
        <h3 id={titleId}>ללמוד עם AI</h3>
        <div class="hd-ai-services">
          {PREFILL.map((service) => (
            <a href={service.url + encodeURIComponent(text)} target="_blank" rel="noopener noreferrer">
              {service.name}
            </a>
          ))}
          <a href={GEMINI} target="_blank" rel="noopener noreferrer" data-ai-prompt={text}>
            Gemini
          </a>
        </div>
        <p class="hd-ai-note" role="status">
          ב-Gemini הפרומפט מועתק, ונשאר להדביק.
        </p>
      </aside>
    )
  }

  AskAI.afterDOMLoaded = `
if (!window.__hdAskAI) {
  window.__hdAskAI = true

  ${WRITE_CLIPBOARD}

  function copyPrompt(event) {
    // לחיצת גלגלת (לשונית חדשה) מגיעה כ-auxclick; לחיצה ימנית לא פותחת כלום.
    if (event.type === "auxclick" && event.button !== 1) return
    const link = event.target instanceof Element && event.target.closest("a[data-ai-prompt]")
    if (!link) return
    const note = link.closest(".hd-ai").querySelector(".hd-ai-note")
    // ההעתקה מתחילה בתוך הלחיצה עצמה, לפני שהלשונית החדשה לוקחת את המיקוד.
    write(link.dataset.aiPrompt).then((ok) => {
      note.textContent = ok ? "הפרומפט הועתק. נשאר להדביק אותו ב-Gemini." : "לא הצלחתי להעתיק את הפרומפט."
      note.toggleAttribute("data-failed", !ok)
    })
  }

  document.addEventListener("click", copyPrompt)
  document.addEventListener("auxclick", copyPrompt)
}
`
  return AskAI
}) satisfies QuartzComponentConstructor<Options>
