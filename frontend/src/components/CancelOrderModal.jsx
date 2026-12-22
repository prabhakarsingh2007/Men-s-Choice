import React, { useEffect, useState } from 'react';
import { AlertCircle, CreditCard, X } from 'lucide-react';
import { cancelOrder } from '../js/services/order-service.js';
import { useStore } from '../context/StoreContext.jsx';

export default function CancelOrderModal({ order, onClose, onSuccess }) {
  const { showToast } = useStore();
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [order, submitting, onClose]);

  if (!order) return null;

  const isPaid = order.payment_status === 'PAID';
  const totalFmt = parseFloat(order.total_amount || 0).toLocaleString('en-IN');

  const handleConfirm = async () => {
    if (submitting) return;
    if (!reason) {
      showToast('Please select a cancellation reason before proceeding.', 'error');
      return;
    }

    const finalReason = notes.trim() ? `${reason} - ${notes.trim()}` : reason;
    setSubmitting(true);
    try {
      const res = await cancelOrder(order.order_number, finalReason);
      if (res.success) {
        showToast(res.message || `Order #${order.order_number} has been cancelled.`, 'info');
        onClose();
        if (typeof onSuccess === 'function') onSuccess(res.order);
      } else {
        showToast(res.message || 'Unable to cancel order.', 'error');
        setSubmitting(false);
      }
    } catch (err) {
      showToast('Error cancelling order: ' + err.message, 'error');
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mc-cancel-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      className="fixed inset-0 z-[2200] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs animate-[mcFadeIn_0.18s_ease-out]"
    >
      <div className="w-full max-w-[480px] overflow-hidden rounded-lg border border-[#E5E7EB] bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-[#E5E7EB] p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626]">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 id="mc-cancel-modal-title" className="text-base font-bold text-[#111111]">
              Cancel Order #{order.order_number}
            </h3>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Total Amount: ₹{totalFmt} &bull; Placed on {order.created_at_formatted || 'recently'}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="cursor-pointer rounded p-1 text-[#6B7280] hover:bg-[#F7F7F7] hover:text-[#111111] disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-sm leading-relaxed text-[#4B5563]">
            Are you sure you want to cancel this order? Once cancelled, reserved inventory will be released and this cannot be undone.
          </p>

          {isPaid && (
            <div className="flex items-start gap-2.5 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-xs text-[#1E3A8A]">
              <CreditCard className="mt-0.5 h-[18px] w-[18px] shrink-0" />
              <div>
                <strong>Online Payment Notice:</strong> Your payment of ₹{totalFmt} was verified. Upon cancellation, your refund will be queued and processed back to your original payment method.
              </div>
            </div>
          )}

          <div>
            <label htmlFor="mc-cancel-reason-select" className="mb-1.5 block text-xs font-semibold text-[#111111]">
              Reason for Cancellation <span className="text-[#DC2626]">*</span>
            </label>
            <select
              id="mc-cancel-reason-select"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              className="w-full rounded-xs border border-[#E5E7EB] bg-white px-3 py-2.5 text-sm text-[#111111] outline-none focus:border-[#111111]"
            >
              <option value="" disabled>
                Please select a reason...
              </option>
              <option value="Changed my mind / No longer needed">Changed my mind / No longer needed</option>
              <option value="Ordered incorrect size or color">Ordered incorrect size or color</option>
              <option value="Delivery estimate is too late">Delivery estimate is too late</option>
              <option value="Found a better price or alternative">Found a better price or alternative</option>
              <option value="Incorrect shipping address">Incorrect shipping address</option>
              <option value="Other reason">Other reason</option>
            </select>
          </div>

          {reason === 'Other reason' && (
            <div>
              <label htmlFor="mc-cancel-notes-input" className="mb-1.5 block text-xs font-semibold text-[#111111]">
                Additional Notes (Optional)
              </label>
              <textarea
                id="mc-cancel-notes-input"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tell us more about why you are cancelling..."
                className="w-full rounded-xs border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111111] outline-none focus:border-[#111111]"
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#E5E7EB] bg-[#FAFAFA] px-5 py-3.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="cursor-pointer rounded-xs border border-[#111111] bg-white px-4 py-2 text-xs font-semibold text-[#111111] transition hover:bg-[#F7F7F7] disabled:opacity-50"
          >
            Keep Order
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirm}
            className="cursor-pointer rounded-xs border border-[#DC2626] bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#B91C1C] disabled:opacity-50"
          >
            {submitting ? 'Cancelling...' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </div>
  );
}
