import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import { useAuth } from '@/contexts/AuthContext';
import { isPhpUser } from '@/types/auth';
import { paymentService } from '@/services/paymentService';
import { PaymentIntent, PaymentResult, PaymentStatus } from '@/types/payment';
import { useToast } from '@/components/common/ToastContainer';

const statusStyles: Record<PaymentStatus, string> = {
  pending: 'bg-amber-100 text-amber-700 border border-amber-200',
  success: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
  failed: 'bg-rose-100 text-rose-700 border border-rose-200',
  expired: 'bg-gray-100 text-gray-700 border border-gray-200',
};

const PaymentPage: React.FC = () => {
  const { authState, updateBalance } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();

  const phpUser = isPhpUser(authState.user) ? authState.user : null;
  const isBuyer = phpUser?.role === 'buyer';

  const [topupAmount, setTopupAmount] = useState(50000);
  const [description, setDescription] = useState('');
  const [orderId, setOrderId] = useState('');
  const [activePayment, setActivePayment] = useState<PaymentIntent | null>(null);
  const [lastResult, setLastResult] = useState<PaymentResult | null>(null);
  const [currentBalance, setCurrentBalance] = useState<number | null>(phpUser?.balance ?? null);
  const [loading, setLoading] = useState(false);
  const [mockStatus, setMockStatus] = useState<PaymentStatus>('success');
  const [mockLoading, setMockLoading] = useState(false);

  const formatCurrency = useMemo(
    () => (value: number) =>
      new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(value),
    []
  );

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setLastResult(null);

    try {
      const data = await paymentService.createTopup(topupAmount, description || undefined);
      setActivePayment(data);
      success('Top-up request created. Complete payment via mock gateway.');
    } catch (err: any) {
      console.error(err);
      error(err?.message || 'Failed to create top-up payment');
    } finally {
      setLoading(false);
    }
  };

  const handleOrderPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(orderId);
    if (!parsed || parsed <= 0) {
      error('Masukkan Order ID yang valid');
      return;
    }

    setLoading(true);
    setLastResult(null);

    try {
      const data = await paymentService.createOrderPayment(parsed);
      setActivePayment(data);
      success('Payment created for order. Complete payment via mock gateway.');
    } catch (err: any) {
      console.error(err);
      error(err?.message || 'Failed to create order payment');
    } finally {
      setLoading(false);
    }
  };

  const triggerMock = async () => {
    if (!activePayment) return;
    setMockLoading(true);

    try {
      const result = await paymentService.triggerMockGateway({
        externalId: activePayment.paymentId,
        status: mockStatus,
      });

      setLastResult(result);
      setActivePayment((prev) =>
        prev
          ? {
              ...prev,
              status: result.status,
            }
          : prev
      );

      if (typeof result.balance === 'number') {
        setCurrentBalance(result.balance);
        updateBalance(result.balance);
      }

      success(`Mock webhook sent (${mockStatus})`);
    } catch (err: any) {
      console.error(err);
      error(err?.message || 'Failed to trigger mock payment');
    } finally {
      setMockLoading(false);
    }
  };

  const openPaymentUrl = () => {
    if (activePayment?.paymentUrl) {
      window.open(activePayment.paymentUrl, '_blank', 'noopener,noreferrer');
    }
  };

  if (authState.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center text-gray-600">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-green-600 mx-auto mb-3" />
          <p>Memuat...</p>
        </div>
      </div>
    );
  }

  if (!phpUser || !isBuyer) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl shadow-sm p-8 max-w-lg w-full text-center border border-gray-100">
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Payment only for buyers</h2>
          <p className="text-gray-600 mb-6">
            Masuk sebagai buyer dari aplikasi utama untuk melakukan top-up saldo atau pembayaran pesanan.
          </p>
          <Button onClick={() => navigate('/admin/login')} variant="secondary">
            Kembali ke login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold text-green-700 uppercase tracking-[0.08em]">Mock Payment Gateway</p>
            <h1 className="text-3xl font-bold text-gray-900 mt-2">Top-up &amp; Pay Order</h1>
            <p className="text-gray-600 mt-1">
            </p>
          </div>
          <div className="bg-white border border-green-100 rounded-xl shadow-sm px-5 py-4">
            <p className="text-sm text-gray-500 mb-1">Saldo Anda</p>
            <p className="text-2xl font-bold text-green-700">
              {currentBalance !== null ? formatCurrency(currentBalance) : '—'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-green-50 text-green-700 flex items-center justify-center font-bold">
                1
              </div>
              <div>
                <p className="text-sm font-semibold text-green-700 uppercase tracking-[0.08em]">Top-up Saldo</p>
                <h2 className="text-xl font-bold text-gray-900">Isi saldo</h2>
              </div>
            </div>

            <form className="space-y-4" onSubmit={handleTopup}>
              <Input
                type="number"
                min={1000}
                label="Nominal Top-up (Rp)"
                value={topupAmount}
                onChange={(e) => setTopupAmount(Number(e.target.value))}
                required
                fullWidth
              />
              <Input
                type="text"
                label="Catatan (opsional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Isi saldo untuk lelang"
                fullWidth
              />
              <Button type="submit" variant="primary" className="!bg-green-600" isLoading={loading} fullWidth>
                Buat Pembayaran Top-up
              </Button>
            </form>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold">
                2
              </div>
              <div>
                <p className="text-sm font-semibold text-indigo-700 uppercase tracking-[0.08em]">Bayar Pesanan</p>
                <h2 className="text-xl font-bold text-gray-900">Generate link pembayaran order</h2>
              </div>
            </div>

            <form className="space-y-4" onSubmit={handleOrderPayment}>
              <Input
                type="number"
                label="Order ID"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                placeholder="Masukkan ID pesanan"
                required
                fullWidth
              />
              <Button type="submit" variant="primary" className="!bg-indigo-600" isLoading={loading} fullWidth>
                Buat Pembayaran Order
              </Button>
            </form>

            <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-4 text-sm text-indigo-800">
              Order harus berstatus waiting_approval.
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
            <div>
              <h3 className="text-xl font-semibold text-gray-900">Status Pembayaran</h3>
              <p className="text-gray-600 text-sm">
                Lihat detail pembayaran terakhir dan jalankan webhook mock untuk menyelesaikan pembayaran.
              </p>
            </div>
          </div>

          {activePayment ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border border-gray-100 rounded-xl p-4 bg-gray-50">
                <p className="text-sm text-gray-500 mb-1">Payment ID</p>
                <p className="font-semibold text-gray-900 break-words">{activePayment.paymentId}</p>
                <div className={`inline-flex mt-3 px-3 py-1 rounded-full text-sm font-semibold ${statusStyles[activePayment.status]}`}>
                  {activePayment.status.toUpperCase()}
                </div>
              </div>

              <div className="border border-gray-100 rounded-xl p-4 bg-gray-50">
                <p className="text-sm text-gray-500 mb-1">Amount</p>
                <p className="font-semibold text-gray-900">{formatCurrency(activePayment.amount)}</p>
                <p className="text-xs text-gray-500 mt-2 break-all">Signature: {activePayment.signature}</p>
              </div>

              <div className="border border-gray-100 rounded-xl p-4 bg-gray-50 space-y-3">
                <div>
                  <label className="text-sm font-semibold text-gray-700 block mb-1">Simulasi status</label>
                  <select
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500"
                    value={mockStatus}
                    onChange={(e) => setMockStatus(e.target.value as PaymentStatus)}
                  >
                    <option value="pending">Pending</option>
                    <option value="success">Success</option>
                    <option value="failed">Failed</option>
                    <option value="expired">Expired</option>
                  </select>
                </div>
                <Button variant="success" onClick={triggerMock} isLoading={mockLoading} fullWidth>
                  Kirim Webhook Mock
                </Button>
              </div>
            </div>
          ) : (
            <div className="border border-dashed border-gray-200 rounded-xl p-6 text-center text-gray-500">
              Belum ada pembayaran yang dibuat. Mulai dengan top-up atau bayar order.
            </div>
          )}

          {lastResult && (
            <div className="mt-4 rounded-xl border border-green-100 bg-green-50 p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <p className="text-sm text-green-700 font-semibold">Webhook Response</p>
                <p className="text-green-900 font-bold text-lg">Status: {lastResult.status.toUpperCase()}</p>
                <p className="text-sm text-green-800 break-words">Payment ID: {lastResult.paymentId}</p>
              </div>
              {typeof lastResult.balance === 'number' && (
                <div className="text-right">
                  <p className="text-sm text-green-700 font-semibold">Saldo diperbarui</p>
                  <p className="text-green-900 font-bold text-lg">{formatCurrency(lastResult.balance)}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentPage;