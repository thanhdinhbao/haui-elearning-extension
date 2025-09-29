// popup.js (version that injects contentScript if needed)
const bypassBtn = document.getElementById('bypassBtn');
const countBtn = document.getElementById('countBtn');
const matchedCountEl = document.getElementById('matchedCount');
const clickedCountEl = document.getElementById('clickedCount');
const logEl = document.getElementById('log');

function log(msg, color){
  const d = document.createElement('div');
  d.textContent = msg;
  if(color) d.style.color = color;
  logEl.prepend(d);
}

async function execOnActiveTab(fnName, payload) {
  const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  if (!tab) { log('No active tab', 'red'); return null; }

  try {
    // Inject contentScript.js first (it defines window.__HAUI_BYPASS_RESULT)
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['contentScript.js']
    });

    // then run a small script to read the result and return it
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (action) => {
        // if action === 'count', return matched only; if 'bypass_click' return result stored by contentScript
        // contentScript set window.__HAUI_BYPASS_RESULT
        if (action === 'count') {
          const candidates = Array.from(document.querySelectorAll('.btn.btn-link') || []);
          const excluded = candidates.filter(el => el.classList && el.classList.contains('w-100') && el.classList.contains('overview-section-toggle') && el.classList.contains('collapsed'));
          return { matched: candidates.length, excluded: excluded.length };
        } else {
          // Try to return previously stored result, or compute now
          return window.__HAUI_BYPASS_RESULT || { matched: document.querySelectorAll('.btn.btn-link').length, clicked: 0 };
        }
      },
      args: [fnName]
    });

    // results is array of InjectionResult, take first
    if (results && results[0] && results[0].result) {
      return results[0].result;
    }
    return null;
  } catch (err) {
    log('Error injecting script: ' + err.message, 'red');
    return null;
  }
}

bypassBtn.addEventListener('click', async () => {
  log('Injecting and performing bypass (clicks)…');
  // Inject & run contentScript first which triggers the clicks
  const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  if (!tab) { log('No active tab'); return; }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['contentScript.js']
    });
    // wait a short while then read result
    setTimeout(async () => {
      const res = await execOnActiveTab('bypass_click');
      if (res) {
        matchedCountEl.textContent = res.matched ?? 0;
        clickedCountEl.textContent = res.clicked ?? 0;
        log(`Clicked ${res.clicked} / Matched ${res.matched}`, res.clicked > 0 ? 'green' : 'orange');
      } else {
        log('No response from page', 'orange');
      }
    }, 600 + 120 * 5); // wait for clicks to happen (approx)
  } catch (err) {
    log('Inject failed: ' + err.message, 'red');
  }
});

countBtn.addEventListener('click', async () => {
  log('Counting matching elements…');
  const res = await execOnActiveTab('count');
  if (res) {
    matchedCountEl.textContent = res.matched ?? 0;
    log(`Matched: ${res.matched}, Excluded: ${res.excluded}`, 'blue');
  } else log('No response', 'orange');
});
