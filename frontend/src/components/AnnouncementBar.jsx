import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, RotateCcw, ShieldCheck, Truck } from 'lucide-react';

export default function AnnouncementBar() {
  return (
    <div className="relative z-[1000] border-b border-white/10 bg-[#111111] px-4 py-2 text-xs tracking-[0.04em] text-white">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4">
        <div className="hidden items-center gap-5 text-[11px] text-[#E5E7EB] min-[861px]:flex" aria-label="Customer assurances">
          <Link to="/shop" className="inline-flex items-center gap-1.5 text-[#E5E7EB] transition-colors hover:text-white">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Easy 15-Day Returns</span>
          </Link>
          <Link to="/shop" className="inline-flex items-center gap-1.5 text-[#E5E7EB] transition-colors hover:text-white">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>100% Secure Payments</span>
          </Link>
        </div>

        <div className="mx-auto flex items-center gap-2 font-medium">
          <Truck className="h-3.5 w-3.5 shrink-0" />
          <span>Free Delivery on Orders Above ₹999</span>
        </div>

        <div className="hidden items-center gap-5 text-[11px] text-[#E5E7EB] min-[861px]:flex">
          <Link to="/account?tab=orders" className="inline-flex items-center gap-1.5 text-[#E5E7EB] transition-colors hover:text-white">
            <MapPin className="h-3.5 w-3.5" />
            <span>Track Order</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
