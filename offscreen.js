// Lives in the background and keeps the reading engine loaded, so a snip does not pay the start-up cost.
const GROUPS = ['eng+spa+fra+deu', 'hin+mar+eng', 'ara', 'rus', 'chi_sim', 'jpn'];
const options = {
  workerPath: chrome.runtime.getURL('lib/worker.min.js'),
  corePath: chrome.runtime.getURL('lib'),
  langPath: chrome.runtime.getURL('lib'),
  workerBlobURL: false,
};
const pool = new Map(); // script group -> worker, most recently used last
let reporting = null;

function make(group) {
  return Tesseract.createWorker(group, 1, {
    ...options,
    logger: (m) => {
      if (group === reporting && m.status === 'recognizing text') {
        chrome.runtime.sendMessage({ target: 'result', type: 'progress', p: m.progress }).catch(() => {});
      }
    },
  });
}

function keep(group) {
  let worker = pool.get(group);
  if (worker) pool.delete(group);
  else worker = make(group);
  pool.set(group, worker);
  while (pool.size > 2) {
    const [oldest] = pool.keys();
    pool.get(oldest).then((w) => w.terminate());
    pool.delete(oldest);
  }
  return worker;
}

const lastGroup = () => {
  const g = localStorage.getItem('group');
  return GROUPS.includes(g) ? g : GROUPS[0];
};

const SCRIPTS = {
  'eng+spa+fra+deu': /\p{Script=Latin}/u,
  'hin+mar+eng': /[\p{Script=Devanagari}\p{Script=Latin}]/u,
  ara: /\p{Script=Arabic}/u,
  rus: /\p{Script=Cyrillic}/u,
  chi_sim: /\p{Script=Han}/u,
  jpn: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
};
// how much of the text is in the script this group should produce
function share(text, group) {
  const letters = text.match(/\p{L}/gu) || [];
  return letters.length ? letters.filter((ch) => SCRIPTS[group].test(ch)).length / letters.length : 0;
}
const letterCount = (s) => (s.match(/\p{L}/gu) || []).length;

async function recognize(worker, image, psm) {
  await worker.setParameters({ tessedit_pageseg_mode: psm });
  return (await worker.recognize(image)).data;
}

async function read(group, image, temporary) {
  const worker = await (temporary ? make(group) : keep(group));
  let data = await recognize(worker, image, '3');
  // partial or scattered text: let it look for any text it can find
  if (letterCount(data.text) < 3) {
    const again = await recognize(worker, image, '11');
    if (letterCount(again.text) > letterCount(data.text)) data = again;
  }
  if (temporary) await worker.terminate();
  const s = share(data.text, group);
  return { text: data.text, confidence: data.confidence, group, share: s, score: data.confidence * s };
}

// good enough to stop: mostly the right script and enough letters, or confident
const good = (r) => (r.share >= 0.8 && letterCount(r.text) >= 6) || (r.confidence >= 70 && r.share >= 0.5);

async function ocr(image) {
  const order = [lastGroup(), ...GROUPS.filter((g) => g !== lastGroup())];
  reporting = order[0];
  let best = await read(order[0], image);
  const rest = order.slice(1);
  // not convinced? try the other scripts, a few at a time
  const size = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
  while (!good(best) && rest.length) {
    const found = await Promise.all(rest.splice(0, size).map((g) => read(g, image, true)));
    for (const f of found) if (f.score > best.score) best = f;
  }
  reporting = null;
  localStorage.setItem('group', best.group);
  keep(best.group); // have it ready for next time
  return best;
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.target !== 'offscreen') return;
  ocr(msg.image).then(reply, (e) => reply({ error: e.message || String(e) }));
  return true;
});

keep(lastGroup());
