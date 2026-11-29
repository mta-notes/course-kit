// חוסם העתקה (Ctrl+C, תפריט ההקשר, גזירה) של טקסט מהאתר, גם של קוד; רק שדות קלט
// (החיפוש) נשארים פתוחים. הסימון עצמו כבוי ב-CSS (user-select: none על body ב-
// theme/custom.scss); הסקריפט תופס את מה שעדיין מגיע, כמו Ctrl+A ואז Ctrl+C.
// בלוק קוד מעתיקים בכפתור שבפינה שלו (theme/components/CodeCopy.tsx), שכותב ישר
// ללוח (navigator.clipboard) ולא עובר כאן.
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

export default (() => {
  const NoCopy: QuartzComponent = () => null
  NoCopy.afterDOMLoaded = `
if (!window.__hdNoCopy) {
  window.__hdNoCopy = true
  const allowed = (node) => {
    const el = node instanceof Element ? node : node && node.parentElement
    return !!(el && el.closest("input, textarea"))
  }
  const block = (event) => {
    if (allowed(event.target)) return
    const selection = document.getSelection()
    if (selection && selection.rangeCount > 0 && allowed(selection.anchorNode) && allowed(selection.focusNode)) return
    event.preventDefault()
  }
  document.addEventListener("copy", block)
  document.addEventListener("cut", block)
}
`
  return NoCopy
}) satisfies QuartzComponentConstructor
