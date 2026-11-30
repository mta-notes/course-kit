// טבלה רחבה: גרירה בעכבר, וסימון שהיא נגללת.
//
// Quartz עוטף כל טבלה ב-<div class="table-container"> שנגלל לצדדים. הטבלה עצמה
// מקבלת את הרוחב שהיא צריכה ולא נדחסת לרוחב העמוד (theme/custom.scss, "טבלאות"),
// ולכן טבלה רחבה יוצאת מהתיבה שלה. הסקריפט הזה עושה אותה נוחה לשימוש:
//
//   - data-scrollable על התיבה כשהטבלה רחבה ממנה, ורק אז: ה-CSS מראה עליה יד
//     פתוחה כשהעכבר מעליה, וסגורה בזמן שגוררים.
//   - גרירה בעכבר ימינה ושמאלה (scrollLeft), בלי לחכות לפס הגלילה. הגרירה מתחילה
//     אחרי כמה פיקסלים, כדי ששורה או קישור שלוחצים עליהם ימשיכו לעבוד, ואחריה
//     הלחיצה שנופלת על הקישור נבלעת. במגע וב-trackpad הדפדפן גולל בעצמו, ולא נוגעים
//     בהם.
//   - תיבה נגללת היא אזור שהמקלדת מגיעה אליו (חצים גוללים אותה) ויש לה שם, לקורא מסך.
//
// ResizeObserver מעדכן את הסימון כשרוחב העמוד, העמודה הצדדית או הגופנים משתנים.
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

export default (() => {
  const TableScroll: QuartzComponent = () => null
  TableScroll.afterDOMLoaded = `
(() => {
  const LABEL = "טבלה, נגללת לצדדים"
  // כמה פיקסלים צריך לזוז כדי שזו תהיה גרירה ולא לחיצה.
  const THRESHOLD = 4
  const ready = new WeakSet()
  let observer

  function sync(box) {
    const scrollable = box.scrollWidth > box.clientWidth + 1
    box.toggleAttribute("data-scrollable", scrollable)
    if (scrollable) {
      box.tabIndex = 0
      box.setAttribute("role", "region")
      box.setAttribute("aria-label", LABEL)
    } else {
      box.removeAttribute("tabindex")
      box.removeAttribute("role")
      box.removeAttribute("aria-label")
    }
  }

  function enableDrag(box) {
    let drag
    let swallow = false

    const down = (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0 || !box.hasAttribute("data-scrollable")) return
      // פס הגלילה של התיבה גולל לבד.
      if (event.clientY - box.getBoundingClientRect().top - box.clientTop > box.clientHeight) return
      drag = { id: event.pointerId, x: event.clientX, left: box.scrollLeft, active: false }
    }
    const move = (event) => {
      if (!drag || event.pointerId !== drag.id) return
      const dx = event.clientX - drag.x
      if (!drag.active) {
        if (Math.abs(dx) < THRESHOLD) return
        drag.active = true
        // רק עכשיו: לכידה מוקדם מדי הייתה מעבירה אליה גם לחיצה רגילה על קישור.
        box.setPointerCapture(event.pointerId)
        box.setAttribute("data-dragging", "")
      }
      // scrollLeft פיזי גם ב-RTL (0 בצד ימין, שלילי כשגוללים שמאלה), והדפדפן חוסם אותו
      // בקצוות. התוכן הולך אחרי העכבר: זזים שמאלה, רואים את מה שמימין.
      box.scrollLeft = drag.left - dx
    }
    const up = (event) => {
      if (!drag || event.pointerId !== drag.id) return
      if (drag.active) {
        box.removeAttribute("data-dragging")
        // אחרי הגרירה מגיעה לחיצה; אם היא לא מגיעה, הדגל נמחק מעצמו.
        swallow = true
        setTimeout(() => { swallow = false }, 0)
      }
      drag = undefined
    }

    box.addEventListener("pointerdown", down)
    box.addEventListener("pointermove", move)
    box.addEventListener("pointerup", up)
    box.addEventListener("pointercancel", up)
    box.addEventListener("click", (event) => {
      if (!swallow) return
      event.preventDefault()
      event.stopPropagation()
    }, true)
    // קישור ותמונה נגררים כברירת מחדל (גרירה של הדפדפן עצמו), וזה היה מפריע לגרירת הטבלה.
    box.addEventListener("dragstart", (event) => event.preventDefault())
  }

  function setup() {
    if (observer) observer.disconnect()
    observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const box = entry.target.closest(".table-container")
        if (box) sync(box)
      }
    })
    for (const box of document.querySelectorAll(".table-container")) {
      if (!ready.has(box)) {
        ready.add(box)
        enableDrag(box)
      }
      // גם התיבה (רוחב העמוד) וגם הטבלה (תוכן וגופנים) משנות אם צריך לגלול.
      observer.observe(box)
      if (box.firstElementChild) observer.observe(box.firstElementChild)
    }
  }

  document.addEventListener("nav", setup)
  document.addEventListener("render", setup)
})()
`
  return TableScroll
}) satisfies QuartzComponentConstructor
