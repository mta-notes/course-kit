// מתי אייקון זז, ועד מתי. התנועות עצמן ב-custom.scss ("אייקונים שזזים").
//
// ריחוף: תנועה שחוזרת למקומה (@keyframes) רצה כשהעכבר על הקישור או הכפתור (:hover) או
// כשיש עליו data-hd-play. ב-:hover לבד היא נקטעת ברגע שהעכבר יוצא, והאייקון קופץ חזרה.
// לכן כשהעכבר נכנס, הסקריפט שם עליו data-hd-play, ומוריד אותו רק כשכל התנועות שבתוכו
// נגמרו. כניסה חוזרת באמצע לא מתחילה אותן מחדש. רק לעכבר: לא בנגיעה, ולא כשהמכשיר בלי
// ריחוף או מבקש פחות תנועה (אותו media query כמו ב-custom.scss).
//
// ושתי תנועות שבאות אחרי פעולה, בכל מכשיר:
// - בחירה בהגדרות האתר (המראה, רוחב השורות): כשבוחרים בה, data-hd-play על התווית שלה,
//   עד שהתנועה נגמרת.
// - "לחזור להגדרות הרגילות": בלחיצה, data-hd-spin על הכפתור, ו---hd-spin-from על
//   האייקון, הזווית שבה הוא עכשיו (באמצע הריחוף, למשל), שממנה הסיבוב מתחיל. בסוף הסיבוב
//   האייקון במקום הרגיל שלו, ונשאר שם עד שהעכבר יוצא מהכפתור.
//
// מאזינים אחדים לכל העמוד. בלי הסקריפט התנועות בריחוף עובדות כמו קודם, רק נקטעות
// ביציאה, ושתי האחרות לא קורות. לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה
// הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

export default (() => {
  const IconMotion: QuartzComponent = () => null
  IconMotion.afterDOMLoaded = `
if (!window.__hdIconMotion) {
  window.__hdIconMotion = true

  const hover = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)")
  // מה שהעכבר נכנס אליו, כמו ב-custom.scss: קישור או כפתור שיש בהם אייקון, וכותרת של
  // נושא או של הערה מתקפלת (החץ שלהן הוא לא <svg>).
  const TRIGGER = "a, button, .hd-select, summary, .is-collapsible > .callout-title"

  // התנועות של האייקון (hd-icon-…) שרצות עכשיו בתוך element, כולל כאלה שעוד מחכות להתחיל.
  const finished = (element) =>
    Promise.allSettled(
      element
        .getAnimations({ subtree: true })
        .filter((animation) => animation.animationName?.startsWith("hd-icon-"))
        .map((animation) => animation.finished),
    )
  const play = (trigger) => {
    trigger.setAttribute("data-hd-play", "")
    finished(trigger).then(() => trigger.removeAttribute("data-hd-play"))
  }

  document.addEventListener(
    "pointerover",
    (event) => {
      if (event.pointerType !== "mouse" || !hover.matches) return
      const trigger = event.target instanceof Element && event.target.closest(TRIGGER)
      // מעבר בין חלקים של אותו כפתור הוא לא כניסה.
      if (!trigger || trigger.hasAttribute("data-hd-play") || trigger.contains(event.relatedTarget)) return
      if (!trigger.querySelector("svg") && !trigger.matches("summary, .callout-title")) return
      play(trigger)
    },
    { passive: true },
  )

  document.addEventListener("change", (event) => {
    const choice = event.target instanceof Element && event.target.closest(".hd-choices label")
    if (choice && !choice.hasAttribute("data-hd-play") && choice.querySelector("svg")) play(choice)
  })

  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element && event.target.closest(".hd-settings-reset")
    const icon = button && button.querySelector("svg")
    if (!icon || button.hasAttribute("data-hd-spin")) return
    const angle = getComputedStyle(icon).rotate
    icon.style.setProperty("--hd-spin-from", angle === "none" ? "0deg" : angle)
    button.setAttribute("data-hd-spin", "")
    finished(button).then(() => {
      const done = () => {
        button.removeAttribute("data-hd-spin")
        icon.style.removeProperty("--hd-spin-from")
      }
      if (hover.matches && button.matches(":hover")) button.addEventListener("pointerleave", done, { once: true })
      else done()
    })
  })
}
`
  return IconMotion
}) satisfies QuartzComponentConstructor
