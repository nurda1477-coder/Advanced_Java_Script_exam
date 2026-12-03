// Модуль сбора цифрового отпечатка браузера.
// Все функции безопасно обёрнуты в try/catch: если браузер что-то не поддерживает — вернётся null.

// SHA-256 хеш строки (для итогового «отпечатка»)
export async function sha256(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Canvas-отпечаток: разные видеокарты/драйверы/шрифты рисуют картинку чуть по-разному
async function canvasFingerprint() {
  try {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 60;
    const ctx = c.getContext('2d');
    ctx.textBaseline = 'top';
    ctx.font = '16px Arial';
    ctx.fillStyle = '#f60';
    ctx.fillRect(100, 1, 62, 20);
    ctx.fillStyle = '#069';
    ctx.fillText('Cwm fjordbank glyphs vext quiz 😃', 2, 15);
    ctx.fillStyle = 'rgba(102,204,0,0.7)';
    ctx.fillText('Digital Fingerprint', 4, 35);
    return (await sha256(c.toDataURL())).slice(0, 24);
  } catch { return null; }
}

// WebGL: модель видеокарты и драйвера
function webglInfo() {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      version: gl.getParameter(gl.VERSION),
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE)
    };
  } catch { return null; }
}

// Аудио-отпечаток: звуковая подсистема считает сигнал с микроскопическими отличиями
async function audioFingerprint() {
  try {
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new Ctx(1, 44100, 44100);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 10000;
    const comp = ctx.createDynamicsCompressor();
    osc.connect(comp);
    comp.connect(ctx.destination);
    osc.start(0);
    const data = (await ctx.startRendering()).getChannelData(0);
    let sum = 0;
    for (let i = 4500; i < 5000; i++) sum += Math.abs(data[i]);
    return sum.toFixed(10);
  } catch { return null; }
}

// Определение установленных шрифтов: сравниваем ширину текста с базовым шрифтом
function detectFonts() {
  try {
    const list = ['Arial', 'Verdana', 'Times New Roman', 'Courier New', 'Georgia', 'Tahoma',
      'Trebuchet MS', 'Impact', 'Comic Sans MS', 'Segoe UI', 'Calibri', 'Cambria', 'Consolas',
      'Helvetica', 'Roboto', 'Ubuntu', 'Menlo', 'Monaco', 'Lucida Console', 'Palatino Linotype',
      'Arial Black', 'Garamond', 'Century Gothic', 'Candara', 'Segoe Print', 'Bahnschrift'];
    const bases = ['monospace', 'sans-serif', 'serif'];
    const span = document.createElement('span');
    span.style.cssText = 'position:absolute;left:-9999px;font-size:72px';
    span.textContent = 'mmmmmmmmmmlli';
    document.body.appendChild(span);
    const widths = {};
    bases.forEach((b) => { span.style.fontFamily = b; widths[b] = span.offsetWidth; });
    const found = list.filter((f) => bases.some((b) => {
      span.style.fontFamily = `'${f}',${b}`;
      return span.offsetWidth !== widths[b];
    }));
    document.body.removeChild(span);
    return found;
  } catch { return null; }
}

// WebRTC: иногда выдаёт локальные адреса (в новых браузерах скрыты за *.local)
function webrtcAddresses() {
  return new Promise((resolve) => {
    const addrs = new Set();
    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      pc.createDataChannel('x');
      pc.onicecandidate = (e) => {
        if (!e.candidate) { pc.close(); resolve([...addrs]); return; }
        const addr = e.candidate.candidate.split(' ')[4]; // адрес кандидата
        if (addr) addrs.add(addr);
      };
      pc.createOffer().then((o) => pc.setLocalDescription(o));
      setTimeout(() => { try { pc.close(); } catch {} resolve([...addrs]); }, 1500);
    } catch { resolve(null); }
  });
}

// Состояние разрешений (спрашиваем состояние, а НЕ запрашиваем доступ)
async function permissionStates() {
  const names = ['geolocation', 'notifications', 'camera', 'microphone', 'clipboard-read'];
  const result = {};
  for (const n of names) {
    try { result[n] = (await navigator.permissions.query({ name: n })).state; }
    catch { result[n] = 'не поддерживается'; }
  }
  return result;
}

// Количество камер/микрофонов/динамиков (без запроса доступа названий нет, но типы видны)
async function mediaDevices() {
  try {
    const list = await navigator.mediaDevices.enumerateDevices();
    const count = { камеры: 0, микрофоны: 0, динамики: 0 };
    list.forEach((d) => {
      if (d.kind === 'videoinput') count.камеры++;
      if (d.kind === 'audioinput') count.микрофоны++;
      if (d.kind === 'audiooutput') count.динамики++;
    });
    return count;
  } catch { return null; }
}

// Батарея (только Chromium)
async function batteryInfo() {
  try {
    const b = await navigator.getBattery();
    return { заряд: Math.round(b.level * 100) + '%', наЗарядке: b.charging ? 'Да' : 'Нет' };
  } catch { return null; }
}

// Подробные данные об устройстве из User-Agent Client Hints (Chromium)
async function uaHighEntropy() {
  try {
    const d = await navigator.userAgentData.getHighEntropyValues(
      ['architecture', 'bitness', 'model', 'platformVersion', 'fullVersionList']);
    return {
      architecture: d.architecture, bitness: d.bitness, model: d.model,
      platformVersion: d.platformVersion,
      browsers: (d.fullVersionList || []).map((x) => `${x.brand} ${x.version}`)
    };
  } catch { return null; }
}

// Оценка места в хранилище браузера (в режиме инкогнито обычно меньше)
async function storageInfo() {
  try {
    const e = await navigator.storage.estimate();
    return { квотаМБ: Math.round(e.quota / 1048576), использованоМБ: Math.round(e.usage / 1048576) };
  } catch { return null; }
}

// Определение геолокации — ТОЛЬКО по нажатию кнопки, браузер спросит разрешение
export function requestGeolocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) { resolve({ ошибка: 'Не поддерживается' }); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({
        широта: p.coords.latitude, долгота: p.coords.longitude,
        точностьМетров: Math.round(p.coords.accuracy)
      }),
      (err) => resolve({ ошибка: err.message }),
      { timeout: 10000 }
    );
  });
}

// Главная функция: собирает ВСЁ и возвращает объект
export async function collectAll(behavior, geo) {
  const nav = navigator;
  const conn = nav.connection || {};
  const mq = (q) => window.matchMedia(q).matches;

  // Пассивные данные (не требуют никаких действий пользователя)
  const [canvasHash, audioHash, webrtc, permissions, devices, battery, uaHE, storage] =
    await Promise.all([
      canvasFingerprint(), audioFingerprint(), webrtcAddresses(),
      permissionStates(), mediaDevices(), batteryInfo(), uaHighEntropy(), storageInfo()
    ]);

  const webgl = webglInfo();
  const fonts = detectFonts();

  const data = {
    // --- Браузер и система ---
    userAgent: nav.userAgent,
    platform: nav.platform,
    vendor: nav.vendor,
    language: nav.language,
    languages: Array.from(nav.languages || []),
    deviceType: /Mobi|Android/i.test(nav.userAgent) ? 'Мобильное' : 'ПК/Ноутбук',
    uaBrands: nav.userAgentData ? nav.userAgentData.brands.map((b) => `${b.brand} ${b.version}`) : null,
    uaHighEntropy: uaHE,
    plugins: Array.from(nav.plugins || []).map((p) => p.name),
    pdfViewer: nav.pdfViewerEnabled,
    webdriver: nav.webdriver,              // true = браузер управляется ботом/автотестом
    // --- Экран и окно ---
    screen: `${window.screen.width}x${window.screen.height}`,
    availScreen: `${window.screen.availWidth}x${window.screen.availHeight}`,
    windowSize: `${window.innerWidth}x${window.innerHeight}`,
    colorDepth: window.screen.colorDepth,
    pixelRatio: window.devicePixelRatio,
    orientation: window.screen.orientation ? window.screen.orientation.type : null,
    // --- Время ---
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    timezoneOffsetMin: new Date().getTimezoneOffset(),
    localTime: new Date().toString(),
    // --- Железо ---
    cpuCores: nav.hardwareConcurrency,
    memoryGB: nav.deviceMemory,
    maxTouchPoints: nav.maxTouchPoints,
    gpu: webgl,
    devices,
    battery,
    // --- Сеть ---
    online: nav.onLine,
    connection: conn.effectiveType ? {
      тип: conn.effectiveType, скоростьМбит: conn.downlink, задержкаМс: conn.rtt, экономияТрафика: conn.saveData
    } : null,
    webrtcAddresses: webrtc,
    // --- Настройки пользователя ---
    cookiesEnabled: nav.cookieEnabled,
    doNotTrack: nav.doNotTrack,
    darkTheme: mq('(prefers-color-scheme: dark)'),
    reducedMotion: mq('(prefers-reduced-motion: reduce)'),
    hoverSupport: mq('(hover: hover)'),
    touchPrimary: mq('(pointer: coarse)'),
    wideGamutP3: mq('(color-gamut: p3)'),
    permissions,
    storage,
    // --- Страница ---
    pageUrl: location.href,
    pageReferrer: document.referrer || 'нет',
    historyLength: history.length,
    // --- Уникальные отпечатки ---
    canvasHash,
    audioHash,
    fonts,
    voicesCount: window.speechSynthesis ? window.speechSynthesis.getVoices().length : null,
    // --- Поведение (то, что сделал пользователь) ---
    behavior,
    geolocation: geo
  };

  // Итоговый ID отпечатка: хеш от СТАБИЛЬНЫХ параметров (без времени и поведения)
  const stable = [
    data.userAgent, data.platform, data.languages.join(','), data.screen, data.colorDepth,
    data.pixelRatio, data.timezone, data.cpuCores, data.memoryGB, data.maxTouchPoints,
    JSON.stringify(data.gpu), data.canvasHash, data.audioHash, JSON.stringify(data.fonts),
    JSON.stringify(data.plugins)
  ].join('|');
  data.fingerprintId = (await sha256(stable)).slice(0, 32);

  return data;
}
