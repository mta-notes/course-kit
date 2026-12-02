// "ללמוד עם AI": כפתור לכל עוזר AI, שפותח אותו בלשונית חדשה עם בקשה מוכנה על
// הפרק: לקרוא את הקישור, להסביר בעברית ולענות רק לפיו. רק בפרקים (לא בעמוד הבית
// או ב-404). theme/site.ts מציב את הרכיב פעמיים, כמו את PageActions.tsx:
//   - "rail": בעמודה הצדדית, בקבוצה משלה מתחת ל"העמוד הזה".
//   - "end": מתחת למאמר, ברוחבים שבהם העמודה הצדדית מוסתרת.
//
// ChatGPT, ‏Claude ו-Perplexity מקבלים את הבקשה בפרמטר q בכתובת (יש שרק ממלאים את
// תיבת ההודעה, ויש ששולחים מיד). ל-Gemini אין פרמטר כזה, ולכן בלחיצה הבקשה מועתקת
// ללוח, ונשאר להדביק אותה שם. הפרמטרים לא מתועדים רשמית: אם שירות מפסיק לקבל את
// הבקשה, מתקנים כאן.
//
// בלי לוגואים ואייקונים: רק שמות השירותים. העיצוב ב-custom.scss ("ללמוד עם AI").

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"
import { pageUrl } from "../discovery"
import { isChapterSlug } from "./chapters"
import { WRITE_CLIPBOARD } from "./clipboard"

interface Options {
  /** שם הקורס, כמו ב-course.ts. */
  course: string
  /** הכתובת של האתר בלי https://. */
  baseUrl: string
  place: "rail" | "end"
}

// הבקשה שנשלחת. כל הכתובת המקודדת צריכה להישאר קצרה (בערך עד 2000 תווים).
const prompt = (course: string, url: string) =>
  [
    `תקרא בבקשה את הפרק הזה מהערות הקורס "${course}":`,
    url,
    "אחר כך תסביר לי אותו בעברית ותענה על שאלות רק לפיו. אם לא הצלחת לפתוח את הקישור, תגיד ואל תנחש.",
  ].join("\n")

const PREFILL = [
  { name: "ChatGPT", url: "https://chatgpt.com/?q=" },
  { name: "Claude", url: "https://claude.ai/new?q=" },
  { name: "Perplexity", url: "https://www.perplexity.ai/search?q=" },
]
const GEMINI = "https://gemini.google.com/app"

export default ((opts: Options) => {
  const AskAI: QuartzComponent = ({ fileData }: QuartzComponentProps) => {
    const slug = String(fileData.slug ?? "")
    if (!fileData.relativePath || !isChapterSlug(slug)) return null
    const text = prompt(opts.course, pageUrl(opts.baseUrl, slug))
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
