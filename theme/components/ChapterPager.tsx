// בסוף כל פרק: הפרק הקודם והפרק הבא, לפי סדר הקריאה. ב-RTL "הקודם" בצד ימין
// עם חץ ימינה, ו"הבא" בצד שמאל עם חץ שמאלה, כמו דפים בספר עברי.
// גם במקלדת: N לפרק הבא ו-P לפרק הקודם (Shortcuts.tsx).

import type { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../../quartz/components/types"
import { resolveRelative, type FullSlug } from "../../quartz/util/path"
import { neighbours } from "./chapters"
import { Icon } from "./icons"

const ChapterPager: QuartzComponent = ({ fileData, allFiles }: QuartzComponentProps) => {
  const slug = fileData.slug as FullSlug
  if (slug === "index" || slug === "404") return null
  const { previous, next } = neighbours(allFiles, slug)
  if (!previous && !next) return null
  return (
    <nav class="hd-pager" aria-label="ניווט בין פרקים">
      {previous ? (
        <a class="hd-pager-link hd-pager-previous" href={resolveRelative(slug, previous.slug as FullSlug)} rel="prev">
          <span class="hd-pager-label">
            <Icon name="arrowBack" class="hd-back" />
            הפרק הקודם
          </span>
          <span class="hd-pager-title">{previous.title}</span>
        </a>
      ) : (
        <span />
      )}
      {next && (
        <a class="hd-pager-link hd-pager-next" href={resolveRelative(slug, next.slug as FullSlug)} rel="next">
          <span class="hd-pager-label">
            הפרק הבא
            <Icon name="arrowForward" class="hd-forward" />
          </span>
          <span class="hd-pager-title">{next.title}</span>
        </a>
      )}
    </nav>
  )
}

export default (() => ChapterPager) satisfies QuartzComponentConstructor
