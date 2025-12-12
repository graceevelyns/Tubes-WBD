import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { auctionService } from '@/services/auctionService';
import { phpApi } from '@/services/phpApi';
import { useAuth } from '@/contexts/AuthContext';
import { PhpUser } from '@/types/auth';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';
import { useToast } from '@/components/common/ToastContainer';
import { notificationService } from '@/services/notificationService';

interface Product {
  product_id: number;
  product_name: string;
  description: string;
  price: number;
  stock: number;
  main_image_path: string;
  store_name: string;
}


export const CreateAuctionPage: React.FC = () => {
  const navigate = useNavigate();
  const { authState } = useAuth();
  const user = authState.user as PhpUser | null;
  const toast = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [showProductSelector, setShowProductSelector] = useState(true);

  const [formData, setFormData] = useState({
    starting_price: '',
    min_increment: '',
    quantity: '1',
    start_time: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Feature flag state
  const [isAuctionFeatureEnabled, setIsAuctionFeatureEnabled] = useState(true);
  const [auctionDisabledReason, setAuctionDisabledReason] = useState<string | null>(null);

  useEffect(() => {
    if (!user || user.role !== 'seller') {
      navigate('/auction');
    }
  }, [user, navigate]);

  // Check feature flags
  useEffect(() => {
    const checkFeatureFlags = async () => {
      try {
        const features = await notificationService.getFeatureAccess();
        setIsAuctionFeatureEnabled(features.auctionEnabled);
        setAuctionDisabledReason(features.auctionReason);

        // Redirect if auction is disabled
        if (!features.auctionEnabled) {
          toast.error(features.auctionReason || 'Fitur auction telah dinonaktifkan oleh admin');
          navigate('/auction');
        }
      } catch (error) {
        console.error('Failed to check feature flags:', error);
        // Default to enabled on error
        setIsAuctionFeatureEnabled(true);
        setAuctionDisabledReason(null);
      }
    };
    if (user && user.role === 'seller') {
      checkFeatureFlags();
    }
  }, [user, navigate, toast]);

  useEffect(() => {
    if (!user || user.role !== 'seller') return;
    
    const fetchProducts = async () => {
      try {
        setLoadingProducts(true);
        const storeId = user.storeId;
        if (!storeId) {
          setError('Store ID tidak ditemukan');
          return;
        }

        const response = await phpApi.getProductsByStore(storeId);
        if (response && response.products) {
          setProducts(response.products);
          setFilteredProducts(response.products);
        }
      } catch {
        setError('Gagal mengambil data produk');
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchProducts();
  }, [user]);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredProducts(products);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = products.filter(p =>
        p.product_name.toLowerCase().includes(query) ||
        p.description?.toLowerCase().includes(query)
      );
      setFilteredProducts(filtered);
    }
  }, [searchQuery, products]);

  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
    setShowProductSelector(false);
    setFormData(prev => ({
      ...prev,
      starting_price: product.price.toString(),
    }));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    setError(null);
  };

  const validateForm = (): boolean => {
    if (!selectedProduct) {
      setError('Silakan pilih produk terlebih dahulu');
      return false;
    }

    const startingPrice = parseFloat(formData.starting_price);
    if (isNaN(startingPrice) || startingPrice <= 0) {
      setError('Harga awal harus lebih dari 0');
      return false;
    }

    const minIncrement = parseFloat(formData.min_increment);
    if (isNaN(minIncrement) || minIncrement <= 0) {
      setError('Kenaikan minimal harus lebih dari 0');
      return false;
    }

    const quantity = parseInt(formData.quantity);
    if (isNaN(quantity) || quantity <= 0) {
      setError('Kuantitas harus lebih dari 0');
      return false;
    }

    if (quantity > selectedProduct.stock) {
      setError(`Kuantitas melebihi stok yang tersedia (${selectedProduct.stock})`);
      return false;
    }

    if (!formData.start_time) {
      setError('Waktu mulai wajib diisi');
      return false;
    }

    const startTime = new Date(formData.start_time);
    const now = new Date();
    if (startTime < now) {
      setError('Waktu mulai tidak boleh di masa lalu');
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAuctionFeatureEnabled) {
      toast.error(auctionDisabledReason || 'Fitur auction telah dinonaktifkan oleh admin');
      return;
    }

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      setError(null);

      await auctionService.createAuction({
        product_id: selectedProduct!.product_id,
        starting_price: parseFloat(formData.starting_price),
        min_increment: parseFloat(formData.min_increment),
        quantity: parseInt(formData.quantity),
        start_time: new Date(formData.start_time).toISOString(),
      });

      toast.success('Lelang berhasil dibuat!');
      navigate('/auction');
    } catch (err) {
      const error = err as Error;
      setError(error?.message || 'Gagal membuat lelang');
      toast.error("Kamu sudah memiliki lelang aktif, atau terjadi kesalahan lain.");
    } finally {
      setLoading(false);
    }
  };

  const getMinDateTime = () => {
    const now = new Date();
    return now.toISOString().slice(0, 16);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/auction')}
            className="text-gray-600 hover:text-gray-900 mb-4 flex items-center"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Kembali ke Daftar Lelang
          </button>
          <h1 className="text-3xl font-bold text-gray-900">Buat Lelang Baru</h1>
          <p className="text-gray-600 mt-2">Pilih produk Anda dan atur detail lelang</p>
        </div>

        {/* Feature Disabled Warning */}
        {!isAuctionFeatureEnabled && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-6">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="ml-3 flex-1">
                <h3 className="text-sm font-medium text-red-800">
                  Fitur Auction Dinonaktifkan
                </h3>
                <p className="mt-2 text-sm text-red-700">
                  {auctionDisabledReason || 'Fitur auction telah dinonaktifkan oleh admin. Anda tidak dapat membuat lelang baru.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Product Selector */}
        {showProductSelector ? (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Pilih Produk</h2>

            {/* Search Bar */}
            <div className="mb-6">
              <Input
                type="text"
                placeholder="Cari produk..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                fullWidth
              />
            </div>

            {/* Products Grid */}
            {loadingProducts ? (
              <div className="flex justify-center items-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600"></div>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500">
                  {searchQuery ? 'Tidak ada produk yang cocok dengan pencarian' : 'Belum ada produk'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredProducts.map((product) => (
                  <div
                    key={product.product_id}
                    onClick={() => handleSelectProduct(product)}
                    className="border border-gray-200 rounded-lg p-4 hover:border-green-500 hover:shadow-md transition-all cursor-pointer"
                  >
                    <div className="aspect-square bg-gray-100 rounded-lg mb-3 overflow-hidden">
                      {product.main_image_path ? (
                        <img
                          src={`http://localhost${product.main_image_path}`}
                          alt={product.product_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                    </div>
                    <h3 className="font-semibold text-gray-900 mb-1 line-clamp-2">{product.product_name}</h3>
                    <p className="text-sm text-gray-600 mb-2 line-clamp-2" dangerouslySetInnerHTML={{ __html: product.description }} />
                    <div className="flex justify-between items-center">
                      <span className="text-green-600 font-semibold">
                        Rp {product.price.toLocaleString('id-ID')}
                      </span>
                      <span className="text-sm text-gray-500">
                        Stok: {product.stock}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Auction Form */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Selected Product Card */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-lg shadow-sm p-6 sticky top-8">
                <div className="flex justify-between items-start mb-4">
                  <h3 className="font-semibold text-gray-900">Produk Dipilih</h3>
                  <button
                    onClick={() => {
                      setSelectedProduct(null);
                      setShowProductSelector(true);
                    }}
                    className="text-sm text-green-600 hover:text-green-700"
                  >
                    Ganti
                  </button>
                </div>
                {selectedProduct && (
                  <>
                    <div className="aspect-square bg-gray-100 rounded-lg mb-4 overflow-hidden">
                      {selectedProduct.main_image_path ? (
                        <img
                          src={`http://localhost${selectedProduct.main_image_path}`}
                          alt={selectedProduct.product_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                    </div>
                    <h4 className="font-semibold text-gray-900 mb-2">{selectedProduct.product_name}</h4>
                    <p className="text-sm text-gray-600 mb-3" dangerouslySetInnerHTML={{ __html: selectedProduct.description }} />
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Harga Normal:</span>
                        <span className="font-semibold">Rp {selectedProduct.price.toLocaleString('id-ID')}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Stok Tersedia:</span>
                        <span className="font-semibold">{selectedProduct.stock}</span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Auction Details Form */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-6">Detail Lelang</h2>
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Starting Price */}
                  <div>
                    <Input
                      type="number"
                      name="starting_price"
                      label="Harga Awal (Rp)"
                      value={formData.starting_price}
                      onChange={handleChange}
                      placeholder="Contoh: 100000"
                      required
                      fullWidth
                      step="1000"
                      min="1000"
                    />
                    <p className="text-sm text-gray-500 mt-1">
                      Harga awal lelang dalam Rupiah
                    </p>
                  </div>

                  {/* Minimum Increment */}
                  <div>
                    <Input
                      type="number"
                      name="min_increment"
                      label="Kenaikan Minimal (Rp)"
                      value={formData.min_increment}
                      onChange={handleChange}
                      placeholder="Contoh: 10000"
                      required
                      fullWidth
                      step="1000"
                      min="1000"
                    />
                    <p className="text-sm text-gray-500 mt-1">
                      Minimal kenaikan bid dalam Rupiah
                    </p>
                  </div>

                  {/* Quantity */}
                  <div>
                    <Input
                      type="number"
                      name="quantity"
                      label="Kuantitas"
                      value={formData.quantity}
                      onChange={handleChange}
                      placeholder="1"
                      required
                      fullWidth
                      min="1"
                      max={selectedProduct?.stock || 1}
                    />
                    <p className="text-sm text-gray-500 mt-1">
                      Jumlah unit produk yang dilelang (maks: {selectedProduct?.stock})
                    </p>
                  </div>

                  {/* Start Time */}
                  <div>
                    <Input
                      type="datetime-local"
                      name="start_time"
                      label="Waktu Mulai"
                      value={formData.start_time}
                      onChange={handleChange}
                      required
                      fullWidth
                      min={getMinDateTime()}
                    />
                  </div>


                  {/* Submit Buttons */}
                  <div className="flex space-x-4">
                    <Button
                      type="button"
                      onClick={() => navigate('/auction')}
                      variant="secondary"
                      fullWidth
                    >
                      Batal
                    </Button>
                    <Button
                      type="submit"
                      className="!bg-green-600 hover:bg-green-700 text-white"
                      fullWidth
                      isLoading={loading}
                      disabled={loading || !isAuctionFeatureEnabled}
                    >
                      {loading ? 'Membuat Lelang...' : 'Buat Lelang'}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
