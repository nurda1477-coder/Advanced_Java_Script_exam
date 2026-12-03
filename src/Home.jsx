import { useState, useRef, useEffect } from 'react';
import { collectAll, requestGeolocation } from './collect.js';
import { saveVisitor } from './api.js';

// Автосбор при входе выполняется один раз за загрузку страницы
let entrySent = false;

// Ставит куки на 1 год и проверяет, установились ли они
function setTrackerCookie() {
  document.cookie = 'tracker_id=user_12345; max-age=31536000; path=/';
  return document.cookie.includes('tracker_id=user_12345');
}

const PHRASE = 'Цифровой след остаётся везде, где мы бываем в интернете.';

// Красиво превращает любое значение в строку
function fmt(v) {
  if (v === null || v === undefined) return 'нет данных / недоступно';
  if (typeof v === 'boolean') return v ? 'Да' : 'Нет';
  if (Array.isArray(v)) return v.length ? v.join(', ') : '(пусто)';
  if (typeof v === 'object') return Object.entries(v).map(([k, x]) => `${k}: ${fmt(x)}`).join('; ');
  return String(v);
}

export default function Home() {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [geo, setGeo] = useState(null);
  const [typingDone, setTypingDone] = useState(false);
  const [mouseDone, setMouseDone] = useState(false);

  // --- Поведенческие данные: храним в ref, чтобы не перерисовывать страницу ---
  const keys = useRef({ times: [], backspaces: 0, start: 0 });
  const mouse = useRef({ moves: 0, distance: 0, last: null, start: 0, clicks: 0, end: 0 });
  const behavior = useRef({});

  // Нажатия клавиш: считаем интервалы между ними (динамика набора)
  const onKeyDown = (e) => {
    const now = performance.now();
    if (!keys.current.start) keys.current.start = now;
    keys.current.times.push(now);
    if (e.key === 'Backspace') keys.current.backspaces++;
  };
  const onTypingBlur = () => {
    const t = keys.current.times;
    if (t.length < 5) return;
    const gaps = t.slice(1).map((x, i) => x - t[i]);
    const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const totalSec = (t[t.length - 1] - t[0]) / 1000;
    behavior.current.typing = {
      нажатий: t.length,
      средняяПаузаМс: Math.round(avg),
      скоростьСимвМин: Math.round((t.length / totalSec) * 60),
      удалений: keys.current.backspaces
    };
    setTypingDone(true);
  };

  // Движения мыши: количество, пройденный путь и скорость
  const onMouseMove = (e) => {
    const m = mouse.current;
    const now = performance.now();
    if (!m.start) m.start = now;
    if (m.last) m.distance += Math.hypot(e.clientX - m.last.x, e.clientY - m.last.y);
    m.last = { x: e.clientX, y: e.clientY };
    m.moves++;
    m.end = now;
    if (m.moves > 80 && !mouseDone) {
      const sec = (m.end - m.start) / 1000;
      behavior.current.mouse = {
        движений: m.moves, путьПикселей: Math.round(m.distance),
        скоростьПиксСек: Math.round(m.distance / sec), кликов: m.clicks
      };
      setMouseDone(true);
    }
  };
  const onMouseClick = () => { mouse.current.clicks++; };

  // Геолокация — только по кнопке, браузер сам спросит разрешение
  const askGeo = async () => setGeo(await requestGeolocation());

  // При входе на страницу сразу отправляем пассивные данные (без заданий и геолокации)
  useEffect(() => {
    if (entrySent) return;
    entrySent = true;
    (async () => {
      try {
        const data = await collectAll({}, null);
        data.cookiesSet = setTrackerCookie() ? 'Да' : 'Нет';
        data.trigger = 'вход';
        await saveVisitor(data);
      } catch (err) {
        console.error('Автосбор при входе не удался', err);
      }
    })();
  }, []);

  // Главная кнопка: собрать всё (с заданиями) и отправить на сервер
  const collectData = async () => {
    setError('');
    setLoading(true);

    // Куки на 1 год + проверка
    const cookieSet = setTrackerCookie();

    try {
      const data = await collectAll(behavior.current, geo);
      data.cookiesSet = cookieSet ? 'Да' : 'Нет';
      data.trigger = 'кнопка';

      await saveVisitor(data);
      setInfo(data);
    } catch (err) {
      setError('Не удалось отправить данные. Попробуйте ещё раз.');
    }
    setLoading(false);
  };

  // Группы для красивого вывода результата
  const groups = info && [
    ['Браузер и система', [
      ['User-Agent', info.userAgent], ['Платформа', info.platform], ['Производитель', info.vendor],
      ['Бренды браузера', info.uaBrands], ['Подробности (Client Hints)', info.uaHighEntropy],
      ['Тип устройства', info.deviceType], ['Языки', info.languages], ['Плагины', info.plugins],
      ['Встроенный просмотр PDF', info.pdfViewer], ['Управляется ботом (webdriver)', info.webdriver]]],
    ['Экран и окно', [
      ['Разрешение экрана', info.screen], ['Доступная область', info.availScreen],
      ['Размер окна браузера', info.windowSize], ['Глубина цвета', info.colorDepth],
      ['Плотность пикселей', info.pixelRatio], ['Ориентация', info.orientation]]],
    ['Время и место', [
      ['Часовой пояс', info.timezone], ['Смещение от UTC (мин)', info.timezoneOffsetMin],
      ['Местное время', info.localTime], ['Геолокация (по вашему согласию)', info.geolocation]]],
    ['Железо', [
      ['Ядер процессора', info.cpuCores], ['Оперативная память (ГБ, приблизительно)', info.memoryGB],
      ['Точек касания экрана', info.maxTouchPoints], ['Видеокарта (WebGL)', info.gpu],
      ['Камеры/микрофоны/динамики', info.devices], ['Батарея', info.battery]]],
    ['Сеть', [
      ['Онлайн', info.online], ['Тип соединения', info.connection], ['Адреса WebRTC', info.webrtcAddresses]]],
    ['Настройки и разрешения', [
      ['Куки включены', info.cookiesEnabled], ['Куки tracker_id установлены', info.cookiesSet],
      ['Do Not Track', info.doNotTrack], ['Тёмная тема', info.darkTheme],
      ['Уменьшение анимаций', info.reducedMotion], ['Есть наведение мыши (hover)', info.hoverSupport],
      ['Основной ввод — касание', info.touchPrimary], ['Широкая цветовая гамма P3', info.wideGamutP3],
      ['Разрешения сайта', info.permissions], ['Хранилище браузера', info.storage]]],
    ['Страница', [
      ['Адрес страницы', info.pageUrl], ['Откуда пришли', info.pageReferrer],
      ['Шагов в истории вкладки', info.historyLength]]],
    ['Уникальные отпечатки', [
      ['Canvas-хеш', info.canvasHash], ['Аудио-хеш', info.audioHash],
      ['Найденные шрифты', info.fonts], ['Голосов синтеза речи', info.voicesCount]]],
    ['Ваше поведение', [
      ['Динамика набора текста', info.behavior.typing || 'не выполнено'],
      ['Движения мыши', info.behavior.mouse || 'не выполнено']]]
  ];

  return (
    <div>
      <h1>Тема 8: Цифровой отпечаток</h1>
      <p className="hint">
        Это учебный тренажер. При входе на страницу и при нажатии «Собрать мои данные» параметры
        вашего браузера и устройства сохраняются в базе тренажера и доступны его владельцу.
        Кнопка дополнительно отправляет результаты заданий и геолокацию.
      </p>

      {/* Необязательные задания: сайт видит не только «что у вас есть», но и «как вы себя ведёте» */}
      <div className="box">
        <h3>Задание 1 (необязательно). Напечатайте фразу</h3>
        <p className="hint">Скорость и ритм набора у каждого человека свои (биометрия поведения).</p>
        <div className="phrase">{PHRASE}</div>
        <textarea onKeyDown={onKeyDown} onBlur={onTypingBlur}
          placeholder="Печатайте здесь, затем кликните за пределы поля" />
        {typingDone && <div className="done">Ритм набора записан</div>}
      </div>

      <div className="box">
        <h3>Задание 2 (необязательно). Поводите мышью</h3>
        <p className="hint">Сайт измеряет траекторию, скорость и количество кликов.</p>
        <div className="mouse-area" onMouseMove={onMouseMove} onClick={onMouseClick}>
          Двигайте курсор внутри этой зоны и кликайте
        </div>
        {mouseDone && <div className="done">Движения мыши записаны</div>}
      </div>

      <div className="box">
        <h3>Задание 3 (необязательно). Разрешите определить местоположение</h3>
        <p className="hint">Браузер сам спросит разрешение. Многие сайты используют этот запрос.</p>
        <button className="btn-small" onClick={askGeo}>Определить моё местоположение</button>
        {geo && <div className="done">{fmt(geo)}</div>}
      </div>

      <button className="btn" onClick={collectData} disabled={loading}>
        {loading ? 'Собираем...' : 'Собрать мои данные'}
      </button>

      {error && <div className="error">{error}</div>}

      {info && (
        <div className="box" style={{ marginTop: '25px' }}>
          <h2 style={{ marginTop: 0 }}>Что мы о вас узнали:</h2>

          <div className="section-title">Ваш уникальный ID отпечатка</div>
          <div className="fp-id">{info.fingerprintId}</div>
          <p className="hint">
            Это хеш от десятков параметров. Попробуйте открыть сайт в режиме инкогнито или после
            очистки куки: ID, скорее всего, останется тем же.
          </p>

          {groups.map(([title, rows]) => (
            <div key={title}>
              <div className="section-title">{title}</div>
              {rows.map(([label, value]) => (
                <div key={label} className="item">
                  <span className="label">{label}: </span>{fmt(value)}
                </div>
              ))}
            </div>
          ))}

          <div className="warning">
            Ваш IP-адрес и время в UTC уже сохранены в базе! Вместе с ними сохранены
            заголовки браузера и все параметры выше.
          </div>
        </div>
      )}
    </div>
  );
}
