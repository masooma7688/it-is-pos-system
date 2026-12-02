import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Package,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { SaleTransaction } from '../../types/pos';
import { formatDatePK, formatNumberPK, formatPKR, getKarachiDateKey } from '../../utils/formatters';
import { BarChartDatum, PaymentBreakdownChart, RevenueBarChart } from '../ui/Charts';
import { ReceiptModal } from '../ui/ReceiptModal';

type ChartRange = 'daily' | 'weekly' | 'monthly';

export const DashboardModule: React.FC = () => {
  const { products, customers, sales, settings, setActiveModule } = usePos();
  const [chartRange, setChartRange] = useState<ChartRange>('daily');
  const [selectedReceipt, setSelectedReceipt] = useState<SaleTransaction | null>(null);

  const todayKey = getKarachiDateKey(new Date());

  const metrics = useMemo(() => {
    const completedSales = sales.filter((s) => s.status === 'completed');
    const todaySales = completedSales.filter((s) => getKarachiDateKey(s.timestamp) === todayKey);

    const todayRevenue = todaySales.reduce((sum, s) => sum + s.grandTotal, 0);
    const totalSalesRevenue = completedSales.reduce((sum, s) => sum + s.grandTotal, 0);
    const totalOrders = completedSales.length;
    const lowStockProducts = products.filter((p) => p.stock <= p.minStock);

    return {
      todayRevenue,
      todayOrderCount: todaySales.length,
      totalSalesRevenue,
      totalOrders,
      totalCustomers: customers.length,
      totalProducts: products.length,
      lowStockProducts,
    };
  }, [sales, products, customers, todayKey]);

  const chartData: BarChartDatum[] = useMemo(() => {
    const completed = sales.filter((s) => s.status === 'completed');

    if (chartRange === 'daily') {
      // Last 7 days in Asia/Karachi
      const buckets: BarChartDatum[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400 * 1000);
        const key = getKarachiDateKey(d);
        const label = new Intl.DateTimeFormat('en-PK', {
          timeZone: 'Asia/Karachi',
          weekday: 'short',
        }).format(d);
        const subLabel = new Intl.DateTimeFormat('en-PK', {
          timeZone: 'Asia/Karachi',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(d);

        const daySales = completed.filter((s) => getKarachiDateKey(s.timestamp) === key);
        const revenue = daySales.reduce((sum, s) => sum + s.grandTotal, 0);
        const cogs = daySales.reduce(
          (sum, s) =>
            sum + s.items.reduce((iSum, item) => iSum + item.purchasePrice * item.quantity, 0),
          0,
        );
        const profit = Math.max(0, revenue - cogs);
        buckets.push({ label, value: revenue, secondaryValue: profit, subLabel });
      }
      return buckets;
    }

    if (chartRange === 'weekly') {
      // Last 4 weeks
      const buckets: BarChartDatum[] = [];
      for (let w = 3; w >= 0; w--) {
        const endMs = Date.now() - w * 7 * 86400 * 1000;
        const startMs = endMs - 7 * 86400 * 1000;
        const weekSales = completed.filter((s) => {
          const t = new Date(s.timestamp).getTime();
          return t > startMs && t <= endMs;
        });
        const revenue = weekSales.reduce((sum, s) => sum + s.grandTotal, 0);
        const cogs = weekSales.reduce(
          (sum, s) =>
            sum + s.items.reduce((iSum, item) => iSum + item.purchasePrice * item.quantity, 0),
          0,
        );
        const label = w === 0 ? 'This Wk' : `${w}w ago`;
        buckets.push({
          label,
          value: revenue,
          secondaryValue: Math.max(0, revenue - cogs),
          subLabel: w === 0 ? 'Current 7 Days' : `${w * 7}–${(w + 1) * 7} Days Ago`,
        });
      }
      return buckets;
    }

    // Monthly: Last 6 months
    const buckets: BarChartDatum[] = [];
    const now = new Date();
    for (let m = 5; m >= 0; m--) {
      const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const yr = d.getFullYear();
      const mo = d.getMonth();
      const label = new Intl.DateTimeFormat('en-PK', { month: 'short' }).format(d);
      const subLabel = new Intl.DateTimeFormat('en-PK', {
        month: 'long',
        year: 'numeric',
      }).format(d);

      const monthSales = completed.filter((s) => {
        const sd = new Date(s.timestamp);
        return sd.getFullYear() === yr && sd.getMonth() === mo;
      });
      const revenue = monthSales.reduce((sum, s) => sum + s.grandTotal, 0);
      const cogs = monthSales.reduce(
        (sum, s) =>
          sum + s.items.reduce((iSum, item) => iSum + item.purchasePrice * item.quantity, 0),
        0,
      );
      buckets.push({
        label,
        value: revenue,
        secondaryValue: Math.max(0, revenue - cogs),
        subLabel,
      });
    }
    return buckets;
  }, [sales, chartRange]);

  const paymentBreakdown = useMemo(() => {
    const completed = sales.filter((s) => s.status === 'completed');
    const defs: {
      key: SaleTransaction['paymentMethod'];
      label: string;
      colorClass: string;
    }[] = [
      { key: 'cash', label: 'Cash (نقد)', colorClass: 'bg-emerald-600' },
      { key: 'jazzcash', label: 'JazzCash', colorClass: 'bg-rose-600' },
      { key: 'easypaisa', label: 'Easypaisa', colorClass: 'bg-green-500' },
      { key: 'card', label: 'Bank Card', colorClass: 'bg-sky-600' },
      { key: 'credit', label: 'Customer Khata', colorClass: 'bg-amber-500' },
    ];

    return defs.map((d) => {
      const matching = completed.filter((s) => s.paymentMethod === d.key);
      return {
        label: d.label,
        amount: matching.reduce((sum, s) => sum + s.grandTotal, 0),
        count: matching.length,
        colorClass: d.colorClass,
      };
    });
  }, [sales]);

  const recentSales = useMemo(() => sales.slice(0, 6), [sales]);

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 text-white rounded-2xl p-6 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-xs text-emerald-200 font-medium">
            <span>{settings.shopName}</span>
            <span aria-hidden="true">·</span>
            <span>{settings.city}, Pakistan</span>
            {settings.bilingualLabels && settings.shopUrduName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-urdu">{settings.shopUrduName}</span>
              </>
            )}
          </div>
          <h2 className="text-2xl font-bold tracking-tight mt-1">
            {settings.bilingualLabels ? 'Retail Overview · کاروباری خلاصہ' : 'Retail Overview'}
          </h2>
          <p className="text-sm text-emerald-100/90 mt-1">
            Today&apos;s counter recorded {metrics.todayOrderCount}{' '}
            {metrics.todayOrderCount === 1 ? 'order' : 'orders'} totaling{' '}
            <span className="font-mono font-semibold text-white">
              {formatPKR(metrics.todayRevenue, settings.currencySymbol)}
            </span>
            .
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveModule('pos')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-white text-emerald-900 hover:bg-emerald-50 rounded-xl transition-colors whitespace-nowrap shadow-xs"
          >
            <ShoppingBag className="w-4 h-4" />
            Open POS Terminal
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 6-KPI Stat Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Today&apos;s Revenue</span>
            <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatPKR(metrics.todayRevenue, settings.currencySymbol)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.todayOrderCount} {metrics.todayOrderCount === 1 ? 'invoice' : 'invoices'} today
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Sales</span>
            <TrendingUp className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatPKR(metrics.totalSalesRevenue, settings.currencySymbol)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Completed invoices
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Orders</span>
            <Receipt className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatNumberPK(metrics.totalOrders)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Active &amp; settled
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Customers</span>
            <Users className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          </div>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatNumberPK(metrics.totalCustomers)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Registered accounts
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Products</span>
            <Package className="w-4 h-4 text-slate-600 dark:text-slate-400" />
          </div>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatNumberPK(metrics.totalProducts)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Active SKUs
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveModule('inventory')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-600 rounded-xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Low-Stock Alerts</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                metrics.lowStockProducts.length > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600'
              }`}
            />
          </div>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatNumberPK(metrics.lowStockProducts.length)}
          </p>
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-400 font-medium">
            {metrics.lowStockProducts.length > 0 ? 'Action needed · View' : 'All stock healthy'}
          </p>
        </button>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Sales &amp; Gross Profit Analytics
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hover bars for exact PKR revenue &amp; margin figures
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
              {(['daily', 'weekly', 'monthly'] as ChartRange[]).map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setChartRange(range)}
                  className={`px-3 py-1.5 rounded-md font-medium capitalize transition-colors whitespace-nowrap ${
                    chartRange === range
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-5 mb-2 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-500" />
              Gross Profit
            </span>
          </div>

          <RevenueBarChart
            data={chartData}
            currencySymbol={settings.currencySymbol}
            primaryLabel="Revenue"
            secondaryLabel="Gross Profit"
          />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Payment Channels
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Cash, mobile wallets &amp; card breakdown
            </p>
            <PaymentBreakdownChart
              items={paymentBreakdown}
              currencySymbol={settings.currencySymbol}
            />
          </div>

          <button
            type="button"
            onClick={() => setActiveModule('reports')}
            className="mt-6 w-full py-2 px-4 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-xl transition-colors"
          >
            View Detailed Payment Reports
          </button>
        </div>
      </div>

      {/* Bottom Row: Recent Transactions + Low-Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Transactions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any invoice to view or print receipt
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('sales')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              View All Sales
            </button>
          </div>

          {recentSales.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No sales recorded yet. Start a transaction from the POS Terminal.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                    <th className="text-left font-medium px-5 py-2.5">Invoice</th>
                    <th className="text-left font-medium px-4 py-2.5">Customer</th>
                    <th className="text-left font-medium px-4 py-2.5">Channel</th>
                    <th className="text-left font-medium px-4 py-2.5">Status</th>
                    <th className="text-right font-medium px-5 py-2.5">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {recentSales.map((sale) => (
                    <tr
                      key={sale.id}
                      onClick={() => setSelectedReceipt(sale)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="px-5 py-3">
                        <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {sale.invoiceNo}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {formatDatePK(sale.timestamp)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {sale.customerName}
                      </td>
                      <td className="px-4 py-3 capitalize text-slate-600 dark:text-slate-400">
                        {sale.paymentMethod === 'jazzcash'
                          ? 'JazzCash'
                          : sale.paymentMethod === 'easypaisa'
                            ? 'Easypaisa'
                            : sale.paymentMethod === 'credit'
                              ? 'Khata'
                              : sale.paymentMethod}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-semibold ${
                            sale.status === 'completed'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {sale.status === 'completed' ? 'Paid' : 'Refunded'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatPKR(sale.grandTotal, settings.currencySymbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Low-Stock Alerts
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Items at or below minimum threshold
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('inventory')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Manage Stock
            </button>
          </div>

          <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800/80">
            {metrics.lowStockProducts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Every product is comfortably above its minimum stock threshold.
              </div>
            ) : (
              metrics.lowStockProducts.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {item.sku} · Min {item.minStock} {item.unit}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-xs font-mono font-bold tabular-nums ${
                        item.stock === 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {item.stock === 0 ? 'Out of stock' : `${item.stock} left`}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <ReceiptModal sale={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
    </div>
  );
};
