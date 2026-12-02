import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Boxes,
  Calculator,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Store,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { NavModule } from '../../types/pos';
import { ToastContainer } from '../ui/ToastContainer';

interface NavItem {
  id: NavModule;
  label: string;
  urduLabel: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', urduLabel: 'ڈیش بورڈ', Icon: LayoutDashboard },
  { id: 'pos', label: 'Point of Sale', urduLabel: 'پوائنٹ آف سیل', Icon: ShoppingCart },
  { id: 'products', label: 'Products', urduLabel: 'مصنوعات', Icon: Package },
  { id: 'inventory', label: 'Inventory', urduLabel: 'اسٹاک', Icon: Boxes },
  { id: 'customers', label: 'Customers', urduLabel: 'گاہک / کھاتہ', Icon: Users },
  { id: 'sales', label: 'Sales & Invoices', urduLabel: 'فروخت', Icon: Receipt },
  { id: 'accounting', label: 'Accounting', urduLabel: 'اکاؤنٹنگ', Icon: Calculator },
  { id: 'reports', label: 'Reports', urduLabel: 'رپورٹس', Icon: BarChart3 },
  { id: 'settings', label: 'Settings', urduLabel: 'ترتیبات', Icon: Settings },
];

export const PosLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeModule,
    setActiveModule,
    products,
    cartTotals,
    settings,
    updateSettings,
  } = usePos();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const lowStockCount = products.filter((p) => p.stock <= p.minStock).length;
  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  const handleNavClick = (id: NavModule) => {
    setActiveModule(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-700 to-teal-700 text-white flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
              DukaanPro POS
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, urduLabel, Icon }) => {
            const active = activeModule === id;
            const trailingCount =
              id === 'pos' && cartTotals.itemCount > 0
                ? cartTotals.itemCount
                : id === 'inventory' && lowStockCount > 0
                  ? lowStockCount
                  : null;

            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {label}
                    {settings.bilingualLabels && (
                      <span
                        className={`font-urdu text-[11px] ml-1.5 ${
                          active ? 'text-emerald-100' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {urduLabel}
                      </span>
                    )}
                  </span>
                </span>
                {trailingCount !== null && (
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      active
                        ? 'text-emerald-100'
                        : id === 'inventory'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {trailingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Operator Profile Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center font-semibold shrink-0">
              {settings.cashierName
                .split(' ')
                .map((w) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {settings.cashierName}
              </p>
              <p className="text-slate-500 dark:text-slate-400 truncate">
                {settings.userRole} · {settings.city}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">
                {settings.shopName}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' })
              }
              aria-label="Toggle light or dark theme"
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              {settings.theme === 'light' ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4" />
              )}
            </button>

            {activeModule !== 'pos' ? (
              <button
                type="button"
                onClick={() => setActiveModule('pos')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                POS Checkout
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveModule('sales')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Sales Ledger
              </button>
            )}
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ToastContainer />
    </div>
  );
};
