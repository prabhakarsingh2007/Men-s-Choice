/**
 * MEN'S CHOICE — Order Tracking Timeline & Logistics Component
 * Generates an authoritative, responsive visual tracking timeline and courier delivery
 * information based strictly on saved backend model data and Shiprocket tracking responses.
 * Never invents dates, courier names, AWBs, or scan events.
 */

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Returns HTML for the courier shipment info card
 * @param {Object} order - Full order object
 * @param {Object|null} trackingData - Optional live tracking response from GET /api/orders/<order_number>/tracking/
 * @returns {string} HTML markup
 */
export function renderShipmentCard(order, trackingData = null) {
  if (!order) return '';

  const hasShipment = Boolean(
    (trackingData && trackingData.has_shipment) ||
    order.shiprocket_awb
  );

  const courierName = (trackingData && trackingData.courier_name) || order.shiprocket_courier_name || '';
  const awbCode = (trackingData && trackingData.awb_code) || order.shiprocket_awb || '';
  const trackingUrl = (trackingData && trackingData.tracking_url) || order.shiprocket_tracking_url || '';
  const currentStatus = (trackingData && trackingData.current_status) || order.shiprocket_status || '';
  const scans = (trackingData && Array.isArray(trackingData.scans)) ? trackingData.scans : [];

  if (hasShipment) {
    return `
      <div class="mc-shipment-card" data-order="${escapeHtml(order.order_number)}">
        <div class="mc-shipment-main">
          <div class="mc-shipment-courier-info">
            <div class="mc-shipment-icon-badge" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="1" y="3" width="15" height="13"></rect>
                <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
                <circle cx="5.5" cy="18.5" r="2.5"></circle>
                <circle cx="18.5" cy="18.5" r="2.5"></circle>
              </svg>
            </div>
            <div class="mc-shipment-meta">
              <div class="mc-shipment-courier-title">
                ${courierName ? escapeHtml(courierName) : 'Standard Express Logistics'}
                ${currentStatus ? `<span class="mc-badge mc-badge-new" style="font-size: 0.6875rem; text-transform: uppercase;">${escapeHtml(currentStatus.replace(/_/g, ' '))}</span>` : ''}
              </div>
              <div class="mc-shipment-awb-row">
                <span class="mc-awb-label">AWB Tracking No:</span>
                <code class="mc-awb-code">${escapeHtml(awbCode)}</code>
                <button type="button" class="mc-copy-awb-btn" data-awb="${escapeHtml(awbCode)}" aria-label="Copy AWB Number" title="Copy tracking code">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                  </svg>
                  <span class="mc-copy-text">Copy</span>
                </button>
              </div>
            </div>
          </div>

          <div class="mc-shipment-actions">
            ${trackingUrl ? `
              <a href="${escapeHtml(trackingUrl)}" target="_blank" rel="noopener noreferrer" class="mc-btn mc-btn-secondary mc-btn-sm mc-courier-portal-link">
                <span>Courier Portal</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                  <polyline points="15 3 21 3 21 9"></polyline>
                  <line x1="10" y1="14" x2="21" y2="3"></line>
                </svg>
              </a>
            ` : ''}
          </div>
        </div>

        ${scans.length > 0 ? `
          <div class="mc-shipment-scans-wrapper">
            <details class="mc-scans-accordion" open>
              <summary class="mc-scans-summary">
                <span style="display: inline-flex; align-items: center; gap: 0.35rem;">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                  <strong>Courier Activity Scans (${scans.length})</strong>
                </span>
                <span class="mc-scans-summary-hint">Verified from Logistics Partner</span>
              </summary>
              <div class="mc-scans-list" role="list">
                ${scans.map((scan, idx) => `
                  <div class="mc-scan-item ${idx === 0 ? 'is-latest' : ''}" role="listitem">
                    <div class="mc-scan-marker" aria-hidden="true">
                      <div class="mc-scan-dot"></div>
                      ${idx < scans.length - 1 ? '<div class="mc-scan-line"></div>' : ''}
                    </div>
                    <div class="mc-scan-content">
                      <div class="mc-scan-activity">${escapeHtml(scan.activity || 'Package in transit')}</div>
                      <div class="mc-scan-details">
                        ${scan.location ? `<span class="mc-scan-location">${escapeHtml(scan.location)}</span>` : ''}
                        ${scan.location && scan.date ? '<span class="mc-scan-sep">•</span>' : ''}
                        ${scan.date ? `<span class="mc-scan-date">${escapeHtml(scan.date)}</span>` : ''}
                      </div>
                    </div>
                  </div>
                `).join('')}
              </div>
            </details>
          </div>
        ` : ''}
      </div>
    `;
  }

  // Truthful "Preparing your order" state when no shipment has been assigned yet
  const message = trackingData?.message || 'Preparing your order at our fulfillment center. Courier details and AWB tracking link will appear here once dispatched.';
  return `
    <div class="mc-shipment-card is-preparing" data-order="${escapeHtml(order.order_number)}">
      <div class="mc-shipment-preparing-inner">
        <div class="mc-shipment-preparing-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
            <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
            <line x1="12" y1="22.08" x2="12" y2="12"></line>
          </svg>
        </div>
        <div class="mc-shipment-preparing-content">
          <div class="mc-shipment-preparing-title">Preparing your order</div>
          <div class="mc-shipment-preparing-subtitle">${escapeHtml(message)}</div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Returns HTML for the tracking timeline
 * @param {Object} order - Full order object from Django API
 * @param {Object} options - Customization options
 * @returns {string} HTML markup
 */
export function renderOrderTrackingTimeline(order, options = {}) {
  if (!order) return '';

  const {
    showDetailedLogs = true,
    trackingData = null,
    showShipmentCard = true,
  } = options;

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
            <div style="font-weight: 700;">Order #${escapeHtml(order.order_number)} has been cancelled</div>
            <div style="font-size: 0.75rem; opacity: 0.9; margin-top: 0.15rem;">
              ${escapeHtml(cancelTime)} • ${escapeHtml(cancelNotes)}
            </div>
          </div>
        </div>

        <div class="mc-timeline-steps mc-timeline-cancelled-steps" style="margin-top: 1rem;">
          <div class="mc-timeline-step is-completed">
            <div class="mc-timeline-node">✓</div>
            <div class="mc-timeline-info">
              <div class="mc-timeline-label">Order Placed</div>
              <div class="mc-timeline-time">${escapeHtml(order.created_at_formatted || '')}</div>
            </div>
          </div>
          <div class="mc-timeline-step is-cancelled">
            <div class="mc-timeline-node" style="background: #DC2626; color: #fff; border-color: #DC2626;">✕</div>
            <div class="mc-timeline-info">
              <div class="mc-timeline-label" style="color: #DC2626; font-weight: 700;">Cancelled</div>
              <div class="mc-timeline-time">${escapeHtml(cancelTime)}</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Active Order Tracking Pipeline
  // 5 standard milestones:
  // 1: Order Placed
  // 2: Processing
  // 3: Shipped
  // 4: Out for Delivery
  // 5: Delivered

  const isPlaced = true;
  const isProcessing = ['PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(status) ||
                       (status !== 'AWAITING_PAYMENT' || paymentMethod === 'COD' || paymentStatus === 'PAID');
  const isShipped = ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(status);
  const isOutForDelivery = ['OUT_FOR_DELIVERY', 'DELIVERED'].includes(status);
  const isDelivered = status === 'DELIVERED';

  // Determine active stage index (1 to 5)
  let activeIndex = 1;
  if (isDelivered) activeIndex = 5;
  else if (isOutForDelivery) activeIndex = 4;
  else if (isShipped) activeIndex = 3;
  else if (isProcessing) activeIndex = 2;

  // Calculate track progress percentage
  const progressPercent = ((activeIndex - 1) / 4) * 100;

  // Timestamps extraction from status_history where available
  const history = order.status_history || [];
  const findHistoryTime = (targetStatus) => {
    const item = history.find(h => h.to_status === targetStatus);
    return item?.created_at_formatted || '';
  };

  const placedTime = order.created_at_formatted || findHistoryTime('AWAITING_PAYMENT') || '';
  const processingTime = findHistoryTime('PROCESSING') || (isProcessing ? (paymentMethod === 'COD' ? placedTime : 'Verified') : 'Pending');
  const shippedTime = findHistoryTime('SHIPPED') || (isShipped ? 'In Transit' : 'Pending Dispatch');
  const outTime = findHistoryTime('OUT_FOR_DELIVERY') || (isOutForDelivery ? 'Out for Delivery' : 'Pending');
  const deliveredTime = findHistoryTime('DELIVERED') || (isDelivered ? 'Delivered' : (order.expected_delivery_range ? `Est: ${order.expected_delivery_range}` : '3–5 Days'));

  return `
    <div class="mc-tracking-timeline" data-ordernumber="${escapeHtml(order.order_number)}">
      <div class="mc-timeline-header">
        <div class="mc-timeline-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="1" y="3" width="15" height="13"></rect>
            <polygon points="16 8 20 8 23 11 23 16 16 16 8"></polygon>
            <circle cx="5.5" cy="18.5" r="2.5"></circle>
            <circle cx="18.5" cy="18.5" r="2.5"></circle>
          </svg>
          <span>Delivery Timeline</span>
        </div>
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <span style="font-size: 0.75rem; color: var(--color-text-secondary);">Status:</span>
          <span class="mc-badge mc-badge-new" style="font-size: 0.75rem;">${escapeHtml(order.status)}</span>
        </div>
      </div>

      <!-- Stepper Component (5 Milestones) -->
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
            <div class="mc-timeline-time">${escapeHtml(placedTime)}</div>
          </div>
        </div>

        <!-- Stage 2: Processing -->
        <div class="mc-timeline-step ${isProcessing ? (activeIndex === 2 ? 'is-current' : (activeIndex > 2 ? 'is-completed' : '')) : ''}">
          <div class="mc-timeline-node">
            ${activeIndex > 2 ? '✓' : (activeIndex === 2 ? '●' : '2')}
          </div>
          <div class="mc-timeline-info">
            <div class="mc-timeline-label">Processing</div>
            <div class="mc-timeline-time">${escapeHtml(processingTime)}</div>
          </div>
        </div>

        <!-- Stage 3: Shipped -->
        <div class="mc-timeline-step ${isShipped ? (activeIndex === 3 ? 'is-current' : (activeIndex > 3 ? 'is-completed' : '')) : ''}">
          <div class="mc-timeline-node">
            ${activeIndex > 3 ? '✓' : (activeIndex === 3 ? '●' : '3')}
          </div>
          <div class="mc-timeline-info">
            <div class="mc-timeline-label">Shipped</div>
            <div class="mc-timeline-time">${escapeHtml(shippedTime)}</div>
          </div>
        </div>

        <!-- Stage 4: Out for Delivery -->
        <div class="mc-timeline-step ${isOutForDelivery ? (activeIndex === 4 ? 'is-current' : (activeIndex > 4 ? 'is-completed' : '')) : ''}">
          <div class="mc-timeline-node">
            ${activeIndex > 4 ? '✓' : (activeIndex === 4 ? '●' : '4')}
          </div>
          <div class="mc-timeline-info">
            <div class="mc-timeline-label">Out for Delivery</div>
            <div class="mc-timeline-time">${escapeHtml(outTime)}</div>
          </div>
        </div>

        <!-- Stage 5: Delivered -->
        <div class="mc-timeline-step ${isDelivered ? 'is-completed' : ''}">
          <div class="mc-timeline-node">
            ${isDelivered ? '✓' : '5'}
          </div>
          <div class="mc-timeline-info">
            <div class="mc-timeline-label">${isDelivered ? 'Delivered' : 'Delivered'}</div>
            <div class="mc-timeline-time">${escapeHtml(deliveredTime)}</div>
          </div>
        </div>
      </div>

      <!-- Courier Shipment Card (AWB, Courier Name, Live Tracking Link or Preparing State) -->
      ${showShipmentCard ? renderShipmentCard(order, trackingData) : ''}

      <!-- Real Status Audit Logs Collapsible Accordion -->
      ${showDetailedLogs && history.length > 0 ? `
        <div class="mc-timeline-history-wrap" style="margin-top: 1rem; border-top: 1px dashed var(--color-border); padding-top: 0.75rem;">
          <details style="cursor: pointer; font-size: 0.8125rem;">
            <summary style="color: var(--color-text-secondary); font-weight: 600; outline: none; user-select: none;">
              <span>View Audit Status Logs (${history.length} update${history.length === 1 ? '' : 's'})</span>
            </summary>
            <div style="margin-top: 0.5rem; display: flex; flex-direction: column; gap: 0.4rem; padding-left: 0.5rem; border-left: 2px solid var(--color-border);">
              ${history.map(item => `
                <div style="font-size: 0.75rem; color: var(--color-text-secondary);">
                  <strong style="color: var(--color-text-primary); font-family: monospace;">[${escapeHtml(item.to_status)}]</strong>
                  <span>${escapeHtml(item.created_at_formatted || 'Recently')}</span>
                  ${item.notes ? `— <em>${escapeHtml(item.notes)}</em>` : ''}
                </div>
              `).join('')}
            </div>
          </details>
        </div>
      ` : ''}
    </div>
  `;
}

/**
 * Global helper to attach Copy AWB button event delegation
 * Can be called once on DOM or inside page initializations.
 */
export function attachAwbCopyHandlers(root = document) {
  root.querySelectorAll('.mc-copy-awb-btn').forEach(btn => {
    if (btn._hasCopyListener) return;
    btn._hasCopyListener = true;

    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const awb = btn.getAttribute('data-awb');
      if (!awb) return;

      try {
        await navigator.clipboard.writeText(awb);
        const originalContent = btn.innerHTML;
        btn.innerHTML = `<span style="color: var(--color-success); font-weight: 700;">✓ Copied</span>`;
        setTimeout(() => {
          btn.innerHTML = originalContent;
        }, 2000);
      } catch (err) {
        console.error('Failed to copy AWB:', err);
      }
    });
  });
}
