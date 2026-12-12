/**
 * uhdmovies - Built from src/uhdmovies/
 * Generated: 2026-06-01T21:56:44.612Z
 */
var __create = Object.create;
var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __async = (__this, __arguments, generator) => {
  return new Promise((resolve, reject) => {
    var fulfilled = (value) => {
      try {
        step(generator.next(value));
      } catch (e) {
        reject(e);
      }
    };
    var rejected = (value) => {
      try {
        step(generator.throw(value));
      } catch (e) {
        reject(e);
      }
    };
    var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
    step((generator = generator.apply(__this, __arguments)).next());
  });
};

// src/uhdmovies/index.js
var import_cheerio_without_node_native2 = __toESM(require("cheerio-without-node-native"));

// src/uhdmovies/constants.js
var DOMAINS_URL = "https://raw.githubusercontent.com/phisher98/TVVVV/refs/heads/main/domains.json";
var FALLBACK_DOMAIN = "https://uhdmovies.pink";
var TMDB_API_KEY = "1865f43a0549ca50d341dd9ab8b29f49";
var TMDB_BASE_URL = "https://api.themoviedb.org/3";
var HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
  "Accept-Language": "en-US,en;q=0.9",
  "Cache-Control": "max-age=0",
  "Connection": "keep-alive",
  "Upgrade-Insecure-Requests": "1"
};

// src/uhdmovies/utils.js
var import_cheerio_without_node_native = __toESM(require("cheerio-without-node-native"));
var cachedDomain = "";
function getMainUrl() {
  return __async(this, null, function* () {
    if (cachedDomain)
      return cachedDomain;
    try {
      const response = yield fetch(DOMAINS_URL, { headers: { "User-Agent": "Mozilla/5.0" } });
      const data = yield response.json();
      cachedDomain = data["UHDMovies"] || FALLBACK_DOMAIN;
      return cachedDomain;
    } catch (e) {
      return FALLBACK_DOMAIN;
    }
  });
}
function getBaseUrl(url) {
  try {
    const urlObj = new URL(url);
    return `${urlObj.protocol}//${urlObj.host}`;
  } catch (e) {
    return "";
  }
}
function fixUrl(url, domain) {
  if (!url)
    return "";
  if (url.startsWith("http"))
    return url;
  if (url.startsWith("//"))
    return `https:${url}`;
  if (url.startsWith("/"))
    return domain + url;
  return `${domain}/${url}`;
}
function bypassHrefli(url) {
  return __async(this, null, function* () {
    const host = getBaseUrl(url);
    try {
      const res1 = yield fetch(url, { headers: HEADERS });
      const html1 = yield res1.text();
      const $1 = import_cheerio_without_node_native.default.load(html1);
      const formUrl1 = $1("form#landing").attr("action");
      const formData1 = {};
      $1("form#landing input").each((_, el) => {
        formData1[$1(el).attr("name")] = $1(el).attr("value") || "";
      });
      const res2 = yield fetch(formUrl1, {
        method: "POST",
        headers: __spreadProps(__spreadValues({}, HEADERS), { "Content-Type": "application/x-www-form-urlencoded" }),
        body: new URLSearchParams(formData1).toString()
      });
      const html2 = yield res2.text();
      const $2 = import_cheerio_without_node_native.default.load(html2);
      const formUrl2 = $2("form#landing").attr("action");
      const formData2 = {};
      $2("form#landing input").each((_, el) => {
        formData2[$2(el).attr("name")] = $2(el).attr("value") || "";
      });
      const res3 = yield fetch(formUrl2, {
        method: "POST",
        headers: __spreadProps(__spreadValues({}, HEADERS), { "Content-Type": "application/x-www-form-urlencoded" }),
        body: new URLSearchParams(formData2).toString()
      });
      const html3 = yield res3.text();
      const $3 = import_cheerio_without_node_native.default.load(html3);
      const script = $3("script:contains(?go=)").html() || "";
      const skTokenMatch = script.match(/\?go=([^"]+)/);
      if (!skTokenMatch)
        return null;
      const skToken = skTokenMatch[1];
      const wpHttp2 = formData2["_wp_http2"] || "";
      const res4 = yield fetch(`${host}?go=${skToken}`, {
        headers: __spreadProps(__spreadValues({}, HEADERS), { "Cookie": `${skToken}=${wpHttp2}` })
      });
      const html4 = yield res4.text();
      const $4 = import_cheerio_without_node_native.default.load(html4);
      const metaRefresh = $4('meta[http-equiv="refresh"]').attr("content") || "";
      const driveUrlMatch = metaRefresh.match(/url=(.+)/);
      if (!driveUrlMatch)
        return null;
      const driveUrl = driveUrlMatch[1];
      const res5 = yield fetch(driveUrl, { headers: HEADERS });
      const html5 = yield res5.text();
      const pathMatch = html5.match(/replace\("([^"]+)"\)/);
      if (!pathMatch || pathMatch[1] === "/404")
        return null;
      return fixUrl(pathMatch[1], getBaseUrl(driveUrl));
    } catch (e) {
      return null;
    }
  });
}
function fetchTmdbDetails(tmdbId, mediaType) {
  return __async(this, null, function* () {
    var _a;
    try {
      const url = `${TMDB_BASE_URL}/${mediaType}/${tmdbId}?api_key=${TMDB_API_KEY}&append_to_response=external_ids`;
      const res = yield fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "application/json"
        }
      });
      const data = yield res.json();
      return {
        title: mediaType === "movie" ? data.title || data.original_title : data.name || data.original_name,
        year: (data.release_date || data.first_air_date || "").substring(0, 4),
        imdbId: (_a = data.external_ids) == null ? void 0 : _a.imdb_id
      };
    } catch (e) {
      return null;
    }
  });
}
function getIndexQuality(str) {
  if (!str)
    return "Unknown";
  const match = str.match(/(\d{3,4})[pP]/);
  if (match)
    return match[1] + "p";
  if (str.toUpperCase().includes("4K") || str.toUpperCase().includes("UHD"))
    return "2160p";
  return "Unknown";
}
function extractVideoSeed(finallink) {
  return __async(this, null, function* () {
    try {
      const urlObj = new URL(finallink);
      const host = urlObj.host || "video-seed.xyz";
      const token = finallink.split("?url=")[1];
      if (!token)
        return null;
      const res = yield fetch(`https://${host}/api`, {
        method: "POST",
        headers: __spreadProps(__spreadValues({}, HEADERS), {
          "Content-Type": "application/x-www-form-urlencoded",
          "x-token": host,
          "Referer": finallink
        }),
        body: `keys=${encodeURIComponent(token)}`
      });
      const text = yield res.text();
      const urlMatch = text.match(/url":"([^"]+)"/);
      return urlMatch ? urlMatch[1].replace(/\\\//g, "/") : null;
    } catch (e) {
      return null;
    }
  });
}
function extractDriveseedPage(url) {
  return __async(this, null, function* () {
    const streams = [];
    try {
      let pageUrl = url;
      if (url.includes("r?key=")) {
        const res2 = yield fetch(url, { headers: HEADERS });
        const html2 = yield res2.text();
        const redirectMatch = html2.match(/replace\("([^"]+)"\)/);
        if (redirectMatch) {
          pageUrl = getBaseUrl(url) + redirectMatch[1];
        }
      }
      const res = yield fetch(pageUrl, { headers: HEADERS });
      const html = yield res.text();
      const $ = import_cheerio_without_node_native.default.load(html);
      const baseDomain = getBaseUrl(pageUrl);
      const qualityText = $("li.list-group-item").first().text() || "";
      const size = $("li:nth-child(3)").text().replace("Size : ", "").trim();
      const quality = getIndexQuality(qualityText);
      const elements = $("div.text-center > a").get();
      for (const el of elements) {
        const text = $(el).text().toLowerCase();
        const href = $(el).attr("href");
        if (!href)
          continue;
        if (text.includes("instant download")) {
          const instantRes = yield fetch(href, { headers: HEADERS, redirect: "follow" });
          if (instantRes.url && instantRes.url.includes("url=")) {
            streams.push({ name: "Driveseed Instant", url: instantRes.url.split("url=")[1], quality, size });
          }
        } else if (text.includes("resume cloud")) {
          const cloudRes = yield fetch(baseDomain + href, { headers: HEADERS });
          const cloudHtml = yield cloudRes.text();
          const link = import_cheerio_without_node_native.default.load(cloudHtml)("a.btn-success").first().attr("href");
          if (link)
            streams.push({ name: "Driveseed Cloud", url: link, quality, size });
        } else if (text.includes("cloud download")) {
          streams.push({ name: "Driveseed Cloud", url: href, quality, size });
        }
      }
    } catch (e) {
    }
    return streams;
  });
}

// src/uhdmovies/index.js
function getStreams(tmdbId, mediaType, seasonNum = 1, episodeNum = 1) {
  return __async(this, null, function* () {
    console.log(`[UHDMovies] Querying streams for TMDB: ${tmdbId}, Type: ${mediaType}`);
    const details = yield fetchTmdbDetails(tmdbId, mediaType);
    if (!details)
      return [];
    const mainUrl = yield getMainUrl();
    const query = details.title;
    const searchUrl = `${mainUrl}/?s=${encodeURIComponent(query)}`;
    try {
      const searchRes = yield fetch(searchUrl, { headers: __spreadProps(__spreadValues({}, HEADERS), { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }) });
      const searchHtml = yield searchRes.text();
      const $search = import_cheerio_without_node_native2.default.load(searchHtml);
      let targetUrl = "";
      $search("article.gridlove-post, article.latestPost").each((i, el) => {
        const title = $search(el).find("h1.sanket, h2.title a").text() || $search(el).find("a").attr("title") || "";
        const href = $search(el).find("div.entry-image > a, h2.title a, a").first().attr("href");
        if (href && (title.toLowerCase().includes(details.title.toLowerCase()) || details.imdbId && title.includes(details.imdbId))) {
          targetUrl = href;
          return false;
        }
      });
      if (!targetUrl) {
        console.log("[UHDMovies] No search result found");
        return [];
      }
      const pageRes = yield fetch(targetUrl, { headers: __spreadProps(__spreadValues({}, HEADERS), { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }) });
      const pageHtml = yield pageRes.text();
      const $ = import_cheerio_without_node_native2.default.load(pageHtml);
      const allStreams = [];
      if (mediaType === "movie") {
        const iframeRegex = /\[.*\]/;
        $("div.entry-content > p, div.entry-content > div").each((i, el) => {
          const text = $(el).text();
          if (iframeRegex.test(text)) {
            const quality = getIndexQuality(text);
            const nextHref = $(el).next().find("a.maxbutton-1, a.maxbutton").attr("href") || $(el).find("a.maxbutton-1, a.maxbutton").attr("href");
            if (nextHref) {
              allStreams.push({ url: nextHref, quality });
            }
          }
        });
      } else {
        const episodesMap = {};
        let currentSeason = seasonNum;
        $("pre, p, a, h3").each((i, el) => {
          const text = $(el).text().trim();
          const seasonMatch = text.match(/(?:season\s*|S)(\d+)/i);
          if (seasonMatch && text.length < 20) {
            currentSeason = parseInt(seasonMatch[1]);
          }
          const isAnchor = /^<a\b/i.test(($.html(el) || "").trim());
          if ((isAnchor || $(el).find("a").length > 0) && text.toLowerCase().includes("episode")) {
            if (text.toLowerCase().includes("zip"))
              return;
            const epMatch = text.match(/Episode\s*(\d+)/i);
            if (epMatch) {
              const realEp = parseInt(epMatch[1]);
              const epUrl = isAnchor ? $(el).attr("href") : $(el).find("a").attr("href");
              if (epUrl) {
                const key = `${currentSeason}-${realEp}`;
                if (!episodesMap[key])
                  episodesMap[key] = [];
                episodesMap[key].push(epUrl);
              }
            }
          }
        });
        const targetKey = `${seasonNum}-${episodeNum}`;
        const urls = episodesMap[targetKey] || [];
        urls.forEach((url) => {
          allStreams.push({ url, quality: "Unknown" });
        });
      }
      const finalResults = [];
      for (const item of allStreams) {
        let finalLink = item.url;
        if (finalLink.includes("unblockedgames")) {
          finalLink = yield bypassHrefli(finalLink);
        }
        if (finalLink) {
          if (finalLink.includes("driveseed") || finalLink.includes("driveleech")) {
            const streams = yield extractDriveseedPage(finalLink);
            finalResults.push(...streams.map((s) => __spreadProps(__spreadValues({}, s), {
              name: "UHDMovies [Driveseed]",
              title: `UHDMovies - ${s.quality} ${s.size ? `[${s.size}]` : ""}`,
              quality: s.quality || item.quality,
              provider: "uhdmovies"
            })));
          } else if (finalLink.includes("video-seed")) {
            const streamUrl = yield extractVideoSeed(finalLink);
            if (streamUrl) {
              finalResults.push({
                name: "UHDMovies [VideoSeed]",
                title: `UHDMovies - ${item.quality}`,
                url: streamUrl,
                quality: item.quality,
                provider: "uhdmovies"
              });
            }
          } else {
            finalResults.push({
              name: "UHDMovies",
              title: `UHDMovies - ${item.quality}`,
              url: finalLink,
              quality: item.quality,
              provider: "uhdmovies"
            });
          }
        }
      }
      return finalResults;
    } catch (e) {
      console.error("[UHDMovies] Error:", e.message);
      return [];
    }
  });
}
module.exports = { getStreams };

// === Nuvio Custom Plugin Enhancer (Quality Filter, Best-First Sort, Link Verify, Top-N Cap, Audio Language) ===
(function () {
  var __marker = "__nuvioEnhancedApplied";
  if (typeof globalThis !== "undefined" && globalThis[__marker]) return;
  if (typeof globalThis !== "undefined") globalThis[__marker] = true;

  var __origGetStreams = (typeof module !== "undefined" && module.exports && module.exports.getStreams) || (typeof globalThis !== "undefined" && globalThis.getStreams);
  var __origOnSettings = (typeof module !== "undefined" && module.exports && module.exports.onSettings) || (typeof globalThis !== "undefined" && globalThis.onSettings);

  function __getSettings() {
    var raw = (typeof globalThis !== "undefined" && globalThis.SCRAPER_SETTINGS) || {};
    var maxPerRaw = raw.maxPerQuality !== undefined ? String(raw.maxPerQuality).trim().toLowerCase() : "2";
    var maxPerQuality = 2;
    if (maxPerRaw === "all" || maxPerRaw === "0") {
      maxPerQuality = 0;
    } else if (maxPerRaw !== "") {
      var parsed = parseInt(maxPerRaw, 10);
      if (!isNaN(parsed) && parsed > 0) maxPerQuality = parsed;
    }
    return {
      q2160: raw.q2160 !== false,
      q1440: raw.q1440 !== false,
      q1080: raw.q1080 !== false,
      q720: raw.q720 !== false,
      q480: raw.q480 !== false,
      maxPerQuality: maxPerQuality,
      verifyLinks: raw.verifyLinks !== false
    };
  }

  function __qualityRank(qualityStr, title, name) {
    var q = String(qualityStr || "").toUpperCase();
    if (q === "4K" || q.indexOf("2160") >= 0) return 2160;
    if (q === "2K" || q.indexOf("1440") >= 0) return 1440;
    if (q.indexOf("1080") >= 0) return 1080;
    if (q.indexOf("720") >= 0) return 720;
    if (q.indexOf("480") >= 0) return 480;
    var text = (String(title || "") + " " + String(name || "")).toUpperCase();
    if (/\b(2160P|4K)\b/.test(text)) return 2160;
    if (/\b1440P\b/.test(text)) return 1440;
    if (/\b1080P\b/.test(text)) return 1080;
    if (/\b720P\b/.test(text)) return 720;
    if (/\b480P\b/.test(text)) return 480;
    return 0;
  }

  function __qualityLabel(rank, origQuality) {
    if (rank >= 2160) return "4K";
    if (rank >= 1440) return "2K";
    if (rank >= 1080) return "1080p";
    if (rank >= 720) return "720p";
    if (rank >= 480) return "480p";
    return origQuality ? String(origQuality) : "Auto";
  }

  function __isQualityAllowed(rank, settings) {
    if (rank >= 2160) return settings.q2160;
    if (rank >= 1440) return settings.q1440;
    if (rank >= 1080) return settings.q1080;
    if (rank >= 720) return settings.q720;
    if (rank >= 480) return settings.q480;
    return true;
  }

  function __serverPriority(name, title) {
    var s = (String(name || "") + " " + String(title || "")).toLowerCase();
    if (s.indexOf("fslv2") >= 0) return 10;
    if (s.indexOf("fsl") >= 0) return 9;
    if (s.indexOf("direct r2") >= 0 || s.indexOf("watch online") >= 0) return 8;
    if (s.indexOf("10gbps") >= 0) return 7;
    if (s.indexOf("pixeldrain") >= 0) return 6;
    if (s.indexOf("zipdisk") >= 0) return 5;
    return 3;
  }

  function __parseSizeBytes(sizeStr) {
    var m = String(sizeStr || "").match(/([\d.]+)\s*(TB|GB|MB|KB)/i);
    if (!m) return 0;
    var mult = { TB: 1099511627776, GB: 1073741824, MB: 1048576, KB: 1024 };
    return parseFloat(m[1]) * (mult[m[2].toUpperCase()] || 0);
  }

  function __extractAudioLanguages(title, name) {
    var sources = [String(title || ""), String(name || "")];
    var patterns = [
      ["Hindi", /\b(hindi|hin)\b/i],
      ["English", /\b(english|eng)\b/i],
      ["Malayalam", /\b(malayalam|mal)\b/i],
      ["Tamil", /\b(tamil|tam)\b/i],
      ["Telugu", /\b(telugu|tel)\b/i],
      ["Kannada", /\b(kannada|kan)\b/i],
      ["Punjabi", /\bpunjabi\b/i],
      ["Marathi", /\bmarathi\b/i],
      ["Bengali", /\b(bengali|bangla)\b/i],
      ["Japanese", /\b(japanese|jap|jpn|sub|dub)\b/i],
      ["Korean", /\b(korean|kor)\b/i],
      ["Spanish", /\b(spanish|spa)\b/i],
      ["French", /\b(french|fre|fra)\b/i],
      ["German", /\b(german|ger|deu)\b/i],
      ["Arabic", /\b(arabic|ara)\b/i]
    ];
    for (var i = 0; i < sources.length; i++) {
      var text = sources[i];
      if (!text) continue;
      var found = [];
      for (var j = 0; j < patterns.length; j++) {
        if (patterns[j][1].test(text) && found.indexOf(patterns[j][0]) < 0) {
          found.push(patterns[j][0]);
        }
      }
      var isMulti = /\b(multi[\s.-]?audio|multi)\b/i.test(text);
      var isDual = /\bdual[\s.-]?audio\b/i.test(text);
      if (found.length > 0) {
        if (isMulti && found.length === 1) return found[0] + " (Multi Audio)";
        if (isDual && found.length === 1) return found[0] + " (Dual Audio)";
        return found.join(" + ");
      }
      if (isMulti) return "Multi Audio";
      if (isDual) return "Dual Audio";
    }
    return undefined;
  }

  async function __verifyUrl(url, extraHeaders, timeoutMs) {
    if (!url) return false;
    if (/^magnet:/i.test(url)) return true;
    if (!/^https?:\/\//i.test(url)) return false;
    var reqHeaders = Object.assign({
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    }, extraHeaders || {});

    async function probe(method, headers) {
      var timerId;
      var timeoutPromise = new Promise(function (_, reject) {
        timerId = setTimeout(function () { reject(new Error("timeout")); }, timeoutMs || 5000);
      });
      try {
        var resp = await Promise.race([fetch(url, { method: method, headers: headers }), timeoutPromise]);
        clearTimeout(timerId);
        var ctype = (resp.headers && resp.headers.get && resp.headers.get("content-type")) || "";
        if (ctype.toLowerCase().indexOf("text/html") >= 0) return { ok: false, retryGet: false };
        if (resp.ok || resp.status === 206) return { ok: true, retryGet: false };
        return {
          ok: false,
          retryGet: method === "HEAD" && (resp.status === 405 || resp.status === 501 || resp.status === 400 || resp.status === 403)
        };
      } catch (e) {
        clearTimeout(timerId);
        return { ok: false, retryGet: false };
      }
    }

    var headRes = await probe("HEAD", reqHeaders);
    if (headRes.ok) return true;
    if (headRes.retryGet) {
      var getRes = await probe("GET", Object.assign({}, reqHeaders, { Range: "bytes=0-1" }));
      return getRes.ok;
    }
    return false;
  }

  async function __enhancedGetStreams(tmdbId, mediaType, season, episode) {
    if (typeof __origGetStreams !== "function") return [];
    var settings = __getSettings();
    var raw = await __origGetStreams(tmdbId, mediaType, season, episode);
    if (!Array.isArray(raw) || raw.length === 0) return [];

    var normalized = raw
      .filter(function (s) { return s && s.url; })
      .map(function (s) {
        var rank = __qualityRank(s.quality, s.title, s.name);
        var qLabel = __qualityLabel(rank, s.quality);
        var lang = (s.language && String(s.language).trim()) ? s.language : __extractAudioLanguages(s.title, s.name);
        return {
          stream: Object.assign({}, s, {
            quality: qLabel,
            language: lang || undefined
          }),
          rank: rank,
          serverRank: __serverPriority(s.name, s.title),
          sizeBytes: __parseSizeBytes(s.size),
          origName: String(s.name || s.provider || "Stream")
        };
      })
      .filter(function (item) {
        return __isQualityAllowed(item.rank, settings);
      });

    normalized.sort(function (a, b) {
      if (b.rank !== a.rank) return b.rank - a.rank;
      if (b.serverRank !== a.serverRank) return b.serverRank - a.serverRank;
      return b.sizeBytes - a.sizeBytes;
    });

    if (settings.verifyLinks && normalized.length > 0) {
      var checks = await Promise.all(normalized.map(function (item) {
        return __verifyUrl(item.stream.url, item.stream.headers, 5000);
      }));
      normalized = normalized.filter(function (_, idx) { return checks[idx]; });
    }

    if (settings.maxPerQuality > 0) {
      var counts = {};
      normalized = normalized.filter(function (item) {
        var key = item.stream.quality || "Auto";
        var c = counts[key] || 0;
        if (c >= settings.maxPerQuality) return false;
        counts[key] = c + 1;
        return true;
      });
    }

    return normalized.map(function (item, idx) {
      var prefix = "[" + String(idx + 1).padStart(2, "0") + "] ";
      var cleanOrig = item.origName.replace(/^\[\d+\]\s*/, "");
      return Object.assign({}, item.stream, {
        name: prefix + item.stream.quality + " • " + cleanOrig
      });
    });
  }

  async function __enhancedOnSettings() {
    var base = [];
    if (typeof __origOnSettings === "function") {
      try {
        var existing = await __origOnSettings();
        if (Array.isArray(existing)) base = existing.slice();
      } catch (e) {}
    }
    var existingKeys = {};
    for (var i = 0; i < base.length; i++) {
      if (base[i] && base[i].key) existingKeys[base[i].key] = true;
    }
    var additions = [];
    if (!existingKeys.q2160) additions.push({ type: "toggle", key: "q2160", label: "Include 4K (2160p)", defaultValue: true });
    if (!existingKeys.q1080) additions.push({ type: "toggle", key: "q1080", label: "Include 1080p", defaultValue: true });
    if (!existingKeys.q720) additions.push({ type: "toggle", key: "q720", label: "Include 720p", defaultValue: true });
    if (!existingKeys.q480) additions.push({ type: "toggle", key: "q480", label: "Include 480p", defaultValue: true });
    if (!existingKeys.maxPerQuality) {
      additions.push({
        type: "text",
        key: "maxPerQuality",
        label: "Max Links Per Resolution",
        placeholder: "2",
        description: "Enter how many best working links to show per resolution (e.g. 1, 2, 4). Enter 0 or all to show all; blank defaults to 2."
      });
    }
    if (!existingKeys.verifyLinks) {
      additions.push({
        type: "toggle",
        key: "verifyLinks",
        label: "Verify Working Links",
        defaultValue: true,
        description: "Checks extracted stream URLs before displaying them and hides broken/HTML error links."
      });
    }
    if (additions.length > 0) {
      base.push({ type: "header", label: "Stream Filtering & Ordering" });
      base = base.concat(additions);
    }
    return base;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports.getStreams = __enhancedGetStreams;
    module.exports.onSettings = __enhancedOnSettings;
  }
  if (typeof globalThis !== "undefined") {
    globalThis.getStreams = __enhancedGetStreams;
    globalThis.onSettings = __enhancedOnSettings;
  }
})();
