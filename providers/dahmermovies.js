// Dahmer Movies Scraper for Nuvio Local Scrapers
// React Native compatible version

// Settings layout
async function onSettings() {
    return [
        { type: "header", label: "Quality Preferences" },
        { type: "toggle", key: "q2160", label: "Enable 4K (2160p)", defaultValue: true },
        { type: "toggle", key: "q1440", label: "Enable 2K (1440p)", defaultValue: true },
        { type: "toggle", key: "q1080", label: "Enable FHD (1080p)", defaultValue: true },
        { type: "toggle", key: "q720", label: "Enable HD (720p)", defaultValue: true },
        { type: "toggle", key: "q480", label: "Enable SD (480p)", defaultValue: true }
    ];
}

// Constants
const TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
const DAHMER_MOVIES_API = 'https://a.111477.xyz';
const TIMEOUT = 60000; // 60 seconds

// Quality mapping
const Qualities = {
    Unknown: 0,
    P144: 144,
    P240: 240,
    P360: 360,
    P480: 480,
    P720: 720,
    P1080: 1080,
    P1440: 1440,
    P2160: 2160
};

function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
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
    return Promise.race([fetch(url, fetchOptions), timeoutPromise]).then(
        (res) => { clearTimeout(timerId); return res; },
        (err) => { clearTimeout(timerId); throw err; }
    );
}

// Helper function to make HTTP requests
function makeRequest(url, options = {}) {
    const requestOptions = {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
            'Connection': 'keep-alive',
            ...options.headers
        },
        ...options
    };

    return fetchWithTimeout(url, requestOptions, options.timeout || 12000).then(function (response) {
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        return response;
    });
}

// Utility functions
function getEpisodeSlug(season = null, episode = null) {
    if (season === null && episode === null) {
        return ['', ''];
    }
    const seasonSlug = season < 10 ? `0${season}` : `${season}`;
    const episodeSlug = episode < 10 ? `0${episode}` : `${episode}`;
    return [seasonSlug, episodeSlug];
}

function getIndexQuality(str) {
    if (!str) return Qualities.Unknown;
    const match = str.match(/(\d{3,4})[pP]/);
    return match ? parseInt(match[1]) : Qualities.Unknown;
}

// Extract quality with codec information
function getQualityWithCodecs(str) {
    if (!str) return 'Unknown';

    // Extract base quality (resolution)
    const qualityMatch = str.match(/(\d{3,4})[pP]/);
    const baseQuality = qualityMatch ? `${qualityMatch[1]}p` : 'Unknown';

    // Extract codec information (excluding HEVC and bit depth)
    const codecs = [];
    const lowerStr = str.toLowerCase();

    // HDR formats
    if (lowerStr.includes('dv') || lowerStr.includes('dolby vision')) codecs.push('DV');
    if (lowerStr.includes('hdr10+')) codecs.push('HDR10+');
    else if (lowerStr.includes('hdr10') || lowerStr.includes('hdr')) codecs.push('HDR');

    // Special formats
    if (lowerStr.includes('remux')) codecs.push('REMUX');
    if (lowerStr.includes('imax')) codecs.push('IMAX');

    // Combine quality with codecs using pipeline separator
    if (codecs.length > 0) {
        return `${baseQuality} | ${codecs.join(' | ')}`;
    }

    return baseQuality;
}

function getIndexQualityTags(str, fullTag = false) {
    if (!str) return '';

    if (fullTag) {
        const match = str.match(/(.*)\.(?:mkv|mp4|avi)/i);
        return match ? match[1].trim() : str;
    } else {
        const match = str.match(/\d{3,4}[pP]\.?(.*?)\.(mkv|mp4|avi)/i);
        return match ? match[1].replace(/\./g, ' ').trim() : str;
    }
}

function encodeUrl(url) {
    try {
        return encodeURI(url);
    } catch (e) {
        return url;
    }
}

function decode(input) {
    try {
        return decodeURIComponent(input);
    } catch (e) {
        return input;
    }
}

// Function to resolve redirects and get the final direct URL
function resolveFinalUrl(startUrl) {
    const maxRedirects = 5;
    const referer = 'https://a.111477.xyz/';
    const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    const visited = new Set();

    function attemptResolve(url, count, retryCount = 0) {
        if (!url || count >= maxRedirects || visited.has(url)) {
            return Promise.resolve(url && !url.includes('111477.xyz') ? url : null);
        }
        visited.add(url);

        return fetchWithTimeout(url, {
            method: 'HEAD',
            redirect: 'manual',
            headers: {
                'User-Agent': userAgent,
                'Referer': referer
            }
        }, 8000).then(function (response) {
            if (response.status === 403) {
                return { url: null, blocked: true };
            }

            if (response.status === 429 && retryCount < 1) {
                return new Promise(resolve => setTimeout(resolve, 1500))
                    .then(() => attemptResolve(url, count, retryCount + 1));
            }

            if (response.status >= 300 && response.status < 400) {
                const location = response.headers.get('location');
                if (location) {
                    const nextUrl = location.startsWith('http')
                        ? location
                        : new URL(location, url).href;
                    return attemptResolve(nextUrl, count + 1);
                }
            }

            if (url.includes('111477.xyz') || response.status >= 400) {
                return { url: null, blocked: false };
            }

            return { url: url, blocked: false };
        }).catch(function () {
            return { url: null, blocked: false };
        });
    }

    return attemptResolve(startUrl, 0);
}

// Format file size from bytes to human readable format
function formatFileSize(sizeText) {
    if (!sizeText) return null;

    // If it's already formatted (contains GB, MB, etc.), return as is
    if (/\d+(\.\d+)?\s*(GB|MB|KB|TB)/i.test(sizeText)) {
        return sizeText;
    }

    // If it's a number (bytes), convert to human readable
    const bytes = parseInt(sizeText);
    if (isNaN(bytes)) return sizeText;

    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    if (bytes === 0) return '0 Bytes';

    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    const size = (bytes / Math.pow(1024, i)).toFixed(2);

    return `${size} ${sizes[i]}`;
}

// Parse HTML using basic string manipulation (React Native compatible)
function parseLinks(html) {
    const links = [];

    // Parse table rows to get both links and file sizes
    const rowRegex = /<tr[^>]*>(.*?)<\/tr>/gis;
    let rowMatch;

    while ((rowMatch = rowRegex.exec(html)) !== null) {
        const rowContent = rowMatch[1];

        // Extract link from the row
        const linkMatch = rowContent.match(/<a[^>]*href=["']([^"']*)["'][^>]*>([^<]*)<\/a>/i);
        if (!linkMatch) continue;

        const href = linkMatch[1];
        const text = linkMatch[2].trim();

        // Skip parent directory and empty links
        if (!text || href === '../' || text === '../') continue;

        // Extract file size from the same row - try multiple patterns
        let size = null;

        // Pattern 1: DahmerMovies specific - data-sort attribute with byte size
        const sizeMatch1 = rowContent.match(/<td[^>]*data-sort=["']?(\d+)["']?[^>]*>/i);
        if (sizeMatch1) {
            size = sizeMatch1[1]; // Use the data-sort value (bytes)
        }

        // Pattern 2: Standard Apache directory listing with filesize class
        if (!size) {
            const sizeMatch2 = rowContent.match(/<td[^>]*class=["']filesize["'][^>]*[^>]*>([^<]+)<\/td>/i);
            if (sizeMatch2) {
                size = sizeMatch2[1].trim();
            }
        }

        // Pattern 3: Look for size in any td element after the link (formatted sizes)
        if (!size) {
            const sizeMatch3 = rowContent.match(/<\/a><\/td>\s*<td[^>]*>([^<]+(?:GB|MB|KB|B|\d+\s*(?:GB|MB|KB|B)))<\/td>/i);
            if (sizeMatch3) {
                size = sizeMatch3[1].trim();
            }
        }

        // Pattern 4: Look for size anywhere in the row (more permissive)
        if (!size) {
            const sizeMatch4 = rowContent.match(/(\d+(?:\.\d+)?\s*(?:GB|MB|KB|B|bytes?))/i);
            if (sizeMatch4) {
                size = sizeMatch4[1].trim();
            }
        }

        links.push({ text, href, size });
    }

    // Fallback to simple link parsing if table parsing fails
    if (links.length === 0) {
        const linkRegex = /<a[^>]*href=["']([^"']*)["'][^>]*>([^<]*)<\/a>/gi;
        let match;

        while ((match = linkRegex.exec(html)) !== null) {
            const href = match[1];
            const text = match[2].trim();
            if (text && href && href !== '../' && text !== '../') {
                links.push({ text, href, size: null });
            }
        }
    }

    return links;
}

// Main Dahmer Movies fetcher function
function invokeDahmerMovies(title, year, season = null, episode = null) {
    console.log(`[DahmerMovies] Searching for: ${title} (${year})${season ? ` Season ${season}` : ''}${episode ? ` Episode ${episode}` : ''}`);

    const settings = globalThis.SCRAPER_SETTINGS || {};
    const allowed = [];
    if (settings.q2160 !== false) allowed.push(2160);
    if (settings.q1440 !== false) allowed.push(1440);
    if (settings.q1080 !== false) allowed.push(1080);
    if (settings.q720 !== false) allowed.push(720);
    if (settings.q480 !== false) allowed.push(480);

    // Construct URL based on content type (with proper encoding)
    const encodedUrl = season === null
        ? `${DAHMER_MOVIES_API}/movies/${encodeURIComponent(title.replace(/:/g, '') + ' (' + year + ')')}/`
        : `${DAHMER_MOVIES_API}/tvs/${encodeURIComponent(title.replace(/:/g, ' -'))}/${encodeURIComponent('Season ' + season)}/`;

    console.log(`[DahmerMovies] Fetching from: ${encodedUrl}`);

    return makeRequest(encodedUrl).then(function (response) {
        return response.text();
    }).then(function (html) {
        console.log(`[DahmerMovies] Response length: ${html.length}`);

        // Parse HTML to extract links
        const paths = parseLinks(html);
        console.log(`[DahmerMovies] Found ${paths.length} total links`);

        // Filter based on content type and quality settings
        let filteredPaths;
        if (season === null) {
            // For movies, filter by quality
            filteredPaths = paths.filter(path => {
                const q = getIndexQuality(path.text);
                return allowed.includes(q);
            });
            console.log(`[DahmerMovies] Filtered to ${filteredPaths.length} movie links (Allowed: ${allowed.join(', ')})`);
        } else {
            // For TV shows, filter by season and episode + quality
            const [seasonSlug, episodeSlug] = getEpisodeSlug(season, episode);
            const episodePattern = new RegExp(`S${seasonSlug}E${episodeSlug}`, 'i');
            filteredPaths = paths.filter(path => {
                if (!episodePattern.test(path.text)) return false;
                
                const q = getIndexQuality(path.text);
                return allowed.includes(q);
            });
            console.log(`[DahmerMovies] Filtered to ${filteredPaths.length} TV episode links (S${seasonSlug}E${episodeSlug}, Allowed: ${allowed.join(', ')})`);
        }

        if (filteredPaths.length === 0) {
            console.log('[DahmerMovies] No matching content found');
            return [];
        }

        // Function to sleep/delay
        const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

        // Process results sequentially without hanging on blocked redirectors
        const results = [];
        const maxLinks = 6;
        const pathsToProcess = filteredPaths.slice(0, maxLinks);

        async function processPaths() {
            for (const path of pathsToProcess) {
                const qualityWithCodecs = getQualityWithCodecs(path.text);

                // Construct proper URL
                let fullUrl;
                if (path.href.startsWith('http')) {
                    try {
                        const url = new URL(path.href);
                        fullUrl = `${url.protocol}//${url.host}${url.pathname}`;
                    } catch (error) {
                        fullUrl = path.href.replace(/ /g, '%20');
                    }
                } else if (path.href.startsWith('/')) {
                    const urlObj = new URL(DAHMER_MOVIES_API);
                    const encodedPath = path.href.split('/').map(p => encodeURIComponent(decode(p))).join('/');
                    fullUrl = `${urlObj.protocol}//${urlObj.host}${encodedPath}`;
                } else {
                    const baseUrl = encodedUrl.endsWith('/') ? encodedUrl : encodedUrl + '/';
                    const encodedPath = path.href.split('/').map(p => encodeURIComponent(decode(p))).join('/');
                    fullUrl = baseUrl + encodedPath;
                }

                try {
                    const res = await resolveFinalUrl(fullUrl);
                    if (res && res.blocked) {
                        console.log('[DahmerMovies] Redirector returned HTTP 403 (Cloudflare gate) - aborting remaining hops');
                        break;
                    }
                    if (res && res.url) {
                        results.push({
                            name: "DahmerMovies",
                            title: path.text,
                            url: res.url,
                            quality: qualityWithCodecs,
                            size: formatFileSize(path.size),
                            type: "direct",
                            headers: {
                                'User-Agent': 'Mozilla/5.0 (Android) ExoPlayer',
                                'Referer': DAHMER_MOVIES_API + '/'
                            },
                            provider: "dahmermovies",
                            filename: path.text
                        });
                    }

                    await sleep(300);
                } catch (e) {
                    console.log(`[DahmerMovies] Failed to resolve ${fullUrl}`);
                }
            }
            
            // Sort by quality (highest first)
            results.sort((a, b) => {
                const qualityA = getIndexQuality(a.filename);
                const qualityB = getIndexQuality(b.filename);
                return qualityB - qualityA;
            });

            console.log(`[DahmerMovies] Successfully processed ${results.length} streams`);
            return results;
        }

        return processPaths();

    }).catch(function (error) {
        if (error.name === 'AbortError') {
            console.log('[DahmerMovies] Request timeout - server took too long to respond');
        } else {
            console.log(`[DahmerMovies] Error: ${error.message}`);
        }
        return [];
    });
}

// Main function to get streams for TMDB content
function getStreams(tmdbId, mediaType = 'movie', seasonNum = null, episodeNum = null) {
    console.log(`[DahmerMovies] Fetching streams for TMDB ID: ${tmdbId}, Type: ${mediaType}${seasonNum ? `, S${seasonNum}E${episodeNum}` : ''}`);

    // Get TMDB info
    const tmdbUrl = `https://api.themoviedb.org/3/${mediaType === 'tv' ? 'tv' : 'movie'}/${tmdbId}?api_key=${TMDB_API_KEY}`;
    return makeRequest(tmdbUrl).then(function (tmdbResponse) {
        return tmdbResponse.json();
    }).then(function (tmdbData) {
        const title = mediaType === 'tv' ? tmdbData.name : tmdbData.title;
        const year = mediaType === 'tv' ? tmdbData.first_air_date?.substring(0, 4) : tmdbData.release_date?.substring(0, 4);

        if (!title) {
            throw new Error('Could not extract title from TMDB response');
        }

        console.log(`[DahmerMovies] TMDB Info: "${title}" (${year})`);

        // Call the main scraper function
        return invokeDahmerMovies(
            title,
            year ? parseInt(year) : null,
            seasonNum,
            episodeNum
        );

    }).catch(function (error) {
        console.error(`[DahmerMovies] Error in getStreams: ${error.message}`);
        return [];
    });
}

// Export the main function
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { getStreams, onSettings };
} else {
    // For React Native environment
    global.getStreams = getStreams;
    global.onSettings = onSettings;
}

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
