import type { SiteMessages } from '../messages';

const ko: SiteMessages = {
  meta: {
    title: 'TradeCanvas · 웹을 위한 캔버스 트레이딩 차트',
    description:
      'TradeCanvas는 Canvas 2D 또는 WebGL로 그리는 웹용 트레이딩 차트 라이브러리입니다. 18가지 차트 유형, 138개 지표, 76개 그리기 도구, 실시간 거래소 피드, 차트 위 주문, 리플레이와 백테스트를 30개 언어로 제공합니다. 의존성 없음, MIT.',
  },

  nav: {
    main: '메인',
    docs: '문서',
    examples: '예제',
    playground: '플레이그라운드',
    changelog: '변경 내역',
    audit: '점검',
    business: '기업용',
    toLight: '라이트 테마로 전환',
    toDark: '다크 테마로 전환',
    github: 'GitHub의 TradeCanvas',
    sponsor: '후원',
    sponsorLabel: 'GitHub에서 TradeCanvas 후원하기',
    openMenu: '메뉴 열기',
    closeMenu: '메뉴 닫기',
    menu: '메뉴',
    language: '언어',
  },

  footer: {
    tagline: 'Canvas 2D 또는 WebGL로 그리는 웹용 트레이딩 차트. 의존성 없음, MIT 라이선스.',
    library: '라이브러리',
    packages: '패키지',
    project: '프로젝트',
    gettingStarted: '시작하기',
    apiReference: 'API 레퍼런스',
    examples: '예제',
    changelog: '변경 내역',
    audit: '시스템 점검',
    business: '기업 고객',
    issues: '이슈',
    discussions: '토론',
    boGrid: 'bo-grid (데이터 그리드)',
    builtWith: 'TradeCanvas로 제작',
  },

  home: {
    release: 'WebGL 렌더러, 30개 언어',
    title: '트레이딩 앱을 위한 차트 엔진.',
    ledeHtml:
      '캔들스틱부터 렌코까지, 138개 지표, 76개 그리기 도구, 실시간 거래소 피드와 차트 위 주문. 의존성 없이 Canvas 2D 또는 WebGL로 그립니다. 완성된 <code>ChartWidget</code>을 바로 넣거나, 헤드리스 <code>Chart</code> 위에 나만의 UI를 만드세요.',
    getStarted: '시작하기',
    browseExamples: '예제 둘러보기',
    specsLabel: '주요 수치',
    specs: [
      '지표',
      '그리기 도구',
      '차트 유형',
      '위젯 언어',
      '봉을 WebGL로 60fps에',
      '서드파티 런타임 의존성',
    ],
    tape: 'Binance 실시간 시세',
    tapePause: '시세 일시 정지',
    tapePlay: '시세 재생',
    story: {
      eyebrow: '첫 분석부터 체결까지',
      title: '거래의 모든 과정을 하나의 차트로',
      subtitle: '네 개의 실시간 차트가 각자 맡은 일을 보여 줍니다. 드래그하고, 확대하고, 그 위에 그려 보세요.',
      chapters: [
        {
          title: '시장 읽기',
          text: '봉 위에 밴드, 이동평균, 오실레이터를, 그 위에 피보나치 레벨과 추세선을 올립니다. 각각 고유한 설정과 알림이 있습니다.',
          points: [
            '138개 지표, 지표 위에 지표를 얹을 수 있음 (예: RSI의 이동평균)',
            '자석, 그룹, 실행 취소를 갖춘 76개 그리기 도구',
            '가격, 선, 지표 교차에 대한 알림',
          ],
        },
        {
          title: '차트 위에서 거래',
          text: '주문, 포지션과 그 브래킷이 가격 축 위에 놓입니다. 스톱은 드래그로 옮기고, 페이퍼 브로커가 체결해 주니 실제로 연결하기 전에 먼저 만들어 볼 수 있습니다.',
          points: [
            '드래그로 주문하고, 손절과 익절 선도 드래그로 이동',
            '체결 표시와 손익을 차트 위에',
            '브로커는 어댑터 하나로 연결',
          ],
        },
        {
          title: '과거 다시 보기',
          text: '과거를 봉 단위로 넘기거나 자동으로 재생하세요. 지표, 그림, 페이퍼 주문 모두 재생되는 가격을 따라갑니다.',
          points: [
            '어떤 시작 봉이든, 어떤 속도든',
            '각 봉이 더 짧은 봉들로부터 한 단계씩 만들어짐',
            '페이퍼 브로커로 리플레이 중 거래',
          ],
        },
        {
          title: '데이터가 많아도 끊김 없이',
          text: '여기서는 봉 200,000개와 지표 네 개가 스스로 움직입니다. 렌더러를 바꾸고 프레임 시간을 보세요. WebGL에서는 GPU가 봉과 선을 그립니다.',
          points: [
            'WebGL로 1,000,000개 봉을 전체 보기로도 60fps',
            'WebGL이 없으면 Canvas 2D로, 모양은 그대로',
            '화면에 보이는 봉만 그림',
          ],
        },
      ],
      frameTime: '프레임당 {ms}ms',
      panning: '직접 조작하기 전까지 자동으로 이동',
      renderer: '렌더러',
      replaying: '리플레이 중',
    },
    trust: {
      label: '오픈 소스',
      downloads: '월간 npm 다운로드 {n}',
      license: '{n} 라이선스',
      dependencies: '런타임 의존성 {n}',
      typescript: '모든 API에 {n} 타입 제공',
    },
    hood: {
      eyebrow: '내부 구조',
      title: '측정하고 문서화했으며, 확장은 자유롭게',
      subtitleHtml: '기능 랩을 움직이는 엔진입니다. 아래의 모든 수치는 <code>pnpm bench</code>로 재현할 수 있습니다.',
      frameBudget: '프레임 예산',
      perf: [
        '10만 봉, 지표 4개에서 실시간 틱',
        '종목 전환 후 전체 재계산, 10만 봉',
        'LTTB 다운샘플링, 10만 → 1,600 포인트',
        '호버 프레임, 500봉부터 10만 봉까지 일정',
      ],
      perfFoot: '두 캔버스를 겹쳐 쌓습니다. 호버 시에는 위쪽의 얇은 캔버스만 다시 그립니다. 모든 렌더러는 화면에 보이는 봉만 순회합니다.',
      gestures: '제스처',
      gestureList: [
        ['드래그', '이동, 마지막 봉 너머까지'],
        ['스크롤', '포인터를 중심으로 확대/축소'],
        ['핀치', '터치스크린에서 확대/축소'],
        ['오른쪽으로 드래그', '이동하는 동안 이전 봉을 불러옴'],
        ['축 드래그', '눈금 조절'],
        ['Ctrl + 드래그', '그림 선택'],
        ['Shift + 드래그', '측정'],
        ['Alt + 클릭', '툴팁 고정'],
      ],
    },
    capabilities: [
      {
        label: '위젯',
        title: '호출 한 번으로 완전한 트레이딩 UI',
        text: 'ChartWidget은 도구 모음, 그리기 사이드바, 관심 종목, 가격 알림, 개체 트리, 데이터 창, 리플레이, 명령 팔레트(Ctrl+K)를 제공하며, 영어와 베트남어부터 중국어, 일본어, 한국어, 아랍어까지 30개 언어를 지원합니다.',
      },
      {
        label: '데이터',
        title: '어떤 시장 피드든',
        text: 'Binance, Coinbase, Bybit, Kraken 어댑터가 내장되어 있고, 그 밖의 피드는 WebSocketAdapter와 PollingAdapter로 연결합니다. 뒤로 스크롤하면 이전 봉을 불러오고, 끊기면 스스로 재연결하며, 이미 다른 요청으로 대체된 종목 전환은 버립니다.',
      },
      {
        label: '트레이딩',
        title: '차트 위의 주문',
        text: '모의 브로커가 포함된 ExecutionAdapter, 드래그로 주문 생성, 브래킷 주문, 드래그할 수 있는 손절·익절 선, 웹훅과 데스크톱 알림으로 전달되는 가격 알림.',
      },
      {
        label: '프레임워크',
        title: 'React, Vue, Svelte',
        text: '@tradecanvas/react, /vue, /svelte는 같은 엔진을 타입이 지정된 반응형 props로 감쌉니다. 전체 Chart 인스턴스에는 ref 하나로 바로 접근할 수 있습니다.',
      },
      {
        label: '플러그인',
        title: '모든 계층을 확장',
        text: '증분 update()를 지원하는 사용자 지정 지표, 그리기 도구, 차트 유형, 오버레이를 전역 또는 차트별로 등록하세요.',
      },
      {
        label: '분석',
        title: '차트 옆에서 백테스트',
        text: '몬테카를로 밴드를 갖춘 봉 단위 Backtester.',
      },
    ],
    quickstart: {
      eyebrow: '빠른 시작',
      title: '같은 차트, 다섯 가지 시작 방법',
      subtitle: '완전한 위젯, 프레임워크 컴포넌트, 또는 헤드리스 엔진. 모두 하나의 렌더러를 공유합니다.',
      tabs: '빠른 시작 방식',
    },
    closing: {
      title: '지금 바로 앱에 실시간 차트를 넣어 보세요.',
      readDocs: '문서 읽기',
      star: 'GitHub에서 Star 주기',
    },
  },

  lab: {
    eyebrow: '기능 랩',
    title: '모든 기능을 실시간 차트에서.',
    subtitleHtml:
      '장면을 고르세요. 각 장면은 완전한 <code>ChartWidget</code>을 한 가지 영역이 작동하는 모습을 보여 주는 상태로 실행합니다. 그다음부터는 자유롭게 드래그하고, 그리고, 전환해 보세요.',
    scenes: '기능 장면',
    widgetLanguage: '위젯 언어',
    widgetLook: '위젯 외관',
    widgetRenderer: '렌더러',
    idle: '화면에 보이도록 스크롤하면 실시간 차트가 시작됩니다',
    metricHint: '종목이나 시간 단위를 바꾸면 소요 시간을 측정합니다',
    metricSwitch: '→ {label}: {ms} · 봉 {bars}개',
    metricSetData: 'setData(봉 {bars}개): {ms}',
    metricLook: "setUI('{name}'): {ms}",
    metricRenderer: '{name}: 이동 중 프레임당 {ms}',
    metricRendererMissing: 'WebGL 2를 쓸 수 없어 Canvas 2D로 그립니다',
    tryThis: '해 보기',
  },

  scenes: {
    drawings: {
      title: '그리기 도구',
      stat: '도구 76개',
      blurb:
        '레벨을 직접 정하는 피보나치·갠 도구, 엘리어트 파동, 하모닉 패턴, 표지판, 브러시. 선과 박스에 글자를 얹고, 노트와 표지판은 그 자리에서 고칠 수 있고, 고정 메모는 화면에 머물며, 드로잉은 보조지표 창에도 둘 수 있습니다. 알림은 추세선을 따르고, 롱/숏은 포지션 크기를 계산합니다.',
      tryThis: [
        '표지판을 더블클릭해 글자를 바로 고쳐 쓰기',
        '오른쪽의 개체를 열어 드로잉 이름 바꾸기, 순서 바꾸기, 숨기기',
        '드로잉을 우클릭: 그룹으로 묶거나 알림 추가',
      ],
    },
    indicators: {
      title: '지표',
      stat: '내장 138개',
      blurb:
        '오버레이와 보조 차트 지표를 자체 계산하며, 수학 라이브러리 의존성이 없습니다. 실시간 틱에서는 형성 중인 봉만 다시 계산합니다 — 10만 봉, 지표 4개에서 틱당 0.001 ms.',
      tryThis: [
        '지표 버튼(또는 Ctrl+K)을 누르고 138개 중 원하는 지표를 검색하세요',
        '범례에서 지표 이름을 클릭하세요: 입력값, 색상, 레벨',
        '이동평균의 소스를 다른 지표의 선으로 설정하세요',
        '패널 사이의 선을 드래그해 크기를 조절하세요. 패널 오른쪽 위 버튼으로 이동, 접기, 최대화를 할 수 있습니다',
        '범례 행의 ⋯로 지표를 위나 아래 패널, 또는 별도 패널로 옮기세요',
        '지표 메뉴 → 지표를 템플릿으로 저장…; Ctrl+Z로 지표 변경도 실행 취소할 수 있습니다',
        '차트에서 숫자를 입력(4, h, Enter)해 시간 단위를 바꾸세요. Alt+T는 추세선을 선택합니다',
      ],
    },
    trading: {
      title: '트레이딩',
      stat: '모의 브로커',
      blurb:
        '차트에서 바로 다루는 주문과 포지션입니다. 손절과 익절을 드래그하고, 선에서 바로 취소·청산·반전하며, 체결마다 해당 봉에 표시가 남습니다. 차트 아래에는 주문 티켓과 계좌 패널이 있고, 모든 것이 ExecutionAdapter를 거칩니다. 여기서는 번들된 모의 브로커를 사용합니다.',
      tryThis: [
        '열린 롱 포지션의 ⇅ 버튼으로 반전하거나 × 버튼으로 청산하세요 — 체결이 해당 봉에 표시됩니다',
        '현재가 아래를 오른쪽 클릭하세요: 그 가격에 지정가 매수, 스톱 매도, 새 주문을 넣을 수 있습니다',
        '차트 아래 계좌 패널에 포지션과 손익, 주문, 내역이 나열됩니다',
        '열린 롱 포지션의 SL / TP 선을 드래그하세요 — 브로커가 값을 갱신합니다',
        '가격 축 옆의 + 버튼을 누르면 그 가격에 알림, 주문, 선을 추가할 수 있습니다',
      ],
    },
    workspace: {
      title: '작업 공간',
      stat: '멀티 차트',
      blurb:
        '두 차트를 나란히 놓고 십자선으로 연동합니다. 원하면 종목, 시간 단위, 시간 축, 그림으로도 연동할 수 있습니다. 작업 공간 전체를 이름 있는 레이아웃으로 저장해 두고 언제든 다시 열 수 있습니다.',
      tryThis: [
        '한 차트 위로 마우스를 움직이면 다른 차트에도 같은 시간이 표시됩니다',
        '동기화 바에서 ‘시간 단위’를 켠 다음, 한 차트의 시간 단위를 바꿔 보세요',
        '바에서 차트 네 개를 고르세요. ‘종목’을 동기화하면 새 차트가 활성 차트의 종목으로 열립니다',
        '레이아웃 ▾ → 다른 이름으로 저장…, 무언가 바꾼 뒤 레이아웃을 다시 열어 보세요(Ctrl+S로 저장)',
      ],
    },
    navigation: {
      title: '기간과 레이아웃',
      stat: '1D … 전체',
      blurb:
        '원하는 기간이나 날짜로 이동하고, 가격 눈금을 뒤집고, 자주 쓰는 시간 단위를 고정하고, 같은 지표를 여러 번 추가하세요. 저장된 레이아웃에서 이 모든 것을 그대로 되찾을 수 있습니다.',
      tryThis: [
        '차트 아래의 1M, 3M, 6M을 클릭하세요. Alt+G는 날짜로 이동합니다',
        'Alt+I는 가격 눈금을 위아래로 뒤집습니다. 로그 눈금은 설정에 있습니다',
        '설정 → 시간대에서 뉴욕이나 도쿄를 고르세요. 축, 일 구분선, YTD가 서머타임까지 반영해 따라 바뀝니다',
        '설정 → 눈금 → 왼쪽 가격 눈금. EMA의 스타일 탭에서 EMA를 그 눈금으로 옮길 수 있습니다',
        '시간 단위 버튼 옆 ▾ 메뉴에서 시간 단위에 별표를 표시하세요',
        '왼쪽 도구 모음의 ↻ 버튼을 켜면 선을 연달아 여러 개 그릴 수 있습니다. Ctrl+C / Ctrl+V로 복사합니다',
      ],
    },
    history: {
      title: '과거로 스크롤',
      stat: '페이지 단위 과거 데이터',
      blurb:
        '가장 오래된 봉 쪽으로 드래그하면 이전 봉을 한 페이지씩 불러오며, 화면에 보이는 부분은 그대로 유지됩니다. 불러온 봉이 모두 들어올 때까지 축소해 보세요. 봉당 1픽셀 미만이 되면 캔들이 픽셀 열마다 합쳐져 수천 개의 봉도 알아보기 쉽게 유지됩니다.',
      tryThis: [
        '차트를 오른쪽으로 드래그하세요. 왼쪽의 알약 모양 표시가 이전 봉을 불러오는 중임을 알려 줍니다',
        '스크롤해 축소하세요. 수백 개 봉을 넘어 봉당 4분의 1픽셀까지 줄어듭니다',
        '차트 아래의 ‘전체’를 클릭하면 지금까지 불러온 모든 봉이 화면에 맞춰집니다',
        '▾ 시간 단위 메뉴에 7 또는 90을 입력하세요. Binance에는 둘 다 없으므로 차트가 1m, 30m 봉으로 직접 만듭니다',
      ],
    },
    replay: {
      title: '바 리플레이',
      stat: '스크러버',
      blurb:
        '과거를 봉 하나씩 넘기며 결과를 미리 알지 못한 채 차트 읽기를 연습하세요. 리플레이하는 동안 실시간 데이터는 따로 보관되고, 가격 눈금은 매 단계에 맞춰집니다.',
      tryThis: [
        '재생을 누르거나 Shift+→ / Shift+←로 한 봉씩 이동하세요',
        '이미 드러난 봉을 클릭하면 커서가 그 봉으로 이동합니다',
        '‘실시간으로 돌아가기’를 누르면 실시간 시리즈로 돌아갑니다',
        '리플레이 바의 ‘스텝’에서 더 작은 단위(15m)를 고르면 봉이 하나씩 만들어지는 모습을 볼 수 있습니다',
        '매수·매도 표시와 거래는 리플레이가 그곳에 닿을 때에만 나타납니다',
      ],
    },
    marks: {
      title: '차트 위의 뉴스와 이벤트',
      stat: '마크',
      blurb:
        '뉴스, 실적 발표일, 배당, 액면분할을 그 시각을 포함하는 봉 위치에, 가격 창 아래쪽의 작은 배지로 표시합니다. 위젯은 뉴스 소스에서 종목의 뉴스 제목을 올리고, 직접 만든 마크는 chart.setMarks로 설정합니다.',
      tryThis: [
        '배지에 포인터를 올려 내용을 읽어 보세요',
        '숫자가 있는 배지를 클릭: 묶인 뉴스가 최신순으로 나옵니다',
        '축소: 겹치게 될 배지는 하나로 묶입니다',
        '종목 정보 패널(종목 옆 ⓘ)을 열면 같은 뉴스가 목록으로 나옵니다',
      ],
    },
    compare: {
      title: '비교, 스프레드, 비율',
      stat: '종목',
      blurb:
        'BTC 옆에 ETH를 별도 가격 눈금으로, BTC ÷ ETH를 패널에 표시합니다. 다른 종목은 시간 기준으로 차트에 맞춰지고, 스프레드나 비율에는 다른 지표처럼 범례, 값 라벨, 알림이 붙습니다. 화면에 보이는 최고가와 최저가도 표시됩니다.',
      tryThis: [
        '개체 트리를 열고 ‘비교’ 옆의 +를 누르세요. 종목을 고른 다음 표시 방식을 고릅니다',
        '비율 패널을 오른쪽 클릭하면 퍼센트 눈금을 선택할 수 있습니다',
        '차트를 오른쪽 클릭하세요. ‘데이터 내보내기 (CSV)’는 모든 지표 선도 함께 내보냅니다',
        '시간 단위를 바꾸면 다른 종목의 봉을 다시 불러옵니다',
      ],
    },
    bonds: {
      title: '32분의 1 단위 채권',
      stat: '형식',
      blurb:
        '32분의 1과 그 절반 단위로 호가되는 채권(110’165는 110과 32분의 16½)을 고가-저가 봉으로 표시합니다. 축, 십자선, 범례, 주문, 그림까지 차트의 모든 가격이 같은 방식으로 표시되고, 축 눈금은 정확히 분수 단위에 놓입니다.',
      tryThis: [
        '마우스를 올려 보세요. 십자선과 범례가 32분의 1 단위로 표시됩니다',
        '설정 → 표시 → ‘시간외 거래’를 끄면 정규 거래 시간만 볼 수 있습니다',
        '렌코나 카기로 바꾸고 설정에서 박스 크기나 반전 폭을 지정하세요',
        '수평선을 그려 보세요. 라벨도 32분의 1 단위로 표시됩니다',
      ],
    },
    vnmarket: {
      title: '베트남 시장',
      stat: 'HOSE · VN30F',
      blurb:
        'HOSE와 VN30 선물을 거래소가 운영하는 그대로 보여 줍니다. 가격대별 10, 50, 100동 호가 단위, 그날의 상한가·하한가·기준가, 100주 매매 단위, 베트남 시간 기준 거래 세션, 시세판 색상까지 담았습니다.',
      tryThis: [
        '차트를 오른쪽 클릭하세요. 제시되는 가격은 모두 호가 단위에 맞습니다(HPG는 50동)',
        '계좌 패널에서 새 주문을 여세요. 수량은 100주에서 시작하고, 상한가를 넘는 가격은 거부됩니다',
        'FPT(100동 단위)나 VN30F 계약(8:45 개장)으로 바꿔 보세요',
        '보라색, 청록색, 노란색 선이 상한가, 하한가, 기준가입니다',
        '도구 모음의 HPG를 누르면 검색에 종목마다 이름, 종류, 거래소, 로고가 함께 나옵니다. 워런트만, 또는 HNX만 남겨 보세요',
      ],
    },
    priceboard: {
      title: 'HTS 지표',
      stat: '64개 패턴',
      blurb:
        '캔들 패턴을 패턴이 끝나는 봉 위에 이름과 함께 표시합니다: 장악형, 망치형, 별형, 적삼병, 흑삼병 등 모두 64개이며, 반전 패턴은 뒤집을 추세가 있을 때만 셉니다. 차트 아래에는 아시아 HTS에서 익숙한 심리도와 VR.',
      tryThis: [
        '확대하면 화살표마다 패턴의 짧은 이름이 붙습니다',
        '패턴 지표 설정에서 도지와 팽이형도 표시할 수 있습니다',
        'HPG나 VN30F 계약으로 바꿔 보세요',
      ],
    },
    subcent: {
      title: '30개 언어, 1센트 미만 가격',
      stat: 'i18n',
      blurb:
        '메뉴, 설정, 그리기 도구, 대화 상자까지 위젯 전체가 30개 언어로 제공되고 아랍어, 히브리어, 페르시아어는 오른쪽에서 왼쪽으로 표시되며, 숫자는 각 언어의 형식을 따릅니다. PEPE는 0.000004 안팎에서 거래됩니다. 모든 라벨이 가격 눈금의 정밀도를 따르고, 축은 값에 맞춰 넓어집니다.',
      tryThis: [
        '차트 위에서 언어를 고르세요: 日本語, 한국어, 简体中文, Deutsch…',
        'Ctrl+P를 누르면 입력하는 대로 모든 Binance 종목을 이름과 함께 검색합니다',
        '설정이나 그리기 도구를 열어 번역된 모습을 확인하세요',
        '마우스를 올려 보세요. 십자선 라벨이 해당 언어의 숫자 형식으로 전체 정밀도를 유지합니다',
      ],
    },
    looks: {
      title: '나만의 외관',
      stat: '프리셋 3개',
      blurb:
        '위젯의 모양과 크기는 토큰으로 정해집니다. 모서리, 컨트롤 높이, 글꼴, 테두리, 그림자, 선택된 버튼의 표시 방식, 가장자리에 붙는 바와 떠 있는 바까지. Studio, Terminal, Capsule 중 하나에서 시작해 원하는 부분만 바꾸세요. 차트의 가격 라벨도 같은 모서리를 따릅니다.',
      tryThis: [
        '차트 위에서 외관을 바꿔 보세요. 그 자리에서 바뀌며 아무것도 다시 만들지 않습니다',
        '각 외관에서 설정, 메뉴, 그리기 도구를 열어 보세요',
        'Capsule은 도구 모음과 그리기 도구를 섬처럼 띄우고, 가격 라벨을 알약 모양으로 그립니다',
        'Terminal은 촘촘하고 각진 모양입니다. 라벨은 대문자로 표시되고, 선택한 시간 단위 아래에 밑줄이 그어집니다',
      ],
    },
    overrides: {
      title: '스타일 오버라이드',
      stat: '키 122개',
      blurb:
        '차트 모양의 어떤 부분이든 테마와 따로 키로 정합니다: 방향별 격자, 크로스헤어, 축, 패널, 범례, 최근 가격, 거래량, 차트 유형별 색. 여기서는 세로 격자를 끄고, 가로 격자를 점선으로, 크로스헤어를 실선으로 했으며, MACD 의 시그널 선은 자체 구분선이 있는 패널에서 점선입니다.',
      tryThis: [
        '차트 유형을 바꿔 보세요: 바와 하이킨아시는 자체 색이 없으면 캔들 색을 씁니다',
        '사이트 테마를 바꿔 보세요: 오버라이드하지 않은 부분은 테마를 따릅니다',
        '설정을 열어 보세요: 스타일 탭은 지금 보는 차트 유형의 색까지 모든 키를 설정하고, 거래 탭은 주문·표시·영역의 색을 설정합니다. 고르기 전에는 자동입니다',
      ],
    },
    parts: {
      title: '위젯의 부품은 당신이 정합니다',
      stat: '스위치 114개',
      blurb:
        '위젯의 모든 부분에 스위치가 있어 끄기 전까지는 켜져 있고 실행 중에도 바꿀 수 있습니다. 기능 전체(알림, 설정, 단축키)일 수도, 한 자리(툴바 버튼 하나, 메뉴 항목 하나, 그리기 도구 묶음 하나)일 수도 있습니다. 직접 만든 버튼, 메뉴, 상태 항목은 위젯의 바 안에 들어갑니다. 여기서는 리플레이, 그리기 도구 두 묶음, 데이터 다운로드를 끄고 툴바에 스위치 메뉴를 더했습니다.',
      tryThis: [
        '툴바의 “features”를 열고 부품을 껐다 켜 보세요',
        '그리기 바 아래쪽 눈 버튼은 툴바와 상태 바를 숨기고, 다시 누르면 돌아옵니다 (Alt+X)',
        '그림을 오른쪽 클릭하세요: 마지막 항목은 페이지가 직접 넣은 것입니다',
      ],
    },
    markets: {
      title: '관심 종목과 시장',
      stat: '실시간 시세',
      blurb:
        '피드의 실시간 시세가 붙은 종목 목록, 종목의 가격과 시장 상태, 당일 수치를 보여 주는 패널, 그리고 체결 100건마다 봉 하나를 그리는 틱 차트.',
      tryThis: [
        '관심 종목 메뉴를 열어 Memes로 전환하고, 나만의 목록을 만들어 이름을 바꿔 보세요',
        '+로 종목을 추가하고, 행을 드래그해 순서를 바꾸거나, 행에서 Delete 키를 누르세요',
        '차트에서 100T를 입력해 체결 100건마다 봉 하나를 그린 뒤, 1m을 입력해 돌아오세요',
        '차트에 마우스를 올려 아래쪽에 나타나는 확대/축소와 스크롤 버튼을 확인하세요',
      ],
    },
    bigdata: {
      title: '봉 200,000개',
      stat: '성능',
      blurb:
        '1분봉 20만 개에 지표 4개. 렌더링은 보이는 봉만 처리하며, 더 큰 시간 단위는 로컬에서 리샘플링합니다. 리샘플링이 몇 프레임 이상 걸리면 로딩 가림막 뒤에서 진행됩니다.',
      tryThis: [
        '차트 위에서 Canvas 2D와 WebGL을 전환: 전환할 때마다 짧은 이동을 측정',
        'WebGL을 켠 채 차트 유형을 기준선, 카기, 포인트 앤 피겨로 바꿔 보세요. 이들도 GPU로 그려집니다',
        '1H, 4H로 바꿨다가 다시 1m으로 돌아오세요 — 차트 아래에 소요 시간이 표시됩니다',
        '끝까지 축소한 뒤 이동해 보세요. 프레임 비용이 일정하게 유지됩니다',
        '지표를 하나 더 추가하고 전환 시간을 지켜보세요',
      ],
    },
    heatmap: {
      title: '유동성 히트맵',
      stat: '240 × 80 셀',
      blurb:
        '호가창 스냅샷 240개, 각 80개 가격대를 캔들 뒤의 히트맵으로 그립니다. 대기 물량이 가격대별로 밝아지고, 매수는 초록, 매도는 빨강이며, 오래 머무는 호가 벽이 눈에 띕니다. WebGL에서는 19,200개 셀을 GPU가 캔들 아래에 그립니다.',
      tryThis: [
        '차트 위에서 Canvas 2D와 WebGL을 전환: 전환할 때마다 짧은 이동을 측정',
        '밝은 가로줄을 찾아보세요: 한 가격에 오래 머무는 물량 벽입니다',
        '벽 하나를 확대한 뒤 좌우로 이동해 보세요: 셀이 캔들과 함께 움직입니다',
      ],
    },
    orderflow: {
      title: '오더 플로',
      stat: '풋프린트 + 체결 내역',
      blurb:
        '피드의 모든 체결을, 어느 쪽이 가져갔는지와 함께 보여 줍니다. 풋프린트 차트는 각 봉 옆에, 그 안의 가격마다 매도 측이 매수호가에서 가져간 수량과 매수 측이 매도호가에서 가져간 수량을 쓰고, 한쪽이 다른 쪽을 압도한 행을 표시하며, 봉마다 합계를 그 아래에 씁니다. 매수에서 매도를 뺀 값과 둘을 더한 값입니다. 그 옆의 체결 내역은 체결이 일어나는 대로, 최신 체결을 맨 위에, 가져간 쪽의 색으로 나열합니다.',
      tryThis: [
        '체결이 들어올 때마다 최신 봉이 한 행씩 채워지고 그 아래 합계가 바뀌는 것을 지켜보세요',
        '체결 내역 머리글의 메뉴를 열어 매수 또는 매도만 나열하거나, 동시에 일어난 체결을 한 행으로 묶어 보세요',
        '체결 내역에 최소 수량을 입력해 큰 체결만 남긴 다음 차트를 축소해 보세요. 행은 막대가 되고 합계는 남습니다',
      ],
    },
    switching: {
      title: '느린 네트워크에서의 전환',
      stat: '+1.2 s 지연',
      blurb:
        '여기서는 모든 과거 데이터 요청이 1.2 s 지연됩니다. 이전 차트는 화면에 그대로 남고, 전환이 200 ms보다 오래 걸릴 때만 가림막이 덮입니다. 빠르게 연달아 클릭해도 오래된 응답이 이기는 일은 없습니다.',
      tryThis: [
        '여러 종목을 빠르게 클릭하세요 — 마지막 종목만 표시됩니다',
        '시간 단위를 바꾸고 가림막이 나타났다 사라지는 것을 지켜보세요',
        '지표 장면과 비교해 보세요. 빠른 전환에서는 깜빡임이 없습니다',
      ],
    },
  },

  gallery: {
    eyebrow: '차트 유형',
    title: '모든 차트 유형을 페이지에서 실시간으로',
    subtitleHtml:
      '각 타일은 이미지가 아니라 실제 <code>Chart</code> 인스턴스입니다. 드래그해 이동하고, 스크롤해 확대/축소하고, 마우스를 올려 십자선을 확인하세요. 모든 타일이 각자 반응합니다.',
    tiles: {
      candlestick: { name: '캔들스틱', tag: 'OHLC' },
      heikinAshi: { name: '하이킨아시', tag: '추세' },
      area: { name: '영역', tag: '종가' },
      baseline: { name: '기준선', tag: '위 / 아래' },
      bar: { name: 'OHLC 바', tag: '클래식' },
      stepLine: { name: '계단선', tag: '불연속' },
    },
  },

  finance: {
    eyebrow: '금융 차트',
    title: '캔들스틱 그 너머',
    subtitle: '포트폴리오와 KPI를 위한 스파크라인, 자산 곡선, 호가 깊이, 섹터 맵, 워터폴, 게이지, 막대, 도넛, 산점도, 히스토그램, 캘린더, 상관 행렬.',
    portfolio: '포트폴리오 성과',
    depth: '호가 깊이',
    heatmap: '암호화폐 시장 히트맵',
    pnl: '손익 기여도',
    fearGreed: '공포·탐욕 지수',
    flows: '외국인 순매수, 10억 동',
    flowSeries: '순매수',
    allocation: '포트폴리오 배분',
    allocationTotal: '합계',
    assets: { stocks: '주식', bonds: '채권', cash: '현금', gold: '금' },
    riskReturn: '은행: 리스크와 수익률',
    banks: '은행',
    volatility: '변동성',
    yearReturn: '1년 수익률',
    returns: '일별 수익률',
    mean: '평균',
    var: 'VaR 95%',
    calendar: '거래일별 등락',
    sectorMap: '섹터별 시장 지도',
    sectors: { banks: '은행', realEstate: '부동산', steel: '철강', retail: '소매', energy: '에너지', tech: '기술' },
    correlation: '은행주: 일간 수익률 상관관계',
    counterClock: '역시계곡선: 가격과 거래량, 25일 평균',
    avgVolume: '거래량, 평균',
    avgPrice: '가격, 평균',
    payoff: '아이언 콘도르: 만기 손익',
    smile: '행사가별 내재변동성',
    weekdayReturns: '요일별 일간 수익률',
    scorecard: '전략과 벤치마크 비교',
    strategy: '전략',
    benchmark: '벤치마크',
    allocationRings: '자산군과 섹터별 배분',
    allocationOverTime: '연간 배분 추이',
    volSurface: '행사가와 만기별 내재변동성',
    strike: '행사가',
    expiry: '만기',
    depthOverTime: '시간에 따른 호가 깊이',
    quarterReturns: '분기·자산군별 수익률',
    turnHint: '차트를 드래그하면 돌아가고, 더블 클릭하면 처음 시점으로 돌아갑니다.',
    exportLabel: '포트폴리오 차트 저장',
    print: '인쇄',
    reportPdf: '모든 차트를 PDF 하나로',
    waterfall: {
      start: '시작',
      btcLong: 'BTC 롱',
      ethShort: 'ETH 숏',
      solLong: 'SOL 롱',
      fees: '수수료',
      end: '종료',
    },
    zones: {
      extremeFear: '극단적 공포',
      fear: '공포',
      neutral: '중립',
      greed: '탐욕',
      extremeGreed: '극단적 탐욕',
    },
  },

  engage: {
    click: '클릭하면 차트를 조작할 수 있습니다',
    tap: '탭하면 차트를 조작할 수 있습니다',
  },

  terminal: {
    symbol: '종목',
    timeframe: '시간 단위',
    chartType: '차트 유형',
    types: {
      candlestick: '캔들',
      heikinAshi: '하이킨아시',
      area: '영역',
      bar: '바',
      baseline: '기준선',
    },
    unavailable: '실시간 피드를 사용할 수 없습니다: {error}',
    drawnWith: '{renderer}로 그림',
    live: '실시간',
    offline: '오프라인',
    connecting: '연결 중',
    hints: [
      ['드래그', '이동'],
      ['클릭 + 스크롤', '확대/축소'],
      ['축 드래그', '눈금 조절'],
    ],
  },

  copy: {
    copy: '복사',
    copied: '복사됨',
    copiedAnnouncement: '클립보드에 복사했습니다',
    copyLabel: '{label} 복사',
    copyCode: '코드 복사',
    codeSample: '코드 예시',
    packageManager: '패키지 관리자',
    copyInstall: '설치 명령 복사',
  },

  examples: {
    metaTitle: '예제 · TradeCanvas',
    description: 'vanilla JS, React, Vue, Svelte, ChartWidget, 금융 대시보드를 위한 라이브 StackBlitz 예제.',
    eyebrow: '예제 · StackBlitz',
    title: '예제',
    subtitleHtml:
      '클릭 한 번으로 포크할 수 있는 라이브 샌드박스입니다. 각 예제는 최신 2.x 패키지가 연결된 상태로 StackBlitz에서 열립니다. 설치 없이 기능을 체험하려면 홈페이지의 <a href="{lab}">기능 랩</a>을 이용하세요.',
    open: 'StackBlitz에서 {title} 열기',
    items: {
      vanilla: {
        title: 'Vanilla JS',
        blurb: '헤드리스 Chart: Binance 실시간 스트림, Bollinger + RSI, 직접 만든 UI 위의 그리기 도구.',
      },
      widget: {
        title: 'ChartWidget',
        blurb: '호출 한 번으로 완전한 트레이딩 UI: 도구 모음, 76개 그리기 도구, 관심 종목, 트레이딩, 리플레이, 30개 언어.',
      },
      react: {
        title: 'React',
        blurb: '@tradecanvas/react — 반응형 props, 타입 지원, ref로 접근하는 내부 Chart.',
      },
      vue: {
        title: 'Vue 3',
        blurb: '@tradecanvas/vue — script setup, 반응형 props, @ready로 받는 Chart.',
      },
      svelte: {
        title: 'Svelte 5',
        blurb: '@tradecanvas/svelte — runes, 반응형 props, bind:chart.',
      },
      finance: {
        title: '금융 대시보드',
        blurb: '스파크라인, 게이지, 히트맵, 호가 깊이, 자산 곡선 렌더러를 한 레이아웃에.',
      },
    },
  },

  playground: {
    metaTitle: '플레이그라운드 · TradeCanvas',
    description: 'StackBlitz에서 인터랙티브 TradeCanvas 샌드박스를 포크해 바로 코딩을 시작하세요.',
    eyebrow: '플레이그라운드 · StackBlitz',
    title: '플레이그라운드',
    subtitle: 'ChartWidget이 Binance 실시간 데이터에 이미 연결되어 있는, StackBlitz의 편집 가능한 샌드박스입니다.',
    launch: '플레이그라운드 실행',
    more: '더 많은 예제',
    insideTitle: '포함된 내용',
    insideHtml:
      '<code>src/main.ts</code> 파일 하나로 이루어진 최소한의 Vite + TypeScript 프로젝트로, <code>ChartWidget</code>을 마운트하고 <code>BinanceAdapter</code>를 연결합니다.',
  },

  changelog: {
    metaTitle: '변경 내역 — TradeCanvas',
    description: '모든 TradeCanvas 버전의 릴리스 노트.',
    englishOnly: '릴리스 노트는 영어로 작성되어 있습니다.',
  },

  audit: {
    metaTitle: '시스템 점검 — TradeCanvas',
    description:
      'TradeCanvas가 무엇을 얼마나 빠르게 하는지: 영역별 모든 기능, 내장 그래픽에서의 프레임 시간, 데이터 경로, 다운로드 크기, 테스트 방식, 그리고 알려진 한계.',
    eyebrow: '시스템 점검',
    title: '무엇을 하는지, 그리고 얼마나 빠른지.',
    ledeHtml:
      '이 페이지의 모든 내용은 <code>@tradecanvas/chart</code> {version}에 포함되어 있습니다. 프레임 시간은 내장 그래픽(Intel UHD)을 쓰는 노트북의 Chrome에서 측정했습니다. 저장소에서 <code>node scripts/bench-render.mjs</code>를 실행하면 같은 장면을 여러분의 기기에서 돌려 볼 수 있습니다.',
    numbersTitle: '숫자로 보기',
    numbers: [
      '차트 유형',
      '내장 지표',
      '그리기 도구',
      '위젯 언어',
      '스타일 키',
      '위젯 기능 스위치',
      '서드파티 런타임 의존성',
      '단위 테스트',
    ],

    perfTitle: '프레임 시간',
    perfLede: '이동하는 동안 한 프레임을 그리는 데 걸리는 시간. 16.7 ms면 초당 60프레임입니다.',
    perfChart: '차트',
    perfRatio: '픽셀 비율',
    perf: [
      '1600×900, 캔들 500개 + 지표 4개',
      '1600×900, 200,000개 봉 전체 보기 + 지표 4개',
      '1600×900, 1,000,000개 봉 전체 보기 + 지표 4개',
      '1600×900, 호가 히트맵, 스냅샷 240개 × 80단계',
      '차트 6개, 각각 캔들 500개와 지표 2개',
      '2560×1400, 캔들 2,000개 + 지표 4개',
      '2560×1400, 캔들 2,000개 + 지표 4개',
      '2560×1400, 캔들 2,000개 + 지표 4개',
    ],
    perfNoteHtml:
      '기본값은 Canvas 2D입니다. <code>renderer: \'webgl\'</code>(또는 <code>\'auto\'</code>)로 하면 플롯 영역을 WebGL 2로 그리고, WebGL 2가 없거나 컨텍스트를 잃으면 Canvas 2D로 돌아갑니다.',

    dataTitle: '데이터 경로',
    data: [
      '100,000개 봉에 볼린저 밴드, EMA, RSI, MACD를 얹은 상태의 실시간 틱 하나',
      '같은 네 지표를 100,000개 봉에서 전체 재계산',
      '화면에 보이는 1,000,000개 점의 라인을 한 프레임용으로 다운샘플링',
      '호버 시 다시 그리기(십자선, 범례)',
      '종목이나 시간 단위를 바꿀 때 로딩 표시가 나타나기까지',
    ],

    sizeTitle: '다운로드 크기',
    sizeLede: '가져오는 모든 것을 포함해, 압축(minify)과 gzip을 거친 크기.',
    size: ['Chart, 헤드리스 API', 'ChartWidget, 전체 UI', 'WebGL 렌더러, 처음 사용할 때 로드'],

    qualityTitle: '검증 방법',
    quality: [
      '일곱 개 패키지에 걸친 3,000개가 넘는 단위 테스트가 풀 리퀘스트마다 CI에서 실행됩니다.',
      'WebGL 렌더러는 캔들을 Canvas 2D와 같은 장치 픽셀에 그립니다. 선과 채우기는 안티앨리어싱된 가장자리의 몇몇 픽셀에서만 다릅니다.',
      'WebGL 렌더러는 Chromium, Firefox, WebKit에서 확인했습니다. WebGL 2가 없거나 컨텍스트를 잃어도 차트는 Canvas 2D로 계속 그립니다.',
      '문서와 에이전트 스킬의 코드 예제는 실제 API에 대해 타입 검사를 거칩니다.',
      '차트는 스크린 리더로 읽을 수 있고 키보드로 조작할 수 있습니다. 위젯은 아랍어, 히브리어, 페르시아어에서 오른쪽에서 왼쪽으로 표시됩니다.',
    ],

    catalogTitle: '기능',
    catalogLede: '영역으로 거르거나, 이름이나 API로 검색하세요.',
    search: '기능 검색',
    searchPlaceholder: 'replay, webgl, 알림…',
    all: '전체',
    count: '{total}개 중 {shown}개',
    colCapability: '기능',
    colArea: '영역',
    colDetail: '세부 내용과 API',
    areas: {
      chartTypes: '차트 유형',
      rendering: '렌더링',
      indicators: '지표',
      drawings: '그리기 도구',
      scales: '눈금과 시간',
      data: '데이터와 실시간',
      trading: '트레이딩',
      alerts: '알림과 리플레이',
      workspace: '작업 공간',
      customization: '사용자 지정',
      access: '언어와 접근성',
      developers: '개발자',
    },
    catalog: {
      chartTypes: [
        { name: '캔들, OHLC 바, 라인, 영역, 기준선, 하이킨아시, 속이 빈 캔들', detail: 'candlestick, bar, line, area, baseline, heikinAshi, hollowCandle' },
        { name: '렌코, 라인 브레이크, 카기, 포인트 앤 피겨, 레인지 바', detail: '박스 크기 또는 ATR, 돌파할 선 수, 퍼센트나 가격 단위의 반전 폭, 봉당 범위' },
        { name: '거래량 캔들, 이퀴볼륨, HLC 영역, 계단선, 마커가 있는 라인, 고가-저가', detail: '모두 18가지 차트 유형' },
        { name: '메인 시리즈 숨기기', detail: '지표와 그림만 남김' },
        { name: '대시보드용 차트', detail: '막대(묶음, 누적, 가로), 도넛과 파이, 산점도와 버블, 히스토그램, 캘린더, 상관 행렬, 섹터 맵, 역시계곡선, 스파크라인, 게이지, 히트맵과 트리맵, 워터폴, 호가 깊이, 자산 곡선' },
      ],
      rendering: [
        { name: 'Canvas 2D 또는 WebGL 2', detail: "renderer: 'canvas' | 'webgl' | 'auto', setRenderer, rendererChange 이벤트" },
        { name: '축소 시 픽셀 열마다 한 구간', detail: '봉당 1픽셀 미만일 때의 지표 선, 밴드, 히스토그램' },
        { name: '봉 100만 개도 부드럽게 이동', detail: '지표 4개, 픽셀 비율 2에서' },
        { name: 'GPU로 그리는 호가 히트맵, 거래량 프로파일, 마켓 프로파일', detail: 'pushDepthSnapshot(book, time)' },
        { name: '한 페이지에 여러 WebGL 차트', detail: '최대 8개(setMaxWebGLCharts). 나머지는 Canvas 2D로 그리고, 컨텍스트가 돌아오면 WebGL로 복귀' },
        { name: '어떤 화면 배율에서도 선명하게', detail: '100%, 125%, 200%에서 캔들, 거래량, 그림을 기기 픽셀에 맞춤' },
        { name: '서드파티 런타임 의존성 없음', detail: '따로 설치하거나 점검할 것이 없음' },
      ],
      indicators: [
        { name: '내장 지표 138개', detail: '여섯 종류의 피벗 포인트, MA Cross, 다른 종목과의 상관관계' },
        { name: '가격 소스', detail: 'open, high, low, hl2, hlc3, ohlc4, hlcc4' },
        { name: '지표 위의 지표', detail: '예: RSI의 이동평균, 틱마다 갱신' },
        { name: '한 패널에 여러 지표, 패널 간 이동', detail: 'moveIndicatorToPane' },
        { name: '같은 지표를 여러 개', detail: 'EMA 20과 EMA 50을 나란히' },
        { name: '레벨과 기준값', detail: 'RSI 30/70, CCI ±100, 레이아웃과 함께 저장' },
        { name: '축 위의 마지막 값', detail: '가격 축과 각 패널의 축에, 선과 같은 색으로' },
        { name: '패널 접기, 최대화, 순서 변경', detail: '레이아웃과 함께 저장' },
        { name: '지표 템플릿', detail: '입력값, 스타일, 레벨, 패널을 함께 저장하고 적용' },
        { name: '선마다 스타일과 표시 여부', detail: '숨긴 선은 눈금을 늘리지 않음. setIndicatorDefaults' },
        { name: '거래량 델타와 CVD', detail: '봉에서 추정' },
        { name: '지표 값 내보내기', detail: 'CSV 또는 JSON, 선마다 한 열' },
        { name: '실시간 틱의 증분 갱신', detail: 'update()는 형성 중인 봉만 다시 계산' },
      ],
      drawings: [
        { name: '그리기 도구 76개', detail: '선, 채널, 피보나치, 갠, 피치포크, 엘리어트 파동, 패턴, 사이클, 프로젝션' },
        { name: '도구마다의 설정', detail: '스타일, 속성, 시장 가격 단위에 맞춘 좌표' },
        { name: '롱 포지션과 숏 포지션', detail: '손익비, 위험 비율이나 금액으로 수량 계산' },
        { name: '그림에 거는 알림', detail: '그린 그대로의 추세선이나 채널을 가격이 넘을 때, 로그 눈금 포함' },
        { name: '순서, 그룹, 템플릿', detail: '앞으로 가져오기, 뒤로 보내기, 그룹, 잠금, 숨기기' },
        { name: '메모, 말풍선, 화살표, 깃발, 브러시, 경로, 곡선', detail: '자유 그리기와 여러 점 그리기' },
        { name: '앵커 VWAP과 고정 범위 거래량 프로파일', detail: '차트의 봉을 읽어 계산' },
        { name: '지우개, 확대 상자, 강한 자석, 키보드 단축키', detail: 'Alt+T, Alt+H, Alt+J, Alt+V, Alt+C, Alt+F' },
      ],
      scales: [
        { name: '날짜로 이동, 1D부터 All까지의 범위', detail: '축소 한도 없음' },
        { name: '서머타임을 반영한 IANA 시간대', detail: '또는 거래소 고유의 시간대' },
        { name: '모든 시간 단위와 틱 봉', detail: '7m, 90m, 2d는 피드가 제공하는 데이터로, 100T는 체결 내역으로 생성' },
        { name: '왼쪽과 오른쪽 눈금, 패널별 로그·반전·퍼센트', detail: '왼쪽 눈금은 오버레이용이나 가격 눈금의 복사본으로' },
        { name: '종목 비교, 스프레드와 비율', detail: '별도 눈금이나 패널에서 시간을 맞춰 표시' },
        { name: '시간외 거래', detail: '종목의 거래 시간에 따라' },
        { name: '가격과 시간 형식', detail: 'priceFormat은 함수로도, 1/32 같은 분수로도. timeFormatter' },
        { name: '종목의 소수 자릿수와 호가 단위에 맞춘 눈금', detail: 'pricePrecision, minTick: 10 단위로 움직이는 주식에 21,705가 표시되지 않음' },
        { name: '고가·저가 선, 매수·매도 호가', detail: '매수·매도 호가는 피드의 틱에서' },
        { name: '차트 위 이벤트 표시', detail: 'signalMarkerHover, signalMarkerClick' },
      ],
      data: [
        { name: '바로 쓰는 피드와 직접 만든 피드', detail: 'Binance, Bybit, Coinbase, Kraken, mock. WebSocketAdapter, PollingAdapter' },
        { name: '왼쪽으로 스크롤하면 이전 기록 로드', detail: 'fetchHistoryBefore' },
        { name: '세부 정보가 있는 종목 검색', detail: 'searchSymbols, resolveSymbol: 소수 자릿수, 호가 단위, 거래 시간, 시간대' },
        { name: '연결 후에 알게 되는 종목 정보', detail: '어댑터의 symbolInfo 이벤트' },
        { name: '호가창 래더', detail: '가격별 매수·매도 잔량, 클릭해 주문' },
        { name: '관심 종목용 실시간 시세', detail: 'subscribeQuotes, setQuotes, getQuote' },
        { name: '뉴스와 시장 상태', detail: 'fetchNews, 개장이나 마감까지의 카운트다운' },
        { name: '거래소 규칙', detail: 'setMarket: 가격대별 호가 단위, 일일 상한가와 하한가, 매매 단위, 거래 세션, HOSE·HNX·UPCoM·VN30 선물' },
      ],
      trading: [
        { name: '차트 위의 주문과 포지션', detail: '드래그로 수정하고, 선에서 바로 취소·청산·반전' },
        { name: '체결 표시', detail: 'executionFill에 사유와 손익' },
        { name: '주문 티켓', detail: '수량, 유형, 손절과 익절, 유효 기간, 입력하는 동안 검사, 거래소의 호가 단위·상한가·하한가·매매 단위까지' },
        { name: '계좌 패널', detail: '실시간 손익이 있는 포지션, 미체결 주문, 체결 내역' },
        { name: '신호와 거래 구간', detail: 'markers.*, tradeZones.* 스타일 키' },
        { name: '백테스트와 리스크 지표', detail: '@tradecanvas/analytics: 수수료, 슬리피지, Sharpe, Sortino, Calmar, 낙폭' },
      ],
      alerts: [
        { name: '가격 수준을 넘어선 알림', detail: '선과 선의 교차, N개 봉 동안 N% 변동, 봉 마감 시, 만료 시간 지정' },
        { name: '더 촘촘한 단계의 봉 리플레이', detail: '큰 시간 단위를 작은 봉으로 리플레이' },
        { name: '리플레이 중 모의 거래', detail: '리플레이되는 가격으로 주문 체결' },
        { name: '차트 그리드 전체 리플레이', detail: '서로 보조를 맞춰 진행' },
        { name: '애플리케이션용 리플레이', detail: 'startTime, hideHistory, duration, 재생되며 드러나는 표시, replayComplete' },
      ],
      workspace: [
        { name: '동기화되는 위젯 그리드', detail: '최대 6개, 종목·시간 단위·십자선·시간·그림을 공유' },
        { name: '직접 정한 저장소에 이름 붙인 레이아웃', detail: '저장, 열기, 이름 바꾸기, 자동 저장. 서버에는 LayoutStorage' },
        { name: '모든 작업의 실행 취소와 다시 실행', detail: '그림, 지표, 설정, 차트 유형. recordUndo' },
        { name: '영역별 컨텍스트 메뉴', detail: '그림, 플롯, 패널, 가격 축, 시간 축' },
        { name: '관심 종목', detail: '여러 목록, 드래그로 순서 변경' },
        { name: '호스트 앱을 위한 이벤트', detail: 'symbolChange, timeframeChange, ordersChange, executionFill, styleChange 등' },
      ],
      customization: [
        { name: '위젯의 일곱 가지 외관', detail: 'Graphite, Modern, Print, Studio, Terminal, Capsule, Desk. ui와 setUI. --tcw-* CSS 변수' },
        { name: '키 단위로 정하는 차트의 모양', detail: '타입이 지정된 122개 키에 applyOverrides, 호스트 계층과 사용자 계층' },
        { name: '모든 키에 닿는 설정', detail: '보고 있는 차트 유형의 스타일 탭과 트레이딩 탭' },
        { name: '기능 스위치 114개', detail: 'features, setFeatures, isFeatureOn. 실행 중에도 변경' },
        { name: '위젯에 넣는 나만의 요소', detail: '도구 모음 버튼과 드롭다운, 사이드바 버튼, 상태 항목, 슬롯, 메뉴 항목' },
        { name: '나만의 단축키', detail: '키보드 배열에 맞춘 addHotkey' },
      ],
      access: [
        { name: '30개 언어를 지원하는 위젯', detail: '아랍어, 히브리어, 페르시아어는 오른쪽에서 왼쪽으로' },
        { name: '스크린 리더와 키보드', detail: '차트 요약, 봉을 하나씩 읽기, 키보드로 다루는 대화 상자' },
        { name: '문서는 6개 언어, 이 사이트는 14개 언어', detail: 'English, Tiếng Việt, 简体中文, 日本語, 한국어, Español' },
      ],
      developers: [
        { name: 'React, Vue, Svelte 컴포넌트', detail: '반응형 props: overrides, indicators, features' },
        { name: '플러그인', detail: '지표, 그리기 도구, 차트 유형, 오버레이. overlayScale과 getPriceStep으로 가격 단위에 맞춰 그리기' },
        { name: '코딩 에이전트를 위한 문서', detail: 'llms.txt, llms-full.txt, 에이전트 스킬' },
      ],
    },

    limitsTitle: '알려진 한계',
    limits: [
      'WebGL을 더 많은 기기에서 시험할 때까지 기본 렌더러는 Canvas 2D입니다. Safari와 5K 화면에서 WebGL의 프레임 속도는 아직 측정하지 않았습니다.',
      '2560×1400 차트에서 픽셀 비율이 2이면, 내장 그래픽에서는 브라우저의 합성만으로 약 23 ms가 걸려 WebGL 프레임이 평균 29 ms가 됩니다.',
      '틱 시간 단위는 피드가 돌려주는 최근 체결로 만들어지며, 그보다 오래된 틱 기록은 불러올 수 없습니다.',
      '거래량 델타와 CVD는 체결마다의 매수·매도 방향이 아니라 봉에서 추정합니다.',
      '한 페이지에서 동시에 WebGL로 그리는 차트는 최대 8개이며, 나머지는 Canvas 2D로 그립니다.',
    ],
  },

  business: {
    metaTitle: '기업 고객 — TradeCanvas',
    description:
      '상용 제품 속의 TradeCanvas: MIT 라이선스, 차트에 로고 없음, 가입 없음, 외부 전송 없음. IT 검토에서 묻는 내용과 근거, 그리고 첫 파트너 프로그램.',
    eyebrow: '기업 고객',
    title: '귀사의 브랜드를 단 트레이딩 차트.',
    lede: 'TradeCanvas는 MIT 라이선스입니다. 상용 제품에 넣고, 고치고, 직접 호스팅하세요. 고객에게는 귀사의 브랜드만 보이고, 데이터는 귀사의 서버에 머뭅니다.',
    ctaContact: '문의하기',
    ctaAudit: '시스템 점검 보기',

    freeTitle: '어떤 용도든 무료',
    free: [
      {
        title: '차트에 로고 없음',
        body: 'TradeCanvas는 차트나 위젯에 자신의 것을 아무것도 그리지 않습니다. MIT 라이선스가 요구하는 것은 라이선스 문구를 코드와 함께 두는 것뿐입니다.',
      },
      {
        title: '외부 전송 없음',
        body: '라이브러리에는 텔레메트리가 없습니다. 연결은 귀사가 시작한 데이터 어댑터를 통해서만 열립니다. 내장된 거래소 피드 중 하나이거나 직접 만든 것입니다.',
      },
      {
        title: '신청도 승인도 필요 없음',
        body: 'npm install 한 번이면 시스템 점검에 나온 모든 기능을 쓸 수 있습니다. 호가창 래더, 호가 깊이 차트, 히트맵도 포함됩니다.',
      },
      {
        title: '소스 코드 전체',
        body: '읽고, 고치고, 포크하세요. MIT는 귀사의 코드에 아무것도 요구하지 않습니다. 코드는 귀사의 것이며, 원한다면 비공개로 유지할 수 있습니다.',
      },
    ],

    reviewTitle: 'IT 검토 준비 완료',
    reviewLede: '보안 검토나 공급업체 검토에서 흔히 묻는 항목과, 각 답을 확인할 수 있는 곳입니다.',
    reviewHtml: [
      '서드파티 런타임 의존성 없음: 차트 패키지는 TradeCanvas 자체의 core와 commons에만 의존합니다.',
      '<code>eval</code>도 <code>new Function</code>도 쓰지 않으므로 <code>unsafe-eval</code> 없는 Content Security Policy에서 동작합니다.',
      "위젯은 <code>&lt;style&gt;</code> 요소 하나를 추가하고 입력란과 체크박스의 아이콘을 <code>data:</code> 이미지로 그리므로 해당 페이지에는 <code>style-src 'unsafe-inline'</code>과 <code>img-src data:</code>가 필요합니다. 헤드리스 <code>Chart</code>에는 둘 다 필요하지 않습니다.",
      '보안 문제는 비공개로 제보받으며 일주일 안에 답합니다.',
      '모든 풀 리퀘스트는 CI에서 빌드, 타입 검사, 테스트를 거칩니다. 단위 테스트는 3,000개가 넘습니다.',
      '릴리스는 개발자의 컴퓨터가 아니라 저장소에서 GitHub Actions로 배포됩니다.',
      'Chrome 80+, Firefox 80+, Safari 14+, Edge 80+.',
      '라이선스: MIT, 한 페이지.',
    ],
    source: '출처',

    dataTitle: '귀사의 데이터, 귀사의 서버',
    dataHtml:
      '차트는 넘겨받은 봉, 틱, 주문을 그릴 뿐입니다. 자체 백엔드는 <code>DataAdapter</code>로 연결하거나, URL과 히스토리 함수, 메시지 파서를 넘긴 <code>WebSocketAdapter</code>로 연결합니다. 주문은 귀사의 실행 어댑터를 통해 나갑니다. 방법은 Realtime 문서와 Trading 문서에 있습니다.',
    dataDocs: 'Realtime 문서',
    tradingDocs: 'Trading 문서',

    partnerTitle: '첫 파트너',
    partnerLede:
      'TradeCanvas를 고객에게 선보일 첫 증권사·브로커, 트레이딩 플랫폼, 핀테크 팀을 찾고 있습니다.',
    partnerGetTitle: '제공하는 것',
    partnerGet: [
      '데이터 피드와 주문 연동 지원',
      '겪으신 문제를 우선 해결',
      '다음에 만들 기능에 대한 의견 반영',
    ],
    partnerGiveTitle: '부탁드리는 것',
    partnerGive: ['개발하시는 동안의 피드백', '서비스 출시 후 사용 기업으로 이름을 밝혀도 된다는 허락'],
    partnerNote:
      '계약으로 응답 시간을 보장하는 유료 지원, 메이저 버전 장기 지원, 귀사를 위한 맞춤 모듈은 추후 제공됩니다. 지금 필요하시다면 알려 주세요.',

    contactTitle: '문의하기',
    contactLede: '어떤 회사인지, 무엇을 만들고 있는지, 어느 시장을 위한 것인지 알려 주세요.',
    contactPublic: '코드에 관한 질문은 GitHub 이슈에서 공개적으로 하시는 것이 가장 좋습니다.',

    faqTitle: '자주 묻는 질문',
    faq: [
      {
        q: 'TradeCanvas 이름이나 로고를 표시해야 하나요?',
        a: '아니요. 라이선스 문구를 코드와 함께 두기만 하면 되며, node_modules에는 이미 들어 있습니다. 화면에 표시할 것은 없습니다.',
      },
      {
        q: '우리 코드를 공개해야 하나요?',
        a: '아니요. MIT는 주변 코드에 아무런 조건도 두지 않습니다.',
      },
      {
        q: '라이선스가 갑자기 바뀔 수도 있나요?',
        a: '이미 릴리스된 모든 버전은 MIT이며 앞으로도 MIT입니다. 공개된 릴리스의 라이선스는 철회할 수 없습니다.',
      },
    ],
  },

  backtest: {
    title: '실시간 백테스트 — SMA(10/30) 교차',
    subtitle: '365일 합성 가격 데이터, 초기 자금 $10k, 수수료 0.05%, 슬리피지 0.03%.',
    play: '재생',
    pause: '일시정지',
    replay: '다시 재생',
    end: '끝으로',
    running: '백테스트 실행 중…',
    failed: '실패: {error}',
    bar: '봉 {index}/{total}',
    totalReturn: '총 수익률',
    maxDrawdown: '최대 낙폭',
    winRate: '승률',
    profitFactor: '수익 팩터',
    trades: '거래 수',
  },

  error: {
    notFound: '페이지를 찾을 수 없습니다',
    notFoundText: '이 페이지는 존재하지 않거나 이동되었습니다.',
    other: '문제가 발생했습니다',
    otherText: '페이지를 표시할 수 없습니다. 다시 시도하거나 홈에서 시작해 주세요.',
    home: '홈으로 돌아가기',
    docs: '문서 열기',
  },

  docs: {
    titleSuffix: 'TradeCanvas 문서',
    navLabel: '문서 탐색',
    groups: {
      start: '시작하기',
      chart: '차트',
      trading: '트레이딩',
    },
    pages: {
      'getting-started': '시작하기',
      frameworks: '프레임워크',
      embed: '임베드 위젯',
      migration: '2.0으로 마이그레이션',
      'migration-3': '3.0으로 마이그레이션',
      'from-tradingview': 'TradingView에서 옮겨오기',
      'how-it-works': '작동 방식',
      api: 'API 레퍼런스',
      styling: '스타일링',
      customization: '커스터마이징',
      'chart-types': '차트 유형',
      indicators: '지표',
      'drawing-tools': '그리기 도구',
      plugins: '플러그인',
      scripts: '스크립트',
      performance: '성능',
      trading: '트레이딩 오버레이',
      finance: '금융 차트',
      realtime: '실시간 및 리플레이',
      analytics: '분석',
    },
    notTranslated: '이 페이지는 아직 {language}로 번역되지 않아 영어로 표시됩니다.',
  },
};

export default ko;
