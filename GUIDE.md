<div dir="rtl">

# המדריך לאתרי הקורסים של mta-notes

כל מה שצריך לדעת כדי לערוך קורס קיים, לפתוח קורס חדש או לשנות משהו בכל האתרים בבת אחת. ההסברים המפורטים נמצאים בהערות שבראש כל קובץ; כאן התמונה הכוללת, ואיפה לחפש.

## מה יש איפה

| | |
| --- | --- |
| הארגון | [github.com/mta-notes](https://github.com/orgs/mta-notes/repositories) |
| הבסיס (הריפו הזה) | `mta-notes/quartz-hebrew`: העיצוב, הרכיבים, הגדרות Quartz ותהליך הבנייה, משותפים לכל הקורסים |
| קורס | ריפו לכל קורס: `algorithms`, `computer-architecture`, `deep-learning`, `java`, `kaplat`, `patmal`, `statistics` |
| אתר של קורס | `https://mta-notes.github.io/<שם הריפו>/` |
| העותקים המקומיים | `~/Documents/GitHub/<שם הריפו>` (deep-learning נמצא ב-`deep-learning-mta`) |

ריפו קורס מכיל רק את מה שייחודי לו. כל השאר נמשך מהבסיס בכל בנייה, ולכן **שינוי בבסיס מגיע לכל הקורסים**.

## ריפו של קורס

| קובץ | מה הוא |
| --- | --- |
| `course.ts` | ההגדרות היחידות שחובה: שם, ריפו, כתובת, אייקון (`icon`, שם מ-[Lucide](https://lucide.dev/icons) או קובץ), צבע (`color`), והטקסטים של עמוד הבית |
| `content/` | העמודים, ב-Markdown של Obsidian. `index.md` הוא עמוד הבית |
| `overrides/` | אופציונלי: `custom.scss`, `config.yaml` (מתמזג מעל `quartz.config.yaml` של הבסיס), `static/`. ההסבר ב-`course-template/overrides/README.md` |
| `theme-version.txt` | איזה ענף או תג של הבסיס למשוך (`main`) |
| `build.sh`, `dev.sh` | בנייה ותצוגה מקומית; שניהם קוראים לסקריפטים של הבסיס |
| `.github/workflows/deploy.yml` | בכל push ל-main: בונה ומפרסם ב-GitHub Pages, דרך `build-course.yml` של הבסיס |
| `scripts/import-notes.mjs` | רק בחלק מהקורסים: מייבא את `content/` מהכספת של Obsidian (למטה) |
| `README.md` | רק הקישור לאתר |

`.theme/`, `quartz/` ו-`public/` נוצרים בבנייה ולא נשמרים ב-Git. אל תערכו אותם: `.theme/` נדרס בכל הרצה.

## איך אתר נבנה

1. `build.sh` (או `dev.sh`) של הקורס משכפל את הבסיס ל-`.theme/`, בענף שב-`theme-version.txt`. עם `THEME_DIR=../quartz-hebrew` הוא משתמש בעותק המקומי של הבסיס כמו שהוא.
2. `scripts/setup-quartz.sh` של הבסיס מתקין את Quartz בגרסה שב-`quartz-version.txt` לתוך `quartz/` של הקורס (פעם אחת, ומחדש כשהגרסה משתנה).
3. `scripts/assemble.mjs` מעתיק לתוכו את `theme/`, את `course.ts` (בתור `quartz.ts`), את `quartz.config.yaml` ממוזג עם `overrides/config.yaml`, את `custom.scss` של הבסיס ואחריו של הקורס, ואת הקבצים הסטטיים.
4. Quartz בונה את `content/` אל `public/`.

בכל push ל-main של הבסיס, `.github/workflows/rebuild-courses.yml` מריץ את `deploy.yml` בכל קורס, כלומר בכל ריפו בארגון שיש בו `deploy.yml`. אין רשימה לתחזק. ההרשאה באה מהאפליקציה **mta-notes-rebuild**: GitHub App של הארגון (App ID 5981854), מותקנת על All repositories, עם הרשאה אחת בלבד, Actions: Read and write. המפתח שלה שמור בבסיס ב-secret בשם `COURSES_APP_KEY`, והיא נותנת לכל ריצה טוקן שתקף לשעה. אם משהו לא בסדר (המפתח חסר, האפליקציה לא מותקנת, קורס לא נבנה), הריצה נכשלת באדום ב-Actions של הבסיס. כדי להחליף מפתח: בהגדרות של mta-notes ← Developer settings ← GitHub Apps ← mta-notes-rebuild ← Edit, בתחתית העמוד Generate a private key, ואז `gh secret set COURSES_APP_KEY -R mta-notes/quartz-hebrew < <הקובץ>.pem`.

## לכתוב תוכן

**קובץ = פרק.** כל קובץ `.md` בתוך `content/` (חוץ מ-`index.md`) הוא פרק. שם הקובץ קובע רק את הסדר (`01-…`, `02-…`, גם בתוך תיקיות: `03-graph-concepts/02-paths.md`). ראש הקובץ:

```yaml
---
title: מסלולים, מעגלים וקשירות   # הכותרת בראש העמוד וברשימות
group: מושגים מתורת הגרפים         # הנושא: הכותרת שמעל הפרקים שלו ברשימה
description: משפט אחד על הפרק.     # בכרטיס בעמוד הבית ובתוצאות חיפוש
unlisted: true                      # אופציונלי: העמוד קיים, אבל לא ברשימות ולא בחיפוש
draft: true                         # אופציונלי: העמוד לא מתפרסם בכלל
exercises: [...]                    # אופציונלי: רשימת הדוגמאות בעמודה הצדדית (theme/components/Exercises.tsx)
---
```

הנושאים מופיעים לפי הפרק הראשון שבכל אחד. פרק בלי `group` נכנס לנושא "עוד" בסוף. התיקיות עצמן לא מוצגות בשום מקום.

**מספור.** הפרקים ממוספרים **ברצף על כל הקורס** (01, 02, … עד הפרק האחרון), לא מחדש בכל נושא: ברשימה שבצד, בכרטיסים בעמוד הבית ובפס שבראש העמוד. סעיפים נכתבים `## 2.1 כותרת`, ובבנייה המספר הראשון מוחלף במספר הפרק באתר (`theme/transforms/chapterNumbers.ts`). כלומר:

- בקבצים (ובכספת) אפשר להמשיך למספר לפי הנושא, כל נושא מ-1.1. האתר מציג את המספור הרציף, וגם פרק שנוסף באמצע מזיז את כל מה שאחריו לבד.
- קישורים לסעיף נכתבים לפי מה שכתוב בקובץ: `[[03-graph-concepts/02-paths#2.1 מסלולים|בפרק 2.1]]`. הבנייה מתקנת גם את הכתובת וגם את המספר שבטקסט הקישור.
- הפניה בטקסט רגיל ("בפרק 3.7", "סעיף 2.1") מתוקנת כשברור למה היא מתכוונת: הנושא של העמוד, או "נושא N" / "קובץ N" / "בקובץ הראשון" / "בקובץ הקודם" ממש לידה. כל השאר (נושא שעוד לא באתר, "פרק 3" בלי נקודה) נשאר כמו שהוא.
- פרק שממשיך פרק אחר (קובץ שהייבוא פיצל, שמתחיל ב-`5.5`) מקבל סעיפים מ-1: `N.1, N.2…`.

**כיוון.** הכול RTL ומיושר לימין. פסקה בלי אף אות עברית מקבלת `dir="ltr"` (כדי שהנקודה תהיה במקומה) ונשארת מיושרת לימין. כותרות תמיד RTL, גם כשהן באנגלית: המספר מימין, והאנגלית שאחריו מבודדת (`theme/transforms/bidiDirection.ts`).

**טבלאות.** כל עמודה מיושרת לימין, כולל הכותרת שלה, גם כשהתוכן באנגלית. כדי ליישר עמודה אחרת מסמנים אותה בשורת המפריד שמתחת לכותרות: `|:---:|` באמצע, `|---:|` לימין, `|:---|` לשמאל. היישור תמיד של עמודה שלמה, ולא של תא בודד. טבלה רחבה מהעמוד נגללת לצדדים בתוך המסגרת שלה.

**עוד:** קישורים בסגנון Obsidian (`[[קובץ]]`, `[[#כותרת]]`), תיבות הערה (`> [!tip]`, ובקורסים עם Callout Studio גם סוגים בעברית כמו `[!הגדרה]`), LaTeX עם `$…$`, תמונות ב-`content/images/`.

## קורסים שמיובאים מ-Obsidian

ב-`algorithms`, `java`, `kaplat`, `patmal` ו-`statistics` התוכן נכתב בכספת ב-OneDrive, ו-`node scripts/import-notes.mjs` כותב ממנה את `content/`. **הסקריפט מוחק ובונה מחדש את תיקיות הנושאים בכל הרצה**, אז בקורסים האלה עורכים בכספת ומייבאים מחדש; שינוי ידני ב-`content/` (חוץ מ-`index.md`) יימחק בייבוא הבא. ההוראות, הכספת והפיצולים כתובים בראש הסקריפט של כל קורס.

| קורס | הכספת (תחת `~/Library/CloudStorage/OneDrive-Personal/Computer Science/`) |
| --- | --- |
| algorithms | `Courses/אלגוריתמים/Algorithms book` |
| java | `ת ארכיון קורסים/Java/Java BOOK` |
| kaplat | `ת ארכיון קורסים/Kaplat` |
| patmal | `Courses/E2E Dev/E2E Dev BOOK` (הדוגמאות לאתר כתובות בריפו, ב-`examples/`) |
| statistics | `ת ארכיון קורסים/סטטיסטיקה מכוונת למידה/Learning Oriented Statistics BOOK` |

ב-`computer-architecture` וב-`deep-learning` אין סקריפט ייבוא: עורכים את `content/` ישירות.

## תצוגה מקומית

```bash
cd ~/Documents/GitHub/<קורס>
./dev.sh                              # עם הבסיס מ-GitHub
THEME_DIR=../quartz-hebrew ./dev.sh   # עם העותק המקומי של הבסיס
```

האתר ב-http://localhost:8080. עמודים מתעדכנים מיד; אחרי שינוי ב-`theme/`, ב-`course.ts`, ב-`quartz.config.yaml` או ב-`overrides/`, עוצרים ומריצים שוב. `./build.sh` בונה ל-`public/` בלי שרת.

לפני push של שינוי בבסיס כדאי לבנות איתו כמה קורסים (`THEME_DIR=../quartz-hebrew ./build.sh` בכל אחד), כי push ל-main של הבסיס בונה מחדש את כל האתרים.

## קורס חדש

```bash
cd ~/Documents/GitHub/quartz-hebrew
scripts/new-course.sh mta-notes/<שם> "<שם הקורס>" ../<שם>
```

ואחר כך:

1. ב-`course.ts`: אייקון, צבע וטקסטים של עמוד הבית. ב-`content/`: הפרקים.
2. `git init -b main`, commit, ו-`gh repo create mta-notes/<שם> --public --source . --push`.
3. ב-GitHub של הריפו: Settings ← Pages ← Source: **GitHub Actions**.
4. בבסיס: להוסיף את הריפו לרשימה ב-`README.md`. לבנייה מחדש כשהבסיס משתנה לא צריך לעשות כלום: הקורס נכנס אליה לבד, כי יש בו `deploy.yml` והאפליקציה מותקנת על כל הריפואים.
5. אם התוכן בא מ-Obsidian: להעתיק `scripts/import-notes.mjs` מקורס דומה ולהתאים אותו.

## מה משנים איפה

| רוצים לשנות… | איפה |
| --- | --- |
| משהו בקורס אחד בלבד | `course.ts` או `overrides/` של הקורס |
| הצבע או האייקון של קורס | `color`, `icon` ב-`course.ts` (`theme/brand.tsx`) |
| עיצוב לכל הקורסים | `theme/custom.scss` |
| אילו רכיבים יש בעמוד ואיפה | `theme/site.ts` |
| הגדרות Quartz ותוספים | `quartz.config.yaml` |
| סדר, קבוצות ומספרי פרקים | `theme/components/chapters.ts`, ובכותרות `theme/transforms/chapterNumbers.ts` |
| כיוון פסקאות וכותרות | `theme/transforms/bidiDirection.ts` |
| גרסת Quartz | `quartz-version.txt` (ואז למחוק `quartz/` בקורסים מקומיים) |
| תהליך הבנייה והפרסום | `scripts/`, `.github/workflows/build-course.yml` |
| מה שקורס חדש מקבל | `course-template/` |
| הטופס של "לדווח על טעות" | `org-defaults/.github/ISSUE_TEMPLATE/report.yml`, ואחר כך להעלות אותו גם ל-`mta-notes/.github` |
| טולטיפ על אלמנט | `data-tooltip="…"` עליו; העיצוב והסקריפט ב-`theme/components/Tooltip.tsx` ו-`custom.scss` |

## מה יש בכל עמוד

- **מימין:** שם האתר, חיפוש, ורשימת הפרקים לפי נושאים (`ChapterNav`; נושא מתקפל ונשאר מקופל). בטלפון היא מגירה שנפתחת מכפתור.
- **במרכז:** פס עם הנושא, הכותרת ומספר הפרק (`PageHeader`), המאמר, והפרק הקודם/הבא (`ChapterPager`; גם Alt+חצים).
- **משמאל (העמודה הצדדית):** תוכן העניינים שמסמן את הסעיף הנקרא (תמיד כולו, בלי גלילה פנימית; כשהוא ארוך מהמסך הוא מצטמצם בשלבים, ובקיצון העמודה כולה נגללת), הדוגמאות (`exercises`), גרף, וקישורים "לערוך את העמוד" ו"לדווח על טעות". כפתור בפינה שלה (`RailToggle`) מסתיר אותה ומחזיר אותה, והבחירה נזכרת. בטאבלט ובטלפון היא שורה מתחת למאמר.
- **למטה:** שם הקורס ומתג מצב כהה.
- **עמוד הבית:** `HomeHero` (הטקסטים מ-`course.ts`) וכרטיס לכל פרק (`HomeChapters`).
- אי אפשר לסמן ולהעתיק טקסט, גם לא קוד: בלוק קוד מעתיקים בכפתור שבפינה שלו (`CodeCopy`), שמופיע כשהעכבר מעל הבלוק (במסך מגע הוא תמיד גלוי).
- טקסט עזר שקופץ מעל אייקון הוא טולטיפ משלנו, לא ה-`title` של הדפדפן: מוסיפים לאלמנט `data-tooltip="…"` (`Tooltip`; כרגע בכפתור ההעתקה, בכפתור העמודה הצדדית ובפוטר).
- **לדווח על טעות:** הכפתור בעמוד (ו"לדווח על קישור שבור" ב-404) פותח טופס issue (`report.yml`) שהכתובת של העמוד כבר בשדה החובה שלו. הטופס נמצא פעם אחת בריפו `mta-notes/.github`, ש-GitHub מחיל לבד על כל ריפו בארגון שאין לו `.github/ISSUE_TEMPLATE` משלו, כולל קורס חדש, בלי להעתיק כלום. המקור שלו (ושל `config.yml`, שמאפשר גם issue ריק בלי טופס, רק מתוך GitHub) בבסיס, ב-`org-defaults/`.
- יש עמוד 404 משלנו, ותמונת שיתוף (og-image) כבויה כי היא לא תומכת בעברית.
- הגרף והחיפוש לא מציגים את העמודים הריקים ש-Quartz מייצר לבד, לכל תיקייה ולתגיות (`includeEmptyFiles: false` ב-`quartz.config.yaml`).

## מלכודות

- ב-`theme/site.ts` השמות `left` ו-`right` הם של Quartz. ב-RTL הרשת מתהפכת: `left` (רשימת הפרקים) מוצג מימין, ו-`right` (העמודה הצדדית) משמאל.
- ב-CSS משתמשים במאפיינים לוגיים (`margin-inline-start`, `inset-inline-end`) ולא ב-left/right.
- לא לכתוב מספר פרק קבוע בתוך טקסט שאמור להישאר נכון; עדיף קישור לסעיף, שהבנייה מתקנת.
- push ל-main של הבסיס בונה מחדש את כל האתרים. קורס ש-`theme-version.txt` שלו מצביע על תג נשאר על הגרסה הישנה.
- בקורסים המיובאים, לערוך בכספת ולא ב-`content/`.

</div>
