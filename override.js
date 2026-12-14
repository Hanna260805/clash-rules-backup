// 2026 极简双机自动更新 Mihomo 统一覆写脚本（方案 B：2 旋钮 + 隐形双协议容灾）
// 兼容：Windows/macOS Clash Verge Rev、iOS Clash Mi、Android FlClash
// 特点：
//   1. 不含任何节点/密钥/IP，节点与规则彻底解耦
//   2. 前台仅暴露 2 个直观旋钮：「⚡ 常规海外」与「🇺🇸 独立切区（AI / 流媒体）」
//   3. 后台隐藏同机双协议防抖择优（Reality ↔ Hy2，tolerance: 80ms，同 IP 零风控）+ 整机容灾
//   4. 底层全量每日自动更新二进制 .mrs 规则（DustinWin 主干 + MetaCubeX HTTPDNS + Sukka/Aethersailor 防偷跑轻补丁）
//   5. 零误杀：默认不开激进广告拦截（仅静默拦截 HTTPDNS 逃逸与 PCDN）

var GROUP_MAIN = "⚡ 常规海外";
var GROUP_SPLIT = "🇺🇸 独立切区（AI / 流媒体）";
var GROUP_AUTO_FAILOVER = "⚡ 自动（新加坡优先）";
var GROUP_ASIA = "🇸🇬 新加坡";
var GROUP_US = "🇺🇸 美西";

var TEST_URL = "https://www.gstatic.com/generate_204";

var DUSTIN_BASE = "https://github.com/DustinWin/ruleset_geodata/releases/download/mihomo-ruleset/";
var METACUBEX_BASE = "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/";
var AETHER_BASE = "https://raw.githubusercontent.com/Aethersailor/Custom_OpenClash_Rules/main/rule/";
var SUKKA_BASE = "https://raw.githubusercontent.com/SukkaLab/ruleset.skk.moe/master/Clash/";
var USER_BASE = "https://raw.githubusercontent.com/Hanna260805/clash-rules-backup/main/";

function sortRealityFirst(names) {
  return names.slice().sort(function (a, b) {
    var aIsReality = /reality|vless/i.test(a) ? 0 : 1;
    var bIsReality = /reality|vless/i.test(b) ? 0 : 1;
    if (aIsReality !== bIsReality) {
      return aIsReality - bIsReality;
    }
    return a.localeCompare(b);
  });
}

function makeProvider(url, path, behavior, format) {
  return {
    type: "http",
    behavior: behavior,
    format: format,
    url: url,
    path: "./ruleset/" + path,
    interval: 86400,
    proxy: GROUP_MAIN
  };
}

function main(config) {
  if (!config || typeof config !== "object") {
    return config;
  }

  var proxies = Array.isArray(config.proxies) ? config.proxies : [];
  if (proxies.length === 0) {
    return config;
  }

  // 1. 强制开启每个节点的 udp: true，杜绝 WebRTC / UDP 意外回落直连泄漏
  var allNames = [];
  for (var i = 0; i < proxies.length; i++) {
    if (proxies[i] && proxies[i].name) {
      proxies[i].udp = true;
      allNames.push(proxies[i].name);
    }
  }

  // 2. 自动识别亚洲主力（新加坡/未来若迁东京或台湾自动无缝兼容）与美西节点
  var asiaRegex = /(^|[\s\-_])(sg|singapore|jp|japan|tokyo|tw|taiwan)($|[\s\-_0-9])|新加坡|狮城|日本|东京|台湾|彰化/i;
  var usRegex = /(^|[\s\-_])(us|usa|oregon|la)($|[\s\-_0-9])|美国|美西|俄勒冈|洛杉矶/i;

  var asiaNodes = [];
  var usNodes = [];
  var otherNodes = [];

  for (var j = 0; j < allNames.length; j++) {
    var n = allNames[j];
    if (asiaRegex.test(n)) {
      asiaNodes.push(n);
    } else if (usRegex.test(n)) {
      usNodes.push(n);
    } else {
      otherNodes.push(n);
    }
  }

  asiaNodes = sortRealityFirst(asiaNodes);
  usNodes = sortRealityFirst(usNodes);

  // 3. 构建极简 2 旋钮前台 + 隐藏后台双协议容灾组
  var groups = [];
  var failoverChain = [];
  var mainOptions = [];
  var splitOptions = [GROUP_MAIN];

  if (asiaNodes.length > 0 && usNodes.length > 0) {
    failoverChain = [GROUP_ASIA, GROUP_US];
    mainOptions = [GROUP_AUTO_FAILOVER, GROUP_ASIA, GROUP_US];
    splitOptions = [GROUP_MAIN, GROUP_US, GROUP_ASIA];
  } else if (asiaNodes.length > 0) {
    mainOptions = [GROUP_ASIA];
    splitOptions = [GROUP_MAIN, GROUP_ASIA];
  } else if (usNodes.length > 0) {
    mainOptions = [GROUP_US];
    splitOptions = [GROUP_MAIN, GROUP_US];
  } else {
    mainOptions = allNames.slice();
    splitOptions = [GROUP_MAIN].concat(allNames);
  }

  if (otherNodes.length > 0) {
    mainOptions = mainOptions.concat(otherNodes);
    splitOptions = splitOptions.concat(otherNodes);
  }

  // 前台旋钮 1：常规海外（默认走自动·新加坡优先）
  groups.push({
    name: GROUP_MAIN,
    type: "select",
    proxies: mainOptions
  });

  // 前台旋钮 2：独立切区（默认直接跟随常规海外=新加坡；仅需单把 AI/流媒体切美西时点一下）
  groups.push({
    name: GROUP_SPLIT,
    type: "select",
    proxies: splitOptions
  });

  // 后台隐藏组 1：新加坡优先整机容灾（新加坡全挂自动秒切美西）
  if (failoverChain.length > 1) {
    groups.push({
      name: GROUP_AUTO_FAILOVER,
      type: "fallback",
      hidden: true,
      url: TEST_URL,
      interval: 180,
      proxies: failoverChain
    });
  }

  // 后台隐藏组 2：新加坡同机双协议防抖择优（Reality ↔ Hy2，容差 80ms，同 IP 零风控）
  if (asiaNodes.length > 0) {
    groups.push({
      name: GROUP_ASIA,
      type: "url-test",
      hidden: true,
      url: TEST_URL,
      interval: 300,
      tolerance: 80,
      lazy: true,
      proxies: asiaNodes
    });
  }

  // 后台隐藏组 3：美西同机双协议防抖择优（Reality ↔ Hy2，容差 80ms，同 IP 零风控）
  if (usNodes.length > 0) {
    groups.push({
      name: GROUP_US,
      type: "url-test",
      hidden: true,
      url: TEST_URL,
      interval: 300,
      tolerance: 80,
      lazy: true,
      proxies: usNodes
    });
  }

  config["proxy-groups"] = groups;

  // 4. 基础引擎与零泄漏配置（含 Tailscale 内网放行，兼容未来自托管个人小工具）
  config["mode"] = "rule";
  config["ipv6"] = true;
  config["unified-delay"] = true;
  config["tcp-concurrent"] = true;
  config["find-process-mode"] = "strict";

  config["sniffer"] = {
    enable: true,
    "force-dns-mapping": true,
    "parse-pure-ip": true,
    sniff: {
      HTTP: { ports: [80, "8080-8880"], "override-destination": true },
      TLS: { ports: [443, 8443] },
      QUIC: { ports: [443, 8443] }
    }
  };

  config["tun"] = {
    enable: true,
    stack: "mixed",
    "auto-route": true,
    "auto-detect-interface": true,
    "dns-hijack": ["any:53", "tcp://any:53"],
    "route-exclude-address": ["100.64.0.0/10"]
  };

  // 5. 防死锁 DNS 架构：纯 IP proxy-server-nameserver 解耦节点域名解析
  config["dns"] = {
    enable: true,
    ipv6: true,
    "enhanced-mode": "fake-ip",
    "fake-ip-range": "198.18.0.1/16",
    "fake-ip-range6": "2001:2::1/48",
    "respect-rules": true,
    "default-nameserver": [
      "223.5.5.5",
      "119.29.29.29"
    ],
    "proxy-server-nameserver": [
      "223.5.5.5",
      "119.29.29.29"
    ],
    "direct-nameserver": [
      "https://dns.alidns.com/dns-query",
      "https://doh.pub/dns-query"
    ],
    nameserver: [
      "https://dns.cloudflare.com/dns-query",
      "https://dns.google/dns-query"
    ],
    "nameserver-policy": {
      "+.ts.net": "100.100.100.100"
    },
    "fake-ip-filter": [
      "*.lan",
      "*.local",
      "*.arpa",
      "*.tailscale.com",
      "*.tailscale.io",
      "+.stun.*.*",
      "+.stun.*.*.*",
      "time.*.com",
      "time.*.gov",
      "time.*.edu.cn",
      "time.*.apple.com",
      "ntp.*.com",
      "+.msftconnecttest.com",
      "+.msftncsi.com",
      "connectivitycheck.gstatic.com",
      "captive.apple.com",
      "+.qq.com",
      "+.tencent.com",
      "+.wechat.com",
      "+.weixin.qq.com",
      "+.bilibili.com",
      "+.market.xiaomi.com",
      "localhost.ptlogin2.qq.com",
      "localhost.sec.qq.com"
    ]
  };

  // 6. 每日自动更新开源规则集（全走代理直拉 GitHub 官方源，绝不用已失效的 cdn.jsdelivr.net）
  config["rule-providers"] = {
    // 个人 1% 顶层微调清单（纯文本几十行，零编译零 Actions）
    custom_direct: makeProvider(USER_BASE + "custom-direct.txt", "custom_direct.txt", "domain", "text"),
    custom_proxy: makeProvider(USER_BASE + "custom-proxy.txt", "custom_proxy.txt", "domain", "text"),
    custom_us: makeProvider(USER_BASE + "custom-us.txt", "custom_us.txt", "domain", "text"),

    // 内网与私有地址
    private: makeProvider(DUSTIN_BASE + "private.mrs", "dw_private.mrs", "domain", "mrs"),
    privateip: makeProvider(DUSTIN_BASE + "privateip.mrs", "dw_privateip.mrs", "ipcidr", "mrs"),

    // 防逃逸与提速（HTTPDNS 50条 + PCDN 51条，零误杀）
    httpdns_cn: makeProvider(METACUBEX_BASE + "category-httpdns-cn.mrs", "mcx_httpdns_cn.mrs", "domain", "mrs"),
    sukka_pcdn: makeProvider(SUKKA_BASE + "non_ip/reject-no-drop.txt", "skk_pcdn.txt", "classical", "text"),

    // 大流量防偷跑直连盾（系统更新 + 全球游戏下载 + BT Tracker + 国内补漏）
    apple_cn: makeProvider(DUSTIN_BASE + "apple-cn.mrs", "dw_apple_cn.mrs", "domain", "mrs"),
    microsoft_cn: makeProvider(DUSTIN_BASE + "microsoft-cn.mrs", "dw_microsoft_cn.mrs", "domain", "mrs"),
    games_cn: makeProvider(DUSTIN_BASE + "games-cn.mrs", "dw_games_cn.mrs", "domain", "mrs"),
    trackerslist: makeProvider(DUSTIN_BASE + "trackerslist.mrs", "dw_trackerslist.mrs", "domain", "mrs"),
    aether_game_cdn: makeProvider(AETHER_BASE + "Game_Download_CDN_Domain.mrs", "ae_game_cdn.mrs", "domain", "mrs"),
    aether_direct: makeProvider(AETHER_BASE + "Custom_Direct_Domain.mrs", "ae_direct.mrs", "domain", "mrs"),
    sukka_game_dl: makeProvider(SUKKA_BASE + "domainset/game-download.txt", "skk_game_dl.txt", "domain", "text"),

    // 独立切区目标：全量 2026 AI（含 Cursor/Claude/Gemini/Antigravity/muse.ai）+ 流媒体
    ai: makeProvider(DUSTIN_BASE + "ai.mrs", "dw_ai.mrs", "domain", "mrs"),
    sukka_apple_ai: makeProvider(SUKKA_BASE + "non_ip/apple_intelligence.txt", "skk_apple_ai.txt", "classical", "text"),
    sukka_ai_ip: makeProvider(SUKKA_BASE + "ip/ai.txt", "skk_ai_ip.txt", "classical", "text"),
    youtube: makeProvider(DUSTIN_BASE + "youtube.mrs", "dw_youtube.mrs", "domain", "mrs"),
    netflix: makeProvider(DUSTIN_BASE + "netflix.mrs", "dw_netflix.mrs", "domain", "mrs"),
    netflixip: makeProvider(DUSTIN_BASE + "netflixip.mrs", "dw_netflixip.mrs", "ipcidr", "mrs"),
    disney: makeProvider(DUSTIN_BASE + "disney.mrs", "dw_disney.mrs", "domain", "mrs"),

    // 常规海外与通讯
    telegramip: makeProvider(DUSTIN_BASE + "telegramip.mrs", "dw_telegramip.mrs", "ipcidr", "mrs"),
    gfw: makeProvider(DUSTIN_BASE + "gfw.mrs", "dw_gfw.mrs", "domain", "mrs"),
    proxy: makeProvider(DUSTIN_BASE + "proxy.mrs", "dw_proxy.mrs", "domain", "mrs"),

    // 国内全量域名 + 9,531 段国内 IP
    cn: makeProvider(DUSTIN_BASE + "cn.mrs", "dw_cn.mrs", "domain", "mrs"),
    cnip: makeProvider(DUSTIN_BASE + "cnip.mrs", "dw_cnip.mrs", "ipcidr", "mrs")
  };

  // 7. 严格按黄金顺序编排规则（先内网/个人 → 防逃逸 → 防偷跑直连盾 → 独立切区 → 常规海外 → 国内域名/IP → 隐形兜底）
  config["rules"] = [
    // 1) 局域网与 Tailscale 内网放行
    "IP-CIDR,100.64.0.0/10,DIRECT,no-resolve",
    "DOMAIN-SUFFIX,ts.net,DIRECT",
    "RULE-SET,private,DIRECT",
    "RULE-SET,privateip,DIRECT,no-resolve",

    // 2) 个人 GitHub 顶层微调（最高优先级）
    "RULE-SET,custom_direct,DIRECT",
    "RULE-SET,custom_us," + GROUP_SPLIT,
    "RULE-SET,custom_proxy," + GROUP_MAIN,

    // 3) BT / PT 客户端进程直连保护（防烧 200 GiB 与 GCP DMCA 封号）
    "PROCESS-NAME,qBittorrent,DIRECT",
    "PROCESS-NAME,qbittorrent.exe,DIRECT",
    "PROCESS-NAME,Transmission,DIRECT",
    "PROCESS-NAME,aria2c,DIRECT",
    "PROCESS-NAME,aria2c.exe,DIRECT",
    "PROCESS-NAME,Thunder.exe,DIRECT",
    "RULE-SET,trackerslist,DIRECT",

    // 4) HTTPDNS 逃逸阻断 & PCDN 驱逐（必须在所有国内直连规则之前，零误杀）
    "RULE-SET,httpdns_cn,REJECT",
    "IP-CIDR,203.107.1.0/24,REJECT,no-resolve",
    "RULE-SET,sukka_pcdn,REJECT",

    // 5) 大流量下载与系统更新直连保命盾（必须在 AI/海外规则之前）
    "RULE-SET,apple_cn,DIRECT",
    "RULE-SET,microsoft_cn,DIRECT",
    "RULE-SET,games_cn,DIRECT",
    "RULE-SET,aether_game_cdn,DIRECT",
    "RULE-SET,sukka_game_dl,DIRECT",
    "RULE-SET,aether_direct,DIRECT",

    // 6) 独立切区（AI 全家桶 + 流媒体：默认跟随常规海外走新加坡，需要时可单独切美西）
    "RULE-SET,ai," + GROUP_SPLIT,
    "RULE-SET,sukka_apple_ai," + GROUP_SPLIT,
    "RULE-SET,youtube," + GROUP_SPLIT,
    "RULE-SET,netflix," + GROUP_SPLIT,
    "RULE-SET,disney," + GROUP_SPLIT,

    // 7) 常规海外域名（全部走常规海外主力）
    "RULE-SET,gfw," + GROUP_MAIN,
    "RULE-SET,proxy," + GROUP_MAIN,

    // 8) 国内域名直连（所有域名规则均在 IP 规则之前，杜绝 DNS 污染）
    "RULE-SET,cn,DIRECT",

    // 9) IP 类规则（no-resolve 优先，最后用国内 9,531 段 IP 收口）
    "RULE-SET,sukka_ai_ip," + GROUP_SPLIT,
    "RULE-SET,netflixip," + GROUP_SPLIT + ",no-resolve",
    "RULE-SET,telegramip," + GROUP_MAIN + ",no-resolve",
    "RULE-SET,cnip,DIRECT",

    // 10) 最终兜底（隐身直走常规海外，保持白月光同款海外全通无感体验）
    "MATCH," + GROUP_MAIN
  ];

  return config;
}
