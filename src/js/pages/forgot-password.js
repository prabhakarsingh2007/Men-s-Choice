/**
 * MEN'S CHOICE — Forgot Password Page Controller
 */

import { createNavbar } from '../components/navbar.js';
import { createFooter } from '../components/footer.js';
import { requestPasswordReset } from '../services/auth-service.js';

document.addEventListener('DOMContentLoaded', () => {
  // Mount Header and Footer
  const navbarRoot = document.getElementById('navbar-root');
  if (navbarRoot) navbarRoot.replaceWith(createNavbar());

  const footerRoot = document.getElementById('footer-root');
  if (footerRoot) footerRoot.replaceWith(createFooter());

  const form = document.getElementById('forgot-password-form');
  const emailInput = document.getElementById('reset-email');
  const submitBtn = document.getElementById('reset-submit-btn');
  const alertBox = document.getElementById('reset-alert');
  const emailError = document.getElementById('email-error');

  if (emailInput) {
    emailInput.addEventListener('input', () => {
      if (alertBox) alertBox.style.display = 'none';
      if (emailError) emailError.textContent = '';
      emailInput.classList.remove('is-invalid');
    });
  }

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = emailInput.value.trim();

    if (!email) {
      emailError.textContent = 'Please enter your email address.';
      emailInput.classList.add('is-invalid');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailError.textContent = 'Please enter a valid email address.';
      emailInput.classList.add('is-invalid');
      return;
    }

    // Loading State
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="mc-spinner"></span> Processing Request...`;
    alertBox.style.display = 'none';

    try {
      const response = await requestPasswordReset(email);
      
      alertBox.className = response.success ? 'mc-auth-alert info' : 'mc-auth-alert error';
      alertBox.textContent = response.message;
      alertBox.style.display = 'block';

      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span class="mc-btn-text">Submit Reset Request</span>`;
    } catch (err) {
      alertBox.className = 'mc-auth-alert error';
      alertBox.textContent = err.message || 'An error occurred while sending the reset request.';
      alertBox.style.display = 'block';

      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span class="mc-btn-text">Submit Reset Request</span>`;
    }
  });
});
