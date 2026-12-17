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
const cheerio = require("cheerio-without-node-native");
const CryptoJS = require("crypto-js");
const TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const DEFAULT_API_BASE = "https://id-mapping-api-showbox-proxy.hf.space/api/media";
const WORKING_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept": "application/json",
  "Accept-Language": "en-US,en;q=0.9",
  "Content-Type": "application/json"
};
function getUiToken() {
  try {
    let rawToken = "";
    if (typeof global !== "undefined" && global.SCRAPER_SETTINGS && global.SCRAPER_SETTINGS.uiToken) {
      rawToken = String(global.SCRAPER_SETTINGS.uiToken).trim();
    } else if (typeof window !== "undefined" && window.SCRAPER_SETTINGS && window.SCRAPER_SETTINGS.uiToken) {
      rawToken = String(window.SCRAPER_SETTINGS.uiToken).trim();
    }
    if (!rawToken)
      return "";
    if (rawToken.startsWith("eyJ")) {
      console.log("[ShowBox] Base64 JWT/JSON token detected. Attempting automatic decryption...");
      try {
        const parsedWords = CryptoJS.enc.Base64.parse(rawToken);
        const decodedStr = parsedWords.toString(CryptoJS.enc.Utf8);
        const parsed = JSON.parse(decodedStr);
        if (parsed && parsed.encrypt_data) {
          const IV_KEY = "wEiphTn!";
          const DES_KEY = "123d6cedf626dy54233aa1w6";
          const key = CryptoJS.enc.Utf8.parse(DES_KEY);
          const iv = CryptoJS.enc.Utf8.parse(IV_KEY);
          const decrypted = CryptoJS.TripleDES.decrypt(
            parsed.encrypt_data,
            key,
            {
              iv,
              mode: CryptoJS.mode.CBC,
              padding: CryptoJS.pad.Pkcs7
            }
          );
          const decryptedText = decrypted.toString(CryptoJS.enc.Utf8);
          console.log("[ShowBox] Decrypted successfully:", decryptedText);
          const decryptedJson = JSON.parse(decryptedText);
          if (decryptedJson && decryptedJson.uid) {
            console.log("[ShowBox] Extracted UID from payload:", decryptedJson.uid);
            return String(decryptedJson.uid);
          }
        }
      } catch (err) {
        console.error("[ShowBox] Failed to decrypt base64 uiToken:", err.message);
      }
    }
    return rawToken;
  } catch (e) {
  }
  return "";
}
function getOssGroup() {
  try {
    if (typeof global !== "undefined" && global.SCRAPER_SETTINGS && global.SCRAPER_SETTINGS.ossGroup) {
      return String(global.SCRAPER_SETTINGS.ossGroup);
    }
    if (typeof window !== "undefined" && window.SCRAPER_SETTINGS && window.SCRAPER_SETTINGS.ossGroup) {
      return String(window.SCRAPER_SETTINGS.ossGroup);
    }
  } catch (e) {
  }
  return null;
}
function getApiBase() {
  try {
    if (typeof global !== "undefined" && global.SCRAPER_SETTINGS && global.SCRAPER_SETTINGS.apiBase) {
      return String(global.SCRAPER_SETTINGS.apiBase);
    }
    if (typeof window !== "undefined" && window.SCRAPER_SETTINGS && window.SCRAPER_SETTINGS.apiBase) {
      return String(window.SCRAPER_SETTINGS.apiBase);
    }
  } catch (e) {
  }
  return DEFAULT_API_BASE;
}
function getQualityFromName(qualityStr) {
  if (!qualityStr)
    return "Unknown";
  const quality = qualityStr.toUpperCase();
  if (quality === "ORG" || quality === "ORIGINAL")
    return "Original";
  if (quality === "4K" || quality === "2160P")
    return "4K";
  if (quality === "1440P" || quality === "2K")
    return "1440p";
  if (quality === "1080P" || quality === "FHD")
    return "1080p";
  if (quality === "720P" || quality === "HD")
    return "720p";
  if (quality === "480P" || quality === "SD")
    return "480p";
  if (quality === "360P")
    return "360p";
  if (quality === "240P")
    return "240p";
  const match = qualityStr.match(/(\d{3,4})[pP]?/);
  if (match) {
    const resolution = parseInt(match[1]);
    if (resolution >= 2160)
      return "4K";
    if (resolution >= 1440)
      return "1440p";
    if (resolution >= 1080)
      return "1080p";
    if (resolution >= 720)
      return "720p";
    if (resolution >= 480)
      return "480p";
    if (resolution >= 360)
      return "360p";
    return "240p";
  }
  return "Unknown";
}
function formatFileSize(sizeStr) {
  if (!sizeStr)
    return "Unknown";
  if (typeof sizeStr === "string" && (sizeStr.includes("GB") || sizeStr.includes("MB") || sizeStr.includes("KB"))) {
    return sizeStr;
  }
  if (typeof sizeStr === "number") {
    const gb = sizeStr / (1024 * 1024 * 1024);
    if (gb >= 1)
      return `${gb.toFixed(2)} GB`;
    const mb = sizeStr / (1024 * 1024);
    return `${mb.toFixed(2)} MB`;
  }
  return sizeStr;
}
function getTMDBDetails(tmdbId, mediaType) {
  return __async(this, null, function* () {
    const endpoint = mediaType === "tv" ? "tv" : "movie";
    const url = `${TMDB_BASE_URL}/${endpoint}/${tmdbId}?api_key=${TMDB_API_KEY}`;
    try {
      const response = yield fetch(url);
      if (!response.ok)
        throw new Error(`HTTP ${response.status}`);
      const data = yield response.json();
      const title = mediaType === "tv" ? data.name : data.title;
      const releaseDate = mediaType === "tv" ? data.first_air_date : data.release_date;
      const year = releaseDate ? parseInt(releaseDate.split("-")[0]) : null;
      return { title, year };
    } catch (e) {
      console.log(`[ShowBox] TMDB details query failed: ${e.message}`);
      return { title: `TMDB ID ${tmdbId}`, year: null };
    }
  });
}
function extractFebBoxShare(showboxId, mediaType, seasonNum, episodeNum, uiToken) {
  return __async(this, null, function* () {
    const streams = [];
    try {
      const boxType = mediaType === "tv" ? 2 : 1;
      const sharePageUrl = `https://www.febbox.com/mbp/to_share_page?box_type=${boxType}&mid=${showboxId}&json=1`;
      console.log(`[ShowBox] Requesting FebBox share link: ${sharePageUrl}`);
      const shareRes = yield fetch(sharePageUrl).then((res) => res.json());
      if (!shareRes || shareRes.code !== 1 || !shareRes.data) {
        console.log(`[ShowBox] FebBox share link not found for ShowBox ID: ${showboxId}`);
        return [];
      }
      const shareLink = shareRes.data.share_link || shareRes.data.shareLink;
      if (!shareLink)
        return [];
      const shareKey = shareLink.split("/").pop();
      console.log(`[ShowBox] Resolved FebBox Share Key: ${shareKey}`);
      const listUrl = `https://www.febbox.com/file/file_share_list?share_key=${shareKey}`;
      const listRes = yield fetch(listUrl, { headers: { "Accept-Language": "en" } }).then((res) => res.json());
      if (!listRes || listRes.code !== 1 || !listRes.data || !listRes.data.file_list) {
        console.log(`[ShowBox] Failed to list files for Share Key: ${shareKey}`);
        return [];
      }
      let fids = [];
      if (mediaType === "movie") {
        fids = listRes.data.file_list;
      } else {
        const seasonName = `season ${seasonNum}`;
        const seasonFolder = listRes.data.file_list.find((f) => f.file_name && f.file_name.toLowerCase() === seasonName);
        if (!seasonFolder) {
          console.log(`[ShowBox] Season folder not found: ${seasonName}`);
          return [];
        }
        const seasonListUrl = `https://www.febbox.com/file/file_share_list?share_key=${shareKey}&parent_id=${seasonFolder.fid}&page=1`;
        const seasonRes = yield fetch(seasonListUrl, { headers: { "Accept-Language": "en" } }).then((res) => res.json());
        if (!seasonRes || seasonRes.code !== 1 || !seasonRes.data || !seasonRes.data.file_list) {
          console.log(`[ShowBox] Failed to list episodes under season folder`);
          return [];
        }
        const seasonSlug = String(seasonNum).padStart(2, "0");
        const episodeSlug = String(episodeNum).padStart(2, "0");
        fids = seasonRes.data.file_list.filter(
          (f) => f.file_name && (f.file_name.toLowerCase().includes(`s${seasonSlug}e${episodeSlug}`) || f.file_name.toLowerCase().includes(`s${seasonNum}e${episodeNum}`))
        );
      }
      console.log(`[ShowBox] Found ${fids.length} matching file(s) in FebBox share`);
      const videoHeaders = {
        "Accept": "*/*",
        "Accept-Language": "en-US,en;q=0.8",
        "Connection": "keep-alive",
        "Range": "bytes=0-",
        "Referer": "https://www.febbox.com/",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      };
      const formattedCookie = uiToken.startsWith("ui=") ? uiToken : `ui=${uiToken}`;
      for (const file of fids) {
        const qualityUrl = `https://www.febbox.com/console/video_quality_list?fid=${file.fid}&share_key=${shareKey}`;
        console.log(`[ShowBox] Fetching video qualities for file: ${file.file_name}`);
        const qualityRes = yield fetch(qualityUrl, {
          headers: {
            "Cookie": formattedCookie
          }
        }).then((res) => res.json()).catch(() => null);
        if (!qualityRes || !qualityRes.html) {
          console.log(`[ShowBox] Failed to fetch qualities (is your FebBox UI Token cookie expired?)`);
          continue;
        }
        const $ = cheerio.load(qualityRes.html);
        $("div.file_quality").each((i, el) => {
          const $quality = $(el);
          const streamUrl = $quality.attr("data-url");
          const qualityLabel = $quality.attr("data-quality");
          const sizeText = $quality.find(".size").text().trim();
          if (streamUrl) {
            const normalizedQuality = getQualityFromName(qualityLabel);
            streams.push({
              name: `ShowBox FebBox [${normalizedQuality}]`,
              title: file.file_name,
              url: streamUrl,
              quality: normalizedQuality,
              size: sizeText || file.file_size || "Unknown",
              headers: videoHeaders,
              provider: "showbox"
            });
            console.log(`[ShowBox] Extracted in-built FebBox stream: ${normalizedQuality} (${sizeText})`);
          }
        });
      }
    } catch (e) {
      console.error(`[ShowBox] In-built share extraction error: ${e.message}`);
    }
    return streams;
  });
}
function processShowBoxResponse(data, mediaInfo, mediaType, seasonNum, episodeNum) {
  const streams = [];
  try {
    if (!data || !data.success)
      return streams;
    if (!data.versions || !Array.isArray(data.versions) || data.versions.length === 0)
      return streams;
    let streamTitle = mediaInfo.title || "Unknown Title";
    if (mediaInfo.year)
      streamTitle += ` (${mediaInfo.year})`;
    if (mediaType === "tv" && seasonNum && episodeNum) {
      streamTitle = `${mediaInfo.title || "Unknown"} S${String(seasonNum).padStart(2, "0")}E${String(episodeNum).padStart(2, "0")}`;
      if (mediaInfo.year)
        streamTitle += ` (${mediaInfo.year})`;
    }
    data.versions.forEach(function(version, versionIndex) {
      const versionName = version.name || `Version ${versionIndex + 1}`;
      const versionSize = version.size || "Unknown";
      if (version.links && Array.isArray(version.links)) {
        version.links.forEach(function(link) {
          if (!link.url)
            return;
          const normalizedQuality = getQualityFromName(link.quality || "Unknown");
          const linkSize = link.size || versionSize;
          let streamName = "ShowBox";
          if (data.versions.length > 1) {
            streamName += ` V${versionIndex + 1}`;
          }
          streamName += ` ${normalizedQuality}`;
          streams.push({
            name: streamName,
            title: streamTitle,
            url: link.url,
            quality: normalizedQuality,
            size: formatFileSize(linkSize),
            provider: "showbox",
            speed: link.speed || null
          });
        });
      }
    });
  } catch (error) {
    console.error(`[ShowBox] Error processing response: ${error.message}`);
  }
  return streams;
}
function getStreams(tmdbId, mediaType = "movie", seasonNum = null, episodeNum = null) {
  return __async(this, null, function* () {
    console.log(`[ShowBox] Fetching streams for TMDB ID: ${tmdbId}, Type: ${mediaType}`);
    const uiToken = getUiToken();
    const ossGroup = getOssGroup();
    const apiBase = getApiBase();
    if (!uiToken) {
      console.error("[ShowBox] No UI token (cookie) found in settings. Go to Scraper Settings to configure.");
      return [];
    }
    try {
      const mediaInfo = yield getTMDBDetails(tmdbId, mediaType);
      let proxyUrl;
      if (mediaType === "tv" && seasonNum && episodeNum) {
        if (ossGroup) {
          proxyUrl = `${apiBase}/tv/${tmdbId}/oss=${ossGroup}/${seasonNum}/${episodeNum}?cookie=${encodeURIComponent(uiToken)}`;
        } else {
          proxyUrl = `${apiBase}/tv/${tmdbId}/${seasonNum}/${episodeNum}?cookie=${encodeURIComponent(uiToken)}`;
        }
      } else {
        proxyUrl = `${apiBase}/movie/${tmdbId}?cookie=${encodeURIComponent(uiToken)}`;
      }
      console.log(`[ShowBox] Querying proxy API: ${proxyUrl}`);
      let showboxId = null;
      let streams = [];
      try {
        const response = yield fetch(proxyUrl, { headers: WORKING_HEADERS });
        if (response.ok) {
          const data = yield response.json();
          streams = processShowBoxResponse(data, mediaInfo, mediaType, seasonNum, episodeNum);
          if (data.id || data.mid) {
            showboxId = data.id || data.mid;
          } else if (data.data && (data.data.id || data.data.mid)) {
            showboxId = data.data.id || data.data.mid;
          }
        }
      } catch (e) {
        console.log(`[ShowBox] Proxy server lookup failed/offline: ${e.message}`);
      }
      if (showboxId) {
        console.log(`[ShowBox] Resolving direct streams using in-built FebBox share extractor for ShowBox ID: ${showboxId}`);
        const directStreams = yield extractFebBoxShare(showboxId, mediaType, seasonNum, episodeNum, uiToken);
        if (directStreams.length > 0) {
          streams = streams.concat(directStreams);
        }
      }
      if (streams.length === 0) {
        console.log(`[ShowBox] No streams found.`);
        return [];
      }
      streams.sort(function(a, b) {
        const qualityOrder = {
          "Original": 6,
          "4K": 5,
          "1440p": 4,
          "1080p": 3,
          "720p": 2,
          "480p": 1,
          "360p": 0,
          "240p": -1,
          "Unknown": -2
        };
        return (qualityOrder[b.quality] || -2) - (qualityOrder[a.quality] || -2);
      });
      return streams;
    } catch (error) {
      console.error(`[ShowBox] Scraper execution failure: ${error.message}`);
      return [];
    }
  });
}
function onSettings() {
  return __async(this, null, function* () {
    return [
      { type: "header", label: "ShowBox Configuration" },
      {
        type: "text",
        isPassword: true,
        key: "uiToken",
        label: "FebBox UI Token (Cookie)",
        placeholder: "ui=...",
        description: "Go to febbox.com, login, and copy your 'ui' cookie value from your browser."
      },
      {
        type: "text",
        key: "ossGroup",
        label: "FebBox OSS Group (Optional)",
        placeholder: "",
        description: "Optional OSS group parameter."
      }
    ];
  });
}
module.exports = { getStreams, onSettings };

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
