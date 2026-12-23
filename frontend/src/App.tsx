import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { PublicLayout } from './components/PublicLayout';
import { BrandLogo } from './components/BrandLogo';
import { PublicLanding } from './pages/PublicLanding';
import { Seasons } from './pages/Seasons';
import { Dashboard } from './pages/Dashboard';
import { EstateSections } from './pages/EstateSections';
import { SectionDetails } from './pages/SectionDetails';
import { RipenessAnalysis } from './pages/RipenessAnalysis';
import { RipenessAnalytics } from './pages/RipenessAnalytics';
import { LabourOptimisation } from './pages/LabourOptimisation';
import { HarvestOperations } from './pages/HarvestOperations';
import { WorkerManagement } from './pages/WorkerManagement';
import { ReportsHistory } from './pages/ReportsHistory';
import { SettingsModel } from './pages/SettingsModel';
import { AppSettingsPage } from './pages/AppSettingsPage';

const AppRoutes: React.FC = () => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#faf8f5] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <BrandLogo size={42} />
          <div className="w-24 h-1 bg-stone-200 rounded-xs overflow-hidden">
            <div className="h-full w-1/2 bg-estate-900 rounded-xs" />
          </div>
          <p className="text-xs font-medium text-stone-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<PublicLayout />}>
          <Route index element={<PublicLanding />} />
          <Route path="analysis" element={<RipenessAnalysis />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="estate" element={<EstateSections />} />
        <Route path="estate/sections/:id" element={<SectionDetails />} />
        <Route path="analysis" element={<RipenessAnalysis />} />
        <Route path="analytics" element={<RipenessAnalytics />} />
        <Route path="labour" element={<LabourOptimisation />} />
        <Route path="seasons" element={<Seasons />} />
        <Route path="harvest" element={<HarvestOperations />} />
        <Route path="workers" element={<WorkerManagement />} />
        <Route path="reports" element={<ReportsHistory />} />
        <Route path="status" element={<SettingsModel />} />
        <Route path="settings" element={<SettingsModel />} />
        <Route path="app-settings" element={<AppSettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
