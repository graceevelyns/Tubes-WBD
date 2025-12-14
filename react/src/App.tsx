import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { AuctionProvider } from './contexts/AuctionContext';
import { ChatProvider } from './contexts/ChatContext';
import { ToastProvider } from './components/common/ToastContainer';
import { FeatureAccessProvider } from './contexts/FeatureAccessContext';
import MainLayout from './components/layout/MainLayout';
import { AuctionListPage } from './pages/auction/AuctionListPage';
import { AuctionDetailPage } from './pages/auction/AuctionDetailPage';
import { CreateAuctionPage } from './pages/auction/CreateAuctionPage';
import ChatPage from './pages/chat/ChatPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
// import { AdminUsersPage } from './pages/admin/AdminUsersPage';
// import { AdminFeatureFlagsPage } from './pages/admin/AdminFeatureFlagsPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { FeatureGate } from './components/common/FeatureGate';
import FeatureDisabledPage from './pages/feature/FeatureDisabledPage';
import PaymentPage from './pages/payment/PaymentPage';

const requestNotificationPermission = async () => {
  if (!('Notification' in window)) {
    console.log('Browser tidak support notifikasi');
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  if (Notification.permission === 'default') {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }

  return false;
};

const HomePage: React.FC = () => {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center">
        <h1 className="text-5xl font-bold text-gray-900 mb-6">NIMONSPEDIA</h1>
        <p className="text-xl text-gray-600 mb-8">Platform Auction &amp; Chat - Milestone 2</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
          <div className="p-8 bg-blue-50 rounded-lg">
            <h2 className="text-2xl font-bold text-blue-900 mb-4">Auction</h2>
            <p className="text-blue-700">Fitur untuk auction/lelang barang</p>
          </div>

          <div className="p-8 bg-green-50 rounded-lg">
            <h2 className="text-2xl font-bold text-green-900 mb-4">Chat</h2>
            <p className="text-green-700">Fitur chat real-time antar pengguna</p>
          </div>

          <div className="p-8 bg-purple-50 rounded-lg">
            <h2 className="text-2xl font-bold text-purple-900 mb-4">Admin</h2>
            <p className="text-purple-700">Panel admin untuk mengelola sistem</p>
          </div>
        </div>

        <div className="mt-8 text-sm text-gray-500">
          <p>Semua implementasi fitur akan ditambahkan</p>
        </div>
      </div>
    </div>
  );
};

function App() {
  useEffect(() => {
    requestNotificationPermission();
  }, []);

  return (
    <ToastProvider>
      <AuthProvider>
        <FeatureAccessProvider>
          <AuctionProvider>
            <ChatProvider>
              <MainLayout>
                <Routes>
                  <Route path="/" element={<Navigate to="/admin/login" replace />} />
                  <Route
                    path="/auction"
                    element={
                      <FeatureGate feature="auction">
                        <AuctionListPage />
                      </FeatureGate>
                    }
                  />
                  <Route
                    path="/auction/create"
                    element={
                      <FeatureGate feature="auction">
                        <CreateAuctionPage />
                      </FeatureGate>
                    }
                  />
                  <Route
                    path="/auction/:id"
                    element={
                      <FeatureGate feature="auction">
                        <AuctionDetailPage />
                      </FeatureGate>
                    }
                  />
                  <Route
                    path="/chat"
                    element={
                      <FeatureGate feature="chat">
                        <ChatPage />
                      </FeatureGate>
                    }
                  />
                  <Route
                    path="/payment"
                    element={
                      <FeatureGate feature="checkout">
                        <PaymentPage />
                      </FeatureGate>
                    }
                  />
                  <Route path="/feature-disabled" element={<FeatureDisabledPage />} />
                  <Route path="/admin/login" element={<AdminLoginPage />} />
                  <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                  <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                  {/* <Route path="/admin/users" element={<AdminUsersPage />} /> */}
                  {/* <Route path="/admin/feature-flags" element={<AdminFeatureFlagsPage />} /> */}
                </Routes>
              </MainLayout>
            </ChatProvider>
          </AuctionProvider>
        </FeatureAccessProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
