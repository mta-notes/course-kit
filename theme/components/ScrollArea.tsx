// אזור שנגלל בתוך עצמו, עם רמז שיש עוד: כשיש עוד תוכן מעל או מתחת, הקצה הזה דוהה
// (גרדיאנט) ומופיע עליו חץ קטן. כשמגיעים לקצה, הדהייה והחץ נעלמים. לחיצה על חץ גוללת
// בערך מסך של האזור לכיוון שלו. משתמשים בו ברשימת הפרקים, בתוכן העניינים ובדוגמאות.
//
// כדי להוסיף אותו לרכיב, עוטפים את מה שנגלל:
//
//   import { ScrollArea } from "./ScrollArea"
//   <ScrollArea class="hd-something">…</ScrollArea>
//
// ובהורה שלו צריך גובה מוגבל: האזור הוא פריט flex שמתכווץ (min-height: 0), כך שהוא
// גבוה כמו התוכן שלו כשיש מקום, ונגלל כשאין. העיצוב ב-custom.scss ("אזור נגלל").
//
// הסקריפט (ScrollAreas, למטה) רץ בכל צפייה בעמוד על כל .hd-scroll שבו: הוא מסמן
// data-more-start / data-more-end לפי מיקום הגלילה, ומתעדכן בגלילה, כשהאזור משנה גובה
// (שינוי גודל החלון, מגירה שנפתחת) וכשהתוכן משנה גובה (קבוצה שמתקפלת).

import type { ComponentChildren } from "preact"
import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"
import { CALM } from "./motion"

// Lucide chevron-up ו-chevron-down (ISC License).
const Chevron = ({ edge }: { edge: "start" | "end" }) => (
  <button type="button" class="hd-scroll-more" data-edge={edge} tabindex={-1} aria-hidden="true">
    <svg viewBox="0 0 24 24">
      <path d={edge === "start" ? "m18 15-6-6-6 6" : "m6 9 6 6 6-6"} />
    </svg>
  </button>
)

export function ScrollArea({ class: className, children }: { class?: string; children: ComponentChildren }) {
  return (
    <div class={className ? `hd-scroll ${className}` : "hd-scroll"}>
      <div class="hd-scroll-box">{children}</div>
      {/* החצים לעכבר בלבד: המקלדת וקורא מסך גוללים את האזור עצמו. */}
      <Chevron edge="start" />
      <Chevron edge="end" />
    </div>
  )
}

// גלילת אזור כזה כך שפריט שבתוכו יהיה באמצע, אם הוא לא גלוי כבר (מחוץ לדהייה).
// לסקריפטים שרצים בדפדפן (ChapterNav.tsx, TableOfContents.tsx): הקוד של
// הפונקציה reveal(item, smooth). אף פעם לא גולל את העמוד עצמו.
export const REVEAL_IN_SCROLL_AREA = `
  function reveal(item, smooth) {
    const box = item.closest(".hd-scroll-box")
    if (!box || box.scrollHeight <= box.clientHeight + 1) return
    const area = box.getBoundingClientRect()
    const rect = item.getBoundingClientRect()
    const fade = 40
    if (rect.top >= area.top + fade && rect.bottom <= area.bottom - fade) return
    const top = box.scrollTop + rect.top - area.top - (area.height - rect.height) / 2
    box.scrollTo({ top, behavior: smooth && !${CALM} ? "smooth" : "auto" })
  }
`

export const ScrollAreas = (() => {
  const Component: QuartzComponent = () => null
  Component.afterDOMLoaded = `
(() => {
  // פחות מזה מהקצה נחשב "בקצה" (עיגול של פיקסלים בזום ובמסכים צפופים).
  const SLACK = 2

  function setup() {
    for (const area of document.querySelectorAll(".hd-scroll")) {
      const box = area.querySelector(":scope > .hd-scroll-box")
      if (!box) continue
      const sync = () => {
        const { scrollTop, scrollHeight, clientHeight } = box
        area.toggleAttribute("data-more-start", scrollTop > SLACK)
        area.toggleAttribute("data-more-end", scrollTop + clientHeight < scrollHeight - SLACK)
      }
      const step = (event) => {
        const direction = event.currentTarget.dataset.edge === "start" ? -1 : 1
        box.scrollBy({ top: direction * box.clientHeight * 0.7, behavior: ${CALM} ? "auto" : "smooth" })
      }
      const buttons = area.querySelectorAll(":scope > .hd-scroll-more")
      const resize = new ResizeObserver(sync)
      resize.observe(box)
      for (const child of box.children) resize.observe(child)
      box.addEventListener("scroll", sync, { passive: true })
      for (const button of buttons) button.addEventListener("click", step)
      sync()
      window.addCleanup?.(() => {
        resize.disconnect()
        box.removeEventListener("scroll", sync)
        for (const button of buttons) button.removeEventListener("click", step)
      })
    }
  }

  document.addEventListener("nav", setup)
})()
`
  return Component
}) satisfies QuartzComponentConstructor
