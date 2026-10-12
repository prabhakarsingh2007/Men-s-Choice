/**
 * MEN'S CHOICE — Customer Order Cancellation Modal Component
 * Provides a user-friendly, accessible confirmation dialog with reason selection,
 * online payment transparency, and double-click prevention.
 */

import { cancelOrder } from '../services/order-service.js';
import { showToast } from './toast.js';

let activeModalElement = null;

/**
 * Open the interactive Cancel Order modal
 * @param {Object} order - The order object to cancel
 * @param {Function} onSuccess - Callback invoked with the updated order after cancellation
 */
export function openCancelOrderModal(order, onSuccess = () => {}) {
  if (!order || !order.order_number) return;

  // Remove existing modal if any
  closeCancelOrderModal();

  const isPaid = order.payment_status === 'PAID';
  const totalFmt = parseFloat(order.total_amount).toLocaleString('en-IN');

  const modalHtml = `
    <div class="mc-cancel-modal-overlay" id="mc-cancel-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="mc-cancel-modal-title">
      <div class="mc-cancel-modal-card">
        <div class="mc-cancel-modal-header">
          <div class="mc-cancel-modal-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <div>
            <h3 class="mc-cancel-modal-title" id="mc-cancel-modal-title">Cancel Order #${order.order_number}</h3>
            <p class="mc-cancel-modal-subtitle">Total Amount: ₹${totalFmt} • Placed on ${order.created_at_formatted || 'recently'}</p>
          </div>
          <button type="button" class="mc-cancel-modal-close-btn" id="mc-cancel-modal-close" aria-label="Close modal">&times;</button>
        </div>

        <div class="mc-cancel-modal-body">
          <p class="mc-cancel-modal-notice">
            Are you sure you want to cancel this order? Once cancelled, reserved inventory will be released and this cannot be undone.
          </p>

          ${isPaid ? `
            <div class="mc-cancel-modal-payment-alert">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="5" width="20" height="14" rx="2"/>
                <line x1="2" y1="10" x2="22" y2="10"/>
              </svg>
              <div>
                <strong>Online Payment Notice:</strong> Your payment of ₹${totalFmt} was verified. Upon cancellation, your refund will be queued and processed back to your original payment method.
              </div>
            </div>
          ` : ''}

          <form id="mc-cancel-order-form">
            <label class="mc-cancel-field-label" for="mc-cancel-reason-select">Reason for Cancellation <span style="color: #DC2626;">*</span></label>
            <select id="mc-cancel-reason-select" class="mc-cancel-select" required>
              <option value="" disabled selected>Please select a reason...</option>
              <option value="Changed my mind / No longer needed">Changed my mind / No longer needed</option>
              <option value="Ordered incorrect size or color">Ordered incorrect size or color</option>
              <option value="Delivery estimate is too late">Delivery estimate is too late</option>
              <option value="Found a better price or alternative">Found a better price or alternative</option>
              <option value="Incorrect shipping address">Incorrect shipping address</option>
              <option value="Other reason">Other reason</option>
            </select>

            <div id="mc-cancel-custom-wrap" style="margin-top: 0.75rem; display: none;">
              <label class="mc-cancel-field-label" for="mc-cancel-notes-input">Additional Notes (Optional)</label>
              <textarea id="mc-cancel-notes-input" class="mc-cancel-textarea" rows="2" placeholder="Tell us more about why you are cancelling..."></textarea>
            </div>
          </form>
        </div>

        <div class="mc-cancel-modal-footer">
          <button type="button" class="mc-btn mc-btn-secondary" id="mc-cancel-keep-btn">
            Keep Order
          </button>
          <button type="button" class="mc-btn mc-btn-danger" id="mc-cancel-confirm-btn">
            Confirm Cancellation
          </button>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHtml);
  activeModalElement = document.getElementById('mc-cancel-modal-overlay');

  // Trigger smooth entrance
  requestAnimationFrame(() => {
    activeModalElement?.classList.add('is-open');
  });

  const reasonSelect = document.getElementById('mc-cancel-reason-select');
  const customWrap = document.getElementById('mc-cancel-custom-wrap');
  const notesInput = document.getElementById('mc-cancel-notes-input');
  const closeBtn = document.getElementById('mc-cancel-modal-close');
  const keepBtn = document.getElementById('mc-cancel-keep-btn');
  const confirmBtn = document.getElementById('mc-cancel-confirm-btn');

  reasonSelect?.addEventListener('change', () => {
    if (reasonSelect.value === 'Other reason') {
      customWrap.style.display = 'block';
      notesInput?.focus();
    } else {
      customWrap.style.display = 'none';
    }
  });

  closeBtn?.addEventListener('click', closeCancelOrderModal);
  keepBtn?.addEventListener('click', closeCancelOrderModal);

  // Close on backdrop click
  activeModalElement?.addEventListener('click', (e) => {
    if (e.target === activeModalElement) {
      closeCancelOrderModal();
    }
  });

  // Close on Escape key
  const keyHandler = (e) => {
    if (e.key === 'Escape') {
      closeCancelOrderModal();
      document.removeEventListener('keydown', keyHandler);
    }
  };
  document.addEventListener('keydown', keyHandler);

  // Handle Cancellation submission with double-click protection
  let isSubmitting = false;

  confirmBtn?.addEventListener('click', async () => {
    if (isSubmitting) return;

    const selectedReason = reasonSelect?.value;
    if (!selectedReason) {
      showToast('Please select a cancellation reason before proceeding.', 'error');
      reasonSelect?.focus();
      return;
    }

    const customNotes = notesInput?.value?.trim() || '';
    const finalReason = customNotes ? `${selectedReason} - ${customNotes}` : selectedReason;

    // Lock UI and double-click protection
    isSubmitting = true;
    confirmBtn.disabled = true;
    keepBtn.disabled = true;
    closeBtn.disabled = true;
    confirmBtn.innerHTML = `<span class="mc-spinner" style="width: 14px; height: 14px; border: 2px solid #ffffff; border-top-color: transparent; border-radius: 50%; display: inline-block; animation: mc-spin 0.6s linear infinite; vertical-align: middle; margin-right: 6px;"></span> Cancelling...`;

    try {
      const res = await cancelOrder(order.order_number, finalReason);

      if (res.success) {
        showToast(res.message || `Order #${order.order_number} has been cancelled.`, 'info');
        closeCancelOrderModal();
        if (typeof onSuccess === 'function') {
          onSuccess(res.order);
        }
      } else {
        showToast(res.message || 'Unable to cancel order.', 'error');
        isSubmitting = false;
        confirmBtn.disabled = false;
        keepBtn.disabled = false;
        closeBtn.disabled = false;
        confirmBtn.textContent = 'Confirm Cancellation';
      }
    } catch (err) {
      showToast('Error cancelling order: ' + err.message, 'error');
      isSubmitting = false;
      confirmBtn.disabled = false;
      keepBtn.disabled = false;
      closeBtn.disabled = false;
      confirmBtn.textContent = 'Confirm Cancellation';
    }
  });
}

/**
 * Closes and unmounts the active Cancel Order modal
 */
export function closeCancelOrderModal() {
  if (!activeModalElement) {
    const existing = document.getElementById('mc-cancel-modal-overlay');
    if (existing) existing.remove();
    return;
  }

  activeModalElement.classList.remove('is-open');
  setTimeout(() => {
    activeModalElement?.remove();
    activeModalElement = null;
  }, 200);
}
