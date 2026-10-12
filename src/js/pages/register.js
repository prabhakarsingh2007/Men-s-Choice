/**
 * MEN'S CHOICE — Register Page Controller
 */

import { createNavbar } from '../components/navbar.js';
import { createFooter } from '../components/footer.js';
import { registerUser, isAuthenticated } from '../services/auth-service.js';
import { showToast } from '../components/toast.js';

document.addEventListener('DOMContentLoaded', () => {
  // Mount Header and Footer
  const navbarRoot = document.getElementById('navbar-root');
  if (navbarRoot) navbarRoot.replaceWith(createNavbar());

  const footerRoot = document.getElementById('footer-root');
  if (footerRoot) footerRoot.replaceWith(createFooter());

  // Redirect if already logged in
  if (isAuthenticated()) {
    window.location.href = '/account.html';
    return;
  }

  const form = document.getElementById('register-form');
  const nameInput = document.getElementById('reg-name');
  const emailInput = document.getElementById('reg-email');
  const phoneInput = document.getElementById('reg-phone');
  const passwordInput = document.getElementById('reg-password');
  const confirmPasswordInput = document.getElementById('reg-confirm-password');
  const termsInput = document.getElementById('reg-terms');

  const passwordToggle = document.getElementById('reg-password-toggle');
  const eyeIcon = document.getElementById('reg-eye-icon');
  const submitBtn = document.getElementById('reg-submit-btn');
  const alertBox = document.getElementById('register-alert');

  const nameError = document.getElementById('name-error');
  const emailError = document.getElementById('email-error');
  const phoneError = document.getElementById('phone-error');
  const passwordError = document.getElementById('password-error');
  const confirmPasswordError = document.getElementById('confirm-password-error');
  const termsError = document.getElementById('terms-error');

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

  // Clear errors on input
  [nameInput, emailInput, phoneInput, passwordInput, confirmPasswordInput].forEach(input => {
    if (input) {
      input.addEventListener('input', () => {
        if (alertBox) alertBox.style.display = 'none';
        input.classList.remove('is-invalid');
      });
    }
  });

  if (termsInput) {
    termsInput.addEventListener('change', () => {
      if (termsError) termsError.textContent = '';
    });
  }

  // Form Submit Handler
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Clear previous errors
    [nameError, emailError, phoneError, passwordError, confirmPasswordError, termsError].forEach(el => {
      if (el) el.textContent = '';
    });

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const phone = phoneInput.value.trim();
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;
    const termsAccepted = termsInput.checked;

    let hasError = false;

    // Validate Name
    if (!name) {
      nameError.textContent = 'Please enter your full name.';
      nameInput.classList.add('is-invalid');
      hasError = true;
    }

    // Validate Email
    if (!email) {
      emailError.textContent = 'Please enter your email address.';
      emailInput.classList.add('is-invalid');
      hasError = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emailError.textContent = 'Please enter a valid email address.';
      emailInput.classList.add('is-invalid');
      hasError = true;
    }

    // Validate Phone
    if (!phone) {
      phoneError.textContent = 'Please enter your mobile number.';
      phoneInput.classList.add('is-invalid');
      hasError = true;
    } else if (!/^[+\d\s-]{10,15}$/.test(phone)) {
      phoneError.textContent = 'Please enter a valid mobile number (min 10 digits).';
      phoneInput.classList.add('is-invalid');
      hasError = true;
    }

    // Validate Password
    if (!password) {
      passwordError.textContent = 'Please enter a password.';
      passwordInput.classList.add('is-invalid');
      hasError = true;
    } else if (password.length < 8) {
      passwordError.textContent = 'Password must be at least 8 characters long.';
      passwordInput.classList.add('is-invalid');
      hasError = true;
    }

    // Validate Password Match
    if (!confirmPassword) {
      confirmPasswordError.textContent = 'Please confirm your password.';
      confirmPasswordInput.classList.add('is-invalid');
      hasError = true;
    } else if (password !== confirmPassword) {
      confirmPasswordError.textContent = 'Passwords do not match.';
      confirmPasswordInput.classList.add('is-invalid');
      hasError = true;
    }

    // Validate Terms
    if (!termsAccepted) {
      termsError.textContent = 'You must accept the Terms of Service and Privacy Policy to register.';
      hasError = true;
    }

    if (hasError) return;

    // Submit Loading State
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="mc-spinner"></span> Creating Account...`;
    alertBox.style.display = 'none';

    try {
      const response = await registerUser({ name, email, phone, password });
      if (response.success) {
        showToast('Account created successfully! Redirecting...', 'success');
        setTimeout(() => {
          window.location.href = '/account.html';
        }, 600);
      } else {
        alertBox.className = 'mc-auth-alert error';
        alertBox.textContent = response.message || 'Registration failed. Please try again.';
        alertBox.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<span class="mc-btn-text">Create Account</span>`;
      }
    } catch (err) {
      alertBox.className = 'mc-auth-alert error';
      alertBox.textContent = err.message || 'An unexpected error occurred. Please try again.';
      alertBox.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span class="mc-btn-text">Create Account</span>`;
    }
  });
});
