import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { isPhpUser } from '@/types/auth';
import { useFeatureAccess } from '@/contexts/FeatureAccessContext';

export const Navbar: React.FC = () => {
  const { authState, logout } = useAuth();
  const navigate = useNavigate();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const user = isPhpUser(authState.user) ? authState.user : null;
  const isBuyer = user?.role === 'buyer';
  const isSeller = user?.role === 'seller';
  const { features } = useFeatureAccess();

  const auctionEnabled = features.auction.enabled;
  const chatEnabled = features.chat.enabled;
  const checkoutEnabled = features.checkout.enabled;

  const handleLogout = async () => {
    try {
      await fetch('http://localhost/api/auth.php?action=logout', {
        method: 'POST',
        credentials: 'include',
      });

      await logout();

      window.location.href = 'http://localhost/pages/auth/login.php';
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <>
      <nav className="fixed top-0 left-0 w-full z-[1000] flex justify-between items-center flex-nowrap px-6 py-3 bg-white border-b-2 border-[#c7e3c7] shadow-[0_2px_4px_rgba(0,0,0,0.1)] box-border">
        <a
          href={isBuyer ? "http://localhost/pages/buyer/dashboard.php" : "http://localhost/pages/seller/dashboard.php"}
          className="text-[#57a663] text-[28px] font-extrabold no-underline"
        >
          <img
            src="http://localhost/assets/logo.svg"
            alt="nimonspedia logo"
            className="h-16 block"
          />
        </a>

        <div className="flex items-center gap-4 whitespace-nowrap">
          {isBuyer && (
            <>
              {auctionEnabled && (
                <Link
                  to="/auction"
                  className="hidden md:inline-flex items-center bg-white text-[#57a663] border-[1.5px] border-[#57a663] rounded-lg px-3 py-[6px] no-underline hover:bg-[#eafaea] font-bold text-[14px]"
                >
                  Auction
                </Link>
              )}
              {chatEnabled && (
                <Link
                  to="/chat"
                  className="hidden md:inline-flex items-center bg-white text-[#57a663] border-[1.5px] border-[#57a663] rounded-lg px-3 py-[6px] no-underline hover:bg-[#eafaea] font-bold text-[14px]"
                >
                  Chat
                </Link>
              )}

              {checkoutEnabled && (
                <a
                  href="http://localhost/pages/buyer/cart.php"
                  className="hidden md:inline-flex items-center relative no-underline"
                  aria-label="cart"
                >
                  <img
                    src="http://localhost/assets/cart.svg"
                    alt="cart icon"
                    className="h-6 block"
                  />
                </a>
              )}

              {checkoutEnabled && (
                <button
                  type="button"
                  className="bg-white text-[#57a663] border-[1.5px] border-[#57a663] rounded-lg px-3 py-[6px] cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap font-bold text-[14px] hover:bg-[#eafaea]"
                  onClick={() => navigate('/payment')}
                >
                  Balance: Rp <span>{user.balance.toLocaleString('id-ID')}</span>
                </button>
              )}

              <div className="hidden md:block relative">
                <button
                  type="button"
                  className="bg-white text-[#57a663] border-[1.5px] border-[#57a663] rounded-lg px-3 py-[6px] cursor-pointer inline-flex items-center font-bold text-[14px] hover:bg-[#eafaea]"
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  aria-expanded={showProfileMenu}
                  aria-controls="profile-menu-desktop"
                >
                  Profile
                </button>
                {showProfileMenu && (
                  <div
                    id="profile-menu-desktop"
                    className="absolute right-0 top-[calc(100%+6px)] min-w-[180px] bg-white border-[1.5px] border-[#57a663] rounded-lg shadow-[0_4px_12px_rgba(0,0,0,0.15)] z-[1001]"
                    role="menu"
                  >
                    <a
                      role="menuitem"
                      href="http://localhost/pages/buyer/profile.php"
                      className="block px-3 py-2.5 no-underline text-[#57a663] font-semibold text-[14px] hover:bg-[#eafaea]"
                    >
                      Profile
                    </a>
                    <a
                      role="menuitem"
                      href="http://localhost/pages/buyer/orderhistory.php"
                      className="block px-3 py-2.5 no-underline text-[#57a663] font-semibold text-[14px] hover:bg-[#eafaea]"
                    >
                      Order History
                    </a>
                    <button
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full text-left block px-3 py-2.5 bg-transparent border-none text-[#57a663] font-semibold text-[14px] hover:bg-[#eafaea] cursor-pointer"
                    >
                      Logout
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {isSeller && (
            <>
              <a
                href="http://localhost/pages/seller/dashboard.php"
                className="hidden md:inline-flex items-center bg-white text-[#57a663] border-[1.5px] border-[#57a663] rounded-lg px-3 py-[6px] no-underline hover:bg-[#eafaea] font-bold text-[14px]"
              >
                Dashboard
              </a>
              <a
                href="http://localhost/pages/seller/product-management.php"
                className="hidden md:inline-flex items-center bg-white text-[#57a663] border-[1.5px] border-[#57a663] rounded-lg px-3 py-[6px] no-underline hover:bg-[#eafaea] font-bold text-[14px]"
              >
                Produk
              </a>
              <a
                href="http://localhost/pages/seller/order-management.php"
                className="hidden md:inline-flex items-center bg-white text-[#57a663] border-[1.5px] border-[#57a663] rounded-lg px-3 py-[6px] no-underline hover:bg-[#eafaea] font-bold text-[14px]"
              >
                Orders
              </a>
              {auctionEnabled && (
                <Link
                  to="/auction"
                  className="hidden md:inline-flex items-center bg-white text-[#57a663] border-[1.5px] border-[#57a663] rounded-lg px-3 py-[6px] no-underline hover:bg-[#eafaea] font-bold text-[14px]"
                >
                  Auction
                </Link>
              )}
              {chatEnabled && (
                <Link
                  to="/chat"
                  className="hidden md:inline-flex items-center bg-white text-[#57a663] border-[1.5px] border-[#57a663] rounded-lg px-3 py-[6px] no-underline hover:bg-[#eafaea] font-bold text-[14px]"
                >
                  Chat
                </Link>
              )}

              {/* Balance Label */}
              {user.balance !== undefined && (
                <span className="hidden md:inline-flex items-center bg-white text-[#57a663] border-[1.5px] border-[#57a663] rounded-lg px-3 py-[6px] font-bold text-[14px] pointer-events-none cursor-default">
                  Balance: Rp{user.balance.toLocaleString('id-ID')}
                </span>
              )}

              <a
                href="#"
                onClick={handleLogout}
                className="hidden md:inline-flex items-center bg-white text-[#57a663] border-[1.5px] border-[#57a663] rounded-lg px-3 py-[6px] no-underline hover:bg-[#eafaea] font-bold text-[14px] cursor-pointer"
              >
                Logout
              </a>
            </>
          )}
        </div>
      </nav>

      <div className="md:hidden fixed bottom-0 left-0 w-full bg-white border-t-2 border-[#c7e3c7] shadow-[0_-2px_8px_rgba(0,0,0,0.1)] z-[1000] flex justify-around items-center py-2">
        {isBuyer && (
          <>
            <a
              href="http://localhost/pages/buyer/dashboard.php"
              className="flex flex-col items-center justify-center no-underline text-[#333] text-[11px] font-semibold px-3 py-1.5 min-w-[60px] text-center rounded-lg hover:bg-[#eafaea]"
            >
              <img
                src="http://localhost/assets/home.svg"
                alt="home"
                className="h-6 w-6 mb-1"
              />
              <span>Home</span>
            </a>

            {auctionEnabled && (
              <Link
                to="/auction"
                className="flex flex-col items-center justify-center no-underline text-[#333] text-[11px] font-semibold px-3 py-1.5 min-w-[60px] text-center rounded-lg hover:bg-[#eafaea]"
              >
                <img
                  src="http://localhost/assets/cart.svg"
                  alt="auction"
                  className="h-6 w-6 mb-1"
                />
                <span>Auction</span>
              </Link>
            )}

            {checkoutEnabled && (
              <a
                href="http://localhost/pages/buyer/cart.php"
                className="flex flex-col items-center justify-center no-underline text-[#333] text-[11px] font-semibold px-3 py-1.5 min-w-[60px] text-center rounded-lg hover:bg-[#eafaea] relative"
              >
                <img
                  src="http://localhost/assets/cart.svg"
                  alt="cart"
                  className="h-6 w-6 mb-1"
                />
                <span>Cart</span>
              </a>
            )}

            {checkoutEnabled && (
              <Link
                to="/payment"
                className="flex flex-col items-center justify-center no-underline text-[#333] text-[11px] font-semibold px-3 py-1.5 min-w-[60px] text-center rounded-lg hover:bg-[#eafaea]"
              >
                <img
                  src="http://localhost/assets/cart.svg"
                  alt="payment"
                  className="h-6 w-6 mb-1"
                />
                <span>Payment</span>
              </Link>
            )}

            <div className="relative">
              <button
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                className="flex flex-col items-center justify-center bg-transparent border-none text-[#333] text-[11px] font-semibold px-3 py-1.5 min-w-[60px] text-center rounded-lg hover:bg-[#eafaea] cursor-pointer"
              >
                <img
                  src="http://localhost/assets/profilesvg.svg"
                  alt="profile"
                  className="h-6 w-6 mb-1"
                />
                <span>Profile</span>
              </button>
              {showMobileMenu && (
                <div className="absolute bottom-[calc(100%+6px)] right-1/2 translate-x-1/2 min-w-[180px] bg-white border-[1.5px] border-[#57a663] rounded-lg shadow-lg">
                  <a
                    href="http://localhost/pages/buyer/profile.php"
                    className="block px-3 py-2.5 no-underline text-[#57a663] font-semibold text-sm hover:bg-[#eafaea]"
                  >
                    Profile
                  </a>
                  <a
                    href="http://localhost/pages/buyer/orderhistory.php"
                    className="block px-3 py-2.5 no-underline text-[#57a663] font-semibold text-sm hover:bg-[#eafaea]"
                  >
                    Order History
                  </a>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left block px-3 py-2.5 bg-transparent border-none text-[#57a663] font-semibold text-sm hover:bg-[#eafaea] cursor-pointer"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {isSeller && (
          <>
            <a
              href="http://localhost/pages/seller/dashboard.php"
              className="flex flex-col items-center justify-center no-underline text-[#333] text-[11px] font-semibold px-3 py-1.5 min-w-[60px] text-center rounded-lg hover:bg-[#eafaea]"
            >
              <img
                src="http://localhost/assets/home.svg"
                alt="dashboard"
                className="h-6 w-6 mb-1"
              />
              <span>Dashboard</span>
            </a>

            <a
              href="http://localhost/pages/seller/product-management.php"
              className="flex flex-col items-center justify-center no-underline text-[#333] text-[11px] font-semibold px-3 py-1.5 min-w-[60px] text-center rounded-lg hover:bg-[#eafaea]"
            >
              <img
                src="http://localhost/assets/products.svg"
                alt="products"
                className="h-6 w-6 mb-1"
              />
              <span>Products</span>
            </a>

            <a
              href="http://localhost/pages/seller/order-management.php"
              className="flex flex-col items-center justify-center no-underline text-[#333] text-[11px] font-semibold px-3 py-1.5 min-w-[60px] text-center rounded-lg hover:bg-[#eafaea]"
            >
              <img
                src="http://localhost/assets/delivery.svg"
                alt="orders"
                className="h-6 w-6 mb-1"
              />
              <span>Orders</span>
            </a>

            {auctionEnabled && (
              <Link
                to="/auction"
                className="flex flex-col items-center justify-center no-underline text-[#333] text-[11px] font-semibold px-3 py-1.5 min-w-[60px] text-center rounded-lg hover:bg-[#eafaea]"
              >
                <img
                  src="http://localhost/assets/cart.svg"
                  alt="auction"
                  className="h-6 w-6 mb-1"
                />
                <span>Auction</span>
              </Link>
            )}

            <div className="relative">
              <button
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                className="flex flex-col items-center justify-center bg-transparent border-none text-[#333] text-[11px] font-semibold px-3 py-1.5 min-w-[60px] text-center rounded-lg hover:bg-[#eafaea] cursor-pointer"
              >
                <img
                  src="http://localhost/assets/profilesvg.svg"
                  alt="menu"
                  className="h-6 w-6 mb-1"
                />
                <span>Menu</span>
              </button>
              {showMobileMenu && (
                <div className="absolute bottom-[calc(100%+6px)] right-1/2 translate-x-1/2 min-w-[180px] bg-white border-[1.5px] border-[#57a663] rounded-lg shadow-lg">
                  {user.balance !== undefined && (
                    <div className="block px-3 py-2.5 text-[#57a663] font-semibold text-sm pointer-events-none opacity-70">
                      Balance: Rp{user.balance.toLocaleString('id-ID')}
                    </div>
                  )}
                  <button
                    onClick={handleLogout}
                    className="w-full text-left block px-3 py-2.5 bg-transparent border-none text-[#57a663] font-semibold text-sm hover:bg-[#eafaea] cursor-pointer"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
};
