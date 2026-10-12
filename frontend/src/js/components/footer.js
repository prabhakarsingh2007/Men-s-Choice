/**
 * MEN'S CHOICE — Footer Component
 * Reusable footer with brand identity, structured navigation, newsletter, and social links
 */

import { getIcon } from '../icons.js';

export function createFooter() {
  const footer = document.createElement('footer');
  footer.className = 'mc-footer';

  footer.innerHTML = `
    <div class="mc-footer-container">
      <div class="mc-footer-grid">
        <!-- Brand Info -->
        <div class="mc-footer-brand">
          <img src="/src/assets/logo/logo-white.svg" alt="MEN'S CHOICE" class="mc-footer-logo" />
          <p class="mc-footer-bio">
            Curated menswear designed with modern architectural precision, timeless cuts, and uncompromising craftsmanship. Your Style, Your Choice.
          </p>
          <div class="mc-footer-socials" aria-label="Follow MEN'S CHOICE on social media">
            <a href="https://instagram.com" class="mc-social-btn" aria-label="Instagram" target="_blank" rel="noopener noreferrer">
              ${getIcon('instagram', { size: 18 })}
            </a>
            <a href="https://facebook.com" class="mc-social-btn" aria-label="Facebook" target="_blank" rel="noopener noreferrer">
              ${getIcon('facebook', { size: 18 })}
            </a>
            <a href="https://x.com" class="mc-social-btn" aria-label="Twitter / X" target="_blank" rel="noopener noreferrer">
              ${getIcon('twitter', { size: 18 })}
            </a>
            <a href="https://youtube.com" class="mc-social-btn" aria-label="YouTube" target="_blank" rel="noopener noreferrer">
              ${getIcon('youtube', { size: 18 })}
            </a>
          </div>
        </div>

        <!-- Quick Links -->
        <div class="mc-footer-col">
          <h4 class="mc-footer-heading">Quick Links</h4>
          <ul class="mc-footer-links">
            <li><a href="#home" class="mc-footer-link">Home</a></li>
            <li><a href="#shop" class="mc-footer-link">Shop</a></li>
            <li><a href="#jeans" class="mc-footer-link">Jeans</a></li>
            <li><a href="#shirts" class="mc-footer-link">Shirts</a></li>
            <li><a href="#tshirts" class="mc-footer-link">T-Shirts</a></li>
            <li><a href="#new-arrivals" class="mc-footer-link">New Arrivals</a></li>
          </ul>
        </div>

        <!-- Help -->
        <div class="mc-footer-col">
          <h4 class="mc-footer-heading">Help</h4>
          <ul class="mc-footer-links">
            <li><a href="#faq" class="mc-footer-link">FAQ</a></li>
            <li><a href="#shipping" class="mc-footer-link">Shipping</a></li>
            <li><a href="#returns" class="mc-footer-link">Returns</a></li>
            <li><a href="#track" class="mc-footer-link">Track Order</a></li>
            <li><a href="#contact" class="mc-footer-link">Contact Us</a></li>
          </ul>
        </div>

        <!-- Legal -->
        <div class="mc-footer-col">
          <h4 class="mc-footer-heading">Legal</h4>
          <ul class="mc-footer-links">
            <li><a href="#privacy" class="mc-footer-link">Privacy Policy</a></li>
            <li><a href="#terms" class="mc-footer-link">Terms & Conditions</a></li>
            <li><a href="#refund" class="mc-footer-link">Refund Policy</a></li>
            <li><a href="#cookies" class="mc-footer-link">Cookie Policy</a></li>
          </ul>
        </div>

        <!-- Newsletter -->
        <div class="mc-footer-newsletter">
          <h4 class="mc-footer-heading">Newsletter</h4>
          <p>Subscribe for exclusive early drops, editorial features, and member-only styling previews.</p>
          <form class="mc-newsletter-form" id="mc-newsletter-form" onsubmit="event.preventDefault();">
            <div class="mc-newsletter-input-group">
              <input type="email" class="mc-newsletter-input" placeholder="Enter your email" required aria-label="Email address for newsletter" />
              <button type="submit" class="mc-newsletter-btn">Subscribe</button>
            </div>
            <span class="mc-newsletter-status" style="font-size: 0.75rem; color: #10B981; display: none;"></span>
          </form>
        </div>
      </div>

      <!-- Bottom Bar -->
      <div class="mc-footer-bottom">
        <div class="mc-footer-legal-copy">
          <span>&copy; ${new Date().getFullYear()} MEN'S CHOICE. All rights reserved.</span>
          <span>•</span>
          <span>Your Style, Your Choice.</span>
        </div>
        <div class="mc-payment-badges" aria-label="Supported payment options">
          <span class="mc-pay-badge">VISA</span>
          <span class="mc-pay-badge">MASTERCARD</span>
          <span class="mc-pay-badge">UPI</span>
          <span class="mc-pay-badge">RUPAY</span>
          <span class="mc-pay-badge">NET BANKING</span>
        </div>
      </div>
    </div>
  `;

  // Newsletter form submission feedback
  const form = footer.querySelector('#mc-newsletter-form');
  const input = form.querySelector('.mc-newsletter-input');
  const status = form.querySelector('.mc-newsletter-status');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (input.value && input.validity.valid) {
      status.style.display = 'block';
      status.textContent = 'Thank you for subscribing to MEN\'S CHOICE.';
      input.value = '';
      setTimeout(() => {
        status.style.display = 'none';
      }, 4000);
    }
  });

  return footer;
}
