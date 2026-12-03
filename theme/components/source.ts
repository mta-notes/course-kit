import type { QuartzComponentProps } from "../../quartz/components/types"

/**
 * הנתיב בריפו של הקובץ שממנו העמוד בא, מקודד לכתובת: קובץ הכספת (sourceFile, שהייבוא כותב
 * כשהכספת בתוך הריפו), ובלעדיו הקובץ שב-content/. encode מקודד כל חלק של הנתיב.
 */
export function repoFile(
  fileData: QuartzComponentProps["fileData"],
  contentDir: string,
  encode: (part: string) => string = encodeURIComponent,
): string | undefined {
  const source = fileData.frontmatter?.sourceFile
  const relativePath = fileData.relativePath as string | undefined
  if (!relativePath) return undefined
  const path = typeof source === "string" ? source : `${contentDir}/${relativePath}`
  return path.split("/").map(encode).join("/")
}

/** מקודד רק את מה ששובר כתובת, ומשאיר עברית כמו שהיא. */
export function keepHebrew(part: string): string {
  return part.replace(/[ %#?]/g, (char) => encodeURIComponent(char))
}
