# MAD STOCK

국내·미국 주식, 주요 시장 지수, KOSPI200 주간선물과 한국 원주↔해외 ADR 괴리율을 한 화면에서 확인하는 실시간 시장 대시보드입니다.

공개 서비스: [madstock.vercel.app](https://madstock.vercel.app)

## 주요 기능

- KOSPI·KOSDAQ·환율·원유·미국/아시아 지수 모니터링
- KIS OpenAPI 기반 KOSPI200 주간선물 1·5·10·30·60분봉
- eSignal 야간선물 새 탭 링크 및 사용자가 열 때만 로드하는 iframe 보기
- 일봉·주봉·월봉 및 마우스·터치 OHLC 조회
- SK하이닉스 등 한국 원주와 해외 ADR의 환율·전환비율 반영 비교
- 한국·미국 종목 검색과 빠른 종목 메뉴
- 60초 갱신, 화면 비활성 시 요청 중단, 서버 캐시를 통한 API 사용량 절감

## 개인정보 원칙

공개 시장 시세만 조회합니다. 계좌번호, 잔고, 보유종목, 주문·체결 등 개인 투자정보 API는 사용하지 않습니다.

## 환경변수

`.env.example`을 참고해 `.env.local`에 아래 값을 설정합니다. 비밀값은 Git에 커밋하지 않습니다.

```env
KIS_APP_KEY=
KIS_APP_SECRET=
KIS_FUTURES_SYMBOL=A01609
```

## 실행

```bash
npm install
npm run dev
```

검증은 `npm run lint`, `npm test`, `npm run build`로 수행합니다.

## 배포

표준 Next.js 프로젝트이며 Vercel에서 GitHub 저장소를 연결하면 자동 배포할 수 있습니다. KIS 키는 Vercel 프로젝트의 암호화된 환경변수로 등록해야 합니다.

시세는 정보 제공용이며 공급자·거래소 정책에 따라 지연되거나 일시 중단될 수 있습니다.
