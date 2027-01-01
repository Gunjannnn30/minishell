import { useState } from 'react';
import { Github, Menu, Terminal, X } from 'lucide-react';
import type { AppRoute } from '../types/shell';

export const GITHUB_URL = 'https://github.com/Gunjannnn30/minishell';

interface NavbarProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string; path: string }> = [
  { route: 'overview', label: 'Overview', path: '/' },
  { route: 'playground', label: 'Playground', path: '/playground' },
  { route: 'architecture', label: 'Architecture', path: '/architecture' },
  { route: 'docs', label: 'Docs', path: '/docs' },
  { route: 'case-study', label: 'Case Study', path: '/case-study' },
];

export function Navbar({ route, onNavigate }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, target: AppRoute) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(target);
    setMenuOpen(false);
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <a
          href="/"
          className="brand-link"
          onClick={(e) => handleLinkClick(e, 'overview')}
          aria-label="MiniShell home"
        >
          <span className="brand-mark" aria-hidden="true">
            <Terminal size={16} />
          </span>
          <span>MiniShell</span>
        </a>

        <nav className="nav-links" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.route}
              href={item.path}
              className={`nav-link${route === item.route ? ' active' : ''}`}
              aria-current={route === item.route ? 'page' : undefined}
              onClick={(e) => handleLinkClick(e, item.route)}
            >
              {item.label}
            </a>
          ))}
          <a
            href={GITHUB_URL}
            className="nav-link"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Github size={15} aria-hidden="true" />
            <span>GitHub</span>
          </a>
        </nav>

        <button
          type="button"
          className="nav-mobile-toggle"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      <nav
        id="mobile-nav-drawer"
        className={`nav-mobile-drawer${menuOpen ? ' open' : ''}`}
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => (
          <a
            key={item.route}
            href={item.path}
            className={`nav-link${route === item.route ? ' active' : ''}`}
            aria-current={route === item.route ? 'page' : undefined}
            onClick={(e) => handleLinkClick(e, item.route)}
          >
            {item.label}
          </a>
        ))}
        <a
          href={GITHUB_URL}
          className="nav-link"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Github size={15} aria-hidden="true" />
          <span>GitHub</span>
        </a>
      </nav>
    </header>
  );
}
