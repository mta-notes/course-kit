// קיצורי המקלדת של האתר, וחלון שמציג אותם (מקש ?, או "קיצורי מקלדת" בהגדרות האתר).
//
// כל קיצור הוא מקש אחד, בלי Ctrl, Cmd או Alt, כמו ב-GitHub וב-YouTube: כך הוא זהה במק
// ובווינדוס ולא דורס קיצור של הדפדפן או של המערכת. הקיצורים לא פועלים כשמקלידים בשדה
// (החיפוש), כשחלון פתוח, ובשילוב עם Ctrl, Cmd או Alt.
//
// המקש מזוהה לפי המקום שלו במקלדת (event.code) ולא לפי האות שהוא כותב: במקלדת
// בעברית N כותב "מ", והקיצור עובד גם שם. מאותה סיבה גם Ctrl/Cmd+K (החיפוש של Quartz,
// שבודק את האות) עובד כאן במקלדת בעברית.
//
// כל קיצור לוחץ על הכפתור או הקישור שכבר יש בעמוד, ולכן קיצור שאין לו כפתור בעמוד
// הזה (אין פרק הבא, הגרף כבוי בקורס, אין עמודה צדדית ברוחב הזה) לא עושה כלום, וגם לא
// מופיע בחלון. קיצור חדש: שורה ב-KEYS, ומה הוא עושה ב-target וב-run שבסקריפט.
//
// Ctrl/Cmd+G של התוסף של הגרף (פתיחת מפת הקורס) מבוטל כאן: בכל הדפדפנים זה "חיפוש
// הבא" בעמוד. המפה נפתחת ב-M.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"
import { Dialog } from "./Dialog"

/** id: השם בסקריפט. keys: המקשים כפי שהם מוצגים. */
const KEYS = [
  { id: "search", keys: ["/"], label: "חיפוש" },
  { id: "next", keys: ["N"], label: "הפרק הבא" },
  { id: "prev", keys: ["P"], label: "הפרק הקודם" },
  { id: "toc", keys: ["T"], label: "תוכן העניינים" },
  { id: "map", keys: ["M"], label: "מפת הקורס" },
  { id: "rail", keys: ["B"], label: "להסתיר או להציג את העמודה הצדדית" },
  { id: "theme", keys: ["D"], label: "מראה בהיר או כהה" },
  { id: "help", keys: ["?"], label: "הקיצורים האלה" },
  { id: "close", keys: ["Esc"], label: "לסגור חלון" },
]

/** האירוע שמחליף בין בהיר לכהה; SiteSettings.tsx מאזין לו. */
export const THEME_TOGGLE_EVENT = "hd-theme-toggle"

const Shortcuts: QuartzComponent = () => (
  // החלון בתוך <template>: הסקריפט מעתיק אותו ל-<body> בפתיחה הראשונה, כי חלון שנמצא
  // בתוך אלמנט מוסתר (כמו העמודה הימנית בטלפון) לא נפתח.
  <template class="hd-keys-template">
    <Dialog id="hd-keys-title" class="hd-keys" title="קיצורי מקלדת">
      <dl class="hd-keys-list">
        {KEYS.map(({ id, keys, label }) => (
          <div data-key-id={id}>
            <dt>
              {keys.map((key) => (
                <kbd>{key}</kbd>
              ))}
            </dt>
            <dd>{label}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  </template>
)

Shortcuts.afterDOMLoaded = `
if (!window.__hdShortcuts) {
  window.__hdShortcuts = true
  const visible = (el) => (el && el.getClientRects().length > 0 ? el : null)
  const railHidden = () => document.documentElement.dataset.hdRail === "hidden"

  // הכפתור או הקישור שהקיצור מפעיל, או null כשאין לו כאן מה לעשות.
  const target = (id) => {
    switch (id) {
      case "search": return document.querySelector(".search-button")
      case "next": return document.querySelector('.hd-pager a[rel="next"]')
      case "prev": return document.querySelector('.hd-pager a[rel="prev"]')
      case "toc": {
        // במחשב: תוכן העניינים בעמודה הצדדית (גם כשהיא מוסתרת: run מחזיר אותה). בטאבלט
        // ובטלפון: "בעמוד הזה" שמתחת לכותרת (PageHeader.tsx).
        const rail = document.querySelector(".toc")
        if (visible(rail) || (rail && railHidden())) return rail.querySelector("a.current") || rail.querySelector("a")
        return visible(document.querySelector(".hd-onpage"))
      }
      case "map": return document.querySelector(".global-graph-icon")
      case "rail": return visible(document.querySelector(".hd-rail-toggle"))
      default: return document.documentElement
    }
  }

  const helpDialog = () => {
    let dialog = document.querySelector("body > dialog.hd-keys")
    if (!dialog) {
      const template = document.querySelector(".hd-keys-template")
      if (!template) return null
      dialog = template.content.firstElementChild.cloneNode(true)
      document.body.append(dialog)
    }
    return dialog
  }
  const openHelp = () => {
    const dialog = helpDialog()
    if (!dialog) return
    for (const row of dialog.querySelectorAll("[data-key-id]")) row.hidden = !target(row.dataset.keyId)
    dialog.showModal()
  }

  const run = (id) => {
    const el = target(id)
    if (!el) return false
    if (id === "help") openHelp()
    else if (id === "theme") document.dispatchEvent(new CustomEvent("${THEME_TOGGLE_EVENT}"))
    else if (id === "toc") {
      if (el.matches(".hd-onpage")) {
        el.open = true
        el.querySelector("a")?.focus()
      } else {
        // העמודה הצדדית מוסתרת (RailToggle.tsx): קודם מחזירים אותה.
        if (railHidden()) document.querySelector(".hd-rail-toggle")?.click()
        el.focus()
      }
    } else el.click()
    return true
  }

  // בתוך תוכן העניינים (אחרי T או Tab): חצים בין הסעיפים, Home ו-End לראשון ולאחרון,
  // Esc חוזר לתוכן העמוד. Enter הוא של הקישור עצמו. זה לא פועל כשחלון פתוח.
  const tocKey = (event) => {
    const link = event.target instanceof Element ? event.target.closest(".toc a, .hd-onpage a") : null
    if (!link || event.shiftKey || document.querySelector("dialog[open]")) return false
    const links = [...link.closest(".toc, .hd-onpage").querySelectorAll("a")]
    const at = links.indexOf(link)
    const to = {
      ArrowDown: links[Math.min(at + 1, links.length - 1)],
      ArrowUp: links[Math.max(at - 1, 0)],
      Home: links[0],
      End: links[links.length - 1],
    }[event.key]
    if (to) to.focus()
    else if (event.key === "Escape") document.getElementById("hd-content")?.focus()
    else return false
    event.preventDefault()
    return true
  }

  const BY_CODE = { KeyN: "next", KeyP: "prev", KeyT: "toc", KeyM: "map", KeyB: "rail", KeyD: "theme" }

  const typing = (el) =>
    el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))

  // בשלב ה-capture על window: לפני המאזינים של התוספים על document.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.defaultPrevented || event.isComposing) return
      const mod = event.ctrlKey || event.metaKey
      if (mod && !event.altKey && !event.shiftKey && event.code === "KeyG") {
        // התוסף של הגרף לא יקבל את המקש, והדפדפן ימשיך ל"חיפוש הבא".
        event.stopImmediatePropagation()
        return
      }
      if (mod && !event.altKey && !event.shiftKey && event.code === "KeyK" && event.key.toLowerCase() !== "k") {
        // מקלדת בעברית: Quartz מחפש את האות k ולא ימצא אותה.
        const search = document.querySelector(".search-button")
        if (search && !document.querySelector(".search-container.active")) {
          event.preventDefault()
          search.click()
        }
        return
      }
      if (mod || event.altKey) return
      if (typing(event.target)) return
      if (tocKey(event)) return
      if (document.querySelector("dialog[open], .search-container.active, .global-graph-outer.active")) return
      let id = null
      if (event.key === "?" || (event.code === "Slash" && event.shiftKey)) id = "help"
      else if (event.shiftKey) return
      else if (event.key === "/" || event.code === "Slash") id = "search"
      else id = BY_CODE[event.code]
      if (id && run(id)) event.preventDefault()
    },
    true,
  )

  // "קיצורי מקלדת" בהגדרות האתר (SiteSettings.tsx): סוגרים את ההגדרות ופותחים את החלון.
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest(".hd-keys-open") : null
    if (!button) return
    button.closest("dialog")?.close()
    openHelp()
  })
}
`

export default (() => Shortcuts) satisfies QuartzComponentConstructor
