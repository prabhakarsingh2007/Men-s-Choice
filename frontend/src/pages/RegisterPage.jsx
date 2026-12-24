import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import { registerUser } from '../js/services/auth-service.js';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { user, authReady, refreshAuth, showToast } = useStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [alertMsg, setAlertMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Create Account — MEN'S CHOICE";
    if (authReady && user?.isLoggedIn) {
      navigate('/account', { replace: true });
    }
  }, [authReady, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};

    if (!name.trim()) nextErrors.name = 'Please enter your full name.';
    if (!email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!phone.trim()) {
      nextErrors.phone = 'Please enter your mobile number.';
    } else if (!/^[+\d\s-]{10,15}$/.test(phone.trim())) {
      nextErrors.phone = 'Please enter a valid mobile number (min 10 digits).';
    }

    if (!password) {
      nextErrors.password = 'Please enter a password.';
    } else if (password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters long.';
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your password.';
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (!terms) {
      nextErrors.terms = 'You must accept the Terms of Service and Privacy Policy to register.';
    }

    setErrors(nextErrors);
    setAlertMsg('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const response = await registerUser({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      if (response.success) {
        await refreshAuth();
        showToast('Account created successfully! Redirecting...', 'success');
        setTimeout(() => {
          navigate('/account', { replace: true });
        }, 400);
      } else {
        setAlertMsg(response.message || 'Registration failed. Please try again.');
        setSubmitting(false);
      }
    } catch (err) {
      setAlertMsg(err.message || 'An unexpected error occurred. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center bg-[#F7F7F7] px-4 py-12 max-sm:px-3 max-sm:py-8">
      <div className="w-full max-w-[460px] rounded border border-[#E5E7EB] bg-white p-8 shadow-sm max-sm:p-5">
        <div className="mb-6 text-center">
          <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B7280]">
            MEN&apos;S CHOICE
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#111111]">Create Your Account</h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Join for tailored styling recommendations, order tracking &amp; VIP drops
          </p>
        </div>

        {alertMsg && (
          <div className="mb-4 rounded-xs border border-[#FCA5A5] bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]" role="alert">
            {alertMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-semibold text-[#111111]">
              Full Name <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors((p) => ({ ...p, name: '' }));
                setAlertMsg('');
              }}
              placeholder="e.g. Rahul Sharma"
              autoComplete="name"
              className={`w-full rounded-xs border px-3.5 py-2.5 text-sm outline-none ${
                errors.name ? 'border-[#DC2626]' : 'border-[#E5E7EB] focus:border-[#111111]'
              }`}
            />
            {errors.name && <p className="mt-1 text-xs text-[#DC2626]">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-xs font-semibold text-[#111111]">
              Email Address <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrors((p) => ({ ...p, email: '' }));
                setAlertMsg('');
              }}
              placeholder="e.g. rahul@example.com"
              autoComplete="email"
              className={`w-full rounded-xs border px-3.5 py-2.5 text-sm outline-none ${
                errors.email ? 'border-[#DC2626]' : 'border-[#E5E7EB] focus:border-[#111111]'
              }`}
            />
            {errors.email && <p className="mt-1 text-xs text-[#DC2626]">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="reg-phone" className="mb-1.5 block text-xs font-semibold text-[#111111]">
              Mobile Number <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setErrors((p) => ({ ...p, phone: '' }));
                setAlertMsg('');
              }}
              placeholder="e.g. 9876543210"
              autoComplete="tel"
              className={`w-full rounded-xs border px-3.5 py-2.5 text-sm outline-none ${
                errors.phone ? 'border-[#DC2626]' : 'border-[#E5E7EB] focus:border-[#111111]'
              }`}
            />
            {errors.phone && <p className="mt-1 text-xs text-[#DC2626]">{errors.phone}</p>}
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold text-[#111111]">
              Password <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors((p) => ({ ...p, password: '' }));
                  setAlertMsg('');
                }}
                placeholder="Min 8 characters"
                autoComplete="new-password"
                className={`w-full rounded-xs border py-2.5 pl-3.5 pr-10 text-sm outline-none ${
                  errors.password ? 'border-[#DC2626]' : 'border-[#E5E7EB] focus:border-[#111111]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#6B7280]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs text-[#DC2626]">{errors.password}</p>}
          </div>

          <div>
            <label htmlFor="reg-confirm-password" className="mb-1.5 block text-xs font-semibold text-[#111111]">
              Confirm Password <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="reg-confirm-password"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setErrors((p) => ({ ...p, confirmPassword: '' }));
                setAlertMsg('');
              }}
              placeholder="Re-enter password"
              autoComplete="new-password"
              className={`w-full rounded-xs border px-3.5 py-2.5 text-sm outline-none ${
                errors.confirmPassword ? 'border-[#DC2626]' : 'border-[#E5E7EB] focus:border-[#111111]'
              }`}
            />
            {errors.confirmPassword && <p className="mt-1 text-xs text-[#DC2626]">{errors.confirmPassword}</p>}
          </div>

          <div>
            <label className="inline-flex cursor-pointer items-start gap-2 text-xs text-[#6B7280]">
              <input
                type="checkbox"
                checked={terms}
                onChange={(e) => {
                  setTerms(e.target.checked);
                  setErrors((p) => ({ ...p, terms: '' }));
                }}
                className="mt-0.5 h-4 w-4 accent-[#111111]"
              />
              <span>
                I agree to MEN&apos;S CHOICE Terms of Service &amp; Privacy Policy.
              </span>
            </label>
            {errors.terms && <p className="mt-1 text-xs text-[#DC2626]">{errors.terms}</p>}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-xs bg-[#111111] py-3 text-sm font-semibold text-white transition hover:bg-[#2B2B2B] disabled:opacity-60"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="mt-6 border-t border-[#E5E7EB] pt-5 text-center text-sm text-[#6B7280]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#111111] hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
