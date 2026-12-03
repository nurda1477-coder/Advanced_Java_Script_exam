import { Routes, Route, NavLink } from 'react-router-dom';
import Home from './Home.jsx';
import Admin from './Admin.jsx';

export default function App() {
  return (
    <div className="page">
      <nav className="nav">
        <NavLink to="/" className={({ isActive }) => (isActive ? 'link active' : 'link')}>Главная</NavLink>
        <NavLink to="/admin" className={({ isActive }) => (isActive ? 'link active' : 'link')}>Админ-панель</NavLink>
      </nav>

      <div className="content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </div>
    </div>
  );
}
