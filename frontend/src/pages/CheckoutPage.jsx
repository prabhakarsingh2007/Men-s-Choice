import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Lock, MapPin, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import { checkAuthStatus } from '../js/services/auth-service.js';
import { getCartItems, hydrateCartItems } from '../js/services/cart-service.js';
import {
  createOrder,
  createRazorpayOrder,
  getSavedAddresses,
  verifyRazorpayPayment,
} from '../js/services/order-service.js';
import { resolveCanonicalSlug } from '../js/services/product-service.js';
import { loadRazorpaySdk } from '../js/services/razorpay-loader.js';
import { trackBeginCheckout } from '../js/services/analytics.js';

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { clearCart, showToast } = useStore();

  const [checkingSession, setCheckingSession] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [cartItems, setCartItems] = useState([]);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [isNewAddressActive, setIsNewAddressActive] = useState(true);

  const [line1, setLine1] = useState('');
  const [landmark, setLandmark] = useState('');
  const [pincode, setPincode] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [addrType, setAddrType] = useState('HOME');
  const [saveAddress, setSaveAddress] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [fieldErrors, setFieldErrors] = useState({});
  const [checkoutAlert, setCheckoutAlert] = useState('');
  const [paymentStatus, setPaymentStatus] = useState(null);
  const [pendingOnlineOrder, setPendingOnlineOrder] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Checkout — MEN'S CHOICE";
    let cancelled = false;

    (async () => {
      const verified = await checkAuthStatus(true);
      if (cancelled) return;
      if (!verified || !verified.isLoggedIn) {
        navigate(`/login?redirect=${encodeURIComponent('/checkout')}`, { replace: true });
        return;
      }

      setCurrentUser(verified);
      setEmail(verified.email || '');
      setName(
        verified.first_name
          ? `${verified.first_name} ${verified.last_name || ''}`.trim()
          : verified.name || ''
      );
      if (verified.phone) setPhone(verified.phone);

      await hydrateCartItems();
      const latestCart = getCartItems();
      if (cancelled) return;
      setCartItems(latestCart);

      try {
        const addrs = await getSavedAddresses();
        if (!cancelled && Array.isArray(addrs) && addrs.length > 0) {
          setSavedAddresses(addrs);
          const def = addrs.find((a) => a.is_default) || addrs[0];
          setSelectedAddressId(def.id);
          setIsNewAddressActive(false);
        }
      } catch (_) {}

      if (!cancelled) setCheckingSession(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const totalCount = cartItems.reduce((acc, item) => acc + (item.quantity || 1), 0);
  const subtotal = cartItems.reduce((acc, item) => {
    const price = item.product?.currentPrice || item.product?.price || 0;
    return acc + price * (item.quantity || 1);
  }, 0);
  const delivery = subtotal >= 999 ? 0 : 99;
  const finalTotal = subtotal + delivery;

  useEffect(() => {
    if (!checkingSession && cartItems.length > 0) {
      trackBeginCheckout(cartItems, finalTotal);
    }
  }, [checkingSession, cartItems, finalTotal]);

  const validateForm = () => {
    const nextErr = {};
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const rawPhone = phone.trim().replace(/[\s+-]/g, '');
    const cleanPhone = rawPhone.length > 10 && rawPhone.startsWith('91') ? rawPhone.slice(2) : rawPhone;

    if (!cleanName || cleanName.length < 2) {
      nextErr.name = 'Please enter customer full name (min 2 characters).';
    }
    if (!cleanEmail) {
      nextErr.email = 'Email address is required for order confirmation.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErr.email = 'Please enter a valid email address.';
    }
    if (!cleanPhone) {
      nextErr.phone = 'Mobile number is required.';
    } else if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      nextErr.phone = 'Please enter a valid 10-digit Indian mobile number.';
    }

    if (!isNewAddressActive && selectedAddressId) {
      setFieldErrors(nextErr);
      if (Object.keys(nextErr).length > 0) return null;
      return {
        customer: { name: cleanName, email: cleanEmail, phone: cleanPhone },
        useSavedAddressId: selectedAddressId,
        newAddressData: null,
      };
    }

    if (!line1.trim() || line1.trim().length < 5) {
      nextErr.line1 = 'Please enter complete building and street address.';
    }
    if (!pincode.trim()) {
      nextErr.pincode = 'PIN code is required.';
    } else if (!/^\d{6}$/.test(pincode.trim())) {
      nextErr.pincode = 'Enter a valid 6-digit PIN code.';
    }
    if (!city.trim()) {
      nextErr.city = 'City is required.';
    }
    if (!stateVal.trim()) {
      nextErr.state = 'State is required.';
    }

    setFieldErrors(nextErr);
    if (Object.keys(nextErr).length > 0) return null;

    return {
      customer: { name: cleanName, email: cleanEmail, phone: cleanPhone },
      useSavedAddressId: null,
      newAddressData: {
        full_name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        address_line1: line1.trim(),
        landmark: landmark.trim(),
        pincode: pincode.trim(),
        city: city.trim(),
        state: stateVal.trim(),
        address_type: addrType,
        is_default: saveAddress,
      },
    };
  };

  const launchRazorpayPayment = async (order, contactOverride = null) => {
    const contact = contactOverride || {
      name: name.trim() || order.shipping_name || '',
      email: email.trim() || order.customer_email || '',
      phone: phone.trim() || order.shipping_phone || '',
    };

    setSubmitting(true);
    setPaymentStatus({
      type: 'processing',
      title: 'Processing Payment',
      detail: `Connecting to Razorpay Test Mode for Order #${order.order_number}...`,
      showRetry: false,
      orderNumber: '',
    });

    try {
      const rzpRes = await createRazorpayOrder(order.order_number);
      if (!rzpRes.success || !rzpRes.data) {
        setPaymentStatus({
          type: 'failed',
          title: 'Payment Failed',
          detail: rzpRes.message || 'Could not initialize Razorpay checkout.',
          showRetry: true,
          orderNumber: order.order_number,
        });
        showToast(`Payment Failed: ${rzpRes.message || 'Could not initialize Razorpay.'}`, 'error');
        setSubmitting(false);
        return;
      }

      const rzpData = rzpRes.data;
      const sdkLoaded = await loadRazorpaySdk();
      if (!sdkLoaded || typeof window.Razorpay !== 'function') {
        setPaymentStatus({
          type: 'failed',
          title: 'Payment Failed',
          detail: 'Razorpay Checkout SDK could not be loaded.',
          showRetry: true,
          orderNumber: order.order_number,
        });
        showToast('Payment Failed: Razorpay SDK unavailable.', 'error');
        setSubmitting(false);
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
          name: contact.name,
          email: contact.email,
          contact: contact.phone,
        },
        theme: { color: '#111111' },
        handler: async (response) => {
          setPaymentStatus({
            type: 'processing',
            title: 'Processing Payment',
            detail: 'Verifying Razorpay payment signature with server...',
            showRetry: false,
            orderNumber: '',
          });
          showToast('Processing Payment...', 'info');
          try {
            const verifyRes = await verifyRazorpayPayment({
              orderNumber: rzpData.order_number,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            if (verifyRes && verifyRes.success) {
              clearCart();
              setPendingOnlineOrder(null);
              setPaymentStatus({
                type: 'success',
                title: 'Payment Successful',
                detail: 'Your payment is verified. Redirecting to order confirmation...',
                showRetry: false,
                orderNumber: rzpData.order_number,
              });
              showToast('Payment Successful!', 'success');
              setTimeout(() => {
                navigate(`/order-confirmation?order_number=${encodeURIComponent(rzpData.order_number)}`);
              }, 500);
            } else {
              const errMsg = verifyRes?.message || 'Signature verification failed.';
              setPaymentStatus({
                type: 'failed',
                title: 'Payment Failed',
                detail: errMsg,
                showRetry: true,
                orderNumber: rzpData.order_number,
              });
              showToast(`Payment Failed: ${errMsg}`, 'error');
              setSubmitting(false);
            }
          } catch (e) {
            const errMsg = e?.message || 'Unable to verify payment.';
            setPaymentStatus({
              type: 'failed',
              title: 'Payment Failed',
              detail: errMsg,
              showRetry: true,
              orderNumber: rzpData.order_number,
            });
            showToast(`Payment Failed: ${errMsg}`, 'error');
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPaymentStatus({
              type: 'failed',
              title: 'Payment Failed',
              detail: 'Payment window closed before completion. You can retry payment below.',
              showRetry: true,
              orderNumber: rzpData.order_number,
            });
            showToast('Payment cancelled. Click Retry Payment to continue.', 'info');
            setSubmitting(false);
          },
        },
      };

      const rzpInstance = new window.Razorpay(options);
      rzpInstance.on('payment.failed', (resp) => {
        const desc = resp?.error?.description || 'Transaction declined by gateway.';
        setPaymentStatus({
          type: 'failed',
          title: 'Payment Failed',
          detail: desc,
          showRetry: true,
          orderNumber: rzpData.order_number,
        });
        showToast(`Payment Failed: ${desc}`, 'error');
        setSubmitting(false);
      });
      rzpInstance.open();
    } catch (err) {
      setPaymentStatus({
        type: 'failed',
        title: 'Payment Failed',
        detail: err?.message || 'Unable to start Razorpay Checkout.',
        showRetry: true,
        orderNumber: order.order_number,
      });
      showToast(err?.message || 'Payment Failed.', 'error');
      setSubmitting(false);
    }
  };

  const handlePlaceOrder = async () => {
    setCheckoutAlert('');

    if (paymentMethod === 'RAZORPAY' && pendingOnlineOrder) {
      await launchRazorpayPayment(pendingOnlineOrder);
      return;
    }

    const validated = validateForm();
    if (!validated) {
      setCheckoutAlert('Please fix the highlighted fields above before placing order.');
      return;
    }

    const latestCart = getCartItems();
    const payloadItems = (latestCart.length ? latestCart : cartItems).map((item) => {
      const prodColors = item.product?.colors;
      let resolvedColor = item.color || 'Standard';
      if (
        Array.isArray(prodColors) &&
        prodColors.length === 1 &&
        !prodColors.some((c) => c.toLowerCase() === String(resolvedColor).toLowerCase())
      ) {
        resolvedColor = prodColors[0];
      }
      return {
        product_id: resolveCanonicalSlug(item.slug || item.product?.slug || item.productId || item.id),
        size: item.size || '32',
        color: resolvedColor,
        quantity: item.quantity || 1,
      };
    });

    setSubmitting(true);
    try {
      const orderPayload = {
        paymentMethod,
        email: validated.customer.email,
        items: payloadItems,
      };
      if (validated.useSavedAddressId) orderPayload.addressId = validated.useSavedAddressId;
      else orderPayload.addressData = validated.newAddressData;

      const orderRes = await createOrder(orderPayload);
      if (!orderRes.success || !orderRes.order) {
        throw new Error(orderRes.message || 'Failed to place order.');
      }

      const order = orderRes.order;
      if (paymentMethod === 'COD') {
        clearCart();
        showToast('Order placed successfully with Cash on Delivery!', 'success');
        navigate(`/order-confirmation?order_number=${encodeURIComponent(order.order_number)}`);
        return;
      }

      setPendingOnlineOrder(order);
      await launchRazorpayPayment(order, validated.customer);
    } catch (err) {
      setCheckoutAlert(err.message || 'An error occurred while creating your order. Please try again.');
      showToast(err.message || 'Could not place order.', 'error');
      setSubmitting(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="mx-auto max-w-[1360px] px-6 py-24 text-center text-sm text-[#6B7280]">
        Preparing secure checkout...
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] bg-white pb-16 pt-8">
      <div className="mx-auto max-w-[1360px] px-6 max-md:px-4">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#6B7280]">
            <Link to="/" className="hover:text-[#111111]">Home</Link>
            <span>/</span>
            <Link to="/cart" className="hover:text-[#111111]">Shopping Cart</Link>
            <span>/</span>
            <span className="font-semibold text-[#111111]">Checkout</span>
          </nav>

          <Link
            to="/cart"
            className="inline-flex items-center gap-1.5 rounded-xs border border-[#111111] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#F7F7F7]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Cart
          </Link>
        </div>

        <h1 className="mb-6 font-display text-3xl font-extrabold uppercase tracking-tight text-[#111111]">
          Secure Checkout
        </h1>

        {cartItems.length === 0 ? (
          <div className="mx-auto my-8 max-w-[600px] rounded border border-[#E5E7EB] bg-white p-12 text-center">
            <div className="mx-auto mb-4 inline-flex h-[60px] w-[60px] items-center justify-center rounded-full bg-[#F7F7F7]">
              <ShoppingBag className="h-7 w-7 text-[#111111]" />
            </div>
            <h2 className="mb-2 text-xl font-bold text-[#111111]">Your shopping cart is empty</h2>
            <p className="mb-6 text-sm text-[#6B7280]">
              Add your favorite denim and apparel before proceeding to checkout.
            </p>
            <Link to="/shop" className="inline-flex rounded-xs bg-[#111111] px-6 py-3 text-sm font-semibold text-white">
              Browse Collection
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.45fr_1fr]">
            {/* Left Column */}
            <div className="space-y-6">
              {/* 1. Customer Contact */}
              <div className="rounded border border-[#E5E7EB] bg-white p-6 max-sm:p-4">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3.5">
                  <h2 className="flex items-center gap-2.5 text-base font-bold text-[#111111]">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] text-xs font-bold text-white">
                      1
                    </span>
                    <span>Customer Contact Details</span>
                  </h2>
                  {currentUser && (
                    <span className="rounded-xs bg-[#DCFCE7] px-2.5 py-1 text-xs font-bold text-[#16A34A]">
                      ✓ Signed in as {currentUser.email || currentUser.name}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <div>
                    <label htmlFor="chk-name" className="mb-1.5 block text-xs font-semibold text-[#111111]">
                      Full Name <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="chk-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none focus:border-[#111111]"
                    />
                    {fieldErrors.name && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.name}</p>}
                  </div>

                  <div>
                    <label htmlFor="chk-email" className="mb-1.5 block text-xs font-semibold text-[#111111]">
                      Email Address <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="chk-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. rahul@example.com"
                      className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none focus:border-[#111111]"
                    />
                    {fieldErrors.email && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.email}</p>}
                  </div>

                  <div>
                    <label htmlFor="chk-phone" className="mb-1.5 block text-xs font-semibold text-[#111111]">
                      Mobile Number (10 Digits) <span className="text-[#DC2626]">*</span>
                    </label>
                    <div className="flex gap-2">
                      <span className="inline-flex items-center rounded-xs border border-[#E5E7EB] bg-[#F7F7F7] px-3 text-sm font-semibold text-[#6B7280]">
                        +91
                      </span>
                      <input
                        id="chk-phone"
                        type="tel"
                        maxLength={10}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="9876543210"
                        className="min-w-0 w-full flex-1 rounded-xs border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none focus:border-[#111111]"
                      />
                    </div>
                    {fieldErrors.phone && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.phone}</p>}
                  </div>
                </div>
              </div>

              {/* 2. Delivery Address */}
              <div className="rounded border border-[#E5E7EB] bg-white p-6 max-sm:p-4">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3.5">
                  <h2 className="flex items-center gap-2.5 text-base font-bold text-[#111111]">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] text-xs font-bold text-white">
                      2
                    </span>
                    <span>Delivery Address</span>
                  </h2>
                  {savedAddresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIsNewAddressActive((prev) => !prev)}
                      className="cursor-pointer rounded-xs border border-[#111111] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#F7F7F7]"
                    >
                      {isNewAddressActive ? 'Cancel' : '+ Add New Address'}
                    </button>
                  )}
                </div>

                {savedAddresses.length > 0 && (
                  <div className={`mb-4 space-y-3 ${isNewAddressActive ? 'opacity-60' : ''}`}>
                    {savedAddresses.map((addr) => {
                      const isSelected = addr.id === selectedAddressId && !isNewAddressActive;
                      return (
                        <label
                          key={addr.id}
                          className={`flex cursor-pointer items-start gap-3 rounded border p-4 transition ${
                            isSelected
                              ? 'border-[#111111] bg-[#F7F7F7]'
                              : 'border-[#E5E7EB] bg-white hover:border-[#D1D5DB]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="selected-address"
                            checked={isSelected}
                            onChange={() => {
                              setSelectedAddressId(addr.id);
                              setIsNewAddressActive(false);
                            }}
                            className="mt-1 accent-[#111111]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[15px] font-bold text-[#111111]">{addr.full_name}</span>
                              <div className="flex items-center gap-1.5">
                                <span className="rounded-xs border border-[#E5E7EB] bg-[#F7F7F7] px-2 py-0.5 text-[10px] font-bold uppercase">
                                  {addr.address_type || 'HOME'}
                                </span>
                                {addr.is_default && (
                                  <span className="rounded-xs bg-[#DC2626] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                                    DEFAULT
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-[13px] leading-snug text-[#6B7280]">
                              {addr.address_line1}
                              {addr.landmark ? `, Landmark: ${addr.landmark}` : ''}
                              <br />
                              {addr.city}, {addr.state} — <strong>{addr.pincode}</strong>
                              <br />
                              <span className="font-medium text-[#111111]">Phone: +91 {addr.phone}</span>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}

                {isNewAddressActive && (
                  <div className={savedAddresses.length > 0 ? 'border-t border-[#E5E7EB] pt-4' : ''}>
                    {savedAddresses.length > 0 && (
                      <h3 className="mb-3 text-sm font-semibold text-[#111111]">Enter New Address Details</h3>
                    )}
                    <div className="space-y-3">
                      <div>
                        <label htmlFor="chk-line1" className="mb-1 block text-xs font-semibold text-[#111111]">
                          Flat / House No., Building &amp; Street Address <span className="text-[#DC2626]">*</span>
                        </label>
                        <input
                          id="chk-line1"
                          type="text"
                          value={line1}
                          onChange={(e) => setLine1(e.target.value)}
                          placeholder="e.g. Flat 402, Sunshine Heights, 12th Main Road"
                          className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none focus:border-[#111111]"
                        />
                        {fieldErrors.line1 && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.line1}</p>}
                      </div>

                      <div>
                        <label htmlFor="chk-landmark" className="mb-1 block text-xs font-semibold text-[#111111]">
                          Landmark (Optional)
                        </label>
                        <input
                          id="chk-landmark"
                          type="text"
                          value={landmark}
                          onChange={(e) => setLandmark(e.target.value)}
                          placeholder="e.g. Near Indiranagar Metro Station"
                          className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none focus:border-[#111111]"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label htmlFor="chk-pincode" className="mb-1 block text-xs font-semibold text-[#111111]">
                            PIN Code <span className="text-[#DC2626]">*</span>
                          </label>
                          <input
                            id="chk-pincode"
                            type="text"
                            maxLength={6}
                            value={pincode}
                            onChange={(e) => setPincode(e.target.value)}
                            placeholder="560038"
                            className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none focus:border-[#111111]"
                          />
                          {fieldErrors.pincode && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.pincode}</p>}
                        </div>

                        <div>
                          <label htmlFor="chk-city" className="mb-1 block text-xs font-semibold text-[#111111]">
                            City <span className="text-[#DC2626]">*</span>
                          </label>
                          <input
                            id="chk-city"
                            type="text"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="Bengaluru"
                            className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none focus:border-[#111111]"
                          />
                          {fieldErrors.city && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.city}</p>}
                        </div>

                        <div>
                          <label htmlFor="chk-state" className="mb-1 block text-xs font-semibold text-[#111111]">
                            State <span className="text-[#DC2626]">*</span>
                          </label>
                          <input
                            id="chk-state"
                            type="text"
                            value={stateVal}
                            onChange={(e) => setStateVal(e.target.value)}
                            placeholder="Karnataka"
                            className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none focus:border-[#111111]"
                          />
                          {fieldErrors.state && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.state}</p>}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                        <div>
                          <span className="mb-1 block text-xs font-semibold text-[#111111]">Address Type</span>
                          <div className="flex gap-4 text-sm">
                            <label className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="radio"
                                name="chk-type"
                                checked={addrType === 'HOME'}
                                onChange={() => setAddrType('HOME')}
                                className="accent-[#111111]"
                              />
                              <span>Home (All Day Delivery)</span>
                            </label>
                            <label className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="radio"
                                name="chk-type"
                                checked={addrType === 'OFFICE'}
                                onChange={() => setAddrType('OFFICE')}
                                className="accent-[#111111]"
                              />
                              <span>Work / Office (10 AM - 6 PM)</span>
                            </label>
                          </div>
                        </div>

                        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#111111]">
                          <input
                            type="checkbox"
                            checked={saveAddress}
                            onChange={(e) => setSaveAddress(e.target.checked)}
                            className="h-4 w-4 accent-[#111111]"
                          />
                          <span>Save address to profile for future orders</span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Payment Method */}
              <div className="rounded border border-[#E5E7EB] bg-white p-6 max-sm:p-4">
                <div className="mb-5 border-b border-[#E5E7EB] pb-3.5">
                  <h2 className="flex items-center gap-2.5 text-base font-bold text-[#111111]">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] text-xs font-bold text-white">
                      3
                    </span>
                    <span>Payment Method</span>
                  </h2>
                </div>

                <div className="space-y-3">
                  <label
                    className={`flex cursor-pointer items-center gap-3 rounded border p-4 transition ${
                      paymentMethod === 'COD'
                        ? 'border-[#111111] bg-[#F7F7F7]'
                        : 'border-[#E5E7EB] bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment-method"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                      className="accent-[#111111]"
                    />
                    <div className="flex-1">
                      <div className="text-[15px] font-bold text-[#111111]">Cash / Pay on Delivery</div>
                      <div className="text-[13px] text-[#6B7280]">
                        Pay cash or UPI directly upon delivery at your doorstep
                      </div>
                    </div>
                    <span className="rounded-xs bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#16A34A]">
                      ACCEPTED
                    </span>
                  </label>

                  <label
                    className={`flex cursor-pointer items-center gap-3 rounded border p-4 transition ${
                      paymentMethod === 'RAZORPAY'
                        ? 'border-[#111111] bg-[#F7F7F7]'
                        : 'border-[#E5E7EB] bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment-method"
                      checked={paymentMethod === 'RAZORPAY'}
                      onChange={() => setPaymentMethod('RAZORPAY')}
                      className="accent-[#111111]"
                    />
                    <div className="flex-1">
                      <div className="text-[15px] font-bold text-[#111111]">Pay Online using Razorpay</div>
                      <div className="text-[13px] text-[#6B7280]">
                        Test Mode &bull; UPI, Cards, Wallets &amp; NetBanking powered by Razorpay
                      </div>
                    </div>
                    <span className="rounded-xs bg-[#E0E7FF] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#3730A3]">
                      RECOMMENDED
                    </span>
                  </label>
                </div>
              </div>
            </div>

            {/* Right Column: Order Summary */}
            <div className="sticky top-[90px] rounded border border-[#E5E7EB] bg-white p-6 max-sm:p-4">
              <div className="mb-4 flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                <h2 className="font-display text-lg font-extrabold uppercase tracking-tight text-[#111111]">
                  Order Summary
                </h2>
                <span className="text-[13px] font-semibold text-[#6B7280]">
                  {totalCount} {totalCount === 1 ? 'item' : 'items'}
                </span>
              </div>

              <div className="mb-4 max-h-[290px] space-y-3 overflow-y-auto pr-1">
                {cartItems.map((item) => {
                  const prod = item.product || {};
                  const imgUrl =
                    prod.images?.front ||
                    prod.primary_image ||
                    'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80';
                  const itemPrice = prod.currentPrice || prod.price || 0;
                  const lineTotal = itemPrice * (item.quantity || 1);
                  return (
                    <div key={item.id} className="flex items-center gap-3 border-b border-[#f0f0f0] pb-2">
                      <div className="h-16 w-[52px] shrink-0 overflow-hidden rounded-xs border border-[#E5E7EB] bg-[#F7F7F7]">
                        <img src={imgUrl} alt={prod.name || 'Product'} className="h-full w-full object-cover object-top" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-bold text-[#111111]">
                          {prod.name || "Men's Denim"}
                        </div>
                        <div className="mt-0.5 text-xs text-[#6B7280]">
                          Size: <strong className="text-[#111111]">{item.size || '32'}</strong> | Qty:{' '}
                          <strong className="text-[#111111]">{item.quantity || 1}</strong>
                          {item.color ? ` | ${item.color}` : ''}
                        </div>
                        <div className="mt-0.5 text-[13px] font-extrabold text-[#111111]">
                          ₹{Number(lineTotal).toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2.5 border-t border-[#E5E7EB] pt-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Subtotal</span>
                  <span className="font-semibold text-[#111111]">₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Delivery Charge</span>
                  <span className={`font-bold ${delivery === 0 ? 'text-[#16A34A]' : 'text-[#111111]'}`}>
                    {delivery === 0 ? 'FREE' : `₹${delivery}`}
                  </span>
                </div>
                <div className="text-xs text-[#9CA3AF]">Free delivery on orders ₹999 and above</div>
                <div className="mt-1 flex justify-between border-t border-[#E5E7EB] pt-3 text-lg font-extrabold text-[#111111]">
                  <span>Total Amount</span>
                  <span>₹{finalTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {paymentStatus && (
                <div
                  role="status"
                  className={`mt-4 rounded-xs border p-3.5 text-xs ${
                    paymentStatus.type === 'success'
                      ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                      : paymentStatus.type === 'failed'
                      ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                      : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]'
                  }`}
                >
                  <div className="font-bold">{paymentStatus.title}</div>
                  {paymentStatus.detail && <div className="mt-1">{paymentStatus.detail}</div>}
                  {paymentStatus.orderNumber && (
                    <div className="mt-1.5">
                      <Link
                        to={`/order-confirmation?order_number=${encodeURIComponent(paymentStatus.orderNumber)}`}
                        className="font-semibold underline"
                      >
                        View Order #{paymentStatus.orderNumber}
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {checkoutAlert && (
                <div
                  role="alert"
                  className="mt-4 rounded-xs border border-[#FCA5A5] bg-[#FEE2E2] p-3 text-xs font-medium text-[#991B1B]"
                >
                  {checkoutAlert}
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={handlePlaceOrder}
                className="mt-5 w-full cursor-pointer rounded-xs bg-[#111111] py-3.5 text-sm font-bold uppercase tracking-wider text-white transition hover:bg-[#2B2B2B] disabled:opacity-60"
              >
                {submitting
                  ? paymentMethod === 'RAZORPAY'
                    ? 'Processing Payment...'
                    : 'Processing Order...'
                  : paymentMethod === 'RAZORPAY'
                  ? 'Pay Online using Razorpay'
                  : 'Place Order'}
              </button>

              {paymentStatus?.showRetry && (
                <button
                  type="button"
                  onClick={() => (pendingOnlineOrder ? launchRazorpayPayment(pendingOnlineOrder) : handlePlaceOrder())}
                  className="mt-3 w-full cursor-pointer rounded-xs border border-[#111111] bg-white py-3 text-sm font-bold text-[#111111] hover:bg-[#F7F7F7]"
                >
                  Retry Payment
                </button>
              )}

              <div className="mt-3 text-center">
                <Link to="/cart" className="text-xs text-[#6B7280] underline hover:text-[#111111]">
                  Review and edit items in shopping cart
                </Link>
              </div>

              <div className="mt-5 space-y-1.5 border-t border-dashed border-[#E5E7EB] pt-4 text-xs text-[#6B7280]">
                <div className="flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5" />
                  <span>256-Bit SSL Encrypted &amp; Bank-Grade Security</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5" />
                  <span>100% Authentic Japanese &amp; Hand-Finished Denim</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Fast Dispatch from Verified Brand Ateliers</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
