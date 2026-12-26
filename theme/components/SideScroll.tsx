// כל מה שנגלל לצדדים בתוך המאמר: טבלה רחבה, שורת קוד ארוכה (גם בתוך הערה), ציור SketchBit
// רחב מהמסך ונוסחת בלוק רחבה. אין באתר פסי גלילה, ולכן הסקריפט הזה הוא מה שמראה שיש עוד,
// ומה שעושה את הגלילה נוחה. המראה ב-custom.scss ("גלילה לצדדים").
//
// טבלה: Quartz עוטף כל טבלה ב-<div class="table-container"> שנגלל לצדדים. הטבלה עצמה
// מקבלת את הרוחב שהיא צריכה ולא נדחסת לרוחב העמוד (custom.scss, "טבלאות"), ולכן טבלה
// רחבה יוצאת מהתיבה שלה. קוד: ה-<code> שבתוך ה-<pre> נגלל כששורה ארוכה מהרוחב שלו;
// ה-<pre> עצמו לא נגלל, ולכן הוא לא המטרה. ציור: <div class="sketchbit-drawing"> שבתוך
// ה-<figure> (הכיתוב מחוץ לו). נוסחה: <span class="katex-display">. תרשימי Mermaid (גם
// הם <pre><code>) מוקטנים לרוחב העמוד ולא נגללים, ולכן לא כאן.
//
//   - data-scrollable על התיבה כשהתוכן רחב ממנה, ורק אז: ה-CSS מראה עליה יד פתוחה
//     כשהעכבר מעליה, וסגורה בזמן שגוררים (data-hd-drag על <html>, כך שהיד נשארת גם
//     כשהעכבר יוצא מהתיבה).
//   - data-more-start / data-more-end: יש עוד תוכן מעבר לקצה הזה, וה-CSS מדהה אותו, כמו
//     ברשימה שנגללת (ScrollArea.tsx). ההתחלה לפי הכיוון של התיבה: טבלה מתחילה מימין,
//     וקוד, ציור ונוסחה משמאל. scrollLeft הוא 0 בהתחלה ושלילי ב-RTL, ולכן Math.abs.
//     data-rtl על תיבה מימין לשמאל, כדי שה-CSS ידע לאיזה צד הדהייה. לא :dir() ב-CSS:
//     הבנייה של Quartz הופכת אותו ל-:lang(he), וקוד, ציור ונוסחה הם ltr רק ב-direction.
//   - חצים, רק לעכבר: כשהעכבר מעל תיבה שנגללת מופיע חץ עגול על כל קצה שיש מעבר לו עוד,
//     ולחיצה עליו גוללת בערך שני שלישים מהרוחב. זוג חצים אחד לכל העמוד (.hd-side-arrows),
//     שעובר לתיבה שהעכבר מעליה: הוא מעל העמוד (position: fixed, באותו מלבן כמו התיבה),
//     ולכן לא נגלל איתה ולא נחתך בה. לגובה הוא באמצע החלק הגלוי של התיבה, כך שגם בבלוק
//     קוד ארוך מהמסך החצים במסך. בבלוק קוד נמוך מדי בשביל שניהם, החץ שבצד כפתור ההעתקה
//     (CodeCopy) עובר לידו ולא עליו. במגע אין חצים: החלקה באצבע גוללת, והדהייה מספיקה.
//   - גרירה בעכבר ימינה ושמאלה (scrollLeft), בלי לחכות לפס הגלילה. הגרירה מתחילה
//     אחרי כמה פיקסלים, כדי ששורה או קישור שלוחצים עליהם ימשיכו לעבוד, ואחריה
//     הלחיצה שנופלת על הקישור נבלעת. בקצה, עם העכבר בתוך התיבה, הגרירה ממשיכה
//     בכיוון ההפוך מיד; עם העכבר מחוץ לתיבה היא נגמרת, ולא חוזרת עד לחיצה חדשה.
//     במגע וב-trackpad הדפדפן גולל בעצמו, ולא נוגעים בהם. כפתור ההעתקה של בלוק
//     קוד הוא אח של ה-<code>, לא בתוכו, ולכן לא מתחיל גרירה.
//   - ציור שכמעט נכנס: בטלפון ובטאבלט ציור לא קטן מ---hd-drawing-min מהגודל שלו
//     (custom.scss), ומה שרחב יותר נגלל. ציור שבגודל הזה רחב מהתיבה רק בקצת (עד FIT)
//     מקבל data-fit, ומוקטן עוד קצת, לרוחב התיבה, במקום להיגלל כמה פיקסלים.
//   - טבלה, ציור ונוסחה שנגללים הם אזור שהמקלדת מגיעה אליו (חצים גוללים אותו) ויש לו
//     שם, לקורא מסך. בקוד זה כבר קורה מעצמו בדפדפן.
//
// ResizeObserver מעדכן את הסימונים כשרוחב העמוד, העמודה הצדדית או הגופנים משתנים.
// בקוד הוא מסתכל על השורה הראשונה ולא על ה-<code>: רוחב ה-<code> קבוע, ורק השורות
// (פריטי רשת באותו רוחב) מתרחבות כששורה ארוכה מהרוחב.
//
// theme/site.ts מציב אותו פעם אחת בעמודה הימנית. הוא לא מצייר שם כלום: את החצים הוא
// מוסיף ל-<body> בעצמו.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"
import { CALM } from "./motion"

export default (() => {
  const SideScroll: QuartzComponent = () => null
  SideScroll.afterDOMLoaded = `
if (!window.__hdSideScroll) {
  window.__hdSideScroll = true

  const HOSTS = ".table-container, pre > code:not(.mermaid), figure.sketchbit > .sketchbit-drawing, .katex-display"
  // השם של אזור שנגלל, לקורא מסך (קוד: הדפדפן מטפל בו לבד).
  const LABELS = [
    [".table-container", "טבלה, נגללת לצדדים"],
    [".sketchbit-drawing", "ציור, נגלל לצדדים"],
    [".katex-display", "נוסחה, נגללת לצדדים"],
  ]
  // כמה פיקסלים צריך לזוז כדי שזו תהיה גרירה ולא לחיצה.
  const THRESHOLD = 4
  // פחות מזה מהקצה נחשב "בקצה" (עיגול של פיקסלים בזום ובמסכים צפופים).
  const SLACK = 2
  // ציור שבגודל המינימלי שלו רחב מהתיבה עד פי זה מוקטן לרוחבה.
  const FIT = 1.1
  // לחיצה על חץ גוללת את החלק הזה מהרוחב של התיבה.
  const STEP = 0.7
  // Lucide chevron-right (ISC License). ה-CSS הופך אותו בחץ שמצביע שמאלה.
  const CHEVRON = '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>'

  const ready = new WeakSet()
  // מי מסתכל על מי: ResizeObserver מחזיר את האלמנט שהשתנה (הטבלה, שורת קוד),
  // ואנחנו צריכים את התיבה שלו.
  const hostOf = new WeakMap()
  let observer

  function fit(box) {
    if (!box.matches(".sketchbit-drawing")) return
    const style = getComputedStyle(box)
    // 0 במחשב, שבו ציור תמיד מוקטן לרוחב העמוד.
    const min = parseFloat(style.getPropertyValue("--hd-drawing-min")) || 0
    const smallest = (parseFloat(style.getPropertyValue("--drawing-width")) || 0) * min
    box.toggleAttribute("data-fit", smallest > box.clientWidth && smallest <= box.clientWidth * FIT)
  }

  function mark(box) {
    const scrollable = box.hasAttribute("data-scrollable")
    const at = Math.abs(box.scrollLeft)
    box.toggleAttribute("data-more-start", scrollable && at > SLACK)
    box.toggleAttribute("data-more-end", scrollable && at + box.clientWidth < box.scrollWidth - SLACK)
    if (box === current) update()
  }

  function sync(box) {
    // קודם ההקטנה: היא משנה אם הציור עוד רחב מהתיבה.
    fit(box)
    const scrollable = box.scrollWidth > box.clientWidth + 1
    box.toggleAttribute("data-scrollable", scrollable)
    box.toggleAttribute("data-rtl", scrollable && getComputedStyle(box).direction === "rtl")
    mark(box)
    const label = LABELS.find(([selector]) => box.matches(selector))
    if (!label) return
    if (scrollable) {
      box.tabIndex = 0
      box.setAttribute("role", "region")
      box.setAttribute("aria-label", label[1])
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

  // ---------------------------------------------------------------- החצים

  // התיבה שהעכבר מעליה, והחצים שלה.
  let current
  const arrows = document.createElement("div")
  arrows.className = "hd-side-arrows"
  // לעכבר בלבד: המקלדת וקורא מסך גוללים את התיבה עצמה.
  arrows.setAttribute("aria-hidden", "true")
  for (const edge of ["start", "end"]) {
    const button = document.createElement("button")
    button.type = "button"
    button.className = "hd-side-more"
    button.dataset.edge = edge
    button.tabIndex = -1
    button.innerHTML = CHEVRON
    button.addEventListener("click", () => {
      if (!current) return
      // לכיוון הסוף: ימינה ב-LTR, שמאלה ב-RTL.
      const rtl = getComputedStyle(current).direction === "rtl"
      const sign = (edge === "end" ? 1 : -1) * (rtl ? -1 : 1)
      current.scrollBy({ left: sign * current.clientWidth * STEP, behavior: ${CALM} ? "auto" : "smooth" })
    })
    arrows.append(button)
  }

  function place() {
    if (!current || !current.isConnected || !current.hasAttribute("data-scrollable")) return hide()
    const r = current.getBoundingClientRect()
    // החלק של התיבה שבמסך.
    const top = Math.max(r.top, 0)
    const bottom = Math.min(r.bottom, innerHeight)
    arrows.toggleAttribute("data-shown", bottom - top > 0)
    // dir למאפיינים הלוגיים (inset-inline-*), ו-data-rtl לכיוון של החץ (custom.scss).
    arrows.dir = getComputedStyle(current).direction
    arrows.toggleAttribute("data-rtl", arrows.dir === "rtl")
    Object.assign(arrows.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" })
    const middle = (top + bottom) / 2
    arrows.style.setProperty("--hd-mid", middle - r.top + "px")
    arrows.toggleAttribute("data-start", current.hasAttribute("data-more-start"))
    arrows.toggleAttribute("data-end", current.hasAttribute("data-more-end"))
    // בלוק קוד: החץ שבצד כפתור ההעתקה עובר לידו, אם הוא היה עליו.
    const copy = current.parentElement && current.parentElement.querySelector(":scope > .hd-copy")
    const half = arrows.lastElementChild.offsetHeight / 2 + 4
    const c = copy && copy.getBoundingClientRect()
    const beside = !!c && middle + half > c.top && middle - half < c.bottom
    arrows.toggleAttribute("data-beside", beside)
    if (beside) {
      arrows.style.setProperty("--hd-beside-top", (c.top + c.bottom) / 2 - r.top + "px")
      arrows.style.setProperty("--hd-beside-end", r.right - c.left + "px")
    }
  }

  // לכל היותר פעם בפריים: גלילה מגיעה בהרבה אירועים.
  let frame = 0
  function update() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; place() })
  }
  function show(box) {
    current = box
    // מעבר לעמוד אחר מחליף את כל ה-<body> (SPA), ואיתו את החצים.
    if (!arrows.isConnected) document.body.append(arrows)
    place()
  }
  function hide() {
    current = undefined
    arrows.removeAttribute("data-shown")
  }

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return
    const box = event.target.closest(HOSTS)
    if (box && box !== current && ready.has(box) && box.hasAttribute("data-scrollable")) show(box)
  }, { passive: true })
  // יציאה מהתיבה אל החצים שלה (או מהם אליה) היא לא יציאה.
  document.addEventListener("pointerout", (event) => {
    if (!current || !(event.target instanceof Node)) return
    const inside = (node) => node instanceof Node && (current.contains(node) || arrows.contains(node))
    if (inside(event.target) && !inside(event.relatedTarget)) hide()
  }, { passive: true })
  // גלילה של העמוד מזיזה את התיבה, וגלילה של התיבה משנה את הקצוות שלה.
  document.addEventListener("scroll", (event) => {
    if (ready.has(event.target)) mark(event.target)
    if (current) update()
  }, { capture: true, passive: true })
  window.addEventListener("resize", () => { if (current) update() }, { passive: true })

  // ---------------------------------------------------------------- בכל עמוד

  function setup() {
    hide()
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
      // גם התיבה (רוחב העמוד) וגם התוכן שבתוכה (טבלה, שורת קוד, ציור) משנים אם צריך לגלול.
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
}
`
  return SideScroll
}) satisfies QuartzComponentConstructor
