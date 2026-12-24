import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Download, ExternalLink, FileText, Truck, X } from 'lucide-react';
import { fetchWithAuth } from '../../js/services/api.js';
import { downloadOrderInvoice } from '../../js/services/order-service.js';
import { formatAdminDate, formatStatusLabel, PaymentBadge } from './AdminBadges.jsx';

export default function OrderDetailModal({ orderNumber, onClose, onUpdated, notify }) {
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState(null);
  const [newStatus, setNewStatus] = useState('PROCESSING');
  const [statusNotes, setStatusNotes] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  const [showShipConfirm, setShowShipConfirm] = useState(false);
  const [bookingShip, setBookingShip] = useState(false);
  const [shipError, setShipError] = useState('');
  const [copiedAwb, setCopiedAwb] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    const res = await fetchWithAuth(`/api/admin/orders/${orderNumber}/`);
    if (!res.ok) {
      notify('Failed to fetch order details.');
      onClose();
      return;
    }
    const d = await res.json();
    setOrder(d.order);
    setNewStatus(d.order?.status || 'PROCESSING');
    setLoading(false);
  }, [orderNumber, notify, onClose]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleDownloadPdf = async () => {
    if (!order) return;
    setDownloadingPdf(true);
    const dlRes = await downloadOrderInvoice(order.order_number);
    if (!dlRes.success) {
      notify(dlRes.message || 'Could not download PDF bill.');
    } else {
      notify(`Invoice PDF downloaded for Order #${order.order_number}.`);
    }
    setDownloadingPdf(false);
  };

  const handleCopyAwb = async () => {
    if (!order?.shiprocket_awb) return;
    try {
      await navigator.clipboard.writeText(order.shiprocket_awb);
      setCopiedAwb(true);
      setTimeout(() => setCopiedAwb(false), 2000);
    } catch (_) {
      notify(`AWB copied: ${order.shiprocket_awb}`);
    }
  };

  const handleConfirmShip = async () => {
    if (!order) return;
    setBookingShip(true);
    setShipError('');
    try {
      const shipRes = await fetchWithAuth(`/api/admin/orders/${order.order_number}/shiprocket-ship/`, {
        method: 'POST',
      });
      const shipData = await shipRes.json();
      if (!shipRes.ok || !shipData.success) {
        throw new Error(shipData.message || 'Failed to book Shiprocket shipment.');
      }
      notify(shipData.message || 'Shipment booked successfully!');
      setShowShipConfirm(false);
      await loadOrder();
      onUpdated();
    } catch (err) {
      setShipError(err.message);
      setBookingShip(false);
    }
  };

  const handleSaveStatus = async () => {
    if (!order) return;
    setSavingStatus(true);
    try {
      const patchRes = await fetchWithAuth(`/api/admin/orders/${order.order_number}/status/`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus, notes: statusNotes.trim() }),
      });
      const patchData = await patchRes.json();
      if (!patchRes.ok || !patchData.success) {
        throw new Error(patchData.message || 'Status transition denied.');
      }
      notify(`Order status updated to ${formatStatusLabel(newStatus)}.`);
      onUpdated();
      onClose();
    } catch (err) {
      notify(err.message);
      setSavingStatus(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-[740px] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 max-sm:px-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Order {orderNumber}</h3>
            {order && (
              <span className="text-xs text-slate-500">Placed on {formatAdminDate(order.created_at)}</span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading || !order ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading order details...</div>
        ) : (
          <div className="space-y-4 p-6 max-sm:p-4">
            {/* Order Meta Snapshot */}
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Customer</div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {order.shipping_name || order.user?.username || 'Guest'}
                </div>
                <div className="text-xs text-slate-500">{order.user?.email || ''}</div>
                <div className="text-xs text-slate-500">{order.shipping_phone || ''}</div>
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Shipping Destination
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900">
                  {order.shipping_city || 'City'}, {order.shipping_pincode || order.shipping_postal_code || ''}
                </div>
                <div className="mt-0.5 text-xs leading-snug text-slate-500">
                  {order.shipping_address || order.shipping_address_line1 || ''}
                  <br />
                  {order.shipping_state ? `${order.shipping_state}, India` : ''}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Payment State
                </div>
                <div className="mt-1">
                  <PaymentBadge status={order.payment_status} />
                </div>
                <div className="mt-1.5 text-xs text-slate-500">
                  Method: <strong>{order.payment_method || 'Online'}</strong>
                </div>
              </div>
            </div>

            {/* Items Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Item</th>
                    <th className="px-4 py-2.5">Variant</th>
                    <th className="px-4 py-2.5">Quantity</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(order.items || []).map((item, idx) => (
                    <tr key={item.id || idx}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{item.product_name}</td>
                      <td className="px-4 py-2.5">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {item.size || '32'} / {item.color || 'Standard'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">{item.quantity}</td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        ₹{Number(item.total_price ?? item.subtotal ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Total Calculation */}
            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal:</span>
                <span>₹{Number(order.subtotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Shipping Delivery:</span>
                <span>
                  ₹{Number(order.delivery_charge || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
              {Number(order.discount || 0) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount Applied:</span>
                  <span>-₹{Number(order.discount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              <div className="mt-1 flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>Total Amount:</span>
                <span>₹{Number(order.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>

            {/* Shiprocket Console */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
                    <Truck className="h-[18px] w-[18px]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Shiprocket Shipping &amp; Logistics</h4>
                    <span className="text-xs text-slate-500">Automated courier dispatch &amp; tracking console</span>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    order.shiprocket_awb ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {order.shiprocket_awb ? order.shiprocket_status || 'BOOKED' : 'Unbooked'}
                </span>
              </div>

              {order.shiprocket_awb ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-4">
                    <div>
                      <span className="block text-slate-500">Courier Partner</span>
                      <span className="font-semibold text-slate-900">
                        {order.shiprocket_courier_name || 'Assigned Courier'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">AWB Tracking #</span>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-900">{order.shiprocket_awb}</span>
                        <button
                          type="button"
                          onClick={handleCopyAwb}
                          className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px]"
                        >
                          <Copy className="h-3 w-3" />
                          <span>{copiedAwb ? '✓ Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>
                    <div>
                      <span className="block text-slate-500">Shipment ID</span>
                      <span className="font-mono text-slate-900">{order.shiprocket_shipment_id || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Estimated Delivery</span>
                      <span className="text-slate-900">
                        {order.expected_delivery_range || order.delivery_estimate_text || 'Standard delivery'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {order.shiprocket_tracking_url && (
                      <a
                        href={order.shiprocket_tracking_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Track on Courier Portal
                      </a>
                    )}
                    {order.shiprocket_label_url && (
                      <a
                        href={order.shiprocket_label_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <FileText className="h-3.5 w-3.5" /> Shipping Label (PDF)
                      </a>
                    )}
                    {order.shiprocket_manifest_url && (
                      <a
                        href={order.shiprocket_manifest_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <FileText className="h-3.5 w-3.5" /> Manifest (PDF)
                      </a>
                    )}
                  </div>
                </div>
              ) : order.status === 'CANCELLED' ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                  <strong>🚫 Ineligible for Dispatch:</strong> This order is cancelled. Shiprocket shipment and AWB generation are blocked.
                </div>
              ) : order.status === 'DELIVERED' ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                  <strong>✅ Completed Delivery:</strong> This order is permanently marked as Delivered.
                </div>
              ) : order.payment_method !== 'COD' && order.payment_status !== 'PAID' ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                  <strong>⏳ Awaiting Payment Verification:</strong> Dispatch via Shiprocket is blocked until online payment is confirmed.
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">Ready for Fulfillment</div>
                      <div className="text-xs text-slate-500">
                        Destination: <strong>{order.shipping_city || 'City'} ({order.shipping_pincode || 'Pincode'})</strong> &bull; Method: <strong>{order.payment_method || 'COD'}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowShipConfirm(true)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Truck className="h-3.5 w-3.5" /> Ship via Shiprocket
                    </button>
                  </div>

                  {showShipConfirm && (
                    <div className="mt-3 rounded-lg border border-slate-300 bg-white p-3">
                      <div className="mb-1 text-xs font-bold text-slate-900">Confirm Dispatch via Shiprocket</div>
                      <p className="mb-3 text-xs text-slate-600">
                        Assigning shipment to destination pincode <strong>{order.shipping_pincode || ''}</strong>. This will request courier allocation and generate an AWB number.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={bookingShip}
                          onClick={handleConfirmShip}
                          className="cursor-pointer rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                        >
                          {bookingShip ? 'Booking Shipment...' : 'Confirm & Generate AWB'}
                        </button>
                        <button
                          type="button"
                          disabled={bookingShip}
                          onClick={() => setShowShipConfirm(false)}
                          className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                      </div>
                      {shipError && <div className="mt-2 text-xs font-medium text-red-600">{shipError}</div>}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Fulfillment Status Update */}
            {order.status === 'CANCELLED' ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                <div className="text-sm font-bold">🚫 Order Cancelled</div>
                <p className="mt-1">
                  This order has been cancelled and reserved inventory was restored.
                </p>
                {order.cancellation_details && (
                  <div className="mt-2 border-t border-dashed border-red-300 pt-2">
                    <div><strong>Cancelled At:</strong> {order.cancellation_details.cancelled_at || ''}</div>
                    <div><strong>Cancelled By:</strong> {order.cancellation_details.cancelled_by || 'Customer'}</div>
                    <div><strong>Reason:</strong> {order.cancellation_details.reason || 'None provided'}</div>
                  </div>
                )}
              </div>
            ) : order.status === 'DELIVERED' ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                <div className="text-sm font-bold">✅ Order Delivered &amp; Fulfilled</div>
                <p className="mt-1">This order has completed its delivery cycle and is permanently marked as Delivered.</p>
              </div>
            ) : (
              <div className="border-t border-slate-200 pt-4">
                <h4 className="mb-3 text-sm font-bold text-slate-900">Update Order Fulfillment Status</h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">New Status</label>
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
                    >
                      <option value="AWAITING_PAYMENT">Awaiting Payment</option>
                      <option value="PROCESSING">Processing</option>
                      <option value="SHIPPED">In Transit / Shipped</option>
                      <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                      <option value="DELIVERED">Delivered</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Staff Log Notes</label>
                    <input
                      type="text"
                      value={statusNotes}
                      onChange={(e) => setStatusNotes(e.target.value)}
                      placeholder="e.g. Courier tracking #AWB1298492"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            disabled={downloadingPdf || !order}
            onClick={handleDownloadPdf}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloadingPdf ? 'Generating PDF...' : 'Download Bill (PDF)'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Close
          </button>
          {order && order.status !== 'CANCELLED' && order.status !== 'DELIVERED' && (
            <button
              type="button"
              disabled={savingStatus}
              onClick={handleSaveStatus}
              className="cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingStatus ? 'Updating...' : 'Save Status Update'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
