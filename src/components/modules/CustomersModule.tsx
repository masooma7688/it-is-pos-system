import React, { useMemo, useState } from 'react';
import { Banknote, Edit2, Plus, Receipt, Search, User, X } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { Customer, PaymentMethod, SaleTransaction } from '../../types/pos';
import {
  formatDatePK,
  formatPhonePK,
  formatPKR,
  isValidPakistaniPhone,
} from '../../utils/formatters';
import { ReceiptModal } from '../ui/ReceiptModal';

export const CustomersModule: React.FC = () => {
  const {
    customers,
    sales,
    settings,
    addCustomer,
    updateCustomer,
    recordCustomerPayment,
    addToast,
  } = usePos();

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+92 3');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState(settings.city || 'Lahore');
  const [openingBalance, setOpeningBalance] = useState('0');

  const [detailCustomer, setDetailCustomer] = useState<Customer | null>(null);
  const [khataAmount, setKhataAmount] = useState('');
  const [khataMethod, setKhataMethod] = useState<Exclude<PaymentMethod, 'credit'>>('cash');
  const [selectedReceipt, setSelectedReceipt] = useState<SaleTransaction | null>(null);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.city && c.city.toLowerCase().includes(q)),
    );
  }, [customers, search]);

  const totalReceivables = useMemo(
    () => customers.reduce((sum, c) => sum + c.balance, 0),
    [customers],
  );

  const openAdd = () => {
    setEditingCustomer(null);
    setName('');
    setPhone('+92 3');
    setEmail('');
    setAddress('');
    setCity(settings.city || 'Lahore');
    setOpeningBalance('0');
    setFormOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditingCustomer(c);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email ?? '');
    setAddress(c.address ?? '');
    setCity(c.city ?? '');
    setOpeningBalance(String(c.balance));
    setFormOpen(true);
  };

  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      addToast('error', 'Name required', 'Please enter the customer’s name.');
      return;
    }
    if (!isValidPakistaniPhone(phone)) {
      addToast('error', 'Invalid +92 phone', 'Enter a valid Pakistani phone e.g. +92 300 1234567.');
      return;
    }
    const bal = Math.max(0, Number(openingBalance) || 0);

    if (editingCustomer) {
      updateCustomer(editingCustomer.id, {
        name: name.trim(),
        phone: formatPhonePK(phone),
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        balance: bal,
      });
    } else {
      addCustomer({
        name: name.trim(),
        phone: formatPhonePK(phone),
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        balance: bal,
      });
    }
    setFormOpen(false);
  };

  const activeDetailCustomer = useMemo(() => {
    if (!detailCustomer) return null;
    return customers.find((c) => c.id === detailCustomer.id) ?? detailCustomer;
  }, [customers, detailCustomer]);

  const customerSales = useMemo(() => {
    if (!activeDetailCustomer) return [];
    return sales.filter((s) => s.customerId === activeDetailCustomer.id);
  }, [sales, activeDetailCustomer]);

  const handleReceiveKhata = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDetailCustomer) return;
    const amt = Number(khataAmount) || 0;
    if (amt <= 0) {
      addToast('error', 'Invalid amount', 'Enter an amount greater than 0.');
      return;
    }
    recordCustomerPayment(activeDetailCustomer.id, amt, khataMethod);
    setKhataAmount('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Customers &amp; Khata Ledger
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {customers.length} customers · Total outstanding Khata receivable:{' '}
            <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
              {formatPKR(totalReceivables, settings.currencySymbol)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      {/* Search */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, +92 phone, or city..."
            className="w-full pl-10 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
          />
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredCustomers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No customers found matching &ldquo;{search}&rdquo;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400">
                  <th className="text-left font-medium px-5 py-3">Customer</th>
                  <th className="text-left font-medium px-4 py-3">Phone (+92)</th>
                  <th className="text-left font-medium px-4 py-3">City / Address</th>
                  <th className="text-right font-medium px-4 py-3">Visits</th>
                  <th className="text-right font-medium px-4 py-3">Total Spent</th>
                  <th className="text-right font-medium px-4 py-3">Khata Balance</th>
                  <th className="text-right font-medium px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredCustomers.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <User className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {c.name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {c.lastPurchaseAt
                              ? `Last visit ${formatDatePK(c.lastPurchaseAt, false)}`
                              : 'New customer'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {c.phone}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 max-w-[200px] truncate">
                      {[c.address, c.city].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {c.visitCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatPKR(c.totalSpent, settings.currencySymbol)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      <span
                        className={
                          c.balance > 0
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }
                      >
                        {c.balance > 0
                          ? formatPKR(c.balance, settings.currencySymbol)
                          : 'Settled'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailCustomer(c);
                            setKhataAmount(c.balance > 0 ? String(c.balance) : '');
                          }}
                          className="px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 rounded-lg"
                        >
                          History / Khata
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          aria-label={`Edit ${c.name}`}
                          className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Customer Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveCustomer}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingCustomer ? `Edit ${editingCustomer.name}` : 'Add New Customer'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number (+92) *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+92 300 1234567"
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Khata Balance ({settings.currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Street Address (Optional)
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl"
              >
                Save Customer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Customer Purchase History & Khata Settlement Modal */}
      {activeDetailCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 my-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {activeDetailCustomer.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                  {activeDetailCustomer.phone} · {activeDetailCustomer.city || 'Pakistan'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailCustomer(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Balance & Receive Payment */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <p className="text-xs text-slate-500 dark:text-slate-400">Lifetime Purchases</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                  {formatPKR(activeDetailCustomer.totalSpent, settings.currencySymbol)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeDetailCustomer.visitCount} completed visits
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Outstanding Khata Balance
                </p>
                <p
                  className={`text-xl font-bold font-mono tabular-nums mt-1 ${
                    activeDetailCustomer.balance > 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {formatPKR(activeDetailCustomer.balance, settings.currencySymbol)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeDetailCustomer.balance > 0 ? 'Receivable due' : 'Account settled'}
                </p>
              </div>
            </div>

            {activeDetailCustomer.balance > 0 && (
              <form
                onSubmit={handleReceiveKhata}
                className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 flex flex-wrap items-end gap-3"
              >
                <div className="flex-1 min-w-[140px]">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Receive Payment ({settings.currencySymbol})
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={activeDetailCustomer.balance}
                    value={khataAmount}
                    onChange={(e) => setKhataAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Method
                  </label>
                  <select
                    value={khataMethod}
                    onChange={(e) =>
                      setKhataMethod(e.target.value as Exclude<PaymentMethod, 'credit'>)
                    }
                    className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="cash">Cash</option>
                    <option value="jazzcash">JazzCash</option>
                    <option value="easypaisa">Easypaisa</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl whitespace-nowrap"
                >
                  <Banknote className="w-4 h-4" />
                  Record Payment
                </button>
              </form>
            )}

            {/* Purchase History */}
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Purchase History
              </h4>
              {customerSales.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No invoices recorded for this customer yet.
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {customerSales.map((sale) => (
                    <div
                      key={sale.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {sale.invoiceNo}
                        </span>
                        <span className="text-slate-400 mx-2">·</span>
                        <span className="text-slate-500">{formatDatePK(sale.timestamp)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatPKR(sale.grandTotal, settings.currencySymbol)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(sale)}
                          className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-medium"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          Receipt
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ReceiptModal sale={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
    </div>
  );
};
