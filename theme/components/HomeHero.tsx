// עמוד הבית לא מציג ראש משלו: רק את content/index.md. הרכיב משאיר יעד ריק ל-#hd-content
// (קישור הדילוג והמקש Esc). ה-lead לא מוצג, והוא תיאור האתר (description) במנועי חיפוש.

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"

interface Options {
  lead: string
  /** שדות ישנים, שכבר לא מוצגים. אפשר למחוק אותם מ-course.ts. */
  eyebrow?: string
  title?: string
  titleAccent?: string
  primary?: unknown
  secondary?: unknown
}

export default ((opts: Options) => {
  const HomeHero: QuartzComponent = ({ fileData }: QuartzComponentProps) => {
    if (fileData.slug !== "index") return null
    return (
      <div class="hd-hero" id="hd-content" tabindex={-1} />
    )
  }
  return HomeHero
}) satisfies QuartzComponentConstructor<Options>
