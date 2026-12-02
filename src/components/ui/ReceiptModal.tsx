import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { SaleTransaction } from '../../types/pos';
import { formatDatePK, formatPKR } from '../../utils/formatters';

interface ReceiptModalProps {
  sale: SaleTransaction | null;
  onClose: () => void;
}

const PAYMENT_LABELS: Record<SaleTransaction['paymentMethod'], string> = {
  cash: 'Cash (نقد)',
  jazzcash: 'JazzCash Mobile Wallet',
  easypaisa: 'Easypaisa Mobile Wallet',
  card: 'Debit / Credit Card',
  credit: 'Customer Khata (Credit)',
};

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ sale, onClose }) => {
  const { settings } = usePos();
  const [paperMode, setPaperMode] = useState<'80mm' | 'a4'>(settings.paperSize);

  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Printable Receipt"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden my-auto">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Tax Invoice &amp; Receipt · {sale.invoiceNo}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatDatePK(sale.timestamp)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setPaperMode('80mm')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                  paperMode === '80mm'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                80mm Thermal
              </button>
              <button
                type="button"
                onClick={() => setPaperMode('a4')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                  paperMode === 'a4'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                A4 Invoice
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 bg-slate-100 dark:bg-slate-950/60 max-h-[75vh] overflow-y-auto flex justify-center">
          <div
            id="printable-receipt-area"
            className={`bg-white text-slate-900 border border-slate-200 shadow-sm font-mono text-xs leading-relaxed ${
              paperMode === '80mm' ? 'w-full max-w-[340px] p-5' : 'w-full max-w-[640px] p-8'
            }`}
          >
            {/* Shop Header */}
            <div className="text-center border-b border-dashed border-slate-300 pb-3 mb-3">
              {settings.shopUrduName && (
                <p className="font-urdu text-base font-bold text-slate-900">
                  {settings.shopUrduName}
                </p>
              )}
              <h4 className="font-display text-base font-bold tracking-tight text-slate-900 uppercase">
                {settings.shopName}
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {settings.address}, {settings.city}
              </p>
              <p className="text-[11px] text-slate-600">Tel: {settings.phone}</p>
              {(settings.ntn || settings.strn) && (
                <p className="text-[10px] text-slate-500 mt-1">
                  {settings.ntn ? `NTN: ${settings.ntn}` : ''}
                  {settings.ntn && settings.strn ? ' · ' : ''}
                  {settings.strn ? `STRN: ${settings.strn}` : ''}
                </p>
              )}
            </div>

            {/* Invoice Meta */}
            <div className="space-y-1 border-b border-dashed border-slate-300 pb-3 mb-3 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Invoice #</span>
                <span className="font-semibold text-slate-900">{sale.invoiceNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date (PKT)</span>
                <span>{formatDatePK(sale.timestamp)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Customer</span>
                <span className="font-medium">{sale.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Cashier</span>
                <span>{sale.cashierName}</span>
              </div>
              {sale.status === 'refunded' && (
                <div className="mt-1 p-1.5 bg-red-50 border border-red-200 text-red-700 text-center font-bold">
                  STATUS: REFUNDED ({sale.refundReason})
                </div>
              )}
            </div>

            {/* Items Table */}
            <table className="w-full text-[11px] border-b border-dashed border-slate-300 mb-3">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="text-left py-1.5 font-medium">Item</th>
                  <th className="text-right py-1.5 font-medium">Qty</th>
                  <th className="text-right py-1.5 font-medium">Rate</th>
                  <th className="text-right py-1.5 font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sale.items.map((item) => (
                  <tr key={item.productId}>
                    <td className="py-1.5 pr-2">
                      <div className="font-medium text-slate-900 leading-tight">{item.name}</div>
                      <div className="text-[10px] text-slate-400">{item.sku}</div>
                    </td>
                    <td className="py-1.5 text-right tabular-nums align-top">
                      {item.quantity}
                    </td>
                    <td className="py-1.5 text-right tabular-nums align-top">
                      {item.unitPrice.toLocaleString('en-PK')}
                    </td>
                    <td className="py-1.5 text-right font-semibold tabular-nums align-top">
                      {(item.unitPrice * item.quantity).toLocaleString('en-PK')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals */}
            <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-3 mb-3">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal</span>
                <span className="tabular-nums">
                  {formatPKR(sale.subtotal, settings.currencySymbol)}
                </span>
              </div>
              {sale.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    Discount
                    {sale.discountType === 'percentage' ? ` (${sale.discountValue}%)` : ''}
                  </span>
                  <span className="tabular-nums">
                    -{formatPKR(sale.discountAmount, settings.currencySymbol)}
                  </span>
                </div>
              )}
              {sale.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">GST / Tax ({sale.taxRate}%)</span>
                  <span className="tabular-nums">
                    {formatPKR(sale.taxAmount, settings.currencySymbol)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-1.5 border-t border-slate-200">
                <span>GRAND TOTAL</span>
                <span className="tabular-nums">
                  {formatPKR(sale.grandTotal, settings.currencySymbol)}
                </span>
              </div>
            </div>

            {/* Payment Details */}
            <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-3 mb-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Mode</span>
                <span className="font-semibold">{PAYMENT_LABELS[sale.paymentMethod]}</span>
              </div>
              {sale.paymentRef && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Reference / TID</span>
                  <span>{sale.paymentRef}</span>
                </div>
              )}
              {sale.paymentMethod !== 'credit' && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount Paid</span>
                  <span className="tabular-nums">
                    {formatPKR(sale.amountTendered, settings.currencySymbol)}
                  </span>
                </div>
              )}
              {sale.changeGiven > 0 && (
                <div className="flex justify-between font-semibold">
                  <span className="text-slate-700">Change Returned</span>
                  <span className="tabular-nums">
                    {formatPKR(sale.changeGiven, settings.currencySymbol)}
                  </span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="text-center text-[10px] text-slate-500 space-y-1">
              <p className="font-urdu leading-relaxed">{settings.receiptFooter}</p>
              <p className="text-slate-400">Software by DukaanPro POS</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
