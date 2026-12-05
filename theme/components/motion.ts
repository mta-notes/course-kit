// האם להפחית תנועה: כשהמכשיר מבקש את זה (prefers-reduced-motion). לסקריפטים שרצים
// בדפדפן: ביטוי שאפשר להציב בכל מקום, למשל
//   if (!${CALM}) element.animate(…)

export const CALM = `window.matchMedia("(prefers-reduced-motion: reduce)").matches`
