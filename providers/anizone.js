/**
 * anizone - Built from src/anizone/
 * Generated: 2026-06-05T21:04:20.318Z
 */
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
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

// src/anizone/index.js
var import_cheerio_without_node_native = __toESM(require("cheerio-without-node-native"));

// src/anizone/constants.js
var MAIN_URL = "https://anizone.to";
var HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36",
  "Referer": "https://anizone.to/"
};

// src/anizone/utils.js
function fetchText(_0) {
  return __async(this, arguments, function* (url, options = {}) {
    const finalUrl = url.startsWith("http") ? url : `${MAIN_URL}${url}`;
    try {
      const response = yield fetch(finalUrl, __spreadValues({
        headers: HEADERS
      }, options));
      if (!response.ok)
        return "";
      return yield response.text();
    } catch (e) {
      return "";
    }
  });
}
function getImdbId(tmdbId, mediaType) {
  return __async(this, null, function* () {
    try {
      const url = `https://api.themoviedb.org/3/${mediaType === "tv" ? "tv" : "movie"}/${tmdbId}/external_ids?api_key=1865f43a0549ca50d341dd9ab8b29f49`;
      const res = yield fetch(url, { headers: HEADERS });
      if (!res.ok)
        return null;
      const data = yield res.json();
      return data.imdb_id;
    } catch (e) {
      return null;
    }
  });
}
function resolveMapping(imdbId, season, episode) {
  return __async(this, null, function* () {
    try {
      const url = `https://id-mapping-api-malid.hf.space/api/resolve?id=${imdbId}&s=${season}&e=${episode}`;
      const res = yield fetch(url);
      if (!res.ok)
        return null;
      return yield res.json();
    } catch (e) {
      return null;
    }
  });
}
function getMalTitle(malId) {
  return __async(this, null, function* () {
    try {
      const res = yield fetch(`https://api.jikan.moe/v4/anime/${malId}`);
      if (!res.ok)
        return null;
      const data = yield res.json();
      return data.data.title;
    } catch (e) {
      return null;
    }
  });
}

// src/anizone/index.js
function extractCardInfo($, el) {
  const href = $(el).find('a[href*="/anime/"]').first().attr("href");
  if (!href)
    return null;
  const parts = href.split("/");
  const slug = parts[parts.length - 1] || parts[parts.length - 2];
  const xData = $(el).attr("x-data") || "";
  const defaultTitleMatch = xData.match(/window\.getTitle\(this\.anmTitles,\s*'([^']+)'\)/);
  const defaultTitle = defaultTitleMatch ? defaultTitleMatch[1] : "";
  const titles = /* @__PURE__ */ new Set();
  if (defaultTitle)
    titles.add(defaultTitle);
  const jsonMatch = xData.match(/JSON\.parse\('([^']+)'\)/);
  if (jsonMatch) {
    try {
      const jsonStr = jsonMatch[1].replace(/\\\\/g, "\\").replace(/\\u([0-9a-fA-F]{4})/g, (m, grp) => String.fromCharCode(parseInt(grp, 16))).replace(/\\'/g, "'");
      const parsed = JSON.parse(jsonStr);
      Object.values(parsed).forEach((t) => {
        if (t)
          titles.add(t);
      });
    } catch (e) {
    }
  }
  return {
    slug,
    titles: Array.from(titles)
  };
}
function normalize(str) {
  return str.toLowerCase().replace(/[^a-z0-9]/g, "").trim();
}
function getSeasonRegexes(season) {
  if (season === 1) {
    return {
      mustNot: [/season\s*[2-9]/i, /[\s\-][iI]{2,}/, /\s+[2-9]nd/i, /\s+[2-9]rd/i, /\s+[2-9]th/i, /\s+ii/i, /\s+iii/i, /\s+iv/i, /\s+v/i]
    };
  }
  const patterns = [];
  if (season === 2) {
    patterns.push(/season\s*2/i, /2nd\s*season/i, /[\s\-]ii\b/i, /\b2\b/);
  } else if (season === 3) {
    patterns.push(/season\s*3/i, /3rd\s*season/i, /[\s\-]iii\b/i, /\b3\b/);
  } else if (season === 4) {
    patterns.push(/season\s*4/i, /4th\s*season/i, /[\s\-]iv\b/i, /\b4\b/);
  } else {
    patterns.push(new RegExp(`season\\s*${season}`, "i"), new RegExp(`\\b${season}\\b`));
  }
  return { must: patterns };
}
function matchCard(cards, jikanTitle, baseTitle, season) {
  const normalizedJikan = normalize(jikanTitle);
  const normalizedJikanNoSub = normalize(jikanTitle.split(":")[0]);
  const normalizedBase = normalize(baseTitle);
  for (const card of cards) {
    for (const title of card.titles) {
      const normTitle = normalize(title);
      const normTitleNoSub = normalize(title.split(":")[0]);
      if (normTitle === normalizedJikan || normTitleNoSub === normalizedJikanNoSub) {
        return card.slug;
      }
    }
  }
  const seasonRules = getSeasonRegexes(season);
  for (const card of cards) {
    let matchesBase = false;
    for (const title of card.titles) {
      if (normalize(title).includes(normalizedBase)) {
        matchesBase = true;
        break;
      }
    }
    if (!matchesBase)
      continue;
    let seasonMatches = false;
    if (season === 1) {
      let hasOtherSeason = false;
      for (const title of card.titles) {
        if (seasonRules.mustNot.some((regex) => regex.test(title))) {
          hasOtherSeason = true;
          break;
        }
      }
      if (!hasOtherSeason)
        seasonMatches = true;
    } else {
      for (const title of card.titles) {
        if (seasonRules.must.some((regex) => regex.test(title))) {
          seasonMatches = true;
          break;
        }
      }
    }
    if (seasonMatches)
      return card.slug;
  }
  return null;
}
function matchMovieCard(cards, targetTitle) {
  const normTarget = normalize(targetTitle);
  for (const card of cards) {
    for (const title of card.titles) {
      if (normalize(title) === normTarget)
        return card.slug;
    }
  }
  for (const card of cards) {
    for (const title of card.titles) {
      if (normalize(title).includes(normTarget) || normTarget.includes(normalize(title)))
        return card.slug;
    }
  }
  return cards[0].slug;
}
function getStreams(tmdbId, mediaType, season, episode) {
  return __async(this, null, function* () {
    try {
      let animeTitle = "";
      let mappedEp = episode;
      let mapping = null;
      if (mediaType === "tv") {
        const imdbId = yield getImdbId(tmdbId, mediaType);
        if (!imdbId)
          return [];
        mapping = yield resolveMapping(imdbId, season, episode);
        if (!mapping || !mapping.mal_id)
          return [];
        mappedEp = mapping.mal_episode || episode;
        animeTitle = yield getMalTitle(mapping.mal_id);
      } else {
        const tmdbUrl = `https://api.themoviedb.org/3/movie/${tmdbId}?api_key=1865f43a0549ca50d341dd9ab8b29f49`;
        const tmdbRes = yield fetch(tmdbUrl);
        const tmdbData = yield tmdbRes.json();
        animeTitle = tmdbData.title || tmdbData.original_title;
        mappedEp = 1;
      }
      if (!animeTitle)
        return [];
      let searchQuery = animeTitle;
      if (mediaType === "tv" && mapping) {
        searchQuery = mapping.anime_title || animeTitle.split(":")[0].trim();
      } else {
        searchQuery = animeTitle.split(":")[0].trim();
      }
      const searchUrl = `/anime?search=${encodeURIComponent(searchQuery)}`;
      const searchHtml = yield fetchText(searchUrl);
      if (!searchHtml)
        return [];
      const $search = import_cheerio_without_node_native.default.load(searchHtml);
      const cards = [];
      $search('[x-data*="anmTitles"]').each((i, el) => {
        const info = extractCardInfo($search, el);
        if (info)
          cards.push(info);
      });
      let animeSlug = null;
      if (cards.length > 0) {
        if (mediaType === "tv") {
          animeSlug = matchCard(cards, animeTitle, mapping && mapping.anime_title || animeTitle, season);
        } else {
          animeSlug = matchMovieCard(cards, animeTitle);
        }
      }
      if (!animeSlug) {
        $search("main a").each((i, el) => {
          const href = $search(el).attr("href");
          if (href && (href.startsWith("https://anizone.to/anime/") || href.startsWith("/anime/")) && !animeSlug) {
            const parts = href.split("/");
            animeSlug = parts[parts.length - 1] || parts[parts.length - 2];
          }
        });
      }
      if (!animeSlug)
        return [];
      const episodeUrl = `/anime/${animeSlug}/${mappedEp}`;
      const episodeHtml = yield fetchText(episodeUrl);
      if (!episodeHtml)
        return [];
      const streams = [];
      const $epPage = import_cheerio_without_node_native.default.load(episodeHtml);
      let masterUrl = $epPage("media-player").attr("src");
      if (!masterUrl) {
        const matches = episodeHtml.match(/https:\/\/[^"']+\/master\.m3u8/);
        if (matches) {
          masterUrl = matches[0];
        }
      }
      const subtitles = [];
      $epPage("track").each((i, el) => {
        const src = $epPage(el).attr("src");
        const kind = $epPage(el).attr("kind");
        if (src && (kind === "subtitles" || kind === "captions" || src.endsWith(".ass") || src.endsWith(".vtt"))) {
          subtitles.push({
            url: src,
            name: $epPage(el).attr("label") || "English",
            language: $epPage(el).attr("srclang") || "en"
          });
        }
      });
      let format = "Sub";
      $epPage("button").each((i, el) => {
        const text = $epPage(el).text();
        if (text.includes("Audio:")) {
          const hasJapanese = text.includes("Japanese");
          const hasEnglish = text.includes("English");
          if (hasEnglish && !hasJapanese)
            format = "Dub";
          else if (hasEnglish && hasJapanese)
            format = "Sub & Dub";
        }
      });
      if (format === "Sub") {
        $epPage('button[wire\\:click^="setVideo"]').each((i, el) => {
          const btnText = $epPage(el).text();
          const hasJapanese = btnText.includes("Japanese");
          const hasEnglish = btnText.includes("English");
          if (hasEnglish && !hasJapanese)
            format = "Dub";
          else if (hasEnglish && hasJapanese)
            format = "Sub & Dub";
        });
      }
      if (masterUrl) {
        streams.push({
          name: "AniZone",
          title: `${animeTitle} - Episode ${mappedEp} [${format}]`,
          url: masterUrl,
          quality: "Multi",
          headers: HEADERS,
          subtitles
        });
      }
      return streams;
    } catch (error) {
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
