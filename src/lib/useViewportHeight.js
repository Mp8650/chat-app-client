import { useEffect } from 'react';

export default function useViewportHeight() {
  useEffect(() => {
    let frame;
    const viewport = window.visualViewport;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const height = viewport && viewport.scale === 1 ? viewport.height : window.innerHeight;
        document.documentElement.style.setProperty('--app-height', `${Math.round(height)}px`);
      });
    };
    update();
    viewport?.addEventListener('resize', update);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', update);
      window.removeEventListener('resize', update);
      document.documentElement.style.removeProperty('--app-height');
    };
  }, []);
}
