// contentScript.js
// This script will be injected on demand via scripting.executeScript.

(function(){
  // helper: returns true if the element should be excluded
  function isExcluded(el) {
    // Exclusion rule described by user:
    // exclude elements that have these classes simultaneously:
    // w-100, overview-section-toggle, collapsed
    try {
      const cls = el.classList;
      return cls.contains('w-100') && cls.contains('overview-section-toggle') && cls.contains('collapsed');
    } catch (e) {
      return false;
    }
  }

  function isBtnBtnLink(el){
    if (!(el instanceof Element)) return false;
    // must contain both 'btn' and 'btn-link' classes
    const cls = el.classList;
    return cls.contains('btn') && cls.contains('btn-link');
  }

  // Find candidate elements: those with class 'btn' and 'btn-link'
  const candidates = Array.from(document.querySelectorAll('.btn.btn-link'));
  // Filter out exclusions
  const toClick = candidates.filter(el => !isExcluded(el));

  // Perform clicks with small delay to be safer
  let clicked = 0;
  toClick.forEach((el, idx) => {
    setTimeout(() => {
      try {
        // scroll into view then dispatch real mouse events
        el.scrollIntoView({block:'center', inline:'center', behavior:'instant'});
        // first try element.click(); if not effective, emulate events
        try { el.click(); }
        catch(e) {
          const ev = new MouseEvent('click', {bubbles:true, cancelable:true, view:window});
          el.dispatchEvent(ev);
        }
      } catch (err){
        // ignore
      }
    }, idx * 120); // 120ms gap between clicks
    clicked++;
  });

  // Return counts
  const result = { matched: candidates.length, clicked: toClick.length };
  // When invoked via chrome.runtime.onMessage, we respond there — but if executed standalone, we log.
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) {
    // content script invoked via messaging will reply using the message handler below
    // but if executed directly, just return result to console
    console.log('HAUI bypass executed', result);
  } else {
    console.log('HAUI bypass (standalone)', result);
  }

  // Expose function for message handler if needed
  window.__HAUI_BYPASS_RESULT = result;
})();
