import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="border-t border-dark-800/50 bg-dark-950/80 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm">
                B
              </div>
              <span className="text-lg font-bold text-white">
                Book<span className="text-primary-400">It</span>
              </span>
            </div>
            <p className="text-dark-400 text-sm leading-relaxed">
              Your premium destination for movie and concert tickets. Book seats, enjoy shows.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Explore</h3>
            <ul className="space-y-2">
              {['Events', 'Movies', 'Concerts'].map((item) => (
                <li key={item}>
                  <Link href="/events" className="text-dark-400 hover:text-primary-400 text-sm transition-colors">
                    {item}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Account */}
          <div>
            <h3 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Account</h3>
            <ul className="space-y-2">
              {[
                { label: 'Login', href: '/login' },
                { label: 'Register', href: '/register' },
                { label: 'My Bookings', href: '/bookings' },
              ].map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="text-dark-400 hover:text-primary-400 text-sm transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Info */}
          <div>
            <h3 className="text-white font-semibold mb-4 text-sm uppercase tracking-wider">Built With</h3>
            <ul className="space-y-2 text-dark-400 text-sm">
              <li>Next.js 14 & TypeScript</li>
              <li>PostgreSQL & Prisma</li>
              <li>Tailwind CSS</li>
              <li>NextAuth.js</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-dark-800/50 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-dark-500 text-xs">
            &copy; {new Date().getFullYear()} BookIt. Built as a technical assignment.
          </p>
          <p className="text-dark-500 text-xs">
            Designed & engineered with precision.
          </p>
        </div>
      </div>
    </footer>
  );
}
