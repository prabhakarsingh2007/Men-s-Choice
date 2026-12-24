import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../js/services/auth-service.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [alertState, setAlertState] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Reset Password — MEN'S CHOICE";
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clean = email.trim();
    if (!clean) {
      setError('Please enter your email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError('');
    setAlertState(null);
    setSubmitting(true);

    try {
      const response = await requestPasswordReset(clean);
      setAlertState({
        ok: response.success,
        message: response.message,
      });
    } catch (err) {
      setAlertState({
        ok: false,
        message: err.message || 'An error occurred while sending the reset request.',
      });
    } finally {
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
          <h1 className="mt-1 font-display text-2xl font-bold text-[#111111]">Reset Password</h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Enter the email address associated with your account to request a reset
          </p>
        </div>

        {alertState && (
          <div
            role="alert"
            className={`mb-4 rounded-xs border px-3.5 py-2.5 text-xs font-medium ${
              alertState.ok
                ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]'
                : 'border-[#FCA5A5] bg-[#FEE2E2] text-[#991B1B]'
            }`}
          >
            {alertState.message}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="mb-1.5 block text-xs font-semibold text-[#111111]">
              Email Address <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="reset-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError('');
                setAlertState(null);
              }}
              placeholder="e.g. rahul@example.com"
              className={`w-full rounded-xs border px-3.5 py-2.5 text-sm outline-none ${
                error ? 'border-[#DC2626]' : 'border-[#E5E7EB] focus:border-[#111111]'
              }`}
            />
            {error && <p className="mt-1 text-xs text-[#DC2626]">{error}</p>}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-xs bg-[#111111] py-3 text-sm font-semibold text-white transition hover:bg-[#2B2B2B] disabled:opacity-60"
          >
            {submitting ? 'Processing Request...' : 'Submit Reset Request'}
          </button>
        </form>

        <div className="mt-6 border-t border-[#E5E7EB] pt-5 text-center text-sm text-[#6B7280]">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-[#111111] hover:underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
