import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 800 },
    offline: true,
  });
  page.on("pageerror", console.error);
  page.setDefaultTimeout(3000);
  await page.goto(new URL("demo.html", import.meta.url).href);
  await page.getByText("下一步").click();
  await page.getByText("樱桃波点").click();
  await page.locator("canvas").waitFor();
  for (const width of [320, 390, 768, 390]) {
    await page.setViewportSize({ width, height: 860 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
  }
  await page.locator("fieldset").first().screenshot({ path: "preview.png" });
  await page.getByLabel("遮挡 2").click();
  await page.getByText("恢复此处").click();
  assert.equal(await page.locator("figure button").count(), 1);
  await page.getByText("青柠雏菊").click();
  await page.getByText("预览", { exact: true }).click();
  const saved = page.waitForEvent("download");
  await page.getByText("分享", { exact: true }).click();
  assert.equal((await saved).suggestedFilename(), "HushClip.png");
  assert.equal(
    await page.evaluate(() => {
      const picture = (text) =>
        HushClip.card(
          [{ text }],
          HushClip.review([{ text }]),
        ).canvas.toDataURL();
      return (
        picture("取件码123456") === picture("取件码654321") &&
        picture("取件码123456") !== picture("普通消息")
      );
    }),
    true,
  );
  for (const skin of ["QQ", "微信", "Telegram", "iMessage"]) {
    for (const names of [false, true]) {
      const same = await page.evaluate(
        ({ skin, names }) => {
          const messages = [{ text: "晚安", name: "小梨" }];
          const top = (avatars) => {
            const { canvas } = HushClip.card(
              messages,
              HushClip.review(messages),
              { skin, names, avatars },
            );
            return canvas.getContext("2d").getImageData(0, 0, 720, 72).data;
          };
          const on = top(true),
            off = top(false);
          return on.every((v, i) => v === off[i]);
        },
        { skin, names },
      );
      assert.equal(same, ["QQ", "微信"].includes(skin));
    }
  }
  console.log("offline UI + PNG + 4 headers OK");
} finally {
  await browser.close();
}
