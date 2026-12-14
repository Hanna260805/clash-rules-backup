# Clash 个人统一自动更新规则中枢 (`clash-rules-backup`)

本仓库**只含纯分流规则与覆写脚本，绝不含任何服务器 IP、节点密码、UUID 或订阅链接**。

---

## 一、2026 极简双机自动更新方案（电脑 Clash + 苹果 Clash Mi 100% 统一）

### 核心文件（零 GitHub Actions、零维护）

| 文件 | 作用 |
| :--- | :--- |
| `override.js` | **跨端统一 Mihomo 全局覆写脚本**（方案 B：前台仅暴露 2 个直观旋钮 `⚡ 常规海外` 与 `🇺🇸 独立切区（AI / 流媒体）`，后台隐藏同机双协议 `Reality ↔ Hy2` 80ms 防抖择优 + 整机容灾，接入每日自动更新的 DustinWin `.mrs` 主干 + MetaCubeX HTTPDNS + Sukka/Aethersailor 防偷跑补丁） |
| `custom-direct.txt` | **个人 1% 强制直连清单**（已内置外区 iCloud / HuggingFace 大权重 / OneDrive 数据面直连防偷跑，可随时一行追加漏网国内站） |
| `custom-proxy.txt` | **个人 1% 强制常规海外清单**（可随时一行追加小众海外站） |
| `custom-us.txt` | **个人 1% 独立切区补充清单**（已补 `daily-cloudcode-pa.sandbox.googleapis.com`） |

### 使用方法（节点与规则彻底解耦）

1. **Windows / macOS（Clash Verge Rev）**：
   - 导入自建双 GCP 节点配置（`clash-nodes.yaml`）；
   - 右键该订阅 → **编辑扩展脚本**（或设为全局扩展脚本），粘贴 `override.js`（或直接指向本仓库 `override.js` Raw 链接），保存并刷新即可。
2. **iOS（Clash Mi）**：
   - 导入同一份自建双 GCP 节点配置；
   - 在 App 设置中关闭与脚本冲突的内置规则/DNS 覆写，挂载同一份 `override.js`；
   - 整套 `.mrs` 二进制规则仅约 600KB，完美控制在 iOS 内存红线内，**电脑与苹果手机体验 100% 一致**。
3. **Android（推荐 FlClash / Clash Mi）**：
   - 原 `NekoBoxForAndroid` 已于 2026-11-21 归档停更，建议改用开源 `FlClash` 或 `Clash Mi` 安卓版，三端 100% 共享同一份 `override.js`。

---

## 二、历史归档备份（2026-10-28 机场旧规则）

以下文件为 2026-10-28 留存的历史机场规则离线备份（保留存档，日常已升级为上方 2026 自动更新方案）：

| 文件 | 内容 |
| :--- | :--- |
| `wgetcloud_rules_2026-10-28.yaml` | wgetcloud 订阅的完整 rules 段（9065 条） |
| `bygcloud_rules_2026-10-28.yaml` | 白月光(BygCloud) 订阅的 rules 段（1637 条） |
| `bygcloud_rule-providers_2026-10-28.yaml` | 白月光 55 个外挂规则集定义（上游 `dler-io/Rules`） |
| `bygcloud-providers-cache-2026-10-28.zip` | 当日缓存的规则文件快照（离线存档） |
