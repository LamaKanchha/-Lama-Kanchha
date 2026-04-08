import React from 'react';
import { motion } from 'motion/react';
import { 
  LayoutDashboard, 
  Package, 
  ChefHat, 
  ShoppingCart, 
  BarChart3, 
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Truck,
  Users,
  Globe,
  Sun,
  Moon,
  MessageSquare
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Language } from '../translations';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  userEmail?: string | null;
  userRole?: 'admin' | 'staff';
  onLogout: () => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
  t: any;
}

export default function Layout({ 
  children, 
  activeTab, 
  setActiveTab, 
  userEmail, 
  userRole, 
  onLogout,
  language,
  setLanguage,
  isDarkMode,
  setIsDarkMode,
  t
}: LayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);

  const navItems = [
    { id: 'dashboard', label: t.dashboard, icon: LayoutDashboard },
    { id: 'inventory', label: t.inventory, icon: Package },
    { id: 'production', label: t.production, icon: ChefHat },
    { id: 'orders', label: t.orders, icon: ShoppingCart },
    { id: 'safety', label: t.safety, icon: ShieldCheck },
    { id: 'suppliers', label: t.suppliers, icon: Truck },
    { id: 'insights', label: t.insights, icon: BarChart3 },
    { id: 'team_feed', label: 'Team Feed', icon: MessageSquare },
    ...(userRole === 'admin' ? [{ id: 'users', label: t.users, icon: Users }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#F8F9FA] dark:bg-gray-950 flex flex-col md:flex-row transition-colors duration-300">
      {/* Mobile Header */}
      <header className="md:hidden bg-white dark:bg-gray-900 border-b dark:border-gray-800 px-4 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center">
            <ChefHat className="text-white w-5 h-5" />
          </div>
          <span className="font-bold text-gray-900">KitchenFlow</span>
        </div>
        <button onClick={() => setIsSidebarOpen(true)} className="p-2 text-gray-600">
          <Menu className="w-6 h-6" />
        </button>
      </header>

      {/* Sidebar / Navigation */}
      <aside className={cn(
        "fixed inset-0 z-[60] bg-white dark:bg-gray-900 md:relative md:translate-x-0 transition-transform duration-300 ease-in-out md:w-64 md:border-r dark:border-gray-800 flex flex-col",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-600 rounded-xl flex items-center justify-center shadow-lg shadow-orange-200">
              <ChefHat className="text-white w-6 h-6" />
            </div>
            <span className="font-bold text-xl text-gray-900 dark:text-white">KitchenFlow</span>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="md:hidden p-2 text-gray-600 dark:text-gray-400">
            <X className="w-6 h-6" />
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
                  isActive 
                    ? "bg-orange-50 dark:bg-orange-900/20 text-orange-600 font-semibold" 
                    : "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white"
                )}
              >
                <Icon className={cn(
                  "w-5 h-5 transition-colors",
                  isActive ? "text-orange-600" : "text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300"
                )} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50">
          <div className="flex items-center justify-between mb-4 px-2">
            <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest">
              {isDarkMode ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
              Theme
            </div>
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600 transition-all"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center justify-between mb-4 px-2">
            <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest">
              <Globe className="w-3 h-3" />
              {t.language}
            </div>
            <div className="flex gap-1">
              {(['en', 'ko', 'ne'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  onClick={() => setLanguage(lang)}
                  className={cn(
                    "px-2 py-1 rounded text-[10px] font-bold transition-all",
                    language === lang ? "bg-orange-600 text-white" : "bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-300 dark:hover:bg-gray-600"
                  )}
                >
                  {lang.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 px-2 mb-4">
            <div className="w-8 h-8 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center text-orange-700 dark:text-orange-400 font-bold text-xs">
              {userEmail?.[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{userEmail}</p>
              <p className="text-[10px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">
                {userRole === 'admin' ? t.admin : t.staff}
              </p>
            </div>
          </div>
          <button 
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            {t.signOut}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto relative">
        <div className="max-w-7xl mx-auto p-4 md:p-8">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {children}
          </motion.div>
        </div>
      </main>

      {/* Mobile Bottom Nav (Optional, but sidebar is cleaner for many items) */}
    </div>
  );
}
