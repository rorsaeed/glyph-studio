import { chromium } from "playwright"
import { strict as assert } from "node:assert"
import { mkdirSync } from "node:fs"
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] })
const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
const dir = "tests/results"
mkdirSync(dir, { recursive: true })
p.setDefaultTimeout(15000)
const errors = []
p.on("pageerror", (e) => {
  console.error(e)
  errors.push(e.message)
})
const btn = (name) => p.getByRole("button", { name, exact: true }).first()
const click = (name) => btn(name).click()
const input = (name) => p.getByLabel(name, { exact: true }).first()
const select = async (name, v) => {
  await input(name).selectOption(v)
  await p.waitForTimeout(125)
  await wait()
}
const wait = () => p.waitForFunction(() => document.querySelector("footer")?.innerText.includes("Ready"))
const fill = async (name, v) => {
  const n = input(name + " value")
  await n.fill(String(v))
  await n.press("Enter")
  await wait()
}
const shot = async (name) => {
  await p.waitForTimeout(200)
  await p.screenshot({ path: dir + "/" + name + ".png" })
}
try {
  await p.goto(process.env.STUDIO_URL || "http://127.0.0.1:5173/")
  await wait()
  await select("Character source", "Custom Words")
  await click("End")
  await shot("english")
  await click("Undo")
  await wait()
  await click("Distribution")
  for (const name of await input("Algorithm").locator("option").allTextContents()) {
    await select("Algorithm", name)
    assert(!/Ready\s*0 glyphs/.test(await p.locator("footer").innerText()))
  }
  await click("Reset Distribution")
  await click("Animation")
  const options = await input("Motion preset").locator("option").allTextContents()
  assert.equal(options.length, 18)
  const scrub = p.locator(".scrub")
  const rect = await scrub.boundingBox()
  const move = (pos) => p.mouse.click(rect.x + pos * rect.width, rect.y + 4)
  const states = new Set()
  for (const option of options) {
    await select("Motion preset", option)
    if (option === "Morph Between Images") {
      const files = p.waitForEvent("filechooser")
      await click("Add morph image")
      await (await files).setFiles(dir + "/alpha.png")
      await p.waitForTimeout(300)
      await wait()
    }
    await move(0.13)
    await p.waitForTimeout(160)
    const len = await p.locator("canvas[aria-label]").evaluate((c) => c.toDataURL().length)
    states.add(len)
    console.log(option, len)
  }
  assert(states.size >= 15)
  await click("Reset Animation")
  await wait()
  await move(0.23)
  await click("Add keyframe")
  await click("Camera")
  assert.equal(await btn("Delete keyframe").count(), 1)
  await click("Delete keyframe")
  await click("Export")
  await click("Video")
  await select("Format", "WebM")
  await select("Resolution", "720p")
  await p.getByText("Transparent background", { exact: true }).last().click()
  await p.getByText("Checking encoder…").waitFor({ state: "hidden" })
  if (await btn("Export WebM").isEnabled()) {
    await click("Export WebM")
    await click("Cancel export")
    await btn("Export WebM").waitFor()
    console.log("Cancel verified")
  }
  await click("Close")
  await click("Typography")
  await fill("Font size", 3)
  await click("Distribution")
  await fill("Density", 125)
  await wait()
  await shot("dense")
  const stats = await p.locator("footer").innerText()
  console.log(stats)
  assert(Number(stats.match(/[\d,]+(?= glyphs)/)[0].replaceAll(",", "")) > 100000)
  await click("Compare original")
  await click("Compare original")
  await click("Magnify")
  await p.mouse.move(475, 296)
  await shot("magnifier")
  assert.deepEqual(errors, [])
} catch (e) {
  console.error(e)
  await shot("advanced-failure")
  process.exitCode = 1
} finally {
  await browser.close()
}
