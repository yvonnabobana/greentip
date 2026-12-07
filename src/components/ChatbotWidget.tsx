import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, FormEvent } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
}

interface ChatbotWidgetProps {
  compareBarOpen: boolean;
}

const INITIAL_GREETING = '안녕하세요!  무엇이든 물어보세요.';

function readLiveContext() {
  try {
    const pointsRaw = localStorage.getItem('greenpick_points');
    const compareRaw = localStorage.getItem('greenpick_compare');
    const brandRaw = localStorage.getItem('greenpick_brand_products');

    const points = pointsRaw ? Number(JSON.parse(pointsRaw)) || 0 : 0;
    const compareIds: string[] = compareRaw ? JSON.parse(compareRaw) : [];
    const brandProducts: Array<{
      id?: string;
      brand?: string;
      name?: string;
      category?: string;
      price?: number;
      scores?: { raw?: number; mfg?: number; dist?: number; disp?: number };
    }> = brandRaw ? JSON.parse(brandRaw) : [];

    const sampleNames: Record<string, string> = {
      p1: '어성초 진정 토너',
      p2: '데일리 수분 크림',
      p3: '히알루론 앰플',
      p4: '무기자차 선크림',
      p5: '톤업 선 에센스',
      p6: '리필 선스틱',
      p7: '고체 클렌징 바',
      p8: '약산성 폼 클렌저',
      p9: '벨벳 립 틴트',
      p10: '비건 리필 쿠션',
    };

    const compareNames = Array.isArray(compareIds)
      ? compareIds
          .map((id) => {
            if (sampleNames[id]) return sampleNames[id];
            const found = Array.isArray(brandProducts)
              ? brandProducts.find((p) => p.id === id)
              : undefined;
            return found?.name ?? '';
          })
          .filter(Boolean)
      : [];

    return {
      points,
      compareNames,
      brandProducts: Array.isArray(brandProducts) ? brandProducts : [],
    };
  } catch {
    return undefined;
  }
}

export default function ChatbotWidget({ compareBarOpen }: ChatbotWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'greeting',
      role: 'model',
      text: INITIAL_GREETING,
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  async function sendMessage() {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsLoading(true);

    try {
      const payloadMessages = nextHistory
        .filter((m) => m.id !== 'greeting' && !m.isError)
        .map((m) => ({ role: m.role, text: m.text }));

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payloadMessages,
          liveContext: readLiveContext(),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'model',
            text:
              data.error ||
              '답변을 불러오는 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `model-${Date.now()}`,
          role: 'model',
          text: data.reply as string,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          text: '네트워크 연결에 문제가 생겼어요. 잠시 후 다시 시도해 주세요.',
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendMessage();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void sendMessage();
    }
  }

  const bottomOffsetClass = compareBarOpen
    ? 'bottom-[76px] sm:bottom-[72px]'
    : 'bottom-4 sm:bottom-5';

  const panelBottomClass = compareBarOpen
    ? 'bottom-[138px] sm:bottom-[134px]'
    : 'bottom-[74px] sm:bottom-[78px]';

  return (
    <>
      {isOpen && (
        <section
          aria-label="그린픽 안내 챗봇"
          className={`fixed left-3 right-3 sm:left-auto sm:right-5 ${panelBottomClass} z-50 flex flex-col sm:w-[370px] h-[min(520px,calc(100dvh-110px))] rounded-2xl border border-[#DCEAE6] dark:border-[#2C3B38] bg-white dark:bg-[#1A2422] text-[#1B2A27] dark:text-[#E6EEEC] shadow-[0_12px_36px_rgba(27,42,39,0.18)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.45)] overflow-hidden transition-[bottom] duration-200`}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-[#2EC4A6] dark:bg-[#3FD1B2] text-[#063A30] dark:text-[#06302A]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#063A30]/12 flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4" />
              </div>
              <div className="leading-tight min-w-0">
                <h2 className="text-[15px] font-bold tracking-tight truncate">그린픽 안내 챗봇</h2>
                <p className="text-[11px] font-medium opacity-80 truncate">
                  제품 비교 · 등급 기준 · 자가진단 안내
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="챗봇 닫기"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3 bg-[#F7FCFB] dark:bg-[#121A19]"
            role="log"
            aria-live="polite"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-[1.55] whitespace-pre-wrap break-words ${
                      isUser
                        ? 'bg-[#2EC4A6] dark:bg-[#3FD1B2] text-[#063A30] dark:text-[#06302A] font-medium rounded-br-sm'
                        : msg.isError
                          ? 'bg-[#FFF5F2] dark:bg-[#2F1E1B] border border-[#E8C5BC] dark:border-[#5C342B] text-[#B4452F] dark:text-[#E07A63] rounded-bl-sm'
                          : 'bg-white dark:bg-[#1A2422] border border-[#DCEAE6] dark:border-[#2C3B38] text-[#1B2A27] dark:text-[#E6EEEC] rounded-bl-sm shadow-[0_1px_2px_rgba(27,42,39,0.05)]'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex justify-start">
                <div className="max-w-[84%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-[14px] leading-[1.55] bg-white dark:bg-[#1A2422] border border-[#DCEAE6] dark:border-[#2C3B38] text-[#5A6B67] dark:text-[#9AABA7] shadow-[0_1px_2px_rgba(27,42,39,0.05)]">
                  답변을 준비하고 있어요…
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 p-2.5 border-t border-[#DCEAE6] dark:border-[#2C3B38] bg-white dark:bg-[#1A2422]"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="궁금한 점을 입력해 주세요"
              aria-label="챗봇 메시지 입력"
              className="flex-1 min-w-0 h-10 px-3.5 rounded-xl border border-[#DCEAE6] dark:border-[#2C3B38] bg-[#F7FCFB] dark:bg-[#121A19] text-[14px] text-[#1B2A27] dark:text-[#E6EEEC] placeholder:text-[#5A6B67] dark:placeholder:text-[#9AABA7] focus:outline-none focus:ring-2 focus:ring-[#2EC4A6] dark:focus:ring-[#3FD1B2]"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="전송"
              className="h-10 px-3.5 rounded-xl bg-[#2EC4A6] dark:bg-[#3FD1B2] text-[#063A30] dark:text-[#06302A] font-semibold text-[14px] flex items-center gap-1.5 hover:brightness-105 active:scale-[0.98] transition disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shrink-0"
            >
              <span>전송</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? '챗봇 닫기' : '챗봇 열기'}
        className={`fixed right-4 sm:right-5 ${bottomOffsetClass} z-50 h-12 px-4 rounded-full bg-[#2EC4A6] dark:bg-[#3FD1B2] text-[#063A30] dark:text-[#06302A] font-bold text-[14px] shadow-[0_6px_20px_rgba(14,143,118,0.32)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.45)] flex items-center gap-2 hover:brightness-105 active:scale-[0.97] transition-[bottom,transform,filter] duration-200 cursor-pointer`}
      >
        {isOpen ? <X className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
        <span>챗봇</span>
      </button>
    </>
  );
}
