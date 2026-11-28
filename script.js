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

// Controlli Playlist In-App
const playlistControls = document.getElementById('playlistControls');
const prevVidBtn = document.getElementById('prevVidBtn');
const nextVidBtn = document.getElementById('nextVidBtn');

// --- STATO ---
let autoplay = true;
let currentVideoId = null;
let currentPlaylistId = null; 
let history = JSON.parse(localStorage.getItem('metubeHistory')) || [];
let player = null; 

// --- INIZIALIZZAZIONE ---
initTheme();
renderHistory();

window.onYouTubeIframeAPIReady = function() {
  checkUrlParams(); 
};

// --- FUNZIONI DI UTILITÀ ---
function getYouTubeInfo(url){
  if(!url) return null;
  
  let videoId = null;
  let playlistId = null;

  const listMatch = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  if(listMatch) playlistId = listMatch[1];

  const videoMatch = url.match(/(?:v=|\/vi\/|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/|watch\?.*v=)([A-Za-z0-9_-]{11})/);
  if(videoMatch) {
    videoId = videoMatch[1];
  } else {
    const directMatch = url.match(/^([A-Za-z0-9_-]{11})$/);
    if(directMatch) videoId = directMatch[1];
  }

  if (videoId && playlistId) return { id: videoId, list: playlistId, type: 'mixed' };
  if (videoId) return { id: videoId, type: 'video' };
  if (playlistId) return { id: playlistId, type: 'playlist' };

  return null;
}

function setStatus(text){ statusText.textContent = text; }

function showSkeleton(show){ 
  skeletonLoader.style.display = show ? 'block' : 'none';
  skeletonTextTitle.style.display = show ? 'block' : 'none';
  skeletonTextDesc.style.display = show ? 'block' : 'none';
  videoTitle.style.display = show ? 'none' : 'block';
  videoDesc.style.display = show ? 'none' : 'block';
}

function showFallback(show, msg="Il video non può essere riprodotto qui."){ 
  fallback.style.display = show ? 'block':'none'; 
  fallbackMessage.textContent = msg;
}

// Assicura che il div target del video esista sempre prima di creare il player
function ensureVideoContainerExists() {
  if (!document.getElementById('videoContainer')) {
    const newDiv = document.createElement('div');
    newDiv.id = 'videoContainer';
    const frame = document.querySelector('.video-frame');
    frame.insertBefore(newDiv, frame.firstChild);
  }
}

// --- LOGICA PRINCIPALE ---
async function loadPlayerFromUrl(url){
  const info = getYouTubeInfo(url);
  
  if(!info){ 
    showFallback(true, "Link non valido. Inserisci un URL di YouTube o un ID corretto.");
    return; 
  }
  
  if(info.id === currentVideoId && info.list === currentPlaylistId) return;

  currentVideoId = info.id || null;
  currentPlaylistId = info.list || null;
  
  setStatus('Recupero info...');
  showSkeleton(true);
  showFallback(false);
  playlistControls.style.display = 'none';

  let title = "Video in riproduzione";
  let author = "Player incorporato";

  // Tentiamo di recuperare il titolo dall'esterno, ma NON blocchiamo se fallisce
  if(info.type === 'playlist') {
    title = "Playlist di YouTube";
    author = "Più video in coda";
  } else {
    try {
      const res = await fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${info.id}`);
      const data = await res.json();
      if(!data.error) {
        title = data.title;
        author = data.author_name;
      }
    } catch(err) {
      console.warn("Recupero titolo esterno fallito, uso i dati interni del player.");
    }
  }

  setStatus('Caricamento player...');
  const autoplayParam = autoplay ? 1 : 0;

  // Pulizia profonda del vecchio player
  if (player) {
    if (typeof player.destroy === 'function') player.destroy();
    player = null;
  }
  ensureVideoContainerExists();

  let playerVars = {
    'autoplay': autoplayParam,
    'rel': 0,
    'modestbranding': 1,
    'playsinline': 1
  };

  if (info.type === 'playlist') {
    playerVars.listType = 'playlist';
    playerVars.list = info.id;
  } else if (info.type === 'mixed') {
    playerVars.list = info.list;
  }

  // Generazione del player tramite l'API ufficiale
  player = new YT.Player('videoContainer', {
    height: '100%',
    width: '100%',
    videoId: info.id || '',
    playerVars: playerVars,
    events: {
      'onReady': (event) => {
        showSkeleton(false);
        setStatus('Completato');
        
        // Se il titolo non era stato trovato fuori, lo chiediamo direttamente al video!
        if (title === "Video in riproduzione" && player.getVideoData) {
          const vData = player.getVideoData();
          if (vData && vData.title) {
            title = vData.title;
            author = vData.author;
          }
        }

        videoTitle.textContent = title;
        videoDesc.textContent = author ? `Canale: ${author}` : `Playlist (ID: ${info.list})`;
        
        if (info.type === 'playlist' || info.type === 'mixed') {
          playlistControls.style.display = 'flex';
        }

        if (info.type === 'playlist') fallbackLink.href = `https://youtube.com/playlist?list=${info.id}`;
        else if (info.type === 'mixed') fallbackLink.href = `https://youtu.be/${info.id}?list=${info.list}`;
        else fallbackLink.href = `https://youtu.be/${info.id}`;
        
        saveToHistory(title, url);
      },
      'onStateChange': (event) => {
        if (event.data === YT.PlayerState.PLAYING && player.getVideoData) {
          const data = player.getVideoData();
          if (data && data.title && data.video_id !== currentVideoId) {
            currentVideoId = data.video_id;
            videoTitle.textContent = data.title;
            videoDesc.textContent = data.author ? `Canale: ${data.author}` : "Player incorporato";
          }
        }
      },
      'onError': (event) => {
        showSkeleton(false);
        // L'errore 150 significa che il proprietario del video ha bloccato l'incorporamento ovunque
        if (event.data === 150 || event.data === 101) {
          showFallback(true, "L'autore ha bloccato la riproduzione fuori da YouTube.");
        } else {
          showFallback(true, "Video non disponibile o rimosso.");
        }
        setStatus('Errore di riproduzione');
      }
    }
  });
}

// --- CONTROLLI PLAYLIST IN-APP ---
nextVidBtn.addEventListener('click', () => {
  if (player && typeof player.nextVideo === 'function') {
    setStatus('Cambio video...');
    player.nextVideo();
  }
});

prevVidBtn.addEventListener('click', () => {
  if (player && typeof player.previousVideo === 'function') {
    setStatus('Cambio video...');
    player.previousVideo();
  }
});

// --- CRONOLOGIA ---
function saveToHistory(title, url) {
  history = history.filter(item => item.url !== url);
  history.unshift({ title, url });
  if(history.length > 5) history.pop();
  
  localStorage.setItem('metubeHistory', JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  historyList.innerHTML = '';
  if(history.length === 0) {
    historyList.innerHTML = '<li class="muted" style="background:transparent; cursor:default; border:none; padding-left:0;">Nessun video recente</li>';
    clearHistoryBtn.style.display = 'none';
    return;
  }
  
  clearHistoryBtn.style.display = 'block';

  history.forEach((item, index) => {
    const li = document.createElement('li');
    
    const textSpan = document.createElement('span');
    textSpan.className = 'history-item-text';
    textSpan.textContent = `▶ ${item.title}`;
    textSpan.title = item.title;
    
    const delBtn = document.createElement('button');
    delBtn.innerHTML = '&times;';
    delBtn.className = 'delete-history-btn';
    delBtn.title = 'Rimuovi dalla cronologia';
    
    li.appendChild(textSpan);
    li.appendChild(delBtn);

    textSpan.addEventListener('click', () => {
      urlInput.value = item.url;
      loadPlayerFromUrl(item.url);
    });

    delBtn.addEventListener('click', (e) => {
      e.stopPropagation(); 
      history.splice(index, 1);
      localStorage.setItem('metubeHistory', JSON.stringify(history));
      renderHistory();
    });

    historyList.appendChild(li);
  });
}

clearHistoryBtn.addEventListener('click', () => {
  history = [];
  localStorage.removeItem('metubeHistory');
  renderHistory();
});

// --- SHARE URL ---
function checkUrlParams() {
  const urlParams = new URLSearchParams(window.location.search);
  const v = urlParams.get('v');
  const list = urlParams.get('list');
  
  if (v && list) {
    urlInput.value = `https://youtu.be/${v}?list=${list}`;
    loadPlayerFromUrl(urlInput.value);
  } else if(v) {
    urlInput.value = `https://youtu.be/${v}`;
    loadPlayerFromUrl(urlInput.value);
  } else if (list) {
    urlInput.value = `https://youtube.com/playlist?list=${list}`;
    loadPlayerFromUrl(urlInput.value);
  }
}

// --- TEMA (Chiaro/Scuro) ---
function initTheme() {
  const savedTheme = localStorage.getItem('metubeTheme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  themeToggle.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
}

themeToggle.addEventListener('click', () => {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('metubeTheme', newTheme);
  themeToggle.textContent = newTheme === 'dark' ? '☀️' : '🌙';
});

// --- MODALITÀ CINEMA E MINI PLAYER ---
cinemaBtn.addEventListener('click', () => {
  const wrap = document.querySelector('.wrap');
  const preview = document.querySelector('.preview');
  
  if(preview.classList.contains('mini-player-active')) {
     preview.classList.remove('mini-player-active');
     pipBtn.style.color = "inherit";
     pipBtn.textContent = "Mini Player";
  }

  wrap.classList.toggle('cinema-active');
  preview.classList.toggle('cinema-active');
  
  if(wrap.classList.contains('cinema-active')) {
    cinemaBtn.style.color = "var(--accent)";
    cinemaBtn.textContent = "Esci da Cinema";
  } else {
    cinemaBtn.style.color = "inherit";
    cinemaBtn.textContent = "Modalità Cinema";
  }
});

pipBtn.addEventListener('click', async () => {
  const iframe = document.querySelector('.video-frame iframe');
  
  if (!iframe) {
    alert("Carica prima un video!");
    return;
  }

  if ('documentPictureInPicture' in window) {
    try {
      if (window.documentPictureInPicture.window) {
        window.documentPictureInPicture.window.close();
        return;
      }

      const pipWindow = await window.documentPictureInPicture.requestWindow({
        width: 480,
        height: 270,
      });

      pipWindow.document.body.style.margin = '0';
      pipWindow.document.body.style.backgroundColor = '#000';
      pipWindow.document.body.style.overflow = 'hidden';
      
      iframe.style.width = '100vw';
      iframe.style.height = '100vh';
      
      pipWindow.document.body.appendChild(iframe);

      pipBtn.style.color = "var(--accent)";
      pipBtn.textContent = "Chiudi Mini (App)";

      pipWindow.addEventListener('pagehide', () => {
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        ensureVideoContainerExists();
        document.getElementById('videoContainer').appendChild(iframe);
        pipBtn.style.color = "inherit";
        pipBtn.textContent = "Mini Player";
      });

      return; 

    } catch (err) {
      console.warn("Document PiP API fallita, fallback interno.", err);
    }
  }

  const wrap = document.querySelector('.wrap');
  const preview = document.querySelector('.preview');
  
  if(wrap.classList.contains('cinema-active')) {
     wrap.classList.remove('cinema-active');
     preview.classList.remove('cinema-active');
     cinemaBtn.style.color = "inherit";
     cinemaBtn.textContent = "Modalità Cinema";
  }

  preview.classList.toggle('mini-player-active');
  if(preview.classList.contains('mini-player-active')) {
    pipBtn.style.color = "var(--accent)";
    pipBtn.textContent = "Disattiva Mini";
  } else {
    pipBtn.style.color = "inherit";
    pipBtn.textContent = "Mini Player";
  }
});

// --- EVENT LISTENERS BASE ---
loadBtn.addEventListener('click', () => loadPlayerFromUrl(urlInput.value));
urlInput.addEventListener('keydown', e => { if(e.key === 'Enter') loadPlayerFromUrl(urlInput.value); });

clearBtn.addEventListener('click', () => {
  urlInput.value = '';
  currentVideoId = null;
  currentPlaylistId = null;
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
  
  const preview = document.querySelector('.preview');
  const wrap = document.querySelector('.wrap');
  preview.classList.remove('mini-player-active');
  wrap.classList.remove('cinema-active');
  preview.classList.remove('cinema-active');
  pipBtn.textContent = "Mini Player";
  pipBtn.style.color = "inherit";
  cinemaBtn.textContent = "Modalità Cinema";
  cinemaBtn.style.color = "inherit";
});

pasteBtn.addEventListener('click', async () => {
  try {
    const text = await navigator.clipboard.readText();
    if(text) {
      urlInput.value = text;
      loadPlayerFromUrl(text); 
    }
  } catch (err) {
    alert("Permesso per gli appunti negato. Usa CTRL+V.");
  }
});

openBtn.addEventListener('click', () => { 
  if(currentVideoId || currentPlaylistId) {
    let link = '';
    if(currentVideoId && currentPlaylistId) link = `https://youtu.be/${currentVideoId}?list=${currentPlaylistId}`;
    else if(currentVideoId) link = `https://youtu.be/${currentVideoId}`;
    else if(currentPlaylistId) link = `https://youtube.com/playlist?list=${currentPlaylistId}`;
    
    window.open(link, '_blank'); 
  } else {
    alert("Nessun video caricato al momento!");
  }
});

autoplayBtn.addEventListener('click', () => {
  autoplay = !autoplay;
  autoplayState.textContent = autoplay ? 'ON' : 'OFF';
  autoplayState.style.color = autoplay ? 'var(--accent)' : 'var(--muted)';
});

document.addEventListener('keydown', (e) => {
  if (e.key === '/' && document.activeElement !== urlInput) {
    e.preventDefault(); 
    urlInput.focus();
  }
});