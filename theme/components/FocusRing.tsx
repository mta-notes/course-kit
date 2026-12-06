// המסגרת של המקלדת (:focus-visible) רק למי שמנווט במקלדת. הדפדפן מחליט לבד מתי
// להציג אותה, ו-Safari (במק ובאייפון) מציג אותה גם אחרי לחיצה בעכבר או נגיעה: למשל
// על כפתור הסגירה של חלון שנפתח (Dialog.tsx), כי showModal() נותן לו את המיקוד.
//
// לכן הסקריפט זוכר איך השתמשו בעמוד בפעם האחרונה: לחיצה בעכבר או נגיעה מסמנות את
// <html> ב-data-hd-pointer, ומקש (לא Shift, Ctrl, Alt או Cmd לבד) מוריד את הסימון.
// ב-custom.scss ("בסיס") המסגרת מוסתרת כל עוד הסימון קיים. ההתחלה בלי סימון: מי
// שנכנס לעמוד ולוחץ Tab רואה את המסגרת מיד.
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

export default (() => {
  const FocusRing: QuartzComponent = () => null
  FocusRing.afterDOMLoaded = `
if (!window.__hdFocusRing) {
  window.__hdFocusRing = true
  const root = document.documentElement
  document.addEventListener("pointerdown", () => root.setAttribute("data-hd-pointer", ""), true)
  document.addEventListener(
    "keydown",
    (event) => {
      if (!/^(Shift|Control|Alt|Meta)$/.test(event.key)) root.removeAttribute("data-hd-pointer")
    },
    true,
  )
}
`
  return FocusRing
}) satisfies QuartzComponentConstructor
