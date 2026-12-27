/**
 * moviesdrive - Built from src/moviesdrive/
 * Generated: 2026-06-01T21:56:44.531Z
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

// src/moviesdrive/index.js
var import_cheerio_without_node_native2 = __toESM(require("cheerio-without-node-native"));

// src/moviesdrive/constants.js
var DOMAINS_URL = "https://raw.githubusercontent.com/phisher98/TVVVV/refs/heads/main/domains.json";
var HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
  "Accept-Language": "en-US,en;q=0.9",
  "Cache-Control": "max-age=0"
};

// src/moviesdrive/utils.js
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

var cachedMainUrl = "";
function getMainUrl() {
  return __async(this, null, function* () {
    if (cachedMainUrl)
      return cachedMainUrl;
    try {
      const response = yield fetchWithTimeout(DOMAINS_URL, { headers: { "User-Agent": "Mozilla/5.0" } }, 8000);
      const data = yield response.json();
      cachedMainUrl = data.moviesdrive || "https://new3.moviesdrives.my";
      return cachedMainUrl;
    } catch (e) {
      return "https://new3.moviesdrives.my";
    }
  });
}

function safeAtobMd(str) {
  try {
    let clean = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
    while (clean.length % 4 !== 0) clean += "=";
    return atob(clean);
  } catch (e) {
    return "";
  }
}

function resolve10GbpsMd(startUrl, refererUrl) {
  return __async(this, null, function* () {
    let cur = startUrl;
    for (let hop = 0; hop < 5 && cur; hop++) {
      if (cur.includes("link=")) {
        const raw = cur.substring(cur.indexOf("link=") + 5).split("&")[0];
        try { return decodeURIComponent(raw); } catch (e) { return raw; }
      }
      if (cur.includes("googleusercontent.com") || cur.includes("r2.cloudflarestorage.com") || cur.includes("r2.dev") || cur.includes("hubcloud.cx")) {
        return cur;
      }
      try {
        const r = yield fetchWithTimeout(cur, {
          method: "GET",
          headers: { "User-Agent": HEADERS["User-Agent"], Referer: refererUrl || "https://gamerxyt.com/" },
          redirect: "manual"
        }, 6000);
        const loc = r.headers.get("location");
        if (!loc) return null;
        if (loc.includes("link=")) {
          const raw = loc.substring(loc.indexOf("link=") + 5).split("&")[0];
          try { return decodeURIComponent(raw); } catch (e) { return raw; }
        }
        cur = loc.startsWith("http") ? loc : new URL(loc, cur).toString();
      } catch (e) {
        return null;
      }
    }
    return null;
  });
}

function hubCloudExtractor(url, referer) {
  return __async(this, null, function* () {
    var _a;
    try {
      let currentUrl = url.replace("hubcloud.ink", "hubcloud.dad");
      const pageResponse = yield fetchWithTimeout(currentUrl, { headers: __spreadProps(__spreadValues({}, HEADERS), { Referer: referer }) }, 12000);
      let pageData = yield pageResponse.text();
      let finalUrl = currentUrl;
      if (!currentUrl.includes("hubcloud.php")) {
        let nextHref = "";
        const $first = import_cheerio_without_node_native.default.load(pageData);
        const downloadBtn = $first("#download");
        if (downloadBtn.length) {
          nextHref = downloadBtn.attr("href");
        } else {
          const scriptUrlMatch = pageData.match(/var\s+url\s*=\s*['"]([^'"]*)['"]/);
          if (scriptUrlMatch)
            nextHref = scriptUrlMatch[1];
        }
        if (nextHref) {
          if (!nextHref.startsWith("http")) {
            const urlObj = new URL(currentUrl);
            nextHref = `${urlObj.protocol}//${urlObj.hostname}/${nextHref.replace(/^\//, "")}`;
          }
          finalUrl = nextHref;
          const secondResponse = yield fetchWithTimeout(finalUrl, { headers: __spreadProps(__spreadValues({}, HEADERS), { Referer: currentUrl }) }, 12000);
          pageData = yield secondResponse.text();
        }
      }
      const $ = import_cheerio_without_node_native.default.load(pageData);
      const size = $("i#size").text().trim();
      const header = $("div.card-header").text().trim();
      const qualityStr = (_a = header.match(/(\d{3,4})[pP]/)) == null ? void 0 : _a[1];
      const quality = qualityStr ? parseInt(qualityStr) : (/\b4k\b/i.test(header) ? 2160 : 1080);
      const links = [];
      const elements = $("a.btn").get();
      for (const element of elements) {
        const link = $(element).attr("href");
        const text = $(element).text().toLowerCase();
        if (!link || /magnet:|t3dl\.php|\/tg\/|t\.me\/|transfer\.it|fuckingfast\.net/i.test(link))
          continue;

        if (text.includes("download file") || text.includes("fsl server") || text.includes("s3 server") || text.includes("fslv2") || text.includes("mega server") || link.includes("r2.dev") || link.includes("r2.cloudflarestorage.com")) {
          let label = "HubCloud";
          if (link.includes("r2.dev"))
            label = "Direct R2";
          else if (link.includes("workers.dev"))
            label = "ZipDisk Server";
          else if (text.includes("fslv2"))
            label = "HubCloud - FSLv2";
          else if (text.includes("fsl server"))
            label = "HubCloud - FSL";
          else if (text.includes("s3 server"))
            label = "HubCloud - S3";
          else if (text.includes("mega server"))
            label = "HubCloud - Mega";
          links.push({ name: label, quality, url: link, size });
        } else if (link.includes("hbplay.pages.dev") && link.includes("u=")) {
          try {
            const uParam = new URL(link).searchParams.get("u");
            const decoded = safeAtobMd(uParam).trim();
            if (/^https?:\/\//i.test(decoded))
              links.push({ name: "Watch Online", quality, url: decoded, size });
          } catch (e) {}
        } else if (text.includes("10gbps") || link.includes("hubcloud.cx")) {
          const target = link.includes("hubcloud.cx") ? link : (yield resolve10GbpsMd(link, finalUrl));
          if (target)
            links.push({ name: "HubCloud - 10Gbps", quality, url: target, size });
        } else if (link.includes("pixeldra")) {
          const pdM = link.match(/(?:file|u)\/([A-Za-z0-9]+)/);
          const pdOrig = new URL(link).origin;
          links.push({ name: "Pixeldrain", quality, url: pdM ? `${pdOrig}/api/file/${pdM[1]}?download` : link, size });
        } else if (text.includes("zipdisk") || link.includes("workers.dev")) {
          links.push({ name: "ZipDisk Server", quality, url: link, size });
        }
      }
      return links;
    } catch (e) {
      return [];
    }
  });
}
function loadExtractor(url, referer, visited = new Set(), depth = 0) {
  return __async(this, null, function* () {
    try {
      if (!url || depth > 5 || visited.has(url))
        return [];
      visited.add(url);
      const hostname = new URL(url).hostname;
      if (hostname.includes("hubcloud"))
        return yield hubCloudExtractor(url, referer);
      if (hostname.includes("hubdrive")) {
        const res = yield fetchWithTimeout(url, { headers: __spreadProps(__spreadValues({}, HEADERS), { Referer: referer }) }, 12000);
        const html = yield res.text();
        const $ = import_cheerio_without_node_native.default.load(html);
        const href = $(".btn.btn-primary.btn-user.btn-success1.m-1").attr("href") || $("a:contains('HubCloud')").attr("href");
        if (href && href !== url)
          return yield loadExtractor(href, url, visited, depth + 1);
      }
      if (hostname.includes("pixeldra")) {
        const pdM = url.match(/(?:file|u)\/([A-Za-z0-9]+)/);
        const pdOrig = new URL(url).origin;
        return [{ name: "Pixeldrain", quality: 1080, url: pdM ? `${pdOrig}/api/file/${pdM[1]}?download` : url }];
      }
      if (hostname.includes("gdflix") || hostname.includes("gdlink"))
        return [{ name: "Google Drive", quality: 1080, url }];
      return [];
    } catch (e) {
      return [];
    }
  });
}

function normalizeTitleMd(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/\b(the|a|an)\b/g, " ")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function selectBestMoviesDriveHit(hits, targetTitle, targetYear, imdbId, mediaType) {
  if (!Array.isArray(hits) || hits.length === 0) return null;
  const docs = hits.map((h) => h && h.document).filter(Boolean);
  const exactImdb = imdbId ? docs.find((d) => d.imdb_id === imdbId) : null;
  if (exactImdb) return exactImdb;

  const normTarget = normalizeTitleMd(targetTitle);
  const targetWords = normTarget.split(/\s+/).filter(Boolean);
  let bestDoc = null;
  let bestScore = 0;

  for (const doc of docs) {
    const rawTitle = doc.post_title || "";
    if (/\btrailer\b/i.test(rawTitle) && !/\btrailer\b/i.test(targetTitle || "")) continue;
    const isTv = /\b(season|s0?\d+|complete series)\b/i.test(rawTitle);
    if (mediaType === "movie" && isTv) continue;
    if ((mediaType === "tv" || mediaType === "series") && !isTv) continue;

    const cleanPost = rawTitle
      .replace(/\(?\b(?:19|20)\d{2}\)?.*$/, "")
      .trim();
    const normPost = normalizeTitleMd(cleanPost || rawTitle);
    const postWords = normPost.split(/\s+/).filter(Boolean);

    let score = 0;
    if (normPost === normTarget) score += 1.0;
    else if (normPost.includes(normTarget)) score += 0.65;
    if (targetWords.length > 0 && targetWords.every((w) => postWords.includes(w))) {
      score += 0.45;
    } else {
      const matched = targetWords.filter((w) => postWords.includes(w)).length;
      if (targetWords.length > 0) score += (matched / targetWords.length) * 0.4;
    }
    const extra = postWords.filter((w) => !targetWords.includes(w)).length;
    score -= extra * 0.08;

    const ym = rawTitle.match(/\b(19\d{2}|20\d{2})\b/);
    if (targetYear && ym) {
      const diff = Math.abs(parseInt(ym[1], 10) - parseInt(targetYear, 10));
      if (diff === 0) score += 0.45;
      else if (diff === 1) score += 0.2;
      else score -= 0.7;
    }

    if (score > bestScore && score >= 0.45) {
      bestScore = score;
      bestDoc = doc;
    }
  }
  return bestDoc;
}

// src/moviesdrive/index.js
function getStreams(tmdbId, mediaType, seasonNum = 1, episodeNum = 1) {
  return __async(this, null, function* () {
    var _a;
    console.log(`[MoviesDrive] Querying streams for TMDB: ${tmdbId}, Type: ${mediaType}`);
    try {
      const tmdbApiKey = "1865f43a0549ca50d341dd9ab8b29f49";
      const tmdbUrl = `https://api.themoviedb.org/3/${mediaType === "series" ? "tv" : mediaType}/${tmdbId}?api_key=${tmdbApiKey}&append_to_response=external_ids`;
      let tmdbRes;
      try {
        tmdbRes = yield fetchWithTimeout(tmdbUrl, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
            "Accept": "application/json"
          }
        }, 10000);
      } catch (e) {
        tmdbRes = yield fetchWithTimeout(tmdbUrl, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
            "Accept": "application/json"
          }
        }, 10000);
      }
      const tmdbData = yield tmdbRes.json();
      const imdbId = (_a = tmdbData.external_ids) == null ? void 0 : _a.imdb_id;
      const title = (mediaType === "tv" || mediaType === "series") ? (tmdbData.name || tmdbData.original_name) : (tmdbData.title || tmdbData.original_title);
      const releaseDate = (mediaType === "tv" || mediaType === "series") ? tmdbData.first_air_date : tmdbData.release_date;
      const targetYear = releaseDate ? releaseDate.split("-")[0] : null;
      if (!imdbId && !title) {
        console.error("[MoviesDrive] Failed to get TMDB details");
        return [];
      }
      const mainUrl = yield getMainUrl();
      const cleanTitle = (title || "").replace(/[:\-–—]+/g, " ").replace(/\s+/g, " ").trim();
      const queries = [];
      if (imdbId) queries.push(imdbId);
      if (title) queries.push(title);
      if (cleanTitle && cleanTitle !== title) queries.push(cleanTitle);

      let match = null;
      for (const q of queries) {
        const searchUrl = `${mainUrl}/search.php?q=${encodeURIComponent(q)}`;
        console.log(`[MoviesDrive] Searching at: ${searchUrl}`);
        const searchRes = yield fetchWithTimeout(searchUrl, { headers: HEADERS }, 10000);
        if (!searchRes.ok) continue;
        const searchData = yield searchRes.json();
        if (!searchData.hits || searchData.hits.length === 0) continue;
        match = selectBestMoviesDriveHit(searchData.hits, title, targetYear, imdbId, mediaType);
        if (match) {
          console.log(`[MoviesDrive] Matched "${match.post_title}" (imdb=${match.imdb_id || "n/a"})`);
          break;
        }
      }
      if (!match) {
        console.log("[MoviesDrive] No matching result found");
        return [];
      }
      const permalink = match.permalink;
      const href = permalink.startsWith("http") ? permalink : `${mainUrl}${permalink}`;
      const pageRes = yield fetchWithTimeout(href, { headers: HEADERS }, 12000);
      const pageHtml = yield pageRes.text();
      const $ = import_cheerio_without_node_native2.default.load(pageHtml);
      const allLinks = [];
      if (mediaType === "movie") {
        const downloadLinks = $("h5 > a").map((i, el) => $(el).attr("href")).get()
          .filter((u) => u && !/playdrive\.vip|youtube\.com|youtu\.be/i.test(u));
        for (const dLink of [...new Set(downloadLinks)]) {
          const extracted = yield extractMdrive(dLink);
          for (const server of extracted) {
            const streams = yield loadExtractor(server, href);
            allLinks.push(...streams.map((s) => __spreadProps(__spreadValues({}, s), {
              title: `${tmdbData.title || tmdbData.name} - ${s.name} [${s.quality}p]`,
              provider: "moviesdrive"
            })));
          }
        }
      } else {
        const stag = `Season ${seasonNum}`;
        const sep = `Ep${String(episodeNum).padStart(2, "0")}|Ep${episodeNum}`;
        const entries = $("h5").filter((i, el) => new RegExp(stag, "i").test($(el).text()));
        for (const entry of entries.get()) {
          const nextHref = $(entry).next().find("a").attr("href");
          if (nextHref) {
            const epPageRes = yield fetchWithTimeout(nextHref, { headers: HEADERS }, 12000);
            const epPageHtml = yield epPageRes.text();
            const $ep = import_cheerio_without_node_native2.default.load(epPageHtml);
            const epEntries = $ep("h5").filter((i, el) => new RegExp(sep, "i").test($ep(el).text()));
            for (const epEntry of epEntries.get()) {
              const link1 = $ep(epEntry).next().find("a").attr("href");
              const link2 = $ep(epEntry).next().next().find("a").attr("href");
              const epLinks = [link1, link2].filter((l) => !!l);
              for (const epLink of epLinks) {
                const streams = yield loadExtractor(epLink, nextHref);
                allLinks.push(...streams.map((s) => __spreadProps(__spreadValues({}, s), {
                  title: `${tmdbData.title || tmdbData.name} S${seasonNum}E${episodeNum} - ${s.name} [${s.quality}p]`,
                  provider: "moviesdrive"
                })));
              }
            }
          }
        }
      }
      return allLinks;
    } catch (e) {
      console.error("[MoviesDrive] Error:", e.message);
      return [];
    }
  });
}
function extractMdrive(url) {
  return __async(this, null, function* () {
    try {
      const res = yield fetchWithTimeout(url, { headers: __spreadProps(__spreadValues({}, HEADERS), { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }) }, 12000);
      const html = yield res.text();
      if (url.includes("search-recover.php")) {
        const qMatch = html.match(/const Q_INITIAL\s*=\s*"([^"]+)"/);
        const tokenMatch = html.match(/const FROM_AC_TOKEN\s*=\s*"([^"]+)"/);
        if (qMatch && tokenMatch) {
          const apiBase = url.split("?")[0];
          const searchParams = new URLSearchParams({
            api: "search",
            q: qMatch[1],
            page: "1",
            from_ac: tokenMatch[1]
          });
          const apiRes = yield fetchWithTimeout(`${apiBase}?${searchParams.toString()}`, {
            headers: __spreadProps(__spreadValues({}, HEADERS), { "Accept": "application/json", "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" })
          }, 12000);
          const data = yield apiRes.json();
          if (data.hits) {
            return data.hits.map((h) => h.url).filter((u) => !!u);
          }
        }
      }
      const $ = import_cheerio_without_node_native2.default.load(html);
      const regex = /hubcloud|hubdrive|pixeldra|gdflix|gdlink/i;
      return $("a[href]").map((i, el) => $(el).attr("href")).get().filter((href) => regex.test(href));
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
  var __VERIFY_CONCURRENCY = 5;
  var __SIZE_MULT = { TB: 1099511627776, GB: 1073741824, MB: 1048576, KB: 1024 };

  var __Q_2160_RE = /\b(2160P|4K)\b/;
  var __Q_1440_RE = /\b1440P\b/;
  var __Q_1080_RE = /\b1080P\b/;
  var __Q_720_RE = /\b720P\b/;
  var __Q_480_RE = /\b480P\b/;
  var __SIZE_PARSE_RE = /([\d.]+)\s*(TB|GB|MB|KB)\b/i;
  var __SIZE_TITLE_RE = /([\d.]+)\s*(TB|GB|MB)\b/i;
  var __MULTI_RE = /\b(multi[\s.-]?audio|multi)\b/i;
  var __DUAL_RE = /\bdual[\s.-]?audio\b/i;
  var __MANIFEST_URL_RE = /\.(?:m3u8|mpd)(?:\?|$)/i;
  var __CONTENT_RANGE_TOTAL_RE = /\/(\d+)\s*$/;
  var __MAGNET_RE = /^magnet:/i;
  var __HTTP_RE = /^https?:\/\//i;
  var __PRESIGNED_RE = /X-Amz-Signature=|r2\.cloudflarestorage\.com/i;
  var __RANK_PREFIX_RE = /^\[\d+\]\s*/;
  var __LANG_PATTERNS = [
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
    if (__Q_2160_RE.test(text)) return 2160;
    if (__Q_1440_RE.test(text)) return 1440;
    if (__Q_1080_RE.test(text)) return 1080;
    if (__Q_720_RE.test(text)) return 720;
    if (__Q_480_RE.test(text)) return 480;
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
    var m = String(sizeStr || "").match(__SIZE_PARSE_RE);
    if (!m) return 0;
    var val = parseFloat(m[1]);
    if (isNaN(val) || val <= 0) return 0;
    return val * (__SIZE_MULT[m[2].toUpperCase()] || 0);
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
      var m = sources[i].match(__SIZE_TITLE_RE);
      if (m) {
        bytes = __parseSizeBytes(m[0]);
        if (bytes > 0) return { sizeBytes: bytes, sizeLabel: __formatSizeBytes(bytes) };
      }
    }
    return { sizeBytes: 0, sizeLabel: undefined };
  }

  function __extractAudioLanguages(title, name) {
    var sources = [String(title || ""), String(name || "")];
    for (var i = 0; i < sources.length; i++) {
      var text = sources[i];
      if (!text) continue;
      var found = [];
      for (var j = 0; j < __LANG_PATTERNS.length; j++) {
        if (__LANG_PATTERNS[j][1].test(text) && found.indexOf(__LANG_PATTERNS[j][0]) < 0) {
          found.push(__LANG_PATTERNS[j][0]);
        }
      }
      var isMulti = __MULTI_RE.test(text);
      var isDual = __DUAL_RE.test(text);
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

  function __isManifestResponse(url, ctype) {
    var lower = String(ctype || "").toLowerCase();
    return __MANIFEST_URL_RE.test(url) || lower.indexOf("mpegurl") >= 0 || lower.indexOf("dash+xml") >= 0;
  }

  function __extractContentLength(resp, method, url, ctype) {
    if (__isManifestResponse(url, ctype)) return 0;
    var cRange = resp.headers && resp.headers.get && resp.headers.get("content-range");
    if (cRange) {
      var rm = String(cRange).match(__CONTENT_RANGE_TOTAL_RE);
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

  function __cancelBody(resp) {
    if (resp && resp.body && typeof resp.body.cancel === "function") {
      try { resp.body.cancel(); } catch (e) {}
    }
  }

  async function __mapWithConcurrency(items, limit, worker) {
    var results = new Array(items.length);
    var nextIndex = 0;
    var workerCount = Math.min(limit > 0 ? limit : 1, items.length);
    async function runWorker() {
      while (nextIndex < items.length) {
        var idx = nextIndex++;
        results[idx] = await worker(items[idx], idx);
      }
    }
    var pool = [];
    for (var i = 0; i < workerCount; i++) pool.push(runWorker());
    await Promise.all(pool);
    return results;
  }

  function __compareNormalized(a, b) {
    if (b.rank !== a.rank) return b.rank - a.rank;
    if (b.serverRank !== a.serverRank) return b.serverRank - a.serverRank;
    return b.sizeBytes - a.sizeBytes;
  }

  async function __verifyUrl(url, extraHeaders, timeoutMs, needSize) {
    if (!url) return { ok: false, sizeBytes: 0 };
    if (__MAGNET_RE.test(url)) return { ok: true, sizeBytes: 0 };
    if (!__HTTP_RE.test(url)) return { ok: false, sizeBytes: 0 };
    var reqHeaders = Object.assign({
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    }, extraHeaders || {});

    async function probe(method, headers) {
      var controller = typeof AbortController === "function" ? new AbortController() : null;
      var timerId;
      var timeoutPromise = new Promise(function (_, reject) {
        timerId = setTimeout(function () {
          if (controller) {
            try { controller.abort(); } catch (e) {}
          }
          reject(new Error("timeout"));
        }, timeoutMs || 5000);
      });
      try {
        var fetchOpts = { method: method, headers: headers };
        if (controller) fetchOpts.signal = controller.signal;
        var resp = await Promise.race([fetch(url, fetchOpts), timeoutPromise]);
        clearTimeout(timerId);
        var ctype = (resp.headers && resp.headers.get && resp.headers.get("content-type")) || "";
        var isManifest = __isManifestResponse(url, ctype);
        var ok = resp.ok || resp.status === 206;
        var sizeBytes = ok ? __extractContentLength(resp, method, url, ctype) : 0;
        if (method === "GET") __cancelBody(resp);
        if (ctype.toLowerCase().indexOf("text/html") >= 0) return { ok: false, retryGet: false, sizeBytes: 0, isManifest: isManifest };
        if (ok) {
          return { ok: true, retryGet: false, sizeBytes: sizeBytes, isManifest: isManifest };
        }
        return {
          ok: false,
          retryGet: method === "HEAD" && (resp.status === 405 || resp.status === 501 || resp.status === 400 || resp.status === 403),
          sizeBytes: 0,
          isManifest: isManifest
        };
      } catch (e) {
        clearTimeout(timerId);
        return { ok: false, retryGet: false, sizeBytes: 0, isManifest: false };
      }
    }

    var isPreSignedGet = __PRESIGNED_RE.test(url);
    if (!isPreSignedGet) {
      var headRes = await probe("HEAD", reqHeaders);
      if (headRes.ok) {
        if (needSize && !headRes.sizeBytes && !headRes.isManifest) {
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

    var seenUrls = {};
    var normalized = [];
    for (var i = 0; i < raw.length; i++) {
      var s = raw[i];
      if (!s || !s.url) continue;
      var cleanUrl = String(s.url).trim();
      if (!cleanUrl || (!__HTTP_RE.test(cleanUrl) && !__MAGNET_RE.test(cleanUrl))) continue;
      if (seenUrls[cleanUrl]) continue;
      seenUrls[cleanUrl] = true;

      var rank = __qualityRank(s.quality, s.title, s.name);
      if (!__isQualityAllowed(rank, settings)) continue;

      var qLabel = __qualityLabel(rank, s.quality);
      var lang = (s.language && String(s.language).trim()) ? s.language : __extractAudioLanguages(s.title, s.name);
      var sizeInfo = __extractSizeFromStream(s);
      normalized.push({
        stream: Object.assign({}, s, {
          url: cleanUrl,
          quality: qLabel,
          size: sizeInfo.sizeLabel,
          language: lang || undefined
        }),
        rank: rank,
        serverRank: __serverPriority(s.name, s.title),
        sizeBytes: sizeInfo.sizeBytes,
        origName: String(s.name || s.provider || "Stream")
      });
    }

    if (normalized.length === 0) return [];
    normalized.sort(__compareNormalized);

    if (settings.verifyLinks) {
      var probeCache = {};
      var checks = await __mapWithConcurrency(normalized, __VERIFY_CONCURRENCY, function (item) {
        var urlKey = item.stream.url;
        if (!probeCache[urlKey]) {
          probeCache[urlKey] = __verifyUrl(urlKey, item.stream.headers, 5000, item.sizeBytes <= 0);
        }
        return probeCache[urlKey];
      });
      var anySizeUpdated = false;
      normalized = normalized.filter(function (item, idx) {
        if (!checks[idx] || !checks[idx].ok) return false;
        if (item.sizeBytes <= 0 && checks[idx].sizeBytes > 0) {
          item.sizeBytes = checks[idx].sizeBytes;
          item.stream.size = __formatSizeBytes(checks[idx].sizeBytes);
          anySizeUpdated = true;
        }
        return true;
      });
      if (anySizeUpdated) normalized.sort(__compareNormalized);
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
      var cleanOrig = item.origName.replace(__RANK_PREFIX_RE, "");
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
