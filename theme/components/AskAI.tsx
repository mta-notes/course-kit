// "ללמוד עם AI": שורה אחת, כמו "לדווח על טעות", שפותחת חלון באמצע המסך. בחלון
// בוחרים עוזר AI. בכל לחיצה על עוזר כל הטקסט של הפרק מועתק ללוח, והעוזר נפתח בלשונית
// חדשה, ושם מדביקים אותו. רק בפרקים (לא בעמוד הבית או ב-404).
//
// הבחירה תמיד נשמרת בדפדפן (localStorage, hd-ai-service), והחלון אומר את זה. מאז השורה
// נקראת "ללמוד עם <שם העוזר>" ופותחת אותו ישר, בלי החלון, ואין כפתור להחלפה. את הבחירה
// משנים בהגדרות האתר (SiteSettings.tsx), והשורה מתעדכנת מיד (האירוע hd-ai-service).
//
// theme/site.ts מציב את הרכיב פעמיים, כמו את PageActions.tsx:
//   - "rail": בעמודה הצדדית, מיד מתחת ל"לדווח על טעות" ו"לערוך את העמוד".
//   - "end": מתחת למאמר, ברוחבים שבהם העמודה הצדדית מוסתרת.
// לכל אחד חלון משלו, כי חלון שנמצא בתוך אלמנט מוסתר (display: none) לא נפתח.
//
// הטקסט שמועתק הוא קובץ ה-Markdown של הפרק ב-GitHub (הריפו של הקורס ציבורי), בלי
// המאפיינים שבראשו ובלי הערות ==🔴 … ==: קטן בהרבה מהעמוד, והנוסחאות בו הן ה-LaTeX
// עצמו. הדף מוריד אותו מ-raw.githubusercontent.com בלחיצה. מספרי הסעיפים בקובץ עשויים
// להיות אחרים מאלה שבאתר (theme/transforms/chapterNumbers.ts), והתמונות בו הן רק שמות
// קבצים.
//
// למה להדביק ולא לשלוח בכתובת: בכתובת כל אות בעברית תופסת 6 תווים, ופרק טיפוסי יוצא
// עשרות אלפי תווים. השרת של ChatGPT דוחה כתובת של כ-60 אלף תווים, Claude חותך את q
// אחרי כ-14 אלף, ול-Gemini אין פרמטר כזה בכלל (נבדק בדצמבר 2026). קישור לקובץ במקום
// הטקסט תלוי בכך שהעוזר באמת ייכנס אליו. ללוח אין מגבלה, והדבקה ארוכה הופכת אצל כולם
// לקובץ מצורף.
//
// ChatGPT ו-Claude מקבלים גם בקשה קצרה בפרמטר q בכתובת ("אני מדביק לך כאן את פרק N…"),
// שמזכירה להדביק. יש שרק ממלאים את תיבת ההודעה, ויש ששולחים מיד, ואז העוזר מבקש את
// הטקסט וההדבקה נשלחת בהודעה הבאה. ל-Gemini הבקשה נכנסת ללוח לפני הפרק. הפרמטרים לא
// מתועדים רשמית: אם שירות מפסיק לקבל את הבקשה, מתקנים כאן. Perplexity לא הצליח לפתוח
// קישור לקובץ, ולכן הוסר מהרשימה.
//
// בלי לוגואים: רק שמות השירותים. העיצוב ב-custom.scss ("ללמוד עם AI").

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"
import { findChapter, isChapterSlug } from "./chapters"
import { WRITE_CLIPBOARD } from "./clipboard"
import { Dialog } from "./Dialog"
import { Icon } from "./icons"
import { SHOW_TOAST } from "./toast"
import { repoFile } from "./source"

interface Options {
  /** שם הקורס, כמו ב-course.ts. */
  course: string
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
}

// הבקשה שבכתובת (ול-Gemini, בראש מה שמועתק). כל הכתובת המקודדת צריכה להישאר קצרה
// (בערך עד 2000 תווים), וכל אות בעברית תופסת בה 6.
function prompt({ course, chapter }: Request) {
  return [
    `אני מדביק לך כאן את ${chapter ? `פרק ${chapter}` : "הפרק"} מהערות הקורס "${course}".`,
    "תסביר לי אותו בעברית ותענה על שאלות רק לפיו.",
  ].join(" ")
}

/** איפה הבחירה נשמרת בדפדפן, והאירוע שאומר שהיא השתנתה (גם SiteSettings.tsx משתמש בהם). */
export const AI_KEY = "hd-ai-service"
export const AI_EVENT = "hd-ai-service"

// noPrompt: לשירות אין פרמטר לבקשה, והיא מועתקת ללוח לפני הפרק.
export const SERVICES: { name: string; url: string; noPrompt?: boolean }[] = [
  { name: "ChatGPT", url: "https://chatgpt.com/?q=" },
  { name: "Claude", url: "https://claude.ai/new?q=" },
  { name: "Gemini", url: "https://gemini.google.com/app", noPrompt: true },
]

export default ((opts: Options) => {
  const AskAI: QuartzComponent = ({ fileData, allFiles }: QuartzComponentProps) => {
    const slug = String(fileData.slug ?? "")
    const file = repoFile(fileData, opts.contentDir)
    if (!file || !isChapterSlug(slug)) return null
    const number = findChapter(allFiles, slug)?.number
    const text = prompt({ course: opts.course, chapter: number ? Number(number) : undefined })
    const source = `https://raw.githubusercontent.com/${opts.repository}/${opts.branch}/${file}`
    const titleId = `hd-ai-title-${opts.place}`

    return (
      <aside class={`hd-ai hd-ai-${opts.place}`} aria-label="ללמוד עם AI" data-ai-source={source}>
        <button type="button" class="hd-ai-open" aria-haspopup="dialog">
          <Icon name="messages" />
          <span>
            <span class="hd-trim">ללמוד עם </span>
            <span class="hd-ai-name">AI</span>
          </span>
        </button>
        <Dialog id={titleId} class="hd-ai-dialog" title="ללמוד עם AI">
          <p class="hd-dialog-lead">
            בגלל מגבלות אורך, לא אוכל להכניס את הפרק בעצמי לתוך הצ'אט שלכם. לכן בכל פעם שתלחצו על האפשרות "ללמוד עם AI",
            כל התוכן של הפרק שאתם נמצאים בתוכו מועתק כטקסט, והצ'אט נפתח בלשונית חדשה. נשאר רק להדביק אותו שם (
            <bdi>Ctrl+V</bdi>, או <bdi>⌘V</bdi> במק) ולשאול את השאלה שלכם.
          </p>
          <hr class="hd-ai-rule" />
          <p class="hd-ai-question" id={`${titleId}-question`}>
            באיזה צ'אט אתם משתמשים?
          </p>
          <div class="hd-ai-services" role="group" aria-labelledby={`${titleId}-question`}>
            {SERVICES.map((service) => (
              <a
                href={service.noPrompt ? service.url : service.url + encodeURIComponent(text)}
                target="_blank"
                rel="noopener noreferrer"
                data-ai-service={service.name}
                data-ai-prompt={service.noPrompt ? text : undefined}
              >
                {service.name}
              </a>
            ))}
          </div>
          <p class="hd-dialog-note">
            הבחירה שלכם תישמר, ומעכשיו הצ'אט ייפתח ישר. תמיד אפשר לשנות אותה בהגדרות האתר (פינה ימנית למעלה).
          </p>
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
    try { localStorage.setItem(KEY, name) } catch {}
  }
  const serviceLink = (aside, name) =>
    name ? [...aside.querySelectorAll("a[data-ai-service]")].find((link) => link.dataset.aiService === name) : undefined

  // השורה לפי מה שנשמר: "ללמוד עם Claude", או "ללמוד עם AI".
  function sync() {
    const name = remembered()
    for (const aside of document.querySelectorAll(".hd-ai")) {
      const chosen = serviceLink(aside, name)
      aside.querySelector(".hd-ai-name").textContent = chosen ? name : "AI"
    }
  }

  const openDialog = (aside) => aside.querySelector(".hd-ai-dialog").showModal()

  // הטקסט של הפרק, מקובץ ה-Markdown ב-GitHub: בלי המאפיינים שבראשו ובלי הערות
  // ==🔴 … ==. כל קובץ יורד פעם אחת בעמוד, ומתחילים להוריד כבר כשהחלון נפתח.
  const chapters = new Map()
  function chapterText(aside) {
    const url = aside.dataset.aiSource
    if (!chapters.has(url)) {
      const request = fetch(url)
        .then((response) => {
          if (!response.ok) throw new Error(String(response.status))
          return response.text()
        })
        .then((text) =>
          text
            .replace(/^\\uFEFF?---\\r?\\n[\\s\\S]*?\\r?\\n---[ \\t]*(\\r?\\n|$)/, "")
            .replace(/==🔴[\\s\\S]*?==/g, "")
            .replace(/\\n{3,}/g, "\\n\\n")
            .trim(),
        )
      request.catch(() => chapters.delete(url))
      chapters.set(url, request)
    }
    return chapters.get(url)
  }

  // מעתיקים בתוך הלחיצה עצמה, לפני שהלשונית החדשה לוקחת את המיקוד: ההורדה עוד לא
  // נגמרה, ולכן ללוח נכנס ClipboardItem שמחכה לה (Safari מתיר להעתיק רק כך). דפדפן
  // בלי ClipboardItem מחכה להורדה ומעתיק בדרך הרגילה.
  function copyChapter(aside, link) {
    const prefix = link.dataset.aiPrompt ? link.dataset.aiPrompt + "\\n\\n" : ""
    const text = chapterText(aside).then((chapter) => prefix + chapter)
    let copied
    try {
      const item = new ClipboardItem({
        "text/plain": text.then((value) => new Blob([value], { type: "text/plain" })),
      })
      copied = navigator.clipboard.write([item]).then(
        () => true,
        () => text.then(write),
      )
    } catch {
      copied = text.then(write)
    }
    copied
      .catch(() => false)
      .then((ok) =>
        toast(
          ok
            ? "הפרק הועתק. נשאר להדביק אותו ב-" + link.dataset.aiService + "."
            : "לא הצלחתי להעתיק את הפרק.",
          !ok,
        ),
      )
  }

  function choose(aside, link) {
    remember(link.dataset.aiService)
    copyChapter(aside, link)
    aside.querySelector(".hd-ai-dialog").close()
    sync()
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null
    const aside = target && target.closest(".hd-ai")
    if (!aside) return
    if (target.closest(".hd-ai-open")) {
      const chosen = serviceLink(aside, remembered())
      if (!chosen) {
        chapterText(aside).catch(() => {})
        return openDialog(aside)
      }
      copyChapter(aside, chosen)
      window.open(chosen.href, "_blank", "noopener")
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
  document.addEventListener("nav", sync)
  document.addEventListener("${AI_EVENT}", sync)
}
`
  return AskAI
}) satisfies QuartzComponentConstructor<Options>
