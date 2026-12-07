import { useEffect, useRef, useState } from 'react';
import ChatbotWidget from './components/ChatbotWidget';

export default function App() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [compareBarOpen, setCompareBarOpen] = useState(false);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    let observer: MutationObserver | null = null;

    const syncCompareBar = () => {
      try {
        const cbar = iframe.contentDocument?.getElementById('cbar');
        if (!cbar) return;
        setCompareBarOpen(!cbar.hidden);

        observer?.disconnect();
        observer = new MutationObserver(() => {
          setCompareBarOpen(!cbar.hidden);
        });
        observer.observe(cbar, { attributes: true, attributeFilter: ['hidden'] });
      } catch {
        setCompareBarOpen(false);
      }
    };

    iframe.addEventListener('load', syncCompareBar);
    syncCompareBar();

    return () => {
      iframe.removeEventListener('load', syncCompareBar);
      observer?.disconnect();
    };
  }, []);

  return (
    <div className="fixed inset-0 w-screen h-dvh overflow-hidden">
      <iframe
        ref={iframeRef}
        src="/assets/aistudio/greenpick__2__6f9ecd56.html"
        title="그린픽 GreenPick"
        className="block w-full h-full border-0"
      />
      <ChatbotWidget compareBarOpen={compareBarOpen} />
    </div>
  );
}
