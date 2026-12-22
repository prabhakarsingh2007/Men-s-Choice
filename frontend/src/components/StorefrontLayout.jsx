import React from 'react';
import AnnouncementBar from './AnnouncementBar.jsx';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';
import QuickViewModal from './QuickViewModal.jsx';
import AddedToCartBar from './AddedToCartBar.jsx';

export default function StorefrontLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#111111]">
      <AnnouncementBar />
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <QuickViewModal />
      <AddedToCartBar />
    </div>
  );
}
