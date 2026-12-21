/**
 * MEN'S CHOICE — Order Confirmation & Payment Retry Controller
 */

import { createNavbar } from '../components/navbar.js';
import { createFooter } from '../components/footer.js';
import { checkAuthStatus } from '../services/auth-service.js';
import { clearCart } from '../services/cart-service.js';
import { getOrderDetails, createRazorpayOrder, verifyRazorpayPayment, downloadOrderInvoice } from '../services/order-service.js';
import { renderOrderTrackingTimeline } from '../components/order-timeline.js';
import { openCancelOrderModal } from '../components/cancel-order-modal.js';
import { showToast } from '../components/toast.js';

document.addEventListener('DOMContentLoaded', async () => {
  // Mount Header & Footer
  const navbarRoot = document.getElementById('navbar-root');
  if (navbarRoot) navbarRoot.replaceWith(createNavbar());

  const footerRoot = document.getElementById('footer-root');
  if (footerRoot) footerRoot.replaceWith(createFooter());

  // Verify backend session status quietly
  await checkAuthStatus();

  const searchParams = new URLSearchParams(window.location.search);
  const orderNumber = searchParams.get('order_number');

  const confOrderNumEl = document.getElementById('conf-order-number');
  const confStatusIcon = document.getElementById('conf-status-icon');
  const confStatusTitle = document.getElementById('conf-status-title');
  const confStatusSubtitle = document.getElementById('conf-status-subtitle');
  const detailsContainer = document.getElementById('confirmation-details-container');
  const actionsContainer = document.getElementById('confirmation-actions-container');

  if (!orderNumber) {
    if (detailsContainer) {
      detailsContainer.innerHTML = `
        <div class="mc-card" style="padding: var(--space-8); text-align: center;">
          <h2 style="font-size: 1.1rem; color: var(--color-error); margin-bottom: 0.5rem;">No Order Reference Specified</h2>
          <p style="color: var(--color-text-secondary); font-size: 0.875rem;">Please check your order history from your account dashboard.</p>
        </div>
      `;
    }
    return;
  }

  if (confOrderNumEl) confOrderNumEl.textContent = orderNumber;

  const result = await getOrderDetails(orderNumber);

  if (!result.success || !result.order) {
    if (detailsContainer) {
      detailsContainer.innerHTML = `
        <div class="mc-card" style="padding: var(--space-8); text-align: center;">
          <h2 style="font-size: 1.1rem; color: var(--color-error); margin-bottom: 0.5rem;">Order Not Found</h2>
          <p style="color: var(--color-text-secondary); font-size: 0.875rem;">${result.message || 'You may not have permission to view this order.'}</p>
        </div>
      `;
    }
    return;
  }

  function updateHeaderBanner(order) {
    if (!confStatusTitle || !confStatusSubtitle || !confStatusIcon) return;

    if (order.status === 'CANCELLED') {
      confStatusIcon.style.background = 'rgba(220, 38, 38, 0.1)';
      confStatusIcon.style.color = '#DC2626';
      confStatusIcon.innerHTML = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
      confStatusTitle.textContent = 'Order Cancelled';
      confStatusSubtitle.textContent = 'This order has been cancelled. See order timeline and refund details below.';
    } else if (order.payment_status === 'PAID') {
      confStatusIcon.style.background = 'rgba(22, 163, 74, 0.1)';
      confStatusIcon.style.color = 'var(--color-success)';
      confStatusIcon.innerHTML = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
      confStatusTitle.textContent = order.payment_method === 'RAZORPAY' ? 'Payment Successful!' : 'Order Placed Successfully!';
      confStatusSubtitle.textContent = 'Thank you for choosing MEN\'S CHOICE. Your order details are confirmed below.';
    } else if (order.payment_status === 'FAILED') {
      confStatusIcon.style.background = 'rgba(220, 38, 38, 0.1)';
      confStatusIcon.style.color = '#DC2626';
      confStatusIcon.innerHTML = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
      confStatusTitle.textContent = 'Payment Failed';
      confStatusSubtitle.textContent = 'Your online payment could not be completed. Click Retry Payment below to complete your order.';
    } else if (order.payment_method === 'COD') {
      confStatusIcon.style.background = 'rgba(22, 163, 74, 0.1)';
      confStatusIcon.style.color = 'var(--color-success)';
      confStatusIcon.innerHTML = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
      confStatusTitle.textContent = 'Order Placed Successfully!';
      confStatusSubtitle.textContent = 'Cash on Delivery selected. Thank you for choosing MEN\'S CHOICE.';
    } else {
      confStatusIcon.style.background = 'rgba(217, 119, 6, 0.12)';
      confStatusIcon.style.color = '#B45309';
      confStatusIcon.innerHTML = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`;
      confStatusTitle.textContent = 'Payment Pending';
      confStatusSubtitle.textContent = 'Your order is reserved. Pay Online using Razorpay below to confirm processing.';
    }
  }

  function renderOrderConfirmation(order) {
    updateHeaderBanner(order);
    const isUnpaidOnline = ['UNPAID', 'FAILED'].includes(order.payment_status) && order.payment_method !== 'COD' && order.status !== 'CANCELLED';
    const isFailed = order.payment_status === 'FAILED';

    detailsContainer.innerHTML = `
      <!-- Summary Header Card -->
      <div class="mc-card" style="padding: var(--space-6); margin-bottom: var(--space-6);">
        
        <!-- Order Meta Info -->
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: var(--space-4); border-bottom: 1px solid var(--color-border); padding-bottom: var(--space-4); margin-bottom: var(--space-4);">
          <div>
            <div style="font-size: 0.8125rem; color: var(--color-text-secondary);">
              Order Placed: <strong>${order.created_at_formatted || new Date(order.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</strong>
            </div>
            <div style="font-size: 1.1rem; font-weight: 700; margin-top: 0.25rem;">
              Order Status: <span class="mc-badge ${order.status === 'CANCELLED' ? 'mc-badge-sale' : 'mc-badge-new'}">${order.status}</span>
            </div>
          </div>
          <div>
            <div style="font-size: 0.8125rem; color: var(--color-text-secondary);">Payment Status</div>
            <div style="font-size: 0.9375rem; font-weight: 700; color: ${order.payment_status === 'PAID' ? 'var(--color-success)' : (order.payment_status === 'REFUNDED' ? '#2563EB' : 'var(--color-primary)')};">
              ${order.payment_status} (${order.payment_method})
            </div>
            ${order.razorpay_payment_id ? `<div style="font-size: 0.75rem; color: var(--color-text-secondary); font-family: monospace;">Ref: ${order.razorpay_payment_id}</div>` : ''}
          </div>
        </div>

        <!-- Expected Delivery Highlight Card -->
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: var(--radius-sm); padding: var(--space-4) var(--space-5); margin-bottom: var(--space-6); display: flex; align-items: center; gap: 1rem; flex-wrap: wrap;">
          <div style="width: 48px; height: 48px; background: #000000; color: #FFFFFF; border-radius: var(--radius-xs); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; flex-shrink: 0;">
            🚚
          </div>
          <div style="flex: 1; min-width: 220px;">
            <div style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--color-text-secondary); font-weight: 700;">
              Expected Delivery Date
            </div>
            <div style="font-size: 1.15rem; font-weight: 800; color: var(--color-primary); margin: 0.15rem 0;">
              ${order.expected_delivery_range || '3–5 Business Days'}
            </div>
            <div style="font-size: 0.8125rem; color: var(--color-text-secondary);">
              <span>${order.delivery_estimate_text ? order.delivery_estimate_text + ' • ' : ''}</span>
              <span>Delivery Window: <strong>${order.delivery_time_window || '10:00 AM – 7:00 PM IST'}</strong></span>
            </div>
          </div>
          <div style="font-size: 0.75rem; background: #FFFFFF; border: 1px solid #CBD5E1; padding: 0.35rem 0.75rem; border-radius: var(--radius-xs); color: #334155;">
            Delivery PIN: <strong>${order.shipping_pincode || 'Standard'}</strong>
          </div>
        </div>

        <!-- Live Order Tracking Stepper -->
        ${renderOrderTrackingTimeline(order)}

        ${isUnpaidOnline ? `
          <!-- Pay Online / Retry Payment Action Bar -->
          <div id="conf-payment-action-bar" style="background: ${isFailed ? '#FEF2F2' : '#FFFBEB'}; border: 1px solid ${isFailed ? '#FECACA' : '#FCD34D'}; padding: var(--space-4); border-radius: var(--radius-xs); margin-bottom: var(--space-6); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
            <div>
              <div id="conf-payment-bar-title" style="font-weight: 700; font-size: 0.95rem; color: ${isFailed ? '#991B1B' : '#92400E'};">
                ${isFailed ? 'Payment Failed' : 'Pay Online using Razorpay'}
              </div>
              <div id="conf-payment-bar-desc" style="font-size: 0.8125rem; color: ${isFailed ? '#B91C1C' : '#B45309'};">
                ${isFailed
                  ? 'Your previous payment attempt failed or was cancelled. Retry payment in Razorpay Test Mode below.'
                  : 'Complete payment via Razorpay Test Mode to confirm order processing.'}
              </div>
            </div>
            <button type="button" class="mc-btn mc-btn-primary" id="retry-pay-btn" style="padding: 0.55rem 1.25rem; font-size: 0.875rem;">
              ${isFailed ? `Retry Payment (₹${parseFloat(order.total_amount).toLocaleString('en-IN')})` : `Pay Online using Razorpay (₹${parseFloat(order.total_amount).toLocaleString('en-IN')})`}
            </button>
          </div>
        ` : ''}

        <!-- Ordered Items -->
        <h3 style="font-size: 1rem; font-weight: 700; margin-bottom: var(--space-3);">Ordered Items</h3>
        <div style="display: flex; flex-direction: column; gap: var(--space-3); margin-bottom: var(--space-6);">
          ${order.items.map(item => `
            <div style="display: flex; gap: 0.75rem; align-items: center; border-bottom: 1px solid var(--color-bg-soft); padding-bottom: 0.5rem;">
              <div style="width: 50px; height: 60px; border-radius: var(--radius-xs); overflow: hidden; background: var(--color-bg-soft); flex-shrink: 0;">
                <img src="${item.product_image || '/src/assets/products/jeans-1.jpg'}" alt="${item.product_name}" style="width: 100%; height: 100%; object-fit: cover;" />
              </div>
              <div style="flex: 1; min-width: 0;">
                <div style="font-size: 0.875rem; font-weight: 600;">${item.product_name}</div>
                <div style="font-size: 0.75rem; color: var(--color-text-secondary);">Size: ${item.size} | Color: ${item.color || 'Standard'} | Qty: ${item.quantity}</div>
              </div>
              <div style="font-size: 0.9375rem; font-weight: 700; color: var(--color-primary);">₹${parseFloat(item.subtotal).toLocaleString('en-IN')}</div>
            </div>
          `).join('')}
        </div>

        <!-- Two Column Summary & Address -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: var(--space-6); background: var(--color-bg-soft); padding: var(--space-4); border-radius: var(--radius-xs);">
          <div>
            <h4 style="font-size: 0.875rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--color-text-secondary); margin-bottom: 0.4rem;">Shipping Address</h4>
            <div style="font-size: 0.8125rem; line-height: 1.5; color: var(--color-text-primary);">
              <strong>${order.shipping_name}</strong><br />
              ${order.shipping_address}<br />
              <strong>Phone:</strong> ${order.shipping_phone}
            </div>
          </div>

          <div>
            <h4 style="font-size: 0.875rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--color-text-secondary); margin-bottom: 0.4rem;">Payment Breakdown</h4>
            <div style="display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.8125rem;">
              <div style="display: flex; justify-content: space-between;"><span>Subtotal</span><span>₹${parseFloat(order.subtotal).toLocaleString('en-IN')}</span></div>
              <div style="display: flex; justify-content: space-between;"><span>Delivery</span><span>${parseFloat(order.delivery_charge) === 0 ? 'FREE' : '₹' + order.delivery_charge}</span></div>
              <div style="display: flex; justify-content: space-between; font-weight: 800; font-size: 0.95rem; border-top: 1px solid var(--color-border); padding-top: 0.3rem; margin-top: 0.2rem; color: var(--color-primary);">
                <span>Total Amount</span>
                <span>₹${parseFloat(order.total_amount).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Render Actions with Cancel Order button if eligible
    if (actionsContainer) {
      actionsContainer.innerHTML = `
        <button type="button" class="mc-btn mc-btn-primary" id="conf-download-pdf-btn">
          Download Bill (PDF)
        </button>
        <a href="/account.html?tab=orders" class="mc-btn mc-btn-secondary">
          View My Orders
        </a>
        <a href="/shop.html" class="mc-btn mc-btn-secondary">
          Continue Shopping
        </a>
        ${order.is_cancellable ? `
          <button type="button" class="mc-btn mc-btn-secondary" id="conf-cancel-order-btn" style="color: #DC2626; border-color: #FECACA;">
            Cancel Order
          </button>
        ` : ''}
      `;

      const pdfBtn = document.getElementById('conf-download-pdf-btn');
      if (pdfBtn) {
        pdfBtn.addEventListener('click', async () => {
          const origText = pdfBtn.textContent;
          pdfBtn.disabled = true;
          pdfBtn.textContent = 'Generating PDF...';
          const dlRes = await downloadOrderInvoice(order.order_number);
          if (!dlRes.success) {
            showToast(dlRes.message || 'Could not download PDF bill.', 'error');
          } else {
            showToast(`Invoice PDF downloaded for Order #${order.order_number}.`, 'success');
          }
          pdfBtn.disabled = false;
          pdfBtn.textContent = origText;
        });
      }

      const cancelBtn = document.getElementById('conf-cancel-order-btn');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
          openCancelOrderModal(order, (updatedOrder) => {
            renderOrderConfirmation(updatedOrder);
          });
        });
      }
    }

    // Attach Retry Payment Event
    const retryBtn = document.getElementById('retry-pay-btn');
    const barTitle = document.getElementById('conf-payment-bar-title');
    const barDesc = document.getElementById('conf-payment-bar-desc');
    const defaultRetryText = `Retry Payment (₹${parseFloat(order.total_amount).toLocaleString('en-IN')})`;

    if (retryBtn) {
      retryBtn.addEventListener('click', async () => {
        retryBtn.disabled = true;
        retryBtn.innerHTML = `<span class="mc-spinner"></span> Processing Payment...`;
        if (barTitle) barTitle.textContent = 'Processing Payment';
        if (barDesc) barDesc.textContent = 'Initializing Razorpay Test Mode Checkout...';

        const rzpRes = await createRazorpayOrder(order.order_number);
        if (!rzpRes.success || !rzpRes.data) {
          if (barTitle) barTitle.textContent = 'Payment Failed';
          if (barDesc) barDesc.textContent = rzpRes.message || 'Could not initialize Razorpay checkout.';
          showToast(rzpRes.message || 'Payment Failed.', 'error');
          retryBtn.disabled = false;
          retryBtn.textContent = defaultRetryText;
          return;
        }

        const rzpData = rzpRes.data;

        if (typeof window.Razorpay !== 'function') {
          if (barTitle) barTitle.textContent = 'Payment Failed';
          if (barDesc) barDesc.textContent = 'Razorpay Checkout SDK is unavailable.';
          showToast('Razorpay Checkout SDK not available.', 'error');
          retryBtn.disabled = false;
          retryBtn.textContent = defaultRetryText;
          return;
        }

        const options = {
          key: rzpData.key_id,
          amount: rzpData.amount,
          currency: rzpData.currency,
          name: "MEN'S CHOICE",
          description: `Order #${rzpData.order_number} (Test Mode)`,
          order_id: rzpData.razorpay_order_id,
          prefill: {
            name: rzpData.customer_name,
            email: rzpData.customer_email,
            contact: rzpData.customer_phone
          },
          theme: { color: "#111111" },
          handler: async function (response) {
            if (barTitle) barTitle.textContent = 'Processing Payment';
            if (barDesc) barDesc.textContent = 'Verifying payment signature with server...';
            showToast('Processing Payment...', 'info');
            const verifyRes = await verifyRazorpayPayment({
              orderNumber: rzpData.order_number,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });

            if (verifyRes.success) {
              clearCart();
              showToast('Payment Successful!', 'success');
              if (verifyRes.order) {
                renderOrderConfirmation(verifyRes.order);
              } else {
                window.location.reload();
              }
            } else {
              if (barTitle) barTitle.textContent = 'Payment Failed';
              if (barDesc) barDesc.textContent = verifyRes.message || 'Payment verification failed.';
              showToast(verifyRes.message || 'Payment Failed.', 'error');
              retryBtn.disabled = false;
              retryBtn.textContent = defaultRetryText;
            }
          },
          modal: {
            ondismiss: function () {
              if (barTitle) barTitle.textContent = 'Payment Failed';
              if (barDesc) barDesc.textContent = 'Payment window closed. Click Retry Payment to complete your order.';
              showToast('Payment window closed.', 'info');
              retryBtn.disabled = false;
              retryBtn.textContent = defaultRetryText;
            }
          }
        };

        const rzpInstance = new window.Razorpay(options);
        rzpInstance.on('payment.failed', function (resp) {
          const desc = resp?.error?.description || 'Transaction failed.';
          if (barTitle) barTitle.textContent = 'Payment Failed';
          if (barDesc) barDesc.textContent = desc;
          showToast(`Payment Failed: ${desc}`, 'error');
          retryBtn.disabled = false;
          retryBtn.textContent = defaultRetryText;
        });
        rzpInstance.open();
      });
    }
  }

  // Initial render
  renderOrderConfirmation(result.order);
});
