/* ==========================================================================
 * VideoMind — Application Logic
 * --------------------------------------------------------------------------
 * Handles transcript analysis, topic extraction, section detection, chat
 * responses, and YouTube player interaction.
 *
 * Globals (declared in bootstrap.js): player, currentVideoId,
 * currentVideoTitle, videoDuration, videoAnalysis, timeUpdateInterval,
 * ytApiReady, ytWatchdogStartedAt, ytFallbackUsed, tryInitPlayer,
 * useIframeFallback.
 * ==========================================================================
 */

// (Globals are already declared in bootstrap.js. Do not re-declare them here.)

// Holds raw transcript text if user pastes one
let videoTranscript = '';

// Stopwords used during keyword extraction (filler words, pronouns, generic verbs, etc.)
const STOPWORDS = new Set([
    // articles, conjunctions, prepositions
    'the','a','an','and','or','but','if','then','else','for','to','of','in','on','at','by','with','from','as','about','into','out','up','down','over','under','again','more','most','some','any','all','no','not','than','so','too','very','just','also','only','own','same','such','because','while','during','before','after','above','below','between','through','off','further','once',
    // pronouns / determiners
    'this','that','these','those','it','its','they','them','their','there','here','what','which','who','whom','whose','how','when','where','why','i','me','my','mine','myself','we','our','ours','you','your','yours','he','she','him','her','his','hers','itself','themselves',
    // be / have / do / modal verbs
    'is','are','was','were','be','been','being','am','have','has','had','having','do','does','did','doing','done','will','would','could','should','can','may','might','must','shall',
    // generic filler / talking words common in transcripts
    'now','one','two','three','four','five','first','second','third','last','next','new','old','like','get','got','getting','gets','said','say','says','saying','really','make','made','making','makes','use','using','used','uses','well','much','many','lot','lots','thing','things','part','parts','way','ways','sure','okay','ok','yeah','yes','um','uh','er','gonna','wanna','gotta','kinda','sorta','let','lets','let\u2019s','going','goes','gone','went','come','comes','came','came','take','takes','took','taken','give','gives','gave','given','know','knows','knew','known','think','thinks','thought','want','wants','wanted','need','needs','needed','look','looks','looked','looking','see','sees','saw','seen','tell','tells','told','put','puts','show','shows','showed','shown','find','finds','found','keep','keeps','kept','start','starts','started','stop','stops','stopped','try','tries','tried','help','helps','helped','feel','feels','felt','seem','seems','seemed','call','calls','called','mean','means','meant','work','works','worked','play','plays','played','run','runs','ran','run','move','moves','moved','turn','turns','turned','bring','brings','brought','add','adds','added','build','builds','built','create','creates','created','open','opens','opened','close','closes','closed','main','kind','sort','stuff','guys','today','tomorrow','yesterday','video','videos','channel','subscribe','link','description','comment','comments','check','watch','watching','click','clicked','please','thank','thanks','welcome','everyone','everybody','someone','somebody','anyone','anybody','nobody','something','anything','nothing','everything',
    // single letters / digits
    'a','b','c','d','e','f','g','h','j','k','l','m','n','o','p','q','r','s','t','u','v','w','x','y','z'
]);

// Generic video knowledge base for any video
const genericKnowledgeBase = {
    sections: [],
    topics: [],
    duration: 0
};

// Pre-loaded knowledge for specific videos
const knownVideos = {
    'ceV3RsG946s': {
        title: "Microsoft Build 2025 Keynote",
        duration: 7200,
        sections: [
            { time: 0, label: "Opening & Platform Shift", description: "Introduction to the agentic web era and how developers are at the center of another platform shift." },
            { time: 170, label: "Developer Tools", description: "Updates on Visual Studio, VS Code, GitHub, and the developer ecosystem momentum." },
            { time: 333, label: "Coding Agents", description: "Introduction of GitHub Copilot coding agent, SRE agent, and autonomous development capabilities." },
            { time: 657, label: "OpenAI Codex Conversation", description: "Discussion about agentic coding and the future of software engineering with virtual teammates." },
            { time: 960, label: "Microsoft 365 Copilot", description: "Major update bringing chat, search, notebooks, create, and agents together in one experience." },
            { time: 1372, label: "Copilot Demo", description: "Live demo showing Researcher agent and GitHub backlog reasoning capabilities." },
            { time: 1790, label: "Azure AI Foundry", description: "AI platform for building, evaluating, deploying, and operating AI applications and agents." },
            { time: 2215, label: "Grok + Azure Integration", description: "Model ecosystem expansion and Azure integration with various AI models." },
            { time: 2485, label: "Copilot Studio", description: "Bring your own model capabilities and enterprise-grade agent building." },
            { time: 3086, label: "Foundry Demo", description: "Hands-on demonstration of Azure AI Foundry capabilities with GitHub Copilot." },
            { time: 3600, label: "Foundry Local", description: "Windows AI Foundry for local AI processing and edge computing." },
            { time: 4262, label: "Open Agentic Web", description: "Kevin Scott discusses the future of the open agentic web and multi-agent orchestration." },
            { time: 5391, label: "Data Stack", description: "Comprehensive data and analytics stack updates and integrations." },
            { time: 5748, label: "Infrastructure", description: "Infrastructure optimization and NVIDIA partnership announcements." },
            { time: 6378, label: "Microsoft Discovery", description: "New tools and capabilities for scientific discovery and research." }
        ],
        topics: [
            "Agentic Web & AI Platform Shift",
            "GitHub Copilot & Coding Agents",
            "Microsoft 365 Copilot Hub",
            "Azure AI Foundry Platform",
            "Multi-Agent Orchestration",
            "Enterprise AI Solutions"
        ]
    }
};

// Initialize YouTube Player
// The watchdog at the top of the page keeps calling tryInitPlayer() until
// this script block has run (so createPlayer is defined) AND the YT API is
// ready. We also kick once here in case parsing already finished.
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', tryInitPlayer);
} else {
    tryInitPlayer();
}

function createPlayer(videoId) {
    if (player) {
        player.loadVideoById(videoId);
        return;
    }
    // Explicit width/height + the responsive CSS on .video-wrapper iframe
    // ensure the embed always fills its container. Without explicit sizing
    // the API sometimes inserts a 640x390 iframe that's hard to style.
    player = new YT.Player('player', {
        width: '100%',
        height: '100%',
        videoId: videoId,
        playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1
        },
        events: {
            onReady: onPlayerReady,
            onStateChange: onPlayerStateChange,
            onError: function (e) {
                console.error('YT.Player onError:', e && e.data);
                // Fall back to a plain embed so the user can still watch.
                useIframeFallback(videoId, 'Player error (code ' + (e && e.data) + ') — using basic embed');
            }
        }
    });
}

function onPlayerReady(event) {
    // Wait a bit to ensure duration is available
    setTimeout(() => {
        videoDuration = player.getDuration();
        console.log('Video Duration:', videoDuration, 'seconds');

        // Regenerate analysis with actual duration
        generateVideoAnalysis(currentVideoId, currentVideoTitle);
        updateVideoInfo();
        startTimeTracking();

        // Welcome message
        addAgentMessage(`👋 Hi! I'm <strong>VideoMind</strong>, your AI video Creative Studio. I've loaded <strong>${currentVideoTitle}</strong> and I'm ready to help you create, summarize, and explore!

📊 <strong>Video Info:</strong>
• Duration: ${formatTime(videoDuration)}
• Sections: ${videoAnalysis ? videoAnalysis.sections.length : 0}

Try asking me:
• "What is this video about?"
• "Summarize the key points"
• "What's coming up in the next 5 minutes?"
• Or paste any YouTube URL above to analyze a different video!

🎯 I track the video in real-time, so ask me about the current moment! 🚀`);
    }, 500);
}

function onPlayerStateChange(event) {
    if (event.data === YT.PlayerState.PLAYING) {
        document.getElementById('agentStatusText').textContent = 'Watching with you...';

        // Update duration if it wasn't available before
        if (videoDuration === 0 && player.getDuration) {
            videoDuration = player.getDuration();
            if (videoDuration > 0) {
                generateVideoAnalysis(currentVideoId, currentVideoTitle);
                updateVideoInfo();
            }
        }
    } else if (event.data === YT.PlayerState.PAUSED) {
        document.getElementById('agentStatusText').textContent = 'Paused - ready when you are';
    }
}

// Track current video time
function startTimeTracking() {
    if (timeUpdateInterval) clearInterval(timeUpdateInterval);
    timeUpdateInterval = setInterval(() => {
        if (player && player.getCurrentTime) {
            const currentTime = Math.floor(player.getCurrentTime());
            document.getElementById('currentTimeDisplay').textContent = formatTime(currentTime);

            // Update duration if changed
            const newDuration = player.getDuration();
            if (newDuration > 0 && newDuration !== videoDuration) {
                videoDuration = newDuration;
                document.getElementById('videoDuration').textContent = `📅 ${formatTime(videoDuration)}`;

                // Regenerate analysis with new duration
                if (videoAnalysis && !knownVideos[currentVideoId]) {
                    generateVideoAnalysis(currentVideoId, currentVideoTitle);
                }
            }
        }
    }, 1000);
}

// Load new video from URL input
async function loadNewVideo() {
    const titleInput = document.getElementById('videoTitleInput').value.trim();
    const urlInput = document.getElementById('videoUrlInput').value.trim();

    if (!urlInput) {
        addAgentMessage('⚠️ Please enter a YouTube URL or video ID!');
        return;
    }

    const videoId = extractVideoId(urlInput);
    if (!videoId) {
        addAgentMessage('❌ Invalid YouTube URL. Please use format:<br>• https://www.youtube.com/watch?v=VIDEO_ID<br>• https://youtu.be/VIDEO_ID<br>• Or just the video ID');
        return;
    }

    currentVideoId = videoId;
    currentVideoTitle = titleInput || 'Untitled Video';
    videoDuration = 0; // Reset duration
    videoAnalysis = null; // Reset analysis
    videoTranscript = ''; // Reset transcript when switching videos
    const transcriptEl = document.getElementById('transcriptInput');
    if (transcriptEl) transcriptEl.value = '';

    // Update display
    document.getElementById('videoTitleDisplay').textContent = currentVideoTitle;
    document.getElementById('videoDuration').textContent = '📅 Loading...';
    document.getElementById('currentTimeDisplay').textContent = '00:00';

    // Load video
    createPlayer(videoId);

    addAgentMessage(`✅ <strong>New video loaded!</strong><br>
🆔 Video ID: <code>${videoId}</code><br>
⏳ Fetching real video info from YouTube...`);

    // Try to fetch the REAL video title/author from YouTube oEmbed (no API key needed)
    const realInfo = await fetchVideoInfoFromOEmbed(videoId);
    if (realInfo && realInfo.title) {
        // Only override the title if user didn't manually type one
        if (!titleInput) {
            currentVideoTitle = realInfo.title;
            document.getElementById('videoTitleInput').value = realInfo.title;
            document.getElementById('videoTitleDisplay').textContent = realInfo.title;
        }
        addAgentMessage(`📺 <strong>Real title detected:</strong> ${realInfo.title}<br>👤 <strong>Channel:</strong> ${realInfo.author_name || 'Unknown'}`);
    } else {
        addAgentMessage(`⚠️ Could not auto-fetch video title (CORS or network issue). Using the title you provided.`);
    }

    // Wait for video to load and get duration, then generate analysis
    setTimeout(() => {
        if (player && player.getDuration) {
            videoDuration = player.getDuration();
            if (videoDuration > 0) {
                generateVideoAnalysis(videoId, currentVideoTitle);
                updateVideoInfo();

                addAgentMessage(`🔍 <strong>Analysis Complete!</strong><br>
📊 Duration: <strong>${formatTime(videoDuration)}</strong><br>
📑 Sections Generated: <strong>${videoAnalysis.sections.length}</strong><br>
🎯 Topics Extracted: <strong>${videoAnalysis.topics.length}</strong><br><br>
💡 <em>For even more accurate analysis, paste the video's transcript into the box on the left and click "Analyze Pasted Transcript".</em><br><br>
Ask me anything about this video!`);
            } else {
                addAgentMessage(`⏳ Still loading video info... Please wait or click play to start analysis.`);
            }
        }
    }, 2000);
}

// Fetch real video metadata from YouTube oEmbed (no API key required)
async function fetchVideoInfoFromOEmbed(videoId) {
    try {
        const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
        const res = await fetch(url);
        if (!res.ok) return null;
        return await res.json();
    } catch (e) {
        console.warn('oEmbed fetch failed:', e);
        return null;
    }
}

// User pasted a transcript - re-analyze using real content
function analyzeTranscript() {
    const text = document.getElementById('transcriptInput').value.trim();
    if (!text) {
        addAgentMessage('⚠️ Please paste a transcript first. Tip: On YouTube, click "..." below the video → "Show transcript" → copy all text and paste here.');
        return;
    }
    videoTranscript = text;
    if (videoDuration === 0 && player && player.getDuration) {
        videoDuration = player.getDuration();
    }
    // Delete cached analysis for this video so we rebuild from transcript
    delete knownVideos[currentVideoId];
    generateVideoAnalysis(currentVideoId, currentVideoTitle);
    updateVideoInfo();
    addAgentMessage(`🧠 <strong>Transcript analyzed!</strong><br>
📝 Words processed: <strong>${text.split(/\s+/).length}</strong><br>
📑 Sections built from real content: <strong>${videoAnalysis.sections.length}</strong><br>
🎯 Topics extracted: <strong>${videoAnalysis.topics.slice(0,5).join(', ')}</strong><br><br>
Now my answers come directly from the actual video content!`);
}

// Extract video ID from various YouTube URL formats
function extractVideoId(url) {
    // If it's already just an ID (11 characters)
    if (/^[a-zA-Z0-9_-]{11}$/.test(url)) {
        return url;
    }

    // Various YouTube URL patterns
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
        /youtube\.com\/v\/([a-zA-Z0-9_-]{11})/,
        /youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{11})/
    ];

    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

// Generate analysis for any video - uses REAL title keywords and transcript when available
function generateVideoAnalysis(videoId, title) {
    // Check if we have pre-loaded data
    if (knownVideos[videoId]) {
        videoAnalysis = knownVideos[videoId];
        console.log('Using pre-loaded data for:', videoId);
        return;
    }

    const actualDuration = videoDuration > 0 ? videoDuration : 1800;
    console.log('Generating analysis for duration:', actualDuration, 'seconds');

    // Detect video type from the real title
    const videoType = detectVideoType(title);

    // Extract REAL topics from the title (and transcript if pasted)
    const topics = extractTopicsFromContent(title, videoTranscript);

    // Build sections: if transcript is available, segment it; otherwise use template + keywords
    let sections;
    if (videoTranscript && videoTranscript.length > 200) {
        sections = buildSectionsFromTranscript(videoTranscript, actualDuration, topics);
    } else {
        sections = generateDynamicSections(videoType, actualDuration, topics, title);
    }

    videoAnalysis = {
        title: title,
        duration: actualDuration,
        sections: sections,
        topics: topics,
        videoType: videoType,
        hasTranscript: !!(videoTranscript && videoTranscript.length > 200)
    };

    console.log('Generated analysis:', videoAnalysis);
}

// Detect video type from title keywords
function detectVideoType(title) {
    const t = (title || '').toLowerCase();
    if (/(tutorial|how to|guide|learn|course|lesson|crash course)/.test(t)) return 'tutorial';
    if (/(review|vs |versus|comparison|compared)/.test(t)) return 'review';
    if (/(news|update|announcement|breaking)/.test(t)) return 'news';
    if (/(keynote|conference|summit|build \d|wwdc|io 20)/.test(t)) return 'keynote';
    if (/(interview|podcast|talk|q&a|conversation)/.test(t)) return 'interview';
    if (/(documentary|story|history|explained)/.test(t)) return 'documentary';
    return 'generic';
}

// Extract meaningful topics from title (and transcript if available).
// Strategy (in priority order):
//   1) The cleaned video title itself is always topic #1 (3-5 words).
//   2) Proper-noun phrases from the ORIGINAL-case text (consecutive Capitalized words).
//   3) Frequent bigrams/trigrams of content words from the TRANSCRIPT only
//      (title-only fragments are skipped — they're already in topic #1).
//   4) Top single content words (length >= 5) as a last-resort filler.
//
// All additions go through `pushTopic()` which dedupes by SUBSTRING containment:
// if a new phrase is contained in an existing topic (or vice versa), we keep the
// longer / more-informative phrase. This prevents lists like
// ["Inside Anthropic", "Inside", "Anthropic", "Billion Ai", "Billion", "Ai"].
function extractTopicsFromContent(title, transcript) {
    const titleStr = (title || '').trim();
    const transcriptStr = (transcript || '').trim();
    const source = (titleStr + '. ' + transcriptStr).trim();
    const titleLowerNoPunct = titleStr.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const topics = [];

    // Substring-aware insert: keeps the longest/most informative form of each idea
    const pushTopic = (phrase) => {
        if (!phrase) return;
        // Clean punctuation, normalise whitespace
        let cleaned = phrase
            .replace(/[^\w\s\-'&]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        if (cleaned.length < 4) return;

        // Reject if every word is a stopword or < 3 chars
        const words = cleaned.toLowerCase().split(/\s+/);
        const meaningful = words.filter(w => !STOPWORDS.has(w) && w.length >= 3);
        if (meaningful.length === 0) return;

        // Reject single-word topics if they're already part of an existing multi-word topic
        const lc = cleaned.toLowerCase();
        for (let i = 0; i < topics.length; i++) {
            const existing = topics[i].toLowerCase();
            if (existing === lc) return;                              // exact dup
            if (existing.includes(lc) && existing.length > lc.length) return; // subset
            if (lc.includes(existing) && lc.length > existing.length) {
                // New phrase is a superset of an existing one → replace it
                topics[i] = titleCase(cleaned);
                return;
            }
        }
        topics.push(titleCase(cleaned));
    };

    // 1) Cleaned title as the headline topic
    const subject = pickSubject(titleStr);
    pushTopic(subject);

    // 2) Proper-noun phrases (2-5 capitalised words) from the WHOLE source
    const properRe = /\b([A-Z][a-zA-Z0-9]+(?:\s+(?:[A-Z][a-zA-Z0-9]+|of|for|the|and|&|in|on))*\s+[A-Z][a-zA-Z0-9]+)\b/g;
    const properFreq = {};
    let m;
    while ((m = properRe.exec(source)) !== null) {
        const phrase = m[1].trim();
        const wc = phrase.split(/\s+/).length;
        if (wc >= 2 && wc <= 5) properFreq[phrase] = (properFreq[phrase] || 0) + 1;
    }
    const properSorted = Object.entries(properFreq)
        .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
        .slice(0, 10);
    for (const [phrase] of properSorted) pushTopic(phrase);

    // 3) Bigrams/trigrams — only when we have a transcript. If we don't have a
    //    transcript, skip this step: chopping the title into 2-word slices just
    //    produces noisy duplicates of topic #1.
    if (transcriptStr.length > 100) {
        const transcriptLower = transcriptStr.toLowerCase();
        const tokens = transcriptLower.match(/[a-z][a-z0-9'\-]{1,}/g) || [];
        const bigrams = {};
        const trigrams = {};
        for (let i = 0; i < tokens.length - 1; i++) {
            const w1 = tokens[i], w2 = tokens[i + 1];
            if (STOPWORDS.has(w1) || STOPWORDS.has(w2)) continue;
            if (w1.length < 3 || w2.length < 3) continue;
            const bg = `${w1} ${w2}`;
            bigrams[bg] = (bigrams[bg] || 0) + 1;
            if (i < tokens.length - 2) {
                const w3 = tokens[i + 2];
                if (w3.length >= 3 && !STOPWORDS.has(w3)) {
                    const tg = `${w1} ${w2} ${w3}`;
                    trigrams[tg] = (trigrams[tg] || 0) + 1;
                }
            }
        }
        // Trigrams first (more descriptive), then bigrams
        const trigramSorted = Object.entries(trigrams)
            .filter(([, c]) => c >= 2)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6);
        for (const [phrase] of trigramSorted) pushTopic(phrase);

        const bigramSorted = Object.entries(bigrams)
            .filter(([, c]) => c >= 3)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10);
        for (const [phrase] of bigramSorted) pushTopic(phrase);
    }

    // 4) Last-resort single words (length >= 6) ONLY if we still have very few topics
    //    AND only words that don't already appear in any existing topic.
    if (topics.length < 4) {
        const allText = source.toLowerCase();
        const tokens = allText.match(/[a-z][a-z0-9'\-]{1,}/g) || [];
        const wf = {};
        for (const w of tokens) {
            if (STOPWORDS.has(w) || w.length < 6) continue;
            wf[w] = (wf[w] || 0) + 1;
        }
        const wordSorted = Object.entries(wf)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8);
        for (const [w] of wordSorted) {
            // Skip if this word is already inside any topic we have
            if (topics.some(t => t.toLowerCase().split(/\s+/).includes(w))) continue;
            pushTopic(w);
        }
    }

    // Cap at 6 topics for a tidy "Main Topics" list
    const final = topics.slice(0, 6);
    if (final.length === 0) {
        return ['Main Topic', 'Key Concepts', 'Examples & Walkthrough', 'Final Takeaways'];
    }
    return final;
}

function titleCase(s) {
    const small = new Set(['a','an','and','of','for','the','in','on','to','at','by','with','&','vs','or','but']);
    return s.split(/\s+/).map((w, i) => {
        const lw = w.toLowerCase();
        // Keep all-caps acronyms (AI, API, SDK, NVIDIA, etc.)
        if (/^[A-Z0-9]{2,}$/.test(w)) return w;
        if (i > 0 && small.has(lw)) return lw;
        return lw.charAt(0).toUpperCase() + lw.slice(1);
    }).join(' ');
}

// Build sections by chunking the transcript and labelling each chunk with a
// multi-word phrase derived from the chunk's actual content.
function buildSectionsFromTranscript(transcript, duration, topics) {
    const sentences = transcript.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+/g) || [transcript];
    const targetSegments = Math.min(10, Math.max(5, Math.round(duration / 600))); // ~1 section per 10 min
    const perChunk = Math.max(1, Math.ceil(sentences.length / targetSegments));

    const sections = [];
    for (let i = 0; i < targetSegments; i++) {
        const chunk = sentences.slice(i * perChunk, (i + 1) * perChunk).join(' ').trim();
        if (!chunk) continue;

        // Try to derive a 2-4 word LABEL from the chunk:
        //   a) Most frequent proper-noun phrase in this chunk, else
        //   b) Most frequent content bigram, else
        //   c) First few content words.
        let label = '';

        // a) Proper-noun phrase
        const properRe = /\b([A-Z][a-zA-Z0-9]+(?:\s+[A-Z][a-zA-Z0-9]+){1,3})\b/g;
        const propFreq = {};
        let pm;
        while ((pm = properRe.exec(chunk)) !== null) {
            propFreq[pm[1]] = (propFreq[pm[1]] || 0) + 1;
        }
        const propTop = Object.entries(propFreq).sort((a, b) => b[1] - a[1])[0];
        if (propTop) label = propTop[0];

        // b) Content bigram
        if (!label) {
            const tks = (chunk.toLowerCase().match(/[a-z][a-z0-9'\-]{2,}/g) || []);
            const bf = {};
            for (let j = 0; j < tks.length - 1; j++) {
                const a = tks[j], b = tks[j + 1];
                if (STOPWORDS.has(a) || STOPWORDS.has(b)) continue;
                if (a.length < 4 || b.length < 4) continue;
                const k = `${a} ${b}`;
                bf[k] = (bf[k] || 0) + 1;
            }
            const bgTop = Object.entries(bf).sort((a, b) => b[1] - a[1])[0];
            if (bgTop) label = titleCase(bgTop[0]);
        }

        // c) Fallback: first 3 content words
        if (!label) {
            const words = (chunk.match(/[A-Za-z][A-Za-z0-9'\-]{3,}/g) || [])
                .filter(w => !STOPWORDS.has(w.toLowerCase()))
                .slice(0, 3);
            label = words.length ? titleCase(words.join(' ')) : `Section ${i + 1}`;
        }

        const description = chunk.length > 220 ? chunk.slice(0, 220).trim() + '…' : chunk;

        sections.push({
            time: Math.floor((i / targetSegments) * duration),
            label: label,
            description: description
        });
    }
    return sections;
}

// NEW: Generate sections dynamically based on video type and duration
// Now accepts `topics` (extracted keywords from real title) and `title` so labels
// become video-specific (e.g. "Main Content - Part 1" → "React Hooks - Part 1").
function generateDynamicSections(videoType, duration, topics, title) {
    topics = topics || [];
    const subject = pickSubject(title, topics);
    const t = (i) => topics[i] || subject;
    const sections = [];

    // Section templates with percentage-based positioning.
    // Labels use ${SUBJECT}, ${T0}, ${T1}, ... placeholders that we substitute with real keywords.
    const templates = {
        tutorial: [
            { percent: 0,    label: `Introduction to ${subject}`, description: `Overview of what will be covered in this ${subject} tutorial` },
            { percent: 0.08, label: `Setup & Prerequisites`,      description: `Required tools, software, and preparation needed for ${subject}` },
            { percent: 0.20, label: `${t(0)} — Core Concepts`,    description: `Fundamental concepts of ${t(0)} and theory explanation` },
            { percent: 0.40, label: `${t(1)} Walkthrough`,        description: `Step-by-step demonstration of ${t(1)}` },
            { percent: 0.65, label: `Hands-on with ${t(2)}`,      description: `Real-world applications and examples around ${t(2)}` },
            { percent: 0.85, label: `Tips & Best Practices`,      description: `Pro tips, pitfalls, and recommendations for ${subject}` },
            { percent: 0.95, label: `Conclusion & Next Steps`,    description: `Summary of ${subject} and what to learn next` }
        ],
        review: [
            { percent: 0,    label: `Introducing ${subject}`,     description: `What we're reviewing today and why` },
            { percent: 0.10, label: `First Look at ${subject}`,   description: `Unboxing and initial impressions` },
            { percent: 0.25, label: `${t(0)} Features`,           description: `Key features of ${t(0)} highlighted` },
            { percent: 0.45, label: `Testing ${t(1)}`,            description: `Real-world performance tests on ${t(1)}` },
            { percent: 0.65, label: `Pros & Cons of ${subject}`,  description: `Detailed strengths and weaknesses` },
            { percent: 0.80, label: `${subject} vs Alternatives`, description: `How ${subject} compares to competitors` },
            { percent: 0.92, label: `Final Verdict on ${subject}`,description: `Overall recommendation and rating` }
        ],
        news: [
            { percent: 0,    label: `Breaking: ${subject}`,        description: `Top stories about ${subject}` },
            { percent: 0.15, label: `${t(0)} — Main Coverage`,    description: `Detailed coverage of the primary news` },
            { percent: 0.40, label: `Background on ${subject}`,   description: `Historical context and relevant background` },
            { percent: 0.60, label: `Expert Analysis`,            description: `Industry expert insights on ${subject}` },
            { percent: 0.80, label: `Impact of ${subject}`,       description: `What this means for the industry and users` },
            { percent: 0.92, label: `Wrap-Up`,                    description: `Summary and call to action` }
        ],
        keynote: [
            { percent: 0,    label: `Opening & Welcome`,           description: `Introduction and welcome message` },
            { percent: 0.10, label: `${subject} Vision`,           description: `Vision and strategic direction around ${subject}` },
            { percent: 0.25, label: `Announcing ${t(0)}`,         description: `Key product launches and reveals` },
            { percent: 0.45, label: `${t(1)} Demo`,               description: `Live demonstrations of ${t(1)}` },
            { percent: 0.65, label: `${t(2)} Showcase`,           description: `Partnerships and ecosystem updates` },
            { percent: 0.80, label: `Future Roadmap`,             description: `Upcoming features and long-term plans for ${subject}` },
            { percent: 0.92, label: `Closing & Call to Action`,   description: `Wrap-up and next steps` }
        ],
        interview: [
            { percent: 0,    label: `Meet the Guest`,              description: `Guest introduction and ${subject} topic overview` },
            { percent: 0.10, label: `Background & Story`,         description: `Guest's journey related to ${subject}` },
            { percent: 0.30, label: `Discussing ${t(0)}`,         description: `Deep dive into ${t(0)}` },
            { percent: 0.55, label: `Insights on ${t(1)}`,        description: `Important insights about ${t(1)}` },
            { percent: 0.75, label: `Q&A on ${subject}`,          description: `Questions and detailed answers` },
            { percent: 0.92, label: `Closing Thoughts`,           description: `Final thoughts and recommendations` }
        ],
        documentary: [
            { percent: 0,    label: `Opening — ${subject}`,        description: `Introduction to ${subject} and setting` },
            { percent: 0.15, label: `History of ${subject}`,      description: `Historical context and background` },
            { percent: 0.35, label: `${t(0)} — Main Narrative`,   description: `Core story and key events` },
            { percent: 0.55, label: `Expert Interviews`,          description: `Insights from subject matter experts on ${subject}` },
            { percent: 0.75, label: `Analysis of ${t(1)}`,        description: `Deep analysis and reflection on ${t(1)}` },
            { percent: 0.92, label: `Conclusion`,                 description: `Final thoughts and takeaways about ${subject}` }
        ],
        generic: [
            { percent: 0,    label: `Introduction to ${subject}`,  description: `Opening and overview of ${subject}` },
            { percent: 0.15, label: `${t(0)}`,                    description: `First major topic: ${t(0)}` },
            { percent: 0.35, label: `${t(1)}`,                    description: `Second major topic: ${t(1)}` },
            { percent: 0.55, label: `${t(2)} — Examples`,         description: `Practical demonstrations and examples` },
            { percent: 0.75, label: `${t(3)} — Analysis`,         description: `In-depth analysis and insights` },
            { percent: 0.92, label: `Wrap-Up: ${subject}`,        description: `Summary and final thoughts on ${subject}` }
        ]
    };

    const template = templates[videoType] || templates.generic;

    // Convert percentages to actual timestamps based on duration
    template.forEach(section => {
        sections.push({
            time: Math.floor(duration * section.percent),
            label: section.label,
            description: section.description
        });
    });

    // For very long videos (>1 hour), add more sections — also keyword-aware
    if (duration > 3600) {
        const additionalSections = [
            { percent: 0.25, label: `Deep Dive: ${t(3) || subject}`, description: `Detailed exploration of ${t(3) || subject}` },
            { percent: 0.50, label: `Deep Dive: ${t(4) || t(0)}`,    description: `Another detailed exploration` },
            { percent: 0.70, label: `Advanced ${subject}`,           description: `Advanced topics and discussions` }
        ];

        additionalSections.forEach(section => {
            sections.push({
                time: Math.floor(duration * section.percent),
                label: section.label,
                description: section.description
            });
        });

        sections.sort((a, b) => a.time - b.time);
    }

    return sections;
}

// Pick a short subject phrase (3-5 words) from the real video title.
// Strips boilerplate like "How to", "Tutorial:", trailing years, channel suffixes,
// emojis, and content after | / - separators so the result reads like a topic title.
function pickSubject(title, topics) {
    if (!title) return (topics && topics[0]) ? topics[0] : 'This Video';

    let cleaned = title
        // remove emoji / pictographs
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/gu, '')
        // strip common leading boilerplate
        .replace(/^\s*(how to|tutorial[:\-]?|guide to|introduction to|intro to|the complete|complete guide to|learn|crash course[:\-]?|a beginner'?s? guide to|beginner'?s? guide to|deep dive into|everything (you need to know )?about|explained[:\-]?)\s*/i, '')
        // drop everything after the first | or em/en dash (channel name, year suffix, etc.)
        .replace(/\s*[\|\u2013\u2014].*$/, '')
        // drop a trailing " - <something>" only if the trailing part is short (likely channel/tag)
        .replace(/\s*-\s*[^-]{2,40}$/, '')
        // drop bracketed extras like (Full Course), [2024]
        .replace(/\(.*?\)|\[.*?\]/g, '')
        // drop trailing year (e.g. "2024", "2025")
        .replace(/\s+\d{4}\s*$/, '')
        // drop generic trailing words
        .replace(/\b(tutorial|explained|full course|complete course|crash course|guide|walkthrough|review|reaction|video)\s*$/i, '')
        // collapse whitespace and trailing punctuation
        .replace(/[.,;:!?]+\s*$/, '')
        .replace(/\s+/g, ' ')
        .trim();

    // Keep between 3 and 5 words for a clean headline
    let words = cleaned.split(/\s+/).filter(Boolean);
    if (words.length > 5) words = words.slice(0, 5);

    // If we ended up with < 3 words after cleaning, fall back to the first 5 words
    // of the ORIGINAL title (still better than a single word).
    if (words.length < 3 && title) {
        const raw = title
            .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/gu, '')
            .replace(/\s+/g, ' ').trim().split(/\s+/);
        words = raw.slice(0, Math.min(5, Math.max(3, raw.length)));
    }

    const result = titleCase(words.join(' '));
    return result || (topics && topics[0]) || 'This Video';
}

// Update video info display
function updateVideoInfo() {
    document.getElementById('videoDuration').textContent = `📅 ${formatTime(videoDuration)}`;
    if (!videoAnalysis && videoDuration > 0) {
        generateVideoAnalysis(currentVideoId, currentVideoTitle);
    }
}

// Format time (seconds to HH:MM:SS or MM:SS)
function formatTime(seconds) {
    seconds = Math.floor(seconds);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
        return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Get current section based on video time
function getCurrentSection() {
    if (!videoAnalysis || !player) return null;
    const currentTime = Math.floor(player.getCurrentTime());

    let currentSection = videoAnalysis.sections[0];
    for (const section of videoAnalysis.sections) {
        if (section.time <= currentTime) {
            currentSection = section;
        } else {
            break;
        }
    }
    return currentSection;
}

// Get sections in next 5 minutes from current time
function getNext5MinSections() {
    if (!videoAnalysis || !player) return [];
    const currentTime = Math.floor(player.getCurrentTime());
    const fiveMinLater = currentTime + 300;

    return videoAnalysis.sections.filter(section =>
        section.time > currentTime && section.time <= fiveMinLater
    );
}

// Quick ask from prompt chips
function quickAsk(question) {
    document.getElementById('chatInput').value = question;
    sendMessage();
}

// Send message
function sendMessage() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    if (!message) return;

    addUserMessage(message);
    input.value = '';

    showTypingIndicator();

    setTimeout(() => {
        removeTypingIndicator();
        const response = generateResponse(message);
        addAgentMessage(response);
    }, 1200);
}

// Generate AI response
function generateResponse(query) {
    // Check if analysis is ready
    if (!videoAnalysis) {
        return `⏳ I'm still loading the video analysis. Please wait a moment and try again!<br><br>If the video doesn't load, try clicking play on the video first.`;
    }

    const q = query.toLowerCase();

    if (q.includes('what') && (q.includes('about') || q.includes('video'))) {
        return getVideoOverview();
    }

    if (q.includes('summar') || q.includes('summary')) {
        return generateFullSummary();
    }

    if (q.includes('key') || q.includes('takeaway') || q.includes('main point')) {
        return getKeyTakeaways();
    }

    if (q.includes('next') || q.includes('upcoming') || q.includes('5 min') || q.includes('coming')) {
        return getUpcomingContent();
    }

    if (q.includes('current') || q.includes('now') || q.includes('happening')) {
        return getCurrentMoment();
    }

    if (q.includes('topic') || q.includes('cover')) {
        return getMainTopics();
    }

    if (q.includes('conclusion') || q.includes('end') || q.includes('final')) {
        return getConclusion();
    }

    return getDefaultResponse(query);
}

function getVideoOverview() {
    if (!videoAnalysis) return 'Loading video analysis...';

    return `🎬 <strong>${videoAnalysis.title} Overview</strong>

This video covers the following main topics:

${videoAnalysis.topics.map(topic => `• <strong>${topic}</strong>`).join('\n')}

📊 <strong>Video Stats:</strong>
• Duration: ${formatTime(videoAnalysis.duration)}
• Sections: ${videoAnalysis.sections.length}
• Currently at: ${formatTime(player.getCurrentTime())}
• Video Type: ${videoAnalysis.videoType || 'general'}

💡 <em>Click on the timestamps below to jump to specific sections!</em>`;
}

function generateFullSummary() {
    if (!videoAnalysis) return 'Loading video analysis...';

    let summary = `📝 <strong>Complete Video Summary</strong>\n\n`;
    summary += `<strong>${videoAnalysis.title}</strong>\n`;
    summary += `Total Duration: ${formatTime(videoAnalysis.duration)}\n\n`;

    videoAnalysis.sections.forEach((section, i) => {
        summary += `<strong>${i + 1}. ${section.label}</strong> (${formatTime(section.time)})\n`;
        summary += `${section.description}\n\n`;
    });

    summary += `🎯 <strong>Main Topics:</strong>\n`;
    videoAnalysis.topics.forEach(topic => {
        summary += `• ${topic}\n`;
    });

    return summary;
}

function getKeyTakeaways() {
    if (!videoAnalysis) return 'Loading video analysis...';

    const subject = videoAnalysis.topics[0] || videoAnalysis.title || 'this video';
    const sections = videoAnalysis.sections || [];

    // Pick up to 6 high-signal takeaway sections, spread across the video
    // (always include first + last; pick evenly-spaced ones in between).
    let picks = [];
    if (sections.length <= 6) {
        picks = sections.slice();
    } else {
        const desired = 6;
        const step = (sections.length - 1) / (desired - 1);
        const seen = new Set();
        for (let i = 0; i < desired; i++) {
            const idx = Math.round(i * step);
            if (!seen.has(idx)) {
                seen.add(idx);
                picks.push(sections[idx]);
            }
        }
    }

    // Build a meaningful takeaway line for each pick: use the section's own
    // description if it's substantive, otherwise fall back to a generated one
    // that references the section label and the video subject.
    const takeaways = picks.map((s, i) => {
        let line = (s.description || '').trim();
        // If description is empty, very short, or generic, synthesise something
        // that at least mentions the actual section label and subject.
        if (!line || line.length < 25) {
            line = `Covers <strong>${s.label}</strong> in the context of ${subject}.`;
        }
        return `<strong>${i + 1}. ${s.label}</strong>  <span style="color:#888">· ${formatTime(s.time)}</span><br>${line}`;
    }).join('\n\n');

    // Critical timestamp cards (clickable jump points) — first 5 sections
    const cards = sections.slice(0, 5).map(s =>
        `<div class="timestamp-card" onclick="jumpToTime(${s.time})">
<div class="timestamp-time">⏱️ ${formatTime(s.time)}</div>
<div class="timestamp-text">${s.label}</div>
</div>`
    ).join('');

    // Topic chips (compact, no filler text)
    const topicChips = (videoAnalysis.topics || []).slice(0, 6)
        .map(t => `<span style="display:inline-block;background:#2a2a2a;padding:4px 10px;margin:3px;border-radius:12px;font-size:12px">${t}</span>`)
        .join('');

    return `🎯 <strong>Key Takeaways from "${subject}"</strong>

${takeaways}

<strong>🏷️ Main Topics</strong>
${topicChips}

<strong>📍 Jump to Critical Moments</strong>
${cards}`;
}

function getUpcomingContent() {
    if (!videoAnalysis || !player) return 'Loading video analysis...';

    const currentTime = Math.floor(player.getCurrentTime());
    const fiveMinLater = Math.min(currentTime + 300, videoAnalysis.duration);
    const upcomingSections = getNext5MinSections();

    let response = `⏭️ <strong>What's Coming in the Next 5 Minutes</strong>\n\n`;
    response += `📍 <strong>Current Time:</strong> ${formatTime(currentTime)}\n`;
    response += `⏰ <strong>Total Duration:</strong> ${formatTime(videoAnalysis.duration)}\n`;
    response += `🎯 <strong>Looking ahead to:</strong> ${formatTime(fiveMinLater)}\n\n`;

    if (upcomingSections.length === 0) {
        // Find the next section after current time
        const nextSection = videoAnalysis.sections.find(s => s.time > currentTime);
        if (nextSection) {
            const timeUntil = nextSection.time - currentTime;
            response += `<strong>Next Section Coming Up:</strong>\n`;
            response += `<div class="timestamp-card" onclick="jumpToTime(${nextSection.time})">
                <div class="timestamp-time">⏱️ ${formatTime(nextSection.time)} (in ${formatTime(timeUntil)})</div>
                <div class="timestamp-text"><strong>${nextSection.label}</strong><br>${nextSection.description}</div>
            </div>`;
        } else {
            const timeRemaining = videoAnalysis.duration - currentTime;
            response += `🏁 <strong>You're near the end of the video!</strong><br>
            Time remaining: ${formatTime(timeRemaining)}<br>
            No more major sections in the next 5 minutes.`;
        }
    } else {
        response += `<strong>Upcoming Sections (${upcomingSections.length}):</strong>\n`;
        upcomingSections.forEach(section => {
            const timeUntil = section.time - currentTime;
            response += `<div class="timestamp-card" onclick="jumpToTime(${section.time})">
                <div class="timestamp-time">⏱️ ${formatTime(section.time)} (in ${formatTime(timeUntil)})</div>
                <div class="timestamp-text"><strong>${section.label}</strong><br>${section.description}</div>
            </div>`;
        });
    }

    response += `\n💡 <strong>Pro Tip:</strong> Take notes during these sections and pay attention to the key concepts being discussed!`;

    return response;
}

function getCurrentMoment() {
    if (!videoAnalysis || !player) return 'Loading video analysis...';

    const currentTime = Math.floor(player.getCurrentTime());
    const currentSection = getCurrentSection();
    const progress = ((currentTime / videoAnalysis.duration) * 100).toFixed(1);

    if (!currentSection) {
        return `📍 <strong>Current Moment:</strong> ${formatTime(currentTime)}<br>📊 Progress: ${progress}%<br><br>The video is just getting started!`;
    }

    return `📍 <strong>Currently Watching</strong>

<strong>Time:</strong> ${formatTime(currentTime)} / ${formatTime(videoAnalysis.duration)}
<strong>Progress:</strong> ${progress}%
<strong>Section:</strong> ${currentSection.label}

<strong>What's happening:</strong>
${currentSection.description}`;
}

function getMainTopics() {
    if (!videoAnalysis) return 'Loading video analysis...';

    let response = `📚 <strong>Main Topics in ${videoAnalysis.title}</strong>\n\n`;
    response += `⏰ <strong>Total Duration:</strong> ${formatTime(videoAnalysis.duration)}\n\n`;

    videoAnalysis.topics.forEach((topic, i) => {
        response += `${i + 1}. <strong>${topic}</strong>\n`;
    });

    response += `\n🎯 <strong>All Video Sections (${videoAnalysis.sections.length}):</strong>\n`;
    videoAnalysis.sections.forEach(section => {
        response += `<div class="timestamp-card" onclick="jumpToTime(${section.time})">
            <div class="timestamp-time">⏱️ ${formatTime(section.time)}</div>
            <div class="timestamp-text">${section.label}</div>
        </div>`;
    });

    return response;
}

// NEW: Get conclusion/ending of video
function getConclusion() {
    if (!videoAnalysis) return 'Loading video analysis...';

    const lastSections = videoAnalysis.sections.slice(-2);

    let response = `🏁 <strong>Video Conclusion</strong>\n\n`;
    response += `📅 <strong>Total Duration:</strong> ${formatTime(videoAnalysis.duration)}\n\n`;
    response += `<strong>Closing Sections:</strong>\n`;

    lastSections.forEach(section => {
        response += `<div class="timestamp-card" onclick="jumpToTime(${section.time})">
            <div class="timestamp-time">⏱️ ${formatTime(section.time)}</div>
            <div class="timestamp-text"><strong>${section.label}</strong><br>${section.description}</div>
        </div>`;
    });

    return response;
}

function getDefaultResponse(query) {
    return `🤔 I understand you're asking about: "<em>${query}</em>"

I can help you with:

• 📝 <strong>Summary</strong> - Get a complete overview
• 🎯 <strong>Key Points</strong> - Main takeaways
• ⏭️ <strong>Next 5 Min</strong> - What's coming up
• 📍 <strong>Current Moment</strong> - What's happening now
• 💡 <strong>Topics</strong> - All subjects covered
• 🏁 <strong>Conclusion</strong> - How the video ends
• ⏱️ <strong>Specific timestamps</strong> - Jump to any section

Try asking specific questions about the content!`;
}

// Action button handlers
function generateSummary() {
    quickAsk('Give me a complete summary of this video');
}

function showKeyPoints() {
    quickAsk('What are the key takeaways from this video?');
}

function getUpcoming() {
    quickAsk('What is coming up in the next 5 minutes?');
}

function getTopics() {
    quickAsk('What are the main topics covered?');
}

// Jump to specific time in video
function jumpToTime(seconds) {
    if (player && player.seekTo) {
        player.seekTo(seconds, true);
        player.playVideo();
        addAgentMessage(`⏯️ Jumped to <strong>${formatTime(seconds)}</strong> in the video!`);
    }
}

// Add messages to chat
function addAgentMessage(content) {
    const chat = document.getElementById('chatContainer');
    const message = document.createElement('div');
    message.className = 'message agent';
    message.innerHTML = `
        <div class="message-header">🎨 VideoMind Studio</div>
        <div class="message-content">${content.replace(/\n/g, '<br>')}</div>
    `;
    chat.appendChild(message);
    chat.scrollTop = chat.scrollHeight;
}

function addUserMessage(content) {
    const chat = document.getElementById('chatContainer');
    const message = document.createElement('div');
    message.className = 'message user';
    message.innerHTML = `
        <div class="message-header">You</div>
        <div class="message-content">${content}</div>
    `;
    chat.appendChild(message);
    chat.scrollTop = chat.scrollHeight;
}

// Typing indicator
function showTypingIndicator() {
    const chat = document.getElementById('chatContainer');
    const indicator = document.createElement('div');
    indicator.className = 'typing-indicator';
    indicator.id = 'typingIndicator';
    indicator.innerHTML = `
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
    `;
    chat.appendChild(indicator);
    chat.scrollTop = chat.scrollHeight;
}

function removeTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) indicator.remove();
}
