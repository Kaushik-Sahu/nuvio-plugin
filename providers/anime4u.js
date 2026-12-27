/**
 * Anime4U (Custom) - Nuvio Plugin
 *
 * Built from Anime4U (anime4u.site / a4u.hublinks.space) flow:
 *  1. Searches the open WordPress REST API on a4u.hublinks.space (movies + multi-season anime series).
 *  2. Extracts per-quality / per-episode links directly from /redirect/?id=... (`var dest = ...`) without ads or countdowns.
 *  3. Resolves FilePress JSON API (/api/file/get, /api/file/downlaod, /api/file/downlaod2) for gpixelFastDownload & indexDownlaod streams.
 *  4. Resolves HubCloud (FSLv2 / 10Gbps multi-hop redirects / Direct R2 / Watch Online / ZipDisk) and Pixeldrain mirrors.
 *  5. Supports quality filters, link verification (including pre-signed R2 GET Range), audio language tags, best-first sorting, and top-N capping.
 */

const cheerio = require("cheerio-without-node-native");

const TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const DEFAULT_HUBLINKS_URL = "https://a4u.hublinks.space";
const DEFAULT_FILEPRESS_URL = "https://new5.filepress.lat";

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9"
};

const LANG_CODE_MAP = {
  hi: "Hindi", hin: "Hindi",
  en: "English", eng: "English",
  ja: "Japanese", jpn: "Japanese",
  ta: "Tamil", tam: "Tamil",
  te: "Telugu", tel: "Telugu",
  ml: "Malayalam", mal: "Malayalam",
  kn: "Kannada", kan: "Kannada",
  bn: "Bengali", ben: "Bengali",
  mr: "Marathi", pa: "Punjabi",
  ko: "Korean", kor: "Korean",
  es: "Spanish", fr: "French", de: "German", ar: "Arabic"
};

function getPluginSettings() {
  const raw = (typeof globalThis !== "undefined" && globalThis.SCRAPER_SETTINGS) || {};
  const maxPerRaw = raw.maxPerQuality !== undefined ? String(raw.maxPerQuality).trim().toLowerCase() : "2";
  let maxPerQuality = 2;
  if (maxPerRaw === "all" || maxPerRaw === "0") {
    maxPerQuality = 0;
  } else if (maxPerRaw !== "") {
    const parsed = parseInt(maxPerRaw, 10);
    if (!isNaN(parsed) && parsed > 0) maxPerQuality = parsed;
  }
  const cleanDomain = (v, fallback) => {
    const s = typeof v === "string" ? v.trim().replace(/\/+$/, "") : "";
    if (!s) return fallback;
    return /^https?:\/\//i.test(s) ? s : `https://${s}`;
  };
  return {
    q2160: raw.q2160 !== false,
    q1080: raw.q1080 !== false,
    q720: raw.q720 !== false,
    q480: raw.q480 !== false,
    verifyLinks: raw.verifyLinks !== false,
    limitFileSize: raw.limitFileSize !== false,
    maxPerQuality,
    hublinksUrl: cleanDomain(raw.customHublinksDomain, DEFAULT_HUBLINKS_URL),
    filepressUrl: cleanDomain(raw.customFilePressDomain, DEFAULT_FILEPRESS_URL)
  };
}

async function onSettings() {
  return [
    { type: "header", label: "Quality Preferences" },
    { type: "toggle", key: "q2160", label: "Show 4K (2160p) Links", defaultValue: true },
    { type: "toggle", key: "q1080", label: "Show 1080p Links", defaultValue: true },
    { type: "toggle", key: "q720", label: "Show 720p Links", defaultValue: true },
    { type: "toggle", key: "q480", label: "Show 480p Links", defaultValue: true },
    { type: "header", label: "Result Filtering" },
    {
      type: "toggle",
      key: "verifyLinks",
      label: "Verify Links Before Showing (Hide Dead Links)",
      defaultValue: true
    },
    {
      type: "toggle",
      key: "limitFileSize",
      label: "Prefer 700MB - 3GB Files",
      defaultValue: true
    },
    {
      type: "select",
      key: "maxPerQuality",
      label: "Max Links Per Quality",
      defaultValue: "2",
      options: [
        { label: "Top 1 per quality", value: "1" },
        { label: "Top 2 per quality (Recommended)", value: "2" },
        { label: "Top 3 per quality", value: "3" },
        { label: "Top 5 per quality", value: "5" },
        { label: "All working links", value: "all" }
      ]
    },
    { type: "header", label: "Domain Overrides (Optional)" },
    {
      type: "text",
      key: "customHublinksDomain",
      label: "Custom Hublinks Domain",
      defaultValue: "",
      placeholder: DEFAULT_HUBLINKS_URL
    },
    {
      type: "text",
      key: "customFilePressDomain",
      label: "Custom FilePress Mirror",
      defaultValue: "",
      placeholder: DEFAULT_FILEPRESS_URL
    }
  ];
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const fetchOptions = controller ? { ...options, signal: controller.signal } : options;
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      if (controller) {
        try { controller.abort(); } catch (e) {}
      }
      reject(new Error(`Timeout after ${timeoutMs}ms`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([fetch(url, fetchOptions), timeoutPromise]);
  } finally {
    clearTimeout(timerId);
  }
}

function safeAtob(str) {
  try {
    let clean = String(str || "").trim().replace(/-/g, "+").replace(/_/g, "/");
    while (clean.length % 4 !== 0) clean += "=";
    return atob(clean);
  } catch (e) {
    return "";
  }
}

function decodeHtmlEntities(str) {
  return String(str || "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripTags(html) {
  return decodeHtmlEntities(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function normalizeText(s) {
  return decodeHtmlEntities(s || "")
    .toLowerCase()
    .replace(/\{anime4u\}/g, " ")
    .replace(/[-_:'’!?,./\u2013\u2014]+/g, "")
    .replace(/\b(the|a|an|movie|film|anime)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeWords(s) {
  const spaced = decodeHtmlEntities(s || "")
    .toLowerCase()
    .replace(/\{anime4u\}/g, " ")
    .replace(/(\w)-(\w)/g, "$1$2")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(the|a|an)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return spaced ? spaced.split(" ").filter(Boolean) : [];
}

function parseQualityNumber(text, fallback = 1080) {
  const s = String(text || "");
  if (/\b(2160p?|4k)\b/i.test(s)) return 2160;
  if (/\b1440p?\b/i.test(s)) return 1440;
  if (/\b1080p?\b/i.test(s)) return 1080;
  if (/\b720p?\b/i.test(s)) return 720;
  if (/\b480p?\b/i.test(s)) return 480;
  if (/\b360p?\b/i.test(s)) return 360;
  return fallback;
}

function formatQualityLabel(num) {
  if (num >= 2160) return "4K";
  if (num >= 1440) return "2K";
  if (num >= 1080) return "1080p";
  if (num >= 720) return "720p";
  if (num >= 480) return "480p";
  if (num > 0) return `${num}p`;
  return "Auto";
}

function isQualityAllowed(num, settings) {
  if (!settings) return true;
  if (num >= 2160) return settings.q2160;
  if (num >= 1080) return settings.q1080;
  if (num >= 720) return settings.q720;
  if (num >= 480) return settings.q480;
  return true;
}

function parseSizeToBytes(sizeVal) {
  if (typeof sizeVal === "number") return sizeVal;
  if (/^\d+$/.test(String(sizeVal || "").trim())) return parseInt(String(sizeVal).trim(), 10);
  const m = String(sizeVal || "").match(/([\d.]+)\s*(TB|GB|MB|KB)/i);
  if (!m) return 0;
  const mult = { TB: 1024 ** 4, GB: 1024 ** 3, MB: 1024 ** 2, KB: 1024 };
  return parseFloat(m[1]) * (mult[m[2].toUpperCase()] || 0);
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return undefined;
  const k = 1024;
  if (bytes >= k ** 4) return `${parseFloat((bytes / (k ** 4)).toFixed(2))} TB`;
  if (bytes >= k ** 3) return `${parseFloat((bytes / (k ** 3)).toFixed(2))} GB`;
  if (bytes >= k ** 2) return `${parseFloat((bytes / (k ** 2)).toFixed(1))} MB`;
  if (bytes >= k) return `${parseFloat((bytes / k).toFixed(1))} KB`;
  return `${bytes} B`;
}

function extractAudioLanguages(...inputs) {
  const langPatterns = [
    { label: "Hindi", regex: /\b(hindi|hin)\b/i },
    { label: "English", regex: /\b(english|eng)\b/i },
    { label: "Japanese", regex: /\b(japanese|jap|jpn)\b/i },
    { label: "Tamil", regex: /\b(tamil|tam)\b/i },
    { label: "Telugu", regex: /\b(telugu|tel)\b/i },
    { label: "Malayalam", regex: /\b(malayalam|mal)\b/i },
    { label: "Kannada", regex: /\b(kannada|kan)\b/i },
    { label: "Bengali", regex: /\b(bengali|bangla)\b/i },
    { label: "Marathi", regex: /\bmarathi\b/i },
    { label: "Punjabi", regex: /\bpunjabi\b/i },
    { label: "Korean", regex: /\b(korean|kor)\b/i },
    { label: "Spanish", regex: /\b(spanish|spa)\b/i },
    { label: "French", regex: /\b(french|fre|fra)\b/i },
    { label: "German", regex: /\b(german|ger|deu)\b/i }
  ];

  for (const raw of inputs) {
    const text = String(raw || "");
    if (!text) continue;
    const found = [];
    for (const p of langPatterns) {
      if (p.regex.test(text) && !found.includes(p.label)) found.push(p.label);
    }
    if (found.length > 0) return found.join(" + ");
    if (/\bmulti[\s.-]?audio\b/i.test(text)) return "Multi Audio";
    if (/\bdual[\s.-]?audio\b/i.test(text)) return "Dual Audio";
  }
  return undefined;
}

const MIN_SIZE_BYTES = 700 * 1024 * 1024;
const MAX_SIZE_BYTES = 3 * 1024 * 1024 * 1024;
const VERIFY_CONCURRENCY = 5;
const MANIFEST_URL_RE = /\.(?:m3u8|mpd)(?:\?|$)/i;
const CONTENT_RANGE_TOTAL_RE = /\/(\d+)\s*$/;
const HTTP_URL_RE = /^https?:\/\//i;
const PRESIGNED_GET_RE = /X-Amz-Signature=|r2\.cloudflarestorage\.com/i;

function isManifestResponse(url, ctype) {
  const lower = String(ctype || "").toLowerCase();
  return MANIFEST_URL_RE.test(url) || lower.includes("mpegurl") || lower.includes("dash+xml");
}

function cancelResponseBody(resp) {
  if (resp && resp.body && typeof resp.body.cancel === "function") {
    try { resp.body.cancel(); } catch (e) {}
  }
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(limit > 0 ? limit : 1, items.length);
  async function runWorker() {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await worker(items[idx], idx);
    }
  }
  const pool = [];
  for (let i = 0; i < workerCount; i++) pool.push(runWorker());
  await Promise.all(pool);
  return results;
}

function extractContentLength(resp, method, url, ctype) {
  if (isManifestResponse(url, ctype)) return 0;
  const cRange = resp.headers && resp.headers.get && resp.headers.get("content-range");
  if (cRange) {
    const rm = String(cRange).match(CONTENT_RANGE_TOTAL_RE);
    if (rm) {
      const total = parseInt(rm[1], 10);
      if (!isNaN(total) && total >= 1048576) return total;
    }
  }
  if (method === "HEAD" || resp.status === 200) {
    const cLen = resp.headers && resp.headers.get && resp.headers.get("content-length");
    if (cLen) {
      const len = parseInt(cLen, 10);
      if (!isNaN(len) && len >= 1048576) return len;
    }
  }
  return 0;
}

async function verifyStreamUrl(url, extraHeaders = {}, timeoutMs = 5000, needSize = false) {
  if (!url || !HTTP_URL_RE.test(url)) return { ok: false, sizeBytes: 0 };
  const reqHeaders = {
    "User-Agent": HEADERS["User-Agent"],
    ...extraHeaders
  };

  async function probe(method, headers) {
    try {
      const resp = await fetchWithTimeout(url, { method, headers }, timeoutMs);
      const ctype = ((resp.headers && resp.headers.get && resp.headers.get("content-type")) || "").toLowerCase();
      const isManifest = isManifestResponse(url, ctype);
      const ok = resp.ok || resp.status === 206;
      const sizeBytes = ok ? extractContentLength(resp, method, url, ctype) : 0;
      if (method === "GET") cancelResponseBody(resp);
      if (ctype.includes("text/html")) return { ok: false, retryGet: false, sizeBytes: 0, isManifest };
      if (ok) {
        return { ok: true, retryGet: false, sizeBytes, isManifest };
      }
      return {
        ok: false,
        retryGet: method === "HEAD" && (resp.status === 400 || resp.status === 403 || resp.status === 405 || resp.status === 501),
        sizeBytes: 0,
        isManifest
      };
    } catch (e) {
      return { ok: false, retryGet: false, sizeBytes: 0, isManifest: false };
    }
  }

  const isPreSignedGet = PRESIGNED_GET_RE.test(url);
  if (!isPreSignedGet) {
    const headRes = await probe("HEAD", reqHeaders);
    if (headRes.ok) {
      if (needSize && !headRes.sizeBytes && !headRes.isManifest) {
        const rangeFill = await probe("GET", { ...reqHeaders, Range: "bytes=0-1" });
        return { ok: true, sizeBytes: rangeFill.sizeBytes || 0 };
      }
      return { ok: true, sizeBytes: headRes.sizeBytes || 0 };
    }
    if (!headRes.retryGet) return { ok: false, sizeBytes: 0 };
  }
  const getRes = await probe("GET", { ...reqHeaders, Range: "bytes=0-1" });
  return { ok: getRes.ok, sizeBytes: getRes.sizeBytes || 0 };
}

function filterSizeRangeByResolution(items) {
  const hasInRange = {};
  for (const s of items) {
    const b = s.size || 0;
    if (b > MIN_SIZE_BYTES && b < MAX_SIZE_BYTES) {
      hasInRange[String(s.quality || 0)] = true;
    }
  }
  return items.filter((s) => {
    const key = String(s.quality || 0);
    if (!hasInRange[key]) return true;
    const b = s.size || 0;
    return b > MIN_SIZE_BYTES && b < MAX_SIZE_BYTES;
  });
}

async function getTMDBDetails(tmdbId, mediaType) {
  const endpoint = mediaType === "tv" || mediaType === "series" ? "tv" : "movie";
  const url = `${TMDB_BASE_URL}/${endpoint}/${tmdbId}?api_key=${TMDB_API_KEY}&append_to_response=external_ids,alternative_titles`;
  let resp;
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      resp = await fetchWithTimeout(url, { headers: { Accept: "application/json", "User-Agent": HEADERS["User-Agent"] } }, 10000);
      break;
    } catch (e) {
      lastErr = e;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 300));
    }
  }
  if (!resp) throw lastErr || new Error("TMDB fetch failed");
  if (!resp.ok) throw new Error(`TMDB error: ${resp.status}`);
  const data = await resp.json();
  const isTv = endpoint === "tv";
  const title = isTv ? (data.name || data.original_name) : (data.title || data.original_title);
  const originalTitle = isTv ? data.original_name : data.original_title;
  const releaseDate = isTv ? data.first_air_date : data.release_date;
  const year = releaseDate ? parseInt(releaseDate.split("-")[0], 10) : null;
  const altList = isTv
    ? ((data.alternative_titles && data.alternative_titles.results) || []).map((t) => t.title)
    : ((data.alternative_titles && data.alternative_titles.titles) || []).map((t) => t.title);
  return {
    title,
    originalTitle,
    altTitles: altList.filter(Boolean),
    year,
    imdbId: (data.external_ids && data.external_ids.imdb_id) || null
  };
}

function buildSearchQueries(tmdb) {
  const rawSet = new Set();
  const add = (q) => {
    const s = String(q || "").trim();
    if (s.length >= 3) rawSet.add(s);
  };

  const title = tmdb.title || "";
  add(title);
  if (title.includes(":")) {
    const [prefix, rest] = title.split(":");
    add(prefix);
    if (rest) {
      const cleanedRest = rest.replace(/^[^a-zA-Z0-9]+/, "").trim();
      const restWords = cleanedRest.split(/\s+/).filter((w) => w.length > 3);
      if (restWords.length >= 2) add(restWords.slice(-2).join(" "));
      else if (restWords[0]) add(restWords[0]);
    }
  }
  if (/^crayon\s+/i.test(title)) {
    add(title.replace(/^crayon\s+/i, ""));
  }
  const stripped = title.replace(/^(the|a|an)\s+/i, "").replace(/[:\-–—!]+/g, " ").replace(/\s+/g, " ").trim();
  add(stripped);
  const words = stripped.split(/\s+/).filter((w) => w.length > 2);
  if (words.length >= 2) add(`${words[0]} ${words[1]}`);
  if (tmdb.originalTitle && /^[a-zA-Z0-9\s:.'-]+$/.test(tmdb.originalTitle)) {
    add(tmdb.originalTitle);
  }
  for (const alt of tmdb.altTitles || []) {
    if (/^[a-zA-Z0-9\s:.'-]+$/.test(alt) && alt.length <= 45) {
      add(alt);
      if (rawSet.size >= 7) break;
    }
  }
  return Array.from(rawSet);
}

function scorePost(post, tmdb, mediaType, seasonNum) {
  const rawTitle = decodeHtmlEntities((post.title && post.title.rendered) || "");
  if (!rawTitle) return -1;
  const cleanPostTitle = rawTitle
    .replace(/^\{Anime4U\}\s*/i, "")
    .replace(/\(\s*(?:19|20)\d{2}\s*\).*$/, "")
    .replace(/\b(?:Hindi Dubbed|Multi Audio|Sony YaY|Crunchyroll|Anime Movie|Japanese with).*$/i, "")
    .trim();

  const candidateTitleList = [tmdb.title, tmdb.originalTitle, ...(tmdb.altTitles || []).slice(0, 4)].filter(Boolean);
  let bestTitleScore = 0;

  const postWords = normalizeWords(cleanPostTitle || rawTitle);
  const fullPostWords = normalizeWords(rawTitle);
  const postCompact = normalizeText(cleanPostTitle || rawTitle);

  for (const ref of candidateTitleList) {
    const refWords = normalizeWords(ref);
    const refCompact = normalizeText(ref);
    if (refWords.length === 0) continue;

    let s = 0;
    if (postCompact === refCompact) s += 1.2;
    else if (postCompact.includes(refCompact) || refCompact.includes(postCompact)) s += 0.7;

    const matched = refWords.filter((w) => postWords.includes(w) || fullPostWords.includes(w)).length;
    const coverage = matched / refWords.length;
    s += coverage * 0.9;

    const extra = postWords.filter((w) => !refWords.includes(w) && !/^(season|s\d+|movie|\d+)$/i.test(w)).length;
    s -= extra * 0.08;

    if (s > bestTitleScore) bestTitleScore = s;
  }

  let total = bestTitleScore;

  // Movie vs TV checks
  const isTvMedia = mediaType === "tv" || mediaType === "series";
  const postSeasonMatch = rawTitle.match(/\b(?:season|s)\s*0*(\d+)\b/i);
  const isSeriesPost = Boolean(postSeasonMatch) || /\bepisodes?\b/i.test(rawTitle);

  if (!isTvMedia && isSeriesPost) total -= 0.9;
  if (isTvMedia) {
    if (postSeasonMatch) {
      const foundSeason = parseInt(postSeasonMatch[1], 10);
      if (seasonNum && foundSeason === Number(seasonNum)) total += 0.65;
      else if (seasonNum && foundSeason !== Number(seasonNum)) total -= 1.2;
    } else if (seasonNum && Number(seasonNum) === 1 && !/\bmovie\b/i.test(rawTitle)) {
      total += 0.15;
    }
    if (/\bmovie\b/i.test(rawTitle)) total -= 0.7;
  }

  // Year match
  const ym = rawTitle.match(/\b(19\d{2}|20\d{2})\b/);
  if (tmdb.year && ym && !isTvMedia) {
    const diff = Math.abs(parseInt(ym[1], 10) - tmdb.year);
    if (diff === 0) total += 0.45;
    else if (diff === 1) total += 0.2;
    else total -= 0.7;
  }

  // Strongly prefer HD / Multi Audio releases over CamRip / HDTS / Telesync
  if (/\b(?:camrip|hdts|tsrip|telesync|hdcam)\b/i.test(rawTitle) && !/\b(?:camrip|hdts|tsrip|telesync|hdcam)\b/i.test(tmdb.title || "")) {
    total -= 0.9;
  } else if (/\b(?:multi\s*audio|hindi\s*dubbed)\b/i.test(rawTitle)) {
    total += 0.15;
  }

  return total;
}

async function resolveRedirectDest(href, baseHublinksUrl) {
  try {
    const fullUrl = href.startsWith("http")
      ? href
      : `${baseHublinksUrl}${href.startsWith("/") ? "" : "/"}${href}`;
    if (!fullUrl.includes("/redirect/?id=")) return fullUrl;
    const resp = await fetchWithTimeout(fullUrl, { headers: { ...HEADERS, Referer: `${baseHublinksUrl}/` } }, 10000);
    const html = await resp.text();
    const destMatch =
      html.match(/var\s+dest\s*=\s*["']([^"']+)["']/) ||
      html.match(/dest\s*=\s*["']([^"']+)["']/) ||
      html.match(/<a[^>]*id=["']btn["'][^>]*href=["']([^"']+)["']/i);
    return destMatch && destMatch[1] ? destMatch[1].trim() : null;
  } catch (e) {
    return null;
  }
}

async function extractFilePress(url, postQuality, postLang, settings) {
  const streams = [];
  try {
    let origin = settings.filepressUrl;
    let fileId = "";
    const idMatch = url.match(/\/file\/([^/?#]+)/i);
    if (!idMatch) return [];
    fileId = idMatch[1];

    // If URL is already on a non-filebee FilePress domain, use its origin directly; otherwise use configured working mirror
    try {
      const u = new URL(url);
      if (!/filebee\.xyz/i.test(u.hostname)) {
        origin = u.origin;
      }
    } catch (e) {}

    let infoResp;
    try {
      infoResp = await fetchWithTimeout(`${origin}/api/file/get/${fileId}`, { headers: { ...HEADERS, Accept: "application/json", Referer: `${origin}/file/${fileId}` } }, 10000);
    } catch (e) {
      if (origin !== DEFAULT_FILEPRESS_URL) {
        origin = DEFAULT_FILEPRESS_URL;
        infoResp = await fetchWithTimeout(`${origin}/api/file/get/${fileId}`, { headers: { ...HEADERS, Accept: "application/json", Referer: `${origin}/file/${fileId}` } }, 10000);
      } else {
        throw e;
      }
    }
    if (!infoResp || !infoResp.ok) return [];
    const infoJson = await infoResp.json();
    if (!infoJson || !infoJson.status || !infoJson.data) return [];

    const data = infoJson.data;
    const fileName = data.name || "";
    const sizeBytes = parseSizeToBytes(data.size);
    const fileHeight = data.videoFileDetails && data.videoFileDetails.height ? parseInt(data.videoFileDetails.height, 10) : 0;
    const qualityNum = postQuality || (fileHeight >= 2160 ? 2160 : fileHeight >= 1080 ? 1080 : fileHeight >= 720 ? 720 : fileHeight >= 480 ? 480 : parseQualityNumber(fileName, 1080));

    let lang = postLang;
    if (Array.isArray(data.videoFileDetails && data.videoFileDetails.audioList) && data.videoFileDetails.audioList.length > 0) {
      const mapped = data.videoFileDetails.audioList
        .map((a) => LANG_CODE_MAP[String(a.language || "").toLowerCase()])
        .filter(Boolean);
      const uniqueLangs = [...new Set(mapped)];
      if (uniqueLangs.length > 0) lang = uniqueLangs.join(" + ");
    }
    if (!lang) lang = extractAudioLanguages(fileName);

    const opts = data.downloadOptions || {};
    const methods = [];
    if (opts.gpixelFastDownload !== false) methods.push({ method: "gpixelFastDownload", label: "FilePress Direct" });
    if (opts.indexDownlaod) methods.push({ method: "indexDownlaod", label: "FilePress Index" });

    const reqHeaders = {
      "User-Agent": HEADERS["User-Agent"],
      "Content-Type": "application/json",
      "Accept": "application/json",
      "Referer": `${origin}/file/${fileId}`,
      "Origin": origin
    };

    const methodResults = await Promise.all(methods.map(async (m) => {
      try {
        const step1 = await fetchWithTimeout(`${origin}/api/file/downlaod/`, {
          method: "POST",
          headers: reqHeaders,
          body: JSON.stringify({ id: fileId, method: m.method, captchaValue: "" })
        }, 10000);
        if (!step1.ok) return null;
        const j1 = await step1.json();
        if (!j1 || !j1.status || !j1.data) return null;

        let finalUrl = "";
        if (typeof j1.data === "string" && /^https?:\/\//i.test(j1.data)) {
          finalUrl = j1.data;
        } else {
          const step2 = await fetchWithTimeout(`${origin}/api/file/downlaod2/`, {
            method: "POST",
            headers: reqHeaders,
            body: JSON.stringify({ id: j1.data, method: m.method, captchaValue: null })
          }, 10000);
          if (!step2.ok) return null;
          const j2 = await step2.json();
          if (!j2 || !j2.status || !j2.data) return null;
          finalUrl = Array.isArray(j2.data) ? (j2.data[0] || "") : j2.data;
        }

        if (!finalUrl || !/^https?:\/\//i.test(finalUrl)) return null;
        return {
          source: m.label,
          quality: qualityNum,
          url: finalUrl,
          size: sizeBytes,
          fileName,
          language: lang
        };
      } catch (e) {
        return null;
      }
    }));

    streams.push(...methodResults.filter(Boolean));
  } catch (e) {}
  return streams;
}

async function resolve10GbpsRedirects(startUrl, referer) {
  let currentUrl = startUrl;
  for (let hop = 0; hop < 5; hop++) {
    if (!currentUrl) break;
    if (currentUrl.includes("link=")) {
      const raw = currentUrl.substring(currentUrl.indexOf("link=") + 5).split("&")[0];
      try { return decodeURIComponent(raw); } catch (e) { return raw; }
    }
    if (
      currentUrl.includes("googleusercontent.com") ||
      currentUrl.includes("r2.cloudflarestorage.com") ||
      currentUrl.includes("r2.dev") ||
      currentUrl.includes("hubcloud.cx")
    ) {
      return currentUrl;
    }
    try {
      const resp = await fetchWithTimeout(currentUrl, {
        method: "GET",
        headers: { "User-Agent": HEADERS["User-Agent"], Referer: referer || "https://gamerxyt.com/" },
        redirect: "manual"
      }, 7000);
      const loc = resp.headers.get("location");
      if (!loc) return null;
      if (loc.includes("link=")) {
        const raw = loc.substring(loc.indexOf("link=") + 5).split("&")[0];
        try { return decodeURIComponent(raw); } catch (e) { return raw; }
      }
      currentUrl = loc.startsWith("http") ? loc : new URL(loc, currentUrl).toString();
    } catch (e) {
      return null;
    }
  }
  return null;
}

async function extractHubCloud(url, postQuality, postLang) {
  try {
    // Normalize unreliable/dead HubCloud TLDs to hubcloud.mov (with original fallback if needed)
    let targetUrl = url.replace(/https?:\/\/hubcloud\.(?:ink|dad|xyz|fans)/i, "https://hubcloud.mov");
    let pageResp = await fetchWithTimeout(targetUrl, { headers: HEADERS }, 10000);
    let pageData = await pageResp.text();

    if (!targetUrl.includes("hubcloud.php") && !pageData.includes("hubcloud.php") && !pageData.includes("var url") && targetUrl !== url) {
      targetUrl = url;
      pageResp = await fetchWithTimeout(targetUrl, { headers: HEADERS }, 10000);
      pageData = await pageResp.text();
    }

    let finalUrl = targetUrl;
    if (!targetUrl.includes("hubcloud.php")) {
      const $first = cheerio.load(pageData);
      let nextHref = $first("#download").attr("href") || "";
      if (!nextHref) {
        const phpM = pageData.match(/https?:\/\/[^"'\s]*hubcloud\.php[^"'\s]*/i);
        if (phpM) nextHref = phpM[0];
      }
      if (!nextHref) {
        const varM = pageData.match(/var\s+url\s*=\s*['"]([^'"]*)['"]/);
        if (varM) nextHref = varM[1];
      }
      if (nextHref) {
        if (!nextHref.startsWith("http")) {
          const u = new URL(targetUrl);
          nextHref = `${u.protocol}//${u.hostname}/${nextHref.replace(/^\//, "")}`;
        }
        finalUrl = nextHref;
        const secondResp = await fetchWithTimeout(finalUrl, { headers: { ...HEADERS, Referer: targetUrl } }, 10000);
        pageData = await secondResp.text();
      }
    }

    const $ = cheerio.load(pageData);
    const sizeText = $("i#size").text().trim();
    const header = $("div.card-header").text().trim();
    const quality = parseQualityNumber(header, 0) || postQuality || 1080;
    const sizeBytes = parseSizeToBytes(sizeText);
    const lang = postLang || extractAudioLanguages(header);

    const links = [];
    const elements = $("a.btn").get();
    for (const el of elements) {
      const link = $(el).attr("href");
      const text = $(el).text().toLowerCase();
      if (
        !link ||
        /magnet:|t3dl\.php|\/tg\/|t\.me\/|transfer\.it|fuckingfast\.net/i.test(link) ||
        !link.startsWith("http")
      ) {
        continue;
      }

      if (
        text.includes("download file") ||
        text.includes("fsl server") ||
        text.includes("s3 server") ||
        text.includes("fslv2") ||
        text.includes("mega server") ||
        link.includes("r2.dev") ||
        link.includes("r2.cloudflarestorage.com")
      ) {
        let label = "HubCloud";
        if (link.includes("r2.dev")) label = "Direct R2";
        else if (link.includes("workers.dev")) label = "ZipDisk Server";
        else if (text.includes("fslv2")) label = "HubCloud - FSLv2";
        else if (text.includes("fsl server")) label = "HubCloud - FSL";
        else if (text.includes("s3 server")) label = "HubCloud - S3";
        else if (text.includes("mega server")) label = "HubCloud - Mega";
        links.push({ source: label, quality, url: link, size: sizeBytes, fileName: header, language: lang });
      } else if (link.includes("hbplay.pages.dev") && link.includes("u=")) {
        try {
          const uParam = new URL(link).searchParams.get("u");
          const decoded = safeAtob(uParam).trim();
          if (/^https?:\/\//i.test(decoded)) {
            links.push({ source: "Watch Online", quality, url: decoded, size: sizeBytes, fileName: header, language: lang });
          }
        } catch (e) {}
      } else if (text.includes("10gbps") || link.includes("hubcloud.cx")) {
        const resolved = link.includes("hubcloud.cx") ? link : await resolve10GbpsRedirects(link, finalUrl);
        if (resolved) {
          links.push({ source: "HubCloud - 10Gbps", quality, url: resolved, size: sizeBytes, fileName: header, language: lang });
        }
      } else if (text.includes("zipdisk") || link.includes("workers.dev")) {
        links.push({ source: "ZipDisk Server", quality, url: link, size: sizeBytes, fileName: header, language: lang });
      } else if (link.includes("pixeldra")) {
        const pdM = link.match(/(?:file|u)\/([A-Za-z0-9]+)/);
        const orig = new URL(link).origin;
        links.push({ source: "Pixeldrain", quality, url: pdM ? `${orig}/api/file/${pdM[1]}?download` : link, size: sizeBytes, fileName: header, language: lang });
      }
    }
    return links;
  } catch (e) {
    return [];
  }
}

async function extractPixel(destUrl, postQuality, postLang, hublinksUrl) {
  try {
    const idParam = destUrl.includes("?id=") ? destUrl.split("?id=")[1].split("&")[0] : "";
    let pdId = /^[A-Za-z0-9]{6,}$/.test(idParam) ? idParam : "";
    let origin = "https://pixeldrain.net";
    if (!pdId) {
      const m = destUrl.match(/(https?:\/\/[^/]*pixeldra[^/]*)\/(?:u|file)\/([A-Za-z0-9]+)/i);
      if (m) {
        origin = m[1];
        pdId = m[2];
      }
    }
    if (!pdId && destUrl.includes("pixel.php")) {
      const html = await (await fetchWithTimeout(destUrl, { headers: { ...HEADERS, Referer: `${hublinksUrl}/` } }, 8000)).text();
      const m = html.match(/(https?:\/\/[^"'\s]*pixeldra[^"'\s]*)\/(?:u|file)\/([A-Za-z0-9]+)/i);
      if (m) {
        origin = m[1];
        pdId = m[2];
      }
    }
    if (!pdId) return [];
    return [{
      source: "Pixeldrain",
      quality: postQuality || 1080,
      url: `${origin}/api/file/${pdId}?download`,
      size: 0,
      language: postLang
    }];
  } catch (e) {
    return [];
  }
}

function classifyMirrorAnchor(href, labelHtml) {
  const isSupportedHref = /\/redirect\/\?id=|filepress\.|filebee\.xyz|hubcloud\.|pixeldra|pixel\.php/i.test(href);
  if (!isSupportedHref) return "";
  const label = stripTags(labelHtml).toLowerCase();
  if (label.includes("filepress") || /filepress\.|filebee\.xyz/i.test(href)) return "filepress";
  if (label.includes("hubcloud") || /hubcloud\./i.test(href)) return "hubcloud";
  if (label.includes("pixel") || /pixeldra|pixel\.php/i.test(href)) return "pixel";
  return "";
}

function collectDownloadJobs(html, rawTitle, mediaType, episodeNum, settings) {
  const jobs = [];
  const defaultLang = extractAudioLanguages(rawTitle, stripTags(html.slice(0, 2500)));
  const seenHref = new Set();

  let targetSlice = html;
  if (mediaType === "tv" || mediaType === "series") {
    const ep = Number(episodeNum || 1);
    const epMarkers = [];
    const markerRe = /(?:<b[^>]*>|<strong[^>]*>|<h[1-6][^>]*>|<p[^>]*>)\s*(?:Episode|Ep\.?|E)\s*0*(\d+)\b/gi;
    let m;
    while ((m = markerRe.exec(html)) !== null) {
      epMarkers.push({ ep: parseInt(m[1], 10), idx: m.index });
    }
    const matchingIdx = epMarkers.findIndex((x) => x.ep === ep);
    if (matchingIdx === -1) return [];
    const startIdx = epMarkers[matchingIdx].idx;
    const endIdx = matchingIdx + 1 < epMarkers.length ? epMarkers[matchingIdx + 1].idx : html.length;
    targetSlice = html.slice(startIdx, endIdx);
  }

  const pushAnchor = (href, labelHtml, qNum, lang) => {
    if (seenHref.has(href)) return;
    const kind = classifyMirrorAnchor(href, labelHtml);
    if (!kind) return;
    seenHref.add(href);
    jobs.push({ kind, href, quality: qNum, lang });
  };

  // Walk paragraph / block lines carrying quality or language tags + supported mirror anchors
  const pRegex = /<(p|h[1-6]|li)[^>]*>([\s\S]*?)<\/\1>/gi;
  let blockMatch;
  while ((blockMatch = pRegex.exec(targetSlice)) !== null) {
    const blockInner = blockMatch[2];
    if (!/<a[^>]+href=/i.test(blockInner)) continue;

    const blockText = stripTags(blockInner);
    const qNum = parseQualityNumber(blockText, 0);
    if (qNum > 0 && !isQualityAllowed(qNum, settings)) continue;

    const blockLang = extractAudioLanguages(blockText) || defaultLang;
    const anchorRe = /<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let am;
    while ((am = anchorRe.exec(blockInner)) !== null) {
      pushAnchor(am[1], am[2], qNum, blockLang);
    }
  }

  // Fallback scan across targetSlice if anchors aren't wrapped cleanly in <p>/<li>/<h*>
  if (jobs.length === 0) {
    const fallbackRe = /<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let fm;
    while ((fm = fallbackRe.exec(targetSlice)) !== null) {
      const ctxStart = Math.max(0, fm.index - 300);
      const ctxText = stripTags(targetSlice.slice(ctxStart, fm.index + 150));
      const qNum = parseQualityNumber(ctxText, 0);
      if (qNum > 0 && !isQualityAllowed(qNum, settings)) continue;
      pushAnchor(fm[1], fm[2], qNum, extractAudioLanguages(ctxText) || defaultLang);
    }
  }

  return jobs;
}

function serverPriority(source) {
  const s = String(source || "").toLowerCase();
  if (s.includes("fslv2")) return 10;
  if (s.includes("filepress direct")) return 9.5;
  if (s.includes("fsl")) return 9;
  if (s.includes("direct r2") || s.includes("watch online")) return 8.5;
  if (s.includes("10gbps")) return 8;
  if (s.includes("filepress index")) return 7.5;
  if (s.includes("pixeldrain")) return 6.5;
  if (s.includes("zipdisk")) return 5;
  return 3;
}

async function getStreams(tmdbId, mediaType = "movie", seasonNum = null, episodeNum = null) {
  const settings = getPluginSettings();
  const normType = (mediaType === "series" || mediaType === "tv") ? "tv" : "movie";
  try {
    const tmdb = await getTMDBDetails(tmdbId, normType);
    if (!tmdb || !tmdb.title) return [];
    console.log(`[Anime4U] Search: "${tmdb.title}" (${tmdb.year || "n/a"}) type=${normType}${seasonNum ? ` S${seasonNum}E${episodeNum || 1}` : ""}`);

    const queries = buildSearchQueries(tmdb);
    const candidateMap = new Map();

    for (const q of queries) {
      const apiUrl = `${settings.hublinksUrl}/wp-json/wp/v2/posts?search=${encodeURIComponent(q)}&per_page=15`;
      try {
        const resp = await fetchWithTimeout(apiUrl, { headers: { ...HEADERS, Accept: "application/json" } }, 10000);
        if (!resp.ok) continue;
        const posts = await resp.json();
        if (!Array.isArray(posts)) continue;

        for (const post of posts) {
          const s = scorePost(post, tmdb, normType, seasonNum);
          if (s >= 0.55) {
            const key = post.id || post.link || post.title?.rendered;
            const prev = candidateMap.get(key);
            if (!prev || s > prev.score) {
              candidateMap.set(key, { post, score: s });
            }
          }
        }
        // Stop searching additional queries once we already found a strong non-CamRip match
        const topNow = Math.max(0, ...Array.from(candidateMap.values()).map((c) => c.score));
        if (topNow >= 2.0) break;
      } catch (e) {}
    }

    const candidates = Array.from(candidateMap.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    if (candidates.length === 0) {
      console.log("[Anime4U] No confident match found");
      return [];
    }

    let streams = [];
    let matchedPostTitle = "";

    for (const cand of candidates) {
      const candTitle = decodeHtmlEntities((cand.post.title && cand.post.title.rendered) || "");
      console.log(`[Anime4U] Matched "${candTitle}" (score=${cand.score.toFixed(2)})`);
      const contentHtml = (cand.post.content && cand.post.content.rendered) || "";
      const jobs = collectDownloadJobs(contentHtml, candTitle, normType, episodeNum, settings);
      if (jobs.length === 0) {
        console.log("[Anime4U] No supported mirror jobs found on post");
        continue;
      }

      const extractedNested = await mapWithConcurrency(jobs, VERIFY_CONCURRENCY, async (job) => {
        const dest = await resolveRedirectDest(job.href, settings.hublinksUrl);
        if (!dest) return [];
        if (job.kind === "filepress" || /filebee\.xyz|filepress\./i.test(dest)) {
          return await extractFilePress(dest, job.quality, job.lang, settings);
        }
        if (job.kind === "hubcloud" || /hubcloud\./i.test(dest)) {
          return await extractHubCloud(dest, job.quality, job.lang);
        }
        if (job.kind === "pixel" || /pixel\.php|pixeldra/i.test(dest)) {
          return await extractPixel(dest, job.quality, job.lang, settings.hublinksUrl);
        }
        return [];
      });

      const seenUrl = new Set();
      let candStreams = extractedNested.flat().filter((s) => {
        const cleanUrl = String((s && s.url) || "").trim();
        if (!cleanUrl || seenUrl.has(cleanUrl)) return false;
        seenUrl.add(cleanUrl);
        s.url = cleanUrl;
        return isQualityAllowed(s.quality, settings);
      });

      candStreams.sort((a, b) => {
        if (b.quality !== a.quality) return b.quality - a.quality;
        const pDiff = serverPriority(b.source) - serverPriority(a.source);
        if (pDiff !== 0) return pDiff;
        return (b.size || 0) - (a.size || 0);
      });

      if (settings.verifyLinks && candStreams.length > 0) {
        const probeCache = {};
        const checks = await mapWithConcurrency(candStreams, VERIFY_CONCURRENCY, (s) => {
          if (!probeCache[s.url]) {
            probeCache[s.url] = verifyStreamUrl(s.url, s.headers || {}, 5000, !s.size);
          }
          return probeCache[s.url];
        });
        let anySizeUpdated = false;
        candStreams = candStreams.filter((s, i) => {
          if (!checks[i] || !checks[i].ok) return false;
          if (!s.size && checks[i].sizeBytes > 0) {
            s.size = checks[i].sizeBytes;
            anySizeUpdated = true;
          }
          return true;
        });
        if (anySizeUpdated) {
          candStreams.sort((a, b) => {
            if (b.quality !== a.quality) return b.quality - a.quality;
            const pDiff = serverPriority(b.source) - serverPriority(a.source);
            if (pDiff !== 0) return pDiff;
            return (b.size || 0) - (a.size || 0);
          });
        }
      }

      if (candStreams.length > 0) {
        streams = candStreams;
        matchedPostTitle = candTitle;
        break;
      }
    }

    if (streams.length === 0) return [];

    if (settings.limitFileSize && streams.length > 0) {
      streams = filterSizeRangeByResolution(streams);
    }

    if (settings.maxPerQuality > 0) {
      const counts = {};
      streams = streams.filter((s) => {
        const key = String(s.quality || 0);
        const c = counts[key] || 0;
        if (c >= settings.maxPerQuality) return false;
        counts[key] = c + 1;
        return true;
      });
    }

    const postTitle = matchedPostTitle;

    return streams.map((s, idx) => {
      const qLabel = formatQualityLabel(s.quality);
      const rankTag = `[${String(idx + 1).padStart(2, "0")}]`;
      const sizeStr = s.size ? formatBytes(s.size) : undefined;
      const langStr = s.language || undefined;
      return {
        name: `${rankTag} ${qLabel} • Anime4U - ${s.source}`,
        title: `${s.fileName || postTitle}${langStr ? ` [${langStr}]` : ""}`,
        url: s.url,
        quality: qLabel,
        size: sizeStr,
        language: langStr,
        headers: { "User-Agent": HEADERS["User-Agent"] },
        provider: "anime4u"
      };
    });
  } catch (e) {
    console.error(`[Anime4U] Error: ${e.message}`);
    return [];
  }
}

module.exports = { getStreams, onSettings };
