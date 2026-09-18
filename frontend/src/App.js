import React, { useState } from "react";
import { Routes, Route } from "react-router-dom";
import { WalletProvider, useWallet } from "./context/WalletContext";
import { ToastProvider } from "./components/Toast";
import { PageLoader } from "./components/common";
import AgeGate from "./components/AgeGate";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import Landing from "./pages/Landing";
import Dating from "./pages/Dating";
import Feed from "./pages/Feed";
import Auctions from "./pages/Auctions";
import Marketplace from "./pages/Marketplace";
import Classifieds from "./pages/Classifieds";
import Store from "./pages/Store";
import AIMatchmaker from "./pages/AIMatchmaker";
import Messages from "./pages/Messages";
import WalletVault from "./pages/WalletVault";
import Escrow from "./pages/Escrow";
import Storefront from "./pages/Storefront";

function Shell() {
  const { address, loaded } = useWallet();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!loaded) {
    return <div className="app-bg min-h-screen"><PageLoader /></div>;
  }

  if (!address) return <Landing />;

  return (
    <div className="app-bg min-h-screen">
      <Header onMenu={() => setSidebarOpen(true)} />
      <div className="flex max-w-[1600px] mx-auto">
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex-1 min-w-0 px-4 sm:px-8 py-8">
          <Routes>
            <Route path="/" element={<Dating />} />
            <Route path="/feed" element={<Feed />} />
            <Route path="/auctions" element={<Auctions />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/classifieds" element={<Classifieds />} />
            <Route path="/store" element={<Store />} />
            <Route path="/ai" element={<AIMatchmaker />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/escrow" element={<Escrow />} />
            <Route path="/creator/:handle" element={<Storefront />} />
            <Route path="/wallet" element={<WalletVault />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const [ageOk, setAgeOk] = useState(() => localStorage.getItem("vv_age") === "1");

  if (!ageOk) {
    return (
      <AgeGate
        onConfirm={() => {
          localStorage.setItem("vv_age", "1");
          setAgeOk(true);
        }}
      />
    );
  }

  return (
    <WalletProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </WalletProvider>
  );
}
