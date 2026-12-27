/**
 * HDHub4u (Fixed) - Custom Nuvio Plugin
 *
 * Features & fixes:
 *  1. Uses search.pingora.fyi and resolves latest domain from domains.json BEFORE searching.
 *  2. Supports optional customDomain override in plugin settings.
 *  3. Searches by TMDB's imdbId first (excluding trailers) for exact single-movie matching.
 *  4. Plugin settings UI (onSettings):
 *       - Quality toggles (4K/2160p, 1080p, 720p, 480p) — pre-filters before extraction for speed
 *       - Server filter (All / FSLv2+FSL / FSLv2 Only / 10Gbps Only / Pixeldrain Only)
 *       - Custom domain override
 *  5. Orders streams strictly from 4K down to lower resolutions, prioritizing FSLv2 / FSL direct R2 links.
 *  6. Follows multi-hop 302 redirects on HubCloud "10Gbps" links and preserves Pixeldrain quality tags.
 */

const cheerio = require("cheerio-without-node-native");
const CryptoJS = require("crypto-js");

const TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const DOMAINS_URL = "https://raw.githubusercontent.com/phisher98/TVVVV/refs/heads/main/domains.json";
const SEARCH_API_BASE = "https://search.pingora.fyi/collections/post/documents/search";
const DOMAIN_CACHE_TTL = 4 * 60 * 60 * 1000;

let MAIN_URL = "https://new18.hdhub4u.cl";
let domainCacheTimestamp = 0;

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Cookie": "xla=s4t",
  "Referer": `${MAIN_URL}/`
};

function getPluginSettings() {
  const raw = (typeof globalThis !== "undefined" && globalThis.SCRAPER_SETTINGS) || {};
  const customDomain = typeof raw.customDomain === "string" ? raw.customDomain.trim().replace(/\/+$/, "") : "";
  const maxPerRaw = raw.maxPerQuality !== undefined ? String(raw.maxPerQuality).trim().toLowerCase() : "2";
  let maxPerQuality = 2;
  if (maxPerRaw === "all" || maxPerRaw === "0") {
    maxPerQuality = 0;
  } else if (maxPerRaw !== "") {
    const parsed = parseInt(maxPerRaw, 10);
    if (!isNaN(parsed) && parsed > 0) maxPerQuality = parsed;
  }
  return {
    q2160: raw.q2160 !== false,
    q1080: raw.q1080 !== false,
    q720: raw.q720 !== false,
    q480: raw.q480 !== false,
    serverFilter: typeof raw.serverFilter === "string" && raw.serverFilter ? raw.serverFilter : "all",
    maxPerQuality,
    verifyLinks: raw.verifyLinks !== false,
    limitFileSize: raw.limitFileSize !== false,
    customDomain: /^https?:\/\//i.test(customDomain) ? customDomain : (customDomain ? `https://${customDomain}` : "")
  };
}

async function onSettings() {
  return [
    { type: "header", label: "Quality Preferences" },
    {
      type: "toggle",
      key: "q2160",
      label: "Include 4K (2160p)",
      defaultValue: true,
      description: "Results are always sorted from 4K down to lower resolutions."
    },
    { type: "toggle", key: "q1080", label: "Include 1080p", defaultValue: true },
    { type: "toggle", key: "q720", label: "Include 720p", defaultValue: true },
    { type: "toggle", key: "q480", label: "Include 480p", defaultValue: true },
    {
      type: "text",
      key: "maxPerQuality",
      label: "Max Links Per Resolution",
      placeholder: "2",
      description: "Enter how many best working links to show per resolution (e.g. 1, 2, 4). Enter 0 or all to show all; blank defaults to 2."
    },
    {
      type: "toggle",
      key: "limitFileSize",
      label: "Prefer 700MB - 3GB Files",
      defaultValue: true,
      description: "Prefer files between >700MB and <3GB per resolution (falls back to all sizes if none match)."
    },
    { type: "header", label: "Server & Link Verification" },
    {
      type: "toggle",
      key: "verifyLinks",
      label: "Verify Working Links",
      defaultValue: true,
      description: "Checks extracted stream URLs before displaying them and hides broken/HTML error links."
    },
    {
      type: "select",
      key: "serverFilter",
      label: "Download / Stream Server",
      defaultValue: "all",
      description: "FSLv2 and FSL provide direct Cloudflare R2 links (recommended for playback).",
      options: [
        { label: "All Working Servers (FSLv2 First)", value: "all" },
        { label: "FSLv2 & FSL Only (Direct R2 - Recommended)", value: "fsl_all" },
        { label: "FSLv2 Only", value: "fslv2" },
        { label: "10Gbps Only", value: "10gbps" },
        { label: "Pixeldrain Only", value: "pixeldrain" }
      ]
    },
    {
      type: "text",
      key: "customDomain",
      label: "Custom HDHub4u Domain (Optional)",
      placeholder: "https://new18.hdhub4u.cl",
      description: "Leave blank to auto-fetch from domains.json. Set a mirror URL if your ISP blocks the default domain."
    }
  ];
}

function updateMainUrl(url) {
  if (!url) return;
  MAIN_URL = url.replace(/\/+$/, "");
  HEADERS.Referer = `${MAIN_URL}/`;
}

async function getCurrentDomain(settings) {
  if (settings && settings.customDomain) {
    updateMainUrl(settings.customDomain);
    return MAIN_URL;
  }
  const now = Date.now();
  if (now - domainCacheTimestamp < DOMAIN_CACHE_TTL) {
    return MAIN_URL;
  }
  try {
    const response = await fetchWithTimeout(DOMAINS_URL, {
      method: "GET",
      headers: { "User-Agent": HEADERS["User-Agent"] }
    }, 8000);
    if (response.ok) {
      const data = await response.json();
      if (data && data.HDHUB4u) {
        updateMainUrl(data.HDHUB4u);
        domainCacheTimestamp = now;
      }
    }
  } catch (error) {
    console.error(`[HDHub4u] Failed to fetch domains.json: ${error.message}`);
  }
  return MAIN_URL;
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
      const ctype = (resp.headers && resp.headers.get && resp.headers.get("content-type")) || "";
      const isManifest = isManifestResponse(url, ctype);
      const ok = resp.ok || resp.status === 206;
      const sizeBytes = ok ? extractContentLength(resp, method, url, ctype) : 0;
      if (method === "GET") cancelResponseBody(resp);
      if (ctype.toLowerCase().includes("text/html")) {
        return { ok: false, retryGet: false, sizeBytes: 0, isManifest };
      }
      if (ok) {
        return { ok: true, retryGet: false, sizeBytes, isManifest };
      }
      return {
        ok: false,
        retryGet: method === "HEAD" && (resp.status === 405 || resp.status === 501 || resp.status === 400 || resp.status === 403),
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
    const b = s._sizeBytes || 0;
    if (b > MIN_SIZE_BYTES && b < MAX_SIZE_BYTES) {
      hasInRange[s.quality || "Unknown"] = true;
    }
  }
  return items.filter((s) => {
    const key = s.quality || "Unknown";
    if (!hasInRange[key]) return true;
    const b = s._sizeBytes || 0;
    return b > MIN_SIZE_BYTES && b < MAX_SIZE_BYTES;
  });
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

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return undefined;
  const k = 1024;
  if (bytes >= k ** 4) return `${parseFloat((bytes / (k ** 4)).toFixed(2))} TB`;
  if (bytes >= k ** 3) return `${parseFloat((bytes / (k ** 3)).toFixed(2))} GB`;
  if (bytes >= k ** 2) return `${parseFloat((bytes / (k ** 2)).toFixed(1))} MB`;
  if (bytes >= k) return `${parseFloat((bytes / k).toFixed(1))} KB`;
  return `${bytes} B`;
}

function extractAudioLanguages(fileName, postTitle) {
  const sources = [String(fileName || ""), String(postTitle || "")];
  const langPatterns = [
    { label: "Hindi", regex: /\b(hindi|hin)\b/i },
    { label: "English", regex: /\b(english|eng)\b/i },
    { label: "Malayalam", regex: /\b(malayalam|mal)\b/i },
    { label: "Tamil", regex: /\b(tamil|tam)\b/i },
    { label: "Telugu", regex: /\b(telugu|tel)\b/i },
    { label: "Kannada", regex: /\b(kannada|kan)\b/i },
    { label: "Punjabi", regex: /\bpunjabi\b/i },
    { label: "Marathi", regex: /\bmarathi\b/i },
    { label: "Bengali", regex: /\b(bengali|bangla)\b/i },
    { label: "Japanese", regex: /\b(japanese|jap|jpn)\b/i },
    { label: "Korean", regex: /\b(korean|kor)\b/i },
    { label: "Spanish", regex: /\b(spanish|spa)\b/i },
    { label: "French", regex: /\b(french|fre|fra)\b/i },
    { label: "German", regex: /\b(german|ger|deu)\b/i },
    { label: "Arabic", regex: /\b(arabic|ara)\b/i }
  ];

  for (const text of sources) {
    if (!text) continue;
    const found = [];
    for (const entry of langPatterns) {
      if (entry.regex.test(text)) found.push(entry.label);
    }
    const isMulti = /\b(multi[\s.-]?audio|multi)\b/i.test(text);
    const isDual = /\bdual[\s.-]?audio\b/i.test(text);
    if (found.length > 0) {
      const unique = [...new Set(found)];
      if (isMulti && unique.length === 1) return `${unique[0]} (Multi Audio)`;
      if (isDual && unique.length === 1) return `${unique[0]} (Dual Audio)`;
      return unique.join(" + ");
    }
    if (isMulti) return "Multi Audio";
    if (isDual) return "Dual Audio";
  }
  return undefined;
}

function parseSizeToBytes(sizeStr) {
  const match = String(sizeStr || "").match(/([\d.]+)\s*(TB|GB|MB|KB)/i);
  if (!match) return 0;
  const multipliers = { TB: 1024 ** 4, GB: 1024 ** 3, MB: 1024 ** 2, KB: 1024 };
  return parseFloat(match[1]) * (multipliers[match[2].toUpperCase()] || 0);
}

function extractServerName(source) {
  if (!source) return "Unknown";
  if (source.startsWith("HubCloud")) {
    const serverMatch = source.match(/HubCloud(?:\s*-\s*([^[\]]+))?/);
    return serverMatch ? (serverMatch[1] || "Download").trim() : "HubCloud";
  }
  if (source.startsWith("Pixeldrain")) return "Pixeldrain";
  if (source.startsWith("StreamTape")) return "StreamTape";
  if (source.startsWith("HubCdn")) return "HubCdn";
  if (source.startsWith("HbLinks")) return "HbLinks";
  if (source.startsWith("Hubstream")) return "Hubstream";
  if (source.startsWith("Direct R2")) return "Direct R2";
  if (source.startsWith("ZipDisk")) return "ZipDisk";
  if (source.startsWith("Watch Online")) return "Watch Online";
  return source.replace(/^www\./, "").split(".")[0];
}

function isQualityAllowed(qualityValue, settings) {
  if (!settings) return true;
  let num = 0;
  if (typeof qualityValue === "number") {
    num = qualityValue;
  } else {
    const s = String(qualityValue || "").toUpperCase();
    if (s.includes("4K") || s.includes("2160")) num = 2160;
    else if (s.includes("1080")) num = 1080;
    else if (s.includes("720")) num = 720;
    else if (s.includes("480")) num = 480;
  }
  if (num >= 2160) return settings.q2160;
  if (num >= 1080) return settings.q1080;
  if (num >= 720) return settings.q720;
  if (num >= 480) return settings.q480;
  return true;
}

function shouldKeepLinkByText(text, settings) {
  const t = String(text || "").toUpperCase();
  const has4k = /\b(4K|2160P?)\b/.test(t);
  const has1080 = /\b1080P?\b/.test(t);
  const has720 = /\b720P?\b/.test(t);
  const has480 = /\b480P?\b/.test(t);
  if (!has4k && !has1080 && !has720 && !has480) return true;
  if (has4k && settings.q2160) return true;
  if (has1080 && settings.q1080) return true;
  if (has720 && settings.q720) return true;
  if (has480 && settings.q480) return true;
  return false;
}

function isServerAllowed(serverName, serverFilter) {
  const s = String(serverName || "").toLowerCase();
  switch (serverFilter) {
    case "fsl_all":
      return s.includes("fsl") || s.includes("direct r2") || s.includes("watch online");
    case "fslv2":
      return s.includes("fslv2") || s.includes("watch online");
    case "10gbps":
      return s.includes("10gbps");
    case "pixeldrain":
      return s.includes("pixeldrain");
    case "all":
    default:
      return true;
  }
}

function serverPriorityRank(serverName) {
  const s = String(serverName || "").toLowerCase();
  if (s.includes("fslv2")) return 10;
  if (s.includes("fsl")) return 9;
  if (s.includes("direct r2") || s.includes("watch online")) return 8;
  if (s.includes("10gbps")) return 7;
  if (s.includes("pixeldrain")) return 6;
  if (s.includes("zipdisk")) return 5;
  if (s.includes("hubcdn")) return 4;
  if (s.includes("hubstream")) return 3;
  return 1;
}

function qualityNumericRank(qualityStr, title) {
  const q = String(qualityStr || "").toUpperCase();
  if (q === "4K" || q.includes("2160")) return 2160;
  if (q === "2K" || q.includes("1440")) return 1440;
  if (q.includes("1080")) return 1080;
  if (q.includes("720")) return 720;
  if (q.includes("480")) return 480;
  const t = String(title || "").toUpperCase();
  if (/\b(2160P|4K)\b/.test(t)) return 2160;
  if (/\b1440P\b/.test(t)) return 1440;
  if (/\b1080P\b/.test(t)) return 1080;
  if (/\b720P\b/.test(t)) return 720;
  if (/\b480P\b/.test(t)) return 480;
  return 0;
}

function rot13(value) {
  return String(value || "").replace(/[a-zA-Z]/g, (c) =>
    String.fromCharCode((c <= "Z" ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26)
  );
}

function safeAtob(value) {
  if (!value) return "";
  try {
    let normalized = String(value).trim().replace(/-/g, "+").replace(/_/g, "/");
    while (normalized.length % 4 !== 0) normalized += "=";
    return atob(normalized);
  } catch (e) {
    return "";
  }
}

function cleanTitle(title) {
  const name = String(title || "").replace(/\.[a-zA-Z0-9]{2,4}$/, "");
  const normalized = name
    .replace(/WEB[-_. ]?DL/gi, "WEB-DL")
    .replace(/WEB[-_. ]?RIP/gi, "WEBRIP")
    .replace(/H[ .]?265/gi, "H265")
    .replace(/H[ .]?264/gi, "H264")
    .replace(/DDP[ .]?([0-9]\.[0-9])/gi, "DDP$1");
  const parts = normalized.split(/[\s_.]/);
  const sourceTags = new Set(["WEB-DL", "WEBRIP", "BLURAY", "HDRIP", "DVDRIP", "HDTV", "CAM", "TS", "BRRIP", "BDRIP"]);
  const codecTags = new Set(["H264", "H265", "X264", "X265", "HEVC", "AVC"]);
  const audioTags = ["AAC", "AC3", "DTS", "MP3", "FLAC", "DD", "DDP", "EAC3"];
  const hdrTags = new Set(["SDR", "HDR", "HDR10", "HDR10+", "DV", "DOLBYVISION"]);
  const filtered = parts
    .map((part) => {
      const p = part.toUpperCase();
      if (sourceTags.has(p) || codecTags.has(p)) return p;
      if (audioTags.some((tag) => p.startsWith(tag))) return p;
      if (p === "ATMOS" || p === "NF" || p === "CR") return p;
      if (hdrTags.has(p)) return p === "DOLBYVISION" || p === "DV" ? "DOLBYVISION" : p;
      return null;
    })
    .filter(Boolean);
  return [...new Set(filtered)].join(" ");
}

function normalizeTitle(title) {
  if (!title) return "";
  return title
    .toLowerCase()
    .replace(/\b(the|a|an)\b/g, "")
    .replace(/[:\-_]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[^\w\s]/g, "")
    .trim();
}

function calculateTitleSimilarity(title1, title2) {
  const norm1 = normalizeTitle(title1);
  const norm2 = normalizeTitle(title2);
  if (norm1 === norm2) return 1;
  const words1 = norm1.split(/\s+/).filter(Boolean);
  const words2 = norm2.split(/\s+/).filter(Boolean);
  if (words1.length === 0 || words2.length === 0) return 0;
  const set1 = new Set(words1);
  const set2 = new Set(words2);
  const intersection = words1.filter((w) => set2.has(w));
  const union = new Set([...words1, ...words2]);
  let score = intersection.length / union.size - words2.filter((w) => !set1.has(w)).length * 0.05;
  if (words1.every((w) => set2.has(w))) score += 0.2;
  return score;
}

function isTrailerPost(title) {
  return /\btrailer\b|\bteaser\b/i.test(String(title || ""));
}

function findBestTitleMatch(mediaInfo, searchResults, mediaType, season) {
  if (!searchResults || searchResults.length === 0) return null;

  const candidates = searchResults.filter((r) => !isTrailerPost(r.title));
  const pool = candidates.length > 0 ? candidates : searchResults;

  let bestMatch = null;
  let bestScore = -Infinity;

  for (const result of pool) {
    if (mediaInfo.imdbId && result.imdbId && result.imdbId === mediaInfo.imdbId) {
      let imdbScore = 10;
      if (mediaType === "tv" && season) {
        const lower = result.title.toLowerCase();
        const hasSeason = [
          `season ${season}`,
          `s${season}`,
          `season ${String(season).padStart(2, "0")}`,
          `s${String(season).padStart(2, "0")}`
        ].some((p) => lower.includes(p));
        imdbScore += hasSeason ? 2 : -1;
      }
      if (imdbScore > bestScore) {
        bestScore = imdbScore;
        bestMatch = result;
      }
      continue;
    }

    let score = calculateTitleSimilarity(mediaInfo.title, result.title);
    if (mediaInfo.year && result.year) {
      const yearDiff = Math.abs(mediaInfo.year - result.year);
      if (yearDiff === 0) score += 0.35;
      else if (yearDiff <= 1) score += 0.15;
      else if (yearDiff > 2) score -= 0.4;
    }

    if (mediaType === "tv" && season) {
      const titleLower = result.title.toLowerCase();
      const hasSeason = [
        `season ${season}`,
        `s${season}`,
        `season ${String(season).padStart(2, "0")}`,
        `s${String(season).padStart(2, "0")}`
      ].some((p) => titleLower.includes(p));
      const otherSeasonMatch = titleLower.match(/season\s*(\d+)|s(\d+)/i);
      if (otherSeasonMatch) {
        const foundSeason = parseInt(otherSeasonMatch[1] || otherSeasonMatch[2], 10);
        if (foundSeason !== season) score -= 0.8;
      }
      score += hasSeason ? 0.5 : -0.3;
    }

    if (result.title.toLowerCase().includes("2160p") || result.title.toLowerCase().includes("4k")) {
      score += 0.05;
    }

    if (score > bestScore && score > 0.3) {
      bestScore = score;
      bestMatch = result;
    }
  }

  if (bestMatch) {
    console.log(`[HDHub4u] Selected match: "${bestMatch.title}" (imdb=${bestMatch.imdbId || "n/a"}, score=${bestScore.toFixed(2)})`);
  }
  return bestMatch;
}

async function getTMDBDetails(tmdbId, mediaType) {
  const endpoint = mediaType === "tv" ? "tv" : "movie";
  const url = `${TMDB_BASE_URL}/${endpoint}/${tmdbId}?api_key=${TMDB_API_KEY}&append_to_response=external_ids`;
  const response = await fetch(url, {
    method: "GET",
    headers: { "Accept": "application/json", "User-Agent": HEADERS["User-Agent"] }
  });
  if (!response.ok) throw new Error(`TMDB API error: ${response.status}`);
  const data = await response.json();
  const title = mediaType === "tv" ? data.name : data.title;
  const releaseDate = mediaType === "tv" ? data.first_air_date : data.release_date;
  const year = releaseDate ? parseInt(releaseDate.split("-")[0], 10) : null;
  return {
    title,
    year,
    imdbId: (data.external_ids && data.external_ids.imdb_id) || null
  };
}

async function search(query) {
  const today = new Date().toISOString().split("T")[0];
  const params = [
    `q=${encodeURIComponent(query)}`,
    `query_by=${encodeURIComponent("post_title,category,stars,director,imdb_id")}`,
    `query_by_weights=${encodeURIComponent("4,2,2,2,4")}`,
    `sort_by=${encodeURIComponent("sort_by_date:desc")}`,
    "limit=15",
    "highlight_fields=none",
    "use_cache=true",
    "page=1",
    `analytics_tag=${encodeURIComponent(today)}`
  ].join("&");

  const searchUrl = `${SEARCH_API_BASE}?${params}`;
  const response = await fetch(searchUrl, {
    method: "GET",
    headers: {
      "User-Agent": HEADERS["User-Agent"],
      "Origin": MAIN_URL,
      "Referer": `${MAIN_URL}/`
    }
  });
  if (!response.ok) {
    console.log(`[HDHub4u] Search HTTP ${response.status} for query "${query}"`);
    return [];
  }
  const data = await response.json();
  if (!data || !Array.isArray(data.hits)) return [];

  return data.hits.map((hit) => {
    const doc = hit.document || {};
    const title = doc.post_title || "";
    const yearMatch = title.match(/\((\d{4})\)|\b(\d{4})\b/);
    const year = yearMatch ? parseInt(yearMatch[1] || yearMatch[2], 10) : null;
    let url = doc.permalink || "";
    if (url.startsWith("/")) url = `${MAIN_URL}${url}`;
    return {
      title,
      url,
      poster: doc.post_thumbnail || null,
      year,
      imdbId: doc.imdb_id || null
    };
  });
}

async function getRedirectLinks(url, depth = 0) {
  try {
    if (!url || depth > 5) return null;
    const response = await fetchWithTimeout(url, { headers: HEADERS });
    if (!response.ok) return null;
    const doc = await response.text();
    const regex = /s\s*\(\s*['"]o['"]\s*,\s*['"]([A-Za-z0-9+/=]+)['"]|ck\s*\(\s*['"]_wp_http_\d+['"]\s*,\s*['"]([^'"]+)['"]/g;
    let combinedString = "";
    let match;
    while ((match = regex.exec(doc)) !== null) {
      const extracted = match[1] || match[2];
      if (extracted) combinedString += extracted;
    }
    if (!combinedString) {
      const redirectMatch = doc.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/);
      if (redirectMatch && redirectMatch[1] && redirectMatch[1] !== url && !redirectMatch[1].includes(url)) {
        return await getRedirectLinks(redirectMatch[1], depth + 1);
      }
      return null;
    }
    const decodedString = safeAtob(rot13(safeAtob(safeAtob(combinedString))));
    const jsonObject = JSON.parse(decodedString);
    const encodedUrl = safeAtob(jsonObject.o || "").trim();
    if (encodedUrl) return encodedUrl;

    const data = safeAtob(jsonObject.data || "").trim();
    const wpHttp = (jsonObject.blog_url || "").trim();
    if (wpHttp && data) {
      const directResp = await fetchWithTimeout(`${wpHttp}?re=${data}`, { headers: HEADERS });
      const html = await directResp.text();
      const $ = cheerio.load(html);
      return ($("body").text() || html).trim();
    }
    return null;
  } catch (e) {
    return null;
  }
}

async function resolve10GbpsRedirects(startUrl) {
  let currentUrl = startUrl;
  for (let hop = 0; hop < 5; hop++) {
    if (!currentUrl) break;
    if (currentUrl.includes("link=")) {
      const raw = currentUrl.substring(currentUrl.indexOf("link=") + 5).split("&")[0];
      try {
        return decodeURIComponent(raw);
      } catch (e) {
        return raw;
      }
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
        headers: { "User-Agent": HEADERS["User-Agent"], "Referer": "https://gamerxyt.com/" },
        redirect: "manual"
      });
      const loc = resp.headers.get("location");
      if (!loc) return null;
      if (loc.includes("link=")) {
        const raw = loc.substring(loc.indexOf("link=") + 5).split("&")[0];
        try {
          return decodeURIComponent(raw);
        } catch (e) {
          return raw;
        }
      }
      currentUrl = loc.startsWith("http") ? loc : new URL(loc, currentUrl).toString();
    } catch (e) {
      return null;
    }
  }
  return null;
}

async function vidStackExtractor(url) {
  try {
    const hash = url.split("#").pop().split("/").pop();
    const baseUrl = new URL(url).origin;
    const apiUrl = `${baseUrl}/api/v1/video?id=${hash}`;
    const response = await fetchWithTimeout(apiUrl, { headers: { ...HEADERS, Referer: url } });
    const encoded = (await response.text()).trim();
    const key = CryptoJS.enc.Utf8.parse("kiemtienmua911ca");
    const ivs = ["1234567890oiuytr", "0123456789abcdef"];
    for (const ivStr of ivs) {
      try {
        const iv = CryptoJS.enc.Utf8.parse(ivStr);
        const decrypted = CryptoJS.AES.decrypt(
          { ciphertext: CryptoJS.enc.Hex.parse(encoded) },
          key,
          { iv, mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 }
        );
        const decryptedText = decrypted.toString(CryptoJS.enc.Utf8);
        if (decryptedText && decryptedText.includes("source")) {
          const m3u8Match = decryptedText.match(/"source":"(.*?)"/);
          const m3u8 = m3u8Match ? m3u8Match[1].replace(/\\/g, "") : "";
          const subtitles = [];
          const subSectionMatch = decryptedText.match(/"subtitle":\{(.*?)\}/);
          if (subSectionMatch) {
            const subPattern = /"([^"]+)":\s*"([^"]+)"/g;
            let subMatch;
            while ((subMatch = subPattern.exec(subSectionMatch[1])) !== null) {
              const subPath = subMatch[2].split("#")[0].replace(/\\/g, "");
              if (subPath) {
                subtitles.push({
                  language: subMatch[1],
                  url: subPath.startsWith("http") ? subPath : `${baseUrl}${subPath}`
                });
              }
            }
          }
          if (m3u8) {
            return [{
              source: "Vidstack Hubstream",
              quality: "M3U8",
              url: m3u8,
              headers: { Referer: url, Origin: baseUrl },
              subtitles
            }];
          }
        }
      } catch (e) {}
    }
    return [];
  } catch (e) {
    return [];
  }
}

async function hbLinksExtractor(url, visited = new Set(), depth = 0) {
  try {
    if (!url || depth > 5) return [];
    const response = await fetchWithTimeout(url, { headers: { ...HEADERS, Referer: url } });
    const data = await response.text();
    const $ = cheerio.load(data);
    const rawLinks = $("h3 a, h5 a, div.entry-content p a").map((_, el) => $(el).attr("href")).get();
    const uniqueLinks = [...new Set(rawLinks.filter((l) => {
      if (!l || !/^https?:\/\//i.test(l) || l === url) return false;
      try {
        const u = new URL(l);
        if (u.pathname === "/" || u.pathname === "") return false;
        if (u.hostname.includes("hblinks") && !u.pathname.includes("/archives/")) return false;
        return true;
      } catch (e) {
        return false;
      }
    }))];
    const hasHubCloud = uniqueLinks.some((l) => l.includes("hubcloud"));
    const filteredLinks = hasHubCloud ? uniqueLinks.filter((l) => !l.includes("hubdrive")) : uniqueLinks;
    const results = await Promise.all(filteredLinks.map((l) => loadExtractor(l, url, visited, depth + 1)));
    return results.flat().map((link) => ({ ...link, source: `${link.source} Hblinks` }));
  } catch (e) {
    return [];
  }
}

async function pixelDrainExtractor(link) {
  try {
    const urlObj = new URL(link);
    const baseUrl = `${urlObj.protocol}//${urlObj.hostname}`;
    const match = link.match(/(?:file|u)\/([A-Za-z0-9]+)/);
    const fileId = (match && match[1]) || link.split("/").pop();
    if (!fileId) return [{ source: "Pixeldrain", quality: 0, url: link }];
    const finalUrl = link.includes("?download") ? link : `${baseUrl}/api/file/${fileId}?download`;
    return [{ source: "Pixeldrain", quality: 0, url: finalUrl }];
  } catch (e) {
    return [{ source: "Pixeldrain", quality: 0, url: link }];
  }
}

async function streamTapeExtractor(link) {
  try {
    const u = new URL(link);
    const targetUrl = `${u.protocol}//streamtape.com${u.pathname}${u.search}${u.hash}`;
    const res = await fetchWithTimeout(targetUrl, { headers: HEADERS });
    const data = await res.text();
    const m1 = data.match(/document\.getElementById\('videolink'\)\.innerHTML = (.*?);/);
    let videoSrc = m1 && m1[1] && m1[1].match(/'(\/\/streamtape\.com\/get_video[^']+)'/);
    if (!videoSrc) videoSrc = data.match(/'(\/\/streamtape\.com\/get_video[^']+)'/);
    return videoSrc && videoSrc[1] ? [{ source: "StreamTape", quality: 720, url: `https:${videoSrc[1]}` }] : [];
  } catch (e) {
    return [];
  }
}

async function hubCloudExtractor(url, referer, visited = new Set(), depth = 0) {
  try {
    const currentUrl = url.replace("hubcloud.ink", "hubcloud.dad");
    const pageResponse = await fetchWithTimeout(currentUrl, { headers: { ...HEADERS, Referer: referer } });
    let pageData = await pageResponse.text();
    let finalUrl = currentUrl;

    if (!currentUrl.includes("hubcloud.php")) {
      let nextHref = "";
      const $first = cheerio.load(pageData);
      const downloadBtn = $first("#download");
      if (downloadBtn.length) {
        nextHref = downloadBtn.attr("href");
      } else {
        const scriptUrlMatch = pageData.match(/var url\s*=\s*'([^']*)'/);
        if (scriptUrlMatch) nextHref = scriptUrlMatch[1];
      }
      if (nextHref) {
        if (!nextHref.startsWith("http")) {
          const urlObj = new URL(currentUrl);
          nextHref = `${urlObj.protocol}//${urlObj.hostname}/${nextHref.replace(/^\//, "")}`;
        }
        finalUrl = nextHref;
        const secondResponse = await fetchWithTimeout(finalUrl, { headers: { ...HEADERS, Referer: currentUrl } });
        pageData = await secondResponse.text();
      }
    }

    const $ = cheerio.load(pageData);
    const size = $("i#size").text().trim();
    const header = $("div.card-header").text().trim();
    const qualityMatch = header.match(/(\d{3,4})[pP]/);
    const quality = qualityMatch ? parseInt(qualityMatch[1], 10) : 1080;
    const headerDetails = cleanTitle(header);
    const labelExtras = (headerDetails ? `[${headerDetails}]` : "") + (size ? `[${size}]` : "");
    const sizeInBytes = parseSizeToBytes(size);
    const fileName = header || headerDetails || "Unknown";

    const links = [];
    const elements = $("a.btn").get();
    for (const element of elements) {
      const link = $(element).attr("href");
      const text = $(element).text().toLowerCase();
      if (!link) continue;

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
        links.push({ source: `${label} ${labelExtras}`, quality, url: link, size: sizeInBytes, fileName });
      } else if (link.includes("hbplay.pages.dev") && link.includes("u=")) {
        try {
          const uParam = new URL(link).searchParams.get("u");
          const decodedUrl = safeAtob(uParam).trim();
          if (decodedUrl.startsWith("http")) {
            links.push({ source: `Watch Online ${labelExtras}`, quality, url: decodedUrl, size: sizeInBytes, fileName });
          }
        } catch (e) {}
      } else if (text.includes("buzzserver") || text.includes("buzz server")) {
        if (!link.includes("fuckingfast.net")) {
          try {
            const buzzResp = await fetchWithTimeout(`${link}/download`, {
              method: "GET",
              headers: { ...HEADERS, Referer: link },
              redirect: "manual"
            });
            let dlink = buzzResp.headers.get("hx-redirect") || buzzResp.headers.get("HX-Redirect");
            if (!dlink && buzzResp.url && buzzResp.url !== `${link}/download`) dlink = buzzResp.url;
            if (dlink) {
              links.push({ source: `HubCloud - BuzzServer ${labelExtras}`, quality, url: dlink, size: sizeInBytes, fileName });
            }
          } catch (e) {}
        }
      } else if (text.includes("10gbps") || link.includes("hubcloud.cx")) {
        const targetUrl = link.includes("hubcloud.cx") ? link : await resolve10GbpsRedirects(link);
        if (targetUrl) {
          links.push({ source: `HubCloud - 10Gbps ${labelExtras}`, quality, url: targetUrl, size: sizeInBytes, fileName });
        }
      } else if (text.includes("zipdisk") || link.includes("workers.dev")) {
        links.push({ source: `ZipDisk Server ${labelExtras}`, quality, url: link, size: sizeInBytes, fileName });
      } else if (link.includes("pixeldra")) {
        const results = await pixelDrainExtractor(link);
        links.push(...results.map((l) => ({
          ...l,
          quality: l.quality || quality,
          source: `${l.source} ${labelExtras}`,
          size: sizeInBytes,
          fileName
        })));
      } else if (
        !link.includes("magnet:") &&
        !link.includes("t3dl.php") &&
        !link.includes("/tg/") &&
        !link.includes("t.me/") &&
        !link.includes("transfer.it") &&
        !link.includes("fuckingfast.net") &&
        link.startsWith("http")
      ) {
        const extracted = await loadExtractor(link, finalUrl, visited, depth + 1);
        links.push(...extracted.map((l) => ({ ...l, quality: l.quality || quality })));
      }
    }
    return links;
  } catch (e) {
    return [];
  }
}

async function hubCdnExtractor(url, referer) {
  try {
    const response = await fetchWithTimeout(url, { headers: { ...HEADERS, Referer: referer } });
    const data = await response.text();
    const $ = cheerio.load(data);
    let scriptContent = "";
    $("script").each((_, el) => {
      const html = $(el).html();
      if (html && html.includes("reurl")) scriptContent = html;
    });
    if (scriptContent) {
      const match = scriptContent.match(/reurl\s*=\s*["']([^"']+)["']/);
      if (match && match[1]) {
        const reurlVal = match[1];
        if (reurlVal.includes("?r=")) {
          const decoded = safeAtob(reurlVal.split("?r=").pop());
          const m3u8Link = decoded.substring(decoded.lastIndexOf("link=") + 5);
          if (m3u8Link.startsWith("http")) return [{ source: "HubCdn", quality: 1080, url: m3u8Link }];
        } else if (reurlVal.includes("link=")) {
          const m3u8Link = reurlVal.split("link=").pop();
          if (m3u8Link.startsWith("http")) return [{ source: "HubCdn", quality: 1080, url: m3u8Link }];
        } else if (reurlVal.startsWith("http")) {
          return [{ source: "HubCdn", quality: 1080, url: reurlVal }];
        }
      }
    }
    const encodedMatch = data.match(/r=([A-Za-z0-9+/=]+)/);
    if (encodedMatch && encodedMatch[1]) {
      const decoded = safeAtob(encodedMatch[1]);
      const m3u8Link = decoded.substring(decoded.lastIndexOf("link=") + 5);
      if (m3u8Link.startsWith("http")) return [{ source: "HubCdn", quality: 1080, url: m3u8Link }];
    }
    return [];
  } catch (e) {
    return [];
  }
}

async function loadExtractor(url, referer = MAIN_URL, visited = new Set(), depth = 0) {
  try {
    if (!url || depth > 5 || visited.has(url)) return [];
    visited.add(url);
    const hostname = new URL(url).hostname;
    const isRedirect =
      url.includes("?id=") ||
      hostname.includes("techyboy4u") ||
      hostname.includes("gadgetsweb.xyz") ||
      hostname.includes("cryptoinsights.site") ||
      hostname.includes("bloggingvector") ||
      hostname.includes("ampproject.org");

    if (isRedirect) {
      const finalLink = await getRedirectLinks(url);
      if (finalLink && finalLink !== url) return await loadExtractor(finalLink, url, visited, depth + 1);
      return [];
    }
    if (hostname.includes("hubcloud")) return await hubCloudExtractor(url, referer, visited, depth + 1);
    if (hostname.includes("hubcdn")) return await hubCdnExtractor(url, referer);
    if (hostname.includes("hblinks") || hostname.includes("hubstream.dad")) return await hbLinksExtractor(url, visited, depth + 1);
    if (hostname.includes("hubstream") || hostname.includes("vidstack")) return await vidStackExtractor(url);
    if (hostname.includes("pixeldra")) return await pixelDrainExtractor(url);
    if (hostname.includes("streamtape")) return await streamTapeExtractor(url);
    if (hostname.includes("hubdrive")) {
      const res = await fetchWithTimeout(url, { headers: { ...HEADERS, Referer: referer } });
      const data = await res.text();
      const $ = cheerio.load(data);
      const href =
        $(".btn.btn-primary.btn-user.btn-success1.m-1").attr("href") ||
        $("a:contains('HubCloud')").attr("href");
      if (href) return await loadExtractor(href, url, visited, depth + 1);
    }
    return [];
  } catch (e) {
    return [];
  }
}

async function getDownloadLinks(mediaUrl, mediaType, settings) {
  const domain = await getCurrentDomain(settings);
  if (mediaUrl.includes("hdhub4u.")) {
    try {
      const urlObj = new URL(mediaUrl);
      const domainObj = new URL(domain);
      mediaUrl = `${domainObj.protocol}//${domainObj.host}${urlObj.pathname}${urlObj.search}${urlObj.hash}`;
    } catch (e) {}
  }

  const response = await fetch(mediaUrl, { headers: { ...HEADERS, Referer: `${domain}/` } });
  const data = await response.text();
  const $ = cheerio.load(data);
  const typeRaw = $("h1.page-title span").text();
  const isMovie = mediaType !== "tv" || typeRaw.toLowerCase().includes("movie");

  if (isMovie) {
    const qualityLinks = $("h3 a, h4 a").filter((_, el) => {
      const text = $(el).text();
      return /480|720|1080|2160|4K/i.test(text) && shouldKeepLinkByText(text, settings);
    });
    const bodyLinks = $(".page-body > div a").filter((_, el) => {
      const href = $(el).attr("href") || "";
      return href.includes("hubstream");
    });
    const initialLinks = [
      ...new Set([
        ...qualityLinks.map((_, el) => $(el).attr("href")).get(),
        ...bodyLinks.map((_, el) => $(el).attr("href")).get()
      ])
    ];
    const results = await Promise.all(initialLinks.map((url) => loadExtractor(url, mediaUrl)));
    const seenUrls = new Set();
    const uniqueFinalLinks = results.flat().filter((link) => {
      if (!link.url || link.url.includes(".zip")) return false;
      if (link.fileName && link.fileName.toLowerCase().includes(".zip")) return false;
      if (seenUrls.has(link.url)) return false;
      seenUrls.add(link.url);
      return true;
    });
    return { finalLinks: uniqueFinalLinks, isMovie };
  }

  // TV Series branch
  const episodeLinksMap = new Map();
  const directLinkBlocks = [];
  $("h3, h4").each((_, element) => {
    const $el = $(element);
    const text = $el.text();
    const anchors = $el.find("a");
    const links = anchors.map((__, a) => $(a).attr("href")).get();
    const isDirectLinkBlock = anchors.get().some((a) => /1080|720|4K|2160/i.test($(a).text()));
    if (isDirectLinkBlock) {
      anchors.each((__, a) => {
        if (shouldKeepLinkByText($(a).text(), settings)) {
          const href = $(a).attr("href");
          if (href) directLinkBlocks.push(href);
        }
      });
      return;
    }
    const episodeMatch = text.match(/(?:EPiSODE\s*(\d+)|E(\d+))/i);
    if (episodeMatch) {
      const epNum = parseInt(episodeMatch[1] || episodeMatch[2], 10);
      if (!episodeLinksMap.has(epNum)) episodeLinksMap.set(epNum, []);
      episodeLinksMap.get(epNum).push(...links);
      let nextElement = $el.next();
      let steps = 0;
      while (nextElement.length && steps < 10) {
        const rawHtml = $.html(nextElement) || "";
        if (/^<hr\b/i.test(rawHtml.trim())) break;
        const siblingLinks = nextElement.find("a[href]").map((__, a) => $(a).attr("href")).get();
        episodeLinksMap.get(epNum).push(...siblingLinks);
        nextElement = nextElement.next();
        steps++;
      }
    }
  });

  if (directLinkBlocks.length > 0) {
    await Promise.all(
      directLinkBlocks.map(async (blockUrl) => {
        try {
          const resolvedUrl = await getRedirectLinks(blockUrl);
          if (!resolvedUrl) return;
          const blockRes = await fetch(resolvedUrl, { headers: HEADERS });
          const blockData = await blockRes.text();
          const $$ = cheerio.load(blockData);
          $$("h5 a, h4 a, h3 a").each((_, el) => {
            const linkText = $$(el).text();
            const linkHref = $$(el).attr("href");
            const epMatch = linkText.match(/Episode\s*(\d+)/i);
            if (epMatch && linkHref) {
              const epNum = parseInt(epMatch[1], 10);
              if (!episodeLinksMap.has(epNum)) episodeLinksMap.set(epNum, []);
              episodeLinksMap.get(epNum).push(linkHref);
            }
          });
        } catch (e) {}
      })
    );
  }

  const initialLinks = [];
  episodeLinksMap.forEach((links, epNum) => {
    for (const uniqueUrl of new Set(links)) {
      initialLinks.push({ url: uniqueUrl, episode: epNum });
    }
  });

  const results = await Promise.all(
    initialLinks.map(async (linkInfo) => {
      try {
        const extracted = await loadExtractor(linkInfo.url, mediaUrl);
        return extracted.map((ext) => ({ ...ext, episode: linkInfo.episode }));
      } catch (e) {
        return [];
      }
    })
  );

  const seenUrls = new Set();
  const uniqueFinalLinks = results.flat().filter((link) => {
    if (!link.url || link.url.includes(".zip")) return false;
    if (seenUrls.has(link.url)) return false;
    seenUrls.add(link.url);
    return true;
  });
  return { finalLinks: uniqueFinalLinks, isMovie };
}

async function getStreams(tmdbId, mediaType = "movie", season = null, episode = null) {
  const settings = getPluginSettings();
  console.log(`[HDHub4u] Fetching streams for TMDB ID: ${tmdbId}, Type: ${mediaType}`);
  try {
    await getCurrentDomain(settings);
    const mediaInfo = await getTMDBDetails(tmdbId, mediaType);
    console.log(`[HDHub4u] TMDB Info: "${mediaInfo.title}" (${mediaInfo.year || "N/A"}, imdb=${mediaInfo.imdbId || "N/A"})`);

    let searchResults = [];
    if (mediaInfo.imdbId) {
      searchResults = await search(mediaInfo.imdbId);
    }
    if (searchResults.length === 0) {
      const fallbackQuery =
        mediaType === "tv" && season
          ? `${mediaInfo.title} Season ${season}`
          : mediaInfo.year
            ? `${mediaInfo.title} ${mediaInfo.year}`
            : mediaInfo.title;
      searchResults = await search(fallbackQuery);
    }
    if (searchResults.length === 0 && mediaInfo.year && mediaType !== "tv") {
      searchResults = await search(mediaInfo.title);
    }
    if (searchResults.length === 0) return [];

    const selectedMedia = findBestTitleMatch(mediaInfo, searchResults, mediaType, season);
    if (!selectedMedia) {
      console.log("[HDHub4u] No confident match found in search results");
      return [];
    }

    const result = await getDownloadLinks(selectedMedia.url, mediaType, settings);
    let filteredLinks = result.finalLinks;
    if (mediaType === "tv" && episode !== null) {
      filteredLinks = filteredLinks.filter((link) => link.episode === episode);
    }

    const streams = filteredLinks
      .map((link) => {
        let mediaTitle = link.fileName && link.fileName !== "Unknown" ? link.fileName : mediaInfo.title;
        if (mediaType === "tv" && season && episode) {
          mediaTitle = `${mediaInfo.title} S${String(season).padStart(2, "0")}E${String(episode).padStart(2, "0")}`;
        }
        const serverName = extractServerName(link.source);
        let qualityStr = "Unknown";
        if (typeof link.quality === "number" && link.quality > 0) {
          if (link.quality >= 2160) qualityStr = "4K";
          else if (link.quality >= 1440) qualityStr = "2K";
          else if (link.quality >= 1080) qualityStr = "1080p";
          else if (link.quality >= 720) qualityStr = "720p";
          else if (link.quality >= 480) qualityStr = "480p";
        } else if (typeof link.quality === "string") {
          qualityStr = link.quality;
        }

        const rank = qualityNumericRank(qualityStr, mediaTitle);
        if (qualityStr === "Unknown" && rank > 0) {
          qualityStr = rank >= 2160 ? "4K" : `${rank}p`;
        }

        const language = extractAudioLanguages(mediaTitle, selectedMedia.title);

        return {
          name: `HDHub4u ${serverName}`,
          title: mediaTitle,
          url: link.url,
          quality: qualityStr,
          size: formatBytes(link.size),
          language,
          headers: link.headers || undefined,
          provider: "hdhub4u",
          _qualityRank: rank,
          _serverRank: serverPriorityRank(serverName),
          _sizeBytes: link.size || 0,
          _serverName: serverName
        };
      })
      .filter((s) => isQualityAllowed(s._qualityRank, settings) && isServerAllowed(s._serverName, settings.serverFilter));

    // Deduplicate URLs before probing and order strictly from 4K down to lower resolutions
    const seenUrls = new Set();
    streams = streams.filter((s) => {
      const cleanUrl = String((s && s.url) || "").trim();
      if (!cleanUrl || seenUrls.has(cleanUrl)) return false;
      seenUrls.add(cleanUrl);
      s.url = cleanUrl;
      return true;
    });
    streams.sort((a, b) => {
      if (b._qualityRank !== a._qualityRank) return b._qualityRank - a._qualityRank;
      if (b._serverRank !== a._serverRank) return b._serverRank - a._serverRank;
      return b._sizeBytes - a._sizeBytes;
    });

    let workingStreams = streams;
    if (settings.verifyLinks && streams.length > 0) {
      const probeCache = {};
      const checks = await mapWithConcurrency(streams, VERIFY_CONCURRENCY, (s) => {
        if (!probeCache[s.url]) {
          probeCache[s.url] = verifyStreamUrl(s.url, s.headers || {}, 5000, !s._sizeBytes);
        }
        return probeCache[s.url];
      });
      let anySizeUpdated = false;
      workingStreams = streams.filter((s, idx) => {
        if (!checks[idx] || !checks[idx].ok) return false;
        if (!s._sizeBytes && checks[idx].sizeBytes > 0) {
          s._sizeBytes = checks[idx].sizeBytes;
          s.size = formatBytes(checks[idx].sizeBytes);
          anySizeUpdated = true;
        }
        return true;
      });
      if (anySizeUpdated) {
        workingStreams.sort((a, b) => {
          if (b._qualityRank !== a._qualityRank) return b._qualityRank - a._qualityRank;
          if (b._serverRank !== a._serverRank) return b._serverRank - a._serverRank;
          return b._sizeBytes - a._sizeBytes;
        });
      }
      console.log(`[HDHub4u] Verified links: ${workingStreams.length}/${streams.length} working`);
    }

    if (settings.limitFileSize && workingStreams.length > 0) {
      workingStreams = filterSizeRangeByResolution(workingStreams);
    }

    if (settings.maxPerQuality > 0) {
      const countsByQuality = {};
      workingStreams = workingStreams.filter((s) => {
        const key = s.quality || "Unknown";
        const count = countsByQuality[key] || 0;
        if (count >= settings.maxPerQuality) return false;
        countsByQuality[key] = count + 1;
        return true;
      });
    }

    // Prefix with zero-padded rank so Nuvio's alphabetical sortedForGroupedDisplay() keeps the best link at the top
    return workingStreams.map(({ _qualityRank, _serverRank, _sizeBytes, _serverName, ...publicStream }, idx) => ({
      ...publicStream,
      name: `[${String(idx + 1).padStart(2, "0")}] ${publicStream.quality} • ${_serverName}`
    }));
  } catch (error) {
    console.error(`[HDHub4u] Scraping error: ${error.message}`);
    return [];
  }
}

if (typeof globalThis !== "undefined") {
  globalThis.onSettings = onSettings;
}

module.exports = { getStreams, onSettings };
