import React, { useMemo, useState } from 'react';
import { Printer, RotateCcw, Search, X } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { PaymentMethod, SaleStatus, SaleTransaction } from '../../types/pos';
import { formatDatePK, formatPKR, getKarachiDateKey } from '../../utils/formatters';
import { ReceiptModal } from '../ui/ReceiptModal';

export const SalesModule: React.FC = () => {
  const { sales, settings, refundSale } = usePos();

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | SaleStatus>('all');
  const [datePreset, setDatePreset] = useState<'all' | 'today' | 'week' | 'month'>('all');

  const [receiptSale, setReceiptSale] = useState<SaleTransaction | null>(null);
  const [refundTarget, setRefundTarget] = useState<SaleTransaction | null>(null);
  const [refundReason, setRefundReason] = useState('Customer return — item unopened');

  const todayKey = getKarachiDateKey(new Date());

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nowMs = Date.now();
    return sales.filter((s) => {
      if (methodFilter !== 'all' && s.paymentMethod !== methodFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;

      if (datePreset === 'today' && getKarachiDateKey(s.timestamp) !== todayKey) return false;
      if (datePreset === 'week' && nowMs - new Date(s.timestamp).getTime() > 7 * 86400 * 1000)
        return false;
      if (datePreset === 'month' && nowMs - new Date(s.timestamp).getTime() > 30 * 86400 * 1000)
        return false;

      if (!q) return true;
      return (
        s.invoiceNo.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.cashierName.toLowerCase().includes(q) ||
        (s.paymentRef && s.paymentRef.toLowerCase().includes(q))
      );
    });
  }, [sales, search, methodFilter, statusFilter, datePreset, todayKey]);

  const filteredTotal = useMemo(
    () =>
      filteredSales
        .filter((s) => s.status === 'completed')
        .reduce((sum, s) => sum + s.grandTotal, 0),
    [filteredSales],
  );

  const handleConfirmRefund = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    const ok = refundSale(refundTarget.id, refundReason);
    if (ok) {
      setRefundTarget(null);
      setRefundReason('Customer return — item unopened');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Sales &amp; Transactions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filteredSales.length} matching invoices · Completed net volume:{' '}
            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
              {formatPKR(filteredTotal, settings.currencySymbol)}
            </span>
          </p>
        </div>

        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
          {(
            [
              { id: 'all', label: 'All Dates' },
              { id: 'today', label: 'Today' },
              { id: 'week', label: 'Last 7 Days' },
              { id: 'month', label: 'Last 30 Days' },
            ] as const
          ).map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDatePreset(d.id)}
              className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap ${
                datePreset === d.id
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, customer, cashier, or TID..."
            className="w-full pl-10 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
          />
        </div>

        <select
          aria-label="Filter by payment method"
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
          className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
        >
          <option value="all">All Payment Methods</option>
          <option value="cash">Cash</option>
          <option value="jazzcash">JazzCash</option>
          <option value="easypaisa">Easypaisa</option>
          <option value="card">Card</option>
          <option value="credit">Khata (Credit)</option>
        </select>

        <select
          aria-label="Filter by order status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | SaleStatus)}
          className="px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
        >
          <option value="all">All Statuses</option>
          <option value="completed">Completed</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>

      {/* Transactions Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredSales.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No transactions match your selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400">
                  <th className="text-left font-medium px-5 py-3">Invoice</th>
                  <th className="text-left font-medium px-4 py-3">Customer</th>
                  <th className="text-left font-medium px-4 py-3">Items</th>
                  <th className="text-left font-medium px-4 py-3">Payment</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-right font-medium px-4 py-3">Grand Total</th>
                  <th className="text-right font-medium px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredSales.map((sale) => (
                  <tr
                    key={sale.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="px-5 py-3">
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {sale.invoiceNo}
                      </div>
                      <div className="text-xs text-slate-400">
                        {formatDatePK(sale.timestamp)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {sale.customerName}
                      </div>
                      <div className="text-xs text-slate-400">Cashier: {sale.cashierName}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {sale.items.reduce((sum, i) => sum + i.quantity, 0)} units (
                      {sale.items.length} SKUs)
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-medium capitalize text-slate-800 dark:text-slate-200">
                        {sale.paymentMethod === 'jazzcash'
                          ? 'JazzCash'
                          : sale.paymentMethod === 'easypaisa'
                            ? 'Easypaisa'
                            : sale.paymentMethod === 'credit'
                              ? 'Khata (Credit)'
                              : sale.paymentMethod}
                      </div>
                      {sale.paymentRef && (
                        <div className="font-mono text-[11px] text-slate-400">
                          {sale.paymentRef}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={`font-semibold ${
                          sale.status === 'completed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {sale.status === 'completed' ? 'Completed' : 'Refunded'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatPKR(sale.grandTotal, settings.currencySymbol)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setReceiptSale(sale)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Invoice
                        </button>
                        {sale.status === 'completed' && (
                          <button
                            type="button"
                            onClick={() => setRefundTarget(sale)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Refund
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Refund Confirmation Modal */}
      {refundTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmRefund}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Refund Invoice · {refundTarget.invoiceNo}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Refunding {formatPKR(refundTarget.grandTotal, settings.currencySymbol)} will
                  restore all item quantities back into inventory.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Return / Refund Reason *
              </label>
              <input
                type="text"
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl"
              >
                Process Refund &amp; Restock
              </button>
            </div>
          </form>
        </div>
      )}

      <ReceiptModal sale={receiptSale} onClose={() => setReceiptSale(null)} />
    </div>
  );
};
