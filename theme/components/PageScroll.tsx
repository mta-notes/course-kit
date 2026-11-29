// איפה העמוד נפתח כשעוברים לעמוד אחר באתר.
//
// Quartz מחליף את העמוד בלי לטעון אותו מחדש (SPA), ואז גולל לראשו. אבל ל-<html>
// יש scroll-behavior: smooth (כדי שקפיצה לסעיף תהיה רכה), ולכן גם הגלילה הזו הייתה
// רכה: העמוד החדש הופיע באמצע, באותו גובה שבו הייתם בעמוד הקודם, והחליק למעלה, או
// נשאר באמצע אם משהו עצר את הגלילה. כאן הגלילה בזמן מעבר עמוד היא מיידית: עמוד חדש
// נפתח בראשו (או בסעיף שהקישור מצביע עליו), כמו בטעינה רגילה.
//
// "אחורה" ו"קדימה" בדפדפן: Quartz לא גולל בכלל, והעמוד הקודם הופיע בגובה של העמוד
// שעזבתם. כאן כל עמוד זוכר את המקום שבו עזבתם אותו (history.state), וחוזר אליו.
// השחזור של הדפדפן עצמו כבוי (scrollRestoration = "manual"): הוא שמר לכל עמוד את
// הגובה 0, כי Quartz גולל לראש העמוד החדש עוד לפני שהוא מוסיף אותו להיסטוריה, וגלל
// לשם בהחלקה אחרי שהעמוד כבר חזר למקום. בטעינה מחדש (F5) המקום משוחזר מכאן.
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

export default (() => {
  const PageScroll: QuartzComponent = () => null
  PageScroll.afterDOMLoaded = `
if (!window.__hdPageScroll) {
  window.__hdPageScroll = true
  const root = document.documentElement
  let back = false
  let timer
  const saved = () => {
    const y = history.state && history.state.hdScroll
    return typeof y === "number" ? y : undefined
  }
  const jump = (y) => window.scrollTo({ top: y, behavior: "instant" })

  try { history.scrollRestoration = "manual" } catch {}

  // טעינה מחדש, או חזרה לעמוד שנטען מחדש: למקום שבו הייתם. אם תמונות עוד נטענות
  // העמוד עוד קצר, אז שוב כשהכול נטען (אלא אם כבר גללתם בינתיים).
  const kind = performance.getEntriesByType && performance.getEntriesByType("navigation")[0]
  const initial = saved()
  if (kind && (kind.type === "reload" || kind.type === "back_forward") && initial !== undefined) {
    jump(initial)
    if (document.readyState !== "complete") {
      const at = window.scrollY
      window.addEventListener("load", () => { if (window.scrollY === at) jump(initial) }, { once: true })
    }
  }

  // המקום בעמוד נשמר ברשומה שלו בהיסטוריה: כשהגלילה נעצרת, ולפני שעוזבים.
  const save = () => {
    try { history.replaceState({ ...history.state, hdScroll: window.scrollY }, "") } catch {}
  }
  window.addEventListener("scroll", () => {
    clearTimeout(timer)
    timer = setTimeout(save, 150)
  }, { passive: true })
  // אחורה/קדימה: הדפדפן כבר עבר לרשומה של העמוד הבא, אז לא שומרים לתוכה.
  window.addEventListener("popstate", () => {
    clearTimeout(timer)
    back = true
  })

  // Quartz שולח prenav לפני שהוא מחליף את העמוד וגולל, ו-nav אחרי.
  document.addEventListener("prenav", () => {
    clearTimeout(timer)
    if (!back) save()
    root.style.scrollBehavior = "auto"
  })
  document.addEventListener("nav", () => {
    const y = saved()
    if (back && y !== undefined) jump(y)
    back = false
    root.style.scrollBehavior = ""
  })
}
`
  return PageScroll
}) satisfies QuartzComponentConstructor
