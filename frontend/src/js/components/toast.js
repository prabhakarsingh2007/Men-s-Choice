/**
 * MEN'S CHOICE — Toast Notification System
 * Non-intrusive, luxury feedback notifications
 */

import { getIcon } from '../icons.js';

let toastContainer = null;

function getToastContainer() {
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.className = 'mc-toast-container';
    toastContainer.setAttribute('aria-live', 'polite');
    toastContainer.setAttribute('aria-atomic', 'true');
    document.body.appendChild(toastContainer);
  }
  return toastContainer;
}

export function showToast(message, type = 'success', duration = 3000) {
  const container = getToastContainer();

  const toast = document.createElement('div');
  toast.className = `mc-toast mc-toast-${type}`;

  const iconName = type === 'success' ? 'check' : (type === 'error' ? 'close' : 'shopping-bag');

  toast.innerHTML = `
    <span class="mc-toast-icon">${getIcon(iconName, { size: 16 })}</span>
    <span class="mc-toast-message">${message}</span>
    <button type="button" class="mc-toast-close" aria-label="Dismiss toast">
      ${getIcon('close', { size: 14 })}
    </button>
  `;

  const closeBtn = toast.querySelector('.mc-toast-close');
  closeBtn.addEventListener('click', () => {
    toast.classList.add('is-hiding');
    setTimeout(() => toast.remove(), 250);
  });

  container.appendChild(toast);

  // Trigger entrance animation
  requestAnimationFrame(() => {
    toast.classList.add('is-visible');
  });

  // Auto hide after duration
  setTimeout(() => {
    if (toast.parentNode) {
      toast.classList.add('is-hiding');
      setTimeout(() => toast.remove(), 250);
    }
  }, duration);
}
