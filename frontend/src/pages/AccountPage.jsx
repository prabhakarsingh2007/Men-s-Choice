import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Download,
  Eye,
  EyeOff,
  Heart,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Package,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import fallbackJeansImg from '../assets/products/jeans-1.jpg';
import CancelOrderModal from '../components/CancelOrderModal.jsx';
import OrderTimeline from '../components/OrderTimeline.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { changePassword, logoutUser, updateProfile } from '../js/services/auth-service.js';
import {
  createAddress,
  deleteAddress,
  downloadOrderInvoice,
  getCustomerOrders,
  getSavedAddresses,
  updateAddress,
} from '../js/services/order-service.js';
import { fetchProductByIdOrSlug } from '../js/services/product-service.js';

export default function AccountPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    user,
    authReady,
    refreshAuth,
    wishlist,
    addToCart,
    removeFromWishlist,
    showToast,
  } = useStore();

  const searchParams = new URLSearchParams(location.search);
  const initialTab = searchParams.get('tab') || 'profile';
  const [activeTab, setActiveTab] = useState(
    ['profile', 'orders', 'addresses', 'wishlist', 'security'].includes(initialTab) ? initialTab : 'profile'
  );

  // Profile form state
  const [profName, setProfName] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profCategory, setProfCategory] = useState('Jeans');
  const [savingProfile, setSavingProfile] = useState(false);

  // Orders state
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [downloadingPdfFor, setDownloadingPdfFor] = useState('');
  const [cancelOrderTarget, setCancelOrderTarget] = useState(null);

  // Addresses state
  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [editingAddr, setEditingAddr] = useState(null);
  const [addrForm, setAddrForm] = useState({
    full_name: '',
    phone: '',
    address_line1: '',
    landmark: '',
    pincode: '',
    city: '',
    state: '',
    address_type: 'HOME',
    is_default: false,
  });
  const [addrErrors, setAddrErrors] = useState({});
  const [savingAddr, setSavingAddr] = useState(false);

  // Security form state
  const [pwdCurrent, setPwdCurrent] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [showPwdFields, setShowPwdFields] = useState({});
  const [pwdErrors, setPwdErrors] = useState({});
  const [pwdAlert, setPwdAlert] = useState(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    const res = await getCustomerOrders();
    if (res.unauthorized) {
      showToast('Your session has expired. Please sign in to view your orders.', 'error');
      navigate(`/login?redirect=${encodeURIComponent('/account?tab=orders')}`, { replace: true });
      return;
    }
    setOrders(res.orders || []);
    setOrdersLoading(false);
  }, [navigate, showToast]);

  const loadAddresses = useCallback(async () => {
    setAddressesLoading(true);
    const list = await getSavedAddresses();
    setAddresses(list || []);
    setAddressesLoading(false);
  }, []);

  useEffect(() => {
    document.title = "My Account — MEN'S CHOICE";
    if (!authReady) return;
    if (!user?.isLoggedIn) {
      showToast('Please sign in to access your account.', 'info');
      navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`, { replace: true });
      return;
    }

    setProfName(user.name || '');
    setProfEmail(user.email || '');
    setProfPhone(user.phone || '');
    if (user.category) setProfCategory(user.category);

    loadOrders();
    loadAddresses();
  }, [authReady, user, location.pathname, location.search, navigate, showToast, loadOrders, loadAddresses]);

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab');
    if (t && ['profile', 'orders', 'addresses', 'wishlist', 'security'].includes(t)) {
      setActiveTab(t);
    }
  }, [location.search]);

  if (!authReady || !user?.isLoggedIn) {
    return (
      <div className="mx-auto max-w-[1360px] px-6 py-24 text-center text-sm text-[#6B7280]">
        Loading account dashboard...
      </div>
    );
  }

  const isStaff = Boolean(user.is_staff || user.is_superuser);
  const initials =
    (user.name || user.email || 'MC')
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'MC';

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!profName.trim() || !profEmail.trim() || !profPhone.trim()) {
      showToast('Please fill in all required profile fields.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await updateProfile({
        name: profName.trim(),
        email: profEmail.trim(),
        phone: profPhone.trim(),
        category: profCategory,
      });
      if (res.success) {
        await refreshAuth();
        showToast('Profile details updated successfully!', 'success');
      } else {
        showToast(res.message || 'Failed to update profile.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Error updating profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDownloadPdf = async (orderNumber) => {
    setDownloadingPdfFor(orderNumber);
    const res = await downloadOrderInvoice(orderNumber);
    if (!res.success) {
      showToast(res.message || 'Could not download PDF bill.', 'error');
    } else {
      showToast(`Invoice PDF downloaded for Order #${orderNumber}.`, 'success');
    }
    setDownloadingPdfFor('');
  };

  const handleBuyAgain = async (item) => {
    const identifier = item.product_slug || item.product || item.product_id;
    if (!identifier) {
      showToast('Product cannot be re-ordered at this moment.', 'error');
      return;
    }
    const resolved = await fetchProductByIdOrSlug(identifier);
    const ok = addToCart(resolved || identifier, item.size, item.color || 'Standard', 1, true);
    if (!ok) {
      showToast('Product is no longer available to add to bag.', 'error');
      return;
    }
  };

  const openAddrModal = (addr = null) => {
    setAddrErrors({});
    if (addr) {
      setEditingAddr(addr);
      setAddrForm({
        full_name: addr.full_name || '',
        phone: addr.phone || '',
        address_line1: addr.address_line1 || '',
        landmark: addr.landmark || '',
        pincode: addr.pincode || '',
        city: addr.city || '',
        state: addr.state || '',
        address_type: addr.address_type || 'HOME',
        is_default: Boolean(addr.is_default),
      });
    } else {
      setEditingAddr(null);
      setAddrForm({
        full_name: user.name || '',
        phone: user.phone || '',
        address_line1: '',
        landmark: '',
        pincode: '',
        city: '',
        state: '',
        address_type: 'HOME',
        is_default: false,
      });
    }
    setAddrModalOpen(true);
  };

  const handleAddressSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!addrForm.full_name.trim()) errs.full_name = 'Please enter recipient name.';
    if (!addrForm.phone.trim() || !/^[6-9]\d{9}$/.test(addrForm.phone.replace(/[\s+-]/g, ''))) {
      errs.phone = 'Please enter a valid 10-digit mobile number.';
    }
    if (!addrForm.address_line1.trim()) errs.address_line1 = 'Please enter street address / flat details.';
    if (!addrForm.pincode.trim() || !/^\d{6}$/.test(addrForm.pincode.trim())) {
      errs.pincode = 'Please enter a valid 6-digit PIN code.';
    }
    if (!addrForm.city.trim()) errs.city = 'Please enter city.';
    if (!addrForm.state.trim()) errs.state = 'Please enter state.';

    setAddrErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingAddr(true);
    try {
      const res = editingAddr
        ? await updateAddress(editingAddr.id, addrForm)
        : await createAddress(addrForm);
      if (res.success) {
        showToast(editingAddr ? 'Address updated successfully!' : 'Address added successfully!', 'success');
        setAddrModalOpen(false);
        await loadAddresses();
      } else {
        showToast(res.message || 'Failed to save address.', 'error');
      }
    } catch (err) {
      showToast(`Error saving address: ${err.message}`, 'error');
    } finally {
      setSavingAddr(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!pwdCurrent) errs.current = 'Please enter your current password.';
    if (!pwdNew) errs.newPwd = 'Please enter a new password.';
    else if (pwdNew.length < 8) errs.newPwd = 'New password must be at least 8 characters long.';
    if (!pwdConfirm) errs.confirm = 'Please confirm your new password.';
    else if (pwdNew !== pwdConfirm) errs.confirm = 'Passwords do not match.';

    setPwdErrors(errs);
    setPwdAlert(null);
    if (Object.keys(errs).length > 0) return;

    setSavingPwd(true);
    try {
      const res = await changePassword({ currentPassword: pwdCurrent, newPassword: pwdNew });
      setPwdAlert({ ok: res.success, text: res.message });
      if (res.success) {
        setPwdCurrent('');
        setPwdNew('');
        setPwdConfirm('');
        showToast('Password changed successfully!', 'success');
      }
    } catch (err) {
      setPwdAlert({ ok: false, text: err.message || 'Failed to update password.' });
    } finally {
      setSavingPwd(false);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    navigate('/');
    window.location.reload();
  };

  return (
    <div className="min-h-[85vh] bg-[#F7F7F7] pb-16">
      {/* Dark Account Header */}
      <div className="bg-[#111111] py-8 text-white">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-6 max-md:px-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 font-display text-xl font-bold text-white">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold">{user.name || 'Valued Customer'}</h1>
                <span
                  className={`rounded-xs px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    isStaff ? 'bg-white text-black' : 'bg-white/15 text-white'
                  }`}
                >
                  {isStaff ? 'STAFF ADMIN' : 'MEMBER'}
                </span>
              </div>
              <p className="text-sm text-[#9CA3AF]">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isStaff && (
              <Link
                to="/admin-dashboard"
                className="inline-flex items-center gap-2 rounded-xs bg-white px-4 py-2 text-[13px] font-semibold text-black transition hover:bg-[#E5E7EB]"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Admin Dashboard</span>
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xs border border-white/25 px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-white/10"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto mt-8 grid max-w-[1360px] grid-cols-1 gap-8 px-6 lg:grid-cols-[260px_1fr] max-md:mt-5 max-md:gap-5 max-md:px-4 max-sm:px-3">
        {/* Sidebar Tabs */}
        <aside className="rounded border border-[#E5E7EB] bg-white p-3 max-lg:p-2">
          <nav className="flex flex-col gap-1 max-lg:flex-row max-lg:overflow-x-auto max-lg:gap-1.5">
            {[
              { id: 'profile', label: 'My Profile', icon: User },
              { id: 'orders', label: 'My Orders', icon: Package, badge: orders.length },
              { id: 'addresses', label: 'Saved Addresses', icon: MapPin, badge: addresses.length },
              { id: 'wishlist', label: 'Wishlist', icon: Heart, badge: wishlist.count },
              { id: 'security', label: 'Security & Password', icon: Lock },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-xs px-3.5 py-2.5 text-left text-sm font-medium transition max-lg:w-auto max-lg:shrink-0 max-lg:whitespace-nowrap max-lg:gap-2 max-lg:px-3 max-lg:py-2 max-lg:text-xs ${
                    active ? 'bg-[#111111] text-white' : 'text-[#111111] hover:bg-[#F7F7F7]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="flex-1">{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        active ? 'bg-white text-[#111111]' : 'bg-[#F7F7F7] text-[#6B7280]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {isStaff && (
              <Link
                to="/admin-dashboard"
                className="mt-2 flex items-center gap-3 border-l-[3px] border-black bg-[#F7F7F7] px-3.5 py-2.5 text-sm font-semibold text-black hover:bg-[#E5E7EB] max-lg:mt-0 max-lg:shrink-0 max-lg:whitespace-nowrap max-lg:gap-2 max-lg:px-3 max-lg:py-2 max-lg:text-xs"
              >
                <LayoutDashboard className="h-[18px] w-[18px]" />
                <span className="flex-1">Admin Dashboard</span>
                <span className="rounded-xs bg-[#111111] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  STAFF
                </span>
              </Link>
            )}
          </nav>
        </aside>

        {/* Tab Panels */}
        <div className="min-w-0 rounded border border-[#E5E7EB] bg-white p-6 max-sm:p-4">
          {/* 1. Profile */}
          {activeTab === 'profile' && (
            <div>
              <h2 className="mb-1 font-display text-xl font-bold text-[#111111]">Profile Information</h2>
              <p className="mb-6 text-sm text-[#6B7280]">Manage your personal details and style preferences.</p>

              <form onSubmit={handleProfileSubmit} className="max-w-[560px] space-y-4">
                <div>
                  <label htmlFor="prof-name" className="mb-1.5 block text-xs font-semibold text-[#111111]">
                    Full Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                    required
                    className="w-full rounded-xs border border-[#E5E7EB] px-3.5 py-2.5 text-sm outline-none focus:border-[#111111]"
                  />
                </div>

                <div>
                  <label htmlFor="prof-email" className="mb-1.5 block text-xs font-semibold text-[#111111]">
                    Email Address
                  </label>
                  <input
                    id="prof-email"
                    type="email"
                    value={profEmail}
                    onChange={(e) => setProfEmail(e.target.value)}
                    required
                    className="w-full rounded-xs border border-[#E5E7EB] px-3.5 py-2.5 text-sm outline-none focus:border-[#111111]"
                  />
                </div>

                <div>
                  <label htmlFor="prof-phone" className="mb-1.5 block text-xs font-semibold text-[#111111]">
                    Mobile Number
                  </label>
                  <input
                    id="prof-phone"
                    type="tel"
                    value={profPhone}
                    onChange={(e) => setProfPhone(e.target.value)}
                    required
                    className="w-full rounded-xs border border-[#E5E7EB] px-3.5 py-2.5 text-sm outline-none focus:border-[#111111]"
                  />
                </div>

                <div>
                  <label htmlFor="prof-category" className="mb-1.5 block text-xs font-semibold text-[#111111]">
                    Preferred Style Category
                  </label>
                  <select
                    id="prof-category"
                    value={profCategory}
                    onChange={(e) => setProfCategory(e.target.value)}
                    className="w-full rounded-xs border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#111111]"
                  >
                    <option value="Jeans">Jeans &amp; Denim</option>
                    <option value="Shirts">Oxford &amp; Linen Shirts</option>
                    <option value="T-Shirts">Premium Tees</option>
                    <option value="Jackets">Outerwear &amp; Jackets</option>
                    <option value="Trousers">Tailored Trousers</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="cursor-pointer rounded-xs bg-[#111111] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2B2B2B] disabled:opacity-60"
                >
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </div>
          )}

          {/* 2. Orders */}
          {activeTab === 'orders' && (
            <div>
              <h2 className="mb-1 font-display text-xl font-bold text-[#111111]">Order History</h2>
              <p className="mb-6 text-sm text-[#6B7280]">Track shipments, download PDF bills, or manage recent orders.</p>

              {ordersLoading ? (
                <div className="py-12 text-center text-sm text-[#6B7280]">Loading your orders...</div>
              ) : orders.length === 0 ? (
                <div className="rounded border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-12 text-center">
                  <div className="mb-2 text-4xl">📦</div>
                  <h3 className="text-base font-semibold text-[#111111]">No Orders Placed Yet</h3>
                  <p className="mt-1 text-sm text-[#6B7280]">
                    Your order history will appear here once you make your first purchase.
                  </p>
                  <Link
                    to="/shop"
                    className="mt-4 inline-flex rounded-xs bg-[#111111] px-5 py-2 text-xs font-semibold text-white"
                  >
                    Start Shopping
                  </Link>
                </div>
              ) : (
                <div className="space-y-6">
                  {orders.map((order) => {
                    const formattedDate =
                      order.created_at_formatted ||
                      new Date(order.created_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      });
                    const hasDeliveryEstimate = Boolean(
                      order.expected_delivery_range || order.delivery_estimate_text
                    );

                    return (
                      <div key={order.order_number} className="rounded border border-[#E5E7EB] p-5 max-sm:p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                          <div>
                            <div className="font-mono text-sm font-bold text-[#111111]">
                              Order #{order.order_number}
                            </div>
                            <div className="text-xs text-[#6B7280]">Placed on {formattedDate}</div>
                          </div>
                          <span
                            className={`rounded-xs px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white ${
                              order.status === 'CANCELLED' ? 'bg-[#DC2626]' : 'bg-[#111111]'
                            }`}
                          >
                            {order.status}
                          </span>
                        </div>

                        {hasDeliveryEstimate && (
                          <div className="mt-3 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs">
                            <div className="font-semibold text-[#111111]">
                              🚚 Expected Delivery:{' '}
                              <strong>{order.expected_delivery_range || '3–5 Business Days'}</strong>
                            </div>
                            <div className="mt-0.5 text-[#6B7280]">
                              {order.delivery_estimate_text ? `${order.delivery_estimate_text} • ` : ''}
                              Time Window: {order.delivery_time_window || '10:00 AM – 7:00 PM'}
                            </div>
                          </div>
                        )}

                        <OrderTimeline order={order} />

                        <div className="mt-4 divide-y divide-[#F3F4F6]">
                          {(order.items || []).map((item, idx) => (
                            <div key={item.id || idx} className="flex flex-wrap items-center gap-3 py-3">
                              <img
                                src={item.product_image || fallbackJeansImg}
                                alt={item.product_name}
                                className="h-[72px] w-[60px] shrink-0 rounded-xs bg-[#F7F7F7] object-cover object-top"
                              />
                              <div className="min-w-0 flex-1 basis-[150px]">
                                <div className="text-sm font-semibold text-[#111111]">{item.product_name}</div>
                                <div className="mt-0.5 text-xs text-[#6B7280]">
                                  Size: <strong>{item.size}</strong> | Color:{' '}
                                  <strong>{item.color || 'Standard'}</strong> | Qty:{' '}
                                  <strong>{item.quantity}</strong>
                                </div>
                              </div>
                              <div className="text-right max-sm:flex max-sm:w-full max-sm:items-center max-sm:justify-between max-sm:text-left">
                                <div className="text-sm font-bold text-[#111111]">
                                  ₹{parseFloat(item.unit_price).toLocaleString('en-IN')}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleBuyAgain(item)}
                                  className="mt-1 cursor-pointer rounded-xs border border-[#111111] px-2.5 py-1 text-[11px] font-semibold text-[#111111] hover:bg-[#111111] hover:text-white"
                                >
                                  Buy Again
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
                          <div className="text-sm">
                            Total:{' '}
                            <span className="font-bold text-[#111111]">
                              ₹{parseFloat(order.total_amount).toLocaleString('en-IN')}
                            </span>{' '}
                            <span className="text-xs text-[#6B7280]">
                              ({order.payment_method} &middot; {order.payment_status})
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={downloadingPdfFor === order.order_number}
                              onClick={() => handleDownloadPdf(order.order_number)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xs bg-[#111111] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2B2B2B] disabled:opacity-60"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>
                                {downloadingPdfFor === order.order_number
                                  ? 'Generating PDF...'
                                  : 'Download Bill (PDF)'}
                              </span>
                            </button>

                            <Link
                              to={`/order-confirmation?order_number=${encodeURIComponent(order.order_number)}`}
                              className="inline-flex items-center rounded-xs border border-[#111111] px-3.5 py-2 text-xs font-semibold text-[#111111] hover:bg-[#F7F7F7]"
                            >
                              View Receipt
                            </Link>

                            {order.is_cancellable && (
                              <button
                                type="button"
                                onClick={() => setCancelOrderTarget(order)}
                                className="cursor-pointer rounded-xs border border-[#FECACA] px-3.5 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                              >
                                Cancel Order
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. Saved Addresses */}
          {activeTab === 'addresses' && (
            <div>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#111111]">Saved Addresses</h2>
                  <p className="text-sm text-[#6B7280]">Manage shipping destinations for faster checkout.</p>
                </div>
                <button
                  type="button"
                  onClick={() => openAddrModal(null)}
                  className="cursor-pointer rounded-xs bg-[#111111] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2B2B2B]"
                >
                  + Add New Address
                </button>
              </div>

              {addressesLoading ? (
                <div className="py-12 text-center text-sm text-[#6B7280]">Loading saved addresses...</div>
              ) : addresses.length === 0 ? (
                <div className="rounded border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-12 text-center">
                  <div className="mb-2 text-4xl">📍</div>
                  <h3 className="text-base font-semibold text-[#111111]">No Saved Addresses</h3>
                  <p className="mt-1 text-sm text-[#6B7280]">
                    Save delivery addresses for faster checkout during purchases.
                  </p>
                  <button
                    type="button"
                    onClick={() => openAddrModal(null)}
                    className="mt-4 cursor-pointer rounded-xs bg-[#111111] px-5 py-2 text-xs font-semibold text-white"
                  >
                    + Add Your First Address
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className={`rounded border p-4 ${
                        addr.is_default ? 'border-[#111111] bg-[#FAFAFA]' : 'border-[#E5E7EB] bg-white'
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-xs border border-[#E5E7EB] bg-[#F7F7F7] px-2 py-0.5 text-[10px] font-bold uppercase">
                            {addr.address_type === 'OFFICE' ? 'WORK' : addr.address_type}
                          </span>
                          <strong className="text-sm text-[#111111]">{addr.full_name}</strong>
                        </div>
                        {addr.is_default && (
                          <span className="rounded-xs bg-[#111111] px-2 py-0.5 text-[10px] font-bold text-white">
                            DEFAULT
                          </span>
                        )}
                      </div>

                      <div className="text-xs leading-relaxed text-[#6B7280]">
                        {addr.address_line1}
                        {addr.landmark ? `, ${addr.landmark}` : ''}
                        <br />
                        {addr.city}, {addr.state} — <strong>{addr.pincode}</strong>
                      </div>
                      <div className="mt-2 text-xs text-[#111111]">
                        Phone: <strong>{addr.phone}</strong>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openAddrModal(addr)}
                          className="cursor-pointer rounded-xs border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:border-[#111111]"
                        >
                          Edit
                        </button>
                        {!addr.is_default && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await updateAddress(addr.id, { is_default: true });
                              if (res.success) {
                                showToast('Default address updated.', 'success');
                                loadAddresses();
                              }
                            }}
                            className="cursor-pointer rounded-xs border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:border-[#111111]"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm('Are you sure you want to delete this address?')) return;
                            const res = await deleteAddress(addr.id);
                            if (res.success) {
                              showToast('Address deleted successfully.', 'info');
                              loadAddresses();
                            }
                          }}
                          className="cursor-pointer rounded-xs border border-[#FECACA] px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. Wishlist */}
          {activeTab === 'wishlist' && (
            <div>
              <h2 className="mb-1 font-display text-xl font-bold text-[#111111]">Saved Wishlist</h2>
              <p className="mb-6 text-sm text-[#6B7280]">Quickly move saved styles into your shopping bag.</p>

              {wishlist.items.length === 0 ? (
                <div className="rounded border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-12 text-center">
                  <div className="mb-2 text-4xl">♡</div>
                  <h3 className="text-base font-semibold text-[#111111]">Your Wishlist is Empty</h3>
                  <p className="mt-1 text-sm text-[#6B7280]">
                    Explore our collection and click the heart icon to save favorite items.
                  </p>
                  <Link
                    to="/shop"
                    className="mt-4 inline-flex rounded-xs bg-[#111111] px-5 py-2 text-xs font-semibold text-white"
                  >
                    Explore Collection
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 max-sm:gap-2.5">
                  {wishlist.items.map((item) => {
                    const price = item.currentPrice !== undefined ? item.currentPrice : item.price || 0;
                    const img = item.images?.front || item.image || item.primary_image || fallbackJeansImg;
                    const sz = item.sizes?.[0] || '32';
                    const col = item.colors?.[0] || 'Standard';
                    return (
                      <div key={item.slug || item.id} className="min-w-0 overflow-hidden rounded border border-[#E5E7EB] bg-white">
                        <div className="aspect-[4/5] bg-[#F7F7F7]">
                          <img src={img} alt={item.name} className="h-full w-full object-cover object-top" />
                        </div>
                        <div className="p-3.5 max-sm:p-2.5">
                          <div className="truncate text-sm font-semibold text-[#111111] max-sm:text-xs">{item.name}</div>
                          <div className="mt-1 text-sm font-bold text-[#111111] max-sm:text-xs">
                            ₹{Math.round(price).toLocaleString('en-IN')}
                          </div>
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            <Link
                              to={`/product?slug=${encodeURIComponent(item.slug || item.id)}`}
                              className="flex-1 rounded-xs border border-[#111111] py-1.5 text-center text-xs font-semibold text-[#111111]"
                            >
                              View
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                addToCart(item, sz, col, 1, true);
                                showToast(`Added ${item.name} to your bag!`, 'success');
                              }}
                              className="flex-1 cursor-pointer rounded-xs bg-[#111111] py-1.5 text-xs font-semibold text-white"
                            >
                              Add to Bag
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                removeFromWishlist(item);
                                showToast('Removed item from your wishlist.', 'info');
                              }}
                              className="cursor-pointer rounded-xs border border-[#FECACA] px-2.5 text-xs font-bold text-[#DC2626]"
                            >
                              &times;
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. Security */}
          {activeTab === 'security' && (
            <div>
              <h2 className="mb-1 font-display text-xl font-bold text-[#111111]">Security &amp; Password</h2>
              <p className="mb-6 text-sm text-[#6B7280]">Update your account password to keep your profile protected.</p>

              {pwdAlert && (
                <div
                  className={`mb-4 max-w-[460px] rounded-xs border px-3.5 py-2.5 text-xs font-medium ${
                    pwdAlert.ok
                      ? 'border-[#86EFAC] bg-[#DCFCE7] text-[#166534]'
                      : 'border-[#FCA5A5] bg-[#FEE2E2] text-[#991B1B]'
                  }`}
                >
                  {pwdAlert.text}
                </div>
              )}

              <form onSubmit={handlePasswordSubmit} className="max-w-[460px] space-y-4">
                {[
                  { id: 'current', label: 'Current Password', val: pwdCurrent, setVal: setPwdCurrent, err: pwdErrors.current },
                  { id: 'newPwd', label: 'New Password (min 8 chars)', val: pwdNew, setVal: setPwdNew, err: pwdErrors.newPwd },
                  { id: 'confirm', label: 'Confirm New Password', val: pwdConfirm, setVal: setPwdConfirm, err: pwdErrors.confirm },
                ].map((f) => {
                  const shown = Boolean(showPwdFields[f.id]);
                  return (
                    <div key={f.id}>
                      <label className="mb-1.5 block text-xs font-semibold text-[#111111]">{f.label}</label>
                      <div className="relative">
                        <input
                          type={shown ? 'text' : 'password'}
                          value={f.val}
                          onChange={(e) => {
                            f.setVal(e.target.value);
                            setPwdErrors((p) => ({ ...p, [f.id]: '' }));
                          }}
                          className="w-full rounded-xs border border-[#E5E7EB] py-2.5 pl-3.5 pr-10 text-sm outline-none focus:border-[#111111]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPwdFields((p) => ({ ...p, [f.id]: !p[f.id] }))}
                          className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#6B7280]"
                        >
                          {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {f.err && <p className="mt-1 text-xs text-[#DC2626]">{f.err}</p>}
                    </div>
                  );
                })}

                <button
                  type="submit"
                  disabled={savingPwd}
                  className="cursor-pointer rounded-xs bg-[#111111] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#2B2B2B] disabled:opacity-60"
                >
                  {savingPwd ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Address Modal */}
      {addrModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddrModalOpen(false);
          }}
          className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h3 className="font-display text-lg font-bold text-[#111111]">
                {editingAddr ? 'Edit Delivery Address' : 'Add Delivery Address'}
              </h3>
              <button
                type="button"
                onClick={() => setAddrModalOpen(false)}
                className="cursor-pointer rounded p-1 text-[#6B7280] hover:bg-[#F7F7F7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddressSave} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Full Name *</label>
                  <input
                    type="text"
                    value={addrForm.full_name}
                    onChange={(e) => setAddrForm((p) => ({ ...p, full_name: e.target.value }))}
                    className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                  {addrErrors.full_name && <p className="mt-0.5 text-xs text-[#DC2626]">{addrErrors.full_name}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Phone *</label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                  {addrErrors.phone && <p className="mt-0.5 text-xs text-[#DC2626]">{addrErrors.phone}</p>}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Address Line *</label>
                <input
                  type="text"
                  value={addrForm.address_line1}
                  onChange={(e) => setAddrForm((p) => ({ ...p, address_line1: e.target.value }))}
                  className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                />
                {addrErrors.address_line1 && <p className="mt-0.5 text-xs text-[#DC2626]">{addrErrors.address_line1}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Landmark (Optional)</label>
                <input
                  type="text"
                  value={addrForm.landmark}
                  onChange={(e) => setAddrForm((p) => ({ ...p, landmark: e.target.value }))}
                  className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Pincode *</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={addrForm.pincode}
                    onChange={(e) => setAddrForm((p) => ({ ...p, pincode: e.target.value }))}
                    className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                  {addrErrors.pincode && <p className="mt-0.5 text-xs text-[#DC2626]">{addrErrors.pincode}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">City *</label>
                  <input
                    type="text"
                    value={addrForm.city}
                    onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                  {addrErrors.city && <p className="mt-0.5 text-xs text-[#DC2626]">{addrErrors.city}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">State *</label>
                  <input
                    type="text"
                    value={addrForm.state}
                    onChange={(e) => setAddrForm((p) => ({ ...p, state: e.target.value }))}
                    className="w-full rounded-xs border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                  {addrErrors.state && <p className="mt-0.5 text-xs text-[#DC2626]">{addrErrors.state}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                <div className="flex gap-4">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="radio"
                      checked={addrForm.address_type === 'HOME'}
                      onChange={() => setAddrForm((p) => ({ ...p, address_type: 'HOME' }))}
                      className="accent-[#111111]"
                    />
                    <span>HOME</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="radio"
                      checked={addrForm.address_type === 'OFFICE'}
                      onChange={() => setAddrForm((p) => ({ ...p, address_type: 'OFFICE' }))}
                      className="accent-[#111111]"
                    />
                    <span>WORK / OFFICE</span>
                  </label>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={addrForm.is_default}
                    onChange={(e) => setAddrForm((p) => ({ ...p, is_default: e.target.checked }))}
                    className="accent-[#111111]"
                  />
                  <span>Set as Default Address</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E5E7EB] pt-4">
                <button
                  type="button"
                  onClick={() => setAddrModalOpen(false)}
                  className="cursor-pointer rounded-xs border border-[#111111] px-4 py-2 text-xs font-semibold text-[#111111]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAddr}
                  className="cursor-pointer rounded-xs bg-[#111111] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2B2B2B] disabled:opacity-60"
                >
                  {savingAddr ? 'Saving...' : editingAddr ? 'Update Address' : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CancelOrderModal
        order={cancelOrderTarget}
        onClose={() => setCancelOrderTarget(null)}
        onSuccess={() => loadOrders()}
      />
    </div>
  );
}
