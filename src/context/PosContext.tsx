import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_CUSTOMERS,
  INITIAL_EXPENSES,
  INITIAL_INVENTORY_MOVEMENTS,
  INITIAL_PAYABLES,
  INITIAL_PRODUCTS,
  INITIAL_SALES,
  INITIAL_SETTINGS,
} from '../data/seedData';
import {
  CartItem,
  Customer,
  DiscountType,
  Expense,
  InventoryMovement,
  InventoryMovementType,
  NavModule,
  Payable,
  PaymentMethod,
  Product,
  SaleTransaction,
  StoreSettings,
  ToastMessage,
} from '../types/pos';
import { generateId } from '../utils/formatters';

const STORAGE_KEY = 'dukaanpro_pos_state_v1';

interface PersistedState {
  products: Product[];
  customers: Customer[];
  sales: SaleTransaction[];
  movements: InventoryMovement[];
  expenses: Expense[];
  payables: Payable[];
  settings: StoreSettings;
  invoiceCounter: number;
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.products) && parsed.settings) {
        return {
          products: parsed.products,
          customers: Array.isArray(parsed.customers) ? parsed.customers : INITIAL_CUSTOMERS,
          sales: Array.isArray(parsed.sales) ? parsed.sales : INITIAL_SALES,
          movements: Array.isArray(parsed.movements) ? parsed.movements : INITIAL_INVENTORY_MOVEMENTS,
          expenses: Array.isArray(parsed.expenses) ? parsed.expenses : INITIAL_EXPENSES,
          payables: Array.isArray(parsed.payables) ? parsed.payables : INITIAL_PAYABLES,
          settings: { ...INITIAL_SETTINGS, ...parsed.settings },
          invoiceCounter: typeof parsed.invoiceCounter === 'number' ? parsed.invoiceCounter : 115,
        };
      }
    }
  } catch {
    // Fallback to initial seed data if storage is unavailable or corrupted
  }
  return {
    products: INITIAL_PRODUCTS,
    customers: INITIAL_CUSTOMERS,
    sales: INITIAL_SALES,
    movements: INITIAL_INVENTORY_MOVEMENTS,
    expenses: INITIAL_EXPENSES,
    payables: INITIAL_PAYABLES,
    settings: INITIAL_SETTINGS,
    invoiceCounter: 115,
  };
}

interface PosContextValue {
  activeModule: NavModule;
  setActiveModule: (mod: NavModule) => void;
  products: Product[];
  customers: Customer[];
  sales: SaleTransaction[];
  movements: InventoryMovement[];
  expenses: Expense[];
  payables: Payable[];
  settings: StoreSettings;
  cart: CartItem[];
  cartCustomerId: string;
  setCartCustomerId: (id: string) => void;
  discountType: DiscountType;
  setDiscountType: (type: DiscountType) => void;
  discountValue: number;
  setDiscountValue: (val: number) => void;
  applyTaxInCart: boolean;
  setApplyTaxInCart: (apply: boolean) => void;
  cartTotals: {
    subtotal: number;
    discountAmount: number;
    taxAmount: number;
    grandTotal: number;
    itemCount: number;
  };
  toasts: ToastMessage[];
  addToast: (type: ToastMessage['type'], title: string, description?: string) => void;
  removeToast: (id: string) => void;
  // Cart actions
  addToCart: (product: Product, qty?: number) => boolean;
  updateCartQuantity: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  completeSale: (params: {
    paymentMethod: PaymentMethod;
    amountTendered: number;
    paymentRef?: string;
  }) => SaleTransaction | null;
  // Product CRUD
  addProduct: (input: Omit<Product, 'id' | 'updatedAt'>) => Product;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  // Inventory
  adjustStock: (params: {
    productId: string;
    type: Extract<InventoryMovementType, 'in' | 'out' | 'adjustment'>;
    quantity: number;
    reason: string;
  }) => boolean;
  // Customers
  addCustomer: (input: Omit<Customer, 'id' | 'totalSpent' | 'visitCount' | 'createdAt'>) => Customer;
  updateCustomer: (id: string, updates: Partial<Customer>) => void;
  recordCustomerPayment: (customerId: string, amount: number, method: Exclude<PaymentMethod, 'credit'>) => void;
  // Sales & Refunds
  refundSale: (saleId: string, reason: string) => boolean;
  // Accounting
  addExpense: (input: Omit<Expense, 'id' | 'createdAt'>) => Expense;
  deleteExpense: (id: string) => void;
  addPayable: (input: Omit<Payable, 'id' | 'createdAt' | 'status'>) => Payable;
  recordPayablePayment: (payableId: string, amount: number) => void;
  // Settings & System
  updateSettings: (updates: Partial<StoreSettings>) => void;
  resetDemoData: () => void;
}

const PosContext = createContext<PosContextValue | undefined>(undefined);

export const PosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadPersistedState(), []);

  const [activeModule, setActiveModule] = useState<NavModule>('dashboard');
  const [products, setProducts] = useState<Product[]>(initial.products);
  const [customers, setCustomers] = useState<Customer[]>(initial.customers);
  const [sales, setSales] = useState<SaleTransaction[]>(initial.sales);
  const [movements, setMovements] = useState<InventoryMovement[]>(initial.movements);
  const [expenses, setExpenses] = useState<Expense[]>(initial.expenses);
  const [payables, setPayables] = useState<Payable[]>(initial.payables);
  const [settings, setSettings] = useState<StoreSettings>(initial.settings);
  const [invoiceCounter, setInvoiceCounter] = useState<number>(initial.invoiceCounter);

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartCustomerId, setCartCustomerId] = useState<string>('walk-in');
  const [discountType, setDiscountType] = useState<DiscountType>('fixed');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [applyTaxInCart, setApplyTaxInCart] = useState<boolean>(initial.settings.taxEnabled);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Persist to localStorage
  useEffect(() => {
    try {
      const stateToSave: PersistedState = {
        products,
        customers,
        sales,
        movements,
        expenses,
        payables,
        settings,
        invoiceCounter,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [products, customers, sales, movements, expenses, payables, settings, invoiceCounter]);

  // Apply theme & RTL direction cleanly
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.dir = settings.rtlLayout ? 'rtl' : 'ltr';
  }, [settings.theme, settings.rtlLayout]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [],
  );

  const cartTotals = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const rawDiscount =
      discountType === 'percentage'
        ? Math.round((subtotal * Math.min(Math.max(discountValue, 0), 100)) / 100)
        : Math.min(Math.max(discountValue, 0), subtotal);
    const discountedSubtotal = Math.max(0, subtotal - rawDiscount);
    const effectiveTaxRate = applyTaxInCart ? settings.taxRate : 0;
    const taxAmount = Math.round((discountedSubtotal * effectiveTaxRate) / 100);
    const grandTotal = discountedSubtotal + taxAmount;
    const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

    return {
      subtotal,
      discountAmount: rawDiscount,
      taxAmount,
      grandTotal,
      itemCount,
    };
  }, [cart, discountType, discountValue, applyTaxInCart, settings.taxRate]);

  const addToCart = useCallback(
    (product: Product, qty = 1): boolean => {
      if (product.stock <= 0) {
        addToast('error', 'Out of stock', `${product.name} currently has 0 units in stock.`);
        return false;
      }

      const existing = cart.find((c) => c.productId === product.id);
      const currentQty = existing ? existing.quantity : 0;
      if (currentQty + qty > product.stock) {
        addToast('error', 'Stock limit reached', `Only ${product.stock} ${product.unit} available for ${product.name}.`);
        return false;
      }

      setCart((prev) => {
        const found = prev.find((item) => item.productId === product.id);
        if (found) {
          return prev.map((item) =>
            item.productId === product.id ? { ...item, quantity: item.quantity + qty } : item,
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            urduName: product.urduName,
            sku: product.sku,
            unitPrice: product.sellingPrice,
            purchasePrice: product.purchasePrice,
            quantity: qty,
            unit: product.unit,
          },
        ];
      });
      return true;
    },
    [cart, addToast],
  );

  const updateCartQuantity = useCallback(
    (productId: string, qty: number) => {
      if (qty <= 0) {
        setCart((prev) => prev.filter((item) => item.productId !== productId));
        return;
      }
      const product = products.find((p) => p.id === productId);
      if (product && qty > product.stock) {
        addToast('error', 'Insufficient stock', `Maximum available stock is ${product.stock} ${product.unit}.`);
        return;
      }
      setCart((prev) =>
        prev.map((item) => (item.productId === productId ? { ...item, quantity: qty } : item)),
      );
    },
    [products, addToast],
  );

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setDiscountValue(0);
    setCartCustomerId('walk-in');
  }, []);

  const completeSale = useCallback(
    ({
      paymentMethod,
      amountTendered,
      paymentRef,
    }: {
      paymentMethod: PaymentMethod;
      amountTendered: number;
      paymentRef?: string;
    }): SaleTransaction | null => {
      if (cart.length === 0) {
        addToast('error', 'Cart is empty', 'Add at least one product before completing checkout.');
        return null;
      }

      if (paymentMethod === 'credit' && cartCustomerId === 'walk-in') {
        addToast('error', 'Customer required for Khata', 'Please select a registered customer for Credit (Khata) sales.');
        return null;
      }

      if (paymentMethod === 'cash' && amountTendered < cartTotals.grandTotal) {
        addToast('error', 'Insufficient cash tendered', 'Cash received cannot be less than the grand total.');
        return null;
      }

      const nowISO = new Date().toISOString();
      const invoiceNo = `INV-2026-${String(invoiceCounter).padStart(4, '0')}`;
      const selectedCustomer = customers.find((c) => c.id === cartCustomerId);

      const newSale: SaleTransaction = {
        id: generateId('sale'),
        invoiceNo,
        timestamp: nowISO,
        items: cart.map((item) => ({ ...item })),
        subtotal: cartTotals.subtotal,
        discountType,
        discountValue,
        discountAmount: cartTotals.discountAmount,
        taxRate: applyTaxInCart ? settings.taxRate : 0,
        taxAmount: cartTotals.taxAmount,
        grandTotal: cartTotals.grandTotal,
        paymentMethod,
        amountTendered: paymentMethod === 'credit' ? 0 : amountTendered,
        changeGiven:
          paymentMethod === 'cash' ? Math.max(0, amountTendered - cartTotals.grandTotal) : 0,
        paymentRef: paymentRef?.trim() || undefined,
        customerId: selectedCustomer?.id,
        customerName: selectedCustomer ? selectedCustomer.name : 'Walk-in Customer',
        cashierName: settings.cashierName,
        status: 'completed',
      };

      // Deduct stock and create inventory movements
      const newMovements: InventoryMovement[] = [];
      setProducts((prevProducts) =>
        prevProducts.map((prod) => {
          const soldItem = cart.find((c) => c.productId === prod.id);
          if (!soldItem) return prod;
          const nextStock = Math.max(0, prod.stock - soldItem.quantity);
          newMovements.push({
            id: generateId('mov'),
            productId: prod.id,
            productName: prod.name,
            sku: prod.sku,
            type: 'sale',
            quantityChange: -soldItem.quantity,
            previousStock: prod.stock,
            newStock: nextStock,
            reason: `Sale ${invoiceNo}`,
            timestamp: nowISO,
            performedBy: settings.cashierName,
          });
          return { ...prod, stock: nextStock, updatedAt: nowISO };
        }),
      );

      setMovements((prev) => [...newMovements, ...prev]);

      // Update customer stats / khata balance
      if (selectedCustomer) {
        setCustomers((prev) =>
          prev.map((c) => {
            if (c.id !== selectedCustomer.id) return c;
            return {
              ...c,
              totalSpent: c.totalSpent + cartTotals.grandTotal,
              visitCount: c.visitCount + 1,
              balance:
                paymentMethod === 'credit'
                  ? c.balance + cartTotals.grandTotal
                  : c.balance,
              lastPurchaseAt: nowISO,
            };
          }),
        );
      }

      setSales((prev) => [newSale, ...prev]);
      setInvoiceCounter((prev) => prev + 1);
      setCart([]);
      setDiscountValue(0);
      setCartCustomerId('walk-in');

      addToast('success', `Sale completed · ${invoiceNo}`, `Grand total: ${settings.currencySymbol} ${cartTotals.grandTotal.toLocaleString('en-PK')}`);
      return newSale;
    },
    [
      cart,
      cartCustomerId,
      cartTotals,
      customers,
      discountType,
      discountValue,
      applyTaxInCart,
      settings.taxRate,
      settings.cashierName,
      settings.currencySymbol,
      invoiceCounter,
      addToast,
    ],
  );

  const addProduct = useCallback(
    (input: Omit<Product, 'id' | 'updatedAt'>): Product => {
      const nowISO = new Date().toISOString();
      const newProd: Product = {
        ...input,
        id: generateId('prod'),
        updatedAt: nowISO,
      };
      setProducts((prev) => [newProd, ...prev]);
      if (newProd.stock > 0) {
        setMovements((prev) => [
          {
            id: generateId('mov'),
            productId: newProd.id,
            productName: newProd.name,
            sku: newProd.sku,
            type: 'in',
            quantityChange: newProd.stock,
            previousStock: 0,
            newStock: newProd.stock,
            reason: 'Initial opening stock',
            timestamp: nowISO,
            performedBy: settings.cashierName,
          },
          ...prev,
        ]);
      }
      addToast('success', 'Product added', `${newProd.name} (${newProd.sku})`);
      return newProd;
    },
    [settings.cashierName, addToast],
  );

  const updateProduct = useCallback(
    (id: string, updates: Partial<Product>) => {
      const nowISO = new Date().toISOString();
      const existing = products.find((p) => p.id === id);
      if (
        existing &&
        typeof updates.stock === 'number' &&
        updates.stock !== existing.stock
      ) {
        const delta = updates.stock - existing.stock;
        setMovements((prev) => [
          {
            id: generateId('mov'),
            productId: existing.id,
            productName: updates.name ?? existing.name,
            sku: updates.sku ?? existing.sku,
            type: 'adjustment',
            quantityChange: delta,
            previousStock: existing.stock,
            newStock: updates.stock as number,
            reason: 'Updated in Product Catalog',
            timestamp: nowISO,
            performedBy: settings.cashierName,
          },
          ...prev,
        ]);
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...updates, updatedAt: nowISO } : p)),
      );
      addToast('success', 'Product updated', updates.name ? `${updates.name} saved.` : undefined);
    },
    [products, settings.cashierName, addToast],
  );

  const deleteProduct = useCallback(
    (id: string) => {
      const prod = products.find((p) => p.id === id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      setCart((prev) => prev.filter((c) => c.productId !== id));
      addToast('info', 'Product deleted', prod ? `${prod.name} removed from catalog.` : undefined);
    },
    [products, addToast],
  );

  const adjustStock = useCallback(
    ({
      productId,
      type,
      quantity,
      reason,
    }: {
      productId: string;
      type: Extract<InventoryMovementType, 'in' | 'out' | 'adjustment'>;
      quantity: number;
      reason: string;
    }): boolean => {
      const product = products.find((p) => p.id === productId);
      if (!product) return false;

      if (quantity < 0) {
        addToast('error', 'Invalid quantity', 'Quantity must be zero or positive.');
        return false;
      }

      let newStock = product.stock;
      let delta = 0;

      if (type === 'in') {
        delta = quantity;
        newStock = product.stock + quantity;
      } else if (type === 'out') {
        if (quantity > product.stock) {
          addToast('error', 'Insufficient stock', `Cannot remove ${quantity} units when only ${product.stock} exist.`);
          return false;
        }
        delta = -quantity;
        newStock = product.stock - quantity;
      } else {
        // Direct stock count correction
        delta = quantity - product.stock;
        newStock = quantity;
      }

      const nowISO = new Date().toISOString();
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, stock: newStock, updatedAt: nowISO } : p)),
      );
      setMovements((prev) => [
        {
          id: generateId('mov'),
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          type,
          quantityChange: delta,
          previousStock: product.stock,
          newStock,
          reason: reason.trim() || 'Manual inventory update',
          timestamp: nowISO,
          performedBy: settings.cashierName,
        },
        ...prev,
      ]);

      addToast('success', 'Stock updated', `${product.name}: ${product.stock} → ${newStock} ${product.unit}`);
      return true;
    },
    [products, settings.cashierName, addToast],
  );

  const addCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'totalSpent' | 'visitCount' | 'createdAt'>): Customer => {
      const nowISO = new Date().toISOString();
      const newCust: Customer = {
        ...input,
        id: generateId('cust'),
        totalSpent: 0,
        visitCount: 0,
        createdAt: nowISO,
      };
      setCustomers((prev) => [newCust, ...prev]);
      addToast('success', 'Customer added', `${newCust.name} (${newCust.phone})`);
      return newCust;
    },
    [addToast],
  );

  const updateCustomer = useCallback(
    (id: string, updates: Partial<Customer>) => {
      setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
      addToast('success', 'Customer updated');
    },
    [addToast],
  );

  const recordCustomerPayment = useCallback(
    (customerId: string, amount: number, method: Exclude<PaymentMethod, 'credit'>) => {
      const cust = customers.find((c) => c.id === customerId);
      if (!cust || amount <= 0) return;
      const applied = Math.min(amount, cust.balance);
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === customerId ? { ...c, balance: Math.max(0, c.balance - applied) } : c,
        ),
      );
      addToast(
        'success',
        'Khata payment received',
        `Received ${settings.currencySymbol} ${applied.toLocaleString('en-PK')} from ${cust.name} via ${method.toUpperCase()}.`,
      );
    },
    [customers, settings.currencySymbol, addToast],
  );

  const refundSale = useCallback(
    (saleId: string, reason: string): boolean => {
      const target = sales.find((s) => s.id === saleId);
      if (!target || target.status === 'refunded') {
        addToast('error', 'Cannot refund', 'Transaction is already refunded or not found.');
        return false;
      }

      const nowISO = new Date().toISOString();
      const restoredMovements: InventoryMovement[] = [];

      setProducts((prevProducts) =>
        prevProducts.map((prod) => {
          const item = target.items.find((i) => i.productId === prod.id);
          if (!item) return prod;
          const nextStock = prod.stock + item.quantity;
          restoredMovements.push({
            id: generateId('mov'),
            productId: prod.id,
            productName: prod.name,
            sku: prod.sku,
            type: 'refund',
            quantityChange: item.quantity,
            previousStock: prod.stock,
            newStock: nextStock,
            reason: `Refund ${target.invoiceNo}: ${reason || 'Customer return'}`,
            timestamp: nowISO,
            performedBy: settings.cashierName,
          });
          return { ...prod, stock: nextStock, updatedAt: nowISO };
        }),
      );

      setMovements((prev) => [...restoredMovements, ...prev]);

      if (target.customerId) {
        setCustomers((prev) =>
          prev.map((c) => {
            if (c.id !== target.customerId) return c;
            return {
              ...c,
              totalSpent: Math.max(0, c.totalSpent - target.grandTotal),
              balance:
                target.paymentMethod === 'credit'
                  ? Math.max(0, c.balance - target.grandTotal)
                  : c.balance,
            };
          }),
        );
      }

      setSales((prev) =>
        prev.map((s) =>
          s.id === saleId
            ? {
                ...s,
                status: 'refunded',
                refundReason: reason.trim() || 'Customer return',
                refundedAt: nowISO,
              }
            : s,
        ),
      );

      addToast('info', `Invoice ${target.invoiceNo} refunded`, 'Stock quantities have been restored.');
      return true;
    },
    [sales, settings.cashierName, addToast],
  );

  const addExpense = useCallback(
    (input: Omit<Expense, 'id' | 'createdAt'>): Expense => {
      const newExp: Expense = {
        ...input,
        id: generateId('exp'),
        createdAt: new Date().toISOString(),
      };
      setExpenses((prev) => [newExp, ...prev]);
      addToast('success', 'Expense recorded', `${newExp.title}`);
      return newExp;
    },
    [addToast],
  );

  const deleteExpense = useCallback(
    (id: string) => {
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      addToast('info', 'Expense deleted');
    },
    [addToast],
  );

  const addPayable = useCallback(
    (input: Omit<Payable, 'id' | 'createdAt' | 'status'>): Payable => {
      const status: Payable['status'] =
        input.paidAmount >= input.totalAmount
          ? 'paid'
          : input.paidAmount > 0
            ? 'partial'
            : 'pending';
      const newPayable: Payable = {
        ...input,
        id: generateId('pay'),
        status,
        createdAt: new Date().toISOString(),
      };
      setPayables((prev) => [newPayable, ...prev]);
      addToast('success', 'Supplier payable added', `${newPayable.supplierName}`);
      return newPayable;
    },
    [addToast],
  );

  const recordPayablePayment = useCallback(
    (payableId: string, amount: number) => {
      if (amount <= 0) return;
      setPayables((prev) =>
        prev.map((p) => {
          if (p.id !== payableId) return p;
          const nextPaid = Math.min(p.totalAmount, p.paidAmount + amount);
          const status: Payable['status'] =
            nextPaid >= p.totalAmount ? 'paid' : nextPaid > 0 ? 'partial' : 'pending';
          return { ...p, paidAmount: nextPaid, status };
        }),
      );
      addToast('success', 'Supplier payment recorded');
    },
    [addToast],
  );

  const updateSettings = useCallback(
    (updates: Partial<StoreSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...updates };
        if (typeof updates.taxEnabled === 'boolean') {
          setApplyTaxInCart(updates.taxEnabled);
        }
        return next;
      });
      addToast('success', 'Settings saved');
    },
    [addToast],
  );

  const resetDemoData = useCallback(() => {
    setProducts(INITIAL_PRODUCTS);
    setCustomers(INITIAL_CUSTOMERS);
    setSales(INITIAL_SALES);
    setMovements(INITIAL_INVENTORY_MOVEMENTS);
    setExpenses(INITIAL_EXPENSES);
    setPayables(INITIAL_PAYABLES);
    setSettings(INITIAL_SETTINGS);
    setInvoiceCounter(115);
    setCart([]);
    setDiscountValue(0);
    setCartCustomerId('walk-in');
    setApplyTaxInCart(INITIAL_SETTINGS.taxEnabled);
    localStorage.removeItem(STORAGE_KEY);
    addToast('info', 'Demo data restored', 'All products, sales, customers, and accounts reset.');
  }, [addToast]);

  const value: PosContextValue = {
    activeModule,
    setActiveModule,
    products,
    customers,
    sales,
    movements,
    expenses,
    payables,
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
    toasts,
    addToast,
    removeToast,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    completeSale,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    addCustomer,
    updateCustomer,
    recordCustomerPayment,
    refundSale,
    addExpense,
    deleteExpense,
    addPayable,
    recordPayablePayment,
    updateSettings,
    resetDemoData,
  };

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
};

export function usePos(): PosContextValue {
  const ctx = useContext(PosContext);
  if (!ctx) {
    throw new Error('usePos must be used within a PosProvider');
  }
  return ctx;
}
