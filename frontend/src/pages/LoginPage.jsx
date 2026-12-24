import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import { loginUser } from '../js/services/auth-service.js';

export default function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, authReady, refreshAuth, showToast } = useStore();

  const searchParams = new URLSearchParams(location.search);
  const rawRedirect = searchParams.get('redirect') || '';
  const safeRedirect = (() => {
    try {
      const decoded = decodeURIComponent(rawRedirect).trim();
      if (decoded.startsWith('/') && !decoded.startsWith('//') && !decoded.includes('://')) {
        return decoded;
      }
    } catch (_) {}
    return '/account';
  })();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [alertMsg, setAlertMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Sign In — MEN'S CHOICE";
    if (authReady && user?.isLoggedIn) {
      navigate(safeRedirect, { replace: true });
    }
  }, [authReady, user, navigate, safeRedirect]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const cleanEmail = email.trim();

    if (!cleanEmail) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      nextErrors.password = 'Please enter your password.';
    }

    setErrors(nextErrors);
    setAlertMsg('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const response = await loginUser({ email: cleanEmail, password, remember });
      if (response.success) {
        await refreshAuth();
        showToast('Signed in successfully! Redirecting...', 'success');
        setTimeout(() => {
          navigate(safeRedirect, { replace: true });
        }, 300);
      } else {
        setAlertMsg(response.message || 'Invalid email or password.');
        setSubmitting(false);
      }
    } catch (err) {
      setAlertMsg(err.message || 'An unexpected error occurred. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center bg-[#F7F7F7] px-4 py-12 max-sm:px-3 max-sm:py-8">
      <div className="w-full max-w-[440px] rounded border border-[#E5E7EB] bg-white p-8 shadow-sm max-sm:p-5">
        <div className="mb-6 text-center">
          <span className="inline-block text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B7280]">
            MEN&apos;S CHOICE
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#111111]">Welcome Back</h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Sign in to access your orders, saved addresses &amp; wishlist
          </p>
        </div>

        {alertMsg && (
          <div className="mb-4 rounded-xs border border-[#FCA5A5] bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]" role="alert">
            {alertMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[#111111]">
              Email Address <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrors((p) => ({ ...p, email: '' }));
                setAlertMsg('');
              }}
              placeholder="e.g. rahul@menschoice.in"
              autoComplete="email"
              className={`w-full rounded-xs border px-3.5 py-2.5 text-sm outline-none transition ${
                errors.email
                  ? 'border-[#DC2626] bg-[#FFFDFD]'
                  : 'border-[#E5E7EB] focus:border-[#111111]'
              }`}
            />
            {errors.email && <p className="mt-1 text-xs text-[#DC2626]">{errors.email}</p>}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-semibold text-[#111111]">
                Password <span className="text-[#DC2626]">*</span>
              </label>
              <Link to="/forgot-password" className="text-xs font-medium text-[#6B7280] hover:text-[#111111] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors((p) => ({ ...p, password: '' }));
                  setAlertMsg('');
                }}
                placeholder="Enter your password"
                autoComplete="current-password"
                className={`w-full rounded-xs border py-2.5 pl-3.5 pr-10 text-sm outline-none transition ${
                  errors.password
                    ? 'border-[#DC2626] bg-[#FFFDFD]'
                    : 'border-[#E5E7EB] focus:border-[#111111]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#6B7280] hover:text-[#111111]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs text-[#DC2626]">{errors.password}</p>}
          </div>

          <div className="flex items-center justify-between">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#6B7280]">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-4 w-4 accent-[#111111]"
              />
              <span>Keep me signed in</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-xs bg-[#111111] py-3 text-sm font-semibold text-white transition hover:bg-[#2B2B2B] disabled:opacity-60"
          >
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 border-t border-[#E5E7EB] pt-5 text-center text-sm text-[#6B7280]">
          New to MEN&apos;S CHOICE?{' '}
          <Link to="/register" className="font-semibold text-[#111111] hover:underline">
            Create an Account
          </Link>
        </div>
      </div>
    </div>
  );
}
