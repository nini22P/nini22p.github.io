(function () {
  var desktop = document.getElementById('win7-desktop');
  var taskbarWindows = document.getElementById('taskbar-windows');
  var startOrb = document.getElementById('start-orb');
  var startMenu = document.getElementById('start-menu');
  var startSearch = document.getElementById('start-search');
  var startPrograms = document.getElementById('start-programs');
  var contextMenu = document.getElementById('win7-context-menu');
  var trayClock = document.getElementById('win7-clock');
  var trayCalendar = document.getElementById('tray-calendar');
  var showDesktopBtn = document.getElementById('show-desktop');
  var marquee = document.getElementById('selection-marquee');

  var zCounter = 100;
  var winSeq = 0;
  var windows = []; // { id, el, taskBtn, history: [url], histIdx: 0, docTitle: string }
  var allMinimizedByShowDesktop = false;
  var siteTitle = "22's HOME";

  var postsData = [];
  var postsEl = document.getElementById('zola-posts-data');
  if (postsEl) {
    try {
      postsData = JSON.parse(postsEl.textContent || '[]');
    } catch (e) {}
  }

  function isSameOriginUrl(href) {
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('javascript:')) return false;
    try {
      var u = new URL(href, window.location.origin);
      return u.origin === window.location.origin;
    } catch (e) {
      return false;
    }
  }

  function focusWindow(winObj, skipReplaceState) {
    if (!winObj) return;
    zCounter += 1;
    winObj.el.style.zIndex = zCounter;
    winObj.el.classList.remove('minimized');
    windows.forEach(function (w) {
      var isTarget = w.id === winObj.id;
      w.el.classList.toggle('active', isTarget);
      w.taskBtn.classList.toggle('active', isTarget);
    });
    if (winObj.docTitle) document.title = winObj.docTitle;
    var curUrl = winObj.history[winObj.histIdx];
    if (!skipReplaceState && curUrl && window.location.href !== curUrl) {
      try {
        history.replaceState({ url: curUrl, winId: winObj.id }, '', curUrl);
      } catch (e) {}
    }
    allMinimizedByShowDesktop = false;
  }

  function resetToDesktopUrl() {
    document.title = siteTitle;
    try {
      if (window.location.pathname !== '/' || window.location.hash) {
        history.replaceState(null, '', '/');
      }
    } catch (e) {}
  }

  function minimizeWindow(winObj) {
    winObj.el.classList.add('minimized');
    winObj.el.classList.remove('active');
    winObj.taskBtn.classList.remove('active');
    var topVisible = windows
      .filter(function (w) { return w.id !== winObj.id && !w.el.classList.contains('minimized'); })
      .sort(function (a, b) { return Number(b.el.style.zIndex || 0) - Number(a.el.style.zIndex || 0); })[0];
    if (topVisible) focusWindow(topVisible);
    else resetToDesktopUrl();
  }

  function closeWindow(winObj) {
    winObj.el.remove();
    winObj.taskBtn.remove();
    windows = windows.filter(function (w) { return w.id !== winObj.id; });
    var topVisible = windows
      .filter(function (w) { return !w.el.classList.contains('minimized'); })
      .sort(function (a, b) { return Number(b.el.style.zIndex || 0) - Number(a.el.style.zIndex || 0); })[0];
    if (topVisible) focusWindow(topVisible);
    else resetToDesktopUrl();
  }

  var WIN_STATE_KEY = 'win7_window_state';

  function loadWindowState() {
    try {
      var raw = localStorage.getItem(WIN_STATE_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (typeof s.width === 'number' && typeof s.height === 'number') return s;
    } catch (e) {}
    return null;
  }

  function saveWindowState(winEl) {
    try {
      var prev = loadWindowState() || {};
      var isMax = winEl.classList.contains('maximized');
      var state = {
        left: isMax && typeof prev.left === 'number' ? prev.left : parseFloat(winEl.style.left) || 0,
        top: isMax && typeof prev.top === 'number' ? prev.top : parseFloat(winEl.style.top) || 0,
        width: isMax && typeof prev.width === 'number' ? prev.width : parseFloat(winEl.style.width) || 1060,
        height: isMax && typeof prev.height === 'number' ? prev.height : parseFloat(winEl.style.height) || 760,
        maximized: isMax
      };
      localStorage.setItem(WIN_STATE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function toggleMaximize(winObj) {
    winObj.el.classList.toggle('maximized');
    saveWindowState(winObj.el);
  }

  function updateNavButtons(winObj) {
    var backBtn = winObj.el.querySelector('.nav-back');
    var fwdBtn = winObj.el.querySelector('.nav-forward');
    if (backBtn) backBtn.disabled = winObj.histIdx <= 0;
    if (fwdBtn) fwdBtn.disabled = winObj.histIdx >= winObj.history.length - 1;
  }

  function runScripts(container) {
    var scripts = container.querySelectorAll('script');
    scripts.forEach(function (oldScript) {
      var s = document.createElement('script');
      if (oldScript.src) s.src = oldScript.src;
      else s.textContent = oldScript.textContent;
      oldScript.parentNode.replaceChild(s, oldScript);
    });
  }

  function navigateWindow(winObj, url, pushHistory, recordWindowHistory) {
    fetch(url)
      .then(function (res) { return res.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var newWin = doc.querySelector('.aero-window');
        if (!newWin) {
          window.location.href = url;
          return;
        }
        var newTitle = newWin.querySelector('.aero-title-text');
        var newClient = newWin.querySelector('.aero-client');
        var curTitle = winObj.el.querySelector('.aero-title-text');
        var curClient = winObj.el.querySelector('.aero-client');
        if (curTitle && newTitle) curTitle.textContent = newTitle.textContent;
        if (curClient && newClient) {
          curClient.replaceWith(newClient);
          runScripts(newClient);
        }
        var pageTitle = doc.querySelector('title');
        if (pageTitle) {
          winObj.docTitle = pageTitle.textContent;
          if (winObj.el.classList.contains('active')) {
            document.title = winObj.docTitle;
          }
        }
        winObj.taskBtn.querySelector('span').textContent = newTitle ? newTitle.textContent : 'Window';
        if (recordWindowHistory !== false) {
          winObj.history = winObj.history.slice(0, winObj.histIdx + 1);
          winObj.history.push(url);
          winObj.histIdx = winObj.history.length - 1;
        }
        updateNavButtons(winObj);
        bindClientEvents(winObj);
        if (pushHistory !== false) {
          history.pushState({ url: url, winId: winObj.id }, '', url);
        }
      })
      .catch(function () {
        window.location.href = url;
      });
  }

  function bindClientEvents(winObj) {
    var client = winObj.el.querySelector('.aero-client');
    if (!client) return;

    var backBtn = client.querySelector('.nav-back');
    var fwdBtn = client.querySelector('.nav-forward');
    var refreshBtn = client.querySelector('.address-refresh');
    var searchInput = client.querySelector('.explorer-search');

    if (backBtn) {
      backBtn.onclick = function () {
        if (winObj.histIdx > 0) {
          winObj.histIdx -= 1;
          navigateWindow(winObj, winObj.history[winObj.histIdx], true, false);
        }
      };
    }
    if (fwdBtn) {
      fwdBtn.onclick = function () {
        if (winObj.histIdx < winObj.history.length - 1) {
          winObj.histIdx += 1;
          navigateWindow(winObj, winObj.history[winObj.histIdx], true, false);
        }
      };
    }
    if (refreshBtn) {
      refreshBtn.onclick = function () {
        navigateWindow(winObj, winObj.history[winObj.histIdx], false, false);
      };
    }
    if (searchInput) {
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          var q = searchInput.value.trim().toLowerCase();
          var main = winObj.el.querySelector('.aero-main');
          if (!main || !q) return;
          var matches = postsData.filter(function (p) {
            return p.title.toLowerCase().includes(q) || (p.tags || []).some(function (t) { return t.toLowerCase().includes(q); });
          });
          var html = '<div class="article-header"><h1>搜索结果: ' + q.replace(/</g, '&lt;') + '</h1></div>';
          if (matches.length === 0) {
            html += '<p>未找到匹配的文章。</p>';
          } else {
            html += '<ul class="post-list">' + matches.map(function (p) {
              return '<li class="post-item"><a class="post-title" href="' + p.url + '">' + p.title + '</a><span class="post-date">' + (p.date || '') + '</span></li>';
            }).join('') + '</ul>';
          }
          main.innerHTML = html;
        }
      });
    }

    client.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (!a) return;
      if (a.classList.contains('browser-ext')) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      var href = a.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('javascript:')) return;
      if (href.includes('/files/')) return;
      if (isSameOriginUrl(href) && a.target !== '_blank') {
        e.preventDefault();
        navigateWindow(winObj, a.href, true, true);
      } else if (/^https?:\/\//i.test(a.href)) {
        e.preventDefault();
        openBrowserWindow(a.href, a.textContent.trim());
      }
    });
  }

  function openBrowserWindow(url, label) {
    var winEl = document.createElement('div');
    winEl.className = 'aero-window active';
    var titleStr = (label ? label + ' - ' : '') + 'Internet Explorer';
    winEl.innerHTML =
      '<div class="aero-titlebar">' +
        '<div class="aero-titlebar-left">' +
          '<img class="aero-app-icon" src="/images/profile.png" alt="">' +
          '<span class="aero-title-text"></span>' +
        '</div>' +
        '<div class="aero-captions">' +
          '<button type="button" class="caption-btn caption-min" title="最小化">&#8722;</button>' +
          '<button type="button" class="caption-btn caption-max" title="最大化">&#9633;</button>' +
          '<button type="button" class="caption-btn caption-close" title="关闭">&#10005;</button>' +
        '</div>' +
      '</div>' +
      '<div class="aero-client">' +
        '<div class="explorer-topbar">' +
          '<div class="nav-arrows">' +
            '<button type="button" class="nav-circle-btn browser-back" title="后退" disabled>&larr;</button>' +
            '<button type="button" class="nav-circle-btn browser-fwd" title="前进" disabled>&rarr;</button>' +
          '</div>' +
          '<div class="address-bar">' +
            '<input type="url" class="address-input" spellcheck="false">' +
            '<button type="button" class="address-refresh browser-refresh" title="刷新">&#8635;</button>' +
          '</div>' +
          '<a class="tag-pill browser-ext" target="_blank" rel="noopener noreferrer" title="在浏览器新标签页打开">外部打开 &#8599;</a>' +
        '</div>' +
        '<div class="browser-frame-wrap">' +
          '<div class="browser-notice">' +
            '<span>部分网站（如 GitHub）因安全策略禁止在 iframe 中显示，如遇空白请点击右侧「外部打开」。</span>' +
          '</div>' +
          '<iframe class="browser-iframe" referrerpolicy="no-referrer-when-downgrade"></iframe>' +
        '</div>' +
      '</div>';

    winEl.querySelector('.aero-title-text').textContent = titleStr;
    desktop.appendChild(winEl);

    var saved = loadWindowState();
    var cascade = (windows.length % 6) * 26;
    var vw = desktop.clientWidth;
    var vh = desktop.clientHeight;
    var w = Math.min(saved ? saved.width : 1080, vw - 24);
    var h = Math.min(saved ? saved.height : 760, vh - 24);
    var baseLeft = saved ? saved.left : Math.round((vw - w) / 2);
    var baseTop = saved ? saved.top : Math.round((vh - h) / 2);
    var left = Math.max(8, Math.min(vw - w - 8, baseLeft + cascade));
    var top = Math.max(8, Math.min(vh - h - 8, baseTop + cascade));

    var appUrl = new URL('/#ie', window.location.origin).href;
    var winObj = setupWindowChrome(winEl, appUrl, { left: left, top: top, width: w, height: h }, titleStr + ' | ' + siteTitle);
    if (saved && saved.maximized) winEl.classList.add('maximized');
    try { history.pushState({ url: appUrl, winId: winObj.id }, '', appUrl); } catch (e) {}

    var bHist = [url];
    var bIdx = 0;
    var iframe = winEl.querySelector('.browser-iframe');
    var addrInput = winEl.querySelector('.address-input');
    var extLink = winEl.querySelector('.browser-ext');
    var backBtn = winEl.querySelector('.browser-back');
    var fwdBtn = winEl.querySelector('.browser-fwd');
    var refreshBtn = winEl.querySelector('.browser-refresh');

    function getHomeSrcdoc() {
      return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><style>' +
        'body{margin:0;font-family:"Segoe UI","Microsoft YaHei",sans-serif;background:#f7f9fc;color:#1e293b;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;}' +
        '.box{width:min(520px,90%);text-align:center;}' +
        'h1{font-size:24px;font-weight:600;color:#1d4ed8;margin:0 0 18px;}' +
        'form{display:flex;gap:8px;margin-bottom:24px;}' +
        'input{flex:1;height:36px;padding:0 12px;border:1px solid #94a3b8;border-radius:4px;font-size:14px;outline:none;}' +
        'input:focus{border-color:#2563eb;}' +
        'button{height:36px;padding:0 18px;border:1px solid #1d4ed8;border-radius:4px;background:#2563eb;color:#fff;font-size:14px;cursor:pointer;}' +
        '.links{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;}' +
        '.links a{padding:6px 14px;background:#fff;border:1px solid #cbd5e1;border-radius:4px;color:#1e40af;text-decoration:none;font-size:13px;}' +
        '.links a:hover{background:#eff6ff;border-color:#60a5fa;}' +
        '</style></head><body><div class="box">' +
        '<h1>Internet Explorer</h1>' +
        '<form id="sform">' +
        '<input id="sq" type="search" placeholder="使用 Bing 搜索网页..." autofocus>' +
        '<button type="submit">搜索</button></form>' +
        '<div class="links">' +
        '<a href="https://nini22p.github.io/omp">OMP</a>' +
        '<a href="https://github.com/nini22P">GitHub</a>' +
        '<a href="https://afdian.net/a/nini22P">爱发电</a>' +
        '</div></div><script>' +
        'document.getElementById("sform").onsubmit=function(e){e.preventDefault();var q=document.getElementById("sq").value.trim();if(q)window.parent.postMessage({type:"ie-nav",url:"https://www.bing.com/search?q="+encodeURIComponent(q)},"*");};' +
        'document.querySelectorAll(".links a").forEach(function(a){a.onclick=function(e){e.preventDefault();window.parent.postMessage({type:"ie-nav",url:a.href},"*");};});' +
        '<\/script></body></html>';
    }

    function loadIframe(targetUrl, record) {
      if (targetUrl === 'about:home') {
        iframe.removeAttribute('src');
        iframe.srcdoc = getHomeSrcdoc();
        addrInput.value = 'about:home';
        extLink.style.display = 'none';
      } else {
        if (!/^https?:\/\//i.test(targetUrl)) targetUrl = 'https://' + targetUrl;
        iframe.removeAttribute('srcdoc');
        iframe.src = targetUrl;
        addrInput.value = targetUrl;
        extLink.href = targetUrl;
        extLink.style.display = '';
      }
      if (record !== false) {
        bHist = bHist.slice(0, bIdx + 1);
        bHist.push(targetUrl);
        bIdx = bHist.length - 1;
      }
      backBtn.disabled = bIdx <= 0;
      fwdBtn.disabled = bIdx >= bHist.length - 1;
    }

    loadIframe(url, false);
    backBtn.onclick = function () {
      if (bIdx > 0) { bIdx -= 1; loadIframe(bHist[bIdx], false); }
    };
    fwdBtn.onclick = function () {
      if (bIdx < bHist.length - 1) { bIdx += 1; loadIframe(bHist[bIdx], false); }
    };
    refreshBtn.onclick = function () { loadIframe(bHist[bIdx], false); };
    addrInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') loadIframe(addrInput.value.trim(), true);
    });
    window.addEventListener('message', function (ev) {
      if (ev.source === iframe.contentWindow && ev.data && ev.data.type === 'ie-nav') {
        loadIframe(ev.data.url, true);
      }
    });
  }

  function setupWindowChrome(winEl, initialUrl, initialRect, docTitle) {
    winSeq += 1;
    var id = 'win-' + winSeq;
    winEl.dataset.winId = id;

    if (initialRect) {
      winEl.style.left = initialRect.left + 'px';
      winEl.style.top = initialRect.top + 'px';
      winEl.style.width = initialRect.width + 'px';
      winEl.style.height = initialRect.height + 'px';
    }

    // Add 8 resize handles if not present
    if (!winEl.querySelector('.resize-handle')) {
      ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach(function (dir) {
        var h = document.createElement('div');
        h.className = 'resize-handle ' + dir;
        h.dataset.dir = dir;
        winEl.appendChild(h);
      });
    }

    var titleText = (winEl.querySelector('.aero-title-text') || {}).textContent || '22\'s HOME';
    var taskBtn = document.createElement('button');
    taskBtn.type = 'button';
    taskBtn.className = 'taskbar-btn active';
    taskBtn.innerHTML = '<img src="/images/profile.png" alt=""><span></span>';
    taskBtn.querySelector('span').textContent = titleText;
    taskbarWindows.appendChild(taskBtn);

    var winObj = {
      id: id,
      el: winEl,
      taskBtn: taskBtn,
      history: [initialUrl],
      histIdx: 0,
      docTitle: docTitle || document.title
    };
    windows.push(winObj);
    updateNavButtons(winObj);
    bindClientEvents(winObj);
    focusWindow(winObj, true);

    taskBtn.addEventListener('click', function () {
      if (winObj.el.classList.contains('minimized')) {
        focusWindow(winObj);
      } else if (winObj.el.classList.contains('active')) {
        minimizeWindow(winObj);
      } else {
        focusWindow(winObj);
      }
    });

    winEl.addEventListener('mousedown', function () {
      focusWindow(winObj);
    });

    var minBtn = winEl.querySelector('.caption-min');
    var maxBtn = winEl.querySelector('.caption-max');
    var closeBtn = winEl.querySelector('.caption-close');
    if (minBtn) minBtn.onclick = function (e) { e.stopPropagation(); minimizeWindow(winObj); };
    if (maxBtn) maxBtn.onclick = function (e) { e.stopPropagation(); toggleMaximize(winObj); };
    if (closeBtn) closeBtn.onclick = function (e) { e.stopPropagation(); closeWindow(winObj); };

    // Dragging by titlebar
    var titlebar = winEl.querySelector('.aero-titlebar');
    if (titlebar) {
      titlebar.addEventListener('dblclick', function (e) {
        if (e.target.closest('.aero-captions')) return;
        toggleMaximize(winObj);
      });

      titlebar.addEventListener('mousedown', function (e) {
        if (e.button !== 0 || e.target.closest('.aero-captions')) return;
        var startX = e.clientX;
        var startY = e.clientY;
        var wasMax = winEl.classList.contains('maximized');
        var rect = winEl.getBoundingClientRect();
        var offsetX = startX - rect.left;
        var offsetY = startY - rect.top;

        function onMove(ev) {
          if (wasMax && Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) > 6) {
            winEl.classList.remove('maximized');
            wasMax = false;
            var newW = parseFloat(winEl.style.width) || 820;
            offsetX = newW / 2;
            winEl.style.left = (ev.clientX - offsetX) + 'px';
            winEl.style.top = '0px';
          }
          if (!wasMax) {
            winEl.style.left = (ev.clientX - offsetX) + 'px';
            winEl.style.top = Math.max(0, ev.clientY - offsetY) + 'px';
          }
        }

        function onUp(ev) {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          if (ev.clientY <= 3 && !winEl.classList.contains('maximized')) {
            winEl.classList.add('maximized');
          }
          saveWindowState(winEl);
        }

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
    }

    // Resizing
    winEl.querySelectorAll('.resize-handle').forEach(function (handle) {
      handle.addEventListener('mousedown', function (e) {
        if (e.button !== 0 || winEl.classList.contains('maximized')) return;
        e.stopPropagation();
        var dir = handle.dataset.dir;
        var startX = e.clientX;
        var startY = e.clientY;
        var startRect = winEl.getBoundingClientRect();

        function onMove(ev) {
          var dx = ev.clientX - startX;
          var dy = ev.clientY - startY;
          var left = startRect.left;
          var top = startRect.top;
          var width = startRect.width;
          var height = startRect.height;

          if (dir.includes('e')) width = Math.max(340, startRect.width + dx);
          if (dir.includes('s')) height = Math.max(240, startRect.height + dy);
          if (dir.includes('w')) {
            var nw = Math.max(340, startRect.width - dx);
            left = startRect.left + (startRect.width - nw);
            width = nw;
          }
          if (dir.includes('n')) {
            var nh = Math.max(240, startRect.height - dy);
            top = Math.max(0, startRect.top + (startRect.height - nh));
            height = nh;
          }
          winEl.style.left = left + 'px';
          winEl.style.top = top + 'px';
          winEl.style.width = width + 'px';
          winEl.style.height = height + 'px';
        }

        function onUp() {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          saveWindowState(winEl);
        }

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
    });

    return winObj;
  }

  function openNewWindow(url) {
    fetch(url)
      .then(function (res) { return res.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var newWin = doc.querySelector('.aero-window');
        if (!newWin) {
          window.location.href = url;
          return;
        }
        desktop.appendChild(newWin);
        var saved = loadWindowState();
        var cascade = (windows.length % 6) * 26;
        var vw = desktop.clientWidth;
        var vh = desktop.clientHeight;
        var w = Math.min(saved ? saved.width : 1060, vw - 24);
        var h = Math.min(saved ? saved.height : 760, vh - 24);
        var baseLeft = saved ? saved.left : Math.round((vw - w) / 2);
        var baseTop = saved ? saved.top : Math.round((vh - h) / 2);
        var left = Math.max(8, Math.min(vw - w - 8, baseLeft + cascade));
        var top = Math.max(8, Math.min(vh - h - 8, baseTop + cascade));
        var pageTitle = doc.querySelector('title');
        var newDocTitle = pageTitle ? pageTitle.textContent : siteTitle;
        var winObj = setupWindowChrome(newWin, url, { left: left, top: top, width: w, height: h }, newDocTitle);
        if (saved && saved.maximized) {
          newWin.classList.add('maximized');
        }
        runScripts(newWin);
        history.pushState({ url: url, winId: winObj.id }, '', url);
        document.title = newDocTitle;
      })
      .catch(function () {
        window.location.href = url;
      });
  }

  // Initialize initial server-rendered window
  var initialWin = desktop.querySelector('.aero-window');
  if (initialWin) {
    var savedState = loadWindowState();
    var vw = desktop.clientWidth;
    var vh = desktop.clientHeight;
    var w = Math.min(savedState ? savedState.width : 1060, vw - 16);
    var h = Math.min(savedState ? savedState.height : 760, vh - 16);
    w = Math.max(340, w);
    h = Math.max(240, h);
    var defaultLeft = Math.max(8, Math.round((vw - w) / 2));
    var defaultTop = Math.max(8, Math.round((vh - h) / 2));
    var left = savedState ? Math.max(0, Math.min(vw - w, savedState.left)) : defaultLeft;
    var top = savedState ? Math.max(0, Math.min(vh - h, savedState.top)) : defaultTop;
    setupWindowChrome(initialWin, window.location.href, { left: left, top: top, width: w, height: h });
    if (savedState && savedState.maximized) {
      initialWin.classList.add('maximized');
    }
  }

  // Desktop Icons & Recycle Bin
  var DESKTOP_STATE_KEY = 'win7_desktop_state';
  var iconsContainer = document.getElementById('desktop-icons');
  var desktopState = { positions: {}, trashed: [], custom: [] };
  try {
    var rawD = localStorage.getItem(DESKTOP_STATE_KEY);
    if (rawD) {
      var parsedD = JSON.parse(rawD);
      desktopState.positions = parsedD.positions || {};
      desktopState.trashed = parsedD.trashed || [];
      desktopState.custom = parsedD.custom || [];
    }
  } catch (e) {}

  function saveDesktopState() {
    try { localStorage.setItem(DESKTOP_STATE_KEY, JSON.stringify(desktopState)); } catch (e) {}
  }

  function updateRecycleBinVisual() {
    var bin = iconsContainer.querySelector('[data-icon-id="recycle-bin"]');
    if (!bin) return;
    var hasTrash = desktopState.trashed.length > 0;
    var svg = bin.querySelector('svg');
    if (svg) {
      svg.innerHTML = hasTrash
        ? '<path d="M13 14h22l-2 26c-.1 1.1-1 2-2.1 2H17.1c-1.1 0-2-.9-2.1-2L13 14z" fill="#CBD5E1" stroke="#475569" stroke-width="2"/><path d="M17 14c1-3 4-4 7-2 3-2 6-1 7 2" fill="#fff" stroke="#94A3B8" stroke-width="1.5"/><path d="M10 14h28M19 10h10" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/><path d="M19 20v16M24 20v16M29 20v16" stroke="#64748B" stroke-width="1.8" stroke-linecap="round"/>'
        : '<path d="M13 14h22l-2 26c-.1 1.1-1 2-2.1 2H17.1c-1.1 0-2-.9-2.1-2L13 14z" fill="#E2E8F0" fill-opacity="0.85" stroke="#475569" stroke-width="2"/><path d="M10 14h28M19 10h10" stroke="#475569" stroke-width="2.2" stroke-linecap="round"/><path d="M19 20v16M24 20v16M29 20v16" stroke="#64748B" stroke-width="1.8" stroke-linecap="round"/>';
    }
  }

  function getAllIcons() {
    return Array.from(iconsContainer.querySelectorAll('.desktop-icon'));
  }

  function snapToGrid(rawLeft, rawTop, ignoreId) {
    var cols = Math.max(1, Math.floor((desktop.clientWidth - 28) / 92));
    var rows = Math.max(1, Math.floor((desktop.clientHeight - 28) / 90));
    var targetCol = Math.max(0, Math.min(cols - 1, Math.round((rawLeft - 14) / 92)));
    var targetRow = Math.max(0, Math.min(rows - 1, Math.round((rawTop - 14) / 90)));

    function isOccupied(c, r) {
      var gx = 14 + c * 92;
      var gy = 14 + r * 90;
      return getAllIcons().some(function (ic) {
        if (ic.dataset.iconId === ignoreId || ic.style.display === 'none') return false;
        var lx = parseFloat(ic.style.left) || 0;
        var ty = parseFloat(ic.style.top) || 0;
        return Math.abs(lx - gx) < 20 && Math.abs(ty - gy) < 20;
      });
    }

    if (!isOccupied(targetCol, targetRow)) {
      return { left: 14 + targetCol * 92, top: 14 + targetRow * 90 };
    }
    for (var dist = 1; dist < Math.max(cols, rows) + 2; dist++) {
      for (var c = 0; c < cols; c++) {
        for (var r = 0; r < rows; r++) {
          if (Math.abs(c - targetCol) + Math.abs(r - targetRow) === dist && !isOccupied(c, r)) {
            return { left: 14 + c * 92, top: 14 + r * 90 };
          }
        }
      }
    }
    return { left: 14 + targetCol * 92, top: 14 + targetRow * 90 };
  }

  function createCustomDesktopIcon(item, left, top) {
    var existing = iconsContainer.querySelector('[data-icon-id="' + item.id + '"]');
    if (existing) {
      existing.style.display = '';
      existing.style.left = left + 'px';
      existing.style.top = top + 'px';
      return existing;
    }
    var div = document.createElement('div');
    div.className = 'desktop-icon';
    div.dataset.iconId = item.id;
    if (item.appId) div.dataset.app = item.appId;
    if (item.browserHome) div.dataset.browserHome = item.browserHome;
    if (item.url) div.dataset.url = item.url;
    if (item.external) div.dataset.external = 'true';
    div.title = '双击打开 ' + item.label;
    div.innerHTML = item.svgHtml + '<span></span>';
    div.querySelector('span').textContent = item.label;
    div.style.left = left + 'px';
    div.style.top = top + 'px';
    iconsContainer.appendChild(div);
    bindDesktopIcon(div);
    return div;
  }

  function bindDesktopIcon(icon) {
    if (icon.dataset.bound === '1') return;
    icon.dataset.bound = '1';
    var justDragged = false;

    icon.addEventListener('click', function (e) {
      e.stopPropagation();
      if (justDragged) { justDragged = false; return; }
      getAllIcons().forEach(function (i) { i.classList.remove('selected'); });
      icon.classList.add('selected');
      if (window.matchMedia('(pointer: coarse)').matches) {
        triggerDesktopIcon(icon);
      }
    });

    icon.addEventListener('dblclick', function (e) {
      e.stopPropagation();
      if (justDragged) { justDragged = false; return; }
      triggerDesktopIcon(icon);
    });

    icon.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      e.stopPropagation();
      var startX = e.clientX;
      var startY = e.clientY;
      var origLeft = parseFloat(icon.style.left) || icon.offsetLeft;
      var origTop = parseFloat(icon.style.top) || icon.offsetTop;
      var moved = false;
      var bin = iconsContainer.querySelector('[data-icon-id="recycle-bin"]');
      var isBin = icon.dataset.iconId === 'recycle-bin';

      function onMove(ev) {
        var dx = ev.clientX - startX;
        var dy = ev.clientY - startY;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 6) return;
        moved = true;
        justDragged = true;
        icon.classList.add('dragging');
        var nx = Math.max(4, Math.min(desktop.clientWidth - 82, origLeft + dx));
        var ny = Math.max(4, Math.min(desktop.clientHeight - 84, origTop + dy));
        icon.style.left = nx + 'px';
        icon.style.top = ny + 'px';

        if (bin && !isBin && bin.style.display !== 'none') {
          var r1 = icon.getBoundingClientRect();
          var r2 = bin.getBoundingClientRect();
          var overlap = !(r1.right < r2.left + 12 || r1.left > r2.right - 12 || r1.bottom < r2.top + 12 || r1.top > r2.bottom - 12);
          bin.classList.toggle('drop-target', overlap);
        }
      }

      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        icon.classList.remove('dragging');
        if (!moved) return;

        var id = icon.dataset.iconId;
        if (bin && !isBin && bin.classList.contains('drop-target')) {
          bin.classList.remove('drop-target');
          icon.style.display = 'none';
          icon.style.left = origLeft + 'px';
          icon.style.top = origTop + 'px';
          var label = (icon.querySelector('span') || {}).textContent || id;
          if (!desktopState.trashed.some(function (t) { return t.id === id; })) {
            desktopState.trashed.push({ id: id, label: label });
          }
          saveDesktopState();
          updateRecycleBinVisual();
        } else {
          var snapped = snapToGrid(parseFloat(icon.style.left) || 14, parseFloat(icon.style.top) || 14, id);
          icon.style.left = snapped.left + 'px';
          icon.style.top = snapped.top + 'px';
          desktopState.positions[id] = snapped;
          saveDesktopState();
        }
        setTimeout(function () { justDragged = false; }, 50);
      }

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  }

  // Initialize positions & custom icons
  desktopState.custom.forEach(function (item) {
    var pos = desktopState.positions[item.id] || { left: 110, top: 14 };
    createCustomDesktopIcon(item, pos.left, pos.top);
  });

  var maxRows = Math.max(1, Math.floor((desktop.clientHeight - 28) / 90));
  getAllIcons().forEach(function (icon, idx) {
    var id = icon.dataset.iconId;
    var pos = desktopState.positions[id];
    if (pos) {
      icon.style.left = Math.max(4, Math.min(desktop.clientWidth - 82, pos.left)) + 'px';
      icon.style.top = Math.max(4, Math.min(desktop.clientHeight - 84, pos.top)) + 'px';
    } else {
      var col = Math.floor(idx / maxRows);
      var row = idx % maxRows;
      icon.style.left = (14 + col * 92) + 'px';
      icon.style.top = (14 + row * 90) + 'px';
    }
    if (id !== 'recycle-bin' && desktopState.trashed.some(function (t) { return t.id === id; })) {
      icon.style.display = 'none';
    }
    bindDesktopIcon(icon);
  });
  updateRecycleBinVisual();

  // Drag Start Menu items onto Desktop
  if (startPrograms) {
    startPrograms.querySelectorAll('.start-prog-item').forEach(function (item) {
      item.addEventListener('dragstart', function (e) {
        var svg = item.querySelector('svg');
        var payload = {
          id: item.dataset.iconId || ('app-' + Date.now()),
          label: (item.querySelector('span') || {}).textContent || '',
          appId: item.dataset.app || '',
          browserHome: item.dataset.browserHome || '',
          url: item.dataset.app || item.dataset.browserHome ? '' : item.href,
          svgHtml: svg ? svg.outerHTML : ''
        };
        e.dataTransfer.setData('application/x-win7-app', JSON.stringify(payload));
        e.dataTransfer.effectAllowed = 'copy';
      });
    });
  }

  desktop.addEventListener('dragover', function (e) {
    if (e.dataTransfer.types.indexOf('application/x-win7-app') !== -1) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  });

  desktop.addEventListener('drop', function (e) {
    var raw = e.dataTransfer.getData('application/x-win7-app');
    if (!raw) return;
    e.preventDefault();
    closePopups();
    try {
      var item = JSON.parse(raw);
      var rect = desktop.getBoundingClientRect();
      var rawLeft = Math.max(4, Math.min(desktop.clientWidth - 82, e.clientX - rect.left - 39));
      var rawTop = Math.max(4, Math.min(desktop.clientHeight - 84, e.clientY - rect.top - 36));
      var snapped = snapToGrid(rawLeft, rawTop, item.id);
      var left = snapped.left;
      var top = snapped.top;
      desktopState.trashed = desktopState.trashed.filter(function (t) { return t.id !== item.id; });
      desktopState.positions[item.id] = { left: left, top: top };
      if (!iconsContainer.querySelector('[data-icon-id="' + item.id + '"]') && !desktopState.custom.some(function (c) { return c.id === item.id; })) {
        desktopState.custom.push(item);
      }
      createCustomDesktopIcon(item, left, top);
      saveDesktopState();
      updateRecycleBinVisual();
    } catch (err) {}
  });

  function openRecycleBinWindow() {
    var winEl = document.createElement('div');
    winEl.className = 'aero-window active';
    winEl.innerHTML =
      '<div class="aero-titlebar">' +
        '<div class="aero-titlebar-left">' +
          '<img class="aero-app-icon" src="/images/profile.png" alt="">' +
          '<span class="aero-title-text">回收站</span>' +
        '</div>' +
        '<div class="aero-captions">' +
          '<button type="button" class="caption-btn caption-min" title="最小化">&#8722;</button>' +
          '<button type="button" class="caption-btn caption-max" title="最大化">&#9633;</button>' +
          '<button type="button" class="caption-btn caption-close" title="关闭">&#10005;</button>' +
        '</div>' +
      '</div>' +
      '<div class="aero-client">' +
        '<div class="explorer-cmdbar">' +
          '<a href="#empty-bin" class="bin-empty-btn">清空回收站</a>' +
          '<a href="#restore-all" class="bin-restore-all">全部还原</a>' +
        '</div>' +
        '<div class="aero-main bin-content"></div>' +
      '</div>';

    desktop.appendChild(winEl);
    var vw = desktop.clientWidth;
    var vh = desktop.clientHeight;
    var w = Math.min(580, vw - 24);
    var h = Math.min(420, vh - 24);
    var left = Math.max(8, Math.round((vw - w) / 2));
    var top = Math.max(8, Math.round((vh - h) / 2));
    var appUrl = new URL('/#recycle-bin', window.location.origin).href;
    setupWindowChrome(winEl, appUrl, { left: left, top: top, width: w, height: h }, '回收站 | ' + siteTitle);
    try { history.pushState({ url: appUrl }, '', appUrl); } catch (e) {}

    function renderBin() {
      var body = winEl.querySelector('.bin-content');
      if (desktopState.trashed.length === 0) {
        body.innerHTML = '<p style="color:#5b6778;">回收站为空。可以将桌面上的图标拖到桌面「回收站」图标中删除。</p>';
        return;
      }
      body.innerHTML = '<ul class="post-list">' + desktopState.trashed.map(function (t) {
        return '<li class="post-item"><span>' + t.label + '</span><button type="button" class="tag-pill bin-restore-one" data-id="' + t.id + '">还原</button></li>';
      }).join('') + '</ul>';

      body.querySelectorAll('.bin-restore-one').forEach(function (btn) {
        btn.onclick = function () {
          var id = btn.dataset.id;
          desktopState.trashed = desktopState.trashed.filter(function (t) { return t.id !== id; });
          var iconEl = iconsContainer.querySelector('[data-icon-id="' + id + '"]');
          if (iconEl) iconEl.style.display = '';
          saveDesktopState();
          updateRecycleBinVisual();
          renderBin();
        };
      });
    }

    renderBin();
    winEl.querySelector('.bin-empty-btn').onclick = function (e) {
      e.preventDefault();
      desktopState.trashed = [];
      saveDesktopState();
      updateRecycleBinVisual();
      renderBin();
    };
    winEl.querySelector('.bin-restore-all').onclick = function (e) {
      e.preventDefault();
      desktopState.trashed.forEach(function (t) {
        var iconEl = iconsContainer.querySelector('[data-icon-id="' + t.id + '"]');
        if (iconEl) iconEl.style.display = '';
      });
      desktopState.trashed = [];
      saveDesktopState();
      updateRecycleBinVisual();
      renderBin();
    };
  }

  function triggerDesktopIcon(icon) {
    if (icon.dataset.system === 'recycle-bin') {
      openRecycleBinWindow();
      return;
    }
    var appId = icon.dataset.app;
    if (appId) {
      openBuiltinApp(appId);
      return;
    }
    var browserHome = icon.dataset.browserHome;
    if (browserHome) {
      openBrowserWindow(browserHome, '');
      return;
    }
    var url = icon.dataset.url;
    var external = icon.dataset.external === 'true';
    if (!url) return;
    if (external) {
      var label = (icon.querySelector('span') || {}).textContent || '';
      openBrowserWindow(url, label);
    } else {
      openNewWindow(url);
    }
  }

  // Desktop Marquee Selection
  desktop.addEventListener('mousedown', function (e) {
    if (e.target !== desktop && e.target !== iconsContainer) return;
    getAllIcons().forEach(function (i) { i.classList.remove('selected'); });
    if (e.button !== 0) return;

    var startX = e.clientX;
    var startY = e.clientY;
    marquee.style.display = 'block';
    marquee.style.left = startX + 'px';
    marquee.style.top = startY + 'px';
    marquee.style.width = '0px';
    marquee.style.height = '0px';

    function onMove(ev) {
      var x = Math.min(startX, ev.clientX);
      var y = Math.min(startY, ev.clientY);
      var w = Math.abs(ev.clientX - startX);
      var h = Math.abs(ev.clientY - startY);
      marquee.style.left = x + 'px';
      marquee.style.top = y + 'px';
      marquee.style.width = w + 'px';
      marquee.style.height = h + 'px';

      var mRect = marquee.getBoundingClientRect();
      getAllIcons().forEach(function (icon) {
        if (icon.style.display === 'none') return;
        var r = icon.getBoundingClientRect();
        var hit = !(r.right < mRect.left || r.left > mRect.right || r.bottom < mRect.top || r.top > mRect.bottom);
        icon.classList.toggle('selected', hit);
      });
    }

    function onUp() {
      marquee.style.display = 'none';
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    }

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });

  // Start Menu & Search
  function closePopups() {
    startMenu.classList.remove('open');
    startOrb.classList.remove('open');
    contextMenu.classList.remove('open');
    trayCalendar.classList.remove('open');
  }

  startOrb.addEventListener('click', function (e) {
    e.stopPropagation();
    var willOpen = !startMenu.classList.contains('open');
    closePopups();
    if (willOpen) {
      startMenu.classList.add('open');
      startOrb.classList.add('open');
      if (startSearch) startSearch.focus();
    }
  });

  function openBuiltinApp(appId) {
    var winEl = document.createElement('div');
    winEl.className = 'aero-window active';
    var configs = {
      notepad: { title: '无标题 - 记事本', w: 540, h: 400 },
      calc: { title: '计算器', w: 280, h: 360 },
      paint: { title: '无标题 - 画图', w: 660, h: 460 },
      cmd: { title: '命令提示符', w: 620, h: 380 },
      control: { title: '控制面板 - 个性化', w: 540, h: 360 }
    };
    var cfg = configs[appId];
    if (!cfg) return;

    winEl.innerHTML =
      '<div class="aero-titlebar">' +
        '<div class="aero-titlebar-left">' +
          '<img class="aero-app-icon" src="/images/profile.png" alt="">' +
          '<span class="aero-title-text"></span>' +
        '</div>' +
        '<div class="aero-captions">' +
          '<button type="button" class="caption-btn caption-min" title="最小化">&#8722;</button>' +
          '<button type="button" class="caption-btn caption-max" title="最大化">&#9633;</button>' +
          '<button type="button" class="caption-btn caption-close" title="关闭">&#10005;</button>' +
        '</div>' +
      '</div>' +
      '<div class="aero-client"></div>';

    winEl.querySelector('.aero-title-text').textContent = cfg.title;
    var client = winEl.querySelector('.aero-client');
    desktop.appendChild(winEl);

    var cascade = (windows.length % 6) * 26;
    var vw = desktop.clientWidth;
    var vh = desktop.clientHeight;
    var w = Math.min(cfg.w, vw - 20);
    var h = Math.min(cfg.h, vh - 20);
    var left = Math.max(10, Math.round((vw - w) / 2) + cascade);
    var top = Math.max(10, Math.round((vh - h) / 2) + cascade);
    var appUrl = new URL('/#' + appId, window.location.origin).href;
    var winObj = setupWindowChrome(winEl, appUrl, { left: left, top: top, width: w, height: h }, cfg.title + ' | ' + siteTitle);
    try { history.pushState({ url: appUrl, winId: winObj.id }, '', appUrl); } catch (e) {}

    if (appId === 'notepad') {
      var ta = document.createElement('textarea');
      ta.className = 'notepad-area';
      ta.placeholder = '在此输入文本（自动保存到本地）...';
      try { ta.value = localStorage.getItem('win7_notepad') || ''; } catch (e) {}
      ta.addEventListener('input', function () {
        try { localStorage.setItem('win7_notepad', ta.value); } catch (e) {}
      });
      client.appendChild(ta);
      ta.focus();
    } else if (appId === 'calc') {
      client.innerHTML =
        '<div class="calc-wrap">' +
          '<div class="calc-display" id="calc-disp">0</div>' +
          '<div class="calc-grid">' +
            '<button type="button" class="calc-btn op" data-k="C">C</button>' +
            '<button type="button" class="calc-btn op" data-k="BS">&larr;</button>' +
            '<button type="button" class="calc-btn op" data-k="/">/</button>' +
            '<button type="button" class="calc-btn op" data-k="*">&times;</button>' +
            '<button type="button" class="calc-btn" data-k="7">7</button>' +
            '<button type="button" class="calc-btn" data-k="8">8</button>' +
            '<button type="button" class="calc-btn" data-k="9">9</button>' +
            '<button type="button" class="calc-btn op" data-k="-">-</button>' +
            '<button type="button" class="calc-btn" data-k="4">4</button>' +
            '<button type="button" class="calc-btn" data-k="5">5</button>' +
            '<button type="button" class="calc-btn" data-k="6">6</button>' +
            '<button type="button" class="calc-btn op" data-k="+">+</button>' +
            '<button type="button" class="calc-btn" data-k="1">1</button>' +
            '<button type="button" class="calc-btn" data-k="2">2</button>' +
            '<button type="button" class="calc-btn" data-k="3">3</button>' +
            '<button type="button" class="calc-btn op" data-k="=">=</button>' +
            '<button type="button" class="calc-btn" data-k="0" style="grid-column:span 2">0</button>' +
            '<button type="button" class="calc-btn" data-k=".">.</button>' +
            '<button type="button" class="calc-btn op" data-k="%">%</button>' +
          '</div>' +
        '</div>';
      var disp = client.querySelector('.calc-display');
      var expr = '';
      client.querySelector('.calc-grid').addEventListener('click', function (ev) {
        var btn = ev.target.closest('button');
        if (!btn) return;
        var k = btn.dataset.k;
        if (k === 'C') { expr = ''; disp.textContent = '0'; }
        else if (k === 'BS') { expr = expr.slice(0, -1); disp.textContent = expr || '0'; }
        else if (k === '=') {
          try {
            var val = Function('"use strict";return (' + (expr || '0') + ')')();
            expr = String(val);
            disp.textContent = expr;
          } catch (e) { disp.textContent = 'Error'; expr = ''; }
        } else {
          expr += k;
          disp.textContent = expr;
        }
      });
    } else if (appId === 'paint') {
      client.innerHTML =
        '<div class="paint-toolbar">' +
          '<label>颜色 <input type="color" class="paint-color" value="#1d6fc4"></label>' +
          '<label>粗细 <input type="range" class="paint-size" min="1" max="24" value="4"></label>' +
          '<button type="button" class="tag-pill paint-clear">清空画布</button>' +
        '</div>' +
        '<canvas class="paint-canvas"></canvas>';
      var canvas = client.querySelector('.paint-canvas');
      var colorEl = client.querySelector('.paint-color');
      var sizeEl = client.querySelector('.paint-size');
      var ctx = canvas.getContext('2d');
      setTimeout(function () {
        canvas.width = canvas.clientWidth || 640;
        canvas.height = canvas.clientHeight || 380;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }, 20);
      var drawing = false;
      canvas.addEventListener('mousedown', function (ev) {
        drawing = true;
        ctx.beginPath();
        ctx.moveTo(ev.offsetX, ev.offsetY);
      });
      canvas.addEventListener('mousemove', function (ev) {
        if (!drawing) return;
        ctx.strokeStyle = colorEl.value;
        ctx.lineWidth = Number(sizeEl.value);
        ctx.lineCap = 'round';
        ctx.lineTo(ev.offsetX, ev.offsetY);
        ctx.stroke();
      });
      window.addEventListener('mouseup', function () { drawing = false; });
      client.querySelector('.paint-clear').onclick = function () {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      };
    } else if (appId === 'cmd') {
      client.innerHTML =
        '<div class="cmd-body">' +
          '<div>Microsoft Windows [版本 6.1.7601]</div>' +
          '<div>版权所有 (c) 2009 Microsoft Corporation。保留所有权利。输入 help 查看命令。</div>' +
          '<div class="cmd-log"></div>' +
          '<div class="cmd-input-row"><span>C:\\Users\\22&gt;</span><input type="text" class="cmd-input" autofocus></div>' +
        '</div>';
      var log = client.querySelector('.cmd-log');
      var cmdIn = client.querySelector('.cmd-input');
      cmdIn.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Enter') return;
        var raw = cmdIn.value.trim();
        cmdIn.value = '';
        var row = document.createElement('div');
        row.textContent = 'C:\\Users\\22> ' + raw;
        log.appendChild(row);
        var out = document.createElement('div');
        var low = raw.toLowerCase();
        if (low === 'help') out.textContent = '支持命令: help, ver, whoami, date, dir, cls, blog, apps';
        else if (low === 'ver') out.textContent = 'Microsoft Windows [版本 6.1.7601] (Zola Win7 Aero)';
        else if (low === 'whoami') out.textContent = '22-pc\\nini22p';
        else if (low === 'date') out.textContent = new Date().toLocaleString();
        else if (low === 'dir') out.textContent = 'blog/  apps/  ie.exe  notepad.exe  calc.exe  mspaint.exe';
        else if (low === 'cls') { log.innerHTML = ''; return; }
        else if (low === 'blog') { openNewWindow('/'); out.textContent = '正在打开 博客...'; }
        else if (low === 'apps') { openNewWindow('/apps/'); out.textContent = '正在打开 项目...'; }
        else if (raw) out.textContent = '\'' + raw + '\' 不是内部或外部命令，也不是可运行的程序。';
        if (out.textContent) log.appendChild(out);
        client.querySelector('.cmd-body').scrollTop = 99999;
      });
    } else if (appId === 'control') {
      client.innerHTML =
        '<div class="aero-main">' +
          '<div class="article-header"><h1>外观与个性化</h1></div>' +
          '<p>选择 Windows Aero 窗口玻璃颜色：</p>' +
          '<div class="control-grid">' +
            '<button type="button" class="swatch-btn" data-c="rgba(168,206,244,0.56)"><span class="swatch-dot" style="background:#a8cef4"></span>天空蓝 (默认)</button>' +
            '<button type="button" class="swatch-btn" data-c="rgba(140,210,185,0.56)"><span class="swatch-dot" style="background:#8cd2b9"></span>薄荷绿</button>' +
            '<button type="button" class="swatch-btn" data-c="rgba(225,175,205,0.56)"><span class="swatch-dot" style="background:#e1afcd"></span>樱花粉</button>' +
            '<button type="button" class="swatch-btn" data-c="rgba(95,110,130,0.62)"><span class="swatch-dot" style="background:#5f6e82"></span>石墨灰</button>' +
          '</div>' +
          '<p style="margin-top:20px"><button type="button" class="tag-pill reset-win-btn">恢复默认设置（清除所有本地数据）</button></p>' +
        '</div>';
      client.querySelectorAll('.swatch-btn').forEach(function (b) {
        b.onclick = function () {
          document.documentElement.style.setProperty('--aero-glass-active', b.dataset.c);
          try { localStorage.setItem('win7_aero_color', b.dataset.c); } catch (e) {}
        };
      });
      client.querySelector('.reset-win-btn').onclick = function () {
        try {
          localStorage.removeItem('win7_window_state');
          localStorage.removeItem('win7_desktop_state');
          localStorage.removeItem('win7_aero_color');
          localStorage.removeItem('win7_notepad');
        } catch (e) {}
        window.location.href = '/';
      };
    }
  }

  try {
    var savedColor = localStorage.getItem('win7_aero_color');
    if (savedColor) document.documentElement.style.setProperty('--aero-glass-active', savedColor);
  } catch (e) {}

  startMenu.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (a) {
      var appId = a.dataset.app;
      var browserHome = a.dataset.browserHome;
      var href = a.getAttribute('href');
      if (appId) {
        e.preventDefault();
        closePopups();
        openBuiltinApp(appId);
      } else if (browserHome) {
        e.preventDefault();
        closePopups();
        openBrowserWindow(browserHome, '');
      } else if (a.target === '_blank' && /^https?:\/\//i.test(a.href)) {
        e.preventDefault();
        closePopups();
        openBrowserWindow(a.href, a.textContent.trim());
      } else if (isSameOriginUrl(href)) {
        e.preventDefault();
        closePopups();
        openNewWindow(a.href);
      }
    }
    e.stopPropagation();
  });

  if (startSearch && startPrograms) {
    var defaultStartItems = Array.from(startPrograms.querySelectorAll('.start-prog-item'));
    var startDividers = Array.from(startPrograms.querySelectorAll('.start-divider'));
    startSearch.addEventListener('input', function () {
      var q = startSearch.value.trim().toLowerCase();
      startDividers.forEach(function (d) { d.style.display = q ? 'none' : ''; });
      defaultStartItems.forEach(function (item) {
        var text = item.textContent.toLowerCase();
        item.style.display = !q || text.includes(q) ? '' : 'none';
      });
    });
  }

  // Context Menu
  desktop.addEventListener('contextmenu', function (e) {
    if (e.target.closest('.aero-window')) return;
    e.preventDefault();
    closePopups();
    contextMenu.style.left = Math.min(e.clientX, window.innerWidth - 180) + 'px';
    contextMenu.style.top = Math.min(e.clientY, window.innerHeight - 190) + 'px';
    contextMenu.classList.add('open');
  });

  contextMenu.addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    var action = btn.dataset.action;
    closePopups();
    if (action === 'refresh') window.location.reload();
    else if (action === 'open-blog') openNewWindow('/blog/');
    else if (action === 'open-apps') openNewWindow('/apps/');
    else if (action === 'open-home') openNewWindow('/');
    else if (action === 'show-desktop') showDesktopBtn.click();
  });

  // Show Desktop
  showDesktopBtn.addEventListener('click', function () {
    if (windows.length === 0) return;
    var anyVisible = windows.some(function (w) { return !w.el.classList.contains('minimized'); });
    if (anyVisible) {
      windows.forEach(function (w) {
        w.el.classList.add('minimized');
        w.el.classList.remove('active');
        w.taskBtn.classList.remove('active');
      });
      resetToDesktopUrl();
      allMinimizedByShowDesktop = true;
    } else if (allMinimizedByShowDesktop) {
      windows.forEach(function (w) { w.el.classList.remove('minimized'); });
      var top = windows.sort(function (a, b) { return Number(b.el.style.zIndex || 0) - Number(a.el.style.zIndex || 0); })[0];
      if (top) focusWindow(top);
      allMinimizedByShowDesktop = false;
    }
  });

  var startPowerBtn = document.getElementById('start-power-btn');
  if (startPowerBtn) {
    startPowerBtn.addEventListener('click', function () {
      closePopups();
      showDesktopBtn.click();
    });
  }

  // Clock & Calendar
  function updateClock() {
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, '0');
    var mm = String(now.getMinutes()).padStart(2, '0');
    var yyyy = now.getFullYear();
    var mo = String(now.getMonth() + 1).padStart(2, '0');
    var dd = String(now.getDate()).padStart(2, '0');
    var tEl = document.getElementById('clock-time');
    var dEl = document.getElementById('clock-date');
    if (tEl) tEl.textContent = hh + ':' + mm;
    if (dEl) dEl.textContent = yyyy + '/' + mo + '/' + dd;
  }
  updateClock();
  setInterval(updateClock, 15000);

  function renderCalendar() {
    var now = new Date();
    var y = now.getFullYear();
    var m = now.getMonth();
    var today = now.getDate();
    var firstDay = new Date(y, m, 1).getDay();
    var daysInMonth = new Date(y, m + 1, 0).getDate();
    var dows = ['日', '一', '二', '三', '四', '五', '六'];
    var html = '<div class="cal-header">' + y + '年' + (m + 1) + '月</div><div class="cal-grid">';
    dows.forEach(function (d) { html += '<span class="cal-dow">' + d + '</span>'; });
    for (var i = 0; i < firstDay; i++) html += '<span></span>';
    for (var day = 1; day <= daysInMonth; day++) {
      html += '<span class="' + (day === today ? 'cal-today' : '') + '">' + day + '</span>';
    }
    html += '</div>';
    trayCalendar.innerHTML = html;
  }

  trayClock.addEventListener('click', function (e) {
    e.stopPropagation();
    var willOpen = !trayCalendar.classList.contains('open');
    closePopups();
    if (willOpen) {
      renderCalendar();
      trayCalendar.classList.add('open');
    }
  });

  document.addEventListener('click', function () {
    closePopups();
  });

  window.addEventListener('popstate', function () {
    var active = windows.find(function (w) { return w.el.classList.contains('active'); }) || windows[windows.length - 1];
    if (active) {
      navigateWindow(active, window.location.href, false, false);
    } else {
      openNewWindow(window.location.href);
    }
  });
})();
