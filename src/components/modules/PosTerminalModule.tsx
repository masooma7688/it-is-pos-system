import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  BookOpen,
  CreditCard,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Smartphone,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { PRODUCT_CATEGORIES } from '../../data/seedData';
import { PaymentMethod, SaleTransaction } from '../../types/pos';
import { formatPhonePK, formatPKR, isValidPakistaniPhone } from '../../utils/formatters';
import { ConfirmModal } from '../ui/ConfirmModal';
import { ProductThumbnail } from '../ui/ProductThumbnail';
import { ReceiptModal } from '../ui/ReceiptModal';

export const PosTerminalModule: React.FC = () => {
  const {
    products,
    customers,
    settings,
    cart,
    cartCustomerId,
    setCartCustomerId,
    discountType,
    setDiscountType,
    discountValue,
    setDiscountValue,
    applyTaxInCart,
    setApplyTaxInCart,
    cartTotals,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    completeSale,
    addCustomer,
    addToast,
  } = usePos();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashTenderedStr, setCashTenderedStr] = useState<string>('');
  const [paymentRef, setPaymentRef] = useState<string>('');
  const [completedReceipt, setCompletedReceipt] = useState<SaleTransaction | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  // Quick Add Customer Modal
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('+92 3');
  const [newCustCity, setNewCustCity] = useState(settings.city || 'Lahore');

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcuts: F2 or '/' focuses search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (e.key === 'F2' || (e.key === '/' && !isInput)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Keep cash tendered synced when cart grand total changes if user hasn't typed a higher amount
  useEffect(() => {
    if (cart.length === 0) {
      setCashTenderedStr('');
    }
  }, [cart.length]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.urduName && p.urduName.includes(searchQuery.trim())) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, selectedCategory]);

  // Barcode scan / Enter quick add
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const exactMatch = products.find(
        (p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q,
      );
      if (exactMatch) {
        e.preventDefault();
        const added = addToCart(exactMatch, 1);
        if (added) {
          setSearchQuery('');
        }
      } else if (filteredProducts.length === 1) {
        e.preventDefault();
        const added = addToCart(filteredProducts[0], 1);
        if (added) {
          setSearchQuery('');
        }
      }
    }
  };

  const cashTendered = Number(cashTenderedStr) || 0;
  const effectiveCashPaid =
    paymentMethod === 'cash'
      ? cashTenderedStr.trim() === ''
        ? cartTotals.grandTotal
        : cashTendered
      : cartTotals.grandTotal;
  const changeDue =
    paymentMethod === 'cash' ? Math.max(0, effectiveCashPaid - cartTotals.grandTotal) : 0;

  const handleCheckout = () => {
    if (cart.length === 0) {
      addToast('error', 'Cart is empty', 'Select products from the grid to start a sale.');
      return;
    }

    if (paymentMethod === 'cash' && effectiveCashPaid < cartTotals.grandTotal) {
      addToast(
        'error',
        'Insufficient cash received',
        `Customer owes ${formatPKR(cartTotals.grandTotal, settings.currencySymbol)}.`,
      );
      return;
    }

    if (
      (paymentMethod === 'jazzcash' || paymentMethod === 'easypaisa') &&
      !paymentRef.trim()
    ) {
      addToast(
        'error',
        'Wallet reference required',
        `Enter ${paymentMethod === 'jazzcash' ? 'JazzCash' : 'Easypaisa'} TID or mobile number.`,
      );
      return;
    }

    const sale = completeSale({
      paymentMethod,
      amountTendered: paymentMethod === 'credit' ? 0 : effectiveCashPaid,
      paymentRef: paymentRef.trim() || undefined,
    });

    if (sale) {
      setCompletedReceipt(sale);
      setCashTenderedStr('');
      setPaymentRef('');
      setPaymentMethod('cash');
    }
  };

  const handleQuickAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) {
      addToast('error', 'Name required', 'Enter customer full name.');
      return;
    }
    if (!isValidPakistaniPhone(newCustPhone)) {
      addToast('error', 'Invalid +92 phone', 'Use Pakistani mobile format e.g. +92 300 1234567.');
      return;
    }
    const created = addCustomer({
      name: newCustName.trim(),
      phone: formatPhonePK(newCustPhone),
      city: newCustCity.trim() || settings.city,
      balance: 0,
    });
    setCartCustomerId(created.id);
    setNewCustName('');
    setNewCustPhone('+92 3');
    setQuickCustOpen(false);
  };

  const paymentOptions: {
    id: PaymentMethod;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'cash', label: 'Cash', Icon: Banknote },
    { id: 'jazzcash', label: 'JazzCash', Icon: Smartphone },
    { id: 'easypaisa', label: 'Easypaisa', Icon: Smartphone },
    { id: 'card', label: 'Card', Icon: CreditCard },
    { id: 'credit', label: 'Khata', Icon: BookOpen },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT: Product Browser */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-4">
        {/* Search & Barcode Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search product name, Urdu name, SKU, or scan barcode (Press F2)..."
              className="w-full pl-10 pr-24 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-2 py-1"
              >
                Clear
              </button>
            )}
          </div>

          {/* Category Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {['All', ...PRODUCT_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No matching products found
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Try clearing your search or switching category filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredProducts.map((product) => {
              const inCartItem = cart.find((c) => c.productId === product.id);
              const outOfStock = product.stock <= 0;
              const lowStock = product.stock > 0 && product.stock <= product.minStock;

              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product, 1)}
                  className={`group text-left bg-white dark:bg-slate-900 border rounded-xl overflow-hidden transition-all duration-150 flex flex-col justify-between ${
                    outOfStock
                      ? 'border-slate-200 dark:border-slate-800 opacity-60 cursor-not-allowed'
                      : inCartItem
                        ? 'border-emerald-600 ring-1 ring-emerald-600/30 hover:shadow-md'
                        : 'border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:shadow-sm'
                  }`}
                >
                  <div>
                    <div className="relative aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <ProductThumbnail
                        name={product.name}
                        category={product.category}
                        imageUrl={product.imageUrl}
                        className="w-full h-full group-hover:scale-[1.03] transition-transform duration-200"
                      />
                      {inCartItem && (
                        <span className="absolute top-2 right-2 bg-emerald-700 text-white font-mono text-xs font-bold px-2 py-0.5 rounded-md shadow-xs">
                          ×{inCartItem.quantity}
                        </span>
                      )}
                    </div>

                    <div className="p-3 pb-2">
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                        {product.sku}
                      </p>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 mt-0.5">
                        {product.name}
                      </h4>
                      {settings.bilingualLabels && product.urduName && (
                        <p className="font-urdu text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {product.urduName}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-3 pb-3 pt-1 flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatPKR(product.sellingPrice, settings.currencySymbol)}
                    </span>
                    <span
                      className={`text-[11px] font-medium tabular-nums ${
                        outOfStock
                          ? 'text-red-600 dark:text-red-400'
                          : lowStock
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {outOfStock ? 'Out of stock' : `${product.stock} ${product.unit}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* RIGHT: Active Cart & Checkout */}
      <div className="lg:col-span-5 xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col lg:sticky lg:top-20">
        {/* Cart Header */}
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Current Order ({cartTotals.itemCount} {cartTotals.itemCount === 1 ? 'item' : 'items'})
            </h3>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="text-xs font-medium text-red-600 hover:text-red-700 dark:text-red-400 px-2 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
            >
              Clear Cart
            </button>
          )}
        </div>

        {/* Customer Selector */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <select
            aria-label="Select customer"
            value={cartCustomerId}
            onChange={(e) => setCartCustomerId(e.target.value)}
            className="flex-1 min-w-0 px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <option value="walk-in">Walk-in Customer (Cash Counter)</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.phone}
                {c.balance > 0 ? ` (Due: Rs. ${c.balance.toLocaleString('en-PK')})` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setQuickCustOpen(true)}
            title="Quick add customer"
            aria-label="Quick add customer"
            className="p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg transition-colors shrink-0"
          >
            <UserPlus className="w-4 h-4" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 px-4">
          {cart.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Cart is empty
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Click any product or scan a barcode to add items.
              </p>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.productId} className="py-3 flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {item.name}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {formatPKR(item.unitPrice, settings.currencySymbol)} / {item.unit}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                    aria-label={`Decrease quantity of ${item.name}`}
                    className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                    aria-label={`Increase quantity of ${item.name}`}
                    className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="w-20 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100 shrink-0">
                  {formatPKR(item.unitPrice * item.quantity, settings.currencySymbol)}
                </div>

                <button
                  type="button"
                  onClick={() => removeFromCart(item.productId)}
                  aria-label={`Remove ${item.name}`}
                  className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Discount, Tax & Totals */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-900/50">
          {/* Discount Input */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Discount
            </span>
            <div className="flex items-center gap-1.5">
              <div className="flex rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 text-xs">
                <button
                  type="button"
                  onClick={() => setDiscountType('fixed')}
                  className={`px-2 py-1 font-medium ${
                    discountType === 'fixed'
                      ? 'bg-slate-900 text-white dark:bg-slate-700'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {settings.currencySymbol}
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountType('percentage')}
                  className={`px-2 py-1 font-medium ${
                    discountType === 'percentage'
                      ? 'bg-slate-900 text-white dark:bg-slate-700'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  %
                </button>
              </div>
              <input
                type="number"
                min={0}
                max={discountType === 'percentage' ? 100 : cartTotals.subtotal}
                value={discountValue === 0 ? '' : discountValue}
                onChange={(e) => setDiscountValue(Math.max(0, Number(e.target.value) || 0))}
                placeholder="0"
                aria-label="Discount value"
                className="w-20 px-2.5 py-1 text-right text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {/* Tax Toggle */}
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={applyTaxInCart}
                onChange={(e) => setApplyTaxInCart(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              Apply GST / Sales Tax ({settings.taxRate}%)
            </label>
            <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {formatPKR(cartTotals.taxAmount, settings.currencySymbol)}
            </span>
          </div>

          {/* Summary lines */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1 text-xs">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">
                {formatPKR(cartTotals.subtotal, settings.currencySymbol)}
              </span>
            </div>
            {cartTotals.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span>Discount</span>
                <span className="font-mono tabular-nums">
                  -{formatPKR(cartTotals.discountAmount, settings.currencySymbol)}
                </span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-1.5 text-base font-bold text-slate-900 dark:text-slate-100">
              <span>Grand Total</span>
              <span className="font-mono text-lg tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatPKR(cartTotals.grandTotal, settings.currencySymbol)}
              </span>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="pt-1">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Payment Method
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {paymentOptions.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-[11px] font-semibold transition-colors ${
                    paymentMethod === id
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate max-w-full">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Payment Channel Inputs */}
          {paymentMethod === 'cash' && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Cash Tendered
                </label>
                <input
                  type="number"
                  min={0}
                  value={cashTenderedStr}
                  onChange={(e) => setCashTenderedStr(e.target.value)}
                  placeholder={String(cartTotals.grandTotal)}
                  className="w-32 px-2.5 py-1.5 text-right text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCashTenderedStr(String(cartTotals.grandTotal))}
                  className="px-2 py-1 text-[11px] font-medium bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-md"
                >
                  Exact
                </button>
                {[500, 1000, 2000, 5000].map((bill) => (
                  <button
                    key={bill}
                    type="button"
                    onClick={() => setCashTenderedStr(String(bill))}
                    className="px-2 py-1 text-[11px] font-mono bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-md"
                  >
                    {bill.toLocaleString('en-PK')}
                  </button>
                ))}
              </div>
              {cart.length > 0 && (
                <div className="flex justify-between text-xs pt-0.5">
                  <span className="text-slate-600 dark:text-slate-400">Change to Return</span>
                  <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatPKR(changeDue, settings.currencySymbol)}
                  </span>
                </div>
              )}
            </div>
          )}

          {(paymentMethod === 'jazzcash' || paymentMethod === 'easypaisa') && (
            <div className="pt-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {paymentMethod === 'jazzcash' ? 'JazzCash' : 'Easypaisa'} TID / Mobile Account
              </label>
              <input
                type="text"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="e.g. TID-98241077 or 0300-1234567"
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          )}

          {paymentMethod === 'card' && (
            <div className="pt-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Card Reference / Last 4 Digits (Optional)
              </label>
              <input
                type="text"
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="e.g. VISA-4821"
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          )}

          {paymentMethod === 'credit' && (
            <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 rounded-lg">
              {cartCustomerId === 'walk-in'
                ? 'Select a registered customer above to record a Khata (credit) sale.'
                : 'Full invoice amount will be added to the selected customer’s Khata balance.'}
            </p>
          )}

          {/* Checkout CTA */}
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleCheckout}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-sm transition-all"
          >
            Complete Sale &amp; Print Receipt
          </button>
        </div>
      </div>

      {/* Quick Add Customer Modal */}
      {quickCustOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleQuickAddCustomer}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Add Customer Account
              </h3>
              <button
                type="button"
                onClick={() => setQuickCustOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                placeholder="e.g. Kamran Akmal"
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
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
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
                value={newCustCity}
                onChange={(e) => setNewCustCity(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuickCustOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl"
              >
                Save &amp; Select
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear current cart?"
        description="All items and discount settings in the active POS cart will be removed."
        confirmLabel="Clear Cart"
        variant="warning"
        onConfirm={() => {
          clearCart();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />

      <ReceiptModal
        sale={completedReceipt}
        onClose={() => setCompletedReceipt(null)}
      />
    </div>
  );
};
