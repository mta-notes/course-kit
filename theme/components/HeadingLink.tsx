// לחיצה על אייקון השרשרת שליד כותרת מעתיקה ללוח את הקישור לסעיף, ומקפיצה בתחתית
// המסך הודעה קצרה (toast) שהוא הועתק. ולא יותר: העמוד לא זז אל הכותרת, והכתובת
// בשורת הכתובת לא משתנה. לחיצה עם מקש (לשונית חדשה, חלון חדש) נשארת של הדפדפן.
// את המחלקה ואת הטולטיפ מוסיף לקישור theme/transforms/headingAnchors.ts, ואת
// ההודעה מציג toast.ts.
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"
import { WRITE_CLIPBOARD } from "./clipboard"
import { SHOW_TOAST } from "./toast"

export default (() => {
  const HeadingLink: QuartzComponent = () => null
  HeadingLink.afterDOMLoaded = `
if (!window.__hdHeadingLink) {
  window.__hdHeadingLink = true

  ${WRITE_CLIPBOARD}
  ${SHOW_TOAST}

  document.addEventListener("click", (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = event.target instanceof Element && event.target.closest("a.hd-heading-link")
    if (!link) return
    // לא הדפדפן ולא הנתב של Quartz (שמאזין על window, אחרי document) עוברים לסעיף.
    event.preventDefault()
    event.stopPropagation()
    write(link.href).then((ok) => toast(ok ? "הקישור הועתק" : "לא הצלחתי להעתיק את הקישור", !ok))
  })
}
`
  return HeadingLink
}) satisfies QuartzComponentConstructor
