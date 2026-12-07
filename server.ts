import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

interface ChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

interface BrandProductInput {
  brand?: string;
  name?: string;
  category?: string;
  price?: number;
  scores?: {
    raw?: number;
    mfg?: number;
    dist?: number;
    disp?: number;
  };
}

interface LiveContextInput {
  points?: number;
  compareNames?: string[];
  brandProducts?: BrandProductInput[];
}

function calcTotal(s: { raw: number; mfg: number; dist: number; disp: number }): number {
  return Math.round(s.raw * 0.3 + s.mfg * 0.25 + s.dist * 0.2 + s.disp * 0.25);
}

function calcGrade(t: number): string {
  return t >= 85 ? 'A' : t >= 70 ? 'B' : t >= 55 ? 'C' : t >= 40 ? 'D' : 'E';
}

function calcValueIdx(total: number, price: number): string {
  if (!price || price <= 0) return '0.0';
  return (Math.round((total / (price / 10000)) * 10) / 10).toFixed(1);
}

const SITE_KNOWLEDGE = `
[사이트 기본 정보]
- 서비스명: 그린픽(GreenPick) — 화장품 친환경 지수 비교 서비스
- 핵심 소개: 화장품의 원료·제조·유통·폐기 4단계 환경영향을 하나의 등급으로 보여주고, 1만 원당 환경점수(가성비 환경지수)로 정렬해 예산 안에서 가장 나은 친환경 화장품을 비교할 수 있는 서비스.
- 주의사항: 본 기준과 제품 데이터는 수업용 가정 기준 및 가상 데이터이며 실제 브랜드·제품과 관계없음.

[화면 구성 및 기능]
1. 소개 탭 (#intro)
- 원료·제조·유통·폐기 4단계 평가 개요 및 등급 기준 안내.
- 카테고리별 가성비 환경지수 TOP 3 미리보기(스킨케어, 선크림, 클렌징, 립·메이크업 전환 가능) 및 해당 카테고리 전체 보기 이동.
- 평가 방식(가중치 막대, 단계별 체크 항목, 가성비 환경지수 공식 예시).
- 이용 대상 안내: 소비자(합리적 소비 지향 대학생) / 브랜드(친환경 화장품 스타트업) 및 각 탭 바로가기 버튼.

2. 소비자 탭 (#consumer)
- 필터: 검색(제품명 또는 브랜드), 카테고리(전체/스킨케어/선크림/클렌징/립·메이크업), 최대 가격 슬라이더(5,000원~50,000원), 등급 체크박스(A/B/C/D/E), 정렬(가성비 환경지수순/환경점수 높은순/가격 낮은순).
- 제품 카드: 종합 등급 배지(등급+점수), 원료·제조·유통·폐기 4단계 미니 막대, 가격, 가성비 환경지수, 비교 담기 버튼, 구매하기(모의 구매) 버튼.
- 비교함: 하단 고정 바에 최대 3개까지 담기 가능, 2개 이상 담으면 '비교 보기' 모달에서 종합점수·단계별 점수(최고점 노란색 강조)·가격·가성비 환경지수('가성비 최고' 배지)를 나란히 비교.
- 모의 구매 & 그린 포인트: '구매하기' 클릭 시 등급에 따라 포인트 적립(A 300P, B 200P, C 100P, D·E 50P). 1,000P마다 할인 쿠폰 단계가 올라가며 상단 및 상태바에서 진행률 확인 가능.

3. 브랜드 탭 (#brand)
- 제품 환경성 자가진단: 브랜드명, 제품명, 카테고리, 판매가(1,000원~1,000,000원)와 4단계 체크리스트 입력 시 실시간으로 단계별 점수, 종합점수, 종합 등급, 가성비 환경지수, 같은 카테고리 평균 대비 강점 단계를 분석해 표시.
- 입점 등록: 필수값과 체크리스트 1개 이상 선택 후 등록하면 소비자 탭 목록에 '신규 친환경 브랜드' 배지와 함께 노출.

4. 하단 영역
- '등급 산정 기준' 펼침 메뉴에서 가중치, 가성비 환경지수, 그린 포인트, 자가진단 체크리스트 배점 확인 가능.
- '데모 데이터 초기화' 버튼을 두 번 누르면 적립 포인트, 비교함, 등록한 브랜드 제품이 초기화됨.

[평가 기준 및 공식]
- 단계별 가중치(각 0~100점): 원료 30%, 제조 25%, 유통 20%, 폐기 25%.
- 종합점수: 반올림(원료×0.30 + 제조×0.25 + 유통×0.20 + 폐기×0.25).
- 등급 기준: A 85점 이상, B 70점 이상, C 55점 이상, D 40점 이상, E 40점 미만.
- 가성비 환경지수: 종합점수 ÷ (가격 ÷ 10,000) — 1만 원을 쓸 때 얻는 환경점수(소수 첫째 자리 반올림).
- 자가진단 체크리스트 배점(단계별 100점 만점):
  · 원료: 비건 원료 사용(+40), 유기농 인증 원료 50% 이상(+30), 미세플라스틱 무첨가(+30)
  · 제조: 재생에너지 사용(+40), 물 절약 공정(+30), 동물실험 미실시(+30)
  · 유통: 국내 생산·근거리 유통(+40), 무플라스틱 완충재(+30), 리필 판매(+30)
  · 폐기: 단일 소재 용기(+40), 재활용 가능 등급 표시(+30), 리필·회수 프로그램 운영(+30)

[기본 등록 샘플 제품 10종]
1. 이끼정원 | 어성초 진정 토너 | 스킨케어 | 18,000원 | 원료 92, 제조 88, 유통 80, 폐기 90 | 종합 88점(A등급) | 가성비 환경지수 48.9
2. 바람결랩 | 데일리 수분 크림 | 스킨케어 | 32,000원 | 원료 75, 제조 70, 유통 60, 폐기 55 | 종합 66점(C등급) | 가성비 환경지수 20.6
3. 클린노트 | 히알루론 앰플 | 스킨케어 | 45,000원 | 원료 88, 제조 90, 유통 85, 폐기 92 | 종합 89점(A등급) | 가성비 환경지수 19.8
4. 온담 | 무기자차 선크림 | 선크림 | 15,000원 | 원료 80, 제조 72, 유통 78, 폐기 70 | 종합 75점(B등급) | 가성비 환경지수 50.0
5. 결빛 | 톤업 선 에센스 | 선크림 | 24,000원 | 원료 60, 제조 55, 유통 50, 폐기 35 | 종합 51점(D등급) | 가성비 환경지수 21.3
6. 하루소재 | 리필 선스틱 | 선크림 | 19,000원 | 원료 86, 제조 82, 유통 75, 폐기 95 | 종합 85점(A등급) | 가성비 환경지수 44.7
7. 소담리필 | 고체 클렌징 바 | 클렌징 | 8,000원 | 원료 84, 제조 78, 유통 88, 폐기 96 | 종합 86점(A등급) | 가성비 환경지수 107.5
8. 미르베 | 약산성 폼 클렌저 | 클렌징 | 12,000원 | 원료 58, 제조 62, 유통 55, 폐기 40 | 종합 54점(D등급) | 가성비 환경지수 45.0
9. 결빛 | 벨벳 립 틴트 | 립·메이크업 | 16,000원 | 원료 45, 제조 40, 유통 38, 폐기 25 | 종합 37점(E등급) | 가성비 환경지수 23.1
10. 온담 | 비건 리필 쿠션 | 립·메이크업 | 28,000원 | 원료 82, 제조 74, 유통 70, 폐기 80 | 종합 77점(B등급) | 가성비 환경지수 27.5
`.trim();

function buildSystemInstruction(liveContext?: LiveContextInput): string {
  const dynamicLines: string[] = [];

  if (liveContext) {
    if (typeof liveContext.points === 'number' && Number.isFinite(liveContext.points)) {
      const pts = Math.max(0, Math.floor(liveContext.points));
      const tier = Math.floor(pts / 1000);
      const rest = 1000 - (pts % 1000);
      dynamicLines.push(
        `- 현재 사용자 보유 그린 포인트: ${pts.toLocaleString('ko-KR')}P (할인 쿠폰 ${tier}단계, 다음 단계까지 ${rest.toLocaleString('ko-KR')}P 남음)`
      );
    }

    if (Array.isArray(liveContext.compareNames) && liveContext.compareNames.length > 0) {
      const names = liveContext.compareNames
        .filter((n): n is string => typeof n === 'string' && n.trim().length > 0)
        .slice(0, 3);
      if (names.length > 0) {
        dynamicLines.push(`- 현재 비교함에 담긴 제품: ${names.join(', ')}`);
      }
    }

    if (Array.isArray(liveContext.brandProducts) && liveContext.brandProducts.length > 0) {
      const items = liveContext.brandProducts.slice(0, 10).map((p) => {
        const scores = {
          raw: Number(p.scores?.raw) || 0,
          mfg: Number(p.scores?.mfg) || 0,
          dist: Number(p.scores?.dist) || 0,
          disp: Number(p.scores?.disp) || 0,
        };
        const t = calcTotal(scores);
        const g = calcGrade(t);
        const price = Number(p.price) || 0;
        const vIdx = calcValueIdx(t, price);
        return `  · ${String(p.brand || '').slice(0, 40)} | ${String(p.name || '').slice(0, 60)} | ${String(p.category || '').slice(0, 20)} | ${price.toLocaleString('ko-KR')}원 | 종합 ${t}점(${g}등급) | 가성비 환경지수 ${vIdx}`;
      });
      if (items.length > 0) {
        dynamicLines.push(`- 사용자가 브랜드 탭에서 추가 등록한 제품:\n${items.join('\n')}`);
      }
    }
  }

  const dynamicSection =
    dynamicLines.length > 0 ? `\n\n[현재 브라우저 이용 현황]\n${dynamicLines.join('\n')}` : '';

  return `너는 이 웹앱 사이트의 안내 챗봇이다.
- 사용자 질문에 답한다.
- 답변은 Gemini API 모델을 연결하여 본 사이트에 게재된 내용의 범위와 사용자 질문 의도를 파악 후 답변한다.
- 한국어 3~5문장 이내로 친절하게 답한다.
- 별표(**), 샵(#), 마크다운 목록 기호 같은 서식 문법은 쓰지 말고, 자연스러운 줄바꿈이 있는 일반 텍스트로만 답변한다.
- 사이트에 없는 내용이나 무관한 주제에 대해서는 그린픽 사이트에 게재된 정보 범위 밖임을 정중히 안내하고, 사이트에서 확인할 수 있는 제품 비교·등급 기준·자가진단 등을 제안한다.

${SITE_KNOWLEDGE}${dynamicSection}`;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/download/greenpick-github.zip', (_req: Request, res: Response) => {
    const zipPath = path.resolve(__dirname, 'greenpick-github.zip');
    if (!fs.existsSync(zipPath)) {
      res.status(404).send('Archive not found');
      return;
    }
    res.download(zipPath, 'greenpick-github.zip');
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(500).json({
          error: 'Gemini API 키가 설정되어 있지 않습니다. Settings > Secrets에서 GEMINI_API_KEY를 확인해 주세요.',
        });
        return;
      }

      const body = req.body as {
        messages?: unknown;
        liveContext?: LiveContextInput;
      };

      if (!Array.isArray(body?.messages) || body.messages.length === 0) {
        res.status(400).json({ error: '질문 내용을 입력해 주세요.' });
        return;
      }

      const sanitizedMessages: ChatMessageInput[] = body.messages
        .filter(
          (m): m is ChatMessageInput =>
            Boolean(m) &&
            typeof m === 'object' &&
            ((m as ChatMessageInput).role === 'user' || (m as ChatMessageInput).role === 'model') &&
            typeof (m as ChatMessageInput).text === 'string' &&
            (m as ChatMessageInput).text.trim().length > 0
        )
        .slice(-20)
        .map((m) => ({
          role: m.role,
          text: m.text.trim().slice(0, 1500),
        }));

      if (
        sanitizedMessages.length === 0 ||
        sanitizedMessages[sanitizedMessages.length - 1].role !== 'user'
      ) {
        res.status(400).json({ error: '올바른 질문 형식이 아닙니다.' });
        return;
      }

      const contents = sanitizedMessages.map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction: buildSystemInstruction(body.liveContext),
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const replyText = (response.text ?? '').trim();
      if (!replyText) {
        res.status(502).json({
          error: '답변을 생성하지 못했어요. 잠시 후 다시 시도해 주세요.',
        });
        return;
      }

      res.json({ reply: replyText });
    } catch (error: unknown) {
      console.error('[api/chat] Gemini API error:', error);
      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === 'number' ? errObj.status : 500;
      const rawMessage = typeof errObj?.message === 'string' ? errObj.message : '';

      if (
        status === 400 ||
        status === 403 ||
        rawMessage.includes('API_KEY_INVALID') ||
        rawMessage.includes('PERMISSION_DENIED')
      ) {
        res.status(status).json({
          error:
            'Gemini API 키 인증에 실패했어요. Settings > Secrets에서 API 키를 확인해 주세요.',
        });
        return;
      }

      if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: '요청이 많아 잠시 제한되었어요. 잠시 후 다시 질문해 주세요.',
        });
        return;
      }

      res.status(500).json({
        error: '답변을 불러오는 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GreenPick server running on http://0.0.0.0:${PORT}`);
  });
}

createApp();
