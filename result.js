const $ = (id) => document.getElementById(id);

async function copy(text) {
  await navigator.clipboard.writeText(text);
  $('status').textContent = 'Copied ✓';
  $('status').animate([{ transform: 'scale(1.3)', color: '#ff7a00' }, { transform: 'scale(1)' }], 400);
}
// exactly what is in the box
$('copy').onclick = () => copy($('out').value);
// words, numbers and punctuation on one line, without stray symbols
const tidy = (s) => s
  .replace(/[^\p{L}\p{M}\p{N}\s.,;:!?'"()।॥、。，！？،؟-]/gu, '')
  .replace(/\s+/g, ' ')
  .trim();
$('clean').onclick = () => copy(tidy($('out').value));

chrome.runtime.onMessage.addListener((m) => {
  if (m.target === 'result' && m.type === 'progress') $('bar').value = m.p;
});

(async () => {
  const { snip } = await chrome.storage.session.get('snip');
  const img = new Image();
  img.src = snip.shot;
  await img.decode();
  const s = img.width / snip.viewWidth; // screen zoom / high-DPI factor
  const { x, y, w, h } = snip.rect;
  const c = $('shot');
  const k = Math.max(1, 2 / s);
  c.width = w * s * k; // upscaling helps with small text
  c.height = h * s * k;
  c.getContext('2d').drawImage(img, x * s, y * s, w * s, h * s, 0, 0, c.width, c.height);

  // give the text some margin (cut-off text touching the edge reads badly) and flip dark backgrounds
  const pad = 24;
  const o = document.createElement('canvas');
  o.width = c.width + pad * 2;
  o.height = c.height + pad * 2;
  const g = o.getContext('2d');
  const corner = (cx, cy) => c.getContext('2d').getImageData(cx, cy, 1, 1).data;
  const px = [corner(0, 0), corner(c.width - 1, 0), corner(0, c.height - 1), corner(c.width - 1, c.height - 1)];
  const avg = [0, 1, 2].map((i) => Math.round(px.reduce((n, p) => n + p[i], 0) / 4));
  g.fillStyle = `rgb(${avg})`;
  g.fillRect(0, 0, o.width, o.height);
  g.drawImage(c, pad, pad);
  if (0.299 * avg[0] + 0.587 * avg[1] + 0.114 * avg[2] < 110) {
    g.globalCompositeOperation = 'difference';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, o.width, o.height);
  }
  const res = await chrome.runtime.sendMessage({ target: 'offscreen', image: o.toDataURL('image/png') });
  if (!res || res.error) throw new Error(res ? res.error : 'reader not ready');
  const data = res;
  $('frame').classList.remove('busy');
  $('bar').hidden = true;
  $('out').value = data.text.trim();
  $('status').textContent = data.text.trim() ? 'Done. Check it, then copy.' : 'No text found. Try a larger or sharper area.';
  prepare().catch(() => {}); // warm up the translator before the click
})().catch((e) => { $('frame').classList.remove('busy');
  $('status').textContent = 'Could not read the image: ' + (e.message || e); });

const names = new Intl.DisplayNames(['en'], { type: 'language' });
for (const code of 'en hi mr bn ta te kn ar bg cs da de el es fi fr he hr hu id it ja ko lt nl no pl pt ro ru sk sl sv th tr uk vi zh zh-Hant'.split(' ')) {
  $('to').add(new Option(names.of(code), code));
}
try { $('to').value = localStorage.getItem('to') || 'en'; } catch {}

function show(text) {
  $('tr').hidden = false;
  $('tr').value = text;
}

let detectorReady;
let early = {};
const translators = {};
const fromCache = new Map();
const getDetector = () => (detectorReady ??= LanguageDetector.create()
  .catch((e) => { detectorReady = null; throw e; }));
const getTranslator = (from, to) => (translators[from + to] ??= Translator.create({
  sourceLanguage: from,
  targetLanguage: to,
  monitor(m) {
    m.addEventListener('downloadprogress', (e) => {
      if (!busy) return; // only report downloads you asked for
      $('status').textContent = 'Downloading ' + names.of(to) + ' language pack… ' + Math.round(e.loaded * 100) + '%';
    });
  },
}).catch((e) => { delete translators[from + to]; throw e; }));

async function detect(text) {
  if (!fromCache.has(text)) {
    const from = (await (await getDetector()).detect(text))[0].detectedLanguage;
    if (from === 'und') throw new Error('language not recognized');
    fromCache.set(text, from);
  }
  return fromCache.get(text);
}

// rejects as soon as the signal aborts, without cancelling work other runs may share
const until = (promise, signal) => new Promise((resolve, reject) => {
  const stop = () => reject(new DOMException('Aborted', 'AbortError'));
  if (signal.aborted) return stop();
  signal.addEventListener('abort', stop, { once: true });
  promise.then(resolve, reject);
});

async function prepare() {
  const text = $('out').value.trim();
  if (!text || !('Translator' in self && 'LanguageDetector' in self)) return;
  const from = await detect(text);
  const to = $('to').value;
  if (from === to) return;
  const translator = await getTranslator(from, to);
  const result = translator.translate(text);
  result.catch(() => {});
  early = { key: to + text, result };
}

let job = 0;
let ctl = null;
let busy = false;

async function run() {
  const text = $('out').value.trim();
  const to = $('to').value;
  if (!text) return;
  ctl?.abort(); // stop whatever was translating, then start again with the new choice
  ctl = new AbortController();
  const { signal } = ctl;
  const me = ++job;
  $('copytr').disabled = $('cleantr').disabled = true;
  if (!('Translator' in self && 'LanguageDetector' in self)) {
    $('status').textContent = 'This browser has no built-in translator. Use Google Translate.';
    return;
  }
  busy = true;
  $('loader').hidden = false;
  $('status').textContent = 'Translating to ' + names.of(to) + '…';
  try {
    const from = await until(detect(text), signal);
    if (from === to) show(text);
    else if (early.key === to + text) show(await until(early.result, signal));
    else {
      const translator = await until(getTranslator(from, to), signal);
      show('');
      // show words as they arrive
      for await (const chunk of translator.translateStreaming(text, { signal })) $('tr').value += chunk;
    }
    $('copytr').disabled = $('cleantr').disabled = false;
    $('status').textContent = 'Translated from ' + names.of(from) + ' to ' + names.of(to);
  } catch (e) {
    if (me === job && e.name !== 'AbortError') {
      $('status').textContent = 'Could not translate (' + e.message + '). Try Google Translate.';
    }
  } finally {
    if (me === job) { busy = false; $('loader').hidden = true; }
  }
}

$('go').onclick = run;
$('to').onchange = () => {
  localStorage.setItem('to', $('to').value);
  // changed language midway (or after a result)? restart on its own
  if (busy || !$('tr').hidden) run();
  else prepare().catch(() => {});
};

$('copytr').onclick = () => copy($('tr').value);
$('cleantr').onclick = () => copy(tidy($('tr').value));
// sends the text to Google's website, which covers many more languages
$('google').onclick = () => {
  const q = new URLSearchParams({ sl: 'auto', tl: $('to').value, text: $('out').value, op: 'translate' });
  chrome.tabs.create({ url: 'https://translate.google.com/?' + q });
};

if ('LanguageDetector' in self) getDetector().catch(() => {}); // warm up while the text is being read
