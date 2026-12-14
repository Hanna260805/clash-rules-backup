// 2026 极简双机自动更新 Mihomo 统一覆写脚本（2 旋钮 + 4 节点直选平铺版）
// 兼容：Windows/macOS Clash Verge Rev、iOS Clash Mi、Android FlClash
// 特点：
//   1. 不含任何节点/密钥/IP，节点与规则彻底解耦
//   2. 前台仅 2 个直观卡片：「⚡ 常规海外」与「🇺🇸 独立切区（AI / 流媒体）」
//   3. 彻底解开协议、零套娃：4 个节点（SG-Reality / SG-Hy2 / US-Reality / US-Hy2）直接明牌平铺、一目了然自己选，并附带 1 个可选「⚡ 自动选最快」
//   4. 底层全量每日自动更新二进制 .mrs 规则（DustinWin 主干 + MetaCubeX HTTPDNS + Sukka/Aethersailor 防偷跑轻补丁）
//   5. 零误杀：默认不开激进广告拦截（仅静默拦截 HTTPDNS 逃逸与 PCDN）

var GROUP_MAIN = "⚡ 常规海外";
var GROUP_SPLIT = "🇺🇸 独立切区（AI / 流媒体）";
var GROUP_AUTO_FASTEST = "⚡ 自动选最快";

var TEST_URL = "http://www.gstatic.com/generate_204";

var DUSTIN_BASE = "https://github.com/DustinWin/ruleset_geodata/releases/download/mihomo-ruleset/";
var METACUBEX_BASE = "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/";
var AETHER_BASE = "https://raw.githubusercontent.com/Aethersailor/Custom_OpenClash_Rules/main/rule/";
var SUKKA_BASE = "https://raw.githubusercontent.com/SukkaLab/ruleset.skk.moe/master/Clash/";
var USER_BASE = "https://raw.githubusercontent.com/Hanna260805/clash-rules-backup/main/";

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
    var aProto = /reality|vless/i.test(a) ? 0 : 1;
    var bProto = /reality|vless/i.test(b) ? 0 : 1;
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

  // 1. 强制开启 udp: true 防泄漏；将过短的 Hy2 端口跳跃间隔（<120s）拉长到 180s 减轻电信光猫 NAT 抖动
  var allNames = [];
  for (var i = 0; i < proxies.length; i++) {
    if (proxies[i] && proxies[i].name) {
      proxies[i].udp = true;
      if (proxies[i].type === "hysteria2" && proxies[i].ports && proxies[i]["hop-interval"] && proxies[i]["hop-interval"] < 120) {
        proxies[i]["hop-interval"] = 180;
      }
      allNames.push(proxies[i].name);
    }
  }

  // 2. 清晰排序：亚洲 Reality → 亚洲 Hy2 → 美西 Reality → 美西 Hy2 → 其他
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

  // 4. 基础引擎与抗晚高峰微丢包保活配置（关闭 unified-delay / tcp-concurrent 防误报红灯与光猫 NAT 抖动）
  config["mode"] = "rule";
  config["ipv6"] = true;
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

  // 7. 严格按黄金顺序编排规则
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

    "RULE-SET,ai," + GROUP_SPLIT,
    "RULE-SET,sukka_apple_ai," + GROUP_SPLIT,
    "RULE-SET,youtube," + GROUP_SPLIT,
    "RULE-SET,netflix," + GROUP_SPLIT,
    "RULE-SET,disney," + GROUP_SPLIT,

    "RULE-SET,gfw," + GROUP_MAIN,
    "RULE-SET,proxy," + GROUP_MAIN,

    "RULE-SET,cn,DIRECT",

    "RULE-SET,sukka_ai_ip," + GROUP_SPLIT,
    "RULE-SET,netflixip," + GROUP_SPLIT + ",no-resolve",
    "RULE-SET,telegramip," + GROUP_MAIN + ",no-resolve",
    "RULE-SET,cnip,DIRECT",

    "MATCH," + GROUP_MAIN
  ];

  return config;
}
