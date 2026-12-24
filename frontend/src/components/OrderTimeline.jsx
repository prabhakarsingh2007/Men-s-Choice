import React, { useState } from 'react';
import { Clock, Copy, ExternalLink, Package, Truck } from 'lucide-react';

export function ShipmentCard({ order, trackingData = null }) {
  const [copied, setCopied] = useState(false);

  if (!order) return null;

  const hasShipment = Boolean((trackingData && trackingData.has_shipment) || order.shiprocket_awb);
  const courierName = (trackingData && trackingData.courier_name) || order.shiprocket_courier_name || '';
  const awbCode = (trackingData && trackingData.awb_code) || order.shiprocket_awb || '';
  const trackingUrl = (trackingData && trackingData.tracking_url) || order.shiprocket_tracking_url || '';
  const currentStatus = (trackingData && trackingData.current_status) || order.shiprocket_status || '';
  const scans = trackingData && Array.isArray(trackingData.scans) ? trackingData.scans : [];

  const handleCopyAwb = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!awbCode) return;
    try {
      await navigator.clipboard.writeText(awbCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy AWB:', err);
    }
  };

  if (hasShipment) {
    return (
      <div className="mt-4 rounded-md border border-[#E5E7EB] bg-[#FAFAFA] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#111111] text-white">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#111111]">
                <span>{courierName || 'Standard Express Logistics'}</span>
                {currentStatus && (
                  <span className="inline-flex rounded-xs bg-[#111111] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                    {currentStatus.replace(/_/g, ' ')}
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
                <span>AWB Tracking No:</span>
                <code className="rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 font-mono text-[#111111]">
                  {awbCode}
                </code>
                <button
                  type="button"
                  onClick={handleCopyAwb}
                  title="Copy tracking code"
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-xs font-medium text-[#111111] transition hover:bg-[#F7F7F7]"
                >
                  {copied ? (
                    <span className="font-bold text-[#16A34A]">✓ Copied</span>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {trackingUrl && (
            <a
              href={trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xs border border-[#111111] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] transition hover:bg-[#111111] hover:text-white"
            >
              <span>Courier Portal</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {scans.length > 0 && (
          <div className="mt-3 border-t border-[#E5E7EB] pt-3">
            <details open className="text-xs">
              <summary className="flex cursor-pointer items-center justify-between font-semibold text-[#111111] select-none">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  <strong>Courier Activity Scans ({scans.length})</strong>
                </span>
                <span className="text-[11px] font-normal text-[#6B7280]">Verified from Logistics Partner</span>
              </summary>
              <div className="mt-3 flex flex-col gap-2.5 pl-1">
                {scans.map((scan, idx) => (
                  <div key={idx} className="flex items-start gap-2.5">
                    <div className="mt-1 flex flex-col items-center">
                      <div className={`h-2.5 w-2.5 rounded-full ${idx === 0 ? 'bg-[#111111]' : 'bg-[#D1D5DB]'}`} />
                      {idx < scans.length - 1 && <div className="mt-1 h-5 w-0.5 bg-[#E5E7EB]" />}
                    </div>
                    <div>
                      <div className={`font-medium ${idx === 0 ? 'text-[#111111]' : 'text-[#6B7280]'}`}>
                        {scan.activity || 'Package in transit'}
                      </div>
                      <div className="text-[11px] text-[#9CA3AF]">
                        {scan.location}
                        {scan.location && scan.date ? ' • ' : ''}
                        {scan.date}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </details>
          </div>
        )}
      </div>
    );
  }

  const message =
    trackingData?.message ||
    'Preparing your order at our fulfillment center. Courier details and AWB tracking link will appear here once dispatched.';

  return (
    <div className="mt-4 rounded-md border border-dashed border-[#D1D5DB] bg-[#FAFAFA] p-3.5">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#F3F4F6] text-[#4B5563]">
          <Package className="h-5 w-5" />
        </div>
        <div>
          <div className="text-xs font-bold text-[#111111]">Preparing your order</div>
          <div className="mt-0.5 text-xs text-[#6B7280]">{message}</div>
        </div>
      </div>
    </div>
  );
}

export default function OrderTimeline({
  order,
  trackingData = null,
  showDetailedLogs = true,
  showShipmentCard = true,
}) {
  if (!order) return null;

  const status = (order.status || 'AWAITING_PAYMENT').toUpperCase();
  const paymentStatus = (order.payment_status || 'UNPAID').toUpperCase();
  const paymentMethod = (order.payment_method || 'COD').toUpperCase();
  const history = order.status_history || [];

  if (status === 'CANCELLED') {
    const cancelHistory = history.find((h) => h.to_status === 'CANCELLED');
    const cancelTime = cancelHistory?.created_at_formatted || 'Order Cancelled';
    const cancelNotes = cancelHistory?.notes || 'Order was cancelled and reserved stock restored.';

    return (
      <div className="mt-4 rounded-md border border-[#E5E7EB] bg-white p-4">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#111111]">
            <span>Order Tracking — Cancelled</span>
          </div>
          <span className="inline-flex rounded-xs bg-[#DC2626] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            CANCELLED
          </span>
        </div>

        <div className="mt-3 flex items-start gap-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] p-3 text-sm text-[#991B1B]">
          <span className="text-lg">🚫</span>
          <div>
            <div className="font-bold">Order #{order.order_number} has been cancelled</div>
            <div className="mt-0.5 text-xs opacity-90">
              {cancelTime} &bull; {cancelNotes}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 max-sm:grid-cols-1 max-sm:gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#111111] text-xs font-bold text-white">
              ✓
            </div>
            <div>
              <div className="text-xs font-semibold text-[#111111]">Order Placed</div>
              <div className="text-[11px] text-[#6B7280]">{order.created_at_formatted || ''}</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#DC2626] text-xs font-bold text-white">
              ✕
            </div>
            <div>
              <div className="text-xs font-bold text-[#DC2626]">Cancelled</div>
              <div className="text-[11px] text-[#6B7280]">{cancelTime}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isProcessing =
    ['PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(status) ||
    status !== 'AWAITING_PAYMENT' ||
    paymentMethod === 'COD' ||
    paymentStatus === 'PAID';
  const isShipped = ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(status);
  const isOutForDelivery = ['OUT_FOR_DELIVERY', 'DELIVERED'].includes(status);
  const isDelivered = status === 'DELIVERED';

  let activeIndex = 1;
  if (isDelivered) activeIndex = 5;
  else if (isOutForDelivery) activeIndex = 4;
  else if (isShipped) activeIndex = 3;
  else if (isProcessing) activeIndex = 2;

  const progressPercent = ((activeIndex - 1) / 4) * 100;

  const findHistoryTime = (targetStatus) => history.find((h) => h.to_status === targetStatus)?.created_at_formatted || '';

  const steps = [
    {
      idx: 1,
      label: 'Order Placed',
      time: order.created_at_formatted || findHistoryTime('AWAITING_PAYMENT') || '',
      done: true,
    },
    {
      idx: 2,
      label: 'Processing',
      time: findHistoryTime('PROCESSING') || (isProcessing ? (paymentMethod === 'COD' ? order.created_at_formatted || '' : 'Verified') : 'Pending'),
      done: isProcessing,
    },
    {
      idx: 3,
      label: 'Shipped',
      time: findHistoryTime('SHIPPED') || (isShipped ? 'In Transit' : 'Pending Dispatch'),
      done: isShipped,
    },
    {
      idx: 4,
      label: 'Out for Delivery',
      time: findHistoryTime('OUT_FOR_DELIVERY') || (isOutForDelivery ? 'Out for Delivery' : 'Pending'),
      done: isOutForDelivery,
    },
    {
      idx: 5,
      label: 'Delivered',
      time: findHistoryTime('DELIVERED') || (isDelivered ? 'Delivered' : order.expected_delivery_range ? `Est: ${order.expected_delivery_range}` : '3–5 Days'),
      done: isDelivered,
    },
  ];

  return (
    <div className="mt-4 rounded-md border border-[#E5E7EB] bg-white p-4 max-sm:p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#111111]">
          <Truck className="h-4 w-4" />
          <span>Delivery Timeline</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#6B7280]">Status:</span>
          <span className="inline-flex rounded-xs bg-[#111111] px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white">
            {order.status}
          </span>
        </div>
      </div>

      {/* 5-Stage Progress Stepper */}
      <div className="relative mt-5 grid grid-cols-5 gap-2 max-sm:grid-cols-1 max-sm:gap-3">
        <div className="absolute left-[10%] right-[10%] top-3.5 h-0.5 bg-[#E5E7EB] max-sm:hidden">
          <div className="h-full bg-[#111111] transition-all duration-500" style={{ width: `${progressPercent}%` }} />
        </div>

        {steps.map((step) => {
          const isCompleted = activeIndex > step.idx || (step.idx === 5 && isDelivered);
          const isCurrent = activeIndex === step.idx && !(step.idx === 5 && isDelivered);
          return (
            <div key={step.idx} className="relative z-[1] flex flex-col items-center text-center max-sm:flex-row max-sm:text-left max-sm:gap-3">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition ${
                  isCompleted
                    ? 'border-[#111111] bg-[#111111] text-white'
                    : isCurrent
                    ? 'border-[#111111] bg-white text-[#111111]'
                    : 'border-[#E5E7EB] bg-white text-[#9CA3AF]'
                }`}
              >
                {isCompleted ? '✓' : isCurrent ? '●' : step.idx}
              </div>
              <div className="mt-2 max-sm:mt-0">
                <div className={`text-xs font-semibold ${step.done ? 'text-[#111111]' : 'text-[#9CA3AF]'}`}>
                  {step.label}
                </div>
                <div className="mt-0.5 text-[11px] text-[#6B7280]">{step.time}</div>
              </div>
            </div>
          );
        })}
      </div>

      {showShipmentCard && <ShipmentCard order={order} trackingData={trackingData} />}

      {showDetailedLogs && history.length > 0 && (
        <div className="mt-4 border-t border-dashed border-[#E5E7EB] pt-3">
          <details className="cursor-pointer text-[13px]">
            <summary className="font-semibold text-[#6B7280] select-none">
              View Audit Status Logs ({history.length} update{history.length === 1 ? '' : 's'})
            </summary>
            <div className="mt-2 flex flex-col gap-1.5 border-l-2 border-[#E5E7EB] pl-2.5">
              {history.map((item, idx) => (
                <div key={idx} className="text-xs text-[#6B7280]">
                  <strong className="font-mono text-[#111111]">[{item.to_status}]</strong>{' '}
                  <span>{item.created_at_formatted || 'Recently'}</span>
                  {item.notes && (
                    <span>
                      {' '}
                      — <em>{item.notes}</em>
                    </span>
                  )}
                </div>
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
