import { Terminal } from 'lucide-react';
import type { AppRoute } from '../types/shell';
import { GITHUB_URL } from './Navbar';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const nav = (e: React.MouseEvent<HTMLAnchorElement>, route: AppRoute) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Terminal size={15} className="text-accent" aria-hidden="true" />
          <span>MiniShell — Open-source C++17 shell &amp; browser playground (MIT License).</span>
        </div>
        <div className="footer-links">
          <a href="/playground" onClick={(e) => nav(e, 'playground')}>Playground</a>
          <a href="/architecture" onClick={(e) => nav(e, 'architecture')}>Architecture</a>
          <a href="/docs" onClick={(e) => nav(e, 'docs')}>Docs</a>
          <a href="/case-study" onClick={(e) => nav(e, 'case-study')}>Case Study</a>
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">Source</a>
        </div>
      </div>
    </footer>
  );
}
