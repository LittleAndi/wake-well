import { useEffect } from 'react';
import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { Toast } from '@/components/Toast';
import { useLog } from '@/lib/store';
import { useDark } from '@/lib/useDark';
import Days from '@/pages/Days';
import Now from '@/pages/Now';
import Patterns from '@/pages/Patterns';

export const Shell = () => {
  const dark = useDark();
  const asleep = !!useLog().activeSleep;

  useEffect(() => {
    document.documentElement.classList.toggle('night', dark);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0b1113' : '#ffffff');
  }, [dark]);

  return (
    <>
      <Routes>
        <Route path="/" element={<Now />} />
        <Route path="/days" element={<Days />} />
        <Route path="/patterns" element={<Patterns />} />
        {/* Includes /timeline and /week, which Days replaced */}
        <Route path="*" element={<Navigate to="/days" replace />} />
      </Routes>
      {!asleep && (
        <nav className="tabs" aria-label="Main">
          <NavLink to="/" end>Now</NavLink>
          <NavLink to="/days">Days</NavLink>
          <NavLink to="/patterns">Patterns</NavLink>
        </nav>
      )}
      <Toast />
    </>
  );
};

const App = () => (
  <BrowserRouter>
    <Shell />
  </BrowserRouter>
);

export default App;
