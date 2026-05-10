import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { Zap } from 'lucide-react';

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-950 overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-gray-200 dark:border-gray-700 px-4 py-3">
          <div className="flex items-center justify-center gap-1.5 text-xs text-gray-400">
            <Zap className="w-3 h-3" />
            <span>Technowings © {new Date().getFullYear()}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
