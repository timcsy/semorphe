/**
 * **每一堂課的程式碼都要真的跑得出它宣告的結果，
 * 而它用到的積木都要真的是它宣告的那些。**
 *
 * ## 為什麼一定要開瀏覽器
 *
 * `audit-lessons`（第八十三條）只問「這顆元件存不存在」。它答不出
 * **「這堂課的程式碼真的會用到這顆嗎」**——那要真的解析一次。
 *
 * 2026-08-27 生第一堂課時憑印象列的清單漏了 `cpp:literal_number`
 * （`return 0;` 的那個 `0`）。**元件存在，宣告合法，而清單是錯的。**
 * 靜態護欄看不到這一類，只有實際 lift 一次才看得到。
 *
 * > **一份憑印象列的元件清單，與一份量出來的長得一模一樣
 * > ——直到有人照著它上課。**
 *
 * ## ⚠️ 自我否證聲明
 *
 * > **如果掃到的課少於 1 堂，這支什麼都沒驗——不是「每堂課都對」。**
 *
 * 錨在**課的數量**（合成量），不是「不一致的課數」——後者正是要推向零的。
 *
 * ## 這支不檢測什麼
 *
 * - **不檢測課文寫得好不好**——那是人的事。
 * - **不檢測「換你了」的答案**——那本來就不給答案。
 * - **不檢測步驟中間那些示範用的程式碼片段**——只抽 `## 完成的樣子`。
 */
import { test, expect } from '@playwright/test'

/**
 * 🔴 **這個檔的 273 支測試可以被分到不同機器上跑**（2026-09-14）。
 *
 * ## 它為什麼值得一行設定
 *
 * 量到的：e2e 分成四片之後，四片的時間是
 *
 * ```
 * e2e (1)  1580 秒（26.3 分）  ← 幾乎是全部
 * e2e (2)    69 秒
 * e2e (3)    77 秒
 * e2e (4)   295 秒
 * ```
 *
 * `--shard` 在 `fullyParallel: false` 之下**以檔為單位**分配，而這一個檔
 * 佔全庫 420 支裡的 **273 支（65%）**——它整包落在第一片，**分片什麼都沒買到**。
 *
 * > **一個分片的加速上限是它最大的那一塊；
 * > 而當那一塊【就是全部】的時候，上限等於沒有分。**
 *
 * ## ⚠️ 它不觸犯 `playwright.config.ts` 的 `workers: 1`
 *
 * 那一行擋的是「**同一台機器**上四個 Chromium 擠四個效能核」（量出來的，
 * 見該檔檔頭）。`mode: 'parallel'` 在這裡只改變**分片的顆粒度**
 * ——從「整個檔一起走」變成「一支測試可以單獨走」——
 * 而每一片**仍然是 `workers: 1`**，一次跑一支。
 *
 * ## 🟢 而這 273 支【本來就是】獨立的
 *
 * ```
 * module 層的 let／var    0
 * beforeAll／beforeEach   0
 * describe.serial         0（全庫 43 個 e2e 檔，一個都沒有）
 * 每一支的起點            freshApp（清 localStorage）＋ 自己的 page fixture
 * ```
 *
 * > **這一行做的事是【告訴 Playwright 它們是獨立的】，
 * > 不是【讓它們變成獨立的】。**
 *
 * ## 🟢 實測（2026-09-14，本機四片全跑過）
 *
 * ```
 *         分片前            分片後
 * 支數    369/17/18/16      105/105/105/105   ← 420 支一支不少
 * 時間    26.3 分（第一片）  6.8 / 3.2 / 3.4 / 4.9 分
 * 結果    全綠              全綠（第 4 片 104 過 ＋ 1 跳過＝那支缺輸入檔時自己跳）
 * ```
 *
 * **關鍵路徑 26.3 分 → 6.8 分。**
 *
 * ⚠️ **而「跑一輪」在這裡就是那個有意義的驗收**：這一輪之後，每一支測試都
 * 在**沒有它原本鄰居**的那一片裡跑過了——順序相依如果存在，它在這一輪就會現形。
 * （`workers: 1` 之下同一片內仍然是依序跑，所以這一行改變的是「誰跟誰同機」，
 * 不是「同時跑」。）
 */
test.describe.configure({ mode: 'parallel' })
import { freshApp, useAsSource, skipPredictionIfAsked } from './helpers'
import fs from 'node:fs'
import path from 'node:path'

interface LessonCase {
  name: string
  code: string
  components: string[]
  target?: string
  stdout: string
  stdin: string[]
  /** 這一課的練習題裡，**有參考解答**的那些（見下面的 `collectExercises`）。 */
  exercises: Exercise[]
  /** 這一課的**除錯題**（`kind: 'debug'`，2026-09-07）——它們要驗的是相反的事。 */
  debugs: Exercise[]
}

/**
 * 一題**練習題**，以及它的參考解答。
 *
 * ## 🔴 為什麼期望輸出一定要有人跑過
 *
 * 一份 `check.stdout` 是課程作者**用手打的**。打錯一個空格，那一題的裁判
 * 就會對每一個做對的學生說他錯——而**畫面上完全看不出來**
 * （那正是 2026-09-04 那個「會在學生做對時說他錯」的缺陷的另一個形狀）。
 *
 * > **一個沒有人跑過的期望輸出，是一個還沒被發現的、會說錯話的裁判。**
 *
 * ## ⚠️ 而參考解答【不進課文】
 *
 * 它住在 `solutions/<題目 id>.<副檔名>`——`lesson.md` 一個字都不提，
 * 靜態頁產生器只讀 `lesson.md`，所以學生點不到它。
 */
interface Exercise {
  taskId: string
  title: string
  solution: string
  stdout: string
  stdin: string[]
}

/**
 * **程式真的印出來的那幾行**——⚠️ 不要讀整個 `.console-output`。
 *
 * ## 🔴 這條護欄曾經因為讀太多而【永遠通過】（2026-09-12）
 *
 * 裁判說「還沒對」的時候，會在主控台裡畫一張對照表，而那張表上
 * **印著「這一課要的」那一欄**——也就是 `check.stdout` 本身：
 *
 * ```
 * 猜了 6 次                    ← 程式印的
 * 〈跟著做〉還沒對——看看差在哪
 * 你的輸出      這一課要的
 * 猜了 6 次     猜了 7 次       ← 🔴 裁判把【期望值】印進主控台了
 * ```
 *
 * 於是「參考解答跑得出宣告的答案嗎」這一支，在答案**錯**的時候
 * 反而找得到那一行——它通過得最徹底的時候，正是內容最錯的時候。
 *
 * > **一條檢查輸出的測試，如果它讀的畫面上也印著【期望值】，
 * > 那它量的不是程式，是它自己的題目紙。**
 *
 * 🟢 DOM 早就分開了：程式的輸出是 `.console-line`，裁判的面板是
 * `.console-verdict`。改讀前者。
 *
 * 🔴 實績：改完當場紅了兩題，而兩題都用參照編譯器確認過是**課程宣告錯了**
 * （`猜數字` 宣告 7 而實際 6；`二分搜` 宣告 `3\n2` 而實際 `3\n4`）。
 */
async function programOutput(page: import('@playwright/test').Page): Promise<string> {
  return (await page.locator('.console-output .console-line').allInnerTexts()).map(noCR).join('\n').trim()
}

/**
 * 行尾的 `\r` 拿掉（spec 205 T008，2026-11-03）：Arduino 的 `Serial.println` 印的是 `\r\n`——Cella 照真的板子印（JS 直譯器只印 `\n`），
 * 而 `\r` 在主控台上看不見：學生看到的與課文寫的是同一行。比的是「學生看到什麼」，不是位元組。
 */
const noCR = (line: string): string => line.replace(/\r$/, '')

/**
 * 一行一行的輸出——**不修剪行首的空白**。
 *
 * 🔴 `programOutput` 對【整串】做 `.trim()`，於是**第一行開頭的空白會被吃掉**。
 *    那在「第一行就是程式的第一行」的時候剛好抵銷（期望值也 `.trim()` 過），
 *    而在**主控台先回顯了使用者輸入**的時候不會——期望的第一行被修剪，
 *    實際的第一行沒有，兩邊永遠對不上。
 *
 * ⚠️ 2026-09-13 的症狀：一棵讀進 `n` 的聖誕樹（第一行是四個空白 ＋ 一顆星），
 *    參考解答跑出來一字不差，而這一支說它 0 行對得上。
 *
 * > **一個為了寬容而做的修剪，會在它修剪的那一端有意義的時候變成缺陷。**
 */
async function programLines(page: import('@playwright/test').Page): Promise<string[]> {
  return (await page.locator('.console-output .console-line').allInnerTexts()).map(noCR)
}

/**
 * 讀一堂課的題目——⚠️ **舊的 `check` 就是第一題**（`core/lesson/lesson.ts` 的 `parseTasks`
 * 同一條規矩）。這裡不能只讀 `tasks`：66 課裡多數還是舊形狀。
 */
function tasksOf(j: Record<string, any>): { id: string; title: string; check?: { stdout?: string; stdin?: string[] } }[] {
  if (Array.isArray(j.tasks)) return j.tasks
  return j.check ? [{ id: 'follow', title: '跟著做', check: j.check }] : []
}

/**
 * 有參考解答檔的那幾題。
 *
 * ⚠️ **「跟著做」不算**——它的解答是課文裡的〈完成的樣子〉。
 * 🔴 這裡本來也是 `.slice(1)`（位置），與 `audit-lessons` 同一個假設、同一天改成身分。
 */
function collectExercises(dir: string, j: Record<string, any>): Exercise[] {
  const out: Exercise[] = []
  const sols = path.join(dir, 'solutions')
  if (!fs.existsSync(sols)) return out
  for (const t of tasksOf(j).filter((x) => x.id !== 'follow')) {
    const file = fs.readdirSync(sols).find((f) => f.replace(/\.[^.]+$/, '') === t.id)
    if (!file) continue
    // 🔴 **沒有裁判的題目跳過**（2026-09-14）。
    //
    //    這一支驗的是「宣告的答案，參考解答真的跑得出來」——而一道沒有
    //    `check.stdout` 的題目**沒有宣告任何答案**，那句話對它不成立。
    //
    //    ⚠️ 它是被一次改動逼出來的：那天替 13 道無裁判的題目補了參考解答
    //    （為了讓「解答不得用到還沒教過的元件」那條護欄看得見它們），
    //    於是這裡一次收進 12 道**期望值是空字串**的題目，全部紅。
    //
    // 🔴 而 `tests/probes/lesson-solutions-run.ts` 從第一版就有這一行
    //    （`if (!t.check?.stdout) continue`）——所以那支探針是綠的。
    //
    // > **兩支驗同一件事的東西，一支跳過了沒有裁判的題目、另一支沒有
    // > ——而只有跑得慢的那一支會告訴你。**
    if (!t.check?.stdout) continue
    out.push({
      taskId: t.id, title: t.title,
      solution: fs.readFileSync(path.join(sols, file), 'utf8').trimEnd(),
      stdout: t.check?.stdout ?? '',
      stdin: t.check?.stdin ?? [],
    })
  }
  return out
}

/**
 * 除錯題的**壞掉的起點**（2026-09-07）。
 *
 * 🔴 它與 `collectExercises` 驗的是**相反的事**：
 *
 * ```
 * 參考解答   跑得出宣告的答案     ← 不然裁判會對做對的學生說他錯
 * 壞掉的起點 跑【不】出那個答案   ← 不然那一題【已經是對的】
 * ```
 *
 * > **一題「修好它」如果它的起點本來就是對的，
 * > 學生按一次執行就過關——而他什麼都沒學到，也不會有人發現。**
 */
function collectDebugs(dir: string, j: Record<string, any>): Exercise[] {
  const out: Exercise[] = []
  const dirp = path.join(dir, 'starters')
  if (!fs.existsSync(dirp)) return out
  for (const t of tasksOf(j)) {
    if (t.kind !== 'debug') continue
    const file = fs.readdirSync(dirp).find((f) => f.replace(/\.[^.]+$/, '') === t.id)
    if (!file) continue
    out.push({
      taskId: t.id, title: t.title,
      solution: fs.readFileSync(path.join(dirp, file), 'utf8').trimEnd(),
      stdout: t.check?.stdout ?? '',
      stdin: t.check?.stdin ?? [],
    })
  }
  return out
}

function collect(): LessonCase[] {
  const root = path.resolve(process.cwd(), 'lessons')
  const out: LessonCase[] = []
  for (const track of fs.readdirSync(root, { withFileTypes: true })) {
    if (!track.isDirectory()) continue
    for (const dir of fs.readdirSync(path.join(root, track.name), { withFileTypes: true })) {
      if (!dir.isDirectory()) continue
      const p = path.join(root, track.name, dir.name)
      if (!fs.existsSync(path.join(p, 'lesson.json'))) continue
      const j = JSON.parse(fs.readFileSync(path.join(p, 'lesson.json'), 'utf8'))
      const md = fs.readFileSync(path.join(p, 'lesson.md'), 'utf8')
      // 🔴 **程式碼只有一份，住在課文裡**——這裡是唯一的抽取點
      const code = md.split('## 完成的樣子')[1]?.split('\n## ')[0]
        ?.match(/```[a-z]*\n([\s\S]+?)\n```/)?.[1]
      if (code === undefined) throw new Error(`${track.name}/${dir.name} 抽不出「完成的樣子」的程式碼`)
      out.push({
        name: `${track.name}/${dir.name}`,
        code,
        components: j.components ?? [],
        target: j.pins?.target,
        // 🔴 第一題（「跟著做」）就是課文那一支——這兩格是它的裁判
        stdout: tasksOf(j)[0]?.check?.stdout ?? '',
        stdin: tasksOf(j)[0]?.check?.stdin ?? [],
        exercises: collectExercises(p, j),
        debugs: collectDebugs(p, j),
      })
    }
  }
  return out
}

const CASES = collect()

/**
 * 🔴 **參考解答那一類：本機跑代表樣本、CI 全跑**（使用者 2026-11-07「照推薦」，選窗口提的 A 方案；
 * 調查見 `knowledge/draft/2026-11-07-課文-e2e-瘦身調查.md`）。
 *
 * 每一題的輸出在 `npm test` 裡已經斷言兩次（`binding-verdict`：C++／C；`lesson-solutions-run`：四種語言），
 * 走的是同一條 lift → formalize → Cella。瀏覽器多驗的是每一題都一樣的那段 UI（輸入框停下來等輸入、預測題略過、主控台），
 * 所以本機的長測試只跑樣本：**每條軌道 × {有 stdin、沒 stdin} 各一題**（課與題的原順序裡第一個），131 → 約 12 支、省約 11 分。
 *
 * ⚠️ 代價：「只在某一題才觸發」的瀏覽器差異，本機看不到——**CI 照全跑**（`process.env.CI`，與 playwright 設定同一個開關）就是為了它。
 * 本機要全跑：`SEMORPHE_LESSON_E2E_FULL=1`。
 */
const ALL_SOLUTIONS = !!process.env.CI || process.env.SEMORPHE_LESSON_E2E_FULL === '1'
const trackOf = (c: LessonCase): string => c.name.split('/')[0]
const sampleKey = (c: LessonCase, ex: Exercise): string => `${trackOf(c)}｜${ex.stdin.length > 0 ? '有 stdin' : '沒 stdin'}`
/** 每個（軌道 × 有沒有 stdin）挑第一題 */
const SAMPLE = new Set<Exercise>()
const SAMPLE_KEYS = new Set<string>()
for (const c of CASES) {
  for (const ex of c.exercises) {
    const k = sampleKey(c, ex)
    if (SAMPLE_KEYS.has(k)) continue
    SAMPLE_KEYS.add(k)
    SAMPLE.add(ex)
  }
}

/**
 * 🔴 **用到 `time(…)` 的程式，按執行前把頁面的時鐘釘在 0**（487，2026-12-03）。
 *
 * 學生按「執行」時 `time(0)` 是真的現在（`provider.ts` 的 `withHostTime`），每次都不同——那是對的
 * （第 12 課〈猜數字〉要電腦每次想一個不一樣的數）。而這幾支驗的是「課文承諾的輸出」，那一份是**裁判**的：
 * 判題時 `time(0)` 是 0。釘住 `Date.now` 讓執行拿到的也是 0，比對的就是同一份。
 * ⚠️ 只對用到 `time(` 的程式釘——`Date.now` 停住會讓所有靠它量經過時間的東西不動，不要擴大範圍。
 */
async function pinJudgeClock(page: import('@playwright/test').Page, code: string): Promise<void> {
  if (/\btime\s*\(/.test(code)) await page.clock.setFixedTime(0)
}

/**
 * 開一堂課——**走 `?lesson=`，不走目標選單**。
 *
 * 🔴 2026-08-28 之前這裡是 `freshApp` ＋ `selectTarget(c.target)`，
 * 而那天 `cpp-advanced` 改成 `listed: false`（它其實是一條軌道，
 * 不是一個語言）——於是**那 26 支全部 30 秒逾時**：
 * `.quick-pick-item[data-value="cpp-advanced"]` 不在選單裡了。
 *
 * > **一個靠「在選單裡點得到」開場的測試，會在那一項合法地離開選單的那天全紅。**
 *
 * 🟢 而 `?lesson=` 本來就是**真實路徑**（老師貼的那條連結），
 * 課自己會把目標釘過去——這裡不必知道它是哪一個。
 */
async function openLesson(page: import('@playwright/test').Page, c: LessonCase): Promise<void> {
  await freshApp(page)
  await page.goto(`/?lesson=${encodeURIComponent(c.name)}`)
  await page.waitForFunction(
    () => Boolean((window as never as { __app?: { blocklyPanel?: unknown } }).__app?.blocklyPanel),
    undefined, { timeout: 30_000 })
  // 🔴 init 做完才算起來了：後段會把編輯器寫回預設程式，太早餵的程式碼會被蓋掉（第 392 刀，見 `src/main.ts`）
  await page.waitForFunction(() => Boolean((window as never as { __appReady?: boolean }).__appReady), undefined, { timeout: 30_000 })
  // 🔴 **等【條件】，不等固定秒數**（2026-08-31 量測之後改的）。
  //
  // 這裡原本是 `waitForTimeout(2500)`。整個 `lessons.spec` 是 14.8 分鐘，
  // 而量出來**每支測試有 79～82% 是純粹在睡**：
  //
  // ```
  // 元件檢查  openLesson 2500 ＋ useAsSource 600 ＋ 1500 = 4600ms ／ 實測 5.6 秒
  // 執行輸出  2500 ＋ 1200 ＋ 400×N ＋ 2500 ≥ 6200ms      ／ 實測 7.8 秒
  // ```
  //
  // 換成條件等待之後：**888 秒 → 218 秒，133 支零改判定**。
  //
  // ⚠️ 而它同時是**這個檔不能平行跑的原因**。對照實驗（`workers=1` vs `4`）：
  // 序列 9/9 過，併行 3 支紅——而失敗的形狀是「產出是舊的」與
  // 「element not found」，**不是互相覆寫**（`playwright.config.ts` 的註解
  // 那樣寫，而那句話是錯的：Playwright 每個 worker 有自己的 context）。
  // 是 4 個 Chromium 搶 4 個效能核，開機慢 3～4 倍，而固定等待是照閒置機器校準的。
  //
  // > **一個用固定秒數等待的測試，它的正確性綁在「機器現在有多閒」上
  // > ——那既讓它慢，也讓它不能平行。同一個病，兩個症狀。**
  //
  // 🔴 **條件要挑「這一步真的完成了」的那個**，不是「有東西了」——
  //    這裡等的是「目標釘好了 ＋ 樹存在」，那正是下面每一條斷言的前提。
  await page.waitForFunction(() => {
    const a = (window as never as Record<string, any>).__app
    return Boolean(a?.currentTarget?.id) && Boolean(a?.syncController?.currentTree)
  }, undefined, { timeout: 30_000 })
  // ★ 目標真的被釘過去了——否則下面驗的是另一個語言
  if (c.target) {
    expect(
      await page.evaluate(() =>
        (window as never as { __app: { currentTarget: { id: string } } }).__app.currentTarget.id),
      `🔴 ${c.name} 的 ?lesson= 沒有把目標釘成 ${c.target}`,
    ).toBe(c.target)
  }
}

test('★ 入口條件——真的掃到課了', () => {
  // ⚠️ 錨在課的數量（合成量）。0 堂 ＝ 這支什麼都沒驗，不是「都對」。
  expect(CASES.length, '🔴 一堂課都沒掃到 → 下面每一支都是空過的').toBeGreaterThanOrEqual(1)
})

test('★ 入口條件——參考解答的樣本涵蓋每條軌道 × 有沒有 stdin', () => {
  // 組合是從題目【量】出來的：哪個組合有題目、樣本裡就一定有它——少了一個組合，就是挑樣本的規則壞了
  const exist = new Set(CASES.flatMap((c) => c.exercises.map((ex) => sampleKey(c, ex))))
  const sampled = new Set(CASES.flatMap((c) => c.exercises.filter((ex) => SAMPLE.has(ex)).map((ex) => sampleKey(c, ex))))
  expect([...exist].sort(), '🔴 樣本漏了某條軌道或某一種輸入').toEqual([...sampled].sort())
  // 錨：至少要有「有 stdin」與「沒 stdin」兩種，且不只一條軌道——否則上面那條等式空過也是綠的
  expect([...exist].some((k) => k.endsWith('有 stdin')) && [...exist].some((k) => k.endsWith('沒 stdin')), '🔴 量不到兩種輸入').toBe(true)
  expect(new Set([...exist].map((k) => k.split('｜')[0])).size, '🔴 只量到一條軌道').toBeGreaterThanOrEqual(2)
})

for (const c of CASES) {
  test(`★ ${c.name}：宣告的元件 ＝ 程式碼真的用到的元件`, async ({ page }) => {
    await openLesson(page, c)

    await page.evaluate((code) =>
      (window as never as { __app: { codeView: { setCode(c: string): void } } })
        .__app.codeView.setCode(code), c.code)
    await useAsSource(page, '程式碼')
    // 等到樹**真的有內容**——`useAsSource` 回來時同步還在跑。
    await page.waitForFunction(() => {
      const t = (window as never as Record<string, any>).__app?.syncController?.currentTree
      return Boolean(t) && Object.keys(t.slots ?? {}).length > 0
    }, undefined, { timeout: 30_000 })

    const measured = await page.evaluate(() => {
      const tree = (window as never as { __app: { syncController: { currentTree: unknown } } })
        .__app.syncController.currentTree
      const seen = new Set<string>()
      const walk = (n: unknown): void => {
        if (!n || typeof n !== 'object') return
        const node = n as { componentId?: string; slots?: Record<string, unknown[]> }
        if (node.componentId) seen.add(node.componentId)
        for (const k of Object.keys(node.slots ?? {})) {
          for (const child of node.slots![k] ?? []) walk(child)
        }
      }
      walk(tree)
      return [...seen]
    })

    // 🔴 **降級成 raw_code 代表這一課的程式碼系統根本讀不懂**——先擋這個
    expect(
      measured.filter((x) => x.includes('raw_')),
      `🔴 ${c.name} 的程式碼降級了——課文教的東西，編輯器接不住`,
    ).toEqual([])

    const declared = new Set(c.components)
    // `cpp:program` 是每一份都有的骨架，不算在課的元件裡。
    // 🔴 **結構節點也不算**——`core/blocks/non-components.ts` 宣告的那一類
    //    （`param_decl` 之類）是別人的子節點，**學生在積木盤上看不到它們**，
    //    所以一堂課不該宣告要開它們。判準是**真元件的身分都帶冒號**
    //    （`語言:名字`，實測 332/332）。
    const used = measured.filter((x) => !x.endsWith(':program') && x.includes(':'))

    // 🔴 **骨架的元件不算在課的宣告裡**（2026-08-28）。
    //
    // 在此之前 65 堂課每一堂都得列 `func_def` 與 `return`——因為每支程式都有
    // `int main(){ … return 0; }`。而那張表**同時在驅動工具箱**，於是
    // 第 1 課的工具箱裡有「函式」那一格（使用者：「為何在工具箱還看得到函式？」）。
    //
    // > **一張表扛兩個工作：「畫得出來」與「拿得到」。而骨架要前者、不要後者。**
    //
    // ⚠️ **問 app，不要在這裡自己判一次**——「哪一塊是骨架」這個決定
    //    在 2026-08-28 之前已經有六份各自的實作了（`history/188`）。
    const skeletonOwned = await page.evaluate(() =>
      [...(window as never as { __app: { scaffoldComponentIds(): Set<string> } })
        .__app.scaffoldComponentIds()])

    // ★ 入口條件——這個機制沒有死掉。有骨架的語言至少要認出一顆；
    //   全空的話下面那條斷言會**什麼都不擋**而看起來是綠的。
    if (c.target !== 'python') {
      expect(
        skeletonOwned.length,
        `🔴 ${c.name}：一顆骨架元件都認不出來 → 下面那條斷言是空過的`,
      ).toBeGreaterThan(0)
    }

    expect(
      used.filter((x) => !declared.has(x) && !skeletonOwned.includes(x)).sort(),
      `🔴 ${c.name} 的程式碼用到了【沒有宣告、也不是骨架】的元件——` +
        `學生在課堂上會找不到這幾顆積木：`,
    ).toEqual([])

    // 🪦 **「宣告了而用不到」那一條 2026-09-07 搬走了**（spec 178）。
    //
    // 🔴 **它與這一支量的東西對不上**：這裡量的是「**完成的樣子**」那一段，
    //    而 `components` 要涵蓋的是**整篇課文**教到的積木。
    //    第 2 課的課文講了 `//`（註解），而「完成的樣子」裡沒有它
    //    ——於是這一條把一個**正確的宣告**報成「多開的雜訊」。
    //
    // > **兩條檢查說著同一句話（宣告 ＝ 用到），而它們對「用到」的語料不同
    // > ——那時比較嚴的那一條會擋住比較對的那一份宣告。**
    //
    // 🟢 它搬到 `audit-lesson-vocabulary`（第一百一十四條）——那一支讀的是
    //    **課文裡每一段程式碼**，而不是只有最後那一段。
  })

  test(`★ ${c.name}：跑出來就是課文說的那樣`, async ({ page }) => {
    // 🔴 **沒有輸出的課不能整支跳過。**
    //
    // 七堂 Arduino 課只閃燈／發聲／轉馬達，主控台本來就是空的。
    // 在此之前它們被 `test.skip` 整支跳掉，於是
    // **一個執行期錯誤會完全溜過去**——而那正是 2026-08-27 抓到的那一類
    // （`變數 'LED_BUILTIN' 尚未宣告`，症狀是整堂課的第一步就做不了）。
    //
    // > **「這堂課沒有輸出可比」不等於「這堂課不用跑跑看」。**
    //
    // 所以改成：有宣告 `stdout` 就比對；沒有的話**仍然跑**，
    // 只驗它沒有把錯誤印在主控台上。
    // ⏳ **板子的課時限依量測訂**（2026-11-04）：板子的程式走 Cella（判決 ＋ 除錯工作階段），每一頁各付一次「第一次」——
    //    Node 上量到第一次判決約 5.5 秒、第一次工作階段約 7 秒（cella-lang 0.1.202611031229：只建用到的那塊板子之後）。
    //    拿掉放寬整輪跑過：271 支裡只有 `arduino/13-溫濕度`（DHT）超過 20 秒，21.1 秒。⟹ 板子課本機最慢的約 21 秒，
    //    ⚠️ 本機量的不算數：250 收成 40／60 秒之後，**CI 上這一課兩次都在 40 秒時還在「執行中」**（Deploy 41723535842），
    //    退回 CI 上驗過的 90／150 秒。CI 的報表（`github`）不印每支的時間，要收緊得先在 CI 上量到它（不是在本機）。
    //    其他課照舊 20 秒。cella 正在拆第一次 launch 的約 3 秒，拆完再量一次。
    const isBoard = /^(arduino|esp)/.test(c.target ?? '')   // 課文的板子目標：arduino-uno、esp32
    if (isBoard) test.setTimeout(150_000)
    await openLesson(page, c)

    await page.evaluate((code) =>
      (window as never as { __app: { codeView: { setCode(c: string): void } } })
        .__app.codeView.setCode(code), c.code)
    await useAsSource(page, '程式碼')
    // 等到樹**真的有內容**——`useAsSource` 回來時同步還在跑。
    await page.waitForFunction(() => {
      const t = (window as never as Record<string, any>).__app?.syncController?.currentTree
      return Boolean(t) && Object.keys(t.slots ?? {}).length > 0
    }, undefined, { timeout: 30_000 })

    await pinJudgeClock(page, c.code)
    await page.locator('#run-btn').click()
    // ⚠️ 這支測試不是在扮演一個學生——它在驗「課文承諾的輸出」
    await skipPredictionIfAsked(page)

    // 🔴 **用真的輸入框餵，不灌 API**——學生做的就是這件事，
    //    而灌 API 會繞過「程式有沒有真的停下來等人」這一半。
    for (const line of c.stdin) {
      const box = page.locator('.console-inline-input')
      await expect(
        box,
        `🔴 ${c.name} 宣告了 stdin，而程式沒有停下來等輸入——` +
          `課文說「程式會停住」，而它沒有`,
      ).toBeVisible({ timeout: 8000 })
      await box.fill(line)
      await box.press('Enter')
      await page.waitForTimeout(400)
    }

    // 🔴 **等【執行真的結束】，不等 2.5 秒**——狀態列自己會說。
    //    ⚠️ 三種結局都要收（完畢／錯誤／英文），否則錯誤的那一課會等滿 20 秒
    //    然後用一個過期的輸出去比對。
    await expect
      .poll(() => page.locator('.console-status').innerText(), { timeout: isBoard ? 90_000 : 20_000 })
      .toMatch(/程式執行完畢|錯誤|Error|Completed/)

    const output = await programOutput(page)

    // ★ 兩種課都要驗的：**主控台上不得有錯誤**
    //   ⚠️ 認的是直譯器吐出來的那幾種說法，不是任意含「錯」的字
    //   ——課文本身的輸出也可能有那個字。
    const errs = output.split('\n').filter((l) =>
      /尚未宣告|尚未定義|^Error:|不是一個結構|不合法/.test(l))
    expect(
      errs,
      `🔴 ${c.name} 跑起來就出錯——學生照著課文做，第一步就卡住`,
    ).toEqual([])

    if (c.stdout.trim() === '') return   // 沒有輸出可比的課（只閃燈／發聲），驗到這裡

    // 🔴 **邊讀邊印的程式，回顯會插在期望輸出中間**（487：第 12 課〈猜數字〉是第一課「跟著做」就一問一答）
    //    ——與下面〈參考解答〉那一支同一個處置：期望的每一行【照順序】出現過。沒有輸入的課照舊逐字比。
    if (c.stdin.length > 0) {
      const wanted = c.stdout.replace(/\n+$/, '').split('\n')
      let matched = 0
      for (const line of await programLines(page)) {
        if (matched < wanted.length && line === wanted[matched]) matched++
      }
      expect(matched, `🔴 ${c.name} 跑出來的東西與 check.stdout 不符（照順序只對上 ${matched}/${wanted.length} 行）——\n${output}`).toBe(wanted.length)
      return
    }

    expect(
      output,
      `🔴 ${c.name} 跑出來的東西與 check.stdout 不符——` +
        `課文承諾學生會看到什麼，而他看到的是別的`,
    ).toContain(c.stdout.trim())
  })

  // 🔴 **每一題練習的期望輸出，都要有一份參考解答真的跑出它**（2026-09-04）。
  //
  //    一份手打的 `check.stdout` 錯一個空格，那一題的裁判就會對每一個
  //    做對的學生說他錯——而畫面上完全看不出來。
  for (const ex of c.exercises.filter((x) => ALL_SOLUTIONS || SAMPLE.has(x))) {
    test(`★ ${c.name}〈${ex.title}〉：參考解答真的跑得出宣告的答案`, async ({ page }) => {
      await openLesson(page, c)
      await page.evaluate((code) =>
        (window as never as { __app: { codeView: { setCode(c: string): void } } })
          .__app.codeView.setCode(code), ex.solution)
      await useAsSource(page, '程式碼')
      await page.waitForFunction(() => {
        const t = (window as never as Record<string, any>).__app?.syncController?.currentTree
        return Boolean(t) && Object.keys(t.slots ?? {}).length > 0
      }, undefined, { timeout: 30_000 })

      await pinJudgeClock(page, ex.solution)
      await page.locator('#run-btn').click()
      await skipPredictionIfAsked(page)
      for (const line of ex.stdin) {
        const box = page.locator('.console-inline-input')
        await expect(box).toBeVisible({ timeout: 8000 })
        await box.fill(line)
        await box.press('Enter')
        await page.waitForTimeout(400)
      }
      await expect
        .poll(() => page.locator('.console-status').innerText(), { timeout: 20_000 })
        .toMatch(/程式執行完畢|錯誤|Error|Completed/)

      const outputLines = await programLines(page)
      // 🔴 **主控台會把使用者打的那一行【回顯】出來**，而一支
      //    「問一句、印一句、再問一句」的程式，回顯會**插在期望輸出中間**
      //    ——`toContain` 於是失敗，而程式其實是對的（2026-09-04 實測）。
      //
      // > **一份含有回顯的輸出，不是「程式印了什麼」的逐字紀錄
      // > ——它是「這個畫面上出現過什麼」。**
      //
      // 🟢 所以驗的是「期望的每一行**照順序**出現過」，而不是一段連續的字串。
      //    ⚠️ 它比逐字比對弱，而這一支要答的問題是**「這個宣告的答案做得到嗎」**
      //    ——逐字那一半由裁判（`compareOutput`）在真實使用時負責。
      const wanted = ex.stdout.replace(/\n+$/, '').split('\n')
      let matched = 0
      for (const line of outputLines) {
        if (matched < wanted.length && line === wanted[matched]) matched++
      }
      expect(
        matched,
        `🔴 ${c.name}〈${ex.title}〉的參考解答跑出來不是宣告的答案——` +
          `這一題的裁判會對【做對的學生】說他錯。\n` +
          `宣告：${JSON.stringify(ex.stdout)}\n實際：${JSON.stringify(outputLines.join('\n'))}`,
      ).toBe(wanted.length)
    })
  }

  /**
   * 🔴 **除錯題的起點必須【跑不出】宣告的答案**（2026-09-07）。
   *
   * > **一題「修好它」如果它的起點本來就是對的，
   * > 學生按一次執行就過關——而他什麼都沒學到，也不會有人發現。**
   *
   * ⚠️ 這一支與上面那一支是**同一個機制驗相反的方向**，所以它們共用
   * `Exercise` 與同一段流程——🔴 兩份流程各寫一次的話，
   * 其中一份遲早會走到另一份不會走的路上。
   */
  for (const dg of c.debugs) {
    test(`★ ${c.name}〈${dg.title}〉：除錯題的起點【跑不出】宣告的答案`, async ({ page }) => {
      if (dg.stdout.trim() === '') return   // 沒有輸出可比的除錯題，這一支驗不了
      await openLesson(page, c)
      await page.evaluate((code) =>
        (window as never as { __app: { codeView: { setCode(c: string): void } } })
          .__app.codeView.setCode(code), dg.solution)
      await useAsSource(page, '程式碼')
      await page.waitForFunction(() => {
        const t = (window as never as Record<string, any>).__app?.syncController?.currentTree
        return Boolean(t) && Object.keys(t.slots ?? {}).length > 0
      }, undefined, { timeout: 30_000 })

      await pinJudgeClock(page, dg.solution)
      await page.locator('#run-btn').click()
      await skipPredictionIfAsked(page)
      for (const line of dg.stdin) {
        const box = page.locator('.console-inline-input')
        await expect(box).toBeVisible({ timeout: 8000 })
        await box.fill(line)
        await box.press('Enter')
        await page.waitForTimeout(400)
      }
      await expect
        .poll(() => page.locator('.console-status').innerText(), { timeout: 20_000 })
        .toMatch(/程式執行完畢|錯誤|Error|Completed/)

      const output = await programOutput(page)
      // ⚠️ 用與上面**同一套**比對（回顯會插在中間，見上面那段說明），
      //    而這裡要的是**不完全命中**。
      const wanted = dg.stdout.trim().split('\n')
      let matched = 0
      for (const line of output.split('\n')) {
        if (matched < wanted.length && line === wanted[matched]) matched++
      }
      expect(
        matched,
        `🔴 ${c.name}〈${dg.title}〉的起點【已經跑得出答案了】——那一題沒有東西要修。\n` +
          `宣告：${JSON.stringify(dg.stdout)}\n實際：${JSON.stringify(output)}`,
      ).toBeLessThan(wanted.length)
    })
  }
}
