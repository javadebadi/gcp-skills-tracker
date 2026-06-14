// GCP Skills Completion Tracker - Content Script

(function () {
  const BANNER_ID = 'gcp-tracker-banner';

  function normalizeForCompare(url) {
    try {
      const u = new URL((url || '').trim());
      return (u.origin + u.pathname).replace(/\/$/, '').toLowerCase();
    } catch {
      return (url || '').trim().replace(/\/$/, '').toLowerCase();
    }
  }

  function injectStyles() {
    if (document.getElementById('gcp-tracker-styles')) return;
    const style = document.createElement('style');
    style.id = 'gcp-tracker-styles';
    style.textContent = `
      #${BANNER_ID} {
        position: fixed;
        bottom: 24px;
        right: 24px;
        background: #34a853;
        color: white;
        padding: 12px 18px;
        border-radius: 10px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 14px;
        font-weight: 500;
        box-shadow: 0 4px 16px rgba(0,0,0,0.22);
        z-index: 2147483647;
        display: flex;
        align-items: center;
        gap: 10px;
        max-width: 340px;
        animation: gcp-slide-in 0.3s ease;
      }
      @keyframes gcp-slide-in {
        from { transform: translateY(20px); opacity: 0; }
        to   { transform: translateY(0);   opacity: 1; }
      }
      #${BANNER_ID} .gcp-icon { font-size: 20px; flex-shrink: 0; }
      #${BANNER_ID} .gcp-text { flex: 1; line-height: 1.4; }
      #${BANNER_ID} .gcp-text strong { display: block; font-size: 13px; }
      #${BANNER_ID} .gcp-text span { font-size: 11px; opacity: 0.85; }
      #${BANNER_ID} .gcp-dismiss {
        background: rgba(255,255,255,0.2);
        border: none;
        color: white;
        border-radius: 6px;
        padding: 4px 10px;
        font-size: 12px;
        cursor: pointer;
        flex-shrink: 0;
      }
      #${BANNER_ID} .gcp-dismiss:hover { background: rgba(255,255,255,0.35); }

      #gcp-tracker-sidebar {
        position: fixed;
        top: 50%;
        right: 0;
        transform: translateY(-50%);
        z-index: 2147483647;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .gcp-sidebar-item {
        background: #1a73e8;
        color: white;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 11px;
        padding: 6px 10px 6px 12px;
        border-radius: 8px 0 0 8px;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 6px;
        box-shadow: -2px 2px 8px rgba(0,0,0,0.15);
        white-space: nowrap;
        max-width: 36px;
        overflow: hidden;
        transition: max-width 0.25s ease, background 0.15s;
        text-decoration: none;
      }
      .gcp-sidebar-item:hover { max-width: 200px; background: #1557b0; }
      .gcp-sidebar-item .gcp-s-icon { flex-shrink: 0; font-size: 14px; }
      .gcp-sidebar-item .gcp-s-label { opacity: 0; transition: opacity 0.15s 0.1s; white-space: nowrap; }
      .gcp-sidebar-item:hover .gcp-s-label { opacity: 1; }
      .gcp-sidebar-item.completed { background: #34a853; }
      .gcp-sidebar-item.completed:hover { background: #2d9248; }
    `;
    document.head.appendChild(style);
  }

  function removeBanner() {
    const existing = document.getElementById(BANNER_ID);
    if (existing) existing.remove();
  }

  function showCompletedBanner() {
    removeBanner();
    const banner = document.createElement('div');
    banner.id = BANNER_ID;
    banner.innerHTML = `
      <span class="gcp-icon">✅</span>
      <div class="gcp-text">
        <strong>You completed this!</strong>
        <span>Marked complete in GCP Skills Tracker</span>
      </div>
      <button class="gcp-dismiss">Dismiss</button>
    `;
    document.body.appendChild(banner);
    banner.querySelector('.gcp-dismiss').addEventListener('click', removeBanner);
    // Auto-dismiss after 6 seconds
    setTimeout(removeBanner, 6000);
  }

  function updateSidebar(isCompleted) {
    let sidebar = document.getElementById('gcp-tracker-sidebar');
    if (!sidebar) {
      sidebar = document.createElement('div');
      sidebar.id = 'gcp-tracker-sidebar';
      document.body.appendChild(sidebar);
    }
    sidebar.innerHTML = '';

    const item = document.createElement('div');
    item.className = 'gcp-sidebar-item' + (isCompleted ? ' completed' : '');
    item.title = isCompleted ? 'Marked complete in GCP Tracker' : 'Not yet marked complete';
    item.innerHTML = `
      <span class="gcp-s-icon">${isCompleted ? '✓' : '○'}</span>
      <span class="gcp-s-label">${isCompleted ? 'Completed' : 'Not completed'}</span>
    `;
    sidebar.appendChild(item);
  }

  function checkAndRender() {
    chrome.storage.sync.get(['completedUrls'], result => {
      const completedUrls = Array.isArray(result.completedUrls) ? result.completedUrls : [];
      const currentNorm = normalizeForCompare(window.location.href);
      const isCompleted = completedUrls.some(u => normalizeForCompare(u) === currentNorm);

      injectStyles();
      updateSidebar(isCompleted);

      if (isCompleted) {
        showCompletedBanner();
      } else {
        removeBanner();
      }
    });
  }

  // Run on load
  checkAndRender();

  // Re-run on SPA navigation
  let lastUrl = location.href;
  new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      setTimeout(checkAndRender, 500);
    }
  }).observe(document.body, { childList: true, subtree: true });

  // Re-run when popup sends REFRESH
  chrome.runtime.onMessage.addListener(msg => {
    if (msg.type === 'REFRESH') checkAndRender();
  });
})();
