# 그린픽 (GreenPick) + 안내 챗봇

화장품 친환경 지수 비교 서비스 **그린픽(GreenPick)** 웹 페이지에 Gemini API 기반 안내 챗봇을 추가한 프로젝트입니다.

## 로컬 실행

```bash
npm install
cp .env.example .env
# .env 파일에 GEMINI_API_KEY 입력
npm run dev
```

브라우저에서 `http://localhost:3000`으로 접속합니다.

## Vercel 배포 방법

1. 이 저장소를 GitHub에 업로드합니다.
2. [Vercel](https://vercel.com)에서 해당 GitHub 저장소를 Import 합니다.
   - Framework Preset: `Vite` (`vercel.json`에 자동 설정됨)
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. **Settings > Environment Variables**에 아래 변수를 추가합니다.
   - `GEMINI_API_KEY`: 본인 Google Gemini API 키
4. **Deploy**를 클릭하면 정적 화면(`dist/`)과 서버리스 API(`/api/chat`)가 함께 배포됩니다.
