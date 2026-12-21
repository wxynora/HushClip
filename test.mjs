import { review } from "./dist/index.mjs";
import assert from "node:assert/strict";
const strings = (arr, o) =>
  review(
    arr.map((text) => ({ text })),
    o,
  ).map((ps) => ps.map((p) => p.text).join(""));
for (const text of [
  "草莓",
  "今天走了16000步",
  "操作",
  "吃肉",
  "2026-12-21",
  "下雨衣服湿了",
  "一个杯子的内壁",
  "几把椅子",
  "30元",
  "我爱你",
])
  assert.equal(strings([text])[0], text);
for (const text of [
  "杭州",
  "鸡巴",
  "鸡·巴",
  "奶子",
  "穴肉",
  "test@example.org",
  "13800138000",
  "https://example.org",
  "192.168.1.2",
  "星云路123号",
])
  assert.equal(strings([text])[0], "▓▓▓", text);
assert.deepEqual(strings(["地址在哪？", "星河花园", "2栋", "1203"]), [
  "地址在哪？",
  "▓▓▓",
  "▓▓▓",
  "▓▓▓",
]);
assert.deepEqual(strings(["取件码呢？", "123456"]), ["取件码呢？", "▓▓▓"]);
assert.equal(
  review([
    { text: "取件码呢？", position: 0 },
    { text: "123456", position: 2 },
  ])[1][0].pending,
  true,
);
assert.equal(
  strings(["电话是12345678"], { disabled: ["Contact"] })[0],
  "电话是12345678",
);
assert.equal(strings(["🌷我爱你"], { level: "affection" })[0], "🌷▓▓▓");
assert.equal(
  strings(["今天我爱你，宝贝，亲爱的。"], { level: "affection" })[0],
  "▓▓▓。",
);
assert.equal(strings(["杭州和杭州"], { allow: ["杭州"] })[0], "杭州和杭州");
assert.equal(strings(["例子"], { privateWords: ["例子"] })[0], "▓▓▓");
assert.equal(strings(["13800138000"], { allow: ["138"] })[0], "▓▓▓");

for (const time of [
  "2026-12-21 20:15",
  "2026-1-2 9:05",
  "2026-12-21 23:59:58",
]) {
  assert.equal(strings([time])[0], time);
  assert.equal(
    strings(["约在 " + time + " 13800138000"])[0],
    "约在 " + time + " ▓▓▓",
  );
}
assert.equal(strings(["2026-12-21 20"])[0], "▓▓▓");
console.log("rules OK");
