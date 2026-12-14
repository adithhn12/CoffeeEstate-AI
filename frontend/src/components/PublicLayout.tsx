import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { Menu, X, ArrowUpRight, LogIn, UserPlus } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { AnimatedBackdrop } from './AnimatedBackdrop';
import { AuthModal } from './AuthModal';

export interface PublicOutletContext {
  openAuth: (mode: 'login' | 'register') => void;
}

export function usePublicAuthModal() {
  return useOutletContext<PublicOutletContext>();
}

export const PublicLayout: React.FC = () => {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const openAuth = (mode: 'login' | 'register') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
    setMobileMenuOpen(false);
  };

  const handleSectionNav = (hash: string) => {
    setMobileMenuOpen(false);
    if (location.pathname !== '/') {
      navigate(`/${hash}`);
      setTimeout(() => {
        const el = document.getElementById(hash.replace('#', ''));
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      const el = document.getElementById(hash.replace('#', ''));
      el?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f5] text-stone-900 relative overflow-x-clip">
      <AnimatedBackdrop />

      {/* ================= STICKY PUBLIC TOP NAVBAR ================= */}
      <header className="sticky top-0 z-30 bg-[#faf8f5]/95 border-b border-stone-200/85">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 group shrink-0"
            onClick={() => setMobileMenuOpen(false)}
          >
            <BrandLogo size={34} />
            <div className="leading-tight">
              <span className="font-bold text-base tracking-tight text-stone-950 block">
                Coffee Estate AI
              </span>
              <span className="text-[11px] font-medium text-estate-800 block">
                Ripeness Vision
              </span>
            </div>
          </Link>

          {/* Desktop Minimal Nav Links */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Public Navigation">
            <NavLink
              to="/analysis"
              className={({ isActive }) =>
                `px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-estate-100 text-estate-950 font-semibold'
                    : 'text-stone-700 hover:text-estate-950 hover:bg-stone-100/80'
                }`
              }
            >
              Ripeness Analyzer
            </NavLink>
            <button
              type="button"
              onClick={() => handleSectionNav('#tools')}
              className="px-3.5 py-2 rounded-lg text-sm font-medium text-stone-700 hover:text-estate-950 hover:bg-stone-100/80 transition-colors cursor-pointer"
            >
              Tools
            </button>
            <button
              type="button"
              onClick={() => handleSectionNav('#classes')}
              className="px-3.5 py-2 rounded-lg text-sm font-medium text-stone-700 hover:text-estate-950 hover:bg-stone-100/80 transition-colors cursor-pointer"
            >
              Cherry Classes
            </button>
            <button
              type="button"
              onClick={() => handleSectionNav('#how-it-works')}
              className="px-3.5 py-2 rounded-lg text-sm font-medium text-stone-700 hover:text-estate-950 hover:bg-stone-100/80 transition-colors cursor-pointer"
            >
              How It Works
            </button>
          </nav>

          {/* Desktop Auth Actions */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-stone-800 hover:text-estate-950 hover:bg-stone-200/60 transition-colors cursor-pointer"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => openAuth('register')}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-estate-900 hover:bg-estate-800 active:bg-estate-950 text-white shadow-xs transition-colors cursor-pointer"
            >
              Sign up
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-estate-900 text-white"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="p-2 rounded-lg text-stone-700 hover:bg-stone-200/70"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-1.5 shadow-sm">
            <NavLink
              to="/analysis"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2.5 rounded-xl text-sm font-medium ${
                  isActive ? 'bg-estate-50 text-estate-950 font-semibold' : 'text-stone-700'
                }`
              }
            >
              Ripeness Analyzer
            </NavLink>
            <button
              type="button"
              onClick={() => handleSectionNav('#tools')}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Tools
            </button>
            <button
              type="button"
              onClick={() => handleSectionNav('#classes')}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Cherry Classes
            </button>
            <button
              type="button"
              onClick={() => handleSectionNav('#how-it-works')}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              How It Works
            </button>
            <div className="pt-2 border-t border-stone-100 flex gap-2">
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="flex-1 py-2.5 px-3 rounded-xl border border-stone-300 text-xs font-semibold text-stone-800"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => openAuth('register')}
                className="flex-1 py-2.5 px-3 rounded-xl bg-estate-900 text-xs font-semibold text-white"
              >
                Sign up
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ================= MAIN CONTENT ================= */}
      <main className="flex-1 relative z-10 w-full">
        <Outlet context={{ openAuth } satisfies PublicOutletContext} />
      </main>

      {/* ================= 3-COLUMN MINIMAL FOOTER ================= */}
      <footer className="relative z-10 bg-white/95 border-t border-stone-200/90 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Column 1: Brand Summary */}
            <div className="space-y-3">
              <Link to="/" className="inline-flex items-center gap-2.5">
                <BrandLogo size={32} />
                <span className="font-bold text-sm tracking-tight text-stone-950">
                  Coffee Estate AI
                </span>
              </Link>
              <p className="text-xs leading-relaxed text-stone-600 max-w-xs">
                Computer-vision cherry ripeness classification powered by Faster R-CNN
                (ResNet50-FPN) with 5-class maturity breakdown and estate harvest planning.
              </p>
            </div>

            {/* Column 2: Tool Links */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900 mb-3">
                Tools &amp; Reference
              </h3>
              <ul className="space-y-2 text-xs text-stone-600">
                <li>
                  <Link
                    to="/analysis"
                    className="inline-flex items-center gap-1 hover:text-estate-900 font-medium transition-colors"
                  >
                    Branch Ripeness Analyzer <ArrowUpRight size={12} />
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleSectionNav('#tools')}
                    className="hover:text-estate-900 font-medium transition-colors cursor-pointer"
                  >
                    Platform Capabilities
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleSectionNav('#classes')}
                    className="hover:text-estate-900 font-medium transition-colors cursor-pointer"
                  >
                    5 Biological Cherry Classes
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleSectionNav('#how-it-works')}
                    className="hover:text-estate-900 font-medium transition-colors cursor-pointer"
                  >
                    How Detection Works
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 3: Account Actions */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-900 mb-3">
                Estate Workspace
              </h3>
              <p className="text-xs text-stone-600 mb-3">
                Sign in to save section histories, run whole-plant tiling, and allocate pickers.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-800 transition-colors cursor-pointer"
                >
                  <LogIn size={13} /> Log in
                </button>
                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-estate-900 hover:bg-estate-800 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <UserPlus size={13} /> Sign up
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-stone-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-stone-500">
            <span>&copy; {new Date().getFullYear()} Coffee Estate AI. All rights reserved.</span>
            <span>Public guest mode supports branch ripeness scans without an account.</span>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultMode={authModalMode}
      />
    </div>
  );
};
