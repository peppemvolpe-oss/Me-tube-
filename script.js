// --- ELEMENTI DEL DOM ---
const urlInput = document.getElementById('youtubeUrl');
const loadBtn = document.getElementById('loadVideo');
const clearBtn = document.getElementById('clearBtn');
const pasteBtn = document.getElementById('pasteBtn');
const openBtn = document.getElementById('openBtn');
const autoplayBtn = document.getElementById('autoplayBtn');
const autoplayState = document.getElementById('autoplayState');
const pipBtn = document.getElementById('pipBtn');
const cinemaBtn = document.getElementById('cinemaBtn');
const themeToggle = document.getElementById('themeToggle');
const helpBtn = document.getElementById('helpBtn');
const helpPanel = document.getElementById('helpPanel');
const helpCloseBtn = document.getElementById('helpCloseBtn');

const skeletonLoader = document.getElementById('skeletonLoader');
const fallback = document.getElementById('fallback');
const fallbackLink = document.getElementById('fallbackLink');
const fallbackMessage = document.getElementById('fallbackMessage');

const videoTitle = document.getElementById('videoTitle');
const videoDesc = document.getElementById('videoDesc');
const skeletonTextTitle = document.getElementById('skeletonTextTitle');
const skeletonTextDesc = document.getElementById('skeletonTextDesc');
const statusText = document.getElementById('statusText');

const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const favList = document.getElementById('favList');
const clearFavBtn = document.getElementById('clearFavBtn');
const queueList = document.getElementById('queueList');
const playQueueBtn = document.getElementById('playQueueBtn');
const suggestList = document.getElementById('suggestList');

// Controlli Playlist In-App
const playlistControls = document.getElementById('playlistControls');
const prevVidBtn = document.getElementById('prevVidBtn');
const nextVidBtn = document.getElementById('nextVidBtn');

// Azioni sul video corrente
const favBtn = document.getElementById('favBtn');
const queueBtn = document.getElementById('queueBtn');
const copyLinkBtn = document.getElementById('copyLinkBtn');
const copyToast = document.getElementById('copyToast');
const loopBtn = document.getElementById('loopBtn');
const shuffleBtn = document.getElementById('shuffleBtn');
const speedSelect = document.getElementById('speedSelect');
const volumeRange = document.getElementById('volumeRange');
const volumeValue = document.getElementById('volumeValue');
const installBtn = document.getElementById('installBtn');
const installBtn2 = document.getElementById('installBtn2');
const bgBtn = document.getElementById('bgBtn');
const bgState = document.getElementById('bgState');

// Video di esempio, tutti esistenti e verificati con noembed
const SUGGESTED_VIDEOS = [
  { id: 'dQw4w9WgXcQ', title: 'Rick Astley - Never Gonna Give You Up', author: 'Rick Astley' },
  { id: 'jNQXAC9IVRw', title: 'Me at the zoo', author: 'jawed' },
  { id: '9bZkp7q19f0', title: 'PSY - GANGNAM STYLE', author: 'officialpsy' },
  { id: 'kJQP7kiw5Fk', title: 'Luis Fonsi - Despacito ft. Daddy Yankee', author: 'LuisFonsiVEVO' }
];

// --- STATO ---
let autoplay = true;
let currentVideoId = null;
let currentPlaylistId = null;
let currentTitle = '';
let currentAuthor = '';
let currentUrl = '';
let history = JSON.parse(localStorage.getItem('metubeHistory')) || [];
let favorites = JSON.parse(localStorage.getItem('metubeFavorites')) || [];
let queue = JSON.parse(localStorage.getItem('metubeQueue')) || [];
let loop = localStorage.getItem('metubeLoop') === '1';
let shuffle = localStorage.getItem('metubeShuffle') === '1';
let playbackRate = parseFloat(localStorage.getItem('metubeRate')) || 1;
let savedVolume = parseInt(localStorage.getItem('metubeVolume'), 10);
if (isNaN(savedVolume)) savedVolume = 100;
let player = null;
let copyToastTimer = null;
let backgroundEnabled = localStorage.getItem('metubeBackground') !== '0';
let deferredInstallPrompt = null;
let wasPlayingBeforeHidden = false;
let bgResumeTried = false;

// --- SCHERMATE DELL'APP (una sola visibile alla volta) ---
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.getAttribute('data-screen') === name); });
  document.querySelectorAll('.nav-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-nav') === name); });
}
document.querySelectorAll('.nav-btn').forEach(function (btn) {
  btn.addEventListener('click', function () { showScreen(btn.getAttribute('data-nav')); });
});

// --- SCHEDE (una lista alla volta, in una sola schermata) ---
document.querySelectorAll('.tab-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    document.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-panel') === btn.getAttribute('data-tab')); });
  });
});

// --- INSTALLAZIONE COME APP ---
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}
function updateInstallBtn() {
  var show = !isStandalone();
  if (installBtn) installBtn.style.display = show ? 'inline-flex' : 'none';
  if (installBtn2) installBtn2.style.display = show ? 'flex' : 'none';
  var card = document.getElementById('storeCard');
  if (card) card.style.display = show ? 'flex' : 'none';
}
async function promptInstall() {
  if (!deferredInstallPrompt) { showToast('Apri questa pagina in Chrome, poi dal menu scegli Installa app o Aggiungi a schermata Home'); return; }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  updateInstallBtn();
}
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  deferredInstallPrompt = e;
  updateInstallBtn();
});
window.addEventListener('appinstalled', function () {
  deferredInstallPrompt = null;
  updateInstallBtn();
  showToast('MeTube installata');
});
if (installBtn) installBtn.addEventListener('click', promptInstall);
if (installBtn2) installBtn2.addEventListener('click', promptInstall);
updateInstallBtn();

// --- SERVICE WORKER (serve per installarla e aprirla anche offline) ---
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () { /* installazione resta comunque disponibile dal browser */ });
  });
}

// --- RIPRODUZIONE IN BACKGROUND ---
function updateBgButton() {
  if (!bgBtn || !bgState) return;
  bgState.textContent = backgroundEnabled ? 'ON' : 'OFF';
  bgState.style.color = backgroundEnabled ? 'var(--accent)' : 'var(--muted)';
  bgBtn.classList.toggle('active-toggle', backgroundEnabled);
}
if (bgBtn) bgBtn.addEventListener('click', function () {
  backgroundEnabled = !backgroundEnabled;
  localStorage.setItem('metubeBackground', backgroundEnabled ? '1' : '0');
  updateBgButton();
  showToast(backgroundEnabled ? 'Background attivo' : 'Background disattivo');
});
updateBgButton();

function updateMediaSession(state) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTitle || 'Metube',
      artist: currentAuthor || 'Peppe',
      album: 'Metube',
      artwork: currentVideoId ? [{ src: thumbUrl(currentVideoId), sizes: '320x180', type: 'image/jpeg' }] : []
    });
    navigator.mediaSession.playbackState = state || 'none';
    navigator.mediaSession.setActionHandler('play', function () { if (player && player.playVideo) player.playVideo(); });
    navigator.mediaSession.setActionHandler('pause', function () { if (player && player.pauseVideo) player.pauseVideo(); });
    navigator.mediaSession.setActionHandler('previoustrack', function () { prevVideo(); });
    navigator.mediaSession.setActionHandler('nexttrack', function () { nextVideo(); });
    navigator.mediaSession.setActionHandler('seekbackward', function (d) { if (player && player.getCurrentTime) player.seekTo(Math.max(0, player.getCurrentTime() - (d && d.seekOffset || 10)), true); });
    navigator.mediaSession.setActionHandler('seekforward', function (d) { if (player && player.getCurrentTime) player.seekTo(player.getCurrentTime() + (d && d.seekOffset || 10), true); });
    navigator.mediaSession.setActionHandler('seekto', function (d) { if (player && d.seekTime != null) player.seekTo(d.seekTime, true); });
  } catch (e) { /* controlli di sistema non disponibili su questo browser */ }
}

function tryResumeInBackground() {
  if (!backgroundEnabled || !wasPlayingBeforeHidden || !player) return;
  if (bgResumeTried) return;
  bgResumeTried = true;
  try {
    if (player.getPlayerState && player.getPlayerState() !== 1) player.playVideo();
  } catch (e) { /* il browser ha bloccato la ripresa automatica */ }
}
document.addEventListener('visibilitychange', function () {
  if (!player || !player.getPlayerState) return;
  if (document.hidden) {
    wasPlayingBeforeHidden = player.getPlayerState() === 1;
    bgResumeTried = false;
    if (backgroundEnabled && wasPlayingBeforeHidden) setTimeout(tryResumeInBackground, 800);
  } else if (backgroundEnabled && wasPlayingBeforeHidden) {
    bgResumeTried = false;
    tryResumeInBackground();
  }
});

function loadJSON(key, fallbackValue) {
  try { const v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : fallbackValue; }
  catch (e) { return fallbackValue; }
}
history = loadJSON('metubeHistory', history);
favorites = loadJSON('metubeFavorites', favorites);
queue = loadJSON('metubeQueue', queue);

// --- INIZIALIZZAZIONE ---
initTheme();
renderHistory();
renderFavorites();
renderQueue();
renderSuggested();
updateLoopShuffleButtons();
speedSelect.value = String([0.5, 0.75, 1, 1.25, 1.5, 2].includes(playbackRate) ? playbackRate : 1);
volumeRange.value = String(savedVolume);
volumeValue.textContent = savedVolume + '%';

window.onYouTubeIframeAPIReady = function() {
  checkUrlParams();
};

// Se l'API YouTube non si carica (rete assente), avvisa invece di restare bloccato
setTimeout(function() {
  if (typeof YT === 'undefined' && !currentVideoId) setStatus('Player YouTube non disponibile — controlla la connessione');
}, 10000);

// --- FUNZIONI DI UTILITÀ ---
function getYouTubeInfo(url) {
  if (!url) return null;
  let videoId = null;
  let playlistId = null;
  const listMatch = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  if (listMatch) playlistId = listMatch[1];
  const videoMatch = url.match(/(?:v=|\/vi\/|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/|watch\?.*v=)([A-Za-z0-9_-]{11})/);
  if (videoMatch) {
    videoId = videoMatch[1];
  } else {
    const directMatch = url.match(/^([A-Za-z0-9_-]{11})$/);
    if (directMatch) videoId = directMatch[1];
  }
  if (videoId && playlistId) return { id: videoId, list: playlistId, type: 'mixed' };
  if (videoId) return { id: videoId, type: 'video' };
  if (playlistId) return { id: playlistId, type: 'playlist' };
  return null;
}

function thumbUrl(videoId) {
  return videoId ? 'https://i.ytimg.com/vi/' + videoId + '/mqdefault.jpg' : '';
}

function shareUrl() {
  if (currentVideoId && currentPlaylistId) return 'https://youtu.be/' + currentVideoId + '?list=' + currentPlaylistId;
  if (currentVideoId) return 'https://youtu.be/' + currentVideoId;
  if (currentPlaylistId) return 'https://youtube.com/playlist?list=' + currentPlaylistId;
  return '';
}

function setStatus(text) { statusText.textContent = text; }

function showSkeleton(show) {
  skeletonLoader.style.display = show ? 'block' : 'none';
  skeletonTextTitle.style.display = show ? 'block' : 'none';
  skeletonTextDesc.style.display = show ? 'block' : 'none';
  videoTitle.style.display = show ? 'none' : 'block';
  videoDesc.style.display = show ? 'none' : 'block';
}

function showFallback(show, msg) {
  fallback.style.display = show ? 'block' : 'none';
  if (msg) fallbackMessage.textContent = msg;
}

function showToast(text) {
  copyToast.textContent = text;
  copyToast.style.display = 'block';
  if (copyToastTimer) clearTimeout(copyToastTimer);
  copyToastTimer = setTimeout(function() { copyToast.style.display = 'none'; }, 2000);
}

function ensureVideoContainerExists() {
  if (!document.getElementById('videoContainer')) {
    const newDiv = document.createElement('div');
    newDiv.id = 'videoContainer';
    const frame = document.querySelector('.video-frame');
    frame.insertBefore(newDiv, frame.firstChild);
  }
}

function applyPlaybackSettings() {
  if (!player) return;
  try {
    if (typeof player.setPlaybackRate === 'function') player.setPlaybackRate(playbackRate);
    if (typeof player.setVolume === 'function') player.setVolume(savedVolume);
    if (savedVolume === 0 && typeof player.mute === 'function') player.mute();
    else if (typeof player.unMute === 'function' && savedVolume > 0) player.unMute();
    if (typeof player.setLoop === 'function') player.setLoop(loop);
    if (typeof player.setShuffle === 'function') player.setShuffle(shuffle);
  } catch (e) { /* il player potrebbe non essere ancora pronto */ }
}

function updateLoopShuffleButtons() {
  loopBtn.textContent = '🔁 Loop: ' + (loop ? 'ON' : 'OFF');
  loopBtn.setAttribute('aria-pressed', loop ? 'true' : 'false');
  loopBtn.classList.toggle('active-toggle', loop);
  shuffleBtn.textContent = '🔀 Shuffle: ' + (shuffle ? 'ON' : 'OFF');
  shuffleBtn.setAttribute('aria-pressed', shuffle ? 'true' : 'false');
  shuffleBtn.classList.toggle('active-toggle', shuffle);
}

function updateFavButton() {
  const isFav = currentVideoId && favorites.some(function(f) { return f.videoId === currentVideoId; });
  favBtn.textContent = isFav ? '★ Preferito' : '☆ Preferito';
  favBtn.classList.toggle('active-toggle', !!isFav);
}

// --- LOGICA PRINCIPALE ---
async function loadPlayerFromUrl(url) {
  const info = getYouTubeInfo(url);
  if (!info) {
    showFallback(true, 'Link non valido. Inserisci un URL di YouTube o un ID corretto. Esempio: https://youtu.be/dQw4w9WgXcQ');
    setStatus('Link non valido');
    return;
  }
  if (typeof YT === 'undefined' || typeof YT.Player !== 'function') {
    currentVideoId = info.id || null;
    currentPlaylistId = info.list || null;
    currentUrl = url;
    currentTitle = 'Video YouTube';
    currentAuthor = '';
    updateFavButton();
    showSkeleton(false);
    showFallback(true, 'Il player YouTube non si è caricato. Controlla la connessione e ricarica la pagina, oppure apri il video su YouTube con il tasto qui sotto.');
    fallbackLink.href = info.id ? 'https://youtu.be/' + info.id : '#';
    setStatus('Player non disponibile');
    return;
  }

  currentVideoId = info.id || null;
  currentPlaylistId = info.list || null;
  currentUrl = url;
  updateFavButton();

  setStatus('Recupero info...');
  showSkeleton(true);
  showFallback(false);
  playlistControls.style.display = 'none';

  let title = 'Video in riproduzione';
  let author = 'Player incorporato';

  if (info.type === 'playlist') {
    title = 'Playlist di YouTube';
    author = 'Più video in coda';
  } else {
    try {
      const res = await fetch('https://noembed.com/embed?url=https://www.youtube.com/watch?v=' + info.id);
      const data = await res.json();
      if (!data.error) {
        title = data.title;
        author = data.author_name;
      }
    } catch (err) {
      console.warn('Recupero titolo esterno fallito, uso i dati interni del player.');
    }
  }
  currentTitle = title;
  currentAuthor = author;

  setStatus('Caricamento player...');
  const autoplayParam = autoplay ? 1 : 0;

  if (player) {
    if (typeof player.destroy === 'function') player.destroy();
    player = null;
  }
  ensureVideoContainerExists();

  const playerVars = {
    'autoplay': autoplayParam,
    'rel': 0,
    'modestbranding': 1,
    'playsinline': 1
  };
  if (loop) playerVars.loop = 1;
  if (info.type === 'playlist') {
    playerVars.listType = 'playlist';
    playerVars.list = info.id;
    if (loop) playerVars.playlist = info.id;
  } else if (info.type === 'mixed') {
    playerVars.list = info.list;
  } else if (loop && info.id) {
    playerVars.playlist = info.id;
  }

  player = new YT.Player('videoContainer', {
    height: '100%',
    width: '100%',
    videoId: info.id || '',
    playerVars: playerVars,
    events: {
      'onReady': function(event) {
        showSkeleton(false);
        setStatus('Completato');
        if (title === 'Video in riproduzione' && player.getVideoData) {
          const vData = player.getVideoData();
          if (vData && vData.title) {
            title = vData.title;
            author = vData.author;
            currentTitle = title;
            currentAuthor = author;
          }
        }
        videoTitle.textContent = title;
        videoDesc.textContent = author ? 'Canale: ' + author : 'Playlist (ID: ' + info.list + ')';
        applyPlaybackSettings();
        updateMediaSession(autoplay ? 'playing' : 'paused');
        if (info.type === 'playlist' || info.type === 'mixed') {
          playlistControls.style.display = 'flex';
        }
        if (info.type === 'playlist') fallbackLink.href = 'https://youtube.com/playlist?list=' + info.id;
        else if (info.type === 'mixed') fallbackLink.href = 'https://youtu.be/' + info.id + '?list=' + info.list;
        else fallbackLink.href = 'https://youtu.be/' + info.id;
        saveToHistory(title, url, author, info.id);
        updateFavButton();
      },
      'onStateChange': function(event) {
        if (event.data === YT.PlayerState.PLAYING) updateMediaSession('playing');
        if (event.data === YT.PlayerState.PAUSED) updateMediaSession('paused');
        if (event.data === YT.PlayerState.ENDED) updateMediaSession('none');
        if (event.data === YT.PlayerState.PLAYING && player.getVideoData) {
          const data = player.getVideoData();
          if (data && data.title && data.video_id !== currentVideoId) {
            currentVideoId = data.video_id;
            currentTitle = data.title;
            currentAuthor = data.author || '';
            videoTitle.textContent = data.title;
            videoDesc.textContent = data.author ? 'Canale: ' + data.author : 'Player incorporato';
            updateFavButton();
          }
        }
        if (event.data === YT.PlayerState.ENDED) {
          if (loop && info.type !== 'playlist' && info.type !== 'mixed') {
            player.seekTo(0);
            player.playVideo();
          } else if (queue.length > 0) {
            playNextInQueue();
          }
        }
      },
      'onError': function(event) {
        showSkeleton(false);
        let msg = 'Video non disponibile o rimosso. Prova ad aprirlo su YouTube con il tasto qui sotto.';
        if (event.data === 2) msg = 'Link non valido: controlla che sia un URL di YouTube corretto.';
        else if (event.data === 5) msg = 'Errore del player HTML5. Ricarica la pagina e riprova.';
        else if (event.data === 100) msg = 'Video non trovato, privato o rimosso da YouTube.';
        else if (event.data === 101 || event.data === 150) msg = 'L\u2019autore ha bloccato la riproduzione fuori da YouTube. Puoi aprirlo su YouTube con il tasto qui sotto.';
        showFallback(true, msg);
        setStatus('Errore di riproduzione');
      }
    }
  });
}

// --- CONTROLLI PLAYLIST IN-APP ---
function nextVideo() {
  if (player && typeof player.nextVideo === 'function') {
    setStatus('Cambio video...');
    player.nextVideo();
  } else if (queue.length > 0) {
    playNextInQueue();
  }
}
function prevVideo() {
  if (player && typeof player.previousVideo === 'function') {
    setStatus('Cambio video...');
    player.previousVideo();
  }
}
nextVidBtn.addEventListener('click', nextVideo);
prevVidBtn.addEventListener('click', prevVideo);

// --- CRONOLOGIA ---
function saveToHistory(title, url, author, videoId) {
  history = history.filter(function(item) { return item.url !== url; });
  history.unshift({ title: title, url: url, author: author || '', videoId: videoId || (getYouTubeInfo(url) || {}).id || '' });
  if (history.length > 5) history.pop();
  localStorage.setItem('metubeHistory', JSON.stringify(history));
  renderHistory();
}

function videoListItem(item, opts) {
  const li = document.createElement('li');
  const info = getYouTubeInfo(item.url) || {};
  const videoId = item.videoId || info.id || '';
  if (videoId) {
    const img = document.createElement('img');
    img.className = 'thumb';
    img.src = thumbUrl(videoId);
    img.alt = '';
    img.loading = 'lazy';
    img.addEventListener('error', function() { img.style.display = 'none'; });
    li.appendChild(img);
  }
  const textWrap = document.createElement('span');
  textWrap.className = 'history-item-text';
  const titleEl = document.createElement('span');
  titleEl.className = 'history-item-title';
  titleEl.textContent = '▶ ' + item.title;
  textWrap.appendChild(titleEl);
  if (item.author) {
    const authorEl = document.createElement('span');
    authorEl.className = 'history-item-author';
    authorEl.textContent = item.author;
    textWrap.appendChild(authorEl);
  }
  textWrap.title = item.title;
  li.appendChild(textWrap);
  textWrap.addEventListener('click', function() {
    urlInput.value = item.url;
    showScreen('home');
    loadPlayerFromUrl(item.url);
  });
  if (opts && opts.onRemove) {
    const delBtn = document.createElement('button');
    delBtn.innerHTML = '&times;';
    delBtn.className = 'delete-history-btn';
    delBtn.title = 'Rimuovi';
    delBtn.addEventListener('click', function(e) { e.stopPropagation(); opts.onRemove(); });
    li.appendChild(delBtn);
  }
  return li;
}

function renderHistory() {
  historyList.innerHTML = '';
  if (history.length === 0) {
    historyList.innerHTML = '<li class="muted" style="background:transparent; cursor:default; border:none; padding-left:0;">Nessun video recente</li>';
    clearHistoryBtn.style.display = 'none';
    return;
  }
  clearHistoryBtn.style.display = 'block';
  history.forEach(function(item, index) {
    historyList.appendChild(videoListItem(item, { onRemove: function() {
      history.splice(index, 1);
      localStorage.setItem('metubeHistory', JSON.stringify(history));
      renderHistory();
    }}));
  });
}

clearHistoryBtn.addEventListener('click', function() {
  history = [];
  localStorage.removeItem('metubeHistory');
  renderHistory();
});

// --- PREFERITI ---
function currentVideoItem() {
  if (!currentVideoId) return null;
  return { title: currentTitle || 'Video in riproduzione', url: shareUrl(), author: currentAuthor || '', videoId: currentVideoId, list: currentPlaylistId || '' };
}
function renderFavorites() {
  favList.innerHTML = '';
  if (favorites.length === 0) {
    favList.innerHTML = '<li class="muted" style="background:transparent; cursor:default; border:none; padding-left:0;">Nessun preferito — premi ☆ Preferito sotto il video</li>';
    clearFavBtn.style.display = 'none';
    return;
  }
  clearFavBtn.style.display = 'block';
  favorites.forEach(function(item, index) {
    favList.appendChild(videoListItem(item, { onRemove: function() {
      favorites.splice(index, 1);
      localStorage.setItem('metubeFavorites', JSON.stringify(favorites));
      renderFavorites();
      updateFavButton();
    }}));
  });
}
favBtn.addEventListener('click', function() {
  const item = currentVideoItem();
  if (!item) { showToast('Carica prima un video!'); return; }
  const i = favorites.findIndex(function(f) { return f.videoId === item.videoId; });
  if (i >= 0) {
    favorites.splice(i, 1);
    showToast('Rimosso dai preferiti');
  } else {
    favorites.unshift(item);
    showToast('Aggiunto ai preferiti');
  }
  localStorage.setItem('metubeFavorites', JSON.stringify(favorites));
  renderFavorites();
  updateFavButton();
});
clearFavBtn.addEventListener('click', function() {
  favorites = [];
  localStorage.removeItem('metubeFavorites');
  renderFavorites();
  updateFavButton();
});

// --- CODA GUARDA DOPO ---
function renderQueue() {
  queueList.innerHTML = '';
  if (queue.length === 0) {
    queueList.innerHTML = '<li class="muted" style="background:transparent; cursor:default; border:none; padding-left:0;">Coda vuota — premi ＋ Guarda dopo sotto il video</li>';
    playQueueBtn.style.display = 'none';
    return;
  }
  playQueueBtn.style.display = 'block';
  queue.forEach(function(item, index) {
    queueList.appendChild(videoListItem(item, { onRemove: function() {
      queue.splice(index, 1);
      localStorage.setItem('metubeQueue', JSON.stringify(queue));
      renderQueue();
    }}));
  });
}
function playNextInQueue() {
  const next = queue.shift();
  localStorage.setItem('metubeQueue', JSON.stringify(queue));
  renderQueue();
  if (next) {
    urlInput.value = next.url;
    loadPlayerFromUrl(next.url);
  }
}
queueBtn.addEventListener('click', function() {
  const item = currentVideoItem();
  if (!item) { showToast('Carica prima un video!'); return; }
  if (queue.some(function(q) { return q.videoId === item.videoId; })) { showToast('Già nella coda'); return; }
  queue.push(item);
  localStorage.setItem('metubeQueue', JSON.stringify(queue));
  renderQueue();
  showToast('Aggiunto a Guarda dopo');
});
playQueueBtn.addEventListener('click', playNextInQueue);

// --- VIDEO SUGGERITI ---
function renderSuggested() {
  suggestList.innerHTML = '';
  SUGGESTED_VIDEOS.forEach(function(v) {
    const li = document.createElement('li');
    const img = document.createElement('img');
    img.className = 'thumb';
    img.src = thumbUrl(v.id);
    img.alt = '';
    img.loading = 'lazy';
    li.appendChild(img);
    const textWrap = document.createElement('span');
    textWrap.className = 'history-item-text';
    const titleEl = document.createElement('span');
    titleEl.className = 'history-item-title';
    titleEl.textContent = '▶ ' + v.title;
    textWrap.appendChild(titleEl);
    const authorEl = document.createElement('span');
    authorEl.className = 'history-item-author';
    authorEl.textContent = v.author;
    textWrap.appendChild(authorEl);
    li.appendChild(textWrap);
    li.addEventListener('click', function() {
      const url = 'https://youtu.be/' + v.id;
      urlInput.value = url;
      showScreen('home');
      loadPlayerFromUrl(url);
    });
    suggestList.appendChild(li);
  });
}

// --- COPIA LINK / LOOP / SHUFFLE ---
copyLinkBtn.addEventListener('click', async function() {
  const link = shareUrl();
  if (!link) { showToast('Carica prima un video!'); return; }
  try {
    await navigator.clipboard.writeText(link);
    showToast('Link copiato');
  } catch (err) {
    urlInput.value = link;
    urlInput.select();
    showToast('Link pronto — premi Ctrl+C');
  }
});
loopBtn.addEventListener('click', function() {
  loop = !loop;
  localStorage.setItem('metubeLoop', loop ? '1' : '0');
  updateLoopShuffleButtons();
  if (player && typeof player.setLoop === 'function') player.setLoop(loop);
  showToast(loop ? 'Loop attivo' : 'Loop disattivo');
});
shuffleBtn.addEventListener('click', function() {
  shuffle = !shuffle;
  localStorage.setItem('metubeShuffle', shuffle ? '1' : '0');
  updateLoopShuffleButtons();
  if (player && typeof player.setShuffle === 'function') player.setShuffle(shuffle);
  showToast(shuffle ? 'Shuffle attivo' : 'Shuffle disattivo');
});

// --- VELOCITÀ E VOLUME ---
speedSelect.addEventListener('change', function() {
  playbackRate = parseFloat(speedSelect.value) || 1;
  localStorage.setItem('metubeRate', String(playbackRate));
  if (player && typeof player.setPlaybackRate === 'function') player.setPlaybackRate(playbackRate);
});
volumeRange.addEventListener('input', function() {
  savedVolume = parseInt(volumeRange.value, 10) || 0;
  volumeValue.textContent = savedVolume + '%';
  localStorage.setItem('metubeVolume', String(savedVolume));
  if (player && typeof player.setVolume === 'function') {
    player.setVolume(savedVolume);
    if (savedVolume === 0 && typeof player.mute === 'function') player.mute();
    else if (typeof player.unMute === 'function') player.unMute();
  }
});

// --- PANNELLO SCORCIATOIE ---
function toggleHelp(show) {
  helpPanel.style.display = show ? 'flex' : 'none';
}
helpBtn.addEventListener('click', function() { toggleHelp(helpPanel.style.display === 'none'); });
helpCloseBtn.addEventListener('click', function() { toggleHelp(false); });
helpPanel.addEventListener('click', function(e) { if (e.target === helpPanel) toggleHelp(false); });

// --- SHARE URL ---
function checkUrlParams() {
  const urlParams = new URLSearchParams(window.location.search);
  const v = urlParams.get('v');
  const list = urlParams.get('list');
  if (v && list) {
    urlInput.value = 'https://youtu.be/' + v + '?list=' + list;
    loadPlayerFromUrl(urlInput.value);
  } else if (v) {
    urlInput.value = 'https://youtu.be/' + v;
    loadPlayerFromUrl(urlInput.value);
  } else if (list) {
    urlInput.value = 'https://youtube.com/playlist?list=' + list;
    loadPlayerFromUrl(urlInput.value);
  }
}

// --- TEMA (Chiaro/Scuro) ---
function initTheme() {
  const savedTheme = localStorage.getItem('metubeTheme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  themeToggle.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
}
themeToggle.addEventListener('click', function() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('metubeTheme', newTheme);
  themeToggle.textContent = newTheme === 'dark' ? '☀️' : '🌙';
});

// --- MODALITÀ CINEMA E MINI PLAYER ---
cinemaBtn.addEventListener('click', function() {
  const wrap = document.querySelector('.wrap');
  const preview = document.querySelector('.preview');
  if (preview.classList.contains('mini-player-active')) {
    preview.classList.remove('mini-player-active');
    pipBtn.style.color = 'inherit';
    pipBtn.textContent = 'Mini Player';
  }
  wrap.classList.toggle('cinema-active');
  preview.classList.toggle('cinema-active');
  if (wrap.classList.contains('cinema-active')) {
    cinemaBtn.style.color = 'var(--accent)';
    cinemaBtn.textContent = 'Esci da Cinema';
  } else {
    cinemaBtn.style.color = 'inherit';
    cinemaBtn.textContent = 'Modalità Cinema';
  }
});

pipBtn.addEventListener('click', async function() {
  const iframe = document.querySelector('.video-frame iframe');
  if (!iframe) { showToast('Carica prima un video!'); return; }
  if ('documentPictureInPicture' in window) {
    try {
      if (window.documentPictureInPicture.window) {
        window.documentPictureInPicture.window.close();
        return;
      }
      const pipWindow = await window.documentPictureInPicture.requestWindow({ width: 480, height: 270 });
      pipWindow.document.body.style.margin = '0';
      pipWindow.document.body.style.backgroundColor = '#000';
      pipWindow.document.body.style.overflow = 'hidden';
      iframe.style.width = '100vw';
      iframe.style.height = '100vh';
      pipWindow.document.body.appendChild(iframe);
      pipBtn.style.color = 'var(--accent)';
      pipBtn.textContent = 'Chiudi Mini (App)';
      pipWindow.addEventListener('pagehide', function() {
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        ensureVideoContainerExists();
        document.getElementById('videoContainer').appendChild(iframe);
        pipBtn.style.color = 'inherit';
        pipBtn.textContent = 'Mini Player';
      });
      return;
    } catch (err) {
      console.warn('Document PiP API fallita, fallback interno.', err);
    }
  }
  const wrap = document.querySelector('.wrap');
  const preview = document.querySelector('.preview');
  if (wrap.classList.contains('cinema-active')) {
    wrap.classList.remove('cinema-active');
    preview.classList.remove('cinema-active');
    cinemaBtn.style.color = 'inherit';
    cinemaBtn.textContent = 'Modalità Cinema';
  }
  preview.classList.toggle('mini-player-active');
  if (preview.classList.contains('mini-player-active')) {
    pipBtn.style.color = 'var(--accent)';
    pipBtn.textContent = 'Disattiva Mini';
  } else {
    pipBtn.style.color = 'inherit';
    pipBtn.textContent = 'Mini Player';
  }
});

// --- EVENT LISTENERS BASE ---
loadBtn.addEventListener('click', function() { loadPlayerFromUrl(urlInput.value); });
urlInput.addEventListener('keydown', function(e) { if (e.key === 'Enter') loadPlayerFromUrl(urlInput.value); });

clearBtn.addEventListener('click', function() {
  urlInput.value = '';
  currentVideoId = null;
  currentPlaylistId = null;
  currentTitle = '';
  currentAuthor = '';
  currentUrl = '';
  playlistControls.style.display = 'none';
  if (player) {
    if (typeof player.destroy === 'function') player.destroy();
    player = null;
  }
  ensureVideoContainerExists();
  showFallback(false);
  setStatus('Pronto');
  videoTitle.textContent = 'Nessun video caricato';
  videoDesc.textContent = 'Inserisci un link per iniziare.';
  updateFavButton();
  const preview = document.querySelector('.preview');
  const wrap = document.querySelector('.wrap');
  preview.classList.remove('mini-player-active');
  wrap.classList.remove('cinema-active');
  preview.classList.remove('cinema-active');
  pipBtn.textContent = 'Mini Player';
  pipBtn.style.color = 'inherit';
  cinemaBtn.textContent = 'Modalità Cinema';
  cinemaBtn.style.color = 'inherit';
});

pasteBtn.addEventListener('click', async function() {
  try {
    const text = await navigator.clipboard.readText();
    if (text) {
      urlInput.value = text;
      loadPlayerFromUrl(text);
    }
  } catch (err) {
    showToast('Permesso per gli appunti negato. Usa CTRL+V.');
  }
});

openBtn.addEventListener('click', function() {
  if (currentVideoId || currentPlaylistId) {
    let link = '';
    if (currentVideoId && currentPlaylistId) link = 'https://youtu.be/' + currentVideoId + '?list=' + currentPlaylistId;
    else if (currentVideoId) link = 'https://youtu.be/' + currentVideoId;
    else if (currentPlaylistId) link = 'https://youtube.com/playlist?list=' + currentPlaylistId;
    window.open(link, '_blank');
  } else {
    showToast('Nessun video caricato al momento!');
  }
});

autoplayBtn.addEventListener('click', function() {
  autoplay = !autoplay;
  autoplayState.textContent = autoplay ? 'ON' : 'OFF';
  autoplayState.style.color = autoplay ? 'var(--accent)' : 'var(--muted)';
});

// Dopo un clic, togli il focus dal pulsante: così Spazio non lo riattiva
document.addEventListener('click', function(e) {
  const btn = e.target && e.target.closest ? e.target.closest('button') : null;
  if (btn) btn.blur();
});

// --- SCORCIATOIE TASTIERA ---
document.addEventListener('keydown', function(e) {
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  if (e.key === 'Escape') { toggleHelp(false); return; }
  if (e.key === '/' && !typing) {
    e.preventDefault();
    urlInput.focus();
    return;
  }
  if (typing) return;
  if (tag === 'BUTTON' && e.key === ' ') {
    e.preventDefault();
    document.activeElement.blur();
  }
  if (!player) return;
  if (e.key === ' ') {
    e.preventDefault();
    const state = player.getPlayerState ? player.getPlayerState() : null;
    if (state === 1) player.pauseVideo();
    else player.playVideo();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    if (player.getCurrentTime) player.seekTo(player.getCurrentTime() + 10, true);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    if (player.getCurrentTime) player.seekTo(Math.max(0, player.getCurrentTime() - 10), true);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    savedVolume = Math.min(100, savedVolume + 10);
    volumeRange.value = String(savedVolume);
    volumeValue.textContent = savedVolume + '%';
    localStorage.setItem('metubeVolume', String(savedVolume));
    if (typeof player.setVolume === 'function') player.setVolume(savedVolume);
    if (typeof player.unMute === 'function') player.unMute();
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    savedVolume = Math.max(0, savedVolume - 10);
    volumeRange.value = String(savedVolume);
    volumeValue.textContent = savedVolume + '%';
    localStorage.setItem('metubeVolume', String(savedVolume));
    if (typeof player.setVolume === 'function') player.setVolume(savedVolume);
  } else if (e.key === 'f' || e.key === 'F') {
    const frame = document.querySelector('.video-frame');
    if (document.fullscreenElement) document.exitFullscreen();
    else if (frame && frame.requestFullscreen) frame.requestFullscreen();
  } else if (e.key === 'm' || e.key === 'M') {
    if (typeof player.isMuted === 'function' && player.isMuted()) player.unMute();
    else if (typeof player.mute === 'function') player.mute();
  } else if (e.key === 'n' || e.key === 'N') {
    nextVideo();
  } else if (e.key === 'p' || e.key === 'P') {
    prevVideo();
  }
});
