// גרירה בעכבר של כל מה שנגלל לצדדים: טבלה רחבה, ושורת קוד ארוכה (גם בתוך הערה).
//
// טבלה: Quartz עוטף כל טבלה ב-<div class="table-container"> שנגלל לצדדים. הטבלה עצמה
// מקבלת את הרוחב שהיא צריכה ולא נדחסת לרוחב העמוד (theme/custom.scss, "טבלאות"),
// ולכן טבלה רחבה יוצאת מהתיבה שלה. קוד: ה-<code> שבתוך ה-<pre> נגלל כששורה ארוכה
// מהרוחב שלו. ה-<pre> עצמו לא נגלל, ולכן הוא לא המטרה. תרשימי Mermaid (גם הם
// <pre><code>) לא נגררים. הסקריפט הזה עושה את כל אלה נוחים לשימוש:
//
//   - data-scrollable על התיבה כשהתוכן רחב ממנה, ורק אז: ה-CSS מראה עליה יד
//     פתוחה כשהעכבר מעליה, וסגורה בזמן שגוררים (data-hd-drag על <html>, כך
//     שהיד נשארת גם כשהעכבר יוצא מהתיבה).
//   - גרירה בעכבר ימינה ושמאלה (scrollLeft), בלי לחכות לפס הגלילה. הגרירה מתחילה
//     אחרי כמה פיקסלים, כדי ששורה או קישור שלוחצים עליהם ימשיכו לעבוד, ואחריה
//     הלחיצה שנופלת על הקישור נבלעת. בקצה, עם העכבר בתוך התיבה, הגרירה ממשיכה
//     בכיוון ההפוך מיד; עם העכבר מחוץ לתיבה היא נגמרת, ולא חוזרת עד לחיצה חדשה.
//     במגע וב-trackpad הדפדפן גולל בעצמו, ולא נוגעים בהם. כפתור ההעתקה של בלוק
//     קוד (CodeCopy) הוא אח של ה-<code>, לא בתוכו, ולכן לא מתחיל גרירה.
//   - טבלה נגללת היא אזור שהמקלדת מגיעה אליו (חצים גוללים אותה) ויש לה שם, לקורא
//     מסך. בקוד זה כבר קורה מעצמו בדפדפן.
//
// ResizeObserver מעדכן את הסימון כשרוחב העמוד, העמודה הצדדית או הגופנים משתנים.
// בקוד הוא מסתכל על השורה הראשונה ולא על ה-<code>: רוחב ה-<code> קבוע, ורק השורות
// (פריטי רשת באותו רוחב) מתרחבות כששורה ארוכה מהרוחב.
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"

export default (() => {
  const DragScroll: QuartzComponent = () => null
  DragScroll.afterDOMLoaded = `
(() => {
  const LABEL = "טבלה, נגללת לצדדים"
  // כמה פיקסלים צריך לזוז כדי שזו תהיה גרירה ולא לחיצה.
  const THRESHOLD = 4
  const HOSTS = ".table-container, pre > code:not(.mermaid)"
  const ready = new WeakSet()
  // מי מסתכל על מי: ResizeObserver מחזיר את האלמנט שהשתנה (הטבלה, שורת קוד),
  // ואנחנו צריכים את התיבה שלו.
  const hostOf = new WeakMap()
  let observer

  function sync(box) {
    const scrollable = box.scrollWidth > box.clientWidth + 1
    box.toggleAttribute("data-scrollable", scrollable)
    if (!box.matches(".table-container")) return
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

  const root = document.documentElement

  function enableDrag(box) {
    let drag
    let swallow = false

    // העכבר מחוץ לתיבה (בכל אחד מארבעת הצדדים)?
    const outside = (event) => {
      const r = box.getBoundingClientRect()
      return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom
    }
    // הגרירה נגמרת בזמן שהלחצן עוד לחוץ. drag נשאר (ended) עד השחרור, כדי שהלחיצה
    // שאחריו עדיין תיבלע.
    const end = () => {
      drag.ended = true
      root.removeAttribute("data-hd-drag")
    }
    const release = (event) => {
      if (!drag || event.pointerId !== drag.id) return
      if (drag.active) {
        root.removeAttribute("data-hd-drag")
        // אחרי הגרירה מגיעה לחיצה; אם היא לא מגיעה, הדגל נמחק מעצמו.
        swallow = true
        setTimeout(() => { swallow = false }, 0)
      }
      drag = undefined
    }

    const down = (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0 || !box.hasAttribute("data-scrollable")) return
      // פס הגלילה של התיבה גולל לבד.
      if (event.clientY - box.getBoundingClientRect().top - box.clientTop > box.clientHeight) return
      drag = { id: event.pointerId, x: event.clientX, left: box.scrollLeft, active: false, ended: false }
    }
    const move = (event) => {
      if (!drag || event.pointerId !== drag.id) return
      // הלחצן שוחרר מחוץ לחלון והשחרור לא הגיע אלינו: זו לא גרירה יותר.
      if (!(event.buttons & 1)) return release(event)
      if (drag.ended) return
      const dx = event.clientX - drag.x
      if (!drag.active) {
        if (Math.abs(dx) < THRESHOLD) return
        drag.active = true
        // רק עכשיו: לכידה מוקדם מדי הייתה מעבירה אליה גם לחיצה רגילה על קישור.
        try { box.setPointerCapture(event.pointerId) } catch {}
        // סמן הגרירה בכל העמוד: הלכידה לא מחזיקה את הסמן, והוא היה מתחלף בין היד
        // לחץ ולמצביע לפי מה שמתחת לעכבר, כשיוצאים מהתיבה.
        root.setAttribute("data-hd-drag", "")
      }
      // scrollLeft פיזי גם ב-RTL (0 בצד ימין, שלילי כשגוללים שמאלה), והדפדפן חוסם אותו
      // בקצוות. התוכן הולך אחרי העכבר: זזים שמאלה, רואים את מה שמימין.
      const want = drag.left - dx
      box.scrollLeft = want
      if (Math.abs(box.scrollLeft - want) <= 1) return
      // הגענו לקצה והעכבר ממשיך הלאה. מחוץ לתיבה הגרירה נגמרת: היא לא חוזרת עד
      // שלוחצים שוב, כדי שהחזרה של העכבר לא תזיז את הטבלה לצד השני. בתוך התיבה הקצה
      // הוא כמו קיר: מכאן מודדים מחדש, והטבלה זזה אחורה מיד כשהעכבר חוזר.
      if (outside(event)) return end()
      drag.x = event.clientX
      drag.left = box.scrollLeft
    }
    box.addEventListener("pointerdown", down)
    box.addEventListener("pointermove", move)
    box.addEventListener("pointerup", release)
    box.addEventListener("pointercancel", release)
    // לכידה שנגמרה בלי שחרור (למשל החלון איבד פוקוס) היא גם סוף גרירה.
    box.addEventListener("lostpointercapture", release)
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
        const box = hostOf.get(entry.target)
        if (box) sync(box)
      }
    })
    const boxes = [...document.querySelectorAll(HOSTS)].filter((box) => !box.closest("pre")?.querySelector(".mermaid"))
    for (const box of boxes) {
      if (!ready.has(box)) {
        ready.add(box)
        enableDrag(box)
      }
      // גם התיבה (רוחב העמוד) וגם התוכן שבתוכה (טבלה, שורת קוד) משנים אם צריך לגלול.
      for (const el of [box, box.firstElementChild]) {
        if (!el) continue
        hostOf.set(el, box)
        observer.observe(el)
      }
    }
    // גופן הקוד נטען אחרי העמוד, ורוחב השורות משתנה איתו.
    if (document.fonts) document.fonts.ready.then(() => boxes.forEach(sync))
  }

  document.addEventListener("nav", setup)
  document.addEventListener("render", setup)
})()
`
  return DragScroll
}) satisfies QuartzComponentConstructor
