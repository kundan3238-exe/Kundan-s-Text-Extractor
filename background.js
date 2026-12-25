let creating;
async function ensureOffscreen() {
  if ((await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length) return;
  creating ??= chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['WORKERS'],
    justification: 'Keep the text reading engine loaded so snips are read quickly.',
  }).finally(() => { creating = null; });
  await creating;
}
chrome.runtime.onInstalled.addListener(() => ensureOffscreen().catch(() => {}));
chrome.runtime.onStartup.addListener(() => ensureOffscreen().catch(() => {}));

chrome.action.onClicked.addListener(async (tab) => {
  ensureOffscreen().catch(() => {}); // starts warming while you drag the box
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['select.js'] });
  } catch (e) {
    console.warn('Chrome does not allow snipping this page:', e.message);
  }
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type !== 'snip') return;
  (async () => {
    const shot = await chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'png' });
    await chrome.storage.session.set({ snip: { shot, ...msg } });
    await ensureOffscreen();
    await chrome.windows.create({ url: 'result.html', type: 'popup', width: 480, height: 660 });
  })();
});
