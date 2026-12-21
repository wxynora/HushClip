import * as r from "./patterns";
export { categories } from "./patterns";
type Category = keyof typeof r.categories;
export interface Options {
  disabled?: Category[];
  level?: "off" | "explicit" | "affection";
  threshold?: number;
  allow?: string[];
  privateWords?: string[];
}
export interface Edit {
  start: number;
  end: number;
  hide: boolean;
}
export interface Message {
  text: string;
  mine?: boolean;
  name?: string;
  date?: string;
  time?: string;
  position?: number;
  edits?: Edit[];
}
export interface Part {
  start: number;
  end: number;
  text: string;
  reason?: string;
  pending?: boolean;
}
const names = new Map<string, string[]>();
for (const n of r.places.sort((a, b) => b.length - a.length)) {
  if (!names.has(n[0])) names.set(n[0], []);
  names.get(n[0])!.push(n);
}
const test = (re: RegExp, s: string) => s.search(re) >= 0;
const anchored = new Map<RegExp, RegExp>();
function full(re: RegExp, s: string): boolean {
  if (!anchored.has(re))
    anchored.set(re, new RegExp("^(?:" + re.source + ")$", "iu"));
  return anchored.get(re)!.test(s);
}
function validCard(s: string) {
  let sum = 0;
  Array.from(s)
    .reverse()
    .forEach((n, i) => {
      let a = +n * (1 + (i % 2));
      sum += a > 9 ? a - 9 : a;
    });
  return sum % 10 === 0;
}
function cueFor(q: string): Category | "Steps" {
  if (/步/.test(q)) return "Steps";
  if (/手机|电话|微信|邮箱|QQ/i.test(q)) return "Contact";
  if (/护照|身份证/.test(q)) return "Identity";
  if (/银行卡/.test(q)) return "Finance";
  if (/密码|密钥/.test(q)) return "Secret";
  if (/地址|住哪|住址|寄到|门牌|房间/.test(q)) return "Address";
  return "Code";
}
type Cue = ReturnType<typeof cueFor> | "Body" | "";
export function review(messages: Message[], options: Options = {}) {
  const enabled = (k: Category) =>
    !(options.disabled ?? ["Amount"]).includes(k);
  let next: Cue = "";
  return messages.map(({ text: s, edits = [], position }, i) => {
    const prev = i ? (messages[i - 1].position ?? i - 1) : -1;
    const prior: Cue =
      prev + 1 === (position ?? i) && !test(r.topicReset, s) ? next : "";
    next = "";
    const value = s.trim(),
      off = s.indexOf(value);
    const labels = Array<string>(s.length).fill(""),
      weak = Array<string>(s.length).fill(""),
      claimed = new Uint8Array(s.length);
    function mark(a: number, b: number, label: string, pending = false) {
      (pending ? weak : labels).fill(label, a, b);
    }
    for (const [k, label, pattern] of r.fields)
      for (const m of s.matchAll(pattern)) {
        const [a, b] = m.indices![1];
        claimed.fill(1, a, b);
        if (enabled(k)) mark(a, b, label);
      }
    for (const m of s.matchAll(r.privateField)) {
      let [a, b] = m.indices![1];
      const key = s.slice(m.index, a);
      const k = /^(住在|地址)/.test(key)
        ? "Address"
        : /^(公司|学校)/.test(key)
          ? "Trip"
          : /^(我叫|姓名|收件人)/.test(key)
            ? "Identity"
            : key.startsWith("密码")
              ? "Secret"
              : "Contact";
      if (k === "Address") {
        const stop = m[1].search(r.addressEnd);
        if (stop >= 0) b = a + stop;
      }
      if (k === "Contact")
        b = a + (/^[\w+.-]+/.exec(m[1])?.[0].length ?? m[1].length);
      if (enabled(k)) mark(a, b, r.categories[k]);
    }
    if (enabled("Address")) {
      for (let j = 0; j < s.length; j++) {
        const n = names
          .get(s[j])
          ?.find(
            (n) =>
              s.startsWith(n, j) &&
              (!r.ambiguous.includes(n) ||
                r.prefixes.some((x) => s.endsWith(x, j)) ||
                r.suffixes.some((x) => s.startsWith(x, j + n.length))),
          );
        if (n) {
          mark(j, j + n.length, "地名");
          j += n.length - 1;
        }
      }
      for (const m of s.matchAll(r.streetAddress))
        mark(...m.indices![1], "街道及门牌");
      const place =
        full(r.placeAnswer, value) &&
        (prior === "Address" || test(r.residential, value));
      if (place || (!full(r.calendarDate, value) && full(r.building, value))) {
        if (place || prior === "Address")
          mark(off, off + value.length, "地址及楼栋");
        next = "Address";
      } else if (prior === "Address" && full(r.room, value))
        mark(off, off + value.length, "后续房号");
    }
    for (const m of s.matchAll(r.venue)) {
      const name = m[1].split(r.locationCue).pop()!;
      if (
        name.length >= 2 &&
        !name.endsWith("的") &&
        !r.genericVenue.includes(name) &&
        enabled(/小区|公寓|大厦/.test(m[2]) ? "Address" : "Trip")
      )
        mark(m.indices![1][1] - name.length, m.indices![0][1], "场所名称");
    }
    const reply = value.split(/[，。！？,;；\n]/)[0].trimEnd();
    if (
      prior &&
      prior !== "Steps" &&
      prior !== "Address" &&
      prior !== "Body" &&
      (full(r.answer, reply) ||
        (prior === "Secret" && /^[!-~]+$/.test(reply))) &&
      (/\d/.test(reply.normalize("NFKC")) ||
        prior === "Contact" ||
        prior === "Secret")
    ) {
      claimed.fill(1, off, off + reply.length);
      if (enabled(prior))
        mark(off, off + reply.length, "上一条询问" + r.categories[prior]);
    }
    // Preserve UTF-16 offsets and prevent minutes joining a following number.
    const numericText = s.includes(":")
      ? s.replace(r.timestamp, (time) => "#".repeat(time.length))
      : s;
    for (const m of numericText.matchAll(r.numbers)) {
      const [a, b] = m.indices![0],
        digits = m[0].normalize("NFKC").replace(/\D/g, "");
      if (
        claimed[a] ||
        full(r.calendarDate, m[0]) ||
        test(r.measures, s.slice(b, b + 9)) ||
        (prior === "Steps" && value === m[0])
      )
        continue;
      if (
        digits.length >= 13 &&
        digits.length <= 19 &&
        !m[0].includes("+") &&
        validCard(digits)
      ) {
        if (enabled("Finance")) mark(a, b, "银行卡校验位匹配");
      } else if (digits.length >= 7 && enabled("Contact")) mark(a, b, "长号码");
      else if (
        digits.length >= 4 &&
        digits.length <= 6 &&
        value === m[0] &&
        enabled("Code")
      )
        mark(a, b, "可能是短码", true);
    }
    const q = value.matchAll(r.question).next().value?.[1];
    if (q && !test(r.topicReset, value)) next = cueFor(q);
    if (options.level !== "off") {
      for (const sentence of s.matchAll(r.excerptSentence)) {
        const hits: [number, number][] = [];
        // Keep offsets in the original UTF-16 string even for compatibility expansions.
        for (const compact of [false, true]) {
          let str = "",
            pos = sentence.index;
          const starts: number[] = [],
            ends: number[] = [];
          for (const ch of sentence[0]) {
            for (const unit of ch.normalize("NFKC").split("")) {
              if (compact && test(r.intimateSeparators, unit)) continue;
              str += unit;
              starts.push(pos);
              ends.push(pos + ch.length);
            }
            pos += ch.length;
          }
          for (const re of options.level === "affection"
            ? [r.intimateInfo, r.affectionInfo]
            : [r.intimateInfo])
            for (const m of str.matchAll(re))
              hits.push([starts[m.index], ends[m.index + m[0].length - 1]]);
        }
        let last = -1,
          run = 0;
        for (const [a, b] of hits.sort((x, y) => x[0] - y[0])) {
          if (options.allow?.includes(s.slice(a, b))) continue;
          if (a >= last)
            run =
              last >= 0 && Array.from(s.slice(last, a)).length <= 8
                ? run + 1
                : 1;
          last = Math.max(last, b);
          mark(a, b, "亲密表达");
          const threshold = options.threshold ?? 3;
          if (threshold > 0 && run >= threshold) {
            mark(...sentence.indices![0], "连续命中 " + run + " 处");
            break;
          }
        }
      }
      if (!test(r.topicReset, value)) {
        for (const m of s.matchAll(r.weakBody)) {
          const near = s.slice(
            Math.max(0, m.index - 12),
            m.index + m[0].length + 12,
          );
          if (test(r.ordinary, near)) continue;
          if (test(r.bodyCues, near) || prior === "Body")
            mark(...m.indices![0], "附近有亲密表达");
          else if (value === m[0]) mark(...m.indices![0], "多义词", true);
        }
        if (!next && test(r.bodyCues, value) && !test(r.ordinary, value))
          next = "Body";
      }
    }
    // Only trust a complete span. A trusted prefix must never expose part of a phone or address.
    if (options.allow?.length) {
      for (const mask of [labels, weak]) {
        for (let a = 0; a < s.length; ) {
          if (!mask[a]) {
            a++;
            continue;
          }
          let b = a + 1;
          while (b < s.length && mask[b]) b++;
          if (options.allow.includes(s.slice(a, b))) mask.fill("", a, b);
          a = b;
        }
      }
    }
    const words = options.privateWords,
      reason = "私词";
    for (const word of words ?? [])
      if (word)
        for (let a = s.indexOf(word); a >= 0; a = s.indexOf(word, a + 1)) {
          mark(a, a + word.length, reason);
          weak.fill("", a, a + word.length);
        }
    for (const { start, end, hide } of edits) {
      mark(start, end, hide ? "手动遮挡" : "");
      weak.fill("", start, end);
    }
    const parts: Part[] = [];
    for (let a = 0, b; a < s.length; a = b) {
      const hidden = !!labels[a],
        pending = !hidden && !!weak[a];
      b = a + 1;
      while (
        b < s.length &&
        !!labels[b] === hidden &&
        (hidden || !!weak[b] === pending)
      )
        b++;
      parts.push({
        start: a,
        end: b,
        text: hidden ? "▓▓▓" : s.slice(a, b),
        reason: labels[a] || weak[a] || undefined,
        pending,
      });
    }
    return parts;
  });
}
