// 2026 极简双机自动更新 Mihomo 统一覆写脚本（去暗雷满血版：支持 AnyTLS / Hy2-Gecko / Reality）
// 兼容：Windows/macOS Clash Verge Rev、iOS Clash Mi、Android FlClash
// 核心源码级优化：
//   1. 纯 IPv4 VPS 严格关闭 ipv6 / dns.ipv6 并移除 fake-ip-range6，消除 100ms AAAA 等待与 iOS Happy Eyeballs 撞墙
//   2. RULE-SET,cnip 与 sukka_ai_ip 均补齐 no-resolve，消除新海外站 +70~250ms 本地 DoH 阻塞
//   3. 补齐 livekit.cloud / stun / turn 语音专项规则与海外 DoH 解析，杜绝 ChatGPT 语音漏直连/错分
//   4. 关闭 unified-delay / tcp-concurrent，加 keep-alive 15s + http 测速 5s 超时，防微丢包误报红灯
//   5. 前台依然保持极简 2 旋钮 + 明牌直选（AnyTLS 置顶秒开，独立切区可单指 Hy2-Gecko 走同 IP 低抖动语音）

var GROUP_MAIN = "⚡ 常规海外";
var GROUP_SPLIT = "🇺🇸 独立切区（AI / 流媒体）";
var GROUP_AUTO_FASTEST = "⚡ 自动选最快";

var TEST_URL = "http://www.gstatic.com/generate_204";

var DUSTIN_BASE = "https://github.com/DustinWin/ruleset_geodata/releases/download/mihomo-ruleset/";
var METACUBEX_BASE = "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/";
var AETHER_BASE = "https://raw.githubusercontent.com/Aethersailor/Custom_OpenClash_Rules/main/rule/";
var SUKKA_BASE = "https://raw.githubusercontent.com/SukkaLab/ruleset.skk.moe/master/Clash/";
var USER_BASE = "https://raw.githubusercontent.com/Hanna260805/clash-rules-backup/main/";

function protoRank(name) {
  if (/anytls/i.test(name)) return 0;
  if (/brutal|trojan/i.test(name)) return 1;
  if (/reality|vless/i.test(name)) return 2;
  if (/tuic/i.test(name)) return 3;
  if (/gecko/i.test(name)) return 4;
  if (/single/i.test(name)) return 5;
  if (/hy2|hysteria/i.test(name)) return 6;
  return 7;
}

function sortNodesCleanly(names) {
  var jpRegex = /(^|[\s\-_])(jp|japan|tokyo)($|[\s\-_0-9])|日本|东京/i;
  var sgRegex = /(^|[\s\-_])(sg|singapore|tw|taiwan)($|[\s\-_0-9])|新加坡|狮城|台湾|彰化/i;
  var usRegex = /(^|[\s\-_])(us|usa|oregon|la)($|[\s\-_0-9])|美国|美西|俄勒冈|洛杉矶/i;

  return names.slice().sort(function (a, b) {
    var aPrem = /premium|骨干/i.test(a) ? 0 : 1;
    var bPrem = /premium|骨干/i.test(b) ? 0 : 1;
    if (aPrem !== bPrem) {
      return aPrem - bPrem;
    }
    var aRegion = jpRegex.test(a) ? 0 : (sgRegex.test(a) ? 1 : (usRegex.test(a) ? 2 : 3));
    var bRegion = jpRegex.test(b) ? 0 : (sgRegex.test(b) ? 1 : (usRegex.test(b) ? 2 : 3));
    if (aRegion !== bRegion) {
      return aRegion - bRegion;
    }
    var aProto = protoRank(a);
    var bProto = protoRank(b);
    if (aProto !== bProto) {
      return aProto - bProto;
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

  // 1. 强制开启 udp: true 防 WebRTC 泄漏；Hy2 若带端口跳跃且间隔 <120s 自动拉长到 180s；AnyTLS 保底温热会话池
  var allNames = [];
  for (var i = 0; i < proxies.length; i++) {
    if (proxies[i] && proxies[i].name) {
      proxies[i].udp = true;
      if (proxies[i].type === "hysteria2" && proxies[i].ports && proxies[i]["hop-interval"] && proxies[i]["hop-interval"] < 120) {
        proxies[i]["hop-interval"] = 180;
      }
      if (proxies[i].type === "anytls") {
        if (!proxies[i]["idle-session-check-interval"]) proxies[i]["idle-session-check-interval"] = 30;
        if (!proxies[i]["idle-session-timeout"]) proxies[i]["idle-session-timeout"] = 45;
        if (typeof proxies[i]["min-idle-session"] === "undefined") proxies[i]["min-idle-session"] = 2;
      }
      allNames.push(proxies[i].name);
    }
  }

  // 2. 清晰排序：东京 Premium (AnyTLS → Reality → Hy2-Gecko) → 其他地区 → 美西
  var orderedNodes = sortNodesCleanly(allNames);

  // 3. 极简 2 卡片直选平铺：默认第 1 个节点，随时手动一键切任意地区/协议，末尾保留可选「自动选最快」
  var mainOptions = orderedNodes.concat([GROUP_AUTO_FASTEST]);
  var splitOptions = [GROUP_MAIN].concat(orderedNodes).concat([GROUP_AUTO_FASTEST]);

  config["proxy-groups"] = [
    {
      name: GROUP_MAIN,
      type: "select",
      proxies: mainOptions
    },
    {
      name: GROUP_SPLIT,
      type: "select",
      proxies: splitOptions
    },
    {
      name: GROUP_AUTO_FASTEST,
      type: "url-test",
      hidden: true,
      url: TEST_URL,
      timeout: 5000,
      interval: 300,
      tolerance: 80,
      lazy: true,
      proxies: orderedNodes
    }
  ];

  // 4. 引擎与抗微卡顿保活配置（纯 IPv4 VPS 必须 ipv6: false，彻底消除 Happy Eyeballs 撞墙）
  config["mode"] = "rule";
  config["ipv6"] = false;
  config["unified-delay"] = false;
  config["tcp-concurrent"] = false;
  config["keep-alive-idle"] = 15;
  config["keep-alive-interval"] = 15;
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

  // 5. 纯 IPv4 防死锁高速 DNS 架构（移除 fake-ip-range6，消除 100ms AAAA 等待）
  config["dns"] = {
    enable: true,
    ipv6: false,
    "enhanced-mode": "fake-ip",
    "fake-ip-range": "198.18.0.1/16",
    "respect-rules": true,
    "cache-algorithm": "arc",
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
      "+.ts.net": "100.100.100.100",
      "+.livekit.cloud": ["https://dns.cloudflare.com/dns-query", "https://dns.google/dns-query"],
      "+.turn.*.*": ["https://dns.cloudflare.com/dns-query", "https://dns.google/dns-query"],
      "+.stun.*.*": ["https://dns.cloudflare.com/dns-query", "https://dns.google/dns-query"]
    },
    "fake-ip-filter": [
      "*.lan",
      "*.local",
      "*.arpa",
      "*.tailscale.com",
      "*.tailscale.io",
      "+.livekit.cloud",
      "+.turn.*.*",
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

  // 6. 每日自动更新开源规则集（全走代理直拉 GitHub 官方源）
  config["rule-providers"] = {
    custom_direct: makeProvider(USER_BASE + "custom-direct.txt", "custom_direct.txt", "domain", "text"),
    custom_proxy: makeProvider(USER_BASE + "custom-proxy.txt", "custom_proxy.txt", "domain", "text"),
    custom_us: makeProvider(USER_BASE + "custom-us.txt", "custom_us.txt", "domain", "text"),

    private: makeProvider(DUSTIN_BASE + "private.mrs", "dw_private.mrs", "domain", "mrs"),
    privateip: makeProvider(DUSTIN_BASE + "privateip.mrs", "dw_privateip.mrs", "ipcidr", "mrs"),

    httpdns_cn: makeProvider(METACUBEX_BASE + "category-httpdns-cn.mrs", "mcx_httpdns_cn.mrs", "domain", "mrs"),
    sukka_pcdn: makeProvider(SUKKA_BASE + "non_ip/reject-no-drop.txt", "skk_pcdn.txt", "classical", "text"),

    apple_cn: makeProvider(DUSTIN_BASE + "apple-cn.mrs", "dw_apple_cn.mrs", "domain", "mrs"),
    microsoft_cn: makeProvider(DUSTIN_BASE + "microsoft-cn.mrs", "dw_microsoft_cn.mrs", "domain", "mrs"),
    games_cn: makeProvider(DUSTIN_BASE + "games-cn.mrs", "dw_games_cn.mrs", "domain", "mrs"),
    trackerslist: makeProvider(DUSTIN_BASE + "trackerslist.mrs", "dw_trackerslist.mrs", "domain", "mrs"),
    aether_game_cdn: makeProvider(AETHER_BASE + "Game_Download_CDN_Domain.mrs", "ae_game_cdn.mrs", "domain", "mrs"),
    aether_direct: makeProvider(AETHER_BASE + "Custom_Direct_Domain.mrs", "ae_direct.mrs", "domain", "mrs"),
    sukka_game_dl: makeProvider(SUKKA_BASE + "domainset/game-download.txt", "skk_game_dl.txt", "domain", "text"),

    ai: makeProvider(DUSTIN_BASE + "ai.mrs", "dw_ai.mrs", "domain", "mrs"),
    sukka_apple_ai: makeProvider(SUKKA_BASE + "non_ip/apple_intelligence.txt", "skk_apple_ai.txt", "classical", "text"),
    sukka_ai_ip: makeProvider(SUKKA_BASE + "ip/ai.txt", "skk_ai_ip.txt", "classical", "text"),
    youtube: makeProvider(DUSTIN_BASE + "youtube.mrs", "dw_youtube.mrs", "domain", "mrs"),
    netflix: makeProvider(DUSTIN_BASE + "netflix.mrs", "dw_netflix.mrs", "domain", "mrs"),
    netflixip: makeProvider(DUSTIN_BASE + "netflixip.mrs", "dw_netflixip.mrs", "ipcidr", "mrs"),
    disney: makeProvider(DUSTIN_BASE + "disney.mrs", "dw_disney.mrs", "domain", "mrs"),

    telegramip: makeProvider(DUSTIN_BASE + "telegramip.mrs", "dw_telegramip.mrs", "ipcidr", "mrs"),
    gfw: makeProvider(DUSTIN_BASE + "gfw.mrs", "dw_gfw.mrs", "domain", "mrs"),
    proxy: makeProvider(DUSTIN_BASE + "proxy.mrs", "dw_proxy.mrs", "domain", "mrs"),

    cn: makeProvider(DUSTIN_BASE + "cn.mrs", "dw_cn.mrs", "domain", "mrs"),
    cnip: makeProvider(DUSTIN_BASE + "cnip.mrs", "dw_cnip.mrs", "ipcidr", "mrs")
  };

  // 7. 严格按黄金顺序编排规则（所有 IP 规则全部置于域名规则之后且带 no-resolve，零本地 DoH 阻塞）
  config["rules"] = [
    "IP-CIDR,100.64.0.0/10,DIRECT,no-resolve",
    "DOMAIN-SUFFIX,ts.net,DIRECT",
    "RULE-SET,private,DIRECT",
    "RULE-SET,privateip,DIRECT,no-resolve",

    "RULE-SET,custom_direct,DIRECT",
    "RULE-SET,custom_us," + GROUP_SPLIT,
    "RULE-SET,custom_proxy," + GROUP_MAIN,

    "PROCESS-NAME,qBittorrent,DIRECT",
    "PROCESS-NAME,qbittorrent.exe,DIRECT",
    "PROCESS-NAME,Transmission,DIRECT",
    "PROCESS-NAME,aria2c,DIRECT",
    "PROCESS-NAME,aria2c.exe,DIRECT",
    "PROCESS-NAME,Thunder.exe,DIRECT",
    "RULE-SET,trackerslist,DIRECT",

    "RULE-SET,httpdns_cn,REJECT",
    "IP-CIDR,203.107.1.0/24,REJECT,no-resolve",
    "RULE-SET,sukka_pcdn,REJECT",

    "RULE-SET,apple_cn,DIRECT",
    "RULE-SET,microsoft_cn,DIRECT",
    "RULE-SET,games_cn,DIRECT",
    "RULE-SET,aether_game_cdn,DIRECT",
    "RULE-SET,sukka_game_dl,DIRECT",
    "RULE-SET,aether_direct,DIRECT",

    // ChatGPT 语音 LiveKit + 全量 AI + 流媒体（走独立切区卡片：平时可跟常规，也可单指 Hy2-Gecko 同 IP 跑低抖动语音）
    "DOMAIN-SUFFIX,livekit.cloud," + GROUP_SPLIT,
    "DOMAIN-KEYWORD,livekit," + GROUP_SPLIT,
    "RULE-SET,ai," + GROUP_SPLIT,
    "RULE-SET,sukka_apple_ai," + GROUP_SPLIT,
    "RULE-SET,youtube," + GROUP_SPLIT,
    "RULE-SET,netflix," + GROUP_SPLIT,
    "RULE-SET,disney," + GROUP_SPLIT,

    "RULE-SET,gfw," + GROUP_MAIN,
    "RULE-SET,proxy," + GROUP_MAIN,

    "RULE-SET,cn,DIRECT",

    // 所有 IP 规则集一律加 no-resolve，绝不阻塞海外域名首包！
    "RULE-SET,sukka_ai_ip," + GROUP_SPLIT + ",no-resolve",
    "RULE-SET,netflixip," + GROUP_SPLIT + ",no-resolve",
    "RULE-SET,telegramip," + GROUP_MAIN + ",no-resolve",
    "RULE-SET,cnip,DIRECT,no-resolve",

    "MATCH," + GROUP_MAIN
  ];

  return config;
}
