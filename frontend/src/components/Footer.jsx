import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import logoWhite from '../assets/logo/logo-white.svg';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleNewsletter = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail('');
    setTimeout(() => setSubscribed(false), 4000);
  };

  return (
    <footer className="border-t border-[#2B2B2B] bg-[#111111] pb-8 pt-16 text-white max-sm:pt-10">
      <div className="mx-auto max-w-[1360px] px-6 max-md:px-4">
        <div className="mb-12 grid grid-cols-[2fr_1fr_1fr_1fr_2fr] gap-8 max-lg:grid-cols-3 max-lg:gap-6 max-sm:mb-8 max-sm:grid-cols-1 max-sm:gap-6">
          {/* Brand Info */}
          <div className="flex flex-col gap-4">
            <img src={logoWhite} alt="MEN'S CHOICE" className="h-[38px] w-auto self-start" />
            <p className="max-w-[320px] text-sm leading-relaxed text-[#9CA3AF]">
              Curated menswear designed with modern architectural precision, timeless cuts, and uncompromising craftsmanship. Your Style, Your Choice.
            </p>
            <div className="mt-2 flex gap-3" aria-label="Follow MEN'S CHOICE on social media">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="flex h-9 w-9 items-center justify-center rounded-xs bg-[#2B2B2B] text-white transition-all hover:-translate-y-0.5 hover:bg-white hover:text-[#111111]"
              >
                <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="flex h-9 w-9 items-center justify-center rounded-xs bg-[#2B2B2B] text-white transition-all hover:-translate-y-0.5 hover:bg-white hover:text-[#111111]"
              >
                <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Twitter / X"
                className="flex h-9 w-9 items-center justify-center rounded-xs bg-[#2B2B2B] text-white transition-all hover:-translate-y-0.5 hover:bg-white hover:text-[#111111]"
              >
                <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
                </svg>
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="flex h-9 w-9 items-center justify-center rounded-xs bg-[#2B2B2B] text-white transition-all hover:-translate-y-0.5 hover:bg-white hover:text-[#111111]"
              >
                <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
                  <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
                </svg>
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="flex flex-col gap-4">
            <h4 className="font-display text-sm font-bold uppercase tracking-[0.08em] text-white">Quick Links</h4>
            <ul className="flex flex-col gap-2.5">
              {[
                { label: 'Home', to: '/' },
                { label: 'Shop', to: '/shop' },
                { label: 'Jeans', to: '/shop?category=Jeans' },
                { label: 'Shirts', to: '/shop?category=Shirts' },
                { label: 'T-Shirts', to: '/shop?category=T-Shirts' },
                { label: 'New Arrivals', to: '/shop?sort=newest' },
              ].map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="inline-block text-sm text-[#9CA3AF] transition-all hover:translate-x-0.5 hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Help */}
          <div className="flex flex-col gap-4">
            <h4 className="font-display text-sm font-bold uppercase tracking-[0.08em] text-white">Help</h4>
            <ul className="flex flex-col gap-2.5">
              <li><Link to="/shop" className="inline-block text-sm text-[#9CA3AF] transition-all hover:translate-x-0.5 hover:text-white">FAQ</Link></li>
              <li><Link to="/shop" className="inline-block text-sm text-[#9CA3AF] transition-all hover:translate-x-0.5 hover:text-white">Shipping</Link></li>
              <li><Link to="/shop" className="inline-block text-sm text-[#9CA3AF] transition-all hover:translate-x-0.5 hover:text-white">Returns</Link></li>
              <li><Link to="/account?tab=orders" className="inline-block text-sm text-[#9CA3AF] transition-all hover:translate-x-0.5 hover:text-white">Track Order</Link></li>
              <li><Link to="/account" className="inline-block text-sm text-[#9CA3AF] transition-all hover:translate-x-0.5 hover:text-white">Contact Us</Link></li>
            </ul>
          </div>

          {/* Legal */}
          <div className="flex flex-col gap-4">
            <h4 className="font-display text-sm font-bold uppercase tracking-[0.08em] text-white">Legal</h4>
            <ul className="flex flex-col gap-2.5">
              <li><a href="#privacy" className="inline-block text-sm text-[#9CA3AF] transition-all hover:translate-x-0.5 hover:text-white">Privacy Policy</a></li>
              <li><a href="#terms" className="inline-block text-sm text-[#9CA3AF] transition-all hover:translate-x-0.5 hover:text-white">Terms &amp; Conditions</a></li>
              <li><a href="#refund" className="inline-block text-sm text-[#9CA3AF] transition-all hover:translate-x-0.5 hover:text-white">Refund Policy</a></li>
              <li><a href="#cookies" className="inline-block text-sm text-[#9CA3AF] transition-all hover:translate-x-0.5 hover:text-white">Cookie Policy</a></li>
            </ul>
          </div>

          {/* Newsletter */}
          <div className="flex flex-col gap-4 max-lg:col-span-2 max-sm:col-span-1">
            <h4 className="font-display text-sm font-bold uppercase tracking-[0.08em] text-white">Newsletter</h4>
            <p className="text-sm leading-normal text-[#9CA3AF]">
              Subscribe for exclusive early drops, editorial features, and member-only styling previews.
            </p>
            <form onSubmit={handleNewsletter} className="flex flex-col gap-2">
              <div className="flex gap-2 max-[480px]:flex-col">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  aria-label="Email address for newsletter"
                  className="min-w-0 flex-1 rounded-xs border border-white/15 bg-[#2B2B2B] px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-[#6B7280] focus:border-white"
                />
                <button
                  type="submit"
                  className="cursor-pointer whitespace-nowrap rounded-xs bg-white px-5 py-3 text-sm font-semibold text-[#111111] transition-all hover:-translate-y-px hover:bg-[#E5E7EB] max-[480px]:w-full"
                >
                  Subscribe
                </button>
              </div>
              {subscribed && (
                <span className="text-xs text-[#10B981]">
                  Thank you for subscribing to MEN&apos;S CHOICE.
                </span>
              )}
            </form>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-8 text-[13px] text-[#6B7280] max-[480px]:flex-col max-[480px]:items-start">
          <div className="flex items-center gap-2">
            <span>&copy; {new Date().getFullYear()} MEN&apos;S CHOICE. All rights reserved.</span>
            <span>&bull;</span>
            <span>Your Style, Your Choice.</span>
          </div>
          <div className="flex flex-wrap items-center gap-2" aria-label="Supported payment options">
            {['VISA', 'MASTERCARD', 'UPI', 'RUPAY', 'NET BANKING'].map((badge) => (
              <span
                key={badge}
                className="rounded-xs border border-white/10 bg-[#2B2B2B] px-2.5 py-1 text-[11px] font-bold tracking-[0.05em] text-[#D1D5DB]"
              >
                {badge}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
