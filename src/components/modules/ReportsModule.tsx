import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { SaleTransaction } from '../../types/pos';
import { downloadCSV, formatPKR, getKarachiDateKey } from '../../utils/formatters';
import { PaymentBreakdownChart, RevenueBarChart } from '../ui/Charts';

type ReportTab =
  | 'sales'
  | 'products'
  | 'pnl'
  | 'inventory'
  | 'payments';

type SalesPeriod = 'daily' | 'weekly' | 'monthly';

export const ReportsModule: React.FC = () => {
  const { sales, products, expenses, settings, addToast } = usePos();
  const [activeTab, setActiveTab] = useState<ReportTab>('sales');
  const [salesPeriod, setSalesPeriod] = useState<SalesPeriod>('daily');

  const completedSales = useMemo(
    () => sales.filter((s) => s.status === 'completed'),
    [sales],
  );

  // 1. Sales Period Buckets (Daily / Weekly / Monthly)
  const salesBuckets = useMemo(() => {
    const map = new Map<
      string,
      { label: string; orders: number; subtotal: number; discount: number; tax: number; total: number; cogs: number }
    >();

    completedSales.forEach((s) => {
      const dateObj = new Date(s.timestamp);
      let key = '';
      let label = '';

      if (salesPeriod === 'daily') {
        key = getKarachiDateKey(dateObj);
        label = key;
      } else if (salesPeriod === 'weekly') {
        const d = new Date(dateObj);
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d.setDate(diff));
        key = getKarachiDateKey(monday);
        label = `Week of ${key}`;
      } else {
        key = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
        label = new Intl.DateTimeFormat('en-PK', {
          month: 'long',
          year: 'numeric',
        }).format(dateObj);
      }

      const cur = map.get(key) ?? {
        label,
        orders: 0,
        subtotal: 0,
        discount: 0,
        tax: 0,
        total: 0,
        cogs: 0,
      };
      cur.orders += 1;
      cur.subtotal += s.subtotal;
      cur.discount += s.discountAmount;
      cur.tax += s.taxAmount;
      cur.total += s.grandTotal;
      cur.cogs += s.items.reduce((sum, i) => sum + i.purchasePrice * i.quantity, 0);
      map.set(key, cur);
    });

    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([, val]) => val);
  }, [completedSales, salesPeriod]);

  // 2. Product Performance
  const productPerformance = useMemo(() => {
    const map = new Map<
      string,
      { sku: string; name: string; unitsSold: number; revenue: number; cost: number; profit: number }
    >();

    completedSales.forEach((s) => {
      s.items.forEach((item) => {
        const cur = map.get(item.productId) ?? {
          sku: item.sku,
          name: item.name,
          unitsSold: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        const rev = item.unitPrice * item.quantity;
        const cost = item.purchasePrice * item.quantity;
        cur.unitsSold += item.quantity;
        cur.revenue += rev;
        cur.cost += cost;
        cur.profit += rev - cost;
        map.set(item.productId, cur);
      });
    });

    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [completedSales]);

  // 3. Profit & Loss
  const pnl = useMemo(() => {
    const grossSales = completedSales.reduce((s, x) => s + x.subtotal, 0);
    const discounts = completedSales.reduce((s, x) => s + x.discountAmount, 0);
    const taxCollected = completedSales.reduce((s, x) => s + x.taxAmount, 0);
    const netSales = grossSales - discounts;
    const cogs = completedSales.reduce(
      (s, x) => s + x.items.reduce((is, i) => is + i.purchasePrice * i.quantity, 0),
      0,
    );
    const grossProfit = netSales - cogs;
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const netProfit = grossProfit - totalExpenses;

    const expenseByCategory = expenses.reduce<Record<string, number>>((acc, e) => {
      acc[e.category] = (acc[e.category] ?? 0) + e.amount;
      return acc;
    }, {});

    return {
      grossSales,
      discounts,
      taxCollected,
      netSales,
      cogs,
      grossProfit,
      totalExpenses,
      netProfit,
      expenseByCategory,
    };
  }, [completedSales, expenses]);

  // 4. Payment Method Breakdown
  const paymentReport = useMemo(() => {
    const channels: {
      id: SaleTransaction['paymentMethod'];
      label: string;
      colorClass: string;
    }[] = [
      { id: 'cash', label: 'Cash (نقد)', colorClass: 'bg-emerald-600' },
      { id: 'jazzcash', label: 'JazzCash', colorClass: 'bg-rose-600' },
      { id: 'easypaisa', label: 'Easypaisa', colorClass: 'bg-green-500' },
      { id: 'card', label: 'Debit / Credit Card', colorClass: 'bg-sky-600' },
      { id: 'credit', label: 'Customer Khata (Credit)', colorClass: 'bg-amber-500' },
    ];
    return channels.map((ch) => {
      const matching = completedSales.filter((s) => s.paymentMethod === ch.id);
      return {
        label: ch.label,
        count: matching.length,
        amount: matching.reduce((s, x) => s + x.grandTotal, 0),
        colorClass: ch.colorClass,
      };
    });
  }, [completedSales]);

  const handleExportCSV = () => {
    if (activeTab === 'sales') {
      downloadCSV(
        `dukaanpro_${salesPeriod}_sales_report.csv`,
        ['Period', 'Orders', 'Subtotal (PKR)', 'Discounts (PKR)', 'Tax (PKR)', 'Grand Total (PKR)', 'COGS (PKR)'],
        salesBuckets.map((b) => [
          b.label,
          b.orders,
          b.subtotal,
          b.discount,
          b.tax,
          b.total,
          b.cogs,
        ]),
      );
    } else if (activeTab === 'products') {
      downloadCSV(
        'dukaanpro_product_performance.csv',
        ['SKU', 'Product', 'Units Sold', 'Revenue (PKR)', 'Cost (PKR)', 'Profit (PKR)'],
        productPerformance.map((p) => [p.sku, p.name, p.unitsSold, p.revenue, p.cost, p.profit]),
      );
    } else if (activeTab === 'pnl') {
      downloadCSV(
        'dukaanpro_profit_and_loss.csv',
        ['Line Item', 'Amount (PKR)'],
        [
          ['Gross Sales', pnl.grossSales],
          ['Discounts', -pnl.discounts],
          ['Net Sales (Ex Tax)', pnl.netSales],
          ['Cost of Goods Sold', -pnl.cogs],
          ['Gross Profit', pnl.grossProfit],
          ['Operating Expenses', -pnl.totalExpenses],
          ['Net Profit', pnl.netProfit],
        ],
      );
    } else if (activeTab === 'inventory') {
      downloadCSV(
        'dukaanpro_inventory_valuation.csv',
        ['SKU', 'Product', 'Category', 'Stock', 'Unit', 'Cost Price', 'Selling Price', 'Total Cost Value'],
        products.map((p) => [
          p.sku,
          p.name,
          p.category,
          p.stock,
          p.unit,
          p.purchasePrice,
          p.sellingPrice,
          p.stock * p.purchasePrice,
        ]),
      );
    } else {
      downloadCSV(
        'dukaanpro_payment_methods.csv',
        ['Payment Channel', 'Orders', 'Total Volume (PKR)'],
        paymentReport.map((r) => [r.label, r.count, r.amount]),
      );
    }
    addToast('success', 'CSV report downloaded');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Business Reports &amp; Exports
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Daily/Weekly/Monthly sales, SKU margins, Profit &amp; Loss, inventory, and payment channels
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Download CSV
        </button>
      </div>

      {/* Report Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
        {(
          [
            { id: 'sales', label: 'Sales Reports' },
            { id: 'products', label: 'Product Performance' },
            { id: 'pnl', label: 'Profit & Loss' },
            { id: 'inventory', label: 'Inventory Report' },
            { id: 'payments', label: 'Payment Methods' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg font-semibold whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Report Body */}
      {activeTab === 'sales' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 capitalize">
                {salesPeriod} Sales Performance
              </h3>
              <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
                {(['daily', 'weekly', 'monthly'] as SalesPeriod[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setSalesPeriod(p)}
                    className={`px-3 py-1 rounded-md font-medium capitalize ${
                      salesPeriod === p
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <RevenueBarChart
              data={[...salesBuckets]
                .slice(0, 8)
                .reverse()
                .map((b) => ({
                  label: b.label.replace('Week of ', '').slice(-5),
                  value: b.total,
                  secondaryValue: Math.max(0, b.total - b.cogs),
                  subLabel: b.label,
                }))}
              currencySymbol={settings.currencySymbol}
              primaryLabel="Sales"
              secondaryLabel="Gross Profit"
            />
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400">
                    <th className="text-left font-medium px-5 py-3">Period</th>
                    <th className="text-right font-medium px-4 py-3">Orders</th>
                    <th className="text-right font-medium px-4 py-3">Subtotal</th>
                    <th className="text-right font-medium px-4 py-3">Discounts</th>
                    <th className="text-right font-medium px-4 py-3">Tax</th>
                    <th className="text-right font-medium px-5 py-3">Grand Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {salesBuckets.map((b) => (
                    <tr key={b.label}>
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {b.label}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {b.orders}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatPKR(b.subtotal, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        -{formatPKR(b.discount, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {formatPKR(b.tax, settings.currencySymbol)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatPKR(b.total, settings.currencySymbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'products' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Top Performing Products
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400">
                  <th className="text-left font-medium px-5 py-3">Product</th>
                  <th className="text-right font-medium px-4 py-3">Units Sold</th>
                  <th className="text-right font-medium px-4 py-3">Revenue</th>
                  <th className="text-right font-medium px-4 py-3">Cost</th>
                  <th className="text-right font-medium px-5 py-3">Net Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {productPerformance.map((p) => (
                  <tr key={p.sku}>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {p.name}
                      </div>
                      <div className="text-xs font-mono text-slate-400">{p.sku}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                      {p.unitsSold}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatPKR(p.revenue, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500">
                      {formatPKR(p.cost, settings.currencySymbol)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatPKR(p.profit, settings.currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'pnl' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-2xl">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Profit &amp; Loss Statement (All Recorded Periods)
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Gross Merchandise Sales</span>
              <span className="font-mono tabular-nums font-medium">
                {formatPKR(pnl.grossSales, settings.currencySymbol)}
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Less: Customer Discounts</span>
              <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                -{formatPKR(pnl.discounts, settings.currencySymbol)}
              </span>
            </div>
            <div className="py-2.5 flex justify-between font-semibold">
              <span>Net Sales (Excluding GST)</span>
              <span className="font-mono tabular-nums">
                {formatPKR(pnl.netSales, settings.currencySymbol)}
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Less: Cost of Goods Sold (COGS)</span>
              <span className="font-mono tabular-nums text-red-600 dark:text-red-400">
                -{formatPKR(pnl.cogs, settings.currencySymbol)}
              </span>
            </div>
            <div className="py-3 flex justify-between font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20 px-3 rounded-lg my-1">
              <span>Gross Profit</span>
              <span className="font-mono tabular-nums">
                {formatPKR(pnl.grossProfit, settings.currencySymbol)}
              </span>
            </div>

            {Object.entries(pnl.expenseByCategory).map(([cat, amt]) => (
              <div key={cat} className="py-2 flex justify-between text-xs pl-3">
                <span className="text-slate-500 dark:text-slate-400">Expense · {cat}</span>
                <span className="font-mono tabular-nums text-red-600 dark:text-red-400">
                  -{formatPKR(amt, settings.currencySymbol)}
                </span>
              </div>
            ))}

            <div className="py-3.5 flex justify-between text-base font-bold text-slate-900 dark:text-slate-100 border-t-2 border-slate-200 dark:border-slate-700 mt-2">
              <span>Net Operating Profit</span>
              <span
                className={`font-mono tabular-nums ${
                  pnl.netProfit >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatPKR(pnl.netProfit, settings.currencySymbol)}
              </span>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'inventory' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Inventory Valuation &amp; Reorder Report
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400">
                  <th className="text-left font-medium px-5 py-3">SKU &amp; Name</th>
                  <th className="text-left font-medium px-4 py-3">Category</th>
                  <th className="text-right font-medium px-4 py-3">On Hand</th>
                  <th className="text-right font-medium px-4 py-3">Cost Valuation</th>
                  <th className="text-right font-medium px-5 py-3">Retail Valuation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {p.name}
                      </div>
                      <div className="text-xs font-mono text-slate-400">{p.sku}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {p.category}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {p.stock} {p.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatPKR(p.stock * p.purchasePrice, settings.currencySymbol)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatPKR(p.stock * p.sellingPrice, settings.currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-2xl">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Payment Method Performance
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Distribution across Cash, JazzCash, Easypaisa, Card, and Customer Khata
          </p>
          <PaymentBreakdownChart
            items={paymentReport}
            currencySymbol={settings.currencySymbol}
          />
        </div>
      )}
    </div>
  );
};
