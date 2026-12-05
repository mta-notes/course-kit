// הקישורים ששייכים לעמוד ולא לאתר: לדווח על טעות ולערוך את העמוד. theme/site.ts
// מציב את הרכיב פעמיים, וה-CSS מציג את המתאים לרוחב המסך:
//   - "rail": בעמודה הצדדית, מתחת לתוכן העניינים ולגרף, בקבוצה "העמוד הזה".
//   - "end": מתחת למאמר, ברוחבים שבהם העמודה הצדדית מוסתרת: אותם שני קישורים.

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

const Links = ({ links }: { links: Link[] }) => (
  <>
    {links.map((link) => (
      <a href={link.href}>
        <Icon name={link.icon} />
        <Label text={link.text} short={link.short} />
      </a>
    ))}
  </>
)

export default ((opts: Options) => {
  const PageActions: QuartzComponent = ({ fileData }: QuartzComponentProps) => {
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

    const links: Link[] = [
      {
        text: "לדווח על טעות",
        short: "טעות",
        href: `${repo}/issues/new?${report.toString().replaceAll("+", "%20")}`,
        icon: "bug",
      },
      { text: "לערוך את העמוד", short: "לערוך", href: `${repo}/edit/${opts.branch}/${file}`, icon: "pencil" },
    ]

    if (opts.place === "end") {
      return (
        <aside class="hd-page-actions hd-page-actions-end" aria-label="העמוד הזה">
          <Links links={links} />
        </aside>
      )
    }

    return (
      <aside class="hd-page-actions hd-page-actions-rail" aria-labelledby="hd-rail-title">
        <section class="hd-rail-group">
          <h3 id="hd-rail-title">העמוד הזה</h3>
          <Links links={links} />
        </section>
      </aside>
    )
  }
  return PageActions
}) satisfies QuartzComponentConstructor<Options>
