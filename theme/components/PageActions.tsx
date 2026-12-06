// הקישורים ששייכים לעמוד ולא לאתר: לדווח על טעות, לערוך את העמוד, ולהדפיס אותו.
// theme/site.ts מציב את הרכיב פעמיים, וה-CSS מציג את המתאים לרוחב המסך:
//   - "rail": בעמודה הצדדית, מתחת לתוכן העניינים ולגרף, בקבוצה "העמוד הזה".
//   - "end": מתחת למאמר, ברוחבים שבהם העמודה הצדדית מוסתרת: אותם קישורים.
//
// "להדפיס את העמוד" פותח את חלון ההדפסה של הדפדפן, ושם גם שומרים כ-PDF (היעד "שמירה
// כ-PDF"). אין קובץ PDF מוכן: הדפדפן מצייר את העמוד עצמו, ולכן העברית, הנוסחאות,
// הציורים וההערות יוצאים כמו באתר. מה מודפס ואיך: "הדפסה" בסוף custom.scss.

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"
import { Icon, type IconName } from "./icons"
import { repoFile } from "./source"

interface Link {
  text: string
  /** החלק של text שנשאר גלוי בטלפון צר (custom.scss, .hd-trim); השאר מוסתר רק מהעין. */
  short: string
  href: string
  icon: IconName
}

interface Options {
  repository: string
  /** הכתובת של האתר בלי https://, לקישור לעמוד בשדה של הדיווח על טעות. */
  baseUrl: string
  branch: string
  contentDir: string
  place: "rail" | "end"
  /** "ללמוד עם AI" (AskAI.tsx): מוצג ראשון בקבוצה, והסקריפט שלו נטען יחד עם זה של הרכיב הזה. */
  ask?: QuartzComponent
}

// הטקסט, כשמה שמסביב ל-short עטוף ב-.hd-trim: בטלפון צר רואים רק את short, וקורא
// מסך ממשיך לקרוא את הכול.
const Label = ({ text, short }: { text: string; short: string }) => {
  const at = text.indexOf(short)
  const before = text.slice(0, at)
  const after = text.slice(at + short.length)
  return (
    <span>
      {before && <span class="hd-trim">{before}</span>}
      {short}
      {after && <span class="hd-trim">{after}</span>}
    </span>
  )
}

// הסדר: ללמוד עם AI, להדפיס, לערוך, לדווח על טעות.
const Links = ({ links, print, ask }: { links: Link[]; print: boolean; ask: any }) => (
  <>
    {ask}
    {print && (
      <button type="button" class="hd-print">
        <Icon name="printer" />
        <Label text="להדפיס את העמוד" short="להדפיס" />
      </button>
    )}
    {links.map((link) => (
      <a href={link.href}>
        <Icon name={link.icon} />
        <Label text={link.text} short={link.short} />
      </a>
    ))}
  </>
)

export default ((opts: Options) => {
  const Ask = opts.ask
  const PageActions: QuartzComponent = (props: QuartzComponentProps) => {
    const { fileData } = props
    const ask = Ask ? <Ask {...props} /> : null
    const file = repoFile(fileData, opts.contentDir)
    if (!file || fileData.slug === "404") return null
    const repo = `https://github.com/${opts.repository}`
    const title = String(fileData.frontmatter?.title ?? "")
    const slug = String(fileData.slug ?? "")
    const page = `https://${opts.baseUrl}/${encodeURI(slug.replace(/(^|\/)index$/, "$1"))}`
    // הדיווח נפתח בטופס report.yml (בריפו mta-notes/.github, ראו GUIDE.md), עם הכתובת
    // של העמוד כבר בשדה החובה "הקישור לעמוד" (המפתח page הוא ה-id של השדה בטופס),
    // וכותרת עם שם הפרק. הקורא משלים רק מה הטעות.
    const report = new URLSearchParams({
      template: "report.yml",
      title: `[טעות] ${title}: `,
      page,
    })

    // בעמוד הבית אין הדפסה (כמו שאין שם "ללמוד עם AI"); Ctrl/Cmd+P נשאר של הדפדפן.
    const print = slug !== "index"

    const links: Link[] = [
      { text: "לערוך את העמוד", short: "לערוך", href: `${repo}/edit/${opts.branch}/${file}`, icon: "pencil" },
      {
        text: "לדווח על טעות",
        short: "טעות",
        href: `${repo}/issues/new?${report.toString().replaceAll("+", "%20")}`,
        icon: "bug",
      },
    ]

    if (opts.place === "end") {
      return (
        <aside class="hd-page-actions hd-page-actions-end" aria-label="העמוד הזה">
          <Links links={links} print={print} ask={ask} />
        </aside>
      )
    }

    return (
      <aside class="hd-page-actions hd-page-actions-rail" aria-labelledby="hd-rail-title">
        <section class="hd-rail-group">
          <h3 id="hd-rail-title">העמוד הזה</h3>
          <Links links={links} print={print} ask={ask} />
        </section>
      </aside>
    )
  }
  // מאזין אחד לכל העמוד, ולכן גם אחרי מעבר עמוד (SPA) ובשני המקומות של הכפתור.
  //
  // דף מודפס תמיד במראה הבהיר, גם כשהאתר כהה. תרשימי Mermaid מצטיירים מחדש במראה החדש
  // (themechange), אבל לא מיד, ולכן הכפתור, וגם Ctrl/Cmd+P, מחליפים למראה הבהיר,
  // מחכים שהתרשימים יסיימו (data-processed, עד 2 שניות), ורק אז פותחים את חלון
  // ההדפסה. אחרי ההדפסה המראה חוזר. הדפסה מהתפריט של הדפדפן עוברת רק דרך beforeprint,
  // שבו אי אפשר לחכות: הדף בהיר, ותרשים Mermaid נשאר בצבעים של המראה הכהה.
  // ההחלפה בלי מעברים (hd-theme-switch, כמו בהגדרות האתר).
  //
  // טבלה או נוסחה רחבות מהדף (טבלה של עשר עמודות מספרים לא נשברת לשורות) מוקטנות
  // לפני ההדפסה (zoom) לרוחב של דף, וחוזרות לגודלן אחריה. בלי זה Chrome מקטין את
  // כל הדף כדי שהן ייכנסו, וב-RTL מה שבולט שמאלה פשוט נחתך. הרוחב של דף: A4 פחות
  // השוליים של @page ב-custom.scss, קצת פחות מ-18 ס"מ.
  //
  // האייקון של הערה הוא CSS mask (של Quartz), ו-Safari לא מדפיס mask: האייקון יוצא
  // בשחור על ריבוע בצבע של ההערה. לכן לפני ההדפסה כל אייקון כזה מקבל את ה-SVG שלו
  // (מתוך ה-mask עצמו, כך שגם אייקונים של Callout Studio) כאלמנט, בצבע של ההערה
  // (.hd-print-icon ב-custom.scss), ואחריה הוא חוזר להיות ריק.
  PageActions.afterDOMLoaded = `
if (!window.__hdPrint) {
  window.__hdPrint = true
  const root = document.documentElement
  let saved = null
  const setTheme = (theme) => {
    root.classList.add("hd-theme-switch")
    root.setAttribute("saved-theme", theme)
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme } }))
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("hd-theme-switch")))
  }
  const toLight = () => {
    const theme = root.getAttribute("saved-theme")
    if (saved !== null || !theme || theme === "light") return false
    saved = theme
    setTheme("light")
    return true
  }
  const drawn = () =>
    new Promise((resolve) => {
      const until = performance.now() + 2000
      const check = () => {
        const waiting = [...document.querySelectorAll("code.mermaid")].some((code) => !code.hasAttribute("data-processed"))
        if (!waiting || performance.now() > until) requestAnimationFrame(() => resolve())
        else requestAnimationFrame(check)
      }
      requestAnimationFrame(check)
    })
  const print = async () => {
    if (toLight()) await drawn()
    window.print()
  }
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest(".hd-print")) print()
  })
  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "p" && document.querySelector(".hd-print")) {
      event.preventDefault()
      print()
    }
  })
  const PAGE_WIDTH = 680
  let fitted = []
  const fit = () => {
    for (const wide of document.querySelectorAll(".table-container > table, .katex-display > .katex")) {
      const width = Math.max(wide.getBoundingClientRect().width, wide.scrollWidth)
      if (width <= PAGE_WIDTH) continue
      wide.style.zoom = String(Math.floor((PAGE_WIDTH / width) * 1000) / 1000)
      fitted.push(wide)
    }
  }
  let icons = []
  const inlineIcons = () => {
    for (const icon of document.querySelectorAll(".callout-icon")) {
      if (icon.childElementCount) continue
      const match = /url\\(["']?data:image\\/svg\\+xml(;base64)?,(.*?)["']?\\)$/.exec(getComputedStyle(icon).maskImage || "")
      if (!match) continue
      let svg
      try {
        svg = match[1] ? atob(match[2]) : decodeURIComponent(match[2])
      } catch {
        continue
      }
      const parsed = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement
      if (parsed.nodeName !== "svg") continue
      parsed.setAttribute("aria-hidden", "true")
      icon.replaceChildren(document.importNode(parsed, true))
      icon.classList.add("hd-print-icon")
      icons.push(icon)
    }
  }
  addEventListener("beforeprint", () => {
    toLight()
    fit()
    inlineIcons()
  })
  addEventListener("afterprint", () => {
    if (saved !== null) setTheme(saved)
    saved = null
    for (const wide of fitted) wide.style.removeProperty("zoom")
    fitted = []
    for (const icon of icons) {
      icon.classList.remove("hd-print-icon")
      icon.replaceChildren()
    }
    icons = []
  })
}
`
  if (Ask?.afterDOMLoaded) PageActions.afterDOMLoaded += "\n" + Ask.afterDOMLoaded
  return PageActions
}) satisfies QuartzComponentConstructor<Options>
