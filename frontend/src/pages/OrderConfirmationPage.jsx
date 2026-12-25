import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, Check, Clock, Download, X } from 'lucide-react';
import CancelOrderModal from '../components/CancelOrderModal.jsx';

const fallbackJeansImg = '/products/jeans-1.webp';
import OrderTimeline from '../components/OrderTimeline.jsx';
import { useStore } from '../context/StoreContext.jsx';
import {
  createRazorpayOrder,
  downloadOrderInvoice,
  getOrderDetails,
  verifyRazorpayPayment,
} from '../js/services/order-service.js';
import { loadRazorpaySdk } from '../js/services/razorpay-loader.js';
import { trackPurchase } from '../js/services/analytics.js';

export default function OrderConfirmationPage() {
  const location = useLocation();
  const { authReady, clearCart, showToast } = useStore();

  const orderNumber = new URLSearchParams(location.search).get('order_number') || '';
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [paymentBanner, setPaymentBanner] = useState(null);
  const [retrying, setRetrying] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [cancelModalOrder, setCancelModalOrder] = useState(null);

  const loadOrder = useCallback(async () => {
    if (!orderNumber) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await getOrderDetails(orderNumber);
    if (res.success && res.order) {
      setOrder(res.order);
      setErrorMsg('');
    } else {
      setErrorMsg(res.message || 'You may not have permission to view this order.');
    }
    setLoading(false);
  }, [orderNumber]);

  useEffect(() => {
    document.title = orderNumber ? `Order #${orderNumber} — MEN'S CHOICE` : "Order Confirmation — MEN'S CHOICE";
    if (authReady) loadOrder();
  }, [authReady, loadOrder, orderNumber]);

  useEffect(() => {
    if (order && String(order.payment_status || '').toUpperCase() === 'PAID') {
      trackPurchase(order);
    }
  }, [order]);

  const handleDownloadPdf = async () => {
    if (!order) return;
    setDownloadingPdf(true);
    const dlRes = await downloadOrderInvoice(order.order_number);
    if (!dlRes.success) {
      showToast(dlRes.message || 'Could not download PDF bill.', 'error');
    } else {
      showToast(`Invoice PDF downloaded for Order #${order.order_number}.`, 'success');
    }
    setDownloadingPdf(false);
  };

  const handleRetryPayment = async () => {
    if (!order) return;
    setRetrying(true);
    setPaymentBanner({
      title: 'Processing Payment',
      desc: 'Initializing Razorpay Test Mode Checkout...',
    });

    const rzpRes = await createRazorpayOrder(order.order_number);
    if (!rzpRes.success || !rzpRes.data) {
      setPaymentBanner({
        title: 'Payment Failed',
        desc: rzpRes.message || 'Could not initialize Razorpay checkout.',
      });
      showToast(rzpRes.message || 'Payment Failed.', 'error');
      setRetrying(false);
      return;
    }

    const rzpData = rzpRes.data;
    const sdkLoaded = await loadRazorpaySdk();
    if (!sdkLoaded || typeof window.Razorpay !== 'function') {
      setPaymentBanner({
        title: 'Payment Failed',
        desc: 'Razorpay Checkout SDK is unavailable.',
      });
      showToast('Razorpay Checkout SDK not available.', 'error');
      setRetrying(false);
      return;
    }

    const options = {
      key: rzpData.key_id,
      amount: rzpData.amount,
      currency: rzpData.currency || 'INR',
      name: "MEN'S CHOICE",
      description: `Order #${rzpData.order_number} (Test Mode)`,
      order_id: rzpData.razorpay_order_id,
      prefill: {
        name: rzpData.customer_name,
        email: rzpData.customer_email,
        contact: rzpData.customer_phone,
      },
      theme: { color: '#111111' },
      handler: async (response) => {
        setPaymentBanner({
          title: 'Processing Payment',
          desc: 'Verifying payment signature with server...',
        });
        showToast('Processing Payment...', 'info');
        const verifyRes = await verifyRazorpayPayment({
          orderNumber: rzpData.order_number,
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });

        if (verifyRes.success) {
          clearCart();
          setPaymentBanner(null);
          showToast('Payment Successful!', 'success');
          if (verifyRes.order) setOrder(verifyRes.order);
          else await loadOrder();
        } else {
          setPaymentBanner({
            title: 'Payment Failed',
            desc: verifyRes.message || 'Payment verification failed.',
          });
          showToast(verifyRes.message || 'Payment Failed.', 'error');
        }
        setRetrying(false);
      },
      modal: {
        ondismiss: () => {
          setPaymentBanner({
            title: 'Payment Failed',
            desc: 'Payment window closed. Click Retry Payment to complete your order.',
          });
          showToast('Payment window closed.', 'info');
          setRetrying(false);
        },
      },
    };

    const rzpInstance = new window.Razorpay(options);
    rzpInstance.on('payment.failed', (resp) => {
      const desc = resp?.error?.description || 'Transaction failed.';
      setPaymentBanner({ title: 'Payment Failed', desc });
      showToast(`Payment Failed: ${desc}`, 'error');
      setRetrying(false);
    });
    rzpInstance.open();
  };

  if (!orderNumber) {
    return (
      <div className="mx-auto my-12 max-w-[820px] px-4">
        <div className="rounded border border-[#E5E7EB] bg-white p-8 text-center">
          <h2 className="mb-2 text-lg font-bold text-[#DC2626]">No Order Reference Specified</h2>
          <p className="text-sm text-[#6B7280]">Please check your order history from your account dashboard.</p>
          <Link to="/account?tab=orders" className="mt-5 inline-flex rounded-xs bg-[#111111] px-5 py-2.5 text-sm font-semibold text-white">
            View My Orders
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto my-16 max-w-[820px] px-4 text-center text-sm text-[#6B7280]">
        Loading order confirmation for #{orderNumber}...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto my-12 max-w-[820px] px-4">
        <div className="rounded border border-[#E5E7EB] bg-white p-8 text-center">
          <h2 className="mb-2 text-lg font-bold text-[#DC2626]">Order Not Found</h2>
          <p className="text-sm text-[#6B7280]">{errorMsg}</p>
        </div>
      </div>
    );
  }

  const isCancelled = order.status === 'CANCELLED';
  const isPaid = order.payment_status === 'PAID';
  const isFailed = order.payment_status === 'FAILED';
  const isCod = order.payment_method === 'COD';
  const isUnpaidOnline = ['UNPAID', 'FAILED'].includes(order.payment_status) && !isCod && !isCancelled;

  let headerIcon = <Clock className="h-8 w-8" />;
  let headerBadgeClass = 'bg-amber-600/12 text-[#B45309]';
  let headerTitle = 'Payment Pending';
  let headerSub = 'Your order is reserved. Pay Online using Razorpay below to confirm processing.';

  if (isCancelled) {
    headerIcon = <X className="h-8 w-8" />;
    headerBadgeClass = 'bg-[#DC2626]/10 text-[#DC2626]';
    headerTitle = 'Order Cancelled';
    headerSub = 'This order has been cancelled. See order timeline and refund details below.';
  } else if (isPaid) {
    headerIcon = <Check className="h-8 w-8" />;
    headerBadgeClass = 'bg-[#16A34A]/10 text-[#16A34A]';
    headerTitle = order.payment_method === 'RAZORPAY' ? 'Payment Successful!' : 'Order Placed Successfully!';
    headerSub = "Thank you for choosing MEN'S CHOICE. Your order details are confirmed below.";
  } else if (isFailed) {
    headerIcon = <AlertCircle className="h-8 w-8" />;
    headerBadgeClass = 'bg-[#DC2626]/10 text-[#DC2626]';
    headerTitle = 'Payment Failed';
    headerSub = 'Your online payment could not be completed. Click Retry Payment below to complete your order.';
  } else if (isCod) {
    headerIcon = <Check className="h-8 w-8" />;
    headerBadgeClass = 'bg-[#16A34A]/10 text-[#16A34A]';
    headerTitle = 'Order Placed Successfully!';
    headerSub = "Cash on Delivery selected. Thank you for choosing MEN'S CHOICE.";
  }

  return (
    <div className="mx-auto max-w-[920px] px-4 py-10 max-sm:px-3 max-sm:py-6">
      {/* Header Banner */}
      <div className="mb-8 text-center">
        <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full ${headerBadgeClass}`}>
          {headerIcon}
        </div>
        <h1 className="font-display text-3xl font-extrabold text-[#111111]">{headerTitle}</h1>
        <p className="mt-1.5 text-sm text-[#6B7280]">{headerSub}</p>
        <div className="mt-3 inline-flex items-center gap-2 rounded border border-[#E5E7EB] bg-[#F7F7F7] px-3.5 py-1.5 font-mono text-xs font-bold text-[#111111]">
          Order #{order.order_number}
        </div>
      </div>

      {/* Main Details Card */}
      <div className="mb-6 rounded border border-[#E5E7EB] bg-white p-6 max-sm:p-4">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E7EB] pb-4">
          <div>
            <div className="text-[13px] text-[#6B7280]">
              Order Placed:{' '}
              <strong>
                {order.created_at_formatted ||
                  new Date(order.created_at).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
              </strong>
            </div>
            <div className="mt-1 text-base font-bold text-[#111111]">
              Order Status:{' '}
              <span
                className={`ml-1 inline-flex rounded-xs px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-white ${
                  isCancelled ? 'bg-[#DC2626]' : 'bg-[#111111]'
                }`}
              >
                {order.status}
              </span>
            </div>
          </div>

          <div className="text-right max-sm:text-left">
            <div className="text-[13px] text-[#6B7280]">Payment Status</div>
            <div
              className={`text-[15px] font-bold ${
                order.payment_status === 'PAID'
                  ? 'text-[#16A34A]'
                  : order.payment_status === 'REFUNDED'
                  ? 'text-blue-600'
                  : 'text-[#111111]'
              }`}
            >
              {order.payment_status} ({order.payment_method})
            </div>
            {order.razorpay_payment_id && (
              <div className="font-mono text-xs text-[#6B7280]">Ref: {order.razorpay_payment_id}</div>
            )}
          </div>
        </div>

        {/* Expected Delivery Highlight */}
        <div className="mb-6 flex flex-wrap items-center gap-4 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xs bg-black text-2xl text-white">
            🚚
          </div>
          <div className="min-w-0 flex-1 sm:min-w-[220px]">
            <div className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
              Expected Delivery Date
            </div>
            <div className="my-0.5 text-lg font-extrabold text-[#111111]">
              {order.expected_delivery_range || '3–5 Business Days'}
            </div>
            <div className="text-[13px] text-[#6B7280]">
              {order.delivery_estimate_text ? `${order.delivery_estimate_text} • ` : ''}
              Delivery Window: <strong>{order.delivery_time_window || '10:00 AM – 7:00 PM IST'}</strong>
            </div>
          </div>
          <div className="rounded-xs border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs text-[#334155]">
            Delivery PIN: <strong>{order.shipping_pincode || 'Standard'}</strong>
          </div>
        </div>

        {/* Live Tracking Timeline */}
        <OrderTimeline order={order} />

        {/* Unpaid Online Action Bar */}
        {isUnpaidOnline && (
          <div
            className={`my-6 flex flex-wrap items-center justify-between gap-4 rounded-xs border p-4 ${
              isFailed ? 'border-[#FECACA] bg-[#FEF2F2]' : 'border-[#FCD34D] bg-[#FFFBEB]'
            }`}
          >
            <div>
              <div className={`text-[15px] font-bold ${isFailed ? 'text-[#991B1B]' : 'text-[#92400E]'}`}>
                {paymentBanner?.title || (isFailed ? 'Payment Failed' : 'Pay Online using Razorpay')}
              </div>
              <div className={`text-[13px] ${isFailed ? 'text-[#B91C1C]' : 'text-[#B45309]'}`}>
                {paymentBanner?.desc ||
                  (isFailed
                    ? 'Your previous payment attempt failed or was cancelled. Retry payment in Razorpay Test Mode below.'
                    : 'Complete payment via Razorpay Test Mode to confirm order processing.')}
              </div>
            </div>
            <button
              type="button"
              disabled={retrying}
              onClick={handleRetryPayment}
              className="cursor-pointer rounded-xs bg-[#111111] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2B2B2B] disabled:opacity-60"
            >
              {retrying
                ? 'Processing Payment...'
                : isFailed
                ? `Retry Payment (₹${parseFloat(order.total_amount).toLocaleString('en-IN')})`
                : `Pay Online using Razorpay (₹${parseFloat(order.total_amount).toLocaleString('en-IN')})`}
            </button>
          </div>
        )}

        {/* Ordered Items */}
        <h3 className="mb-3 mt-6 text-base font-bold text-[#111111]">Ordered Items</h3>
        <div className="mb-6 space-y-3">
          {order.items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="flex flex-wrap items-center gap-3 border-b border-[#F7F7F7] pb-2.5"
            >
              <div className="h-[60px] w-[50px] shrink-0 overflow-hidden rounded-xs bg-[#F7F7F7]">
                <img
                  src={item.product_image || fallbackJeansImg}
                  alt={item.product_name}
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="min-w-0 flex-1 basis-[140px]">
                <div className="text-sm font-semibold text-[#111111]">{item.product_name}</div>
                <div className="text-xs text-[#6B7280]">
                  Size: {item.size} | Color: {item.color || 'Standard'} | Qty: {item.quantity}
                </div>
              </div>
              <div className="text-[15px] font-bold text-[#111111]">
                ₹{parseFloat(item.subtotal).toLocaleString('en-IN')}
              </div>
            </div>
          ))}
        </div>

        {/* Shipping & Breakdown */}
        <div className="grid grid-cols-1 gap-6 rounded-xs bg-[#F7F7F7] p-4 sm:grid-cols-2">
          <div>
            <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#6B7280]">
              Shipping Address
            </h4>
            <div className="text-[13px] leading-relaxed text-[#111111]">
              <strong>{order.shipping_name}</strong>
              <br />
              {order.shipping_address}
              <br />
              <strong>Phone:</strong> {order.shipping_phone}
            </div>
          </div>

          <div>
            <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#6B7280]">
              Payment Breakdown
            </h4>
            <div className="space-y-1 text-[13px]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹{parseFloat(order.subtotal).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery</span>
                <span>
                  {parseFloat(order.delivery_charge) === 0 ? 'FREE' : `₹${order.delivery_charge}`}
                </span>
              </div>
              <div className="mt-1 flex justify-between border-t border-[#E5E7EB] pt-1.5 text-[15px] font-extrabold text-[#111111]">
                <span>Total Amount</span>
                <span>₹{parseFloat(order.total_amount).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          disabled={downloadingPdf}
          onClick={handleDownloadPdf}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xs bg-[#111111] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#2B2B2B] disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          <span>{downloadingPdf ? 'Generating PDF...' : 'Download Bill (PDF)'}</span>
        </button>

        <Link
          to="/account?tab=orders"
          className="inline-flex items-center justify-center rounded-xs border border-[#111111] bg-white px-6 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#F7F7F7]"
        >
          View My Orders
        </Link>

        <Link
          to="/shop"
          className="inline-flex items-center justify-center rounded-xs border border-[#111111] bg-white px-6 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#F7F7F7]"
        >
          Continue Shopping
        </Link>

        {order.is_cancellable && (
          <button
            type="button"
            onClick={() => setCancelModalOrder(order)}
            className="cursor-pointer rounded-xs border border-[#FECACA] bg-white px-6 py-3 text-sm font-semibold text-[#DC2626] transition hover:bg-[#FEF2F2]"
          >
            Cancel Order
          </button>
        )}
      </div>

      <CancelOrderModal
        order={cancelModalOrder}
        onClose={() => setCancelModalOrder(null)}
        onSuccess={(updated) => setOrder(updated)}
      />
    </div>
  );
}
