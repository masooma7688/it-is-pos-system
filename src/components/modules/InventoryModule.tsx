import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, RefreshCw, Search, X } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { InventoryMovementType, Product } from '../../types/pos';
import { formatDatePK, formatNumberPK, formatPKR } from '../../utils/formatters';

export const InventoryModule: React.FC = () => {
  const { products, movements, settings, adjustStock } = usePos();

  const [tab, setTab] = useState<'stock' | 'history'>('stock');
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [historyFilter, setHistoryFilter] = useState<'all' | InventoryMovementType>('all');

  // Stock Adjustment Modal
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustType, setAdjustType] = useState<'in' | 'out' | 'adjustment'>('in');
  const [adjustQty, setAdjustQty] = useState('10');
  const [adjustReason, setAdjustReason] = useState('');

  const summary = useMemo(() => {
    const totalUnits = products.reduce((s, p) => s + p.stock, 0);
    const costValue = products.reduce((s, p) => s + p.stock * p.purchasePrice, 0);
    const retailValue = products.reduce((s, p) => s + p.stock * p.sellingPrice, 0);
    const lowCount = products.filter((p) => p.stock > 0 && p.stock <= p.minStock).length;
    const outCount = products.filter((p) => p.stock <= 0).length;
    return { totalUnits, costValue, retailValue, lowCount, outCount };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (stockFilter === 'low' && (p.stock <= 0 || p.stock > p.minStock)) return false;
      if (stockFilter === 'out' && p.stock > 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, stockFilter]);

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((m) => {
      if (historyFilter !== 'all' && m.type !== historyFilter) return false;
      if (!q) return true;
      return (
        m.productName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.reason.toLowerCase().includes(q)
      );
    });
  }, [movements, historyFilter, search]);

  const openAdjustModal = (product: Product, defaultType: 'in' | 'out' | 'adjustment' = 'in') => {
    setAdjustTarget(product);
    setAdjustType(defaultType);
    setAdjustQty(defaultType === 'adjustment' ? String(product.stock) : '10');
    setAdjustReason(
      defaultType === 'in'
        ? 'Supplier restock delivery'
        : defaultType === 'out'
          ? 'Damaged / expired write-off'
          : 'Physical stock count audit',
    );
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const ok = adjustStock({
      productId: adjustTarget.id,
      type: adjustType,
      quantity: Number(adjustQty) || 0,
      reason: adjustReason,
    });
    if (ok) {
      setAdjustTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Inventory &amp; Stock Control
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track live stock levels, restock deliveries, write-offs, and full audit history
          </p>
        </div>

        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
          <button
            type="button"
            onClick={() => setTab('stock')}
            className={`px-3.5 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
              tab === 'stock'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Stock Levels
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3.5 py-2 rounded-lg font-semibold transition-colors whitespace-nowrap ${
              tab === 'history'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Movement History ({movements.length})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Stock Valuation (Cost)</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatPKR(summary.costValue, settings.currencySymbol)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {formatNumberPK(summary.totalUnits)} total units across {products.length} SKUs
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Potential Retail Value</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatPKR(summary.retailValue, settings.currencySymbol)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Est. margin: {formatPKR(summary.retailValue - summary.costValue, settings.currencySymbol)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Low-Stock Warnings</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {summary.lowCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            At or below min threshold
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Out of Stock</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {summary.outCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Needs immediate restock
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === 'stock'
                ? 'Filter inventory by product or SKU...'
                : 'Search movement logs by product, SKU, or reason...'
            }
            className="w-full pl-10 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
          />
        </div>

        {tab === 'stock' ? (
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
            {(
              [
                { id: 'all', label: 'All Items' },
                { id: 'low', label: 'Low Stock' },
                { id: 'out', label: 'Out of Stock' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStockFilter(f.id)}
                className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
                  stockFilter === f.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        ) : (
          <select
            aria-label="Filter movement type"
            value={historyFilter}
            onChange={(e) => setHistoryFilter(e.target.value as 'all' | InventoryMovementType)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
          >
            <option value="all">All Movements</option>
            <option value="in">Stock In (Restock)</option>
            <option value="out">Stock Out (Write-off)</option>
            <option value="sale">POS Sales</option>
            <option value="refund">Customer Refunds</option>
            <option value="adjustment">Audit Corrections</option>
          </select>
        )}
      </div>

      {/* Table Content */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {tab === 'stock' ? (
          filteredProducts.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No inventory items match this filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400">
                    <th className="text-left font-medium px-5 py-3">Product</th>
                    <th className="text-left font-medium px-4 py-3">Supplier</th>
                    <th className="text-right font-medium px-4 py-3">Current Stock</th>
                    <th className="text-right font-medium px-4 py-3">Min Threshold</th>
                    <th className="text-right font-medium px-4 py-3">Stock Value</th>
                    <th className="text-right font-medium px-5 py-3">Quick Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredProducts.map((p) => {
                    const isOut = p.stock <= 0;
                    const isLow = p.stock > 0 && p.stock <= p.minStock;
                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        <td className="px-5 py-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {p.name}
                          </div>
                          <div className="text-xs font-mono text-slate-400">
                            {p.sku} · {p.category}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          {p.supplier || 'Local Wholesale'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <span
                            className={`font-bold ${
                              isOut
                                ? 'text-red-600 dark:text-red-400'
                                : isLow
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {p.stock} {p.unit}
                          </span>
                          <div className="text-[11px] text-slate-400">
                            {isOut ? 'Out of stock' : isLow ? 'Low stock' : 'Healthy'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-500">
                          {p.minStock} {p.unit}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                          {formatPKR(p.stock * p.purchasePrice, settings.currencySymbol)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openAdjustModal(p, 'in')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg whitespace-nowrap"
                            >
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                              Stock In
                            </button>
                            <button
                              type="button"
                              onClick={() => openAdjustModal(p, 'out')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg whitespace-nowrap"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              Out
                            </button>
                            <button
                              type="button"
                              onClick={() => openAdjustModal(p, 'adjustment')}
                              title="Audit stock count"
                              className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : filteredMovements.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No stock movement records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400">
                  <th className="text-left font-medium px-5 py-3">Date &amp; Time</th>
                  <th className="text-left font-medium px-4 py-3">Product</th>
                  <th className="text-left font-medium px-4 py-3">Type</th>
                  <th className="text-right font-medium px-4 py-3">Change</th>
                  <th className="text-right font-medium px-4 py-3">Before → After</th>
                  <th className="text-left font-medium px-5 py-3">Reason &amp; User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredMovements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatDatePK(m.timestamp)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {m.productName}
                      </div>
                      <div className="text-xs font-mono text-slate-400">{m.sku}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold capitalize text-slate-700 dark:text-slate-300">
                      {m.type === 'in'
                        ? 'Stock In'
                        : m.type === 'out'
                          ? 'Stock Out'
                          : m.type}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${
                        m.quantityChange >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {m.quantityChange >= 0 ? `+${m.quantityChange}` : m.quantityChange}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      {m.previousStock} → {m.newStock}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-400">
                      <div className="text-slate-800 dark:text-slate-200">{m.reason}</div>
                      <div className="text-slate-400">By {m.performedBy}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stock Adjustment Modal */}
      {adjustTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAdjustSubmit}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Adjust Stock · {adjustTarget.sku}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {adjustTarget.name} (Current: {adjustTarget.stock} {adjustTarget.unit})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'in', label: 'Stock In (+)' },
                  { id: 'out', label: 'Stock Out (-)' },
                  { id: 'adjustment', label: 'Set Exact' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAdjustType(opt.id)}
                  className={`py-2 px-2 text-xs font-semibold rounded-xl border transition-colors ${
                    adjustType === opt.id
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {adjustType === 'adjustment'
                  ? `New Physical Count (${adjustTarget.unit})`
                  : `Quantity (${adjustTarget.unit})`}
              </label>
              <input
                type="number"
                required
                min={adjustType === 'adjustment' ? 0 : 1}
                value={adjustQty}
                onChange={(e) => setAdjustQty(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Reason / Reference Note *
              </label>
              <input
                type="text"
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="e.g. Supplier invoice #402"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl"
              >
                Confirm Stock Update
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
