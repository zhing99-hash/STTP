# STTP 科学公式 · io011 访问统计上线手册

2026-12-30 ｜ 基线 [c8b2c83](https://github.com/zhing99-hash/STTP/commit/c8b2c83) ｜ 发布项目 formula ｜ 统计 ID sttp

**STTP 发布开关已开启，线上收数待验收。** GitHub main 对应 [app.js](../../06_PoC/demo/app.js) 末尾 `io011PageView` 内的 `const enabled = true;`。无需再次改代码。仅在正式域名、顶层公开探索页、访客主动勾选且没有隐私阻止信号时计数。本机、HTTP 预览、工程版均无上报。

## 一、用 proim 发布科学公式

本手册适用 proim 0.30.1 的配套命令行。请在含 scripts 和 src 的 proim 目录逐行执行。安装 MSI 和发布 STTP 均不会自动开通总站写入。按 proim 的 `docs/io011-intake.md` 备份并确认旧版本、统计库和网关状态。一次只用一台运维机。

1. **先检查接收端。** 确认专用连接器、正式域名、总站脚本、网关、数据库和备份已经按发布端手册准备好。在 PowerShell 依次执行下列命令，每步失败即停。不要跳过 HTTPS 检查。首次从旧四站环境升级，若仍缺接收端、其他站点 CSP 或正式证书，请先按发布端手册完成前置配置。注意本版 main 已开启，不能当作关闭版预发。

```powershell
.\scripts\io011.cmd status
.\scripts\io011.cmd check all
.\scripts\io011.cmd verify
```

2. **按当前范围操作。** 若检查通过且范围为 `off`，按阶段一执行 `.\scripts\io011.cmd sttp`，再执行 `.\scripts\io011.cmd status` 确认。如果范围已含 sttp，保留原范围。遇到 pending 或 unknown 先按 proim 的恢复流程处理。不要使用单独的 all 命令，它会开放三个项目。若首次升级需要先预发关闭版来满足 verify，请使用已核对的关闭版发布回执，或先将开关改回 false 经 main 发布，verify 通过并开通后再恢复 true。不要为通过验收强制打开网关。
3. **只发布科学公式。** 确认 proim 拉取 zhing99-hash/STTP 的 main，并核对当前远端提交。通过 proim 的「服务器 → 站点与端口 → 科学公式 → 一键上线」或执行下列第一行，二选一，然后完成检查。无需上传本机图库、数据库或测试依赖。

```powershell
.\scripts\io011.cmd deploy formula
.\scripts\io011.cmd check formula
.\scripts\io011.cmd verify
```

4. **检查前端。** 正式页顶部显示「访问统计设置」。首次未勾选时 tracker.js 和 visits 应均为 0。HTTP 预览始终隐藏设置。检查精选搜索、主题和反馈，确认没有本地 usage.js 和工程版入口。按第三节核对自然授权访问。不要把部署成功等同于统计成功。

## 二、发布端复核

| 检查项 | 放行条件 |
|---|---|
| HTTPS 与项目登记 | 正式入口 [科学公式](https://sttp.io011.com/demo/) 与 [公开目录](https://io011.com/api/v1/projects) 证书、域名、内容匹配。公开目录有且仅有一个 sttp，单项统计返回该 ID。当前网络中 sttp.io011.com 未解析成功，io011.com 只读请求遇到 TLS unrecognized_name，需复查 DNS、SNI、证书绑定和代理。不要绕过证书校验。 |
| 官方脚本 | GET https://io011.com/tracker.js 为 JavaScript，允许匿名跨域，校验值见下方。校验不符应停止，核实脚本变更及内容后再评审。 |
| STTP 响应头 | 保留现有 CSP 来源，在 connect-src 允许 https://io011.com，若脚本规则有限制，核对 script-src 和 script-src-elem 等有效规则。保留 Referrer-Policy 为 no-referrer。HTML 已补充同等来源策略。 |
| 网关与存储 | 在独立测试环境核对两层网关仅按项目放行 JSON 写入，限定来源和大小。对应 STTP 的正式来源为 https://sttp.io011.com。预检 204，POST 201，跨域头对应请求来源。核对去重盐与统计库在升级和回滚后延续。只读汇总不缓存。不开放业务写接口。 |
| 用户选择 | 负责人审核勾选说明、隐私告知和撤回流程。启用后顶部「访问统计设置」默认未勾选，拒绝不影响使用。勾选后会存储本站选择和随机访客号，发送时区、语言、固定路径和空来源。用户取消后停止后续上报，已计入的记录仍保留。GPC/DNT 和无法持久保存同意时不启用。 |

只读检查可在 PowerShell 中执行。保留 HTTPS 校验，运行失败时先处理发布端。脚本校验使用 Node 24。

```powershell
$catalog = Invoke-RestMethod 'https://io011.com/api/v1/projects'
@($catalog.projects | Where-Object id -eq 'sttp').Count
(Invoke-RestMethod 'https://io011.com/api/v1/projects/sttp/stats').totals
(Invoke-RestMethod 'https://io011.com/api/v1/stats/projects').projects | Where-Object projectId -eq 'sttp'
node -e "fetch('https://io011.com/tracker.js',{redirect:'error',headers:{Origin:'https://sttp.io011.com'}}).then(async r=>console.log(r.status,r.headers.get('content-type'),r.headers.get('access-control-allow-origin'),'sha384-'+require('node:crypto').createHash('sha384').update(Buffer.from(await r.arrayBuffer())).digest('base64')))"
```

预期摘要为 `sha384-JD65KGX9xsGpGHbiecfSEqEH9e5j6bf6Qzco0KVfA7KP2qtAlFIZf150Sjq5Tz6F`。脚本来源为 io011 的 120f752。发布端若已有新版本的网关代码，按最终安装版本复查。源码出现路由不能证明生产已开通。

## 三、观察和回退

- **观察**　正式站不发合成 POST，不用刷新制造访问。用自然授权访问对照单项与项目汇总，核对 `totals.visits` 和 `totals.uniqueVisitors`。PV 仅表示允许统计且成功入库的页面访问，UV 是估计值。禁止将跨站 UV 直接相加或与本机试用统计合并。
- **回退**　优先在 proim 回滚科学公式至已确认的旧版，或在 main 将开关改回 false 后重发。关闭版源代码参考 [25b1f38](https://github.com/zhing99-hash/STTP/commit/25b1f3826c45ce242e51a2742d3b7d5802adc7f1)，该提交不代表已部署的版本。紧急停写可按 proim 手册执行 off，这会影响整个接收端，其他已开通站点也将停写。重新打开页面核对两种请求均为 0。不要清库或更换盐。
- **排错**　脚本 404 查总站产物，405 查两层网关，413 核对大小，415 核对 JSON，429 等待限流恢复，客户端不重试。202 且 recorded 为 false 表示未计数。浏览器拦截时先查证书、CSP、跨域响应头及 SRI。不要关闭校验或放宽全站策略。

## 四、隔离复测与交付回执

- 范围为 [探索页](../../06_PoC/demo/index.html) 和同目录 app.js、style.css。只在顶层正式 HTTPS 的 /demo/ 和 /demo/index.html 有资格初始化，归一为 /demo/。根路径交由 proim 重定向。保留本机 usage.js 和工程版。proim 打包时移除本机试用统计界面与脚本。测试文件不在发布清单。
- 独立复测请从 Git 检出 STTP、io011 02ea51f 和 proim 发布器 c373885，核对打包规则与脚本字节。需要 Node 24.4+、Python 3.11、Playwright 及配套浏览器，确保在 STTP 根目录可执行 `node -p "require.resolve('playwright')"`。可设置 STTP_BROWSER_PATH 指向 Edge。以下路径请换成实际位置。无须 Token。
- [隔离测试](../../06_PoC/demo/test_io011.cjs) 调用 proim 的 assemble() 在内存打包，使用 STTP 精选查询、官方 tracker.js、io011 接收端和临时库。仅在临时副本将前后端来源和接收地址成对替换为回环地址，开启组使用发布开关原值，关闭对照组临时禁用，额外插入第二次初始化以检验防重。独立端口模拟跨域，测试库只包含四个模拟项目。测试代码不启动真实部署，不调用生产统计接口。

```powershell
$env:IO011_DIR = 'D:\repos\io011'
$env:PROIM_DIR = 'D:\repos\proim'
$env:STTP_PYTHON = (Get-Command python).Source
node --check 06_PoC/demo/app.js
node --check 06_PoC/demo/test_io011.cjs
node 06_PoC/demo/test_io011.cjs
```

### 本轮实测记录

本地运行 proim 0.30.1 源码 c373885 的 assemble()。使用 Edge、Node 24、io011 02ea51f、独立临时 SQLite。打包成功，发布开关为 true，探索页保留一份初始化代码，原 usage.js 未进入发布 HTML。测试接收端保留来源和项目配对校验。

| 测试 | 结果 |
|---|---|
| 关闭、非准入来源、GPC、DNT、未同意 | 统计脚本 0 次，PV/UV 0/0 |
| 首次勾选 → 搜索水分子、主题切换、打开反馈 → 刷新 → 独立环境通过 index.html 勾选 | 1/1 → 1/1 → 2/1 → 3/2 |
| 撤回再刷新、脚本不可用、SRI 不匹配、接口限流 | 未新增计数，结束时 3/2。限流后仍可查看公式 |
| 网络与隔离 | OPTIONS 204 共 2 次，POST 201 且 recorded 为 true 共 3 次，故意制造的 429 共 1 次。其他三个项目与总站展示页均为 0 |
| 字段 | 仅 visitorId、timezone、locale、path、referrer。路径固定，来源为空，无查询串、哈希、业务字段、Cookie 或 Referer |

**尚待发布端验收**　独立测试域名及网关跨域、真实 CSP、跨版本数据持久化、实际用户选择和正式只读汇总。另请独立复核者在测试环境检查 iframe、撤回与脚本正在下载同时发生、存储被禁用、整页断网和回滚。交付只保留脱敏汇总，不上传日志、数据库或访客号。

## 五、同批任务单的范围

10 份任务单中，STTP、epic、Ashares-pk 有明确的公开页候选。epic 需排除跳转页，Ashares-pk 需核对构建补件。其余 7 份先核实可控公开网页及项目归属，其中 proim 需先确认旧 ID probak。不可把统计复制到桌面组件、技能、命令行或其他站点。上述 9 个项目均未改动。
