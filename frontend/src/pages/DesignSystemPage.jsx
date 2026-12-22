import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import logoDark from '../assets/logo/logo-dark.svg';
import logoDesktop from '../assets/logo/logo-desktop.svg';
import logoMonogram from '../assets/logo/logo-monogram.svg';
import logoWhite from '../assets/logo/logo-white.svg';

const PALETTE = [
  { name: 'Primary Obsidian', token: '--color-primary', hex: '#111111' },
  { name: 'Charcoal Secondary', token: '--color-secondary', hex: '#2B2B2B' },
  { name: 'Canvas White', token: '--color-bg', hex: '#FFFFFF' },
  { name: 'Soft Stone', token: '--color-bg-soft', hex: '#F7F7F7' },
  { name: 'Slate Muted', token: '--color-text-secondary', hex: '#6B7280' },
  { name: 'Hairline Border', token: '--color-border', hex: '#E5E7EB' },
  { name: 'Sale Accent', token: '--color-sale', hex: '#DC2626' },
  { name: 'Success Green', token: '--color-success', hex: '#16A34A' },
];

export default function DesignSystemPage() {
  useEffect(() => {
    document.title = "Design System — MEN'S CHOICE";
  }, []);

  return (
    <div className="bg-white pb-16">
      <section className="border-b border-[#2B2B2B] bg-gradient-to-b from-[#111111] to-[#1A1A1A] py-16 text-white">
        <div className="mx-auto max-w-[1360px] px-6 max-md:px-4">
          <div className="max-w-[800px]">
            <span className="mb-4 inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.08em]">
              Design System &bull; React + Tailwind CSS
            </span>
            <h1 className="mb-4 font-display text-[clamp(2.5rem,5vw,4rem)] font-extrabold leading-none tracking-tight">
              MEN&apos;S CHOICE Brand Guidelines
            </h1>
            <p className="mb-6 text-lg leading-relaxed text-[#D1D5DB]">
              Architectural neutral luxury palette, editorial typography, crisp interactive components, and responsive design tokens powered by React and Tailwind CSS.
            </p>
            <Link
              to="/shop"
              className="inline-flex rounded-xs bg-white px-6 py-3 text-sm font-semibold text-[#111111] hover:bg-[#E5E7EB]"
            >
              Open Live Storefront &rarr;
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1360px] space-y-12 px-6 pt-12 max-md:px-4">
        <section>
          <h2 className="mb-2 font-display text-2xl font-bold text-[#111111]">Color Tokens</h2>
          <p className="mb-6 text-sm text-[#6B7280]">Core luxury monochrome palette and semantic feedback accents.</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {PALETTE.map((c) => (
              <div key={c.name} className="overflow-hidden rounded border border-[#E5E7EB] bg-white">
                <div className="h-20 w-full border-b border-[#E5E7EB]" style={{ backgroundColor: c.hex }} />
                <div className="p-3">
                  <div className="text-sm font-semibold text-[#111111]">{c.name}</div>
                  <div className="font-mono text-xs text-[#6B7280]">{c.token}</div>
                  <div className="text-xs font-medium text-[#9CA3AF]">{c.hex}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-2 font-display text-2xl font-bold text-[#111111]">Brand Logos</h2>
          <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col items-center justify-center gap-3 rounded border border-[#E5E7EB] bg-white p-6">
              <img src={logoDesktop} alt="Desktop Logo" className="h-10 w-auto" />
              <span className="text-xs text-[#6B7280]">Primary Desktop</span>
            </div>
            <div className="flex flex-col items-center justify-center gap-3 rounded border border-[#E5E7EB] bg-white p-6">
              <img src={logoDark} alt="Dark Logo" className="h-10 w-auto" />
              <span className="text-xs text-[#6B7280]">Wordmark Dark</span>
            </div>
            <div className="flex flex-col items-center justify-center gap-3 rounded border border-[#E5E7EB] bg-[#111111] p-6 text-white">
              <img src={logoWhite} alt="White Logo" className="h-10 w-auto" />
              <span className="text-xs text-[#9CA3AF]">Inverse White</span>
            </div>
            <div className="flex flex-col items-center justify-center gap-3 rounded border border-[#E5E7EB] bg-white p-6">
              <img src={logoMonogram} alt="Monogram" className="h-10 w-auto" />
              <span className="text-xs text-[#6B7280]">MC Monogram</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
