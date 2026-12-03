// Хранение данных. GitHub Pages — статический хостинг без сервера,
// поэтому записи лежат в localStorage браузера (видны только на этом устройстве).

const STORAGE_KEY = 'visitors';

// IP-адрес без сервера узнаём через внешний сервис
export async function getIp() {
  try {
    const res = await fetch('https://api.ipify.org?format=json');
    return (await res.json()).ip;
  } catch {
    return 'не удалось определить';
  }
}

// Заголовки, которые можно собрать в самом браузере
function browserHeaders() {
  const nav = navigator;
  const uaData = nav.userAgentData;
  return {
    userAgent: nav.userAgent,
    acceptLanguage: nav.languages ? nav.languages.join(',') : nav.language,
    doNotTrack: nav.doNotTrack,
    secChUa: uaData ? uaData.brands.map((b) => `"${b.brand}";v="${b.version}"`).join(', ') : undefined,
    secChUaPlatform: uaData ? uaData.platform : undefined,
    secChUaMobile: uaData ? (uaData.mobile ? '?1' : '?0') : undefined,
    origin: location.origin,
    host: location.host
  };
}

// Сохраняет запись о посетителе
export async function saveVisitor(data) {
  const record = {
    time: new Date().toISOString(),
    ip: await getIp(),
    referer: document.referrer || 'Прямой заход',
    serverHeaders: browserHeaders(),
    ...data
  };
  const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  list.push(record);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

// Возвращает все записи, новые сверху
export function loadVisitors() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]').reverse();
}
