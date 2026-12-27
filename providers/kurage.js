/**
 * kurage - Built from src/kurage/
 * Generated: 2026-06-02T14:17:12.167Z
 */
var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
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

// src/kurage/constants.js
var KURAGE_BASE = "https://kurage.live";
var TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
var ANILIST_URL = "https://graphql.anilist.co";
var ARM_BASE = "https://arm.haglund.dev/api/v2";
var CINEMETA_URL = "https://v3-cinemeta.strem.io/meta";
var DEFAULT_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept": "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  "Origin": KURAGE_BASE,
  "Referer": KURAGE_BASE + "/"
};

// src/kurage/utils.js
function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const fetchOptions = controller ? __spreadProps(__spreadValues({}, options), { signal: controller.signal }) : options;
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      if (controller) {
        try { controller.abort(); } catch (e) {}
      }
      reject(new Error(`Timeout after ${timeoutMs}ms`));
    }, timeoutMs);
  });
  return Promise.race([fetch(url, fetchOptions), timeoutPromise]).then(
    (res) => { clearTimeout(timerId); return res; },
    (err) => { clearTimeout(timerId); throw err; }
  );
}
function fetchText(_0) {
  return __async(this, arguments, function* (url, options = {}) {
    const response = yield fetchWithTimeout(url, __spreadProps(__spreadValues({}, options), {
      headers: __spreadValues(__spreadValues({}, DEFAULT_HEADERS), options.headers || {})
    }), options.timeout || 10000);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${url}`);
    }
    return yield response.text();
  });
}
function fetchJson(_0) {
  return __async(this, arguments, function* (url, options = {}) {
    const text = yield fetchText(url, options);
    return JSON.parse(text);
  });
}
function getSyncInfo(id, mediaType, season, episode) {
  return __async(this, null, function* () {
    const getCinemetaInfo = (imdbId2) => __async(this, null, function* () {
      const type = mediaType === "movie" ? "movie" : "series";
      const url = `${CINEMETA_URL}/${type}/${imdbId2}.json`;
      try {
        const data = yield fetchJson(url);
        const meta = data.meta;
        if (!meta)
          throw new Error("No Cinemata metadata");
        if (mediaType === "movie")
          return { date: meta.released ? meta.released.split("T")[0] : null, title: meta.name, dayIndex: 1 };
        const videos = meta.videos || [];
        const target = videos.find((v) => v.season == season && v.episode == episode);
        if (!target || !target.released)
          return { date: null, title: null, dayIndex: 1 };
        const targetDate = target.released.split("T")[0];
        const dayIndex = videos.filter((v) => v.season == season && v.released && v.released.split("T")[0] === targetDate && parseInt(v.episode) < parseInt(episode)).length + 1;
        return { date: targetDate, title: target.name || null, dayIndex };
      } catch (e) {
        return { date: null, title: null, dayIndex: 1 };
      }
    });
    const tmdbBase = `https://api.themoviedb.org/3/${mediaType === "movie" ? "movie" : "tv"}/${id}`;
    const [details, base] = yield Promise.all([
      fetchJson(tmdbBase + (mediaType === "movie" ? "" : "/external_ids") + `?api_key=${TMDB_API_KEY}`),
      fetchJson(tmdbBase + `?api_key=${TMDB_API_KEY}`)
    ]);
    let imdbId = details.imdb_id || null;
    const title = base.name || base.title || null;
    if (!imdbId) {
      try {
        const armData = yield fetchJson(`${ARM_BASE}/themoviedb?id=${id}`);
        imdbId = Array.isArray(armData) && armData.length > 0 ? armData[0].imdb : null;
      } catch (e) {
      }
    }
    if (!imdbId)
      throw new Error(`No IMDb ID found for TMDB ${id}`);
    const cMeta = yield getCinemetaInfo(imdbId);
    let finalDate = cMeta.date;
    if (mediaType === "movie" && base.release_date)
      finalDate = base.release_date;
    if (!finalDate)
      throw new Error(`Could not find release date for ID ${imdbId}`);
    return {
      imdbId,
      tmdbId: id,
      releaseDate: finalDate,
      title,
      episodeTitle: cMeta.title,
      dayIndex: cMeta.dayIndex,
      episode
    };
  });
}
function resolveAnilistId(syncInfo) {
  return __async(this, null, function* () {
    var _a, _b;
    const { releaseDate, title, episode, episodeTitle, dayIndex } = syncInfo;
    if (!releaseDate || !/^\d{4}-\d{2}-\d{2}/.test(releaseDate))
      return null;
    const query = "query($search:String){Page(perPage:20){media(search:$search,type:ANIME){id type format title{romaji english}startDate{year month day}endDate{year month day}episodes streamingEpisodes{title}}}}";
    try {
      const json = yield fetchJson(ANILIST_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables: { search: title } })
      });
      const candidates = ((_b = (_a = json.data) == null ? void 0 : _a.Page) == null ? void 0 : _b.media) || [];
      if (candidates.length === 0)
        return null;
      const targetDate = new Date(releaseDate);
      for (const anime of candidates) {
        const s = anime.startDate;
        const startStr = s.year && s.month && s.day ? `${s.year}-${String(s.month).padStart(2, "0")}-${String(s.day).padStart(2, "0")}` : null;
        if (!startStr)
          continue;
        const startDate = new Date(startStr);
        const diffDays = Math.ceil(Math.abs(targetDate.getTime() - startDate.getTime()) / (1e3 * 60 * 60 * 24));
        let isMatch = false;
        if (anime.format === "MOVIE" || anime.format === "SPECIAL" || anime.episodes === 1) {
          if (diffDays <= 2)
            isMatch = true;
        } else {
          const startLimit = new Date(startDate);
          startLimit.setDate(startLimit.getDate() - 2);
          if (targetDate >= startLimit) {
            if (anime.endDate && anime.endDate.year) {
              const endDate = new Date(anime.endDate.year, (anime.endDate.month || 12) - 1, anime.endDate.day || 31);
              endDate.setDate(endDate.getDate() + 2);
              if (targetDate <= endDate)
                isMatch = true;
            } else {
              isMatch = true;
            }
          }
        }
        if (isMatch) {
          const isTV = anime.format !== "MOVIE" && anime.format !== "SPECIAL" && anime.episodes !== 1;
          let episodeNum = isTV && episode ? episode : dayIndex || 1;
          const episodes = anime.streamingEpisodes || [];
          if (episodes.length > 1 && episodeTitle) {
            const cleanTarget = episodeTitle.toLowerCase().replace(/[^a-z0-9]/g, "");
            for (let j = 0; j < episodes.length; j++) {
              const cleanAl = (episodes[j].title || "").toLowerCase().replace(/[^a-z0-9]/g, "");
              if (cleanAl && (cleanAl.indexOf(cleanTarget) !== -1 || cleanTarget.indexOf(cleanAl) !== -1)) {
                episodeNum = j + 1;
                break;
              }
            }
          }
          return { alId: anime.id, episode: episodeNum };
        }
      }
    } catch (e) {
    }
    return null;
  });
}

// src/kurage/index.js
function getStreams(tmdbId, mediaType, season, episode) {
  return __async(this, null, function* () {
    try {
      const syncInfo = yield getSyncInfo(tmdbId, mediaType, season, episode);
      const resolved = yield resolveAnilistId(syncInfo);
      if (!resolved || !resolved.alId) {
        console.log(`[Kurage] Could not resolve AniList ID for TMDB ${tmdbId}`);
        return [];
      }
      const { alId, episode: alEp } = resolved;
      console.log(`[Kurage] Resolved to AniList ID: ${alId}, Episode: ${alEp}`);
      const input = {
        "0": { "json": { "id": alId } },
        "1": { "json": { "animeId": alId, "episode": alEp, "language": "sub" } },
        "2": { "json": { "animeId": alId, "episode": alEp, "language": "dub" } }
      };
      const url = `${KURAGE_BASE}/api/trpc/catalog.anilistInfo,episodes.source,episodes.source?batch=1&input=${encodeURIComponent(JSON.stringify(input))}`;
      const data = yield fetchJson(url, {
        headers: {
          "trpc-accept": "application/json",
          "x-trpc-source": "nextjs-react"
        }
      });
      const allStreams = [];
      if (!Array.isArray(data)) {
        return allStreams;
      }
      data.forEach((r) => {
        var _a, _b, _c;
        const servers = ((_c = (_b = (_a = r == null ? void 0 : r.result) == null ? void 0 : _a.data) == null ? void 0 : _b.json) == null ? void 0 : _c.servers) || [];
        if (!Array.isArray(servers)) return;
        servers.forEach((server) => {
          if (!server || !server.url) return;
          const url2 = server.url.startsWith("/") ? `${KURAGE_BASE}${server.url}` : server.url;
          let extraHeaders = {};
          try {
            const urlObj = new URL(url2);
            const headersParam = urlObj.searchParams.get("headers");
            if (headersParam) {
              extraHeaders = JSON.parse(atob(headersParam));
            }
          } catch (e) {
          }
          const lang = (server.language || "sub").toUpperCase();
          allStreams.push({
            name: `[${lang}] Kurage - ${server.label}`,
            title: `${syncInfo.title} - ${alEp}`,
            url: url2,
            quality: "Auto",
            headers: __spreadValues(__spreadValues({}, DEFAULT_HEADERS), extraHeaders),
            provider: "kurage",
            type: server.sourceType || "mp4"
          });
        });
      });
      return allStreams;
    } catch (e) {
      console.error(`[Kurage] Error: ${e.message}`);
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
