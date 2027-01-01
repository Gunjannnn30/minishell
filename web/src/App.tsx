import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { ToastHost } from './components/ToastHost';
import { useToast } from './hooks/useToast';
import { ArchitecturePage } from './pages/ArchitecturePage';
import { CaseStudyPage } from './pages/CaseStudyPage';
import { DocsPage } from './pages/DocsPage';
import { OverviewPage } from './pages/OverviewPage';
import { PlaygroundPage } from './pages/PlaygroundPage';
import type { AppRoute } from './types/shell';

const ROUTE_TO_PATH: Record<AppRoute, string> = {
  overview: '/',
  playground: '/playground',
  architecture: '/architecture',
  docs: '/docs',
  'case-study': '/case-study',
};

function pathToRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/playground') return 'playground';
  if (clean === '/architecture') return 'architecture';
  if (clean === '/docs') return 'docs';
  if (clean === '/case-study') return 'case-study';
  return 'overview';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => pathToRoute(window.location.pathname));
  const { toasts, showToast } = useToast();

  useEffect(() => {
    const onPopState = () => {
      setRoute(pathToRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const targetPath = ROUTE_TO_PATH[next];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Navbar route={route} onNavigate={navigate} />
      <main id="main-content" className="main-content">
        {route === 'overview' && <OverviewPage onNavigate={navigate} onCopyToast={showToast} />}
        {route === 'playground' && <PlaygroundPage onCopyToast={showToast} />}
        {route === 'architecture' && <ArchitecturePage />}
        {route === 'docs' && <DocsPage onCopyToast={showToast} />}
        {route === 'case-study' && <CaseStudyPage />}
      </main>
      <Footer onNavigate={navigate} />
      <ToastHost toasts={toasts} />
    </>
  );
}
