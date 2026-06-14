let currentUrl = '';
let completedUrls = [];

function normalizeForCompare(url) {
  try {
    const u = new URL((url || '').trim());
    return (u.origin + u.pathname).replace(/\/$/, '').toLowerCase();
  } catch {
    return (url || '').trim().replace(/\/$/, '').toLowerCase();
  }
}

function canonicalize(url) {
  try {
    const u = new URL((url || '').trim());
    return (u.origin + u.pathname).replace(/\/$/, '');
  } catch {
    return (url || '').trim().replace(/\/$/, '');
  }
}

function showStatus(containerId, type, msg) {
  const el = document.getElementById(containerId);
  el.innerHTML = '';
  const d = document.createElement('div');
  d.className = 'status ' + type;
  d.textContent = msg;
  el.appendChild(d);
  setTimeout(() => { if (el.contains(d)) el.removeChild(d); }, 3000);
}

function isAlreadySaved(url) {
  const norm = normalizeForCompare(url);
  return completedUrls.some(u => normalizeForCompare(u) === norm);
}

function saveUrls(callback) {
  chrome.storage.sync.set({ completedUrls }, callback || (() => {}));
}

function notifyContentScript() {
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    if (tabs[0] && tabs[0].id) {
      chrome.tabs.sendMessage(tabs[0].id, { type: 'REFRESH' }).catch(() => {});
    }
  });
}

function renderList() {
  document.getElementById('count').textContent = completedUrls.length;
  const list = document.getElementById('completed-list');
  if (completedUrls.length === 0) {
    list.innerHTML = '<div class="empty-state">No courses marked yet.</div>';
    return;
  }
  list.innerHTML = '';
  completedUrls.forEach((url, i) => {
    const short = url
      .replace(/^https?:\/\/(www\.)?cloudskillsboost\.google/, '')
      .replace(/^https?:\/\/(www\.)?skills\.google/, '')
      || url;
    const item = document.createElement('div');
    item.className = 'completed-item';
    item.innerHTML = `
      <span class="check">✓</span>
      <span class="url-text" title="${url}">${short || url}</span>
      <button class="remove-btn" title="Remove">×</button>
    `;
    item.querySelector('.remove-btn').addEventListener('click', () => {
      completedUrls.splice(i, 1);
      saveUrls(() => {
        renderList();
        updateMarkButton();
        notifyContentScript();
      });
    });
    list.appendChild(item);
  });
}

function updateMarkButton() {
  const btn = document.getElementById('mark-btn');
  if (!currentUrl) {
    btn.disabled = true;
    btn.textContent = 'Mark as completed';
    return;
  }
  if (isAlreadySaved(currentUrl)) {
    btn.disabled = true;
    btn.textContent = '✓ Already marked complete';
  } else {
    btn.disabled = false;
    btn.textContent = 'Mark as completed';
  }
}

function addManualUrl() {
  const input = document.getElementById('manual-url');
  const raw = input.value.trim();

  if (!raw) {
    input.classList.add('error');
    showStatus('manual-status', 'error', 'Please paste a URL first.');
    setTimeout(() => input.classList.remove('error'), 2000);
    return;
  }

  let url = raw;
  if (!/^https?:\/\//i.test(url)) {
    url = 'https://' + url;
  }

  if (isAlreadySaved(url)) {
    showStatus('manual-status', 'already', 'Already in your completed list.');
    return;
  }

  completedUrls.push(canonicalize(url));
  saveUrls(() => {
    input.value = '';
    input.classList.remove('error');
    renderList();
    updateMarkButton();
    showStatus('manual-status', 'saved', '✓ URL saved!');
    notifyContentScript();
  });
}

// Init
chrome.storage.sync.get(['completedUrls'], result => {
  completedUrls = Array.isArray(result.completedUrls) ? result.completedUrls : [];
  renderList();

  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    const tab = tabs && tabs[0];
    const urlBox = document.getElementById('current-url');
    if (tab && tab.url) {
      currentUrl = tab.url.trim();
      urlBox.textContent = currentUrl;
      urlBox.classList.remove('no-url');
    } else {
      urlBox.textContent = 'Could not detect page URL';
      urlBox.classList.add('no-url');
    }
    updateMarkButton();
  });
});

document.getElementById('mark-btn').addEventListener('click', () => {
  if (!currentUrl) return;
  if (isAlreadySaved(currentUrl)) {
    showStatus('mark-status', 'already', 'Already in your completed list.');
    return;
  }
  completedUrls.push(canonicalize(currentUrl));
  saveUrls(() => {
    renderList();
    updateMarkButton();
    showStatus('mark-status', 'saved', '✓ Marked as completed!');
    notifyContentScript();
  });
});

function exportUrls() {
  if (completedUrls.length === 0) {
    showStatus('import-status', 'error', 'Nothing to export yet.');
    return;
  }
  const blob = new Blob([completedUrls.join('\n')], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'gcp-completed-courses.txt';
  a.click();
  URL.revokeObjectURL(a.href);
}

function importUrls(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    let added = 0;
    let skipped = 0;
    e.target.result.split('\n').forEach(line => {
      let url = line.trim();
      if (!url) return;
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      url = canonicalize(url);
      if (isAlreadySaved(url)) { skipped++; } else { completedUrls.push(url); added++; }
    });
    if (added === 0) {
      showStatus('import-status', 'already', skipped > 0 ? `All ${skipped} already in list.` : 'File was empty.');
      return;
    }
    saveUrls(() => {
      renderList();
      updateMarkButton();
      notifyContentScript();
      const msg = skipped > 0
        ? `Added ${added}, skipped ${skipped} duplicate${skipped === 1 ? '' : 's'}.`
        : `Added ${added} URL${added === 1 ? '' : 's'}.`;
      showStatus('import-status', 'saved', msg);
    });
  };
  reader.readAsText(file);
}

document.getElementById('manual-add-btn').addEventListener('click', addManualUrl);
document.getElementById('manual-url').addEventListener('keydown', e => {
  if (e.key === 'Enter') addManualUrl();
});
document.getElementById('export-btn').addEventListener('click', exportUrls);
document.getElementById('import-file').addEventListener('change', e => {
  importUrls(e.target.files[0]);
  e.target.value = '';
});
