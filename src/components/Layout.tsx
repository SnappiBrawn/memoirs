import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { OdesModal } from './OdesModal';

interface LayoutProps {
  headerContent: ReactNode;
  children: ReactNode;
}

export function Layout({ headerContent, children }: LayoutProps) {
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  const [odesOpen, setOdesOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    setNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > window.innerHeight);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <div className="header">
        <nav className="navbar navbar-expand-lg navbar-dark bg-dark">
          <div className="container-fluid">
            <Link className="navbar-brand fw-bold" to="/">
              <i className="fa-brands fa-gratipay" /> Memoirs of a hopeless
              romantic
            </Link>
            <button
              className="navbar-toggler"
              type="button"
              aria-controls="navbarNav"
              aria-expanded={navOpen}
              aria-label="Toggle navigation"
              onClick={() => setNavOpen((prev) => !prev)}
            >
              <span className="navbar-toggler-icon" />
            </button>
            <div
              className={`collapse navbar-collapse justify-content-end${
                navOpen ? ' show' : ''
              }`}
              id="navbarNav"
            >
              <ul className="navbar-nav">
                <li className="nav-item text-center">
                  <Link
                    className={`nav-link${
                      location.pathname === '/' ? ' active' : ''
                    }`}
                    aria-current={
                      location.pathname === '/' ? 'page' : undefined
                    }
                    to="/"
                  >
                    Home
                  </Link>
                </li>
                <li className="nav-item text-center">
                  <Link
                    className={`nav-link${
                      location.pathname === '/gallery' ? ' active' : ''
                    }`}
                    aria-current={
                      location.pathname === '/gallery' ? 'page' : undefined
                    }
                    to="/gallery"
                  >
                    Gallery
                  </Link>
                </li>
                <li className="nav-item text-center">
                  <button
                    type="button"
                    className="nav-link btn-link-reset mx-auto"
                    onClick={() => {
                      setNavOpen(false);
                      setOdesOpen(true);
                    }}
                  >
                    Odes
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </nav>
        {headerContent}
      </div>

      <div className="content">{children}</div>

      <div
        id="scroll-to-top"
        style={{ visibility: showScrollTop ? 'visible' : 'hidden' }}
        role="button"
        tabIndex={0}
        aria-label="Scroll to top"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
      >
        <span className="fa-solid fa-arrow-up text-light fs-2" />
      </div>

      <div className="footer">
        <div className="text-center text-light">
          Made with <i className="fa-solid fa-heart" /> by Snappi.
        </div>
      </div>

      <OdesModal open={odesOpen} onClose={() => setOdesOpen(false)} />
    </>
  );
}
