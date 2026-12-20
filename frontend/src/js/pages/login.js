/**
 * MEN'S CHOICE — Login Page Controller
 */

import { createNavbar } from '../components/navbar.js';
import { createFooter } from '../components/footer.js';
import { loginUser, isAuthenticated, checkAuthStatus } from '../services/auth-service.js';
import { showToast } from '../components/toast.js';

document.addEventListener('DOMContentLoaded', async () => {
  // Mount Header and Footer
  const navbarRoot = document.getElementById('navbar-root');
  if (navbarRoot) navbarRoot.replaceWith(createNavbar());

  const footerRoot = document.getElementById('footer-root');
  if (footerRoot) footerRoot.replaceWith(createFooter());

  // Await verified session status
  await checkAuthStatus();

  const searchParams = new URLSearchParams(window.location.search);
  const rawRedirect = searchParams.get('redirect') || '';
  const safeRedirect = (() => {
    try {
      const decoded = decodeURIComponent(rawRedirect).trim();
      if (decoded.startsWith('/') && !decoded.startsWith('//') && !decoded.includes('://')) {
        return decoded;
      }
    } catch (_) {}
    return '/account.html';
  })();
  const redirectTarget = safeRedirect;

  // Redirect if already logged in
  if (isAuthenticated()) {
    window.location.href = redirectTarget;
    return;
  }

  const form = document.getElementById('login-form');
  const emailInput = document.getElementById('login-email');
  const passwordInput = document.getElementById('login-password');
  const passwordToggle = document.getElementById('password-toggle');
  const eyeIcon = document.getElementById('eye-icon');
  const submitBtn = document.getElementById('login-submit-btn');
  const alertBox = document.getElementById('login-alert');

  const emailError = document.getElementById('email-error');
  const passwordError = document.getElementById('password-error');

  // Password Visibility Toggle
  if (passwordToggle && passwordInput && eyeIcon) {
    let isVisible = false;
    passwordToggle.addEventListener('click', () => {
      isVisible = !isVisible;
      passwordInput.type = isVisible ? 'text' : 'password';
      passwordToggle.setAttribute('aria-label', isVisible ? 'Hide password' : 'Show password');

      eyeIcon.innerHTML = isVisible
        ? `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>`
        : `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>`;
    });
  }

  // Input listener to clear errors
  [emailInput, passwordInput].forEach(input => {
    if (input) {
      input.addEventListener('input', () => {
        if (alertBox) alertBox.style.display = 'none';
        if (emailError) emailError.textContent = '';
        if (passwordError) passwordError.textContent = '';
        input.classList.remove('is-invalid');
      });
    }
  });

  // Form Submit Handler
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const remember = document.getElementById('login-remember')?.checked || false;

    let hasError = false;

    // Validate email
    if (!email) {
      emailError.textContent = 'Please enter your email address.';
      emailInput.classList.add('is-invalid');
      hasError = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailError.textContent = 'Please enter a valid email address.';
      emailInput.classList.add('is-invalid');
      hasError = true;
    }

    // Validate password
    if (!password) {
      passwordError.textContent = 'Please enter your password.';
      passwordInput.classList.add('is-invalid');
      hasError = true;
    }

    if (hasError) return;

    // Loading State
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="mc-spinner"></span> Signing In...`;
    alertBox.style.display = 'none';

    try {
      const response = await loginUser({ email, password, remember });
      if (response.success) {
        showToast('Signed in successfully! Redirecting...', 'success');
        setTimeout(() => {
          window.location.href = redirectTarget;
        }, 400);
      } else {
        alertBox.className = 'mc-auth-alert error';
        alertBox.textContent = response.message || 'Invalid email or password.';
        alertBox.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<span class="mc-btn-text">Sign In</span>`;
      }
    } catch (err) {
      alertBox.className = 'mc-auth-alert error';
      alertBox.textContent = err.message || 'An unexpected error occurred. Please try again.';
      alertBox.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span class="mc-btn-text">Sign In</span>`;
    }
  });
});
