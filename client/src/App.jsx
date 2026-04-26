import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import WorkspacePage from './pages/WorkspacePage.jsx';
import TestPage from './pages/TestPage.jsx';

function App() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-title">LLM Wiki Notes</div>
        <nav className="topbar-nav">
          <NavLink to="/" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')} end>
            Workspace
          </NavLink>
          <NavLink to="/test" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            Test
          </NavLink>
        </nav>
      </header>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<WorkspacePage />} />
          <Route path="/test" element={<TestPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
