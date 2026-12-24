import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import NoIndex from '../components/NoIndex.jsx';
import SeoHead from '../components/SeoHead.jsx';

export default function NotFoundPage() {
  return (
    <>
      <NoIndex />
      <SeoHead
        title="Page Not Found (404) — MEN'S CHOICE"
        description="The requested page could not be found at MEN'S CHOICE."
        robots="noindex, nofollow"
      />
      <div className="flex min-h-[calc(100vh-180px)] items-center justify-center bg-[#F7F7F7] px-4 py-16 max-sm:px-3 max-sm:py-10">
        <div className="w-full max-w-[520px] rounded border border-[#E5E7EB] bg-white p-8 text-center shadow-sm max-sm:p-6">
          <span className="inline-block rounded-xs bg-[#111111] px-3 py-1 font-mono text-xs font-bold uppercase tracking-[0.14em] text-white">
            404 Error
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-[#111111] max-sm:text-2xl">
            Page Not Found
          </h1>
          <p className="mx-auto mt-2.5 max-w-[400px] text-sm leading-relaxed text-[#6B7280]">
            The page you are looking for does not exist or may have moved. Explore our latest menswear and handcrafted denim instead.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 rounded-xs border border-[#111111] bg-white px-6 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#F7F7F7]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Home</span>
            </Link>
            <Link
              to="/shop"
              className="inline-flex items-center justify-center gap-2 rounded-xs bg-[#111111] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#2B2B2B]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Browse Shop</span>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
