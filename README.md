# Clash 订阅规则备份 (clash-rules-backup)

Clash Verge Rev 订阅规则的离线备份仓库。**只含规则，不含任何节点信息、密码或订阅链接。**

## 文件清单

| 文件 | 内容 |
| :--- | :--- |
| `wgetcloud_rules_2026-10-28.yaml` | wgetcloud 订阅的完整 rules 段（9065 条，含机场自调的国内直连域名） |
| `bygcloud_rules_2026-10-28.yaml` | 白月光(BygCloud) 订阅的 rules 段（1637 条） |
| `bygcloud_rule-providers_2026-10-28.yaml` | 白月光的 55 个外挂规则集定义（名字+拉取URL+策略归属） |
| `bygcloud-providers-cache-2026-10-28.zip` | 本机缓存的 110 个规则文件快照（14.4MB，离线兜底用） |

## 上游公开项目（重要备注）

白月光订阅里那 55 个外挂规则集（rule-providers），全部是机场域名镜像托管的开源项目：

- **上游原仓：https://github.com/dler-io/Rules**
- 镜像路径形如：`https://5yuejwhgyt.todust.cc/rules/dler-io/Rules/main/Clash/Provider/...`
- 即机场挂了也能从上游原仓重新拉取，规则集本身不会丢。

## 恢复方法

1. 恢复内置规则：把对应 `*_rules_*.yaml` 里的 `rules:` 段粘贴进 Clash Verge 的 **Merge 预处理**（订阅右键 → 编辑 Merge），不要直接改订阅文件（remote profile 每次更新都会整个重写，手改必被洗掉）；
2. 恢复外挂规则集：`bygcloud_rule-providers_*.yaml` 的定义段合并进 Merge，或直接用上游 dler-io/Rules 的原始路径替换机场镜像 URL；
3. 离线兜底：zip 里的缓存文件解压回 `%APPDATA%\io.github.clash-verge-rev.clash-verge-rev\Rules\versioned\`。

## 背景

2026-10-28 wgetcloud 订阅流量耗尽导致机场链接 403、节点全灭，叠加 Clash Verge TUN 模式整机接管 → 全机断网。当日完成两订阅规则备份。教训：自定义规则永远放 Merge 预处理，别写进订阅文件。
