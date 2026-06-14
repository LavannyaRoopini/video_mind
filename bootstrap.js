/* ==========================================================================
 * VideoMind — Player Bootstrap
 * --------------------------------------------------------------------------
 * Declares all globals and the onYouTubeIframeAPIReady callback BEFORE the
 * YouTube IFrame API script loads. This must run first so the API can find
 * the callback on `window` even when the API script is served from cache.
 * ==========================================================================
 */

// Global variables (must exist before the iframe API fires the ready callback)
var player;
var currentVideoId = 'ceV3RsG946s';
var currentVideoTitle = 'Microsoft Build 2025 Keynote';
var videoDuration = 0;
var videoAnalysis = null;
var timeUpdateInterval;
var ytApiReady = false;
var ytWatchdogStartedAt = 0;
var ytFallbackUsed = false;

// The YouTube IFrame API will invoke this on window as soon as it's loaded.
// We mark a flag so that, if the player container isn't yet in the DOM at this
// moment, the later script can still kick things off via tryInitPlayer().
window.onYouTubeIframeAPIReady = function () {
    ytApiReady = true;
    tryInitPlayer();
};

// Safe to call multiple times — only instantiates the player once the YT API is
// loaded AND the #player container exists in the DOM AND createPlayer is parsed.
function tryInitPlayer() {
    if (player) return; // already instantiated
    if (!ytApiReady) return;
    if (typeof YT === 'undefined' || !YT.Player) return;
    if (typeof createPlayer !== 'function') return;
    var container = document.getElementById('player');
    if (!container) return;
    try {
        createPlayer(currentVideoId);
    } catch (e) {
        console.error('createPlayer threw:', e);
        useIframeFallback(currentVideoId, 'Player error: ' + (e && e.message ? e.message : e));
    }
}

// In case the API loaded BEFORE this script ran (cached), try right away too.
if (typeof YT !== 'undefined' && YT.Player) {
    ytApiReady = true;
}

// Watchdog: keep retrying for up to 12 seconds, then drop in a plain <iframe>
// embed as a last resort so the user is GUARANTEED to see the video on refresh
// even if the IFrame API never fires its ready callback.
function startPlayerWatchdog() {
    ytWatchdogStartedAt = Date.now();
    var iv = setInterval(function () {
        if (player || ytFallbackUsed) {
            clearInterval(iv);
            return;
        }
        tryInitPlayer();
        if (Date.now() - ytWatchdogStartedAt > 12000) {
            clearInterval(iv);
            if (!player && !ytFallbackUsed) {
                console.warn('YouTube IFrame API did not load in 12s. Falling back to plain iframe.');
                useIframeFallback(currentVideoId, 'YouTube API slow — using basic embed');
            }
        }
    }, 400);
}

// Plain <iframe> fallback. We lose IFrame-API features (currentTime tracking,
// jumpToTime), but the user can at least WATCH the video.
function useIframeFallback(videoId, reasonNote) {
    if (ytFallbackUsed) return;
    ytFallbackUsed = true;
    var wrapper = document.querySelector('.video-wrapper');
    if (!wrapper) return;
    wrapper.innerHTML =
        '<iframe src="https://www.youtube.com/embed/' + encodeURIComponent(videoId) + '?rel=0&modestbranding=1" ' +
        'frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" ' +
        'allowfullscreen></iframe>';
    var statusEl = document.getElementById('agentStatusText');
    if (statusEl && reasonNote) statusEl.textContent = reasonNote;
}

// Kick off the watchdog as soon as the DOM is parsed.
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startPlayerWatchdog);
} else {
    startPlayerWatchdog();
}
