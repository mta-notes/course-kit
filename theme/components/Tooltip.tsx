// טולטיפ משלנו, במקום ה-title של הדפדפן (שנראה כמו חלון מערכת, מופיע אחרי השהיה
// שלא שולטים בה, ולא מופיע בכלל בניווט במקלדת).
//
// איך משתמשים: מוסיפים לכל אלמנט data-tooltip="הטקסט". זה הכול; אין צורך ברכיב.
//   data-tooltip-side="bottom"  לפתוח מתחת לאלמנט (ברירת מחדל: מעליו, ומתהפך
//                               לצד השני כשאין מקום)
//   data-tooltip-clipped        להציג רק כשהטקסט של האלמנט נחתך ב-…
//
// איפה זה בשימוש היום:
//   - כפתור ההעתקה בכל בלוק קוד (CodeCopy.tsx)
//   - כפתור ההסתרה של העמודה הצדדית (RailToggle.tsx)
//   - כפתור הגדרות האתר ליד החיפוש (SiteSettings.tsx)
//   - השרשרת שליד כותרת (theme/transforms/headingAnchors.ts)
//   - שם פרק ברשימת הפרקים ושורה בתוכן העניינים, כשהם נחתכים (data-tooltip-clipped;
//     ChapterNav.tsx, TableOfContents.tsx)
// הכפתורים גם מקבלים aria-label או טקסט נסתר, כך שקורא מסך לא תלוי בטולטיפ.
//
// תיבה אחת משותפת לכל האתר, שמצויירת מחדש לפי האלמנט שמעליו נמצאים, ולכן היא
// לא נחתכת בתוך בלוק קוד או עמודה צדדית (position: fixed). מופיעה במעבר עכבר
// אחרי רגע קצר (ומיד, אם טולטיפ אחר נסגר ממש עכשיו), ובמיקוד מקלדת. נסגרת בלחיצה,
// ב-Escape, בגלילה ובמעבר עמוד. במסך מגע לא מופיעה בכלל: אין שם ריחוף.
// העיצוב ב-custom.scss ("טולטיפ").

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

export default (() => {
  const Tooltip: QuartzComponent = () => null
  Tooltip.afterDOMLoaded = `
(() => {
  const DELAY = 450      // מילישניות עד שהטולטיפ מופיע
  const GROUP = 400      // אחרי שטולטיפ נסגר, הבא מופיע מיד אם זה בתוך הזמן הזה
  const GAP = 8          // המרחק מהאלמנט
  const EDGE = 8         // המרחק המינימלי משפת המסך

  let box
  let target = null      // האלמנט שהטולטיפ פתוח עליו, או שעומד להיפתח עליו
  let dismissed = null   // אלמנט שלחצו עליו: לא נפתח עליו שוב עד שהעכבר יוצא ממנו
  let timer
  let closedAt = 0

  const owner = (node) => (node instanceof Element ? node.closest("[data-tooltip]") : null)

  function text(element) {
    // data-tooltip-clipped: רק כשהטקסט באמת נחתך.
    if (element.hasAttribute("data-tooltip-clipped") && element.scrollWidth <= element.clientWidth + 1) return ""
    return element.getAttribute("data-tooltip") || ""
  }

  function ensure() {
    if (!box) {
      box = document.createElement("div")
      box.className = "hd-tooltip"
      box.setAttribute("role", "tooltip")
    }
    // מעבר עמוד מחליף את ה-body, ויכול לקחת את התיבה איתו.
    if (!box.isConnected) document.body.append(box)
    return box
  }

  function place(element) {
    const rect = element.getBoundingClientRect()
    const width = box.offsetWidth
    const height = box.offsetHeight
    const viewWidth = document.documentElement.clientWidth
    let side = element.dataset.tooltipSide === "bottom" ? "bottom" : "top"
    if (side === "top" && rect.top - height - GAP < EDGE) side = "bottom"
    else if (side === "bottom" && rect.bottom + height + GAP > window.innerHeight - EDGE && rect.top - height - GAP >= EDGE) side = "top"
    const x = Math.max(EDGE, Math.min(viewWidth - width - EDGE, rect.left + rect.width / 2 - width / 2))
    const y = side === "top" ? rect.top - height - GAP : rect.bottom + GAP
    // החץ מצביע על מרכז האלמנט, גם כשהתיבה הוזזה כדי להישאר בתוך המסך.
    const arrow = Math.max(12, Math.min(width - 12, rect.left + rect.width / 2 - x))
    box.dataset.side = side
    box.style.translate = x + "px " + y + "px"
    box.style.setProperty("--hd-tip-arrow", arrow + "px")
  }

  function open(element) {
    const label = text(element)
    if (!label) return
    ensure()
    box.textContent = label
    place(element)
    box.dataset.open = ""
  }

  function close() {
    clearTimeout(timer)
    if (box && "open" in box.dataset) {
      delete box.dataset.open
      closedAt = Date.now()
    }
    target = null
  }

  function schedule(element, immediate) {
    clearTimeout(timer)
    target = element
    const wait = immediate || Date.now() - closedAt < GROUP ? 0 : DELAY
    if (wait === 0) open(element)
    else timer = setTimeout(() => open(element), wait)
  }

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return
    const element = owner(event.target)
    if (dismissed && element !== dismissed) dismissed = null
    if (element === target) return
    if (!element) return close()
    if (element === dismissed) return
    close()
    schedule(element)
  })
  document.documentElement.addEventListener("pointerleave", () => {
    dismissed = null
    close()
  })
  document.addEventListener("pointerdown", (event) => {
    dismissed = owner(event.target)
    close()
  })
  document.addEventListener("focusin", (event) => {
    const element = owner(event.target)
    // מיקוד בעכבר לא פותח טולטיפ (ה-hover כבר עושה את זה); מיקוד במקלדת כן.
    if (element && element === event.target && element.matches(":focus-visible")) {
      close()
      schedule(element, true)
    }
  })
  document.addEventListener("focusout", close)
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close()
  })
  // הטולטיפ צמוד לאלמנט, אז כשהעמוד זז או משתנה הוא נסגר במקום להישאר באוויר.
  window.addEventListener("scroll", close, { capture: true, passive: true })
  window.addEventListener("resize", close, { passive: true })
  document.addEventListener("nav", () => {
    dismissed = null
    close()
  })
})()
`
  return Tooltip
}) satisfies QuartzComponentConstructor
