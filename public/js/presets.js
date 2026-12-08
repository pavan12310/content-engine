// presets.js - ready-made setups that fill in a website's profile in one click: what the business offers, who it's for, the writing
// style, quick facts and product documents for the knowledge base, starter keywords, competitors and writing rules.
// Facts come from the company's own website (read October 2026); prices change, so they're dated and should be checked.
export const PRESETS = {
  trupeer: {
    label: "Trupeer",
    match: /(^|\.)trupeer\.(ai|app)$/i,
    name: "Trupeer",
    url: "https://www.trupeer.ai",
    business_type: "saas",
    product: "Trupeer turns raw screen recordings into polished product videos and step-by-step documentation in minutes. Record with the Chrome extension (or upload a video, PPT, DOC or PDF); AI fixes the script, adds a studio-quality voiceover in 120+ accents and styles, smooth zooms and an optional AI avatar, and writes a matching guide with screenshots. Videos and guides translate into 65+ languages, export as MP4 with captions or as PDF, Word or Markdown, and can be published to a branded knowledge base with AI video search.",
    audience: "Product marketing, customer success, support, training (L&D) and documentation teams at software companies, plus solo professionals who demo or teach software.",
    style: {
      tone: "Clear, confident and practical, like a product expert showing a colleague how it's done. Show the workflow instead of hyping it.",
      reading_level: "General business readers",
      person: "second person (\"you\")",
      spelling: "American English",
      avoid: "revolutionary, game-changing, game changer, seamless, cutting-edge, unleash, supercharge, best-in-class, world-class",
      cta: "Start for free (no credit card required)",
      notes: "Call the product “Trupeer”. Show the workflow as: record your screen → AI edits the script, voice and zooms → share it as a video and a step-by-step guide. Mention the Chrome extension for recording. Only name features and integrations listed in the knowledge base.",
    },
    facts: [
      "Product: Trupeer (trupeer.ai)",
      "Recording: Chrome extension that captures the screen, a browser window or a tab; or upload an existing video, PPT, DOC or PDF",
      "AI editing: fixes grammar, removes filler words, adds smooth zooms on clicks; edit the video by editing the script",
      "Voiceover: 120+ AI accents and voice styles; clone your own voice",
      "Avatars: 100+ AI avatars, or your own custom avatar",
      "Translation: video, voiceover and guide into 65+ languages",
      "Documentation: step-by-step guides with screenshots, generated from the recording; learns your format from an uploaded doc",
      "Exports: MP4 with captions, SRT subtitles, documents as PDF, Word or Markdown; share links and embeds",
      "Help centers: guides embed into Zendesk, Intercom, Notion or an existing help center",
      "Knowledge base: branded, on your own domain, with AI video search that answers with timestamps",
      "Plans (as of October 2026, check trupeer.ai/pricing): Free trial for 10 days; Pro $40 a month billed yearly or $49 monthly; Scale $199 a month billed yearly or $249 monthly; Enterprise custom",
      "Getting started: no credit card required",
    ],
    documents: [
      { title: "Trupeer product overview", kind: "product", text: `Trupeer is an AI platform that turns screen recordings into polished videos, step-by-step guides and a searchable knowledge base.

AI Screen Recorder: a Chrome extension captures your screen, a browser or any tab, with clicks and actions included automatically. AI fixes the script (grammar, filler words), turns your raw voice into a polished AI voiceover (120+ accents and styles) and adds smooth zoom transitions on every click. You edit the video like a document: change the script and the video updates. Export as MP4 or share a link.

Documentation: upload any screen recording or video and Trupeer detects every action and writes a formatted, step-by-step document with screenshots and sections. Upload a sample doc and it learns your format for every new guide. Export as PDF or embed into Zendesk, Intercom, Notion or your help center.

Translation: pick a language and Trupeer generates a synced video with translated voiceover, script and timing, plus a matching guide with localized screenshots, in 65+ languages. Clone your own voice and use it across languages.

AI Avatar: choose from 100+ avatars or use your own; the avatar is synced to the recording, voiceover and timing, and adapts to every language you translate into.

Knowledge Base: a drag-and-drop builder publishes a branded knowledge base on your own domain. AI video search returns timestamped answers; content is indexed automatically. Share it with customers, new hires or your team.` },
      { title: "Plans and pricing (October 2026)", kind: "policy", text: `Pricing as listed on trupeer.ai/pricing in October 2026 (check the page before quoting; it changes).

Free: free for 10 days; 1,000 AI credits a month; recordings up to 5 minutes; AI video and document generation, standard AI voices, transcription and script polishing, browser extension and video upload, public share links and embeds.

Pro (solo professionals): $40 a month billed yearly, $49 monthly; 2,000 AI credits a month; recordings up to 10 minutes; one creator seat; watermark-free exports, document export (DOC, PDF, Markdown), MP4 export with captions, video editing (trim, split, skip, sync, crop), rewrite with AI, auto annotations.

Scale (specialised teams): $199 a month billed yearly, $249 monthly; 10,000 AI credits a month; recordings up to 15 minutes; 3 creator seats; AI translation in videos and docs, multi-language share pages, premium AI voices, custom skills, brand kit with logos, backgrounds and music.

Enterprise: custom pricing.

Yearly billing saves about 20%. No credit card is required to start.` },
    ],
    keywords: ["screen recording software", "ai video editor for product demos", "how to create a product demo video", "video documentation software", "sop video maker",
      "how to make a training video", "ai voiceover for screen recordings", "translate training videos", "step by step guide maker", "knowledge base software with video",
      "loom alternative", "scribe alternative", "how to record your screen on mac", "chrome screen recorder extension", "customer onboarding videos"],
    competitors: [{ url: "https://www.loom.com", name: "Loom" }, { url: "https://scribehow.com", name: "Scribe" }, { url: "https://www.guidde.com", name: "Guidde" },
      { url: "https://www.synthesia.io", name: "Synthesia" }, { url: "https://www.tango.us", name: "Tango" }],
    rules: [
      "Show the workflow in this order: record your screen, let AI polish the script, voice and zooms, then share it as a video and a step-by-step guide.",
      "Where a call to action fits, say you can start for free with no credit card.",
      "Never claim a Trupeer feature, integration or price that isn't in the knowledge base; use a placeholder instead.",
      "Avoid phrases like “game changer”.",
    ],
  },
};
export const presetFor = url => { try { const h = new URL(url).hostname; return Object.entries(PRESETS).find(([, p]) => p.match.test(h))?.[0] || null; } catch { return null; } };
