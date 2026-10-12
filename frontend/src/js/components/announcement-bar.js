/**
 * MEN'S CHOICE — Announcement Bar Component
 */

import { getIcon } from '../icons.js';

export function createAnnouncementBar() {
  const bar = document.createElement('div');
  bar.className = 'mc-announcement-bar';
  bar.innerHTML = `
    <div class="mc-announcement-container">
      <div class="mc-announcement-links" aria-label="Customer assurances">
        <a href="#returns" class="mc-announcement-link">
          ${getIcon('return', { size: 13 })} Easy 15-Day Returns
        </a>
        <a href="#secure" class="mc-announcement-link">
          ${getIcon('secure-payment', { size: 13 })} 100% Secure Payments
        </a>
      </div>

      <div class="mc-announcement-main">
        <span>${getIcon('truck', { size: 14 })}</span>
        <span>Free Delivery on Orders Above ₹999</span>
      </div>

      <div class="mc-announcement-links">
        <a href="#track" class="mc-announcement-link">
          ${getIcon('location', { size: 13 })} Track Order
        </a>
      </div>
    </div>
  `;
  return bar;
}
