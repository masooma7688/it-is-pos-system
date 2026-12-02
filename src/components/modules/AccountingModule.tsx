import React, { useMemo, useState } from 'react';
import { Banknote, Plus, Trash2, X } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { ExpenseCategory, PaymentMethod } from '../../types/pos';
import { formatPhonePK, formatPKR, getKarachiDateKey } from '../../utils/formatters';
import { ConfirmModal } from '../ui/ConfirmModal';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Rent',
  'Electricity & Utilities',
  'Staff Salaries',
  'Inventory & Freight',
  'Generator & Fuel',
  'Packaging & Supplies',
  'Maintenance',
  'Other',
];

export const AccountingModule: React.FC = () => {
  const {
    sales,
    expenses,
    customers,
    payables,
    settings,
    addExpense,
    deleteExpense,
    addPayable,
    recordPayablePayment,
    recordCustomerPayment,
    addToast,
  } = usePos();

  const [tab, setTab] = useState<'summary' | 'expenses' | 'ledger'>('summary');

  // Expense Modal
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState<ExpenseCategory>('Electricity & Utilities');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(getKarachiDateKey(new Date()));
  const [expMethod, setExpMethod] = useState<Exclude<PaymentMethod, 'credit'>>('cash');
  const [expVendor, setExpVendor] = useState('');
  const [deleteExpId, setDeleteExpId] = useState<string | null>(null);

  // Payable Modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('+92 3');
  const [supRef, setSupRef] = useState('');
  const [supTotal, setSupTotal] = useState('');
  const [supPaid, setSupPaid] = useState('0');
  const [supDue, setSupDue] = useState(getKarachiDateKey(new Date()));

  const financials = useMemo(() => {
    const completed = sales.filter((s) => s.status === 'completed');
    const totalIncome = completed.reduce((sum, s) => sum + s.grandTotal, 0);
    const totalTaxCollected = completed.reduce((sum, s) => sum + s.taxAmount, 0);
    const netSalesExTax = totalIncome - totalTaxCollected;

    const cogs = completed.reduce(
      (sum, s) =>
        sum + s.items.reduce((iSum, item) => iSum + item.purchasePrice * item.quantity, 0),
      0,
    );
    const grossProfit = netSalesExTax - cogs;
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = grossProfit - totalExpenses;

    const cashInflow = completed
      .filter((s) => s.paymentMethod !== 'credit')
      .reduce((sum, s) => sum + s.grandTotal, 0);
    const cashOutflow =
      expenses.reduce((sum, e) => sum + e.amount, 0) +
      payables.reduce((sum, p) => sum + p.paidAmount, 0);
    const netCashFlow = cashInflow - cashOutflow;

    const accountsReceivable = customers.reduce((sum, c) => sum + c.balance, 0);
    const accountsPayable = payables.reduce(
      (sum, p) => sum + Math.max(0, p.totalAmount - p.paidAmount),
      0,
    );

    return {
      totalIncome,
      cogs,
      grossProfit,
      totalExpenses,
      netProfit,
      cashInflow,
      cashOutflow,
      netCashFlow,
      accountsReceivable,
      accountsPayable,
    };
  }, [sales, expenses, customers, payables]);

  // Daily Financial Summary rows
  const dailySummaries = useMemo(() => {
    const map = new Map<
      string,
      { date: string; orders: number; income: number; cogs: number; expenses: number }
    >();

    sales
      .filter((s) => s.status === 'completed')
      .forEach((s) => {
        const key = getKarachiDateKey(s.timestamp);
        const existing = map.get(key) ?? {
          date: key,
          orders: 0,
          income: 0,
          cogs: 0,
          expenses: 0,
        };
        const saleCogs = s.items.reduce((sum, i) => sum + i.purchasePrice * i.quantity, 0);
        existing.orders += 1;
        existing.income += s.grandTotal;
        existing.cogs += saleCogs;
        map.set(key, existing);
      });

    expenses.forEach((e) => {
      const existing = map.get(e.date) ?? {
        date: e.date,
        orders: 0,
        income: 0,
        cogs: 0,
        expenses: 0,
      };
      existing.expenses += e.amount;
      map.set(e.date, existing);
    });

    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [sales, expenses]);

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expTitle.trim() || !amt || amt <= 0) {
      addToast('error', 'Invalid expense', 'Provide an expense title and positive PKR amount.');
      return;
    }
    addExpense({
      title: expTitle.trim(),
      category: expCat,
      amount: amt,
      date: expDate,
      paymentMethod: expMethod,
      vendor: expVendor.trim() || undefined,
    });
    setExpTitle('');
    setExpAmount('');
    setExpVendor('');
    setExpModalOpen(false);
  };

  const handleAddPayable = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(supTotal);
    const paid = Math.max(0, Number(supPaid) || 0);
    if (!supName.trim() || !total || total <= 0) {
      addToast('error', 'Invalid payable', 'Enter supplier name and invoice total.');
      return;
    }
    addPayable({
      supplierName: supName.trim(),
      phone: formatPhonePK(supPhone),
      invoiceRef: supRef.trim() || `SUP-${Date.now().toString().slice(-4)}`,
      totalAmount: total,
      paidAmount: Math.min(paid, total),
      dueDate: supDue,
    });
    setSupName('');
    setSupRef('');
    setSupTotal('');
    setSupPaid('0');
    setPayModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Accounting &amp; Cash Flow
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Profit &amp; loss, daily financial summaries, expenses, receivables, and supplier dues
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
            {(
              [
                { id: 'summary', label: 'Daily Summaries' },
                { id: 'expenses', label: 'Expenses' },
                { id: 'ledger', label: 'Receivables & Payables' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Financial KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Income (Sales)</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatPKR(financials.totalIncome, settings.currencySymbol)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            COGS: {formatPKR(financials.cogs, settings.currencySymbol)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Gross Profit</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatPKR(financials.grossProfit, settings.currencySymbol)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Expenses: {formatPKR(financials.totalExpenses, settings.currencySymbol)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Net Profit</p>
          <p
            className={`mt-1.5 text-xl font-bold font-mono tabular-nums ${
              financials.netProfit >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatPKR(financials.netProfit, settings.currencySymbol)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Cash flow: {formatPKR(financials.netCashFlow, settings.currencySymbol)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Receivable / Payable</p>
          <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
            <span className="text-sm font-bold text-amber-700 dark:text-amber-400">
              AR: {formatPKR(financials.accountsReceivable, settings.currencySymbol)}
            </span>
          </div>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            AP (Suppliers): {formatPKR(financials.accountsPayable, settings.currencySymbol)}
          </p>
        </div>
      </div>

      {/* Tab Views */}
      {tab === 'summary' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Daily Financial Summaries (PKT)
            </h3>
            <span className="text-xs text-slate-500">{dailySummaries.length} active days</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400">
                  <th className="text-left font-medium px-5 py-3">Date</th>
                  <th className="text-right font-medium px-4 py-3">Orders</th>
                  <th className="text-right font-medium px-4 py-3">Gross Sales</th>
                  <th className="text-right font-medium px-4 py-3">COGS</th>
                  <th className="text-right font-medium px-4 py-3">Expenses</th>
                  <th className="text-right font-medium px-5 py-3">Daily Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {dailySummaries.map((row) => {
                  const net = row.income - row.cogs - row.expenses;
                  return (
                    <tr key={row.date}>
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {row.date}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {row.orders}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatPKR(row.income, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {formatPKR(row.cogs, settings.currencySymbol)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                        {formatPKR(row.expenses, settings.currencySymbol)}
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-mono font-bold tabular-nums ${
                          net >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {formatPKR(net, settings.currencySymbol)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'expenses' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Operating Expenses
              </h3>
              <p className="text-xs text-slate-500">
                Total recorded: {formatPKR(financials.totalExpenses, settings.currencySymbol)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExpModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Record Expense
            </button>
          </div>

          {expenses.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No expenses recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400">
                    <th className="text-left font-medium px-5 py-3">Date</th>
                    <th className="text-left font-medium px-4 py-3">Title &amp; Vendor</th>
                    <th className="text-left font-medium px-4 py-3">Category</th>
                    <th className="text-left font-medium px-4 py-3">Paid Via</th>
                    <th className="text-right font-medium px-4 py-3">Amount</th>
                    <th className="text-right font-medium px-5 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {expenses.map((exp) => (
                    <tr key={exp.id}>
                      <td className="px-5 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {exp.date}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {exp.title}
                        </div>
                        {exp.vendor && (
                          <div className="text-xs text-slate-400">{exp.vendor}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {exp.category}
                      </td>
                      <td className="px-4 py-3 text-xs capitalize text-slate-600 dark:text-slate-400">
                        {exp.paymentMethod}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
                        {formatPKR(exp.amount, settings.currencySymbol)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteExpId(exp.id)}
                          aria-label={`Delete ${exp.title}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'ledger' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Accounts Receivable (Customer Khata) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Accounts Receivable (Customer Khata)
              </h3>
              <p className="text-xs text-slate-500">
                Total pending: {formatPKR(financials.accountsReceivable, settings.currencySymbol)}
              </p>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {customers.filter((c) => c.balance > 0).length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  All customer Khata accounts are settled.
                </div>
              ) : (
                customers
                  .filter((c) => c.balance > 0)
                  .map((c) => (
                    <div
                      key={c.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {c.name}
                        </p>
                        <p className="text-xs font-mono text-slate-400">{c.phone}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                          {formatPKR(c.balance, settings.currencySymbol)}
                        </span>
                        <button
                          type="button"
                          onClick={() => recordCustomerPayment(c.id, c.balance, 'cash')}
                          className="px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 rounded-lg whitespace-nowrap"
                        >
                          Settle Cash
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>

          {/* Accounts Payable (Supplier Invoices) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Accounts Payable (Suppliers)
                </h3>
                <p className="text-xs text-slate-500">
                  Total due: {formatPKR(financials.accountsPayable, settings.currencySymbol)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Bill
              </button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {payables.map((p) => {
                const due = Math.max(0, p.totalAmount - p.paidAmount);
                return (
                  <div
                    key={p.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {p.supplierName}
                      </p>
                      <p className="text-xs text-slate-400 font-mono">
                        {p.invoiceRef} · Due {p.dueDate}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {due > 0 ? formatPKR(due, settings.currencySymbol) : 'Paid'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          of {formatPKR(p.totalAmount, settings.currencySymbol)}
                        </div>
                      </div>
                      {due > 0 && (
                        <button
                          type="button"
                          onClick={() => recordPayablePayment(p.id, due)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 rounded-lg whitespace-nowrap"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          Pay Full
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Add Expense Modal */}
      {expModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddExpense}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Record Business Expense
              </h3>
              <button
                type="button"
                onClick={() => setExpModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Expense Title *
              </label>
              <input
                type="text"
                required
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="e.g. Generator Diesel Refill"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={expCat}
                  onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Amount ({settings.currencySymbol}) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Payment Mode
                </label>
                <select
                  value={expMethod}
                  onChange={(e) =>
                    setExpMethod(e.target.value as Exclude<PaymentMethod, 'credit'>)
                  }
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  <option value="cash">Cash</option>
                  <option value="jazzcash">JazzCash</option>
                  <option value="easypaisa">Easypaisa</option>
                  <option value="card">Bank / Card</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Vendor / Payee (Optional)
              </label>
              <input
                type="text"
                value={expVendor}
                onChange={(e) => setExpVendor(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExpModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl"
              >
                Save Expense
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Payable Modal */}
      {payModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddPayable}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Add Supplier Payable Bill
              </h3>
              <button
                type="button"
                onClick={() => setPayModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Supplier Name *
              </label>
              <input
                type="text"
                required
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Phone (+92)
                </label>
                <input
                  type="tel"
                  value={supPhone}
                  onChange={(e) => setSupPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Supplier Invoice #
                </label>
                <input
                  type="text"
                  value={supRef}
                  onChange={(e) => setSupRef(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Total Bill ({settings.currencySymbol}) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={supTotal}
                  onChange={(e) => setSupTotal(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Advance Paid ({settings.currencySymbol})
                </label>
                <input
                  type="number"
                  min={0}
                  value={supPaid}
                  onChange={(e) => setSupPaid(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={supDue}
                onChange={(e) => setSupDue(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl"
              >
                Save Payable
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteExpId)}
        title="Delete expense record?"
        description="This removes the expense from your accounting ledger and updates net profit calculations."
        confirmLabel="Delete Expense"
        onConfirm={() => {
          if (deleteExpId) {
            deleteExpense(deleteExpId);
            setDeleteExpId(null);
          }
        }}
        onCancel={() => setDeleteExpId(null)}
      />
    </div>
  );
};
