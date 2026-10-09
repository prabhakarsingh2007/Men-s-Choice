/**
 * MEN'S CHOICE — Order Confirmation Controller
 */

import { createNavbar } from './components/navbar.js';
import { createFooter } from './components/footer.js';
import { getOrderDetails } from './services/order-service.js';

document.addEventListener('DOMContentLoaded', async () => {
  // Mount Header & Footer
  const navbarRoot = document.getElementById('navbar-root');
  if (navbarRoot) navbarRoot.replaceWith(createNavbar());

  const footerRoot = document.getElementById('footer-root');
  if (footerRoot) footerRoot.replaceWith(createFooter());

  const searchParams = new URLSearchParams(window.location.search);
  const orderNumber = searchParams.get('order_number');

  const confOrderNumEl = document.getElementById('conf-order-number');
  const detailsContainer = document.getElementById('confirmation-details-container');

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

  const order = result.order;

  detailsContainer.innerHTML = `
    <!-- Summary Header Card -->
    <div class="mc-card" style="padding: var(--space-6); margin-bottom: var(--space-6);">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: var(--space-4); border-bottom: 1px solid var(--color-border); padding-bottom: var(--space-4); margin-bottom: var(--space-4);">
        <div>
          <div style="font-size: 0.8125rem; color: var(--color-text-secondary);">Placed on ${new Date(order.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
          <div style="font-size: 1.1rem; font-weight: 700; margin-top: 0.2rem;">Status: <span class="mc-badge mc-badge-new">${order.status}</span></div>
        </div>
        <div>
          <div style="font-size: 0.8125rem; color: var(--color-text-secondary);">Payment Method</div>
          <div style="font-size: 0.9375rem; font-weight: 600;">${order.payment_method} (${order.payment_status})</div>
        </div>
      </div>

      <!-- Line Items List -->
      <h3 style="font-size: 1rem; font-weight: 700; margin-bottom: var(--space-3);">Ordered Items</h3>
      <div style="display: flex; flex-direction: column; gap: var(--space-3); margin-bottom: var(--space-6);">
        ${order.items.map(item => `
          <div style="display: flex; gap: 0.75rem; align-items: center; border-bottom: 1px solid var(--color-bg-soft); padding-bottom: 0.5rem;">
            <div style="width: 50px; height: 60px; border-radius: var(--radius-xs); overflow: hidden; background: var(--color-bg-soft); flex-shrink: 0;">
              <img src="${item.product_image || '/src/assets/products/jeans-1.jpg'}" alt="${item.product_name}" style="width: 100%; height: 100%; object-fit: cover;" />
            </div>
            <div style="flex: 1; min-width: 0;">
              <div style="font-size: 0.875rem; font-weight: 600;">${item.product_name}</div>
              <div style="font-size: 0.75rem; color: var(--color-text-secondary);">Size: ${item.size} | Color: ${item.color} | Qty: ${item.quantity}</div>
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
});
