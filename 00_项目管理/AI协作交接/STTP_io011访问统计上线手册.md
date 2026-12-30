# STTP 科学公式 · io011 访问统计上线手册

2026-12-30 ｜ 基线 [c8b2c83](https://github.com/zhing99-hash/STTP/commit/c8b2c83) ｜ 发布项目 formula ｜ 统计 ID sttp

**已改待联调。可先合并部署关闭版。正式启用需另行批准。** 此次仅涉及 STTP。未修改 proim、io011、其他站点、域名或正式数据。分支 `feature/sttp-io011-pageviews`，首次发布前先在 GitHub 核对 [分支差异](https://github.com/zhing99-hash/STTP/compare/main...feature/sttp-io011-pageviews)。

## 一、先上线关闭版

1. 在 GitHub 打开上述差异，目标选择 STTP 的 `main`。核对变更为探索页的 app.js、index.html、style.css、隔离测试及本手册。核对 app.js 末尾 `io011PageView` 内是 `const enabled = false;`。如有并行更新，先合并最新 main 复测。创建并审查拉取请求，通过后合并，记下合并提交号。**proim 默认发布 main，未合并时点击发布将拿不到本次改动。**
2. 在 proim 记录「科学公式」当前发布版本和上一可用提交。打开「服务器 → 站点与端口 → 科学公式 → 上线」，核对仓库为 zhing99-hash/STTP，选择「一键上线」，仅更新该站。保持电脑联网，等待构建、隔离检查和切换完成。无需单独复制脚本、安装浏览器测试依赖或上传本机图库。
3. 点「打开预览」，核对发布提交和版本。打开开发者工具 → 网络，停用缓存，刷新。首页应落在 `/demo/`，精选主题可打开，搜索和反馈可用。确认页面引用一次 `./app.js`，无本地 usage.js、工程版入口。访问统计设置隐藏，筛选 `tracker.js` 和 `/projects/sttp/visits` 均为 **0**。HTTP 高端口和本机预览永远不计。
4. 如果界面、精选查询或反馈异常，停止启用流程，按下文回退。若功能正常，保持关闭直至下列检查逐项通过。

## 二、启用前由发布端复核

| 检查项 | 放行条件 |
|---|---|
| HTTPS 与项目登记 | 正式入口 [科学公式](https://sttp.io011.com/demo/) 与 [公开目录](https://io011.com/api/v1/projects) 证书、域名、内容匹配。公开目录有且仅有一个 sttp，单项统计返回该 ID。此次只读请求在当前网络遇到 TLS unrecognized_name，需复查 DNS、SNI、证书绑定和代理。不要绕过证书校验。 |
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

## 三、批准后的开启和回退

- **开启**　从最新 main 另建启用分支，仅将 [app.js](../../06_PoC/demo/app.js) 末尾 `io011PageView` 的 `const enabled = false;` 改成 `const enabled = true;`。检查本次差异仅改变发布开关，再跑关闭和开启两组测试。提交复核、合并，再按第一节仅发布科学公式。开关编译在静态文件中，修改服务器环境变量不会生效。
- **观察**　正式站不发合成 POST，不用刷新制造访问。用自然授权访问对照单项与项目汇总，核对 `totals.visits` 和 `totals.uniqueVisitors`。PV 仅表示允许统计且成功入库的页面访问，UV 是估计值。禁止将跨站 UV 直接相加或与本机试用统计合并。
- **回退**　如异常，优先切回已记录的关闭版。若发布器只取 main，在 GitHub 对启用合并执行 Revert，审查合并后重新发布科学公式，核对实际静态文件与缓存。新开页面验证两种请求均为 0。旧标签页需重新加载。必要时由维护者暂停该项目统计路由。不要清空访问库或更换盐。若关闭版本身影响业务，按同样方式还原首次接入提交。
- **排错**　脚本 404 查总站产物，405 查两层网关，413 核对大小，415 核对 JSON，429 等待限流恢复，客户端不重试。202 且 recorded 为 false 表示未计数。浏览器拦截时先查证书、CSP、跨域响应头及 SRI。不要关闭校验或放宽全站策略。

## 四、隔离复测与交付回执

- 范围为 [探索页](../../06_PoC/demo/index.html) 和同目录 app.js、style.css。只在顶层正式 HTTPS 的 /demo/ 和 /demo/index.html 有资格初始化，归一为 /demo/。根路径交由 proim 重定向。保留本机 usage.js 和工程版。proim 打包时移除本机试用统计界面与脚本。测试文件不在发布清单。
- 独立复测请从 Git 检出 STTP、io011 120f752 和对应 proim 发布器源码，核对打包规则与脚本字节。需要 Node 24.4+、Python 3.11、Playwright 及配套浏览器，确保在 STTP 根目录可执行 `node -p "require.resolve('playwright')"`。可设置 STTP_BROWSER_PATH 指向 Edge。以下路径请换成实际位置。无须 Token。
- [隔离测试](../../06_PoC/demo/test_io011.cjs) 调用 proim 的 assemble() 在内存打包，使用 STTP 精选查询、官方 tracker.js、io011 接收端和临时库。仅在内存副本替换地址及开关，额外插入第二次初始化以检验防重。独立端口模拟跨域，测试库只包含四个模拟项目。测试代码不启动真实部署，不调用生产统计接口。

```powershell
$env:IO011_DIR = 'D:\repos\io011'
$env:PROIM_DIR = 'D:\repos\proim'
$env:STTP_PYTHON = (Get-Command python).Source
node --check 06_PoC/demo/app.js
node --check 06_PoC/demo/test_io011.cjs
node 06_PoC/demo/test_io011.cjs
```

### 本轮实测记录

本地运行 proim 0.30.0 源码的 assemble()，基于 be59dfe 的工作区含发布端正在调整的文件。使用 Edge、Node 24.24、io011 120f752、独立临时 SQLite。打包成功，探索页保留一份初始化代码，原 usage.js 未进入发布 HTML。实际程序中的开关为 false。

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
