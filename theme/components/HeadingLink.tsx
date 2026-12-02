// לחיצה על אייקון השרשרת שליד כותרת מעתיקה ללוח את הקישור לסעיף, ומקפיצה בתחתית
// המסך הודעה קצרה (toast) שהוא הועתק. הניווט הרגיל לסעיף (Quartz) נשאר כמו שהוא.
// את המחלקה ואת הטולטיפ מוסיף לקישור theme/transforms/headingAnchors.ts, והעיצוב
// של ההודעה ב-custom.scss ("הודעה קופצת").
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"
import { WRITE_CLIPBOARD } from "./clipboard"

export default (() => {
  const HeadingLink: QuartzComponent = () => null
  HeadingLink.afterDOMLoaded = `
if (!window.__hdHeadingLink) {
  window.__hdHeadingLink = true
  let box
  let timer

  ${WRITE_CLIPBOARD}

  function toast(message, failed) {
    // מעבר עמוד מחליף את ה-body, ויכול לקחת את ההודעה איתו.
    if (!box || !box.isConnected) {
      box = document.createElement("div")
      box.className = "hd-toast"
      box.setAttribute("role", "status")
      document.body.append(box)
      box.offsetWidth // כדי שגם ההופעה הראשונה תהיה באנימציה
    }
    box.textContent = message
    box.toggleAttribute("data-failed", failed)
    box.dataset.open = ""
    clearTimeout(timer)
    timer = setTimeout(() => delete box.dataset.open, 2200)
  }

  document.addEventListener("click", (event) => {
    // לחיצה עם מקש (לשונית חדשה, חלון חדש) נשארת של הדפדפן.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = event.target instanceof Element && event.target.closest("a.hd-heading-link")
    if (!link) return
    // הכתובת נקראת עכשיו, לפני ש-Quartz מעדכן את שורת הכתובת.
    write(link.href).then((ok) => toast(ok ? "הקישור הועתק" : "לא הצלחתי להעתיק את הקישור", !ok))
  })
}
`
  return HeadingLink
}) satisfies QuartzComponentConstructor
