import { chromium } from "playwright"
import { mkdirSync, writeFileSync } from "node:fs"
import { strict as assert } from "node:assert"
const dir = "tests/results"
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] })
const p = await browser.newPage({ viewport: { width: 1366, height: 810 }, acceptDownloads: true })
p.setDefaultTimeout(10000)
const errors = []
p.on("pageerror", (e) => {
  console.error("page", e.message)
  errors.push(e.message)
})
p.on("console", (m) => {
  if (m.type() === "error") console.log("console", m.text().slice(-300))
})
const button = (name) => p.getByRole("button", { name, exact: true }).first()
const click = (name) => button(name).click()
const select = (name, value) => p.getByLabel(name, { exact: true }).first().selectOption(value)
const fill = async (name, value) => {
  const t = p.getByLabel(name, { exact: true }).first()
  await t.fill(String(value))
  await t.press("Enter")
}
const wait = () => p.waitForFunction(() => document.querySelector("footer")?.innerText.includes("Ready"))
const choose = async (name, file) => {
  const chooser = p.waitForEvent("filechooser")
  await click(name)
  await (await chooser).setFiles(file)
}
const shot = async (name) => {
  await p.waitForTimeout(250)
  await p.screenshot({ path: dir + "/" + name + ".png" })
}
const download = async (btn, name) => {
  const file = p.waitForEvent("download", { timeout: 60000 })
  await click(btn)
  const d = await Promise.race([
    file,
    p
      .locator("[role=alert]")
      .waitFor({ timeout: 61000 })
      .then(async () => {
        throw Error(await p.locator("[role=alert]").innerText())
      }),
  ])
  await d.saveAs(dir + "/" + name)
  console.log("downloaded", name)
}
const video = async (format, res = "720p", prefix = "video") => {
  await click("Export")
  await click("Video")
  await select("Format", format)
  await select("Resolution", res)
  if (res === "Custom") {
    await fill("Width value", 320)
    await fill("Height value", 214)
  }
  await fill("Duration value", 1)
  await p.waitForTimeout(400)
  await download(
    "Export " + format,
    prefix + "." + (format === "PNG sequence" ? "zip" : format.toLowerCase()),
  )
}
try {
  await p.goto(process.env.STUDIO_URL || "http://127.0.0.1:5173/")
  await wait()
  console.log(await p.locator("footer").innerText())
  await shot("desktop")
  if (!process.env.SHORT) {
    await click("Export")
    await p.getByText("300 DPI metadata").click()
    await shot("export")
    await download("Export PNG", "art.png")
    for (const format of ["JPEG", "WebP", "SVG"]) {
      await click("Export")
      await select("Format", format)
      await select("Resolution", "Original")
      if (format === "SVG") await p.getByText("Convert glyphs to paths").click()
      await download("Export " + format, "art." + format.toLowerCase())
    }
    await click("End")
    await shot("zoom")
    await click("Restart")
    await click("Play")
    await p.waitForTimeout(1800)
    await click("Pause")
    await shot("motion")
    await video("MP4")
    await video("WebM", "Custom")
    await video("MOV", "Custom")
    await video("GIF", "Custom")
    await video("PNG sequence", "Custom")
  }
  await click("Audio")
  const wave = Buffer.alloc(44 + 48000 * 4)
  wave.write("RIFF")
  wave.writeUInt32LE(wave.length - 8, 4)
  wave.write("WAVEfmt ", 8)
  wave.writeUInt32LE(16, 16)
  wave.writeUInt16LE(1, 20)
  wave.writeUInt16LE(1, 22)
  wave.writeUInt32LE(48000, 24)
  wave.writeUInt32LE(96000, 28)
  wave.writeUInt16LE(2, 32)
  wave.writeUInt16LE(16, 34)
  wave.write("data", 36)
  wave.writeUInt32LE(wave.length - 44, 40)
  for (let i = 0; i < 96000; i++)
    wave.writeInt16LE(Math.round(9000 * Math.sin((2 * Math.PI * 440 * i) / 48000)), 44 + i * 2)
  await choose("Upload audio", { name: "test.wav", mimeType: "audio/wav", buffer: wave })
  await button("Remove audio").waitFor()
  await video("MP4", "Custom", "audio")
  await click("Characters")
  for (const name of [
    "Arabic Letters",
    "Custom Words",
    "Custom Characters",
    "Japanese Characters",
    "Unicode Symbols and Emojis",
  ]) {
    await select("Character source", name)
    if (name === "Custom Words") await fill("Character set", "جمال العالم")
    await wait()
    await shot(name)
  }
  await download("Save project", "project.json")
  await select("Character source", "Numbers")
  await click("Open project")
  await choose("Open .glyph.json file", dir + "/project.json")
  await wait()
  await p.waitForTimeout(500)
  assert.equal(
    await p.getByLabel("Character source", { exact: true }).inputValue(),
    "Unicode Symbols and Emojis",
  )
  await click("Image")
  await select("Background", "Isolate portrait")
  await wait()
  await shot("portraitmask")
  await click("Presets")
  await p.waitForTimeout(2000)
  await shot("presets")
  await p.getByText("The Original", { exact: true }).click()
  await wait()
  for (const [name, draw] of [
    [
      "landscape",
      (g) => {
        g.fillStyle = "#8bc5fd"
        g.fillRect(0, 0, 600, 400)
        g.fillStyle = "#165732"
        g.beginPath()
        g.moveTo(0, 300)
        g.lineTo(300, 60)
        g.lineTo(600, 300)
        g.lineTo(600, 400)
        g.lineTo(0, 400)
        g.fill()
      },
    ],
    [
      "animal",
      (g) => {
        g.font = "340px sans-serif"
        g.fillText("🐱", 80, 315)
      },
    ],
    [
      "logo",
      (g) => {
        g.font = "bold 200px sans-serif"
        g.fillStyle = "#fff"
        g.fillText("GL", 100, 270)
      },
    ],
  ]) {
    const src = await p.evaluate((code) => {
      const c = document.createElement("canvas")
      c.width = 600
      c.height = 400
      eval("(" + code + ")")(c.getContext("2d"))
      return c.toDataURL()
    }, draw.toString())
    await choose("Upload image", {
      name: name + ".png",
      mimeType: "image/png",
      buffer: Buffer.from(src.split(",")[1], "base64"),
    })
    await p.waitForTimeout(350)
    await wait()
    await shot(name)
    assert(!/\bReady\s*0 glyphs/.test(await p.locator("footer").innerText()))
  }
  await click("Colors")
  await select("Rendering mode", "Original Colors")
  await wait()
  await shot("colors")
  await click("Export")
  await select("Resolution", "Original")
  await p.getByText("Transparent background", { exact: true }).last().click()
  await download("Export PNG", "alpha.png")
  if (process.env.SAMPLES) {
    for (const file of ["chelsea.png", "rocket.jpg", "astronaut.png"]) {
      await choose("Upload image", process.env.SAMPLES + "/" + file)
      await p.waitForTimeout(500)
      await wait()
      await shot(file.split(".")[0])
      await select("Rendering mode", "Original Colors")
      await wait()
      await shot("color-" + file.split(".")[0])
    }
  }
  assert.deepEqual(errors, [])
} catch (err) {
  console.error(err)
  await shot("failure")
  console.log((await p.locator("body").innerText()).slice(-450))
  process.exitCode = 1
} finally {
  await browser.close()
}
