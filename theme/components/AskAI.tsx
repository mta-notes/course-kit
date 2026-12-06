// "ללמוד עם AI": שורה אחת, כמו "לדווח על טעות", שפותחת חלון באמצע המסך. בחלון
// בוחרים עוזר AI, והוא נפתח בלשונית חדשה עם בקשה מוכנה על הפרק: לקרוא את הקישור,
// להסביר בעברית ולענות רק לפיו. רק בפרקים (לא בעמוד הבית או ב-404).
//
// "לזכור את הבחירה שלי" בחלון מסומן מראש, ושומר את העוזר בדפדפן (localStorage,
// hd-ai-service). מאז השורה נקראת "ללמוד עם <שם העוזר>" ופותחת אותו ישר, בלי החלון,
// ולידה "להחליף" פותח את החלון שוב. ביטול הסימון שוכח את הבחירה. את אותה בחירה אפשר
// לשנות גם בהגדרות האתר (SiteSettings.tsx), והשורה מתעדכנת מיד (האירוע hd-ai-service).
//
// theme/site.ts מציב את הרכיב פעמיים, כמו את PageActions.tsx:
//   - "rail": בעמודה הצדדית, מיד מתחת ל"לדווח על טעות" ו"לערוך את העמוד".
//   - "end": מתחת למאמר, ברוחבים שבהם העמודה הצדדית מוסתרת.
// לכל אחד חלון משלו, כי חלון שנמצא בתוך אלמנט מוסתר (display: none) לא נפתח.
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
// בלי לוגואים: רק שמות השירותים. העיצוב ב-custom.scss ("ללמוד עם AI").

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"
import { pageUrl } from "../discovery"
import { findChapter, isChapterSlug } from "./chapters"
import { WRITE_CLIPBOARD } from "./clipboard"
import { Dialog } from "./Dialog"
import { Icon } from "./icons"
import { SHOW_TOAST } from "./toast"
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

/** איפה הבחירה נשמרת בדפדפן, והאירוע שאומר שהיא השתנתה (גם SiteSettings.tsx משתמש בהם). */
export const AI_KEY = "hd-ai-service"
export const AI_EVENT = "hd-ai-service"

export const SERVICES: { name: string; url: string; copy?: boolean }[] = [
  { name: "ChatGPT", url: "https://chatgpt.com/?q=" },
  { name: "Claude", url: "https://claude.ai/new?q=" },
  { name: "Perplexity", url: "https://www.perplexity.ai/search?q=" },
  { name: "Gemini", url: "https://gemini.google.com/app", copy: true },
]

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
      <aside class={`hd-ai hd-ai-${opts.place}`} aria-label="ללמוד עם AI">
        <button type="button" class="hd-ai-open" aria-haspopup="dialog">
          <Icon name="messages" />
          <span>
            <span class="hd-trim">ללמוד עם </span>
            <span class="hd-ai-name">AI</span>
          </span>
        </button>
        <button type="button" class="hd-ai-change" hidden>
          להחליף
        </button>
        <Dialog id={titleId} class="hd-ai-dialog" title="ללמוד עם AI">
          <p class="hd-dialog-lead">
            העוזר נפתח בלשונית חדשה עם בקשה מוכנה: לקרוא את {number ? `פרק ${Number(number)}` : "הפרק"}, להסביר אותו
            בעברית ולענות רק לפיו.
          </p>
          <div class="hd-ai-services">
            {SERVICES.map((service) => (
              <a
                href={service.copy ? service.url : service.url + encodeURIComponent(text)}
                target="_blank"
                rel="noopener noreferrer"
                data-ai-service={service.name}
                data-ai-prompt={service.copy ? text : undefined}
              >
                {service.name}
              </a>
            ))}
          </div>
          <label class="hd-check">
            <span class="hd-check-box">
              <input type="checkbox" checked />
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path pathLength="1" d="M20 6 9 17l-5-5" />
              </svg>
            </span>
            לזכור את הבחירה שלי
          </label>
          <p class="hd-dialog-note">ב-Gemini הבקשה מועתקת, ונשאר להדביק אותה.</p>
        </Dialog>
      </aside>
    )
  }

  AskAI.afterDOMLoaded = `
if (!window.__hdAskAI) {
  window.__hdAskAI = true
  const KEY = "${AI_KEY}"

  ${WRITE_CLIPBOARD}
  ${SHOW_TOAST}

  const remembered = () => {
    try { return localStorage.getItem(KEY) } catch { return null }
  }
  const remember = (name) => {
    try { name ? localStorage.setItem(KEY, name) : localStorage.removeItem(KEY) } catch {}
  }
  const serviceLink = (aside, name) =>
    name ? [...aside.querySelectorAll("a[data-ai-service]")].find((link) => link.dataset.aiService === name) : undefined

  // השורה לפי מה שנשמר: "ללמוד עם Claude" ו"להחליף", או "ללמוד עם AI".
  function sync() {
    const name = remembered()
    for (const aside of document.querySelectorAll(".hd-ai")) {
      const chosen = serviceLink(aside, name)
      aside.querySelector(".hd-ai-name").textContent = chosen ? name : "AI"
      aside.querySelector(".hd-ai-change").hidden = !chosen
    }
  }

  // בכל פתיחה "לזכור את הבחירה שלי" מסומן מחדש.
  function openDialog(aside) {
    aside.querySelector(".hd-check input").checked = true
    aside.querySelector(".hd-ai-dialog").showModal()
  }

  // ל-Gemini אין בקשה בכתובת: מעתיקים אותה, בתוך הלחיצה עצמה (לפני שהלשונית החדשה
  // לוקחת את המיקוד).
  function copyIfNeeded(link) {
    if (!link.dataset.aiPrompt) return
    write(link.dataset.aiPrompt).then((ok) =>
      toast(ok ? "הבקשה הועתקה. נשאר להדביק אותה ב-Gemini." : "לא הצלחתי להעתיק את הבקשה.", !ok),
    )
  }

  function choose(aside, link) {
    const keep = aside.querySelector(".hd-check input").checked
    remember(keep ? link.dataset.aiService : null)
    copyIfNeeded(link)
    aside.querySelector(".hd-ai-dialog").close()
    sync()
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null
    const aside = target && target.closest(".hd-ai")
    if (!aside) return
    if (target.closest(".hd-ai-open")) {
      const chosen = serviceLink(aside, remembered())
      if (!chosen) return openDialog(aside)
      window.open(chosen.href, "_blank", "noopener")
      copyIfNeeded(chosen)
    } else if (target.closest(".hd-ai-change")) {
      openDialog(aside)
    } else {
      // הקישור עצמו נפתח בלשונית חדשה כרגיל (target="_blank").
      const link = target.closest("a[data-ai-service]")
      if (link) choose(aside, link)
    }
  })
  // לחיצת גלגלת על שירות: גם היא פותחת לשונית.
  document.addEventListener("auxclick", (event) => {
    const link = event.button === 1 && event.target instanceof Element && event.target.closest(".hd-ai a[data-ai-service]")
    if (link) choose(link.closest(".hd-ai"), link)
  })
  // ביטול הסימון שוכח את הבחירה מיד, גם בלי לבחור שוב.
  document.addEventListener("change", (event) => {
    const box = event.target instanceof Element && event.target.closest(".hd-ai .hd-check input")
    if (box && !box.checked) {
      remember(null)
      sync()
    }
  })
  document.addEventListener("nav", sync)
  document.addEventListener("${AI_EVENT}", sync)
}
`
  return AskAI
}) satisfies QuartzComponentConstructor<Options>
