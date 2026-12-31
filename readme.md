# 辉哥 Draw 原生 iOS App

AI 图像创作工作台，采用 Expo / React Native 构建。

## 当前能力

- 文生图
- 参考图上传（支持多张参考图）
- 参考图编辑
- 三个生图接口可分别配置，随时切换「启动」
- 输出格式：PNG / JPG / GIF / SVG（GPT Image 2.6 支持多格式与动图参数）
- 内置提示词模板
- 生成结果展示
- 再次修改
- 作品历史（本地持久化，可保存到相册、复制提示词、一键再改）
- 新春主题（红金界面、灯笼装饰与底栏「福」字，设置里可随时开关，过完元宵自动关闭）

## v0.8.4 · 新春主题、连接稳定性与体积精简（2026-12）

**新春主题（红金）**

- 创作页、生成等待页、画廊页、设置页整体切换为红金新春配色：暖米渐变背景 + 金红光晕 + 顶部左右悬挂灯笼 + 「新春快乐 · 丁未羊年」条幅，标题旁加红色「福」印与「新春」徽章
- 底栏改为织锦红底金边：四角回纹、金色菱形分隔、选中项金色渐变胶囊，三个标签「创作 / 画廊 / 设置」两侧各一个金色「福」字
- 生成等待页：金色进度环、红金渐变进度条、卡片内迷你灯笼与「福」印角标
- 设置页新增「新春主题」开关（默认开启，过完元宵 2027-02-20 自动关闭，手动开关会被记住）；关闭后恢复原蓝紫玻璃主题
- 弹窗、选项 chip、按钮、输入框、作品卡片全部按主题色板适配；未新增图片资源，装饰全部由 View + 渐变绘制
- 顺带修复提示词广场弹窗背景为深色导致文字看不清的问题

**连接稳定性**

- 修复「多次生图后连不上接口、退出重进才恢复」：请求的超时与取消现在覆盖到响应体读取完成，响应体卡住时会主动中止并释放连接，不再占满 iOS 同域连接池；新任务开始前也会中止上一次残留请求
- 网络层快速失败（5 秒内未拿到响应）自动重试一次；超时或慢失败不自动重试，失败弹窗新增「重试」按钮
- 测试连接、拉取模型同样带一次快速失败重试

**界面与体积**

- 设置页「我的配置」不再收起，始终展开显示统计、测试连接与接口列表（单个接口的编辑区仍可折叠）
- 图标库由整包导入改为仅按需引入 Ionicons，移除其余 14 套未使用字体（约 3.6MB）
- 启动图分辨率由 1290×2796 调整为 860×1864（画面内容不变），删除未使用的 Android 自适应图标
- 体积二次精简（build 20261231.2）：剥离主程序与 React / hermes / ReactNativeDependencies 的符号表（约 8.8MB 原始符号，压缩后 IPA 再减约 1.3MB）；Ionicons 字体子集化到实际使用的 14 个字形（390KB → 5KB）；CI 构建改为按设备尺寸生成 AppIcon 集合、不再打包 1024×1024 marketing 图标（约 4.2MB）
- 最终精简版 IPA **11.4MB**（build 20261231.2）：`Assets.car` 降至 5.88MB（860×1864 启动图、去掉 1024 图标 rendition）、四个二进制符号表已剥离、Ionicons 字体已子集化；相比 0.8.3 的 24.16MB 减少约 12.8MB
- 下载：GitHub Releases `v0.8.4` 附件 `huige-draw-0.8.4-unsigned.ipa`

## v0.8.3 · 取消即时生效、多图兼容与 2.6 提速（2026-12）

- 取消生成即时生效：点击「取消生成」立即退出生成页并中止请求；请求返回、落盘前后都会检查取消状态，已取消则丢弃结果并删除刚写入的本地文件，不再出现「点了没反应、图还是出来了」
- 多图改图兼容降级：参考图上传前压缩（长边不超过 2048，质量 0.85），减少 multipart 体积；多图字段按 `image[]` → 重复 `image` → 仅第一张依次降级，接口只支持单图时提示已使用第一张；`input_fidelity` 降级条件收窄，避免多图报错被误判多打一轮请求
- 2.6 返回提速：去掉结果返回后的 450ms 进度等待，拿到结果立即退出生成页并打开预览；大 base64 解析跳过整串 trim 与全串正则，降低主线程阻塞
- 生成页新增已用秒数，超过 30 秒提示 2.6 高画质 / 4K / GIF 通常需要 1~2 分钟；画质与格式行补充耗时提示

## v0.8.2 · 格式提示、预览关闭与「原图」尺寸（2026-12）

- 修复单格式模型（如香蕉 / Gemini Image）每次生图都弹出「实际输出格式已校正」的误报：只有支持多格式的模型（GPT Image 2.6）在接口返回格式与所选不一致时才提示，单格式模型返回 PNG / JPG 均按真实格式静默保存
- 修复作品预览弹窗右上角关闭按钮点不到的问题：不再依赖 `Modal` 内 `SafeAreaView` 的安全区，改用 `useSafeAreaInsets` + 启动窗口尺寸兜底定位，并放大点击热区、提高层级避免被图片遮挡
- 尺寸选项由默认「方图」改为「原图」：以图改图时自动读取参考图宽高并匹配到接口支持的最接近比例（1:1 / 2:3 / 3:2 / 3:4 / 4:3 / 4:5 / 5:4 / 9:16 / 16:9 / 21:9），像素仍由清晰度（标准 / 2K / 4K）决定；文生图无参考图时回退 1:1
- 像素表补齐 2:3、3:2、4:5、5:4、21:9 三档尺寸，界面显示「按参考图比例 X 输出」提示

## v0.8.1 · 体验重构与全面屏适配（2026-12）

**全面屏与视觉**

- 修复全面屏机型（iPhone 17 / iOS 27）顶部状态栏与底部 Home 指示条区域出现纯色色带的问题：渐变背景改为铺满整屏，安全区只避让顶部刘海 / 灵动岛，底部标签栏按 `useSafeAreaInsets` 自动悬浮在 Home 指示条上方
- 更换全新应用图标与启动图；启动图采用原图完整居中 + 同图高斯模糊延展，不裁切画面文字
- 选项行统一为 `OptionRow` 组件（模型 / 尺寸 / 清晰度 / 画质 / 格式 / GIF 帧数与间隔），补齐全局按压反馈
- 作品缩略图与预览页图片加载失败时显示占位提示，不再一片空白
- 修复 4 处浅色主题下近白不可见的对比度问题（底栏非激活图标、参考图删除角标、空状态图标、输入框占位文字）
- 输入框拖动页面即可收起键盘；弹窗按钮与强调色统一

**架构与代码质量**

- `App.tsx` 从 3100+ 行拆分为 `src/screens`（创作 / 画廊 / 设置）、`src/components`（标签栏 / 作品单元 / 预览弹窗 / 提示词模板 / 选项行）、`src/hooks`（配置 / 历史 / 生成 / 作品操作）与 `theme` / `types` / `config`
- 清理死代码：138 个未使用样式、未调用的文本助手函数与状态，移除 `react-native-webview` 依赖
- 修复：清空历史与超限淘汰时同步删除 App 内本地图片文件；历史存档损坏时容错；接口地址切换后重置连接状态；宽屏（平板 / Web）内容与标签栏同轴居中
- TypeScript 严格化：`api.ts` / `image-response.ts` 的 `any` 全部替换为 `unknown` + 类型守卫，ESLint 0 error / 0 warning

## v0.8.0 · 多接口与 GPT Image 2.6 GIF / SVG（2026-12）

- 三个可切换的生图接口槽位（设置页每张卡片可一键「启动」），API Key 仍存 Keychain
- 支持 `gpt-image-2.6-sunburst` / `gpt-image-2.6-flare`，新增 PNG / JPG / GIF / SVG 输出格式选择；GIF 可调帧数与帧间隔（仅文生图）
- 落盘时按文件魔数校正真实格式，识别 HTML 错误页；SVG 通过系统分享存文件
- 移除文本接口与创作助手 / 提示词优化，内置提示词模板保留

## v0.6.9 · 白色液态玻璃视觉（2026-11）

整体界面从深色霓虹改为白色液态玻璃（Liquid Glass）体系，参考 iOS 26 玻璃语言的视觉特征，不使用 WebGL 折射（原因见下）。

**构成方式**

- **底层光源**：三层 520×520 的 `LinearGradient` 圆形光晕（蓝 / 紫 / 青），渐变在圆内衰减到全透明，因此没有硬边，只留柔和的色彩漫射
- **玻璃面板**：卡片底色为 `rgba(255,255,255,.72~.90)` 半透明白，靠三层信息定义体积——冷调投影（`#1F3355`，不透明度 0.10）、发丝描边（`rgba(15,23,41,.06)`）、以及顶部 1px 白色高光边（`styles.specular`）
- **文字**：主文字 `#0F1729`，次级 `rgba(15,23,41,.46~.62)`；强调色块上统一用新增的 `C.onAccent`（原来复用 `C.bg`，浅色主题下会失效）
- **强调色**：主色靛蓝 `#3D5AFE`，辅色紫 `#5B4BE8`、湖蓝 `#0EA5B7`，都按白底对比度重新取值

**为什么没有用 WebGL 折射**

参考项目 [`martin65536/liquid-glass-webgl`](https://github.com/martin65536/liquid-glass-webgl)（AGPL-3.0）用 WebGL 实现了真实的折射与色差，其上游是 [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass)。两个原因没有直接引入：

1. **许可**：AGPL-3.0 要求衍生作品同样开源，直接搬着色器到闭源 App 不合规。本项目只借鉴视觉语言，未复制其代码。
2. **形态**：该方案面向少量玻璃控件的展示场景（README 自述「~10 个玻璃元素同屏 60fps」），而本应用是长列表 + 表单的工作台，全屏 WebGL 折射会带来持续 GPU 开销与电量消耗。

若后续确实需要真实折射，建议只在**单个控件**上做（例如主按钮或底部标签栏），用 `expo-gl` + 自定义 shader，而不是全屏背景。

**兼容性**：`expo-linear-gradient` 为新增依赖，iOS / Android / Web 均支持，无需 prebuild 改动。

## 报错文案

界面上出现的所有报错都是中文，不会把接口返回的英文原文直接抛给用户。

**实现方式**：`src/lib/messages.ts` 是唯一出口，`App.tsx` 的 `friendlyErrorMessage` 与 `api.ts` 的所有错误构造都走它。

- HTTP 状态码 → 中文解释（401「API Key 无效或已过期」、429「请求过于频繁，或账户额度已用完」、504「接口响应超时」等），状态码本身保留在括号里，方便反馈问题
- 服务端常见英文错误按规则翻译：额度不足、Key 无效、限流、内容拦截、模型不存在、超时、网络失败等
- 无法识别的错误统一回落到「操作失败，请稍后重试」，不透出英文

**关键设计**：`ApiError` 同时携带 `message`（中文，用于展示）与 `raw` / `status`（服务端原文与状态码，用于机器判定）。端点降级（如 `/v1/images/edits` 404 后换 `/v1/images/edit`）依赖 `raw` 判断，**不能**改成匹配中文文案，否则降级会失效。

**排查接口问题**：设置 `EXPO_PUBLIC_DEBUG_ERRORS=1` 后，中文提示末尾会追加一行「调试信息：<服务端原文>」。默认关闭。

## v0.6.8 · 稳定性与工程化（2026-11）

**数据可靠性**

- 生成作品改存 `Documents` 目录：此前落在 `Caches`，会被 iOS 在存储紧张时静默清理，导致历史作品"自己消失"。升级后首次启动会自动把仍可读的旧文件迁移到新目录
- 远程图片改用 `FileSystem.downloadAsync` 直接落盘，去掉 arrayBuffer → base64 的手写转换（4MB 图此前约有 10MB 级瞬时内存峰值）
- API Key 迁到 Keychain（`expo-secure-store`），不再以明文写进 AsyncStorage；旧存档中的明文 Key 会自动迁移并清除

**渲染与交互**

- 画廊单元抽成 `React.memo` 组件，自定义比较只比对 `item` 与 `tall`。此前 App 内 41 个 state 任一变化都会让最多 50 张图重渲染
- 图片改用 `expo-image`，带内存 + 磁盘双层缓存与渐显过渡，滚动时不再重复解码
- 安全区改用 `react-native-safe-area-context`（RN 内置 `SafeAreaView` 已弃用，且 Android 上不生效）

**配置一致性**

- 默认服务端地址收敛到 `src/lib/api.ts` 的 `DEFAULT_API_BASE` 单一来源。此前 `App.tsx`（`ai.beehears.com`）与 `api.ts` / `app.json`（`pucoding.com`）三处不一致，可能导致请求打到不同服务端
- 删除 `app.json` 中无人读取的 `extra.defaultApiBase`
- iOS ATS 收敛为 `NSAllowsArbitraryLoads: false`，移除开发机内网 IP 例外

**工程化**

- 新增 `npm run typecheck` / `lint` / `format`，接入 `eslint-config-expo`
- 新增 `.github/workflows/ci.yml`：PR 触发类型检查与 ESLint
- `typescript` / `@types/react` 从 `latest` 锁定到具体版本，构建可复现

## v0.5.0 · GPT Image 2.5 适配（2026-09）

- 默认生图模型升级为 `gpt-image-2.5-flare`，设置内可一键切换 `gpt-image-2.5-sunburst`（高画质）或回退 `gpt-image-2`
- 新增**画质**选择：`auto / low / medium / high / xhigh / max`（`xhigh`、`max` 为 2.5 新增档位；仅在模型为 gpt-image 系列时显示并随请求发送）
- 尺寸表对齐 2.5 硬约束：每边均为 16 的倍数、单边 ≤ 3840px、长短边比例 ≤ 3:1、总像素 655,360–8,294,400
  - 修复旧表违规值：`1024x1365`（1365 非 16 倍数）→ `864x1152`；`4096x4096`（超上限）→ `2880x2880` 等
- 移除 `response_format` 参数：gpt-image 系列官方 API 不接受该字段（默认即返回 b64_json），旧请求在直连官方端点时会报 `Unknown parameter`
- 旧配置自动迁移：存档中的 `gpt-image-2` 默认模型升级为 2.5 Flare，自定义模型名不受影响
- 画质为请求级参数，不再依赖提示词内堆砌"8K/超清"等形容词

## 本地开发

```bash
npm install
npm run start      # 用 Expo Go 扫码预览
npm run typecheck  # TypeScript 类型检查
npm run lint       # ESLint
npm run format     # Prettier 格式化
```

## 打包 iOS

需要 Expo/EAS 账号和 Apple Developer 账号：

```bash
npm install -g eas-cli
eas login
eas build --platform ios --profile preview
```

无签名 IPA 的构建流程见 `GITHUB_ACTIONS_UNSIGNED_IPA.md`，也可在 Actions 里手动触发 `Build unsigned iOS IPA`。

## 接口配置

App 内「设置 → 我的配置」可配置 3 个生图接口的 Base 地址、API Key 与模型，Key 存放在系统 Keychain。

默认地址由 `src/lib/api.ts` 的 `DEFAULT_API_BASE` 决定，可用环境变量覆盖（仅 `EXPO_PUBLIC_` 前缀会被注入到客户端）：

| 变量 | 作用 |
|---|---|
| `EXPO_PUBLIC_HUIGE_API_BASE` | 统一覆盖生图与文本接口地址 |
| `EXPO_PUBLIC_HUIGE_IMAGE_API_BASE` | 单独覆盖生图地址 |
| `EXPO_PUBLIC_HUIGE_TEXT_API_BASE` | 单独覆盖文本地址 |
| `EXPO_PUBLIC_HUIGE_IMAGE_MODEL` | 默认生图模型 |
| `EXPO_PUBLIC_HUIGE_TEXT_MODEL` | 默认文本模型 |

> `EXPO_PUBLIC_` 变量会被打进客户端包，不要用来传 API Key。

## 后续增强

- 深色模式（当前 `userInterfaceStyle` 锁定为 light）
- 生成历史的云端同步
- EAS Update 灰度热更新
- TestFlight 内测包
