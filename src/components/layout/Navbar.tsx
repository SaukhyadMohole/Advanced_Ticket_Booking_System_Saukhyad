'use client';

import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import { useState } from 'react';

export default function Navbar() {
  const { data: session } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);

  const dashboardLink = session?.user?.role === 'ADMIN'
    ? '/admin'
    : session?.user?.role === 'ORGANISER'
    ? '/organiser'
    : '/dashboard';

  return (
    <nav className="sticky top-0 z-40 bg-dark-950/80 backdrop-blur-xl border-b border-dark-800/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-primary-500/25 group-hover:shadow-primary-500/40 transition-shadow">
              B
            </div>
            <span className="text-xl font-bold text-white hidden sm:block">
              Book<span className="text-primary-400">It</span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-6">
            <Link href="/events" className="text-dark-300 hover:text-white transition-colors text-sm font-medium">
              Events
            </Link>
            {session ? (
              <>
                <Link href={dashboardLink} className="text-dark-300 hover:text-white transition-colors text-sm font-medium">
                  Dashboard
                </Link>
                {session.user.role === 'CUSTOMER' && (
                  <Link href="/bookings" className="text-dark-300 hover:text-white transition-colors text-sm font-medium">
                    My Bookings
                  </Link>
                )}
                <div className="flex items-center gap-3 ml-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold">
                      {session.user.name?.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm text-dark-200 hidden lg:block">{session.user.name}</span>
                  </div>
                  <button
                    onClick={() => signOut({ callbackUrl: '/' })}
                    className="text-dark-400 hover:text-red-400 transition-colors text-sm"
                    title="Sign out"
                  >
                    Sign Out
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/login"
                  className="text-dark-300 hover:text-white transition-colors text-sm font-medium"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="btn-primary text-sm !py-2 !px-4"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden text-dark-300 hover:text-white p-2"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {menuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <div className="md:hidden py-4 border-t border-dark-800/50 space-y-3">
            <Link href="/events" className="block text-dark-300 hover:text-white text-sm font-medium py-2" onClick={() => setMenuOpen(false)}>
              Events
            </Link>
            {session ? (
              <>
                <Link href={dashboardLink} className="block text-dark-300 hover:text-white text-sm font-medium py-2" onClick={() => setMenuOpen(false)}>
                  Dashboard
                </Link>
                {session.user.role === 'CUSTOMER' && (
                  <Link href="/bookings" className="block text-dark-300 hover:text-white text-sm font-medium py-2" onClick={() => setMenuOpen(false)}>
                    My Bookings
                  </Link>
                )}
                <button
                  onClick={() => { signOut({ callbackUrl: '/' }); setMenuOpen(false); }}
                  className="block text-red-400 text-sm font-medium py-2"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="block text-dark-300 hover:text-white text-sm font-medium py-2" onClick={() => setMenuOpen(false)}>
                  Login
                </Link>
                <Link href="/register" className="block text-primary-400 text-sm font-medium py-2" onClick={() => setMenuOpen(false)}>
                  Sign Up
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
