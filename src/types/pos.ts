export type NavModule =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'inventory'
  | 'customers'
  | 'sales'
  | 'accounting'
  | 'reports'
  | 'settings';

export type PaymentMethod = 'cash' | 'jazzcash' | 'easypaisa' | 'card' | 'credit';

export type SaleStatus = 'completed' | 'refunded';

export type DiscountType = 'percentage' | 'fixed';

export type UserRole = 'Shop Owner' | 'Cashier' | 'Accountant';

export interface Product {
  id: string;
  name: string;
  urduName?: string;
  sku: string;
  barcode: string;
  category: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  minStock: number;
  unit: string;
  imageUrl?: string;
  supplier?: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  urduName?: string;
  sku: string;
  unitPrice: number;
  purchasePrice: number;
  quantity: number;
  unit: string;
}

export interface SaleTransaction {
  id: string;
  invoiceNo: string;
  timestamp: string;
  items: CartItem[];
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  amountTendered: number;
  changeGiven: number;
  paymentRef?: string;
  customerId?: string;
  customerName: string;
  cashierName: string;
  status: SaleStatus;
  refundReason?: string;
  refundedAt?: string;
}

export type InventoryMovementType = 'in' | 'out' | 'sale' | 'refund' | 'adjustment';

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  type: InventoryMovementType;
  quantityChange: number;
  previousStock: number;
  newStock: number;
  reason: string;
  timestamp: string;
  performedBy: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  totalSpent: number;
  visitCount: number;
  balance: number; // Positive = customer owes shop (Receivable / Khata)
  lastPurchaseAt?: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'Rent'
  | 'Electricity & Utilities'
  | 'Staff Salaries'
  | 'Inventory & Freight'
  | 'Generator & Fuel'
  | 'Packaging & Supplies'
  | 'Maintenance'
  | 'Other';

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD in Asia/Karachi
  paymentMethod: Exclude<PaymentMethod, 'credit'>;
  vendor?: string;
  notes?: string;
  createdAt: string;
}

export interface Payable {
  id: string;
  supplierName: string;
  phone: string;
  invoiceRef: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  status: 'pending' | 'partial' | 'paid';
  notes?: string;
  createdAt: string;
}

export interface StoreSettings {
  shopName: string;
  shopUrduName: string;
  tagline: string;
  address: string;
  city: string;
  phone: string;
  ntn: string;
  strn: string;
  currencySymbol: string;
  taxRate: number;
  taxEnabled: boolean;
  receiptFooter: string;
  paperSize: '80mm' | 'a4';
  cashierName: string;
  userRole: UserRole;
  theme: 'light' | 'dark';
  bilingualLabels: boolean;
  rtlLayout: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
