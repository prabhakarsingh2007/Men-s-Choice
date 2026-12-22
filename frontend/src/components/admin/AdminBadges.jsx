import React from 'react';

export function formatStatusLabel(st) {
  if (!st) return '—';
  return st
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatAdminDate(dateStr) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch (_) {
    return dateStr;
  }
}

export function PaymentBadge({ status }) {
  const st = String(status || 'PENDING').toUpperCase();
  if (st === 'PAID') {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
        Paid
      </span>
    );
  }
  if (st === 'FAILED') {
    return (
      <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
      Pending
    </span>
  );
}

export function OrderStatusBadge({ status }) {
  const st = String(status || 'PROCESSING').toUpperCase();
  const styles = {
    DELIVERED: 'bg-emerald-100 text-emerald-800',
    SHIPPED: 'bg-blue-100 text-blue-800',
    OUT_FOR_DELIVERY: 'bg-indigo-100 text-indigo-800',
    CANCELLED: 'bg-red-100 text-red-800',
    PROCESSING: 'bg-slate-900 text-white',
    AWAITING_PAYMENT: 'bg-amber-100 text-amber-800',
    PENDING_PAYMENT: 'bg-amber-100 text-amber-800',
  };
  const label =
    st === 'AWAITING_PAYMENT' || st === 'PENDING_PAYMENT'
      ? 'Awaiting Payment'
      : formatStatusLabel(st);
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
        styles[st] || 'bg-slate-100 text-slate-700'
      }`}
    >
      {label}
    </span>
  );
}
