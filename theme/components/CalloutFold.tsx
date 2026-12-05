// פתיחה וסגירה של הערה מתקפלת (`> [!tip]-`), באנימציה.
//
// התוסף של Quartz מקפל הערה ב-grid-template-rows ובגובה 0 לכל ילד, ב-0.1 שנייה,
// כך שבפועל היא קופצת. כאן הלחיצה על הכותרת נתפסת לפניו (capture על document),
// והגובה של התוכן מונפש מ-0 לגובה האמיתי שלו (ובחזרה), יחד עם שקיפות. בסוף הסגירה
// ההערה מקבלת is-collapsed כמו אצל Quartz, והתוכן מוסתר ב-CSS (custom.scss,
// "ציטוטים והערות"). לחיצה באמצע אנימציה ממשיכה מהגובה הנוכחי לכיוון ההפוך.
//
// הכותרת גם נגישה מהמקלדת: role="button", ‏Tab מגיע אליה, Enter או רווח מקפלים,
// ו-aria-expanded אומר לקורא מסך אם ההערה פתוחה.
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"
import { CALM } from "./motion"

export default (() => {
  const CalloutFold: QuartzComponent = () => null
  CalloutFold.afterDOMLoaded = `
if (!window.__hdCalloutFold) {
  window.__hdCalloutFold = true
  const DURATION = 320
  const EASING = "cubic-bezier(0.2, 0, 0, 1)"
  const running = new WeakMap()

  function toggle(callout, content, title) {
    const opening = callout.classList.contains("is-collapsed")
    // הגובה שממנו מתחילים: באמצע אנימציה, איפה שהיא עכשיו.
    const from = opening && !running.has(callout) ? 0 : content.getBoundingClientRect().height
    const fromOpacity = running.has(callout) ? getComputedStyle(content).opacity : opening ? "0" : "1"
    running.get(callout)?.cancel()
    running.delete(callout)

    // Quartz כותב grid-template-rows על התוכן; הגובה כאן נקבע רק באנימציה.
    content.style.gridTemplateRows = ""
    callout.classList.remove("is-collapsed")
    title.setAttribute("aria-expanded", String(opening))
    if (${CALM}) {
      callout.classList.toggle("is-collapsed", !opening)
      return
    }

    const to = opening ? content.scrollHeight : 0
    callout.dataset.hdFolding = opening ? "open" : "close"
    const animation = content.animate(
      [
        { height: from + "px", opacity: fromOpacity },
        { height: to + "px", opacity: opening ? 1 : 0 },
      ],
      { duration: DURATION, easing: EASING },
    )
    running.set(callout, animation)
    animation.onfinish = () => {
      running.delete(callout)
      delete callout.dataset.hdFolding
      if (!opening) callout.classList.add("is-collapsed")
    }
  }

  function handle(event) {
    const title = event.target instanceof Element && event.target.closest(".callout.is-collapsible > .callout-title")
    if (!title) return
    // קישור בתוך הכותרת נשאר קישור.
    if (event.target.closest("a")) return
    const callout = title.parentElement
    const content = callout.querySelector(":scope > .callout-content")
    if (!content) return
    // ה-listener של Quartz על הכותרת לא ירוץ: הוא היה מקפל בלי אנימציה.
    event.stopImmediatePropagation()
    event.preventDefault()
    toggle(callout, content, title)
  }

  document.addEventListener("click", (event) => {
    if (event.button === 0) handle(event)
  }, true)
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return
    if (!(event.target instanceof Element) || !event.target.matches(".callout.is-collapsible > .callout-title")) return
    handle(event)
  }, true)

  function setup() {
    for (const title of document.querySelectorAll(".callout.is-collapsible > .callout-title")) {
      title.setAttribute("role", "button")
      title.tabIndex = 0
      title.setAttribute("aria-expanded", String(!title.parentElement.classList.contains("is-collapsed")))
    }
  }
  setup()
  document.addEventListener("nav", setup)
}
`
  return CalloutFold
}) satisfies QuartzComponentConstructor
