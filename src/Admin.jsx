import { Fragment, useState } from 'react';
import { loadVisitors } from './api.js';

// Пароль админ-панели
const ADMIN_PASSWORD = 'admin123';

// Превращает ISO-время в читаемый вид (по UTC)
function formatTime(iso) {
  return new Date(iso).toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
}

export default function Admin() {
  const [visitors, setVisitors] = useState([]);
  const [error, setError] = useState('');
  const [openRow, setOpenRow] = useState(null); // какая строка раскрыта

  const [password, setPassword] = useState('');
  const [authed, setAuthed] = useState(false);

  // Проверяем пароль и загружаем список посетителей
  const login = () => {
    if (password !== ADMIN_PASSWORD) {
      setError('Неверный пароль');
      return;
    }
    setError('');
    setVisitors(loadVisitors());
    setAuthed(true);
  };

  // Кнопка «Обновить список»
  const refresh = () => setVisitors(loadVisitors());

  // Пока пароль не введён — показываем форму входа
  if (!authed) {
    return (
      <div>
        <h1>Админ-панель</h1>
        <input type="password" value={password} placeholder="Пароль"
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && login()}
          className="password-input" />
        <button className="btn btn-md" onClick={login}>Войти</button>
        {error && <div style={{ color: '#d32f2f', marginTop: '12px' }}>{error}</div>}
      </div>
    );
  }

  return (
    <div>
      <div className="admin-header">
        <h1>Админ-панель</h1>
        <button className="btn btn-md" onClick={refresh}>Обновить список</button>
      </div>

      {error && <div style={{ color: '#d32f2f' }}>{error}</div>}

      <div className="table-wrap">
        {visitors.length === 0 ? (
          <div className="empty">Пока нет данных...</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Время (UTC)</th>
                <th>Событие</th>
                <th>IP-адрес</th>
                <th>ID отпечатка</th>
                <th>Тип устройства</th>
                <th>Разрешение экрана</th>
                <th>Часовой пояс</th>
                <th>Откуда пришел (Referer)</th>
                <th>User-Agent</th>
                <th>Все данные</th>
              </tr>
            </thead>
            <tbody>
              {visitors.map((v, i) => (
                <Fragment key={i}>
                  <tr>
                    <td>{formatTime(v.time)}</td>
                    <td>{v.trigger || '—'}</td>
                    <td>{v.ip}</td>
                    <td className="fp">{v.fingerprintId ? v.fingerprintId.slice(0, 12) + '…' : '—'}</td>
                    <td>{v.deviceType}</td>
                    <td>{v.screen}</td>
                    <td>{v.timezone}</td>
                    <td>{v.referer}</td>
                    <td className="ua">{v.userAgent}</td>
                    <td>
                      <button className="btn-tiny" onClick={() => setOpenRow(openRow === i ? null : i)}>
                        {openRow === i ? 'Скрыть' : 'Показать'}
                      </button>
                    </td>
                  </tr>
                  {/* Раскрывающаяся строка: полная запись в формате JSON */}
                  {openRow === i && (
                    <tr>
                      <td colSpan={10}>
                        <div className="details">{JSON.stringify(v, null, 2)}</div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
