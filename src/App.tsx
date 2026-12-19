import { lazy } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';

const Monitors = lazy(() => import('./pages/Monitors'));
const Incidents = lazy(() => import('./pages/Incidents'));
const Analytics = lazy(() => import('./pages/Analytics'));
const StatusPage = lazy(() => import('./pages/StatusPage'));
const Settings = lazy(() => import('./pages/Settings'));
const Help = lazy(() => import('./pages/Help'));

export default function App() {
  return (
    <AppProvider>
      <HashRouter>
        <Routes>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="monitors" element={<Monitors />} />
              <Route path="incidents" element={<Incidents />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="status" element={<StatusPage />} />
              <Route path="settings" element={<Settings />} />
              <Route path="help" element={<Help />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
        </Routes>
      </HashRouter>
    </AppProvider>
  );
}
