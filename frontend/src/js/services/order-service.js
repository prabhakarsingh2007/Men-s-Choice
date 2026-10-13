/**
 * MEN'S CHOICE — Order & Payment Service Layer
 * Interacts with Django REST Framework order & Razorpay payment endpoints.
 */

const API_BASE = '/api';

/**
 * Fetch customer's saved addresses
 */
export async function getSavedAddresses() {
  try {
    const res = await fetch(`${API_BASE}/addresses/`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.success ? data.addresses : [];
  } catch (err) {
    console.error('Failed to fetch addresses:', err);
    return [];
  }
}

/**
 * Create a new saved address
 */
export async function createAddress(addressData) {
  const res = await fetch(`${API_BASE}/addresses/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(addressData),
  });
  const data = await res.json();
  if (res.ok && data.success) {
    return { success: true, addresses: data.addresses };
  } else {
    return {
      success: false,
      message: data.message || (data.errors ? Object.values(data.errors).flat().join(' ') : 'Invalid address data.'),
    };
  }
}

/**
 * Update an existing address
 */
export async function updateAddress(addressId, addressData) {
  const res = await fetch(`${API_BASE}/addresses/${addressId}/`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(addressData),
  });
  const data = await res.json();
  if (res.ok && data.success) {
    return { success: true, addresses: data.addresses };
  } else {
    return { success: false, message: data.message || 'Failed to update address.' };
  }
}

/**
 * Delete a saved address
 */
export async function deleteAddress(addressId) {
  const res = await fetch(`${API_BASE}/addresses/${addressId}/`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
  });
  const data = await res.json();
  return { success: data.success, addresses: data.addresses || [] };
}

/**
 * Place Order via Django API: POST /api/orders/create/
 */
export async function createOrder({ addressId = null, addressData = null, paymentMethod = 'COD', email = null, items = [] }) {
  const payload = {
    payment_method: paymentMethod,
  };
  if (addressId) payload.address_id = addressId;
  if (addressData) payload.address = addressData;
  if (email) payload.email = email;
  if (items && items.length) payload.items = items;

  const res = await fetch(`${API_BASE}/orders/create/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (res.ok && data.success) {
    return { success: true, order: data.order, message: data.message };
  } else {
    return {
      success: false,
      message: data.message || (data.errors ? Object.values(data.errors).flat().join(' ') : 'Failed to place order.'),
    };
  }
}

/**
 * Fetch Order History: GET /api/orders/
 */
export async function getCustomerOrders() {
  try {
    const res = await fetch(`${API_BASE}/orders/`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });
    if (res.status === 401) {
      return { success: false, unauthorized: true, orders: [] };
    }
    if (!res.ok) {
      return { success: false, unauthorized: false, orders: [] };
    }
    const data = await res.json();
    const orders = data.success && Array.isArray(data.orders) ? data.orders : [];
    return { success: true, unauthorized: false, orders };
  } catch (err) {
    console.error('Failed to fetch orders:', err);
    return { success: false, unauthorized: false, orders: [] };
  }
}

/**
 * Fetch single Order Details: GET /api/orders/<order_number>/
 */
export async function getOrderDetails(orderNumber) {
  const res = await fetch(`${API_BASE}/orders/${orderNumber}/`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
  });
  const data = await res.json();
  if (res.ok && data.success) {
    return { success: true, order: data.order };
  } else {
    return { success: false, message: data.message || 'Order not found or access denied.' };
  }
}

/**
 * Cancel Order: POST /api/orders/<order_number>/cancel/
 */
export async function cancelOrder(orderNumber, reason = '') {
  try {
    const res = await fetch(`${API_BASE}/orders/${orderNumber}/cancel/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ reason }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return { success: true, order: data.order, message: data.message };
    } else {
      return { success: false, message: data.message || 'Failed to cancel order.' };
    }
  } catch (err) {
    return { success: false, message: err.message || 'Network error while cancelling order.' };
  }
}

/**
 * Create Razorpay Order: POST /api/payments/create-razorpay-order/
 */
export async function createRazorpayOrder(orderNumber) {
  const res = await fetch(`${API_BASE}/payments/create-razorpay-order/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ order_number: orderNumber }),
  });
  const data = await res.json();
  if (res.ok && data.success) {
    return { success: true, data };
  } else {
    return { success: false, message: data.message || 'Failed to initialize Razorpay payment.' };
  }
}

/**
 * Verify Razorpay Signature: POST /api/payments/verify-signature/
 */
export async function verifyRazorpayPayment({ orderNumber, razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  const res = await fetch(`${API_BASE}/payments/verify-signature/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      order_number: orderNumber,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
    }),
  });
  const data = await res.json();
  if (res.ok && data.success) {
    return { success: true, order: data.order, message: data.message };
  } else {
    return { success: false, message: data.message || 'Razorpay payment signature verification failed.' };
  }
}

/**
 * Fetch Order Live Tracking from Backend: GET /api/orders/<order_number>/tracking/
 * Respects session cookies, guest order access, and customer isolation.
 */
export async function getOrderTracking(orderNumber) {
  if (!orderNumber) {
    return { success: false, message: 'No order reference provided.' };
  }
  try {
    const res = await fetch(`${API_BASE}/orders/${encodeURIComponent(orderNumber)}/tracking/`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      return {
        success: false,
        unauthorized: true,
        message: data.message || 'Please sign in to track this order.',
      };
    }
    if (res.status === 403) {
      return {
        success: false,
        forbidden: true,
        message: data.message || 'Access denied. You do not have permission to view tracking for this order.',
      };
    }
    if (res.status === 404) {
      return {
        success: false,
        notFound: true,
        message: data.message || `Order #${orderNumber} was not found.`,
      };
    }
    if (!res.ok) {
      return {
        success: false,
        message: data.message || `Unable to load tracking details (status ${res.status}).`,
      };
    }
    return data;
  } catch (err) {
    console.error('Failed to fetch tracking details:', err);
    return {
      success: false,
      message: 'Network connection issue while retrieving tracking data. Please try again.',
    };
  }
}

/**
 * Check Shipping Serviceability for a Pincode: GET /api/shipping/check-serviceability/?pincode=XXXXXX
 */
export async function checkShippingServiceability(pincode) {
  if (!pincode) {
    return { success: false, message: 'Pincode is required.' };
  }
  try {
    const res = await fetch(`${API_BASE}/shipping/check-serviceability/?pincode=${encodeURIComponent(pincode)}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        message: data.message || `Serviceability check failed (status ${res.status}).`,
      };
    }
    return data;
  } catch (err) {
    console.error('Failed to check serviceability:', err);
    return {
      success: false,
      message: 'Network error checking pincode serviceability.',
    };
  }
}
