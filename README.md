# 悄悄摘 · HushClip

> 想把聊天记录发给别人看，又不想暴露手机号、地址、取件码？HushClip 帮你一键摘出来、打好码、生成好看的长图。

**[▶ 在线体验 Demo](https://wxynora.github.io/HushClip/demo.html)**

![preview](preview.png)

**特点**

- 🔒 **完全离线**：所有识别和出图都在本地完成，聊天内容不上传、不进日志
- 🧠 **自动识别隐私**：联系方式、证件号、银行卡、地址定位、取件码/验证码、订单号、网络地址、车牌等八类默认开启，金额可选；中文省市区地名库内置
- 💗 **亲密内容遮挡**：可选「仅露骨」或「露骨＋日常亲密」，同一句里命中多处时整句打码
- 🎀 **26 种手帐胶带遮挡**：草莓牛奶、樱桃波点、兔兔、黑猫夜游、镭射贴纸……也可以同系列混贴
- 🖼️ **9 种成图皮肤**：平成、手帐、小票、极简，以及微信 / QQ / Telegram / iMessage 风格
- 📦 **零运行时依赖**：只需一个 `dist/hushclip.js`，也提供 ESM 和 TypeScript 类型
- 📱 **可嵌入 App**：附带 Android WebView / iOS WKWebView 接入方式和导出桥接示例

> ⚠️ 规则识别可能误判或漏判，分享前请自己再核对一遍。

## 快速开始

一套离线 Web 组件。双击 demo.html 体验选消息、检查打码、成图分享。只需要 dist/hushclip.js，无运行时包依赖。也可以导入 dist/index.mjs，类型见 dist/index.d.ts。

不想下载的话，可以直接通过 CDN 引用：

```html
<script src="https://cdn.jsdelivr.net/gh/wxynora/HushClip@v0.1.1/dist/hushclip.js"></script>
```

```js
import { mount } from "https://cdn.jsdelivr.net/gh/wxynora/HushClip@v0.1.1/dist/index.mjs"
```

## 网页和 PWA

```html
<div id="clip"></div>
<script src="dist/hushclip.js"></script>
<script>
const editor = HushClip.mount(document.getElementById('clip'), [
  {text:'取件码多少？',name:'阿梨',position:5},
  {text:'123456',mine:true,position:6}
], {
  privateWords:['松饼店'], allow:[], level:'explicit', threshold:3,
  css:':host{--pink:#ffe3eb}', skin:'平成', tape:'兔兔'
})
</script>
```

按时间顺序传入消息，position 为原列表位置。缺省选中全部，first 指定初始单选下标。跨未选中消息时不沿用上句语境。level 支持 off、explicit、affection。threshold 为 0 时仅遮词。默认开启八类隐私，金额关闭。疑似项默认保留。私词、白名单和手动决定仅在组件实例中有效。销毁用 editor.destroy()。直接调用 HushClip.review(messages, options) 可只取分段，start 和 end 是原文 UTF-16 半开区间。原文和编辑状态不要写进日志。

可选字段有 name、time、date，均传入展示字符串。开启昵称时请检查这些字段，它们不经过正文规则。头像为首字占位。当前支持文字摘录，图片、语音请由宿主先转为可分享文字。不含原生自由涂画和图片附件。分页以消息为单位，超长单条受设备画布大小限制。规则可能误判或漏判，分享前请核对。

## Android 和 iOS

将 demo.html 和 dist/hushclip.js 随应用打包，替换示例数据。Android WebView 可使用 WebViewAssetLoader 加载本地 assets，iOS WKWebView 使用 loadFileURL 并限定 allowingReadAccessTo 为组件目录。使用支持正则后顾、匹配索引及 Intl.Segmenter 的现代 WebView（建议 iOS 17+、Android System WebView 112+）。仅在受信任本地页面注册宿主消息桥，禁止跳到外部页面。传数据请用结构化消息，避免拼进脚本。

在 mount 第三个参数中传入下方 onExport，取代浏览器默认下载。iOS 注册名为 hushclip 的 WKScriptMessageHandler，Android 使用 WebViewCompat.addWebMessageListener 注册同名对象并限定本地来源。宿主接收 JSON 后解码 png，按 index 排序保存或交给系统分享面板。大图片可自行实现分片桥接。

```js
async function onExport(blob,index) {
  const png = await new Promise((ok,no)=>{
    const r = new FileReader()
    r.onload=()=>ok(r.result.split(',')[1])
    r.onerror=no
    r.readAsDataURL(blob)
  })
  const bridge=window.webkit?.messageHandlers?.hushclip ?? window.hushclip
  bridge.postMessage(JSON.stringify({index,png}))
}
```

## 修改和测试

src/ui.css 管界面，src/index.ts 管交互，src/card.ts 管 PNG，src/art.ts 是内嵌图案，src/core.ts 与 src/patterns.ts 是识别规则和词表。修改后运行 npm ci 和 npm test。node browser.mjs 使用已安装的 Chrome 离线检查交互和导出。地名数据许可见 NOTICE.txt。代码与素材以 MIT 许可发布，见 LICENSE。
