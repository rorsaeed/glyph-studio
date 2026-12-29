import { chromium } from "playwright"
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] })
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
p.on("pageerror", console.error)
p.on("console", (m) => {
  if (m.type() === "error") console.error(m.text().slice(-200))
})
const click = (title) => p.getByRole("button", { name: title, exact: true }).first().click()
try {
  await p.goto("http://127.0.0.1:4173")
  await p.waitForFunction(() => document.querySelector("footer")?.innerText.includes("Ready"))
  await p.waitForTimeout(600)
  await p.screenshot({ path: "tests/results/studio.png" })
  await click("Export")
  await click("Video")
  await p.getByText("Checking encoder…").waitFor({ state: "hidden" })
  console.log("4K support", await p.getByRole("alert").allTextContents())
  await p.getByLabel("Resolution", { exact: true }).selectOption("1080p")
  await p.getByRole("button", { name: "Standard" }).click()
  const f = p.waitForEvent("download", { timeout: 420000 })
  await click("Export MP4")
  const timer = setInterval(async () => {
    console.log(
      await p
        .locator(".modal")
        .innerText()
        .catch(() => ""),
    )
  }, 15000)
  try {
    const d = await Promise.race([
      f,
      p
        .getByRole("alert")
        .waitFor({ timeout: 420000 })
        .then(async () => {
          throw Error(await p.getByRole("alert").innerText())
        }),
    ])
    await d.saveAs("tests/results/Numeric Reveal.mp4")
    console.log("completed")
  } finally {
    clearInterval(timer)
  }
} finally {
  await browser.close()
}
