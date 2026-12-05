// חלון באמצע המסך, מעל העמוד: כותרת, כפתור סגירה בפינה, ומה שבתוכו. בשימוש ב"ללמוד
// עם AI" (AskAI.tsx) ובהגדרות האתר (SiteSettings.tsx).
//
// כדי להוסיף חלון כזה לרכיב:
//
//   import { Dialog } from "./Dialog"
//   <Dialog id="hd-something-title" class="hd-something" title="כותרת">…</Dialog>
//
// ופותחים אותו בסקריפט של הרכיב: dialog.showModal(). הסגירה משותפת לכל החלונות
// (Dialogs, למטה): בכפתור שבפינה, בלחיצה על הרקע שמסביב ובמקש Escape (של הדפדפן).
// חלון שנמצא בתוך אלמנט מוסתר (display: none) לא נפתח, ולכן הוא צריך להיות ליד
// הכפתור שפותח אותו.
//
// העיצוב ב-custom.scss ("חלונות"): כרטיס באמצע המסך, והעמוד מאחוריו מוחשך ומטושטש
// כמו מאחורי חלון החיפוש (hd-overlay).

import type { ComponentChildren } from "preact"
import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"
import { Icon } from "./icons"

interface Props {
  /** ה-id של הכותרת: שם החלון לקורא מסך. ייחודי בעמוד. */
  id: string
  class?: string
  title: string
  children: ComponentChildren
}

export function Dialog({ id, class: className, title, children }: Props) {
  return (
    <dialog class={className ? `hd-dialog ${className}` : "hd-dialog"} aria-labelledby={id}>
      <div class="hd-dialog-sheet">
        <div class="hd-dialog-head">
          <h2 id={id}>{title}</h2>
          <button type="button" class="hd-dialog-close" aria-label="סגירה">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export const Dialogs = (() => {
  const Component: QuartzComponent = () => null
  Component.afterDOMLoaded = `
if (!window.__hdDialogs) {
  window.__hdDialogs = true
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null
    const dialog = target && target.closest("dialog.hd-dialog")
    // target === dialog: לחיצה על הרקע שמסביב לחלון (הכרטיס ממלא את החלון כולו).
    if (dialog && (target === dialog || target.closest(".hd-dialog-close"))) dialog.close()
  })
}
`
  return Component
}) satisfies QuartzComponentConstructor
