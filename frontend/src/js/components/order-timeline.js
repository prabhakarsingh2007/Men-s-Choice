/**
 * MEN'S CHOICE — Order Tracking Timeline Component
 * Generates an authoritative, responsive visual tracking timeline based solely
 * on saved backend status data and status history.
 */

/**
 * Returns HTML for the tracking timeline
 * @param {Object} order - Full order object from Django API
 * @param {Object} options - Customization options (showLogsToggle, compact)
 * @returns {string} HTML markup
 */
export function renderOrderTrackingTimeline(order, options = {}) {
  if (!order) return '';

  const { showDetailedLogs = true } = options;
  const status = (order.status || 'AWAITING_PAYMENT').toUpperCase();
  const paymentStatus = (order.payment_status || 'UNPAID').toUpperCase();
  const paymentMethod = (order.payment_method || 'COD').toUpperCase();

  // If order is cancelled, render distinct cancelled flow
  if (status === 'CANCELLED') {
    const cancelHistory = (order.status_history || []).find(h => h.to_status === 'CANCELLED');
    const cancelTime = cancelHistory?.created_at_formatted || 'Order Cancelled';
    const cancelNotes = cancelHistory?.notes || 'Order was cancelled and reserved stock restored.';

    return `
      <div class="mc-tracking-timeline">
        <div class="mc-timeline-header">
          <div class="mc-timeline-title">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
            <span>Order Tracking — Cancelled</span>
          </div>
          <span class="mc-badge mc-badge-sale">CANCELLED</span>
        </div>

        <div class="mc-timeline-cancelled-banner">
          <div style="font-size: 1.25rem;">🚫</div>
          <div style="flex: 1;">
            <div style="font-weight: 700;">Order #${order.order_number} has been cancelled</div>
            <div style="font-size: 0.75rem; opacity: 0.9; margin-top: 0.15rem;">
              ${cancelTime} • ${cancelNotes}
            </div>
          </div>
        </div>

        <div class="mc-timeline-steps mc-timeline-cancelled-steps" style="margin-top: 1rem;">
          <div class="mc-timeline-step is-completed">
            <div class="mc-timeline-node">✓</div>
            <div class="mc-timeline-info">
              <div class="mc-timeline-label">Order Placed</div>
              <div class="mc-timeline-time">${order.created_at_formatted || ''}</div>
            </div>
          </div>
          <div class="mc-timeline-step is-cancelled">
            <div class="mc-timeline-node" style="background: #DC2626; color: #fff; border-color: #DC2626;">✕</div>
            <div class="mc-timeline-info">
              <div class="mc-timeline-label" style="color: #DC2626; font-weight: 700;">Cancelled</div>
              <div class="mc-timeline-time">${cancelTime}</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Active Order Tracking Pipeline
  // Define 5 standard stages
  // 1: Placed
  // 2: Confirmed (COD or Verified Paid)
  // 3: Shipped / In Transit
  // 4: Out for Delivery
  // 5: Delivered

  const isPlaced = true;
  const isConfirmed = status !== 'AWAITING_PAYMENT' || paymentMethod === 'COD' || paymentStatus === 'PAID';
  const isShipped = ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(status);
  const isOutForDelivery = ['OUT_FOR_DELIVERY', 'DELIVERED'].includes(status);
  const isDelivered = status === 'DELIVERED';

  // Determine active stage index (1 to 5)
  let activeIndex = 1;
  if (isDelivered) activeIndex = 5;
  else if (isOutForDelivery) activeIndex = 4;
  else if (isShipped) activeIndex = 3;
  else if (isConfirmed) activeIndex = 2;

  // Calculate track progress percentage
  const progressPercent = ((activeIndex - 1) / 4) * 100;

  // Timestamps extraction from status_history where available
  const history = order.status_history || [];
  const findHistoryTime = (targetStatus) => {
    const item = history.find(h => h.to_status === targetStatus);
    return item?.created_at_formatted || '';
  };

  const placedTime = order.created_at_formatted || findHistoryTime('AWAITING_PAYMENT');
  const confirmedTime = findHistoryTime('PROCESSING') || (isConfirmed ? (paymentMethod === 'COD' ? placedTime : 'Payment Confirmed') : 'Pending');
  const shippedTime = findHistoryTime('SHIPPED') || (isShipped ? 'In Transit' : 'Pending');
  const outTime = findHistoryTime('OUT_FOR_DELIVERY') || (isOutForDelivery ? 'Out for Delivery' : 'Pending');
  const deliveredTime = findHistoryTime('DELIVERED') || (isDelivered ? 'Delivered' : (order.expected_delivery_range ? `Est: ${order.expected_delivery_range}` : '3–5 Days'));

  return `
    <div class="mc-tracking-timeline">
      <div class="mc-timeline-header">
        <div class="mc-timeline-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
          <span>Live Order Tracking</span>
        </div>
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <span style="font-size: 0.75rem; color: var(--color-text-secondary);">Status:</span>
          <span class="mc-badge mc-badge-new" style="font-size: 0.75rem;">${order.status}</span>
        </div>
      </div>

      <!-- Stepper Component -->
      <div class="mc-timeline-steps">
        <div class="mc-timeline-track" aria-hidden="true">
          <div class="mc-timeline-track-progress" style="width: ${progressPercent}%;"></div>
        </div>

        <!-- Stage 1: Order Placed -->
        <div class="mc-timeline-step ${isPlaced ? (activeIndex === 1 ? 'is-current' : 'is-completed') : ''}">
          <div class="mc-timeline-node">
            ${activeIndex > 1 ? '✓' : '1'}
          </div>
          <div class="mc-timeline-info">
            <div class="mc-timeline-label">Order Placed</div>
            <div class="mc-timeline-time">${placedTime}</div>
          </div>
        </div>

        <!-- Stage 2: Confirmed -->
        <div class="mc-timeline-step ${isConfirmed ? (activeIndex === 2 ? 'is-current' : (activeIndex > 2 ? 'is-completed' : '')) : ''}">
          <div class="mc-timeline-node">
            ${activeIndex > 2 ? '✓' : (activeIndex === 2 ? '●' : '2')}
          </div>
          <div class="mc-timeline-info">
            <div class="mc-timeline-label">Confirmed</div>
            <div class="mc-timeline-time">${isConfirmed ? (confirmedTime || 'Verified') : 'Awaiting Payment'}</div>
          </div>
        </div>

        <!-- Stage 3: Shipped -->
        <div class="mc-timeline-step ${isShipped ? (activeIndex === 3 ? 'is-current' : (activeIndex > 3 ? 'is-completed' : '')) : ''}">
          <div class="mc-timeline-node">
            ${activeIndex > 3 ? '✓' : (activeIndex === 3 ? '●' : '3')}
          </div>
          <div class="mc-timeline-info">
            <div class="mc-timeline-label">In Transit</div>
            <div class="mc-timeline-time">${isShipped ? (shippedTime || 'Dispatched') : 'Packing at Atelier'}</div>
          </div>
        </div>

        <!-- Stage 4: Out for Delivery -->
        <div class="mc-timeline-step ${isOutForDelivery ? (activeIndex === 4 ? 'is-current' : (activeIndex > 4 ? 'is-completed' : '')) : ''}">
          <div class="mc-timeline-node">
            ${activeIndex > 4 ? '✓' : (activeIndex === 4 ? '●' : '4')}
          </div>
          <div class="mc-timeline-info">
            <div class="mc-timeline-label">Out for Delivery</div>
            <div class="mc-timeline-time">${isOutForDelivery ? (outTime || 'With Courier') : 'Pending Dispatch'}</div>
          </div>
        </div>

        <!-- Stage 5: Delivered -->
        <div class="mc-timeline-step ${isDelivered ? 'is-completed' : ''}">
          <div class="mc-timeline-node">
            ${isDelivered ? '✓' : '5'}
          </div>
          <div class="mc-timeline-info">
            <div class="mc-timeline-label">${isDelivered ? 'Delivered' : 'Expected'}</div>
            <div class="mc-timeline-time">${deliveredTime}</div>
          </div>
        </div>
      </div>

      <!-- Real Status Logs Collapsible Accordion -->
      ${showDetailedLogs && history.length > 0 ? `
        <div class="mc-timeline-history-wrap" style="margin-top: 1rem; border-top: 1px dashed var(--color-border); padding-top: 0.75rem;">
          <details style="cursor: pointer; font-size: 0.8125rem;">
            <summary style="color: var(--color-text-secondary); font-weight: 600; outline: none; user-select: none;">
              <span>View Audit Status Logs (${history.length} update${history.length === 1 ? '' : 's'})</span>
            </summary>
            <div style="margin-top: 0.5rem; display: flex; flex-direction: column; gap: 0.4rem; padding-left: 0.5rem; border-left: 2px solid var(--color-border);">
              ${history.map(item => `
                <div style="font-size: 0.75rem; color: var(--color-text-secondary);">
                  <strong style="color: var(--color-text-primary); font-family: monospace;">[${item.to_status}]</strong>
                  <span>${item.created_at_formatted || 'Recently'}</span>
                  ${item.notes ? `— <em>${item.notes}</em>` : ''}
                </div>
              `).join('')}
            </div>
          </details>
        </div>
      ` : ''}
    </div>
  `;
}
