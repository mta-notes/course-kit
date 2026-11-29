// ראש עמוד הבית: שורת פתיחה, כותרת, משפט הסבר ושני כפתורים.
// בשאר העמודים הרכיב לא מצייר כלום.

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"
import { resolveRelative, type FullSlug } from "../../quartz/util/path"
import { chapterGroups } from "./chapters"
import { Icon, type IconName } from "./icons"

interface Options {
  /** השורה הקטנה מעל הכותרת. */
  eyebrow: string
  /** הכותרת, והמילים שבסופה שמצוירות בצבע המבטא. */
  title: string
  titleAccent: string
  lead: string
  /** הכפתור הראשי. בלי href הוא מוביל לפרק הראשון. */
  primary: { text: string; href?: string }
  secondary: { text: string; href: string; icon: IconName }
}

export default ((opts: Options) => {
  const HomeHero: QuartzComponent = ({ fileData, allFiles }: QuartzComponentProps) => {
    const slug = fileData.slug as FullSlug
    if (slug !== "index") return null
    // הפרק הראשון לפי סדר הקריאה (פרק 01).
    const first = chapterGroups(allFiles)[0]?.chapters[0]
    const primaryHref = opts.primary.href ?? (first ? resolveRelative(slug, first.slug as FullSlug) : "#")
    return (
      <section class="hd-hero" id="hd-content" tabindex={-1} aria-labelledby="hd-hero-title">
        <div class="hd-hero-text">
          <p class="hd-hero-eyebrow">
            <span class="hd-hero-badge" aria-hidden="true">
              א
            </span>
            {opts.eyebrow}
          </p>
          <h1 id="hd-hero-title">
            {opts.title} <span class="hd-hero-accent">{opts.titleAccent}</span>
          </h1>
          <p class="hd-hero-lead">{opts.lead}</p>
          <div class="hd-hero-actions">
            <a class="hd-button hd-button-primary" href={primaryHref}>
              {opts.primary.text}
              <Icon name="arrowForward" class="hd-forward" />
            </a>
            <a class="hd-button" href={opts.secondary.href}>
              <Icon name={opts.secondary.icon} />
              {opts.secondary.text}
            </a>
          </div>
        </div>
      </section>
    )
  }
  return HomeHero
}) satisfies QuartzComponentConstructor<Options>
