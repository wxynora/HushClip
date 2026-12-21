import { webkit, chromium } from "playwright-core";
import assert from "node:assert/strict";

for (const engine of [webkit, chromium]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 700 },
      offline: true,
    });
    await page.setContent(
      '<meta name="viewport" content="width=device-width, initial-scale=1"><div id="scroll"><div id="app"></div></div>',
    );
    await page.addScriptTag({ path: "dist/hushclip.js" });
    for (const nested of [true, false]) {
      await page.evaluate(async (nested) => {
        const outer = document.querySelector("#scroll");
        outer.style.cssText = nested ? "height:460px;overflow:auto" : "";
        window.editor = HushClip.mount(
          document.querySelector("#app"),
          Array.from({ length: 45 }, (_, i) => ({ text: "消息 " + i })),
        );
        await window.editor.ready;
      }, nested);
      const read = () =>
        page.evaluate(async (nested) => {
          await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          );
          return (
            nested
              ? document.querySelector("#scroll")
              : document.scrollingElement
          ).scrollTop;
        }, nested);
      for (const locator of [
        page.locator(".msg").nth(22),
        page.getByText("青柠雏菊", { exact: true }),
      ]) {
        await locator.evaluate((e) => e.scrollIntoView({ block: "center" }));
        const before = await read();
        assert(before > 0);
        await locator.tap();
        assert.equal(await read(), before);
        if ((await locator.getAttribute("class")) === "msg") {
          await page.getByText("下一步", { exact: true }).tap();
        }
      }
      await page.evaluate(() => window.editor.destroy());
    }
    console.log(engine.name(), "mobile scroll OK");
  } finally {
    await browser.close();
  }
}
