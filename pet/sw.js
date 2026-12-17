const CACHE = 'little-companion-shell-v115-nursery-sleep';
const ASSETS = ['./transfer.html', './transfer.css?v=101', './transfer-core.js?v=101', './transfer-page.js?v=101', './', './index.html', './styles.css?v=nursery-sleep-125', './brain.js?v=101', './talents.js?v=talents-124', './talent-show.js?v=talents-124', './pet-life.js?v=talents-124', './story-engine.js?v=101', './week-engine.js?v=101', './voice-memory.js?v=talents-124', './photo-frame.js?v=101', './radio-recorder.js?v=clock-114', './music-audio-bus.js?v=101', './music-clock.js?v=clock-114', './music-recording.js?v=clock-114', './music-score-data.js?v=kaeru-108', './music-player.js?v=kaeru-108', './music-tablet.js?v=kaeru-108', './music-instruments.js?v=instruments-102', './music-learning.js?v=instruments-102', './music-accompaniment-data.js?v=kaeru-108', './music-accompaniment.js?v=accompaniment-106', './music-effects.js?v=effects-107', './music-rhythm.js?v=talents-124', './music-video.js?v=together-123', './companion-scenes.js?v=101', './companion-director.js?v=101', './activity-lock.js?v=101', './pet-presentations.js?v=101', './echo-relay.js?v=101', './pet-speech.js?v=101', './two-pet-scenes.js?v=101', './two-pet-director.js?v=101', './speech-arbiter.js?v=101', './room-background.js?v=clock-111', './trouble-engine.js?v=101', './sulk-engine.js?v=101', './growth-engine.js?v=101', './generation-engine.js?v=family-121', './ritual-engine.js?v=101', './teeth-engine.js?v=bedtime-117', './app.js?v=nursery-sleep-125', './manifest.webmanifest', './sw.js', './icons/poko.svg', './icons/hill-clock-face.webp', './icons/radio-normal.webp', './icons/radio-recording.webp', './icons/radio-playing.webp'];
/* music の mp3 は ASSETS に入れない（重いので最初に全部落とさない） */
self.addEventListener('install', event => { event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) {
    event.respondWith(fetch(event.request));
    return;
  }


  if (requestUrl.pathname.includes('/music/') || event.request.headers.has('range')) {
    event.respondWith(fetch(event.request));
    return;
  }
  event.respondWith((async () => {
    try {
      const response = await fetch(event.request);
      if (response.ok) {
        const cache = await caches.open(CACHE);
        await cache.put(event.request, response.clone());
      }
      return response;
    } catch (_) {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      if (event.request.mode === 'navigate') return caches.match('./index.html');
      return new Response('', { status: 503, statusText: 'Offline' });
    }
  })());
});
