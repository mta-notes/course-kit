// תמונה שעוד לא נטענה מוסתרת, ובשנייה שהיא מוכנה היא נכנסת בהדרגה (fade),
// במקום להופיע בבת אחת באמצע הקריאה. תמונה שכבר בזיכרון של הדפדפן לא נוגעים
// בה, והעמוד לא זז: הרווח שלה נשמר, רק השקיפות משתנה (custom.scss, "תמונות").
// ללא JavaScript או עם "פחות תנועה" התמונה מופיעה כרגיל.
//
// לא מצייר כלום. theme/site.ts מציב אותו פעם אחת בעמודה הימנית.

import type { QuartzComponent, QuartzComponentConstructor } from "../../quartz/components/types"
import { CALM } from "./motion"

export default (() => {
  const ImageFade: QuartzComponent = () => null
  ImageFade.afterDOMLoaded = `
if (!window.__hdImageFade) {
  window.__hdImageFade = true
  const setup = () => {
    if (${CALM}) return
    for (const img of document.querySelectorAll("article img")) {
      if (img.complete) continue
      img.classList.add("hd-img-pending")
      const done = () => img.classList.remove("hd-img-pending")
      img.addEventListener("load", done, { once: true })
      img.addEventListener("error", done, { once: true })
    }
  }
  document.addEventListener("nav", setup)
}
`
  return ImageFade
}) satisfies QuartzComponentConstructor
