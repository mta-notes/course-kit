// כפתור שמסתיר ומחזיר את העמודה הצדדית (תוכן העניינים, הדוגמאות, הגרף וקישורי
// העמוד; ב-RTL היא משמאל). הבחירה נשמרת בדפדפן ונשארת גם בעמוד הבא ובביקור הבא.
//
// הכפתור יושב בפינה החיצונית של העמודה. כשהעמודה מוסתרת נשאר ממנה פס צר ובו
// הכפתור בלבד, באותו מקום בדיוק, כך שאפשר להחזיר אותה בלחיצה באותה נקודה.
// הכפתור קיים רק ברוחב מחשב: בטאבלט ובטלפון העמודה הזו היא שורה מתחת למאמר.
//
// המצב נשמר כ-data-hd-rail="hidden" על <html>, שנקבע עוד לפני שהעמוד מצויר
// (beforeDOMLoaded), כדי שהעמודה לא תהבהב לפני שהיא נעלמת. העיצוב ב-custom.scss:
// העמודה נסגרת ונפתחת באנימציה קצרה, והחץ שבכפתור מסתובב לכיוון ההפוך.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

const HIDE = "להסתיר את העמודה הצדדית"
const SHOW = "להציג את העמודה הצדדית"

const RailToggle: QuartzComponent = () => (
  <button
    type="button"
    class="hd-rail-toggle"
    aria-label="העמודה הצדדית"
    aria-expanded="true"
    data-tooltip={HIDE}
    data-hide={HIDE}
    data-show={SHOW}
  >
    {/* Lucide panel-left-close (ISC License). כשהעמודה מוסתרת החץ מסתובב ונהיה panel-left-open. */}
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
      <path class="hd-rail-chevron" d="m16 15-3-3 3-3" />
    </svg>
  </button>
)

const KEY = "hd-rail"

RailToggle.beforeDOMLoaded = `
try {
  if (localStorage.getItem("${KEY}") === "hidden") document.documentElement.dataset.hdRail = "hidden"
} catch {}
`

RailToggle.afterDOMLoaded = `
(() => {
  const root = document.documentElement
  const hidden = () => root.dataset.hdRail === "hidden"
  const sync = () => {
    for (const button of document.querySelectorAll(".hd-rail-toggle")) {
      button.setAttribute("aria-expanded", String(!hidden()))
      button.dataset.tooltip = hidden() ? button.dataset.show : button.dataset.hide
    }
  }
  const toggle = () => {
    const hide = !hidden()
    if (hide) root.dataset.hdRail = "hidden"
    else delete root.dataset.hdRail
    try {
      if (hide) localStorage.setItem("${KEY}", "hidden")
      else localStorage.removeItem("${KEY}")
    } catch {}
    sync()
  }
  document.addEventListener("nav", () => {
    sync()
    for (const button of document.querySelectorAll(".hd-rail-toggle")) {
      button.addEventListener("click", toggle)
      if (window.addCleanup) window.addCleanup(() => button.removeEventListener("click", toggle))
    }
  })
})()
`

export default (() => RailToggle) satisfies QuartzComponentConstructor
