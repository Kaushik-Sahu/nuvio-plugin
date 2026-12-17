// DVDPlay scraper for Nuvio
// Scrapes content from dvdplay.forum with HubCloud link extraction

// Constants
const TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c"; // This will be replaced by Nuvio
const BASE_URL = 'https://dvdplay.cv';

// Temporarily disable URL validation for faster results
global.URL_VALIDATION_ENABLED = true;

// === HubCloud Extractor Functions (embedded) ===

// Utility functions
function getBaseUrl(url) {
    try {
        const urlObj = new URL(url);
        return `${urlObj.protocol}//${urlObj.host}`;
    } catch (e) {
        return '';
    }
}

// Base64 and encoding utilities (from 4KHDHub)
function base64Decode(str) {
    try {
        // Convert base64 -> binary string -> UTF-8
        // escape/unescape is deprecated but works in RN environments for this use case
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

// Advanced title normalization (from 4KHDHub)
function normalizeTitle(title) {
    return (title || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

// String similarity calculation (from 4KHDHub)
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

function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
    let timerId;
    const timeoutPromise = new Promise((_, reject) => {
        timerId = setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs);
    });
    return Promise.race([fetch(url, options), timeoutPromise]).then(
        (res) => { clearTimeout(timerId); return res; },
        (err) => { clearTimeout(timerId); throw err; }
    );
}

function makeRequest(url, options = {}) {
    return new Promise((resolve, reject) => {
        const fetchOptions = {
            method: options.method || 'GET',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                ...options.headers
            }
        };

        fetchWithTimeout(url, fetchOptions, options.timeout || 12000)
            .then(response => {
                if (options.allowRedirects === false && (response.status === 301 || response.status === 302 || response.status === 303 || response.status === 307 || response.status === 308)) {
                    resolve({ statusCode: response.status, headers: Object.fromEntries(response.headers) });
                    return;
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
            .catch(reject);
    });
}

function getIndexQuality(str) {
    const match = (str || '').match(/(\d{3,4})[pP]/);
    return match ? parseInt(match[1]) : null; // Don't assume quality if not found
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

    return makeRequest(url, { parseHTML: true })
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

            return makeRequest(href, { parseHTML: true }).then(function (secondResponse) {
                return { firstResponse: response, secondResponse: secondResponse, href: href };
            });
        })
        .then(response => {
            const $$ = response.secondResponse.$; // Use $$ for the second cheerio instance like 4KHDHub
            const href = response.href;

            // Helper function to resolve intermediate HubCloud URLs (.fans/?id=, .workers.dev/?id=, gpdl.hubcloud, ?link=)
            function resolveHubCloudUrl(url, visited = new Set(), depth = 0) {
                if (!url || depth >= 6 || visited.has(url)) {
                    return Promise.resolve(url);
                }
                visited.add(url);
                console.log(`[DVDPlay] Resolving HubCloud URL: ${url.substring(0, 50)}...`);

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
                            const nextUrl = toAbsolute(location, url);
                            return resolveHubCloudUrl(nextUrl, visited, depth + 1);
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

                                    // Try to extract quality from filename if not already found
                                    let finalQuality = quality;
                                    if (!finalQuality) {
                                        finalQuality = getIndexQuality(displayFilename);
                                    }
                                    if (!finalQuality && headerDetails) {
                                        finalQuality = getIndexQuality(headerDetails);
                                    }

                                    const finalQualityLabel = finalQuality ? (' - ' + finalQuality + 'p') : ' - Unknown';

                                    const titleParts = [];
                                    if (displayFilename) titleParts.push(displayFilename);
                                    if (size) titleParts.push(size);
                                    const finalTitle = titleParts.join('\n');

                                    let name;
                                    if (buttonText.includes('FSL Server')) name = 'DVDPlay - FSL Server' + finalQualityLabel;
                                    else if (buttonText.includes('S3 Server')) name = 'DVDPlay - S3 Server' + finalQualityLabel;
                                    else if (/pixeldra/i.test(buttonText) || /pixeldra/i.test(buttonLink)) name = 'DVDPlay - Pixeldrain' + finalQualityLabel;
                                    else if (buttonText.includes('Download File')) name = 'DVDPlay - HubCloud' + finalQualityLabel;
                                    else name = 'DVDPlay - HubCloud' + finalQualityLabel;

                                    return {
                                        name: name,
                                        title: finalTitle,
                                        url: resolvedUrl,
                                        quality: finalQuality ? finalQuality + 'p' : 'Unknown',
                                        size: size || null,
                                        fileName: actualFilename || null,
                                        type: 'direct'
                                    };
                                })
                                .catch(() => {
                                    const displayFilename = headerDetails || 'Unknown';
                                    const titleParts = [];
                                    if (displayFilename) titleParts.push(displayFilename);
                                    if (size) titleParts.push(size);
                                    const finalTitle = titleParts.join('\n');

                                    const name = 'DVDPlay - HubCloud' + qualityLabel;
                                    return {
                                        name: name,
                                        title: finalTitle,
                                        url: resolvedUrl,
                                        quality: quality ? quality + 'p' : 'Unknown',
                                        size: size || null,
                                        fileName: null,
                                        type: 'direct'
                                    };
                                });
                        });
                }

                return getFilenameFromUrl(buttonLink)
                    .then(actualFilename => {
                        const displayFilename = actualFilename || headerDetails || 'Unknown';

                        // Try to extract quality from filename if not already found
                        let finalQuality = quality;
                        if (!finalQuality) {
                            finalQuality = getIndexQuality(displayFilename);
                        }
                        if (!finalQuality && headerDetails) {
                            finalQuality = getIndexQuality(headerDetails);
                        }

                        const finalQualityLabel = finalQuality ? (' - ' + finalQuality + 'p') : ' - Unknown';

                        const titleParts = [];
                        if (displayFilename) titleParts.push(displayFilename);
                        if (size) titleParts.push(size);
                        const finalTitle = titleParts.join('\n');

                        let name;
                        if (buttonText.includes('FSL Server')) name = 'DVDPlay - FSL Server' + finalQualityLabel;
                        else if (buttonText.includes('S3 Server')) name = 'DVDPlay - S3 Server' + finalQualityLabel;
                        else if (/pixeldra/i.test(buttonText) || /pixeldra/i.test(buttonLink)) name = 'DVDPlay - Pixeldrain' + finalQualityLabel;
                        else if (buttonText.includes('Download File')) name = 'DVDPlay - HubCloud' + finalQualityLabel;
                        else name = 'DVDPlay - HubCloud' + finalQualityLabel;

                        return {
                            name: name,
                            title: finalTitle,
                            url: buttonLink,
                            quality: finalQuality ? finalQuality + 'p' : 'Unknown',
                            size: size || null,
                            fileName: actualFilename || null,
                            type: 'direct'
                        };
                    })
                    .catch(() => {
                        const displayFilename = headerDetails || 'Unknown';
                        const titleParts = [];
                        if (displayFilename) titleParts.push(displayFilename);
                        if (size) titleParts.push(size);
                        const finalTitle = titleParts.join('\n');

                        const name = 'DVDPlay - HubCloud' + qualityLabel;
                        return {
                            name: name,
                            title: finalTitle,
                            url: buttonLink,
                            quality: quality ? quality + 'p' : 'Unknown',
                            size: size || null,
                            fileName: null,
                            type: 'direct'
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
            console.error(`[DVDPlay] HubCloud extraction error for ${url}:`, error.message);
            return [];
        });
}

// Advanced redirect resolution (from 4KHDHub)
function getRedirectLinks(url) {
    return makeRequest(url).then(function (res) { return res.body; }).then(function (html) {
        var regex = /s\('o','([A-Za-z0-9+/=]+)'|ck\('_wp_http_\d+','([^']+)'/g;
        var combined = '';
        var m;
        while ((m = regex.exec(html)) !== null) {
            var val = m[1] || m[2];
            if (val) combined += val;
        }
        try {
            var decoded = base64Decode(rot13(base64Decode(base64Decode(combined))));
            var obj = JSON.parse(decoded);
            var encodedurl = base64Decode(obj.o || '').trim();
            var data = base64Decode(obj.data || '').trim();
            var blog = (obj.blog_url || '').trim();
            if (encodedurl) return encodedurl;
            if (blog && data) {
                return makeRequest(blog + '?re=' + data).then(function (r) { return r.body; }).then(function (txt) { return (txt || '').trim(); }).catch(function () { return ''; });
            }
            return '';
        } catch (e) {
            return '';
        }
    }).catch(function () { return ''; });
}

// === End of HubCloud Extractor Functions ===

// Helper function for HTTP requests with better error handling
function makeHTTPRequest(url, options = {}) {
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

    return fetchWithTimeout(url, {
        ...options,
        headers: {
            ...defaultHeaders,
            ...options.headers
        },
        redirect: 'follow'
    }, options.timeout || 12000).then(response => {
        // Handle different status codes more gracefully
        if (response.status === 500) {
            console.log(`[DVDPlay] Server error (500) for ${url}, this might be temporary`);
            throw new Error(`Server temporarily unavailable (HTTP 500)`);
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return response;
    }).catch(error => {
        console.error(`[DVDPlay] Request failed for ${url}: ${error.message}`);
        throw error;
    });
}

function parseDVDPlaySearchHtml(html, fallbackTitle) {
    const results = [];
    const seen = new Set();

    // New dvdplay.cv markup: <a class="movie-result" href="/page-.../"><span>Title <span class="movie-meta">2021 · Hindi</span></span></a>
    const newRegex = /<a[^>]*class=["'][^"']*movie-result[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = newRegex.exec(html)) !== null) {
        const href = m[1];
        if (seen.has(href)) continue;
        seen.add(href);
        const inner = m[2];
        const metaMatch = inner.match(/<span[^>]*class=["'][^"']*movie-meta[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
        const metaText = metaMatch ? metaMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
        const yearMatch = metaText.match(/\b(19\d{2}|20\d{2})\b/);
        const titleRaw = (metaMatch ? inner.slice(0, metaMatch.index) : inner).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        results.push({
            title: titleRaw || fallbackTitle,
            year: yearMatch ? parseInt(yearMatch[1], 10) : null,
            url: new URL(href, BASE_URL).href
        });
    }

    // Legacy markup fallback: <a href="/page-..."><p class="home">...</p></a>
    if (results.length === 0) {
        const legacyRegex = /<a[^>]*href=["']([^"']*\/page-[^"']+|[^"']+)["'][^>]*>\s*<p class="home">([\s\S]*?)<\/p>/gi;
        while ((m = legacyRegex.exec(html)) !== null) {
            const href = m[1];
            if (seen.has(href)) continue;
            seen.add(href);
            const titleText = m[2].replace(/<[^>]+>/g, ' ').replace(/»/g, '').replace(/\s+/g, ' ').trim();
            const yearMatch = titleText.match(/\b(19\d{2}|20\d{2})\b/);
            results.push({
                title: titleText || fallbackTitle,
                year: yearMatch ? parseInt(yearMatch[1], 10) : null,
                url: new URL(href, BASE_URL).href
            });
        }
    }

    return results;
}

// Search for content on DVDPlay with fallback strategies
function searchContent(title, year, mediaType) {
    const cleanQuery = title.replace(/[:\-–—]+/g, ' ').replace(/\s+/g, ' ').trim();
    const candidates = [title.trim()];
    if (cleanQuery && cleanQuery.toLowerCase() !== title.trim().toLowerCase()) {
        candidates.push(cleanQuery);
    }

    function tryQuery(idx) {
        if (idx >= candidates.length) {
            return searchFromMainPage(title, year).catch(() => []);
        }
        const searchQuery = candidates[idx];
        const encodedQuery = searchQuery.replace(/\s+/g, '+');
        const searchUrl = `${BASE_URL}/search.php?q=${encodedQuery}`;
        console.log(`[DVDPlay] Searching for: "${searchQuery}" at ${searchUrl}`);

        return makeHTTPRequest(searchUrl)
            .then(response => response.text())
            .then(html => {
                const results = parseDVDPlaySearchHtml(html, searchQuery);
                console.log(`[DVDPlay] Found ${results.length} search results`);
                if (results.length > 0) return results;
                return tryQuery(idx + 1);
            })
            .catch(error => {
                console.log(`[DVDPlay] Search failed: ${error.message}`);
                return tryQuery(idx + 1);
            });
    }

    return tryQuery(0);
}

// Fallback search strategy: look through recent updates on main page
function searchFromMainPage(title, year) {
    console.log(`[DVDPlay] Searching main page for "${title}"`);

    return makeHTTPRequest(BASE_URL)
        .then(response => response.text())
        .then(html => {
            const parsed = parseDVDPlaySearchHtml(html, title);
            if (parsed.length > 0) return parsed;
            const movieLinkRegex = /<a[^>]*href=["'](\/page-\d+-[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
            const results = [];
            let match;
            const titleLower = title.toLowerCase();

            while ((match = movieLinkRegex.exec(html)) !== null) {
                const pageUrl = new URL(match[1], BASE_URL).href;
                const pageTitle = match[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
                const yearMatch = pageTitle.match(/\b(19\d{2}|20\d{2})\b/);

                if (titleLower.split(' ').some(word =>
                    word.length > 2 && pageTitle.toLowerCase().includes(word)
                )) {
                    results.push({
                        title: pageTitle,
                        year: yearMatch ? parseInt(yearMatch[1], 10) : null,
                        url: pageUrl
                    });
                }
            }

            console.log(`[DVDPlay] Fallback search found ${results.length} potential matches`);
            return results;
        });
}

// Extract download links from movie page
function extractDownloadLinks(pageUrl) {
    console.log(`[DVDPlay] Extracting download links from: ${pageUrl}`);

    return makeHTTPRequest(pageUrl)
        .then(response => response.text())
        .then(html => {
            const downloadPageLinks = [];
            const seen = new Set();

            // Primary: match any /download/file/... anchor (supports ng-download and legacy touch classes)
            const linkRegex = /href=["'](\/download\/file\/[^"']+)["']/gi;
            let match;
            while ((match = linkRegex.exec(html)) !== null) {
                const fullLink = new URL(match[1], BASE_URL).href;
                if (!seen.has(fullLink)) {
                    seen.add(fullLink);
                    downloadPageLinks.push(fullLink);
                }
            }

            console.log(`[DVDPlay] Found ${downloadPageLinks.length} download pages`);
            return downloadPageLinks;
        });
}

// Process download page to get HubCloud links
function processDownloadLink(downloadPageUrl) {
    console.log(`[DVDPlay] Processing download page: ${downloadPageUrl}`);

    return makeHTTPRequest(downloadPageUrl)
        .then(response => response.text())
        .then(downloadPageHtml => {
            const extractPromises = [];
            const hubCloudRegex = /href=["'](https?:\/\/[^"']*hubcloud\.[^"']+)["']/gi;
            let hubCloudMatch;
            const seenHc = new Set();
            while ((hubCloudMatch = hubCloudRegex.exec(downloadPageHtml)) !== null) {
                if (!seenHc.has(hubCloudMatch[1])) {
                    seenHc.add(hubCloudMatch[1]);
                    extractPromises.push(extractHubCloudLinks(hubCloudMatch[1]).catch(() => []));
                }
            }

            const pdRegex = /href=["'](https?:\/\/[^"']*pixeldra(?:in)?\.[^"']+\/(?:u|file)\/([a-zA-Z0-9]+))["']/gi;
            let pdMatch;
            while ((pdMatch = pdRegex.exec(downloadPageHtml)) !== null) {
                extractPromises.push(Promise.resolve([{
                    name: 'DVDPlay - Pixeldrain',
                    title: 'Pixeldrain Direct',
                    url: `https://pixeldrain.net/api/file/${pdMatch[2]}?download`,
                    quality: 'Unknown',
                    type: 'direct'
                }]));
            }

            console.log(`[DVDPlay] Found ${extractPromises.length} supported hoster links in page`);
            if (extractPromises.length === 0) return [];
            return Promise.all(extractPromises).then(allFinalLinks => allFinalLinks.flat());
        })
        .catch(error => {
            console.error(`[DVDPlay] Error processing download link ${downloadPageUrl}: ${error.message}`);
            return [];
        });
}

// Find best match from search results (enhanced from 4KHDHub)
function findBestMatch(results, query, targetYear = null) {
    if (!results || results.length === 0) return null;
    const normQuery = normalizeTitle(query);
    const queryWords = normQuery.split(/\s+/).filter(Boolean);
    const parsedTargetYear = targetYear ? parseInt(targetYear, 10) : null;

    var scored = results.map(function (r) {
        var cleanCandidate = (r.title || '')
            .replace(/\b(19\d{2}|20\d{2})\b.*$/, '')
            .replace(/\((?:19|20)\d{2}\)/g, '')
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

        if (parsedTargetYear && r.year) {
            var diff = Math.abs(r.year - parsedTargetYear);
            if (diff === 0) score += 40;
            else if (diff === 1) score += 15;
            else score -= 60;
        } else if (parsedTargetYear) {
            var ym = (r.title || '').match(/\b(19\d{2}|20\d{2})\b/);
            if (ym) {
                var diff2 = Math.abs(parseInt(ym[1], 10) - parsedTargetYear);
                if (diff2 === 0) score += 40;
                else if (diff2 === 1) score += 15;
                else score -= 60;
            }
        }
        return { item: r, score: score, sim: sim };
    });

    scored.sort(function (a, b) { return b.score - a.score; });
    const top = scored[0];
    if (!top || top.score < 20) {
        console.log(`[DVDPlay] Rejecting weak best match "${top && top.item ? top.item.title : 'none'}" (score=${top ? top.score.toFixed(1) : 0})`);
        return null;
    }
    return top.item;
}

// Parse quality for sorting
function parseQualityForSort(qualityString) {
    const match = (qualityString || '').match(/(\d{3,4})p/i);
    return match ? parseInt(match[1], 10) : 0;
}

// Extract quality from text
function extractQuality(text) {
    const match = (text || '').match(/(480p|720p|1080p|2160p|4k)/i);
    return match ? match[1] : 'Unknown';
}

// Extract size from text
function extractSize(text) {
    const match = (text || '').match(/\[([^\]]+)\]/);
    return match ? match[1] : null;
}

// Get service name from URL
function getServiceName(url) {
    try {
        const urlObj = new URL(url);
        const hostname = urlObj.hostname.toLowerCase();

        if (hostname.includes('gofile')) return 'GoFile';
        if (hostname.includes('gdflix')) return 'GdFlix';
        if (hostname.includes('filepress')) return 'FilePress';
        if (hostname.includes('fpgo')) return 'FpGo';
        if (hostname.includes('hubcloud')) return 'HubCloud';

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

// TMDB helper (from 4KHDHub)
function getTMDBDetails(tmdbId, mediaType) {
    var url = 'https://api.themoviedb.org/3/' + mediaType + '/' + tmdbId + '?api_key=' + TMDB_API_KEY;
    return makeHTTPRequest(url).then(function (res) { return res.json(); }).then(function (data) {
        if (mediaType === 'movie') {
            return { title: data.title, original_title: data.original_title, year: data.release_date ? data.release_date.split('-')[0] : null };
        } else {
            return { title: data.name, original_title: data.original_name, year: data.first_air_date ? data.first_air_date.split('-')[0] : null };
        }
    }).catch(function () { return null; });
}

// Validate if a video URL is working (not 404 or broken)
async function validateVideoUrl(url, timeout = 5000) {
    if (!url || !/^https?:\/\//i.test(url)) return false;
    const reqHeaders = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    };

    async function probe(method, headers) {
        try {
            const response = await fetchWithTimeout(url, { method, headers }, timeout);
            const ctype = (response.headers && response.headers.get && response.headers.get('content-type')) || '';
            if (response.ok && ctype.toLowerCase().includes('text/html')) {
                return { ok: false, retryGet: false };
            }
            if (response.ok || response.status === 206) {
                return { ok: true, retryGet: false };
            }
            return {
                ok: false,
                retryGet: method === 'HEAD' && (response.status === 400 || response.status === 403 || response.status === 405 || response.status === 501)
            };
        } catch (e) {
            return { ok: false, retryGet: false };
        }
    }

    const isPreSignedGet = /X-Amz-Signature=|r2\.cloudflarestorage\.com/i.test(url);
    if (!isPreSignedGet) {
        const headRes = await probe('HEAD', reqHeaders);
        if (headRes.ok) return true;
        if (!headRes.retryGet) return false;
    }
    const getRes = await probe('GET', { ...reqHeaders, Range: 'bytes=0-1' });
    return getRes.ok;
}

// Main function that Nuvio will call (enhanced with better TMDB handling)
function getStreams(tmdbId, mediaType = 'movie', seasonNum = null, episodeNum = null) {
    console.log(`[DVDPlay] Fetching streams for TMDB ID: ${tmdbId}, Type: ${mediaType}`);

    var tmdbType = (mediaType === 'series' ? 'tv' : mediaType);
    return getTMDBDetails(tmdbId, tmdbType).then(function (tmdb) {
        if (!tmdb || !tmdb.title) return [];

        console.log(`[DVDPlay] TMDB Info: "${tmdb.title}" (${tmdb.year})`);

        // 2. Search for content
        return searchContent(tmdb.title, tmdb.year, mediaType).then(searchResults => {
            if (searchResults.length === 0) {
                console.log(`[DVDPlay] No search results found`);
                return [];
            }

            // 3. Extract download links from best match
            const selectedResult = findBestMatch(searchResults, tmdb.title, tmdb.year);
            if (!selectedResult) {
                console.log(`[DVDPlay] No matching movie result for "${tmdb.title}" (${tmdb.year})`);
                return [];
            }
            console.log(`[DVDPlay] Selected result: "${selectedResult.title}" (${selectedResult.year || 'n/a'}) -> ${selectedResult.url}`);
            return extractDownloadLinks(selectedResult.url).then(downloadLinks => {
                if (downloadLinks.length === 0) {
                    console.log(`[DVDPlay] No download pages found`);
                    return [];
                }

                // 4. Process download links to get final streams
                const streamPromises = downloadLinks.map(link => processDownloadLink(link));
                return Promise.all(streamPromises).then(nestedStreams => {
                    let allStreams = nestedStreams.flat();

                    // 5. Filter out unwanted links (e.g., Google AMP links, suspicious domains)
                    allStreams = allStreams.filter(stream => {
                        const url = stream.url.toLowerCase();
                        return !url.includes('cdn.ampproject.org') &&
                            !url.includes('bloggingvector.shop') &&
                            !url.includes('winexch.com');
                    });

                    // 6. Remove duplicates based on URL
                    const uniqueStreams = Array.from(new Map(allStreams.map(stream => [stream.url, stream])).values());

                    // 7. Validate URLs in parallel (optional, can be disabled for speed)
                    console.log(`[DVDPlay] Validating ${uniqueStreams.length} stream URLs...`);
                    const validationPromises = uniqueStreams.map(stream => {
                        try {
                            // Check if URL validation is enabled (can be disabled for faster results)
                            if (typeof URL_VALIDATION_ENABLED !== 'undefined' && !URL_VALIDATION_ENABLED) {
                                console.log(`[DVDPlay] ✓ URL validation disabled, accepting stream`);
                                return Promise.resolve(stream);
                            }

                            return validateVideoUrl(stream.url, 8000).then(isValid => {
                                if (isValid) {
                                    return stream;
                                } else {
                                    console.log(`[DVDPlay] ✗ Filtering out invalid stream: ${stream.name}`);
                                    return null;
                                }
                            }).catch(error => {
                                console.log(`[DVDPlay] ✗ Validation error for ${stream.name}: ${error.message}`);
                                return null; // Filter out streams that fail validation
                            });
                        } catch (error) {
                            console.log(`[DVDPlay] ✗ Validation error for ${stream.name}: ${error.message}`);
                            return Promise.resolve(null); // Filter out streams that fail validation
                        }
                    });

                    return Promise.all(validationPromises).then(validatedStreams => {
                        const validStreams = validatedStreams.filter(stream => stream !== null);

                        // 8. Sort by quality (highest first)
                        validStreams.sort((a, b) => {
                            const qualityA = parseQualityForSort(a.quality);
                            const qualityB = parseQualityForSort(b.quality);
                            return qualityB - qualityA;
                        });

                        console.log(`[DVDPlay] Successfully processed ${validStreams.length} valid streams (${uniqueStreams.length - validStreams.length} filtered out)`);
                        return validStreams;
                    });
                });
            });
        });
    }).catch(function (error) {
        console.error(`[DVDPlay] Error in getStreams: ${error.message}`);
        return [];
    });
}

// Export for React Native
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { getStreams, extractHubCloudLinks, searchContent, extractDownloadLinks, processDownloadLink };
} else {
    global.getStreams = getStreams;
    global.extractHubCloudLinks = extractHubCloudLinks;
    global.searchContent = searchContent;
    global.extractDownloadLinks = extractDownloadLinks;
    global.processDownloadLink = processDownloadLink;
}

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
