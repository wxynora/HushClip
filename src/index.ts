export * from "./core";
export * from "./card";
import {
  review,
  categories,
  type Options,
  type Message,
  type Part,
} from "./core";
import { card, prepare, skins, type Style } from "./card";
import { groups, art } from "./art";
import css from "./ui.css";
export interface Config extends Options, Style {
  onExport?: (image: Blob, index: number) => unknown;
  onCancel?: () => void;
  css?: string;
  first?: number;
  pages?: boolean;
}
export function mount(
  host: HTMLElement,
  source: Message[],
  config: Config = {},
) {
  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  const opt: Config = {
    disabled: ["Amount"],
    level: "explicit",
    threshold: 3,
    skin: "平成",
    size: 14,
    tape: "粉色像素",
    decor: true,
    ...config,
  };
  const all = source.map((m, i) => ({
    ...m,
    position: m.position ?? i,
    edits: [...(m.edits ?? [])],
    selected: config.first === undefined || config.first === i,
  }));
  let step = 0,
    privacy = true,
    adjust = false,
    editing = false,
    ready = false,
    alive = true;
  let canvases: HTMLCanvasElement[] = [],
    result: Part[][] = [];
  const style = document.createElement("style");
  style.textContent = css + (config.css ?? "");
  const main = document.createElement("main");
  root.replaceChildren(style, main);
  function add(
    parent: HTMLElement | DocumentFragment,
    tag: string,
    text = "",
    cls = "",
  ) {
    const a = document.createElement(tag);
    a.className = cls;
    a.textContent = text;
    parent.append(a);
    return a;
  }
  function btn(
    parent: HTMLElement,
    title: string,
    fn: () => void,
    pressed?: boolean,
    cls = "",
  ) {
    const b = add(parent, "button", title, cls) as HTMLButtonElement;
    b.type = "button";
    if (pressed !== undefined) b.setAttribute("aria-pressed", String(pressed));
    b.onclick = () => {
      const previous = step;
      fn();
      if (alive) draw(previous !== step);
    };
    return b;
  }
  function grid(parent: HTMLElement, n = 3) {
    const g = add(parent, "div", "", "grid");
    g.style.setProperty("--n", String(n));
    return g;
  }
  function box(parent: HTMLElement, title: string) {
    const b = add(parent, "fieldset");
    add(b, "legend", title);
    return b;
  }
  async function png(index = 0) {
    const c = canvases[index];
    if (!c) throw Error("请先预览");
    return new Promise<Blob>((ok, no) =>
      c.toBlob((b) => (b ? ok(b) : no(Error("图像过长，请分页"))), "image/png"),
    );
  }
  async function save() {
    const blobs = await Promise.all(canvases.map((_, i) => png(i)));
    for (const [i, b] of blobs.entries()) {
      if (config.onExport) {
        await config.onExport(b, i);
        continue;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download =
        blobs.length === 1 ? "HushClip.png" : "HushClip-" + (i + 1) + ".png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }
  }
  const destroy = () => {
    alive = false;
    root.replaceChildren();
    canvases = [];
    result = [];
  };
  function draw(navigating = false) {
    // WebKit can clamp a scrolling ancestor to zero if the live list is emptied.
    const positions = new Map<Element, number>();
    if (!navigating) {
      for (let el: Element | null = main; el; ) {
        if (el.scrollTop) positions.set(el, el.scrollTop);
        const tree = el.getRootNode();
        el =
          el.parentElement ?? (tree instanceof ShadowRoot ? tree.host : null);
      }
    }
    const page = document.createDocumentFragment();
    render(page);
    main.replaceChildren(page);
    if (navigating) host.scrollIntoView({ block: "start" });
    for (const [el, top] of positions)
      if (el.scrollTop !== top) el.scrollTop = top;
  }
  function render(page: DocumentFragment) {
    canvases = [];
    const messages = all.filter((m) => m.selected);
    const header = add(page, "header");
    btn(header, step ? "返回" : "取消", () => {
      if (step) {
        step--;
        editing = false;
      } else if (config.onCancel) config.onCancel();
      else destroy();
    });
    add(header, "b", "分享摘录卡");
    const next = btn(
      header,
      ["下一步", "预览", "分享"][step],
      () => {
        step++;
      },
      undefined,
      "go",
    );
    next.disabled = !ready || !messages.length || editing;
    const nav = add(page, "nav");
    ["选消息 · " + messages.length, "检查打码", "成图"].forEach((s, i) => {
      if (i) add(nav, "hr");
      add(nav, "i", step > i ? "✓" : String(i + 1), step >= i ? "active" : "");
      add(nav, "span", s);
    });
    const body = add(page, "article");
    if (!step) {
      for (const m of all) {
        const a = add(
          body,
          "button",
          "",
          "msg" + (m.mine ? " mine" : ""),
        ) as HTMLButtonElement;
        a.type = "button";
        a.setAttribute("aria-pressed", String(m.selected));
        const tick = add(a, "i", m.selected ? "✓" : "");
        a.onclick = () => {
          m.selected = !m.selected;
          a.setAttribute("aria-pressed", String(m.selected));
          tick.textContent = m.selected ? "✓" : "";
          const count = all.filter((row) => row.selected).length;
          nav.querySelector("span")!.textContent = "选消息 · " + count;
          next.disabled = !ready || count === 0;
        };
        add(a, "span", m.text);
      }
      return;
    }
    const keys = Object.keys(categories) as (keyof typeof categories)[];
    const disabled = opt.disabled ?? [];
    result = review(
      messages,
      privacy ? opt : { ...opt, disabled: keys, privateWords: [] },
    );
    const pending = result.flatMap((row, i) =>
      row.filter((p) => p.pending).map((p) => ({ p, i })),
    );
    if (step === 1) {
      add(
        body,
        "small",
        "点打码处查看原因。疑似内容默认保留，请在分享前检查。",
      );
      const panel = box(body, "打码");
      btn(
        panel,
        "遮隐私",
        () => {
          privacy = !privacy;
        },
        privacy,
        "wide",
      );
      const row = add(panel, "div", "", "row");
      add(
        row,
        "span",
        "隐私分类 · 已选 " +
          keys.filter((k) => !disabled.includes(k)).length +
          " 项",
      );
      btn(row, adjust ? "收起" : "调整", () => {
        adjust = !adjust;
      });
      if (adjust) {
        const g = grid(panel);
        for (const k of keys)
          btn(
            g,
            categories[k],
            () => {
              opt.disabled = disabled.includes(k)
                ? disabled.filter((x) => x !== k)
                : [...disabled, k];
            },
            !disabled.includes(k),
          );
      }
      add(panel, "div", "亲密内容");
      const level = grid(panel);
      level.style.gridTemplateColumns = "1fr 1fr 1.6fr";
      (["off", "explicit", "affection"] as const).forEach((v, i) =>
        btn(
          level,
          ["关闭", "仅露骨", "露骨＋日常亲密"][i],
          () => {
            opt.level = v;
          },
          opt.level === v,
        ),
      );
      if (opt.level !== "off") {
        add(panel, "div", "同句连续命中几处后整句打码（间隔最多 8 字）");
        const count = grid(panel, 4);
        for (const n of [0, 2, 3, 4])
          btn(
            count,
            n ? n + "处" : "仅遮词",
            () => {
              opt.threshold = n;
            },
            opt.threshold === n,
          );
      }
      add(panel, "div", "遮挡样式");
      const g = grid(panel);
      for (const [i, group] of groups.entries())
        for (const name of i === 6 ? [...group, "粉色像素"] : group) {
          const b = btn(
            g,
            "",
            () => {
              opt.tape = name;
              opt.mix = false;
              opt.shift = 0;
            },
            opt.tape === name,
            "tape",
          );
          if (art[name]) {
            const img = add(b, "img") as HTMLImageElement;
            img.src = art[name];
            img.alt = "";
          } else add(b, "span", "▓▓▓").style.color = "#c7bec8";
          add(b, "span", name);
        }
      btn(
        g,
        "同系列混贴",
        () => {
          opt.mix = !opt.mix;
          if (opt.mix && !art[opt.tape!]) opt.tape = groups[0][0];
        },
        !!opt.mix,
      );
      if (opt.mix) {
        const mix = add(panel, "div", "", "row"),
          group = groups.find((a) => a.includes(opt.tape!))!;
        group.forEach((_, i) => {
          const img = add(mix, "img") as HTMLImageElement;
          img.src =
            art[
              group[
                (group.indexOf(opt.tape!) + i + (opt.shift ?? 0)) % group.length
              ]
            ];
          img.alt = "";
          img.style.width = "22%";
        });
        btn(mix, "换顺序", () => {
          opt.shift = (opt.shift ?? 0) + 1;
        });
      }
      const dict = box(body, "本次词库");
      if (!editing)
        btn(
          dict,
          "编辑私词和白名单",
          () => {
            editing = true;
          },
          undefined,
          "wide",
        );
      else {
        function field(title: string, list: string[] = []) {
          add(dict, "div", title);
          const a = add(dict, "textarea") as HTMLTextAreaElement;
          a.value = list.join("\n");
          return a;
        }
        const privateWords = field("私词 · 每行一个", opt.privateWords),
          allow = field("白名单 · 完整匹配免自动打码", opt.allow);
        const buttons = grid(dict, 2);
        btn(buttons, "取消", () => {
          editing = false;
        });
        btn(buttons, "应用", () => {
          opt.privateWords = privateWords.value.split("\n").filter(Boolean);
          opt.allow = allow.value.split("\n").filter(Boolean);
          editing = false;
        });
      }
      const display = grid(box(body, "显示"), 4);
      (["avatars", "names", "dates", "times"] as const).forEach((k, i) =>
        btn(
          display,
          ["头像", "昵称", "日期", "时间"][i],
          () => {
            opt[k] = !opt[k];
          },
          !!opt[k],
        ),
      );
      const layout = box(body, "版式"),
        skinGrid = grid(layout);
      for (const k of [
        "原样",
        "平成",
        "手帐",
        "小票",
        "极简",
        "微信",
        "Telegram",
        "iMessage",
        "QQ",
      ] as (keyof typeof skins)[])
        btn(
          skinGrid,
          k,
          () => {
            opt.skin = k;
          },
          opt.skin === k,
        );
      add(layout, "div", "底色");
      const colors = grid(layout, 4);
      [undefined, "#fff3f7", "#f1f1ff", "#fff"].forEach((v, i) =>
        btn(
          colors,
          ["原色", "粉", "紫", "白"][i],
          () => {
            opt.paper = v;
          },
          opt.paper === v,
        ),
      );
      add(layout, "div", "字号 · 成图");
      const sizes = grid(layout, 5);
      [12, 14, 17].forEach((v, i) =>
        btn(
          sizes,
          ["小", "中", "大"][i],
          () => {
            opt.size = v;
          },
          opt.size === v,
        ),
      );
      btn(
        sizes,
        "长图",
        () => {
          opt.pages = false;
        },
        !opt.pages,
      );
      btn(
        sizes,
        "分页",
        () => {
          opt.pages = true;
        },
        !!opt.pages,
      );
      btn(
        layout,
        "🎀 贴纸装饰",
        () => {
          opt.decor = !opt.decor;
        },
        opt.decor,
        "wide",
      );
      add(body, "b", "逐条检查 · " + messages.length + " 条");
    }
    const status = add(
      body,
      "output",
      pending.length
        ? "待确认 " + pending.length + " 处，当前会保留原文。"
        : "",
    );
    function inspect(i: number, p: Part, parent: HTMLElement) {
      const m = messages[i],
        term = m.text.slice(p.start, p.end);
      const b = box(parent, p.pending ? "待确认" : "遮挡原因");
      add(
        b,
        "div",
        "第 " + (i + 1) + " 条 · " + p.reason + (p.pending ? " · " + term : ""),
      );
      const buttons = grid(b, 2);
      function edit(hide: boolean) {
        m.edits.push({ start: p.start, end: p.end, hide });
      }
      if (p.pending) btn(buttons, "遮住", () => edit(true));
      btn(buttons, p.pending ? "保留" : "恢复此处", () => edit(false));
      if (!p.pending && p.reason !== "私词" && p.reason !== "手动遮挡")
        btn(buttons, "本次信任此词", () => {
          opt.allow = [...(opt.allow ?? []), term];
        });
    }
    if (step === 1) for (const { i, p } of pending) inspect(i, p, body);
    const detail = add(body, "div");
    let first = 0,
      hitCount = 0;
    while (first < messages.length) {
      let end = messages.length;
      const render = (to: number) =>
        card(messages.slice(first, to), result.slice(first, to), {
          ...opt,
          peerName: opt.peerName ?? messages.find((m) => !m.mine)?.name,
          shift: (opt.shift ?? 0) + hitCount,
        });
      if (opt.pages) {
        end = first + 1;
        while (end < messages.length && render(end + 1).height <= 800) end++;
      }
      const { canvas, hits, height } = render(end);
      canvases.push(canvas);
      const fig = add(body, "figure");
      fig.append(canvas);
      if (step === 1)
        for (const hit of hits) {
          const i = first + hit.index;
          const a = add(fig, "button") as HTMLButtonElement;
          a.type = "button";
          a.setAttribute("aria-label", "遮挡 " + ++hitCount);
          a.style.cssText =
            "left:" +
            hit.x / 3.6 +
            "%;top:" +
            ((hit.y - 13) * 100) / height +
            "%;width:13.34%;height:" +
            2600 / height +
            "%";
          a.onclick = () => {
            detail.replaceChildren();
            inspect(i, hit.part, detail);
            detail.scrollIntoView({ block: "nearest" });
          };
        }
      if (step === 2) hitCount += hits.length;
      first = end;
    }
    if (step === 2)
      next.onclick = async () => {
        next.disabled = true;
        try {
          await save();
        } catch {
          status.textContent = "导出失败，请检查保存权限或切换分页。";
        } finally {
          next.disabled = false;
        }
      };
  }
  draw();
  const loaded = prepare()
    .then(() => {
      ready = true;
      if (alive) draw();
    })
    .catch(() => {
      if (alive) add(main, "output", "贴纸加载失败，请允许本地 data 图片。");
    });
  return { png, ready: loaded, parts: () => result, destroy };
}
