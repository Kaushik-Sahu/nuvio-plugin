/**
 * moviesmod - Built from src/moviesmod/
 * Generated: 2026-06-01T21:56:44.544Z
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

// src/moviesmod/index.js
var import_cheerio_without_node_native2 = __toESM(require("cheerio-without-node-native"));

// src/moviesmod/constants.js
var DOMAINS_URL = "https://raw.githubusercontent.com/phisher98/TVVVV/refs/heads/main/domains.json";
var FALLBACK_DOMAIN = "https://moviesmod.cc";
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

// src/moviesmod/utils.js
var import_cheerio_without_node_native = __toESM(require("cheerio-without-node-native"));
function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  return __async(this, null, function* () {
    let timerId;
    const timeoutPromise = new Promise((_, reject) => {
      timerId = setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs);
    });
    try {
      return yield Promise.race([fetch(url, options), timeoutPromise]);
    } finally {
      clearTimeout(timerId);
    }
  });
}

var cachedDomain = "";
function getMainUrl() {
  return __async(this, null, function* () {
    if (cachedDomain)
      return cachedDomain;
    try {
      const response = yield fetchWithTimeout(DOMAINS_URL, { headers: { "User-Agent": "Mozilla/5.0" } }, 8000);
      const data = yield response.json();
      cachedDomain = data.moviesmod || FALLBACK_DOMAIN;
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
      const res1 = yield fetchWithTimeout(url, { headers: HEADERS }, 12000);
      const html1 = yield res1.text();

      // Modern _lp_http / ?lp_go= flow
      if (html1.includes("_lp_http") || html1.includes("lp-land")) {
        const f1Match = html1.match(/<form[\s\S]*?<\/form>/i);
        if (f1Match) {
          const a1 = (f1Match[0].match(/action=["']([^"']+)["']/i) || [])[1] || url;
          const in1 = [...f1Match[0].matchAll(/<input[^>]*name=["']([^"']+)["'][^>]*value=["']([^"']*)["']/gi)];
          const b1 = in1.map((x) => `${encodeURIComponent(x[1])}=${encodeURIComponent(x[2])}`).join("&");
          const res2 = yield fetchWithTimeout(fixUrl(a1, host), {
            method: "POST",
            headers: __spreadProps(__spreadValues({}, HEADERS), { "Content-Type": "application/x-www-form-urlencoded", Cookie: "lp_ck_test=1", Referer: url }),
            body: b1
          }, 12000);
          const html2 = yield res2.text();
          const f2 = [...html2.matchAll(/<form[\s\S]*?<\/form>/gi)].map((x) => x[0]).find((f) => f.includes("_lp_"));
          if (f2) {
            const a2 = (f2.match(/action=["']([^"']+)["']/i) || [])[1] || a1;
            const in2 = [...f2.matchAll(/<input[^>]*name=["']([^"']+)["'][^>]*value=["']([^"']*)["']/gi)];
            const b2 = in2.map((x) => `${encodeURIComponent(x[1])}=${encodeURIComponent(x[2])}`).join("&");
            const res3 = yield fetchWithTimeout(fixUrl(a2, host), {
              method: "POST",
              headers: __spreadProps(__spreadValues({}, HEADERS), { "Content-Type": "application/x-www-form-urlencoded", Cookie: "lp_ck_test=1", Referer: a1 }),
              body: b2
            }, 12000);
            const html3 = yield res3.text();
            const goM = html3.match(/href\s*['"]\s*,\s*["']([^"']*lp_go=[^"']+)["']/);
            const scM = html3.match(/sc\(["']([^"']+)["']\s*,\s*["']([^"']+)["']/);
            if (goM && scM) {
              const goUrl = goM[1].replace(/\\\//g, "/");
              const res4 = yield fetchWithTimeout(fixUrl(goUrl, host), {
                headers: __spreadProps(__spreadValues({}, HEADERS), { Cookie: `lp_ck_test=1; ${scM[1]}=${scM[2]}`, Referer: a2 })
              }, 12000);
              const html4 = yield res4.text();
              const repM = html4.match(/window\.location\.replace\(["']([^"']+)["']\)/);
              if (repM && repM[1]) return fixUrl(repM[1].replace(/\\\//g, "/"), host);
            }
          }
        }
      }

      const $1 = import_cheerio_without_node_native.default.load(html1);
      const formUrl1 = $1("form#landing").attr("action");
      if (!formUrl1) return null;
      const formData1 = {};
      $1("form#landing input").each((_, el) => {
        formData1[$1(el).attr("name")] = $1(el).attr("value") || "";
      });
      const res2 = yield fetchWithTimeout(formUrl1, {
        method: "POST",
        headers: __spreadProps(__spreadValues({}, HEADERS), { "Content-Type": "application/x-www-form-urlencoded" }),
        body: new URLSearchParams(formData1).toString()
      }, 12000);
      const html2 = yield res2.text();
      const $2 = import_cheerio_without_node_native.default.load(html2);
      const formUrl2 = $2("form#landing").attr("action");
      if (!formUrl2) return null;
      const formData2 = {};
      $2("form#landing input").each((_, el) => {
        formData2[$2(el).attr("name")] = $2(el).attr("value") || "";
      });
      const res3 = yield fetchWithTimeout(formUrl2, {
        method: "POST",
        headers: __spreadProps(__spreadValues({}, HEADERS), { "Content-Type": "application/x-www-form-urlencoded" }),
        body: new URLSearchParams(formData2).toString()
      }, 12000);
      const html3 = yield res3.text();
      const $3 = import_cheerio_without_node_native.default.load(html3);
      const script = $3("script:contains(?go=)").html() || "";
      const skTokenMatch = script.match(/\?go=([^"]+)/);
      if (!skTokenMatch)
        return null;
      const skToken = skTokenMatch[1];
      const wpHttp2 = formData2["_wp_http2"] || "";
      const res4 = yield fetchWithTimeout(`${host}?go=${skToken}`, {
        headers: __spreadProps(__spreadValues({}, HEADERS), { "Cookie": `${skToken}=${wpHttp2}` })
      }, 12000);
      const html4 = yield res4.text();
      const $4 = import_cheerio_without_node_native.default.load(html4);
      const metaRefresh = $4('meta[http-equiv="refresh"]').attr("content") || "";
      const driveUrlMatch = metaRefresh.match(/url=(.+)/);
      if (!driveUrlMatch)
        return null;
      const driveUrl = driveUrlMatch[1];
      const res5 = yield fetchWithTimeout(driveUrl, { headers: HEADERS }, 12000);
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
      const res = yield fetchWithTimeout(`https://${host}/api`, {
        method: "POST",
        headers: __spreadProps(__spreadValues({}, HEADERS), {
          "Content-Type": "application/x-www-form-urlencoded",
          "x-token": host,
          "Referer": finallink
        }),
        body: `keys=${encodeURIComponent(token)}`
      }, 12000);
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
        const res2 = yield fetchWithTimeout(url, { headers: HEADERS }, 12000);
        const html2 = yield res2.text();
        const redirectMatch = html2.match(/replace\("([^"]+)"\)/);
        if (redirectMatch) {
          pageUrl = getBaseUrl(url) + redirectMatch[1];
        }
      }
      const res = yield fetchWithTimeout(pageUrl, { headers: HEADERS }, 12000);
      const html = yield res.text();
      const $ = import_cheerio_without_node_native.default.load(html);
      const baseDomain = getBaseUrl(pageUrl);
      const qualityText = $("li.list-group-item").first().text() || "";
      const size = $("li:nth-child(3)").text().replace("Size : ", "").trim();
      const quality = getIndexQuality(qualityText);
      const elements = $("div.text-center > a, a.btn").get();
      for (const el of elements) {
        const text = $(el).text().toLowerCase();
        const href = $(el).attr("href");
        if (!href)
          continue;
        if (text.includes("instant download")) {
          const instantRes = yield fetchWithTimeout(fixUrl(href, baseDomain), { headers: HEADERS, redirect: "follow" }, 12000);
          if (instantRes.url && instantRes.url.includes("url=")) {
            const rawParam = instantRes.url.split("url=")[1];
            if (/^https?:\/\//i.test(rawParam)) {
              streams.push({ name: "Driveseed Instant", url: rawParam, quality, size });
            } else {
              const vsUrl = yield extractVideoSeed(instantRes.url);
              if (vsUrl) streams.push({ name: "Driveseed VideoSeed", url: vsUrl, quality, size });
            }
          } else if (instantRes.ok) {
            const vsUrl = yield extractVideoSeed(instantRes.url);
            if (vsUrl) streams.push({ name: "Driveseed VideoSeed", url: vsUrl, quality, size });
          }
        } else if (text.includes("resume cloud")) {
          const cloudRes = yield fetchWithTimeout(fixUrl(href, baseDomain), { headers: HEADERS }, 12000);
          const cloudHtml = yield cloudRes.text();
          const link = import_cheerio_without_node_native.default.load(cloudHtml)("a.btn-success").first().attr("href");
          if (link && /^https?:\/\//i.test(link))
            streams.push({ name: "Driveseed Cloud", url: link, quality, size });
        } else if (text.includes("cloud download") && /^https?:\/\//i.test(href)) {
          streams.push({ name: "Driveseed Cloud", url: href, quality, size });
        }
      }
    } catch (e) {
    }
    return streams;
  });
}

function normalizeTitleMod(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/\b(download|the|a|an)\b/g, " ")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function selectBestMoviesModResult($search, details, mediaType, seasonNum) {
  const targetNorm = normalizeTitleMod(details.title);
  const targetWords = targetNorm.split(/\s+/).filter(Boolean);
  let bestUrl = "";
  let bestScore = 0;

  $search("#content_box article").each((_, el) => {
    const a = $search(el).find("a").first();
    const href = a.attr("href");
    const rawTitle = $search(el).find("h2.title, h2, h1").text() || a.attr("title") || a.text() || "";
    if (!href) return;
    if (/\btrailer\b/i.test(rawTitle) && !/\btrailer\b/i.test(details.title || "")) return;

    const clean = rawTitle.replace(/\(?\b(?:19|20)\d{2}\)?.*$/, "").trim();
    const postNorm = normalizeTitleMod(clean || rawTitle);
    const postWords = postNorm.split(/\s+/).filter(Boolean);

    let score = 0;
    if (details.imdbId && rawTitle.includes(details.imdbId)) score += 2.0;
    if (postNorm === targetNorm) score += 1.0;
    else if (postNorm.includes(targetNorm)) score += 0.65;
    if (targetWords.length > 0 && targetWords.every((w) => postWords.includes(w))) {
      score += 0.45;
    } else if (targetWords.length > 0) {
      score += (targetWords.filter((w) => postWords.includes(w)).length / targetWords.length) * 0.35;
    }
    const extra = postWords.filter((w) => !targetWords.includes(w)).length;
    score -= extra * 0.08;

    const ym = rawTitle.match(/\b(19\d{2}|20\d{2})\b/);
    if (details.year && ym) {
      const diff = Math.abs(parseInt(ym[1], 10) - parseInt(details.year, 10));
      if (diff === 0) score += 0.45;
      else if (diff === 1) score += 0.2;
      else score -= 0.7;
    }
    if (mediaType !== "movie" && seasonNum) {
      const hasSeason = new RegExp(`(?:season\\s*0?${seasonNum}|s0?${seasonNum})\\b`, "i").test(rawTitle);
      score += hasSeason ? 0.4 : -0.3;
    }
    if (score > bestScore && score >= 0.45) {
      bestScore = score;
      bestUrl = href;
    }
  });

  return bestUrl;
}

// src/moviesmod/index.js
function getStreams(tmdbId, mediaType, seasonNum = 1, episodeNum = 1) {
  return __async(this, null, function* () {
    console.log(`[MoviesMod] Querying streams for TMDB: ${tmdbId}, Type: ${mediaType}`);
    const details = yield fetchTmdbDetails(tmdbId, mediaType);
    if (!details)
      return [];
    const mainUrl = yield getMainUrl();
    console.log(`[MoviesMod] Main URL: ${mainUrl}`);
    const baseCleanTitle = (details.title || "").replace(/[:\-–—]+/g, " ").replace(/\s+/g, " ").trim();
    const queryCandidates = [];
    if (details.imdbId) queryCandidates.push(details.imdbId);
    if (details.title) queryCandidates.push(details.title);
    if (baseCleanTitle && baseCleanTitle !== details.title) queryCandidates.push(baseCleanTitle);

    try {
      let targetUrl = "";
      for (const q of queryCandidates) {
        const searchUrl = mediaType === "movie" ? `${mainUrl.replace(/\/$/, "")}/search/${encodeURIComponent(q)}` : `${mainUrl.replace(/\/$/, "")}/search/${encodeURIComponent(q)} ${seasonNum}`;
        console.log(`[MoviesMod] Searching at: ${searchUrl}`);
        const searchRes = yield fetchWithTimeout(searchUrl, { headers: __spreadProps(__spreadValues({}, HEADERS), { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }) }, 12000);
        if (!searchRes.ok) continue;
        const searchHtml = yield searchRes.text();
        const $search = import_cheerio_without_node_native2.default.load(searchHtml);
        targetUrl = selectBestMoviesModResult($search, details, mediaType, seasonNum);
        if (!targetUrl && q === details.imdbId) {
          targetUrl = $search("#content_box article > a").first().attr("href") || "";
        }
        if (targetUrl) break;
      }
      if (!targetUrl) {
        console.log("[MoviesMod] No search result found");
        return [];
      }
      const pageRes = yield fetchWithTimeout(targetUrl, { headers: __spreadProps(__spreadValues({}, HEADERS), { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }) }, 12000);
      const pageHtml = yield pageRes.text();
      const $ = import_cheerio_without_node_native2.default.load(pageHtml);
      const allStreams = [];
      const contentBox = $(".thecontent");
      const hTag = mediaType === "movie" ? "h4" : "h3";
      const aTag = mediaType === "movie" ? "Download" : "Episode";
      const sTag = mediaType === "movie" ? "" : `(S0${seasonNum}|Season ${seasonNum})`;
      const qualityRegex = new RegExp(`${sTag}.*(480p|720p|1080p|2160p)`, "i");
      const entries = contentBox.find(hTag).filter((i, el) => {
        const text = $(el).text();
        return qualityRegex.test(text) && !text.includes("MoviesMod");
      });
      for (const entry of entries.get()) {
        const quality = getIndexQuality($(entry).text());
        let linkEl = $("");
        let sib = $(entry).next();
        for (let step = 0; step < 6 && sib.length; step++) {
          const sibHtml = ($.html(sib) || "").trim();
          if (/^<(?:h3|h4|hr)\b/i.test(sibHtml)) break;
          if (/^<(?:p|div)\b/i.test(sibHtml)) {
            const candidate = sib.find(`a:contains('${aTag}')`).first();
            if (candidate.length) {
              linkEl = candidate;
              break;
            }
          }
          sib = sib.next();
        }
        const nextHref = linkEl.attr("href");
        if (nextHref) {
          const streams = yield processModLink(nextHref, targetUrl, quality);
          allStreams.push(...streams);
        }
      }
      return allStreams;
    } catch (e) {
      console.error("[MoviesMod] Error:", e.message);
      return [];
    }
  });
}
function processModLink(url, referer, quality) {
  return __async(this, null, function* () {
    try {
      const res = yield fetchWithTimeout(url, { headers: __spreadProps(__spreadValues({}, HEADERS), { Referer: referer }) }, 12000);
      const html = yield res.text();
      const $ = import_cheerio_without_node_native2.default.load(html);
      const links = [];
      $('a[href*="driveseed"], a[href*="driveleech"], a[href*="unblockedgames"], a[href*="?sid="]').each((i, el) => {
        links.push($(el).attr("href"));
      });
      const results = [];
      for (const link of [...new Set(links)]) {
        let finalLink = link;
        if (link.includes("unblockedgames") || link.includes("?sid=")) {
          finalLink = yield bypassHrefli(link);
        }
        if (finalLink && (finalLink.includes("driveseed") || finalLink.includes("driveleech"))) {
          const streams = yield extractDriveseedPage(finalLink);
          results.push(...streams.map((s) => __spreadProps(__spreadValues({}, s), {
            name: `MoviesMod [${s.name}]`,
            title: `MoviesMod - ${s.quality} ${s.size ? `[${s.size}]` : ""}`,
            quality: s.quality || quality,
            provider: "moviesmod"
          })));
        }
      }
      return results;
    } catch (e) {
      return [];
    }
  });
}
module.exports = { getStreams };

// === Nuvio Custom Plugin Enhancer (Quality Filter, Best-First Sort, Link Verify, Size Probe & Range Filter, Top-N Cap, Audio Language) ===
(function () {
  var __marker = "__nuvioEnhancedApplied";
  if (typeof globalThis !== "undefined" && globalThis[__marker]) return;
  if (typeof globalThis !== "undefined") globalThis[__marker] = true;

  var __MIN_SIZE_BYTES = 700 * 1024 * 1024;
  var __MAX_SIZE_BYTES = 3 * 1024 * 1024 * 1024;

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
      verifyLinks: raw.verifyLinks !== false,
      limitFileSize: raw.limitFileSize !== false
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
    var m = String(sizeStr || "").match(/([\d.]+)\s*(TB|GB|MB|KB)\b/i);
    if (!m) return 0;
    var val = parseFloat(m[1]);
    if (isNaN(val) || val <= 0) return 0;
    var mult = { TB: 1099511627776, GB: 1073741824, MB: 1048576, KB: 1024 };
    return val * (mult[m[2].toUpperCase()] || 0);
  }

  function __formatSizeBytes(bytes) {
    if (!bytes || bytes <= 0) return undefined;
    if (bytes >= 1099511627776) return parseFloat((bytes / 1099511627776).toFixed(2)) + " TB";
    if (bytes >= 1073741824) return parseFloat((bytes / 1073741824).toFixed(2)) + " GB";
    if (bytes >= 1048576) return parseFloat((bytes / 1048576).toFixed(1)) + " MB";
    if (bytes >= 1024) return parseFloat((bytes / 1024).toFixed(1)) + " KB";
    return bytes + " B";
  }

  function __extractSizeFromStream(s) {
    var bytes = __parseSizeBytes(s.size);
    if (bytes > 0) return { sizeBytes: bytes, sizeLabel: __formatSizeBytes(bytes) };
    var sources = [String(s.title || ""), String(s.name || "")];
    for (var i = 0; i < sources.length; i++) {
      var m = sources[i].match(/([\d.]+)\s*(TB|GB|MB)\b/i);
      if (m) {
        bytes = __parseSizeBytes(m[0]);
        if (bytes > 0) return { sizeBytes: bytes, sizeLabel: __formatSizeBytes(bytes) };
      }
    }
    return { sizeBytes: 0, sizeLabel: undefined };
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

  function __extractContentLength(resp, method, url, ctype) {
    var isHls = /\.m3u8(\?|$)/i.test(url) || String(ctype || "").toLowerCase().indexOf("mpegurl") >= 0;
    if (isHls) return 0;
    var cRange = resp.headers && resp.headers.get && resp.headers.get("content-range");
    if (cRange) {
      var rm = String(cRange).match(/\/(\d+)\s*$/);
      if (rm) {
        var total = parseInt(rm[1], 10);
        if (!isNaN(total) && total >= 1048576) return total;
      }
    }
    if (method === "HEAD" || resp.status === 200) {
      var cLen = resp.headers && resp.headers.get && resp.headers.get("content-length");
      if (cLen) {
        var len = parseInt(cLen, 10);
        if (!isNaN(len) && len >= 1048576) return len;
      }
    }
    return 0;
  }

  async function __verifyUrl(url, extraHeaders, timeoutMs, needSize) {
    if (!url) return { ok: false, sizeBytes: 0 };
    if (/^magnet:/i.test(url)) return { ok: true, sizeBytes: 0 };
    if (!/^https?:\/\//i.test(url)) return { ok: false, sizeBytes: 0 };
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
        var isHls = /\.m3u8(\?|$)/i.test(url) || ctype.toLowerCase().indexOf("mpegurl") >= 0;
        if (ctype.toLowerCase().indexOf("text/html") >= 0) return { ok: false, retryGet: false, sizeBytes: 0, isHls: isHls };
        if (resp.ok || resp.status === 206) {
          return {
            ok: true,
            retryGet: false,
            sizeBytes: __extractContentLength(resp, method, url, ctype),
            isHls: isHls
          };
        }
        return {
          ok: false,
          retryGet: method === "HEAD" && (resp.status === 405 || resp.status === 501 || resp.status === 400 || resp.status === 403),
          sizeBytes: 0,
          isHls: isHls
        };
      } catch (e) {
        clearTimeout(timerId);
        return { ok: false, retryGet: false, sizeBytes: 0, isHls: false };
      }
    }

    var isPreSignedGet = /X-Amz-Signature=|r2\.cloudflarestorage\.com/i.test(url);
    if (!isPreSignedGet) {
      var headRes = await probe("HEAD", reqHeaders);
      if (headRes.ok) {
        if (needSize && !headRes.sizeBytes && !headRes.isHls) {
          var rangeFill = await probe("GET", Object.assign({}, reqHeaders, { Range: "bytes=0-1" }));
          return { ok: true, sizeBytes: rangeFill.sizeBytes || 0 };
        }
        return { ok: true, sizeBytes: headRes.sizeBytes || 0 };
      }
      if (!headRes.retryGet) return { ok: false, sizeBytes: 0 };
    }
    var getRes = await probe("GET", Object.assign({}, reqHeaders, { Range: "bytes=0-1" }));
    return { ok: getRes.ok, sizeBytes: getRes.sizeBytes || 0 };
  }

  function __filterSizeRangeByResolution(items) {
    var hasInRange = {};
    for (var i = 0; i < items.length; i++) {
      var b = items[i].sizeBytes || 0;
      if (b > __MIN_SIZE_BYTES && b < __MAX_SIZE_BYTES) {
        hasInRange[items[i].stream.quality || "Auto"] = true;
      }
    }
    return items.filter(function (item) {
      var key = item.stream.quality || "Auto";
      if (!hasInRange[key]) return true;
      var b = item.sizeBytes || 0;
      return b > __MIN_SIZE_BYTES && b < __MAX_SIZE_BYTES;
    });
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
        var sizeInfo = __extractSizeFromStream(s);
        return {
          stream: Object.assign({}, s, {
            quality: qLabel,
            size: sizeInfo.sizeLabel,
            language: lang || undefined
          }),
          rank: rank,
          serverRank: __serverPriority(s.name, s.title),
          sizeBytes: sizeInfo.sizeBytes,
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
        return __verifyUrl(item.stream.url, item.stream.headers, 5000, item.sizeBytes <= 0);
      }));
      normalized = normalized.filter(function (item, idx) {
        if (!checks[idx] || !checks[idx].ok) return false;
        if (item.sizeBytes <= 0 && checks[idx].sizeBytes > 0) {
          item.sizeBytes = checks[idx].sizeBytes;
          item.stream.size = __formatSizeBytes(checks[idx].sizeBytes);
        }
        return true;
      });
      normalized.sort(function (a, b) {
        if (b.rank !== a.rank) return b.rank - a.rank;
        if (b.serverRank !== a.serverRank) return b.serverRank - a.serverRank;
        return b.sizeBytes - a.sizeBytes;
      });
    }

    if (settings.limitFileSize && normalized.length > 0) {
      normalized = __filterSizeRangeByResolution(normalized);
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
        name: prefix + item.stream.quality + " \u2022 " + cleanOrig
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
    if (!existingKeys.limitFileSize) {
      additions.push({
        type: "toggle",
        key: "limitFileSize",
        label: "Prefer 700MB - 3GB Files",
        defaultValue: true,
        description: "Prefer files between >700MB and <3GB per resolution (falls back to all sizes if none match)."
      });
    }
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
