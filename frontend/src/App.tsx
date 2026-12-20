import { useEffect, useRef } from 'react';
import { Route, Routes, useLocation } from 'react-router';
import { Toaster } from 'sonner';
import { RequireSignIn } from './auth/RequireSignIn';
import { ServerBanner } from './components/ServerBanner';
import { TopBar } from './components/TopBar';
import { CopilotPanel } from './copilot/CopilotPanel';
import { CopilotProvider, useCopilot } from './copilot/CopilotProvider';
import { NotFoundPage } from './pages/NotFoundPage';
import { sections } from './sections';

/** After moving to another page, focus its heading, so the keyboard and screen readers start there. */
function FocusOnNavigate() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    const heading = document.getElementById('page-heading');
    heading?.focus({ preventScroll: false });
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** The page, with the Copilot's panel beside it while it's open. */
function Workspace() {
  const { isOpen } = useCopilot();
  return (
    <div className={isOpen ? 'workspace workspace--copilot' : 'workspace'}>
      <main id="main">
        <Routes>
          {sections.map(({ path, page: Page, recordPage: RecordPage }) => [
            <Route key={path} path={path} element={<Page />} />,
            RecordPage && (
              <Route key={`${path}/:id`} path={`${path}/:id`} element={<RecordPage />} />
            ),
          ])}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      {isOpen && <CopilotPanel />}
    </div>
  );
}

/**
 * The page frame: the top band, the server banner, the page, the Copilot and the message area,
 * all behind the sign-in screen until there's a session. The Copilot sits inside the sign-in, so
 * signing out forgets its conversation.
 */
export function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to the page
      </a>
      <RequireSignIn>
        <CopilotProvider>
          <TopBar sections={sections} />
          <ServerBanner />
          <Workspace />
          <FocusOnNavigate />
        </CopilotProvider>
      </RequireSignIn>
      <Toaster className="toaster" position="bottom-right" duration={4000} />
    </>
  );
}
