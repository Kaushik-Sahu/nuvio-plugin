// MalluMV scraper for Nuvio
// Scrapes content from mallumv.study with multi-step download link extraction

// Constants
const TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c"; // This will be replaced by Nuvio
const BASE_URL = 'https://mallumv.study';

// Temporarily disable URL validation for faster results
global.URL_VALIDATION_ENABLED = true;

// Required headers for playback (following README format)
const WORKING_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept': 'video/webm,video/ogg,video/*;q=0.9,application/ogg;q=0.7,audio/*;q=0.6,*/*;q=0.5',
    'Accept-Language': 'en-US,en;q=0.9',
    'Accept-Encoding': 'identity',
    'Origin': 'https://mallumv.study',
    'Referer': 'https://mallumv.study/',
    'Sec-Fetch-Dest': 'video',
    'Sec-Fetch-Mode': 'no-cors',
    'Sec-Fetch-Site': 'cross-site',
    'DNT': '1'
};

function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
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

// === HubCloud Extractor Functions (from DVDPlay) ===

// Utility functions for HubCloud
function getBaseUrl(url) {
    try {
        const urlObj = new URL(url);
        return `${urlObj.protocol}//${urlObj.host}`;
    } catch (e) {
        return '';
    }
}

// Base64 and encoding utilities
function base64Decode(str) {
    try {
        return decodeURIComponent(escape(atob(str)));
    } catch (e) {
        return '';
    }
}

function base64Encode(str) {
    try {
        return btoa(unescape(encodeURIComponent(str)));
    } catch (e) {
        return '';
    }
}

function rot13(str) {
    return (str || '').replace(/[A-Za-z]/g, function (char) {
        var start = char <= 'Z' ? 65 : 97;
        return String.fromCharCode(((char.charCodeAt(0) - start + 13) % 26) + start);
    });
}

function getIndexQuality(str) {
    const match = (str || '').match(/(\d{3,4})[pP]/);
    return match ? parseInt(match[1]) : null;
}

function cleanTitle(title) {
    const decodedTitle = decodeFilename(title);
    const parts = decodedTitle.split(/[.\-_]/);

    const qualityTags = ['WEBRip', 'WEB-DL', 'WEB', 'BluRay', 'HDRip', 'DVDRip', 'HDTV', 'CAM', 'TS', 'R5', 'DVDScr', 'BRRip', 'BDRip', 'DVD', 'PDTV', 'HD'];
    const audioTags = ['AAC', 'AC3', 'DTS', 'MP3', 'FLAC', 'DD5', 'EAC3', 'Atmos'];
    const subTags = ['ESub', 'ESubs', 'Subs', 'MultiSub', 'NoSub', 'EnglishSub', 'HindiSub'];
    const codecTags = ['x264', 'x265', 'H264', 'HEVC', 'AVC'];

    const startIndex = parts.findIndex(part =>
        qualityTags.some(tag => part.toLowerCase().includes(tag.toLowerCase()))
    );

    const endIndex = parts.map((part, index) => {
        const hasTag = [...subTags, ...audioTags, ...codecTags].some(tag =>
            part.toLowerCase().includes(tag.toLowerCase())
        );
        return hasTag ? index : -1;
    }).filter(index => index !== -1).pop() || -1;

    if (startIndex !== -1 && endIndex !== -1 && endIndex >= startIndex) {
        return parts.slice(startIndex, endIndex + 1).join('.');
    } else if (startIndex !== -1) {
        return parts.slice(startIndex).join('.');
    } else {
        return parts.slice(-3).join('.');
    }
}

function decodeFilename(filename) {
    if (!filename) return filename;

    try {
        let decoded = filename;

        if (decoded.startsWith('UTF-8')) {
            decoded = decoded.substring(5);
        }

        decoded = decodeURIComponent(decoded);

        return decoded;
    } catch (error) {
        return filename;
    }
}

function getFilenameFromUrl(url) {
    return new Promise((resolve) => {
        try {
            if (/X-Amz-Signature=|r2\.cloudflarestorage\.com/i.test(url)) {
                const urlObj = new URL(url);
                const lastPart = (urlObj.pathname.split('/').pop() || '').replace(/\.[^.]+$/, '');
                resolve(decodeFilename(lastPart) || null);
                return;
            }
            fetchWithTimeout(url, { method: 'HEAD' }, 5000)
                .then(response => {
                    const contentDisposition = response.headers.get('content-disposition');
                    let filename = null;

                    if (contentDisposition) {
                        const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
                        if (filenameMatch && filenameMatch[1]) {
                            filename = filenameMatch[1].replace(/["']/g, '');
                        }
                    }

                    if (!filename) {
                        const urlObj = new URL(url);
                        const pathParts = urlObj.pathname.split('/');
                        filename = pathParts[pathParts.length - 1];
                        if (filename && filename.includes('.')) {
                            filename = filename.replace(/\.[^.]+$/, '');
                        }
                    }

                    const decodedFilename = decodeFilename(filename);
                    resolve(decodedFilename || null);
                })
                .catch(() => resolve(null));
        } catch (error) {
            resolve(null);
        }
    });
}

// Main HubCloud extraction function (from DVDPlay)
function extractHubCloudLinks(url, referer = 'HubCloud') {
    var origin;
    try { origin = new URL(url).origin; } catch (e) { origin = ''; }

    // Helper function for absolute URL resolution
    function toAbsolute(href, base) {
        try {
            return new URL(href, base).href;
        } catch (e) {
            return href;
        }
    }

    return makeHTTPRequest(url, { parseHTML: true })
        .then(response => {
            const $ = response.$;

            var href;
            if (url.indexOf('hubcloud.php') !== -1) {
                href = url;
            } else {
                var rawHref = $('#download').attr('href') || $('a[href*="hubcloud.php"]').attr('href') || $('.download-btn').attr('href');
                if (!rawHref) {
                    var scriptUrlMatch = $.html().match(/var\s+url\s*=\s*['"]([^'"]*)['"]/);
                    if (scriptUrlMatch && scriptUrlMatch[1]) rawHref = scriptUrlMatch[1];
                }
                if (rawHref) {
                    href = toAbsolute(rawHref, origin);
                } else {
                    var tokenMatch = url.match(/\/video\/([^\/\?]+)(\?token=([^&\s]+))?/);
                    if (tokenMatch) {
                        var videoId = tokenMatch[1];
                        var token = tokenMatch[3];
                        if (token) {
                            href = origin + '/video/' + videoId + '?token=' + token;
                        } else {
                            var tokenFromPage = $.html().match(/token=([^"'\s&]+)/);
                            href = tokenFromPage ? (origin + '/video/' + videoId + '?token=' + tokenFromPage[1]) : url;
                        }
                    } else {
                        var fallbackHref = $('a[href*="download"]').attr('href');
                        if (!fallbackHref) throw new Error('Download element not found');
                        href = toAbsolute(fallbackHref, origin);
                    }
                }
            }

            return makeHTTPRequest(href, { parseHTML: true }).then(function (secondResponse) {
                return { firstResponse: response, secondResponse: secondResponse, href: href };
            });
        })
        .then(response => {
            const $$ = response.secondResponse.$; // Use $$ for the second cheerio instance like 4KHDHub
            const href = response.href;

            function resolveHubCloudUrl(url, visited = new Set(), depth = 0) {
                if (!url || depth >= 6 || visited.has(url)) {
                    return Promise.resolve(url);
                }
                visited.add(url);
                console.log(`[MalluMV] Resolving HubCloud URL: ${url.substring(0, 50)}...`);

                if (url.includes('link=')) {
                    const raw = url.substring(url.indexOf('link=') + 5).split('&')[0];
                    if (raw) {
                        try {
                            return Promise.resolve(decodeURIComponent(raw));
                        } catch (e) {
                            return Promise.resolve(raw);
                        }
                    }
                }

                if (url.includes('r2.cloudflarestorage.com') || url.includes('r2.dev') || url.includes('video-downloads.googleusercontent.com')) {
                    return Promise.resolve(url);
                }

                return fetchWithTimeout(url, {
                    method: 'GET',
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                        'Referer': href,
                        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
                    },
                    redirect: 'manual'
                }, 10000).then(response => {
                    if (response.status >= 300 && response.status < 400) {
                        const location = response.headers.get('location');
                        if (location) {
                            return resolveHubCloudUrl(toAbsolute(location, url), visited, depth + 1);
                        }
                    }

                    if (response.status === 200 && response.headers.get('content-type')?.includes('video/')) {
                        return url;
                    }

                    if (response.status === 200) {
                        return response.text().then(text => {
                            const directUrlMatch = text.match(/(https?:\/\/[^"'\s]+\.r2\.cloudflarestorage\.com[^"'\s]*)/);
                            if (directUrlMatch) return directUrlMatch[1];

                            const otherDirectMatch = text.match(/(https?:\/\/[^"'\s]+\/[^"'\s]*\.(mkv|mp4|avi|m4v)[^"'\s]*)/i);
                            if (otherDirectMatch) return otherDirectMatch[1];

                            const cloudStorageMatch = text.match(/(https?:\/\/[^"'\s]*(?:video-downloads\.googleusercontent\.com|pixeldra(?:in)?\.(?:net|dev)|sharepoint\.com)[^"'\s]*)/i);
                            if (cloudStorageMatch && cloudStorageMatch[1] !== url) {
                                return resolveHubCloudUrl(cloudStorageMatch[1], visited, depth + 1);
                            }

                            return url;
                        });
                    }

                    return url;
                }).catch(() => url);
            }

            function buildTask(buttonText, buttonLink, headerDetails, size, quality) {
                const qualityLabel = quality ? (' - ' + quality + 'p') : ' - Unknown';

                if (buttonLink.includes('hbplay.pages.dev') && buttonLink.includes('u=')) {
                    try {
                        let uVal = new URL(buttonLink).searchParams.get('u') || '';
                        uVal = uVal.replace(/-/g, '+').replace(/_/g, '/');
                        while (uVal.length % 4 !== 0) uVal += '=';
                        const decodedUrl = base64Decode(uVal).trim();
                        if (/^https?:\/\//i.test(decodedUrl)) buttonLink = decodedUrl;
                    } catch (e) {}
                }

                // Pixeldrain normalization (from 4KHDHub)
                const pd = buttonLink.match(/pixeldra(?:in)?\.(?:net|dev)\/(?:file|u)\/([a-zA-Z0-9]+)/);
                if (pd && pd[1]) buttonLink = 'https://pixeldrain.net/api/file/' + pd[1] + '?download';

                const needsResolve =
                    buttonLink.includes('.fans/?id=') ||
                    buttonLink.includes('.workers.dev/?id=') ||
                    buttonLink.includes('hubcloud.mov/?id=') ||
                    buttonLink.includes('dl.php?link=') ||
                    buttonText.toLowerCase().includes('10gbps');

                if (needsResolve) {
                    return resolveHubCloudUrl(buttonLink)
                        .then(resolvedUrl => {
                            if (resolvedUrl && resolvedUrl.includes('.workers.dev/?id=') &&
                                !resolvedUrl.includes('r2.cloudflarestorage.com') &&
                                !resolvedUrl.includes('video-downloads.googleusercontent.com') &&
                                !resolvedUrl.includes('dl.php?link=')) {
                                return resolveHubCloudUrl(resolvedUrl);
                            }
                            return resolvedUrl;
                        })
                        .then(resolvedUrl => {
                            return getFilenameFromUrl(resolvedUrl)
                                .then(actualFilename => {
                                    const displayFilename = actualFilename || headerDetails || 'Unknown';
                                    const titleParts = [];
                                    if (displayFilename) titleParts.push(displayFilename);
                                    if (size) titleParts.push(size);
                                    const finalTitle = titleParts.join('\n');

                                    let name;
                                    if (buttonText.includes('FSL Server')) name = 'MalluMV - FSL Server' + qualityLabel;
                                    else if (buttonText.includes('S3 Server')) name = 'MalluMV - S3 Server' + qualityLabel;
                                    else if (/pixeldra/i.test(buttonText) || /pixeldra/i.test(buttonLink)) name = 'MalluMV - Pixeldrain' + qualityLabel;
                                    else if (buttonText.includes('Download File')) name = 'MalluMV - HubCloud' + qualityLabel;
                                    else name = 'MalluMV - HubCloud' + qualityLabel;

                                    return {
                                        name: name,
                                        title: finalTitle,
                                        url: resolvedUrl,
                                        quality: quality ? quality + 'p' : 'Unknown',
                                        size: size || 'Unknown',
                                        headers: WORKING_HEADERS,
                                        provider: 'mallumv'
                                    };
                                })
                                .catch(() => {
                                    const displayFilename = headerDetails || 'Unknown';
                                    const titleParts = [];
                                    if (displayFilename) titleParts.push(displayFilename);
                                    if (size) titleParts.push(size);
                                    const finalTitle = titleParts.join('\n');

                                    const name = 'MalluMV - HubCloud' + qualityLabel;
                                    return {
                                        name: name,
                                        title: finalTitle,
                                        url: resolvedUrl,
                                        quality: quality ? quality + 'p' : 'Unknown',
                                        size: size || 'Unknown',
                                        headers: WORKING_HEADERS,
                                        provider: 'mallumv'
                                    };
                                });
                        });
                }

                return getFilenameFromUrl(buttonLink)
                    .then(actualFilename => {
                        const displayFilename = actualFilename || headerDetails || 'Unknown';
                        const titleParts = [];
                        if (displayFilename) titleParts.push(displayFilename);
                        if (size) titleParts.push(size);
                        const finalTitle = titleParts.join('\n');

                        let name;
                        if (buttonText.includes('FSL Server')) name = 'MalluMV - FSL Server' + qualityLabel;
                        else if (buttonText.includes('S3 Server')) name = 'MalluMV - S3 Server' + qualityLabel;
                        else if (/pixeldra/i.test(buttonText) || /pixeldra/i.test(buttonLink)) name = 'MalluMV - Pixeldrain' + qualityLabel;
                        else if (buttonText.includes('Download File')) name = 'MalluMV - HubCloud' + qualityLabel;
                        else name = 'MalluMV - HubCloud' + qualityLabel;

                        return {
                            name: name,
                            title: finalTitle,
                            url: buttonLink,
                            quality: quality ? quality + 'p' : 'Unknown',
                            size: size || 'Unknown',
                            headers: WORKING_HEADERS,
                            provider: 'mallumv'
                        };
                    })
                    .catch(() => {
                        const displayFilename = headerDetails || 'Unknown';
                        const titleParts = [];
                        if (displayFilename) titleParts.push(displayFilename);
                        if (size) titleParts.push(size);
                        const finalTitle = titleParts.join('\n');

                        const name = 'MalluMV - HubCloud' + qualityLabel;
                        return {
                            name: name,
                            title: finalTitle,
                            url: buttonLink,
                            quality: quality ? quality + 'p' : 'Unknown',
                            size: size || 'Unknown',
                            headers: WORKING_HEADERS,
                            provider: 'mallumv'
                        };
                    });
            }

            // Iterate per card to capture per-quality sections (from 4KHDHub)
            const tasks = [];
            const cards = $$('.card');
            if (cards.length > 0) {
                cards.each(function (ci, card) {
                    const $card = $$(card);
                    const header = $card.find('div.card-header').text() || $$('div.card-header').first().text() || '';
                    const size = $card.find('i#size').text() || $$('i#size').first().text() || '';
                    const quality = getIndexQuality(header);
                    const headerDetails = cleanTitle(header);

                    let localBtns = $card.find('div.card-body h2 a.btn');
                    if (localBtns.length === 0) localBtns = $card.find('a.btn, .btn, a[href]');

                    localBtns.each(function (i, el) {
                        const $btn = $$(el);
                        const text = ($btn.text() || '').trim();
                        let link = $btn.attr('href');

                        if (!link || /magnet:|t3dl\.php|\/tg\/|t\.me\/|transfer\.it|fuckingfast\.net/i.test(link)) return;
                        link = toAbsolute(link, href);

                        // Only consider plausible buttons (from 4KHDHub)
                        const isPlausible = /(hubcloud|hubdrive|pixeldra|buzz|10gbps|workers\.dev|r2\.dev|r2\.cloudflarestorage|hbplay\.pages\.dev|download|api\/file)/i.test(link) ||
                            text.toLowerCase().includes('download') || text.toLowerCase().includes('fsl') || text.toLowerCase().includes('10gbps');

                        if (!isPlausible) return;

                        tasks.push(buildTask(text, link, headerDetails, size, quality));
                    });
                });
            }

            // Fallback: whole page buttons (from 4KHDHub)
            if (tasks.length === 0) {
                let buttons = $$('div.card-body h2 a.btn');
                if (buttons.length === 0) {
                    const altSelectors = ['a.btn', '.btn', 'a[href]'];
                    for (const selector of altSelectors) {
                        buttons = $$(selector);
                        if (buttons.length > 0) break;
                    }
                }

                const size = $$('i#size').first().text() || '';
                const header = $$('div.card-header').first().text() || '';
                const quality = getIndexQuality(header);
                const headerDetails = cleanTitle(header);

                buttons.each(function (i, el) {
                    const $btn = $$(el);
                    const text = ($btn.text() || '').trim();
                    let link = $btn.attr('href');

                    if (!link || /magnet:|t3dl\.php|\/tg\/|t\.me\/|transfer\.it|fuckingfast\.net/i.test(link)) return;
                    link = toAbsolute(link, href);
                    const isPlausible = /(hubcloud|hubdrive|pixeldra|buzz|10gbps|workers\.dev|r2\.dev|r2\.cloudflarestorage|hbplay\.pages\.dev|api\/file)/i.test(link) ||
                        /download|fsl|10gbps/i.test(text);
                    if (!isPlausible) return;

                    tasks.push(buildTask(text, link, headerDetails, size, quality));
                });
            }

            if (tasks.length === 0) return [];
            return Promise.all(tasks).then(arr => (arr || []).filter(x => !!x));
        })
        .catch(error => {
            console.error(`[MalluMV] HubCloud extraction error for ${url}:`, error.message);
            return [];
        });
}

// Utility functions (reused from DVDPlay)
function normalizeTitle(title) {
    return (title || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function calculateSimilarity(str1, str2) {
    var s1 = normalizeTitle(str1);
    var s2 = normalizeTitle(str2);
    if (s1 === s2) return 1.0;
    var len1 = s1.length;
    var len2 = s2.length;
    if (len1 === 0) return len2 === 0 ? 1.0 : 0.0;
    if (len2 === 0) return 0.0;
    var matrix = Array(len1 + 1).fill(null).map(function () { return Array(len2 + 1).fill(0); });
    for (var i = 0; i <= len1; i++) matrix[i][0] = i;
    for (var j = 0; j <= len2; j++) matrix[0][j] = j;
    for (i = 1; i <= len1; i++) {
        for (j = 1; j <= len2; j++) {
            var cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
            matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
        }
    }
    var maxLen = Math.max(len1, len2);
    return (maxLen - matrix[len1][len2]) / maxLen;
}

function findBestMatch(results, query, targetYear = null) {
    if (!results || results.length === 0) return null;
    const normQuery = normalizeTitle(query);
    const queryWords = normQuery.split(/\s+/).filter(Boolean);
    const parsedTargetYear = targetYear ? parseInt(targetYear, 10) : null;

    var scored = results.map(function (r) {
        var cleanCandidate = (r.title || '')
            .replace(/\((?:19|20)\d{2}\).*$/, '')
            .replace(/\[[^\]]+\]/g, '')
            .trim();
        var normCand = normalizeTitle(cleanCandidate || r.title);
        var candWords = normCand.split(/\s+/).filter(Boolean);
        var score = 0;

        if (normCand === normQuery) score += 100;
        var sim = calculateSimilarity(normCand, normQuery);
        score += sim * 50;
        if (normCand.indexOf(normQuery) !== -1) score += 20;
        if (queryWords.length > 0 && queryWords.every(function (w) { return candWords.includes(w); })) {
            score += 25;
        }
        var extraWords = candWords.filter(function (w) { return !queryWords.includes(w); });
        score -= extraWords.length * 10;

        if (parsedTargetYear) {
            var ym = (r.title || '').match(/\b(19\d{2}|20\d{2})\b/);
            if (ym) {
                var diff = Math.abs(parseInt(ym[1], 10) - parsedTargetYear);
                if (diff === 0) score += 40;
                else if (diff === 1) score += 15;
                else score -= 60;
            }
        }
        return { item: r, score: score, sim: sim };
    });
    scored.sort(function (a, b) { return b.score - a.score; });

    const bestMatch = scored[0];
    if (!bestMatch || bestMatch.score < 20) {
        console.log(`[MalluMV] Rejecting weak best match "${bestMatch && bestMatch.item ? bestMatch.item.title : 'none'}" (score=${bestMatch ? bestMatch.score.toFixed(1) : 0}) for "${query}"`);
        return null;
    }

    return bestMatch.item;
}

function parseQualityForSort(qualityString) {
    const match = (qualityString || '').match(/(\d{3,4})p/i);
    return match ? parseInt(match[1], 10) : 0;
}

function parseSizeForSort(sizeString) {
    if (!sizeString) return 0;

    const match = sizeString.match(/(\d+(?:\.\d+)?)\s*(GB|MB)/i);
    if (!match) return 0;

    const value = parseFloat(match[1]);
    const unit = match[2].toUpperCase();

    // Convert everything to MB for comparison
    if (unit === 'GB') {
        return value * 1024; // Convert GB to MB
    } else if (unit === 'MB') {
        return value;
    }

    return 0;
}

// Extract quality from text - improved to handle numeric values and normalize labels
// Extract quality from text - improved to handle numeric values and normalize labels
function extractQuality(text) {
    if (!text) return 'Unknown';

    // First, look for specific resolution values (prioritize these)
    const resolutionMatch = text.match(/(4K|2160p|1080p|720p|480p|360p)/i);
    if (resolutionMatch) {
        const quality = resolutionMatch[1].toUpperCase();
        // Normalize 4K to standard format
        if (quality === '4K') return '4K';
        return quality;
    }

    // Look for numeric quality values followed by 'p' (e.g., 2160p, 1080p) - stricter check
    const strictNumericMatch = text.match(/(\d{3,4})[pP]/);
    if (strictNumericMatch) {
        const numericValue = parseInt(strictNumericMatch[1], 10);
        if (numericValue >= 2160) return '4K';
        else if (numericValue >= 1440) return '1440p';
        else if (numericValue >= 1080) return '1080p';
        else if (numericValue >= 720) return '720p';
        else if (numericValue >= 480) return '480p';
        else if (numericValue >= 360) return '360p';
        else if (numericValue >= 240) return '240p';
    }

    // If no specific resolution found, look for quality indicators
    const qualityMatch = text.match(/(WEB-DL|BluRay|HDRip|DVDRip|HDTV|CAM|TS|R5|DVDScr|BRRip|BDRip|DVD|PDTV|HD)/i);
    if (qualityMatch) {
        return qualityMatch[1];
    }

    return 'Unknown';
}

// Extract size from text
function extractSize(text) {
    const sizeMatch = (text || '').match(/(\d+(?:\.\d+)?)\s*(GB|MB)/i);
    return sizeMatch ? sizeMatch[1] + sizeMatch[2] : null;
}

// Get service name from URL
function getServiceName(url) {
    try {
        const urlObj = new URL(url);
        const hostname = urlObj.hostname.toLowerCase();

        if (hostname.includes('sharepoint')) return 'OneDrive';
        if (hostname.includes('hubcloud')) return 'HubCloud';
        if (hostname.includes('pixeldrain')) return 'Pixeldrain';
        if (hostname.includes('gofile')) return 'GoFile';

        // Extract domain name for unknown services
        const parts = hostname.split('.');
        if (parts.length >= 2) {
            return parts[parts.length - 2].charAt(0).toUpperCase() + parts[parts.length - 2].slice(1);
        }

        return 'Unknown Service';
    } catch (error) {
        return 'Unknown Service';
    }
}

// Helper function for HTTP requests with HTML parsing support
function makeHTTPRequest(url, options = {}) {
    return new Promise((resolve, reject) => {
        const defaultHeaders = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Mode': 'navigate',
            'Sec-Fetch-Site': 'none'
        };

        const fetchOptions = {
            method: options.method || 'GET',
            headers: {
                ...defaultHeaders,
                ...options.headers
            },
            redirect: 'follow'
        };

        fetchWithTimeout(url, fetchOptions, options.timeout || 12000)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                return response.text().then(data => {
                    if (options.parseHTML && data) {
                        const cheerio = require('cheerio-without-node-native');
                        const $ = cheerio.load(data);
                        resolve({ $: $, body: data, statusCode: response.status, headers: Object.fromEntries(response.headers) });
                    } else {
                        resolve({ body: data, statusCode: response.status, headers: Object.fromEntries(response.headers) });
                    }
                });
            })
            .catch(error => {
                console.error(`[MalluMV] Request failed for ${url}: ${error.message}`);
                reject(error);
            });
    });
}

// Search for content on MalluMV
function searchContent(title, year, mediaType) {
    const cleanQuery = title.replace(/[:\-–—]+/g, ' ').replace(/\s+/g, ' ').trim();
    const queries = [title.trim()];
    if (cleanQuery && cleanQuery.toLowerCase() !== title.trim().toLowerCase()) {
        queries.push(cleanQuery);
    }

    function runQuery(idx) {
        if (idx >= queries.length) return Promise.resolve([]);
        const searchQuery = queries[idx];
        const searchUrl = `${BASE_URL}/search.php?q=${encodeURIComponent(searchQuery)}`;
        console.log(`[MalluMV] Searching for: "${searchQuery}" at ${searchUrl}`);

        return makeHTTPRequest(searchUrl)
            .then(response => response.body)
            .then(html => {
                if (html.includes('No Result Found. Showing Recent Movies:')) {
                    return runQuery(idx + 1);
                }

                const results = [];
                const seen = new Set();
                const moviePageRegex = /<a[^>]*href=["'](\/?movie\/\d+\/[^"']+\.xhtml)["'][^>]*>([\s\S]*?)<\/a>/gi;
                let match;

                while ((match = moviePageRegex.exec(html)) !== null) {
                    const relPath = match[1].startsWith('/') ? match[1] : '/' + match[1];
                    const movieUrl = new URL(relPath, BASE_URL).href;
                    if (seen.has(movieUrl)) continue;
                    seen.add(movieUrl);

                    const extractedTitle = match[2]
                        .replace(/<[^>]+>/g, ' ')
                        .replace(/»/g, '')
                        .replace(/\s+/g, ' ')
                        .trim();

                    results.push({
                        title: extractedTitle || searchQuery,
                        url: movieUrl
                    });
                }

                console.log(`[MalluMV] Found ${results.length} search results`);
                if (results.length > 0) return results;
                return runQuery(idx + 1);
            })
            .catch(error => {
                console.log(`[MalluMV] Search failed: ${error.message}`);
                return runQuery(idx + 1);
            });
    }

    return runQuery(0);
}

// Extract download links from movie page
function extractDownloadLinks(pageUrl) {
    console.log(`[MalluMV] Extracting download links from: ${pageUrl}`);

    return makeHTTPRequest(pageUrl)
        .then(response => response.body)
        .then(html => {
            const downloadLinks = [];
            const seenUrls = new Set();

            function cleanText(raw) {
                return (raw || '')
                    .replace(/<[^>]+>/g, ' ')
                    .replace(/&raquo;/g, '»')
                    .replace(/&amp;/g, '&')
                    .replace(/&lt;/g, '<')
                    .replace(/&gt;/g, '>')
                    .replace(/&quot;/g, '"')
                    .replace(/&#39;/g, "'")
                    .replace(/\s+/g, ' ')
                    .trim();
            }

            // 1. Direct /internal/ links (current mallumv.study movie page layout)
            const internalRegex = /<a[^>]*href=["'](\/?internal\/\d+\/\d+\/[^"']+\.xhtml)["'][^>]*>([\s\S]*?)<\/a>/gi;
            let match;
            while ((match = internalRegex.exec(html)) !== null) {
                const relPath = match[1].startsWith('/') ? match[1] : '/' + match[1];
                const internalUrl = new URL(relPath, BASE_URL).href;
                if (seenUrls.has(internalUrl)) continue;
                seenUrls.add(internalUrl);
                const fullTitle = cleanText(match[2]);
                downloadLinks.push({
                    url: internalUrl,
                    isInternal: true,
                    text: fullTitle,
                    quality: extractQuality(fullTitle),
                    size: extractSize(fullTitle),
                    fullTitle: fullTitle
                });
            }

            // 2. Confirm links (legacy layout)
            const confirmRegex = /\[»\s*([^\]]+)\]\((\/?confirm\/\d+\/\d+\/[^)]+\.xhtml)\)/g;
            while ((match = confirmRegex.exec(html)) !== null) {
                const relPath = match[2].startsWith('/') ? match[2] : '/' + match[2];
                const confirmUrl = new URL(relPath, BASE_URL).href;
                if (seenUrls.has(confirmUrl)) continue;
                seenUrls.add(confirmUrl);
                const fullTitle = cleanText(match[1]);
                downloadLinks.push({
                    url: confirmUrl,
                    isInternal: false,
                    text: fullTitle,
                    quality: extractQuality(fullTitle),
                    size: extractSize(fullTitle),
                    fullTitle: fullTitle
                });
            }

            if (downloadLinks.length === 0) {
                const fallbackRegex = /<a[^>]*href=["'](\/?confirm\/\d+\/\d+\/[^"']+\.xhtml)["'][^>]*>([\s\S]*?)<\/a>/gi;
                while ((match = fallbackRegex.exec(html)) !== null) {
                    const relPath = match[1].startsWith('/') ? match[1] : '/' + match[1];
                    const confirmUrl = new URL(relPath, BASE_URL).href;
                    if (seenUrls.has(confirmUrl)) continue;
                    seenUrls.add(confirmUrl);
                    const fullTitle = cleanText(match[2]);
                    downloadLinks.push({
                        url: confirmUrl,
                        isInternal: false,
                        text: fullTitle,
                        quality: extractQuality(fullTitle),
                        size: extractSize(fullTitle),
                        fullTitle: fullTitle
                    });
                }
            }

            console.log(`[MalluMV] Found ${downloadLinks.length} download links`);
            return downloadLinks;
        })
        .catch(error => {
            console.error(`[MalluMV] Error extracting download links from ${pageUrl}: ${error.message}`);
            return [];
        });
}

// Process confirm page to get internal page URL
function processConfirmLink(confirmPageUrl) {
    console.log(`[MalluMV] Processing confirm page: ${confirmPageUrl}`);

    return makeHTTPRequest(confirmPageUrl)
        .then(response => response.body)
        .then(html => {
            // Look for the "Confirm Download" link that leads to internal page
            const internalMatch = html.match(/<a class="touch" href="(\/internal\/\d+\/\d+\/[^"]+\.xhtml)">/);

            if (internalMatch) {
                const internalUrl = new URL(internalMatch[1], BASE_URL).href;
                console.log(`[MalluMV] Found internal page URL: ${internalUrl}`);
                return internalUrl;
            } else {
                console.log(`[MalluMV] No internal page URL found in confirm page`);
                return null;
            }
        })
        .catch(error => {
            console.error(`[MalluMV] Error processing confirm link ${confirmPageUrl}: ${error.message}`);
            return null;
        });
}

// Process internal page to get final download URL
function processInternalLink(internalPageUrl, quality, size, fullTitle) {
    console.log(`[MalluMV] Processing internal page: ${internalPageUrl}`);

    return makeHTTPRequest(internalPageUrl)
        .then(response => response.body)
        .then(html => {
            // Also collect direct Pixeldrain link as fallback/additional fast mirror
            const pdMatch = html.match(/href=["'](https?:\/\/[^"']*pixeldra(?:in)?\.[^"']+\/(?:u|file)\/([a-zA-Z0-9]+))["']/i);
            const pdStream = pdMatch ? [{
                name: `MalluMV - Pixeldrain${quality ? ' - ' + quality : ''}`,
                title: fullTitle || `${quality || 'Unknown'} Quality`,
                url: `https://pixeldrain.net/api/file/${pdMatch[2]}?download`,
                quality: quality || 'Unknown',
                size: size || 'Unknown',
                headers: WORKING_HEADERS,
                provider: 'mallumv'
            }] : [];

            // Check for HubCloud links FIRST
            const hubCloudMatch = html.match(/href=["'](https?:\/\/[^"']*hubcloud\.[^"']+)["']/i);
            if (hubCloudMatch) {
                const hubCloudUrl = hubCloudMatch[1];
                console.log(`[MalluMV] Found HubCloud URL, extracting streams...`);

                return extractHubCloudLinks(hubCloudUrl, 'MalluMV')
                    .then(streams => {
                        const mapped = streams.map(stream => {
                            const finalQuality = quality || stream.quality;
                            let newName = stream.name.replace('DVDPlay', 'MalluMV');

                            if (finalQuality && finalQuality !== 'Unknown') {
                                if (newName.includes(' - Unknown')) {
                                    newName = newName.replace(' - Unknown', ' - ' + finalQuality);
                                    if (!newName.endsWith('p') && /^\d+$/.test(finalQuality) && !/4k/i.test(finalQuality)) {
                                        newName += 'p';
                                    }
                                }
                            }

                            return {
                                ...stream,
                                name: newName,
                                size: size || stream.size,
                                quality: finalQuality
                            };
                        });
                        return mapped.length > 0 ? mapped.concat(pdStream) : pdStream;
                    });
            }

            if (pdStream.length > 0) return pdStream;

            // Fall back to other direct download patterns
            const downloadPatterns = [
                /<a href=["'](https:\/\/[^"']*sharepoint\.com[^"']*download\.aspx[^"']*)["']/,
                /<a href=["'](https:\/\/[^"']*)["'][^>]*>Download/
            ];

            for (const pattern of downloadPatterns) {
                const match = html.match(pattern);
                if (match) {
                    const downloadUrl = match[1];
                    const serviceName = getServiceName(downloadUrl);
                    const qualityLabel = quality ? (' - ' + quality) : '';

                    console.log(`[MalluMV] Found download URL: ${downloadUrl.substring(0, 80)}...`);

                    return [{
                        name: `MalluMV - ${serviceName}${qualityLabel}`,
                        title: fullTitle || `${quality || 'Unknown'} Quality`,
                        url: downloadUrl,
                        quality: quality || 'Unknown',
                        size: size || 'Unknown',
                        headers: WORKING_HEADERS,
                        provider: 'mallumv'
                    }];
                }
            }

            console.log(`[MalluMV] No download URL found in internal page`);
            return [];
        })
        .catch(error => {
            console.error(`[MalluMV] Error processing internal link ${internalPageUrl}: ${error.message}`);
            return [];
        });
}

// TMDB helper
function getTMDBDetails(tmdbId, mediaType) {
    var url = 'https://api.themoviedb.org/3/' + mediaType + '/' + tmdbId + '?api_key=' + TMDB_API_KEY;
    return makeHTTPRequest(url).then(function (res) { return JSON.parse(res.body); }).then(function (data) {
        if (mediaType === 'movie') {
            return { title: data.title, original_title: data.original_title, year: data.release_date ? data.release_date.split('-')[0] : null };
        } else {
            return { title: data.name, original_title: data.original_name, year: data.first_air_date ? data.first_air_date.split('-')[0] : null };
        }
    }).catch(function () { return null; });
}

// Filter and deduplicate streams (match hdhub4u.js quality standards)
function filterAndDeduplicateStreams(streams) {
    // Filter suspicious URLs
    const suspicious = ['www-google-com.cdn.ampproject.org', 'bloggingvector.shop', 'cdn.ampproject.org'];
    const filtered = streams.filter(stream => {
        const url = (stream.url || '').toLowerCase();

        // Filter ZIP files
        if (url.includes('.zip') || (stream.title && stream.title.toLowerCase().includes('.zip'))) {
            return false;
        }

        // Filter suspicious AMP/redirect URLs
        if (suspicious.some(pattern => url.includes(pattern))) {
            return false;
        }

        // Filter base64 encoded URLs (likely intermediate redirects)
        if (url.includes('/aHR0cHM6') || url.includes('/foo/aHR0')) {
            return false;
        }

        return true;
    });

    // Resolve gamerxyt.com/dl.php?link= URLs to extract actual Google Drive URLs
    const resolvedStreams = filtered.map(stream => {
        const url = stream.url;

        // Check if it's a gamerxyt.com/dl.php?link= URL
        if (url.includes('gamerxyt.com/dl.php?link=')) {
            try {
                // Extract the actual Google Drive URL from the link parameter
                const linkMatch = url.match(/gamerxyt\.com\/dl\.php\?link=([^&\s]+)/);
                if (linkMatch && linkMatch[1]) {
                    const actualUrl = decodeURIComponent(linkMatch[1]);
                    console.log(`[MalluMV] Resolved gamerxyt URL: ${url.substring(0, 80)}... -> ${actualUrl.substring(0, 80)}...`);

                    return {
                        ...stream,
                        url: actualUrl
                    };
                }
            } catch (error) {
                console.log(`[MalluMV] Failed to resolve gamerxyt URL: ${error.message}`);
            }
        }

        return stream;
    });

    // Deduplicate by URL
    const seenUrls = new Set();
    const unique = resolvedStreams.filter(stream => {
        if (seenUrls.has(stream.url)) return false;
        seenUrls.add(stream.url);
        return true;
    });

    return unique;
}

// Main function that Nuvio will call
function getStreams(tmdbId, mediaType = 'movie', seasonNum = null, episodeNum = null) {
    console.log(`[MalluMV] Fetching streams for TMDB ID: ${tmdbId}, Type: ${mediaType}`);

    var tmdbType = (mediaType === 'series' ? 'tv' : mediaType);
    return getTMDBDetails(tmdbId, tmdbType).then(function (tmdb) {
        if (!tmdb || !tmdb.title) return [];

        console.log(`[MalluMV] TMDB Info: "${tmdb.title}" (${tmdb.year})`);

        // Search for content
        return searchContent(tmdb.title, tmdb.year, mediaType).then(searchResults => {
            if (searchResults.length === 0) {
                console.log(`[MalluMV] No search results found`);
                return [];
            }

            // Find best match
            const selectedResult = findBestMatch(searchResults, tmdb.title, tmdb.year);
            if (!selectedResult) {
                console.log(`[MalluMV] No suitable match found for "${tmdb.title}" (${tmdb.year})`);
                return [];
            }
            console.log(`[MalluMV] Selected result: "${selectedResult.title}"`);

            // Extract download links from movie page
            return extractDownloadLinks(selectedResult.url).then(downloadLinks => {
                if (downloadLinks.length === 0) {
                    console.log(`[MalluMV] No download links found`);
                    return [];
                }

                // Process each download link: (optional confirm) -> internal -> final
                const streamPromises = downloadLinks.map(downloadLink => {
                    const internalPromise = downloadLink.isInternal
                        ? Promise.resolve(downloadLink.url)
                        : processConfirmLink(downloadLink.url);
                    return internalPromise
                        .then(internalUrl => {
                            if (!internalUrl) return [];
                            return processInternalLink(internalUrl, downloadLink.quality, downloadLink.size, downloadLink.fullTitle);
                        })
                        .catch(error => {
                            console.error(`[MalluMV] Error processing download link: ${error.message}`);
                            return [];
                        });
                });

                return Promise.all(streamPromises).then(nestedStreams => {
                    // Flatten array of arrays
                    let allStreams = nestedStreams.flat();

                    // Filter out empty results
                    let validStreams = allStreams.filter(stream => stream !== null && stream.url);

                    // Remove duplicates based on URL
                    const uniqueStreams = Array.from(new Map(validStreams.map(stream => [stream.url, stream])).values());

                    // Sort by size first (largest first), then by quality (highest first)
                    uniqueStreams.sort((a, b) => {
                        // Parse sizes to numbers for comparison
                        const sizeA = parseSizeForSort(a.size);
                        const sizeB = parseSizeForSort(b.size);

                        // If sizes are different, sort by size (largest first)
                        if (sizeA !== sizeB) {
                            return sizeB - sizeA;
                        }

                        // If sizes are equal, sort by quality (highest first)
                        const qualityA = parseQualityForSort(a.quality);
                        const qualityB = parseQualityForSort(b.quality);
                        return qualityB - qualityA;
                    });

                    // Filter and deduplicate streams (match hdhub4u.js quality)
                    const filteredStreams = filterAndDeduplicateStreams(uniqueStreams);

                    console.log(`[MalluMV] Successfully processed ${uniqueStreams.length} streams`);
                    console.log(`[MalluMV] After filtering: ${filteredStreams.length} quality streams`);
                    return filteredStreams;
                });
            });
        });
    }).catch(function (error) {
        console.error(`[MalluMV] Error in getStreams: ${error.message}`);
        return [];
    });
}

// Export for React Native
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { getStreams };
} else {
    global.getStreams = getStreams;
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
