import type { SiteMessages } from '../messages';

const vi: SiteMessages = {
  meta: {
    title: 'TradeCanvas · Biểu đồ giao dịch Canvas cho web',
    description:
      'TradeCanvas là thư viện biểu đồ giao dịch cho web, vẽ bằng Canvas 2D hoặc WebGL: 25 loại biểu đồ, 138 chỉ báo, 76 công cụ vẽ, dữ liệu trực tiếp từ sàn, đặt lệnh ngay trên biểu đồ, phát lại và backtest, bằng 30 ngôn ngữ. Không phụ thuộc thư viện nào, giấy phép MIT.',
  },

  nav: {
    main: 'Điều hướng chính',
    docs: 'Tài liệu',
    examples: 'Ví dụ',
    playground: 'Playground',
    changelog: 'Nhật ký thay đổi',
    audit: 'Audit',
    business: 'Doanh nghiệp',
    toLight: 'Chuyển sang giao diện sáng',
    toDark: 'Chuyển sang giao diện tối',
    github: 'TradeCanvas trên GitHub',
    sponsor: 'Tài trợ',
    sponsorLabel: 'Tài trợ TradeCanvas trên GitHub',
    openMenu: 'Mở menu',
    closeMenu: 'Đóng menu',
    menu: 'Menu',
    language: 'Ngôn ngữ',
  },

  footer: {
    tagline: 'Biểu đồ giao dịch cho web, vẽ bằng Canvas 2D hoặc WebGL. Không phụ thuộc thư viện nào, giấy phép MIT.',
    library: 'Thư viện',
    packages: 'Gói',
    project: 'Dự án',
    gettingStarted: 'Bắt đầu',
    apiReference: 'Tham chiếu API',
    examples: 'Ví dụ',
    changelog: 'Nhật ký thay đổi',
    audit: 'Audit hệ thống',
    business: 'Cho doanh nghiệp',
    issues: 'Báo lỗi',
    discussions: 'Thảo luận',
    boGrid: 'bo-grid (bảng dữ liệu)',
    builtWith: 'Xây dựng bằng TradeCanvas',
  },

  home: {
    release: 'bộ vẽ WebGL, 30 ngôn ngữ',
    title: 'Bộ máy biểu đồ cho ứng dụng giao dịch.',
    ledeHtml:
      'Từ nến Nhật đến Renko, 138 chỉ báo, 76 công cụ vẽ, dữ liệu trực tiếp từ sàn và đặt lệnh ngay trên biểu đồ. Vẽ bằng Canvas 2D hoặc WebGL, không phụ thuộc thư viện nào. Gắn nguyên <code>ChartWidget</code> đầy đủ, hoặc tự dựng giao diện riêng trên <code>Chart</code> headless.',
    getStarted: 'Bắt đầu',
    browseExamples: 'Xem ví dụ',
    specsLabel: 'Các con số chính',
    specs: [
      'chỉ báo',
      'công cụ vẽ',
      'loại biểu đồ',
      'ngôn ngữ của widget',
      'nến ở 60 fps với WebGL',
      'thư viện bên thứ ba khi chạy',
    ],
    tape: 'Giá trực tiếp từ Binance',
    tapePause: 'Dừng dải giá',
    tapePlay: 'Chạy dải giá',
    story: {
      eyebrow: 'Từ cái nhìn đầu tiên đến lệnh được khớp',
      title: 'Một biểu đồ cho trọn một giao dịch',
      subtitle: 'Bốn biểu đồ chạy thật, mỗi cái lo một phần việc. Kéo, phóng to, vẽ lên chúng.',
      chapters: [
        {
          title: 'Đọc thị trường',
          text: 'Dải băng, đường trung bình và dao động trên các cây nến, mức Fibonacci và đường xu hướng vẽ lên trên, mỗi thứ có cài đặt và cảnh báo riêng.',
          points: [
            '138 chỉ báo, chỉ báo này chồng lên chỉ báo kia, như đường trung bình của RSI',
            '76 công cụ vẽ, có nam châm, nhóm và hoàn tác',
            'Cảnh báo theo giá, theo đường vẽ và khi chỉ báo cắt nhau',
          ],
        },
        {
          title: 'Giao dịch ngay trên biểu đồ',
          text: 'Lệnh, vị thế cùng cắt lỗ và chốt lời của chúng nằm ngay trên thang giá. Kéo stop để dời nó; broker giấy khớp lệnh cho bạn, nên bạn làm xong được trước khi nối sàn thật.',
          points: [
            'Kéo để đặt lệnh, kéo đường cắt lỗ và chốt lời để dời chúng',
            'Dấu khớp lệnh và lãi lỗ hiện ngay trên biểu đồ',
            'Broker của bạn cắm vào qua một adapter duy nhất',
          ],
        },
        {
          title: 'Phát lại quá khứ',
          text: 'Đi qua lịch sử từng cây nến hoặc để nó tự chạy: chỉ báo, hình vẽ và lệnh giấy đều đi theo giá đang phát lại.',
          points: [
            'Bắt đầu từ cây nến nào, tốc độ nào cũng được',
            'Mỗi cây nến có thể hình thành dần từ các nến nhỏ hơn',
            'Giao dịch trong lúc phát lại bằng broker giấy',
          ],
        },
        {
          title: 'Nhiều dữ liệu vẫn mượt',
          text: 'Ở đây có 200.000 cây nến với bốn chỉ báo, tự kéo qua kéo lại. Đổi bộ vẽ và xem thời gian mỗi khung hình: với WebGL, GPU vẽ cả nến lẫn đường.',
          points: [
            '1.000.000 cây nến thu nhỏ hết cỡ vẫn 60 fps với WebGL',
            'Canvas 2D khi không có WebGL, trông vẫn y như vậy',
            'Chỉ vẽ những cây nến đang hiện trên màn hình',
          ],
        },
      ],
      frameTime: '{ms} ms mỗi khung hình',
      panning: 'Tự kéo cho đến khi bạn cầm lái',
      renderer: 'Bộ vẽ',
      replaying: 'Đang phát lại',
    },
    trust: {
      label: 'Mã nguồn mở',
      downloads: '{n} lượt tải npm mỗi tháng',
      license: 'giấy phép {n}',
      dependencies: '{n} phụ thuộc khi chạy',
      typescript: 'khai báo kiểu {n} cho mọi API',
    },
    hood: {
      eyebrow: 'Bên trong',
      title: 'Có số đo, có tài liệu, tuỳ bạn mở rộng',
      subtitleHtml: 'Bộ máy đứng sau Feature Lab. Mọi con số bên dưới đều đo lại được bằng <code>pnpm bench</code>.',
      frameBudget: 'Thời gian mỗi khung hình',
      perf: [
        'một tick trực tiếp, 4 chỉ báo trên 100k nến',
        'tính lại toàn bộ sau khi đổi mã, 100k nến',
        'giảm mẫu LTTB, 100k → 1.600 điểm',
        'khung hình khi rê chuột, không đổi từ 500 đến 100k nến',
      ],
      perfFoot: 'Hai lớp canvas chồng lên nhau: rê chuột chỉ vẽ lại lớp mỏng phía trên. Mọi bộ vẽ chỉ duyệt các nến đang hiện trên màn hình.',
      gestures: 'Thao tác',
      gestureList: [
        ['Kéo', 'di chuyển, qua cả nến cuối cùng'],
        ['Cuộn', 'phóng to quanh con trỏ'],
        ['Chụm', 'phóng to trên màn hình cảm ứng'],
        ['Kéo sang phải', 'nến cũ hơn tải dần khi kéo'],
        ['Kéo trục', 'co giãn trục đó'],
        ['Ctrl + kéo', 'chọn hình vẽ'],
        ['Shift + kéo', 'đo'],
        ['Alt + bấm', 'ghim chú thích'],
      ],
    },
    capabilities: [
      {
        label: 'Widget',
        title: 'Một lệnh gọi, đủ giao diện giao dịch',
        text: 'ChartWidget có sẵn thanh công cụ, thanh công cụ vẽ, danh mục theo dõi, cảnh báo, danh sách đối tượng, cửa sổ dữ liệu, phát lại và bảng lệnh (Ctrl+K), bằng 30 ngôn ngữ, từ tiếng Anh, tiếng Việt đến tiếng Trung, tiếng Nhật, tiếng Hàn và tiếng Ả Rập.',
      },
      {
        label: 'Dữ liệu',
        title: 'Mọi nguồn dữ liệu thị trường',
        text: 'Có sẵn adapter cho Binance, Coinbase, Bybit và Kraken; WebSocketAdapter và PollingAdapter cho mọi nguồn khác. Nến cũ hơn tải dần khi bạn cuộn về quá khứ; tự kết nối lại và bỏ qua lần đổi mã cũ khi đã có lần đổi mới hơn.',
      },
      {
        label: 'Giao dịch',
        title: 'Đặt lệnh ngay trên biểu đồ',
        text: 'ExecutionAdapter kèm sàn giả lập, kéo để tạo lệnh, lệnh kèm SL/TP, đường dừng lỗ và chốt lời kéo được, cảnh báo gửi tới webhook và thông báo trên máy tính.',
      },
      {
        label: 'Framework',
        title: 'React, Vue và Svelte',
        text: '@tradecanvas/react, /vue và /svelte bọc cùng một bộ máy, với props reactive và có kiểu. Đối tượng Chart đầy đủ luôn sẵn qua một ref.',
      },
      {
        label: 'Plugin',
        title: 'Mở rộng mọi lớp',
        text: 'Đăng ký chỉ báo tuỳ chỉnh với update() tính tăng dần, công cụ vẽ, loại biểu đồ và lớp phủ, cho mọi biểu đồ hoặc cho từng biểu đồ.',
      },
      {
        label: 'Phân tích',
        title: 'Backtest ngay cạnh biểu đồ',
        text: 'Backtester chạy theo từng nến, kèm dải Monte Carlo.',
      },
    ],
    quickstart: {
      eyebrow: 'Bắt đầu nhanh',
      title: 'Cùng một biểu đồ, năm cách bắt đầu',
      subtitle: 'Widget đầy đủ, component cho framework hoặc bộ máy headless. Tất cả dùng chung một bộ vẽ.',
      tabs: 'Kiểu bắt đầu nhanh',
    },
    closing: {
      title: 'Đưa biểu đồ trực tiếp vào ứng dụng của bạn ngay hôm nay.',
      readDocs: 'Đọc tài liệu',
      star: 'Gắn sao trên GitHub',
    },
  },

  lab: {
    eyebrow: 'Feature Lab',
    title: 'Mọi tính năng, trên một biểu đồ trực tiếp.',
    subtitleHtml:
      'Chọn một cảnh. Mỗi cảnh khởi động <code>ChartWidget</code> đầy đủ ở trạng thái làm nổi bật một mảng tính năng — sau đó tuỳ bạn kéo, vẽ và chuyển đổi.',
    scenes: 'Các cảnh tính năng',
    widgetLook: 'Giao diện widget',
    widgetRenderer: 'Bộ vẽ',
    widgetLanguage: 'Ngôn ngữ của widget',
    idle: 'Cuộn tới đây để chạy biểu đồ trực tiếp',
    metricHint: 'Đổi mã hoặc khung thời gian để đo tốc độ chuyển',
    metricSwitch: '→ {label}: {ms} · {bars} nến',
    metricLook: "setUI('{name}'): {ms}",
    metricRenderer: '{name}: {ms} mỗi khung hình khi kéo',
    metricRendererMissing: 'Không có WebGL 2: vẽ bằng Canvas 2D',
    metricSetData: 'setData({bars} nến): {ms}',
    tryThis: 'Thử ngay',
  },

  scenes: {
    drawings: {
      title: 'Công cụ vẽ',
      stat: '76 công cụ',
      blurb:
        'Công cụ Fibonacci và Gann với mức tự chọn, sóng Elliott, mô hình harmonic, biển chỉ dẫn và bút vẽ. Đường và hộp mang chữ, ghi chú và biển chỉ dẫn sửa ngay tại chỗ; ghi chú có thể đứng yên trên màn hình, và hình vẽ có thể nằm trên pane chỉ báo. Cảnh báo bám theo đường xu hướng, và Long/Short tự tính khối lượng.',
      tryThis: [
        'Nhấp đúp vào biển chỉ dẫn và gõ đè lên chữ',
        'Mở Đối tượng ở bên phải: đổi tên, sắp xếp hoặc ẩn hình vẽ',
        'Nhấp chuột phải vào hình vẽ: nhóm lại hoặc thêm cảnh báo',
      ],
    },
    indicators: {
      title: 'Chỉ báo',
      stat: '138 có sẵn',
      blurb:
        'Chỉ báo phủ lên giá và chỉ báo ở bảng riêng, đều tự tính trong thư viện, không phụ thuộc thư viện toán nào. Tick trực tiếp chỉ tính lại nến đang hình thành — 0.001 ms mỗi tick với bốn chỉ báo trên 100k nến.',
      tryThis: [
        'Bấm nút Chỉ báo (hoặc Ctrl+K) và tìm bất kỳ chỉ báo nào trong 138 chỉ báo',
        'Bấm vào tên chỉ báo trên chú thích: thông số, màu sắc và các mức',
        'Đặt Nguồn của một đường trung bình động là đường của một chỉ báo khác',
        'Kéo đường phân cách giữa các bảng để đổi kích thước; các nút ở góc phải trên của bảng để di chuyển, thu gọn hoặc phóng to',
        'Nút ⋯ trên dòng chú thích chuyển chỉ báo lên bảng trên, xuống bảng dưới hoặc sang bảng riêng',
        'Menu Chỉ báo → Lưu indicator thành mẫu…; Ctrl+Z cũng hoàn tác thay đổi chỉ báo',
        'Gõ số trên biểu đồ (4, rồi h, Enter) để đổi khung thời gian; Alt+T chọn đường xu hướng',
      ],
    },
    trading: {
      title: 'Giao dịch',
      stat: 'sàn giả lập',
      blurb:
        'Lệnh và vị thế thao tác ngay trên biểu đồ: kéo dừng lỗ và chốt lời, huỷ, đóng hoặc đảo chiều từ chính đường lệnh, mỗi lần khớp được đánh dấu trên nến của nó. Phiếu đặt lệnh và bảng tài khoản nằm dưới biểu đồ; mọi thứ đi qua một ExecutionAdapter — ở đây là sàn giả lập đi kèm.',
      tryThis: [
        'Bấm ⇅ trên vị thế Long đang mở để đảo chiều, hoặc × để đóng — lần khớp hiện thành dấu trên nến',
        'Chuột phải dưới giá hiện tại: mua giới hạn, bán dừng hoặc phiếu đặt lệnh tại mức giá đó',
        'Bảng tài khoản dưới biểu đồ liệt kê vị thế kèm lãi/lỗ, lệnh chờ và lịch sử',
        'Kéo đường SL / TP của vị thế Long đang mở — sàn giả lập cập nhật theo',
        'Dấu + cạnh trục giá cho đặt cảnh báo, lệnh hoặc đường ngang tại mức giá đó',
      ],
    },
    workspace: {
      title: 'Không gian làm việc',
      stat: 'nhiều biểu đồ',
      blurb:
        'Hai biểu đồ cạnh nhau, liên kết theo con trỏ — hoặc theo mã, khung, thời gian và hình vẽ tuỳ bạn chọn. Lưu cả không gian làm việc thành một bố cục có tên và mở lại khi cần.',
      tryThis: [
        'Rê chuột trên một biểu đồ: biểu đồ kia hiện cùng thời điểm',
        'Bật Khung trên thanh Đồng bộ, rồi đổi khung thời gian của một biểu đồ',
        'Chọn bốn biểu đồ trên thanh; khi đồng bộ Mã, biểu đồ mới mở theo mã của biểu đồ đang chọn',
        'Bố cục ▾ → Lưu thành…, thay đổi gì đó, rồi mở lại bố cục (Ctrl+S để lưu)',
      ],
    },
    navigation: {
      title: 'Khoảng hiển thị & bố cục',
      stat: '1D … Tất cả',
      blurb:
        'Nhảy tới một khoảng thời gian hoặc một ngày, lật ngược thang giá, ghim các khung thời gian hay dùng, thêm cùng một chỉ báo nhiều lần — và lấy lại tất cả từ bố cục đã lưu.',
      tryThis: [
        'Bấm 1M, 3M hoặc 6M dưới biểu đồ; Alt+G để đi tới một ngày',
        'Alt+I lật ngược thang giá; thang logarit nằm trong Cài đặt',
        'Cài đặt → Múi giờ: chọn New York hoặc Tokyo — trục, đường ngắt ngày và YTD đều theo đó, kể cả giờ mùa hè',
        'Cài đặt → Thang giá → Thang giá bên trái; tab Kiểu của EMA có thể chuyển nó sang thang đó',
        'Đánh dấu sao một khung thời gian trong menu ▾ cạnh các nút khung thời gian',
        'Bật nút ↻ ở thanh công cụ bên trái để vẽ liên tiếp nhiều đường; Ctrl+C / Ctrl+V để sao chép chúng',
      ],
    },
    history: {
      title: 'Cuộn ngược thời gian',
      stat: 'lịch sử theo trang',
      blurb:
        'Nến cũ hơn tải dần khi bạn kéo về phía nến sớm nhất, mỗi lần một trang, còn những gì đang hiện trên màn hình vẫn giữ nguyên. Thu nhỏ tới khi mọi nến đã tải vừa màn hình: dưới một pixel mỗi nến, các nến được gộp theo từng cột pixel, nên hàng nghìn nến vẫn dễ đọc.',
      tryThis: [
        'Kéo biểu đồ sang phải: một nhãn nhỏ bên trái báo nến cũ đang tải',
        'Cuộn để thu nhỏ, qua vài trăm nến, tới mức một phần tư pixel mỗi nến',
        'Bấm Tất cả dưới biểu đồ để hiện vừa mọi dữ liệu đã tải',
        'Gõ 7 hoặc 90 trong menu khung thời gian ▾: Binance không có hai khung này, nên biểu đồ tự dựng chúng từ nến 1m và 30m',
      ],
    },
    replay: {
      title: 'Phát lại nến',
      stat: 'thanh tua',
      blurb:
        'Đi qua lịch sử từng nến một để luyện đọc biểu đồ mà không biết trước diễn biến. Dữ liệu trực tiếp được giữ riêng trong lúc phát lại; thang giá tự vừa theo từng bước.',
      tryThis: [
        'Bấm phát, hoặc đi từng nến với Shift+→ / Shift+←',
        'Bấm vào bất kỳ nến nào đã hiện để đưa điểm phát lại tới đó',
        '“Về thời gian thực” quay lại chuỗi dữ liệu trực tiếp',
        'Chọn Bước nhỏ hơn trên thanh phát lại (15m) để xem từng nến hình thành',
        'Điểm mua, bán và lệnh giao dịch chỉ hiện khi phần phát lại chạy tới',
      ],
    },
    marks: {
      title: 'Tin tức và sự kiện trên chart',
      stat: 'marks',
      blurb:
        'Tin tức, ngày công bố kết quả kinh doanh, cổ tức và chia tách hiện thành các badge nhỏ ở chân pane giá, mỗi badge trên bar chứa thời điểm của nó. Widget tự đưa tin của mã lên từ nguồn tin; marks của riêng bạn đi qua chart.setMarks.',
      tryThis: [
        'Trỏ vào một badge để đọc nội dung',
        'Nhấp vào badge có số: danh sách các tin nó gộp, mới nhất ở trên',
        'Zoom out: các badge sẽ chồng nhau được gộp thành một',
        'Mở panel thông tin mã (ⓘ cạnh mã): cùng các tin đó, dạng danh sách',
      ],
    },
    compare: {
      title: 'So sánh, chênh lệch, tỷ lệ',
      stat: 'nhiều mã',
      blurb:
        'ETH trên thang giá riêng bên cạnh BTC, và BTC ÷ ETH trong một pane. Mã khác được khớp với biểu đồ theo thời gian; chênh lệch hay tỷ lệ có chú thích, nhãn giá trị và cảnh báo như mọi chỉ báo. Giá cao nhất và thấp nhất trên màn hình được đánh dấu.',
      tryThis: [
        'Mở cây đối tượng, bấm + cạnh So sánh: chọn mã, rồi chọn cách so sánh',
        'Nhấp chuột phải vào pane tỷ lệ để chọn thang phần trăm',
        'Nhấp chuột phải vào biểu đồ: Xuất dữ liệu (CSV) kèm mọi đường chỉ báo',
        'Đổi khung thời gian: dữ liệu của mã kia được tải lại',
      ],
    },
    bonds: {
      title: 'Trái phiếu theo 1/32',
      stat: 'định dạng',
      blurb:
        'Một hợp đồng trái phiếu yết giá theo 1/32 và nửa 1/32 (110’165 là 110 và 16½ phần 32) trên nến Cao-Thấp. Mọi giá trên biểu đồ — trục, crosshair, chú thích, lệnh, hình vẽ — đều hiển thị như vậy, và vạch trục rơi đúng các phân số chẵn.',
      tryThis: [
        'Rê chuột: crosshair và chú thích hiển thị theo 1/32',
        'Cài đặt → Hiển thị → tắt Giờ giao dịch mở rộng để chỉ xem phiên chính',
        'Chuyển sang Renko hoặc Kagi và chỉnh ô hay mức đảo chiều trong Cài đặt',
        'Vẽ một đường ngang: nhãn của nó cũng theo 1/32',
      ],
    },
    vnmarket: {
      title: 'Thị trường Việt Nam',
      stat: 'HOSE · VN30F',
      blurb:
        'HOSE và hợp đồng tương lai VN30 đúng như sàn vận hành: giá theo bước 10, 50 hoặc 100 đồng tuỳ vùng giá, giá trần, giá sàn và giá tham chiếu của ngày, lô 100 cổ phiếu, các phiên giao dịch theo giờ Việt Nam, và màu của bảng giá.',
      tryThis: [
        'Nhấp chuột phải vào biểu đồ: các mức giá được gợi ý đều nằm trên bước giá, 50 đồng với HPG',
        'Mở lệnh mới từ bảng tài khoản: phiếu bắt đầu với 100 cổ phiếu, và giá vượt trần sẽ bị từ chối',
        'Chuyển sang FPT (bước 100 đồng) hoặc hợp đồng VN30F (mở cửa 8:45)',
        'Các đường tím, xanh lam và vàng là giá trần, giá sàn và giá tham chiếu',
        'Bấm HPG trên thanh công cụ: hộp tìm liệt kê từng mã với tên, loại, sàn và logo; lọc chỉ chứng quyền, hoặc chỉ sàn HNX',
      ],
    },
    priceboard: {
      title: 'Chỉ báo trên bảng giá',
      stat: '64 mẫu nến',
      blurb:
        'Mẫu nến được đánh dấu ngay trên nến kết thúc mẫu, kèm tên: nhấn chìm, búa, sao, ba chàng lính, ba con quạ, tổng cộng 64 mẫu; mẫu đảo chiều chỉ tính khi có xu hướng trước đó để đảo. Bên dưới là Psychological Line và Volume Ratio, như trên bảng giá châu Á.',
      tryThis: [
        'Phóng to: mỗi mũi tên hiện tên viết tắt của mẫu',
        'Mở cài đặt của chỉ báo mẫu nến để hiện cả doji và con xoay',
        'Chuyển sang HPG hoặc hợp đồng VN30F',
      ],
    },
    subcent: {
      title: '30 ngôn ngữ, giá dưới một xu',
      stat: 'i18n',
      blurb:
        'Toàn bộ widget bằng 30 ngôn ngữ — menu, cài đặt, công cụ vẽ, hộp thoại, tiếng Ả Rập, tiếng Do Thái và tiếng Ba Tư viết từ phải sang trái — với số theo định dạng riêng của từng ngôn ngữ. PEPE giao dịch quanh 0.000004: mọi nhãn đều theo độ chính xác của thang giá, và trục tự nới rộng cho vừa.',
      tryThis: [
        'Chọn ngôn ngữ phía trên biểu đồ: 日本語, 한국어, 简体中文, Deutsch…',
        'Ctrl+P tìm mọi mã trên Binance, kèm tên, ngay khi bạn gõ',
        'Mở Cài đặt hoặc công cụ vẽ để xem bản dịch',
        'Rê chuột: nhãn của con trỏ chữ thập giữ đủ độ chính xác theo định dạng số của ngôn ngữ đó',
      ],
    },
    looks: {
      title: 'Giao diện của riêng bạn',
      stat: '3 preset',
      blurb:
        'Hình khối và kích thước của widget đều là token: góc bo, chiều cao nút, kiểu chữ, đường viền, bóng đổ, cách hiện nút đang chọn, thanh gắn cạnh hay nổi. Bắt đầu từ Studio, Terminal hoặc Capsule rồi đổi những gì bạn muốn; nhãn giá trên biểu đồ cũng theo cùng góc bo.',
      tryThis: [
        'Đổi giao diện phía trên biểu đồ: đổi ngay tại chỗ, không dựng lại gì',
        'Mở Cài đặt, một menu hoặc công cụ vẽ ở từng giao diện',
        'Capsule cho thanh công cụ và công cụ vẽ nổi thành đảo, nhãn giá hình viên thuốc',
        'Terminal dày và vuông vức: nhãn chữ in hoa, khung giờ đang chọn có gạch chân',
      ],
    },
    overrides: {
      title: 'Override style',
      stat: '122 khoá',
      blurb:
        'Bất kỳ phần nào của biểu đồ theo khoá, riêng khỏi theme: lưới theo từng chiều, crosshair, các trục, pane, legend, giá cuối, volume và màu của từng loại biểu đồ. Ở đây lưới dọc tắt, lưới ngang chấm chấm, crosshair nét liền, và đường signal của MACD nét đứt trong một pane có đường phân cách riêng.',
      tryThis: [
        'Đổi loại biểu đồ: bar và Heikin-Ashi lấy màu của nến trừ khi có màu riêng',
        'Đổi theme của trang: những gì không override sẽ theo theme',
        'Mở Settings: tab Giao diện chỉnh mọi khoá, kể cả màu của loại chart đang xem; tab Giao dịch chỉnh màu lệnh, điểm tín hiệu và vùng lệnh, để Tự động cho tới khi bạn chọn',
      ],
    },
    parts: {
      title: 'Widget của bạn, phần nào tùy bạn',
      stat: '139 công tắc',
      blurb:
        'Mỗi phần của widget có một công tắc, bật sẵn cho tới khi bạn tắt và đổi được khi đang chạy: cả một tính năng (cảnh báo, cài đặt, phím tắt) hoặc một chỗ (một nút trên toolbar, một mục menu, một nhóm công cụ vẽ). Nút, menu và mục trạng thái của riêng bạn nằm ngay trong các thanh của widget. Ở đây replay, hai nhóm công cụ vẽ và nút tải dữ liệu đã tắt, còn toolbar có thêm một menu công tắc.',
      tryThis: [
        'Mở “features” trên toolbar rồi tắt, bật từng phần',
        'Nút con mắt ở cuối thanh công cụ vẽ ẩn toolbar và thanh trạng thái, bấm lần nữa để hiện lại (Alt+X)',
        'Bấm chuột phải vào một hình vẽ: mục cuối cùng là của trang',
      ],
    },
    markets: {
      title: 'Danh mục theo dõi và thị trường',
      stat: 'giá trực tiếp',
      blurb:
        'Các danh sách mã với giá trực tiếp từ nguồn dữ liệu, một panel có giá của mã, trạng thái thị trường và số liệu trong ngày, cùng biểu đồ tick: mỗi nến gồm 100 giao dịch.',
      tryThis: [
        'Mở menu của danh mục: chuyển sang Memes, tạo danh sách của riêng bạn, đổi tên nó',
        'Thêm mã bằng nút +, kéo các dòng để sắp xếp, hoặc bấm Delete trên một dòng',
        'Gõ 100T trên biểu đồ để mỗi nến là 100 giao dịch, rồi gõ 1m để quay lại',
        'Rê chuột lên biểu đồ để thấy các nút phóng to và cuộn ở cạnh dưới',
      ],
    },
    bigdata: {
      title: '200.000 nến',
      stat: 'hiệu năng',
      blurb:
        'Hai trăm nghìn nến 1 phút với bốn chỉ báo. Chỉ các nến đang hiện mới được vẽ; khung thời gian lớn hơn được dựng lại ngay trên máy, sau một lớp che báo đang tải khi việc đó mất hơn vài khung hình.',
      tryThis: [
        'Chuyển giữa Canvas 2D và WebGL phía trên biểu đồ: mỗi lần chuyển sẽ đo một lần kéo ngắn',
        'Khi đang dùng WebGL, đổi loại biểu đồ sang Đường cơ sở, Kagi hoặc Point & Figure: chúng cũng được vẽ trên GPU',
        'Chuyển sang 1H, 4H rồi về lại 1m — thời gian đo hiện dưới biểu đồ',
        'Thu nhỏ hết cỡ rồi kéo: thời gian mỗi khung hình vẫn không đổi',
        'Thêm một chỉ báo nữa và xem thời gian chuyển đổi',
      ],
    },
    heatmap: {
      title: 'Heatmap thanh khoản',
      stat: '240 × 80 ô',
      blurb:
        '240 ảnh chụp sổ lệnh, mỗi ảnh 80 mức giá, thành một heatmap nằm sau các cây nến: khối lượng chờ khớp sáng lên theo từng mức, bên mua màu xanh, bên bán màu đỏ, và những bức tường lệnh đứng lâu sẽ nổi bật. Với WebGL, 19.200 ô được vẽ trên GPU, dưới các cây nến.',
      tryThis: [
        'Chuyển giữa Canvas 2D và WebGL phía trên biểu đồ: mỗi lần chuyển sẽ đo một lần kéo ngắn',
        'Tìm các hàng sáng: những bức tường khối lượng đứng yên ở một mức giá theo thời gian',
        'Phóng to vào một bức tường rồi kéo qua lại: các ô chạy theo kịp các cây nến',
      ],
    },
    orderflow: {
      title: 'Order flow',
      stat: 'Footprint + tape',
      blurb:
        'Mọi trade của feed, kèm bên chủ động khớp. Footprint chart ghi, cạnh mỗi nến, phần bên bán khớp ở bid và phần bên mua khớp ở ask tại từng mức giá bên trong nến, đánh dấu các hàng mà một bên áp đảo bên kia, và cộng tổng của mỗi nến ngay bên dưới: mua trừ bán, rồi cả hai cộng lại. Bên cạnh là tape, liệt kê các trade ngay khi chúng khớp, mới nhất ở trên cùng, theo màu của bên chủ động.',
      tryThis: [
        'Xem nến mới nhất được lấp dần từng hàng khi có trade, và tổng bên dưới nó thay đổi',
        'Mở menu ở đầu tape: chỉ liệt kê bên mua hoặc bên bán, hoặc gộp các trade cùng lúc thành một hàng',
        'Gõ một cỡ tối thiểu trên tape để chỉ giữ các trade lớn, rồi zoom out chart: các hàng chuyển thành thanh, còn tổng vẫn ở đó',
      ],
    },
    switching: {
      title: 'Chuyển đổi khi mạng chậm',
      stat: '+1.2 s độ trễ',
      blurb:
        'Mỗi yêu cầu dữ liệu lịch sử ở đây bị trễ 1.2 s. Biểu đồ trước vẫn ở trên màn hình và chỉ bị che khi một lần chuyển đổi mất hơn 200 ms; bấm liên tục cũng không bao giờ để phản hồi cũ hiển thị đè lên.',
      tryThis: [
        'Bấm nhanh nhiều mã liên tiếp — chỉ mã cuối cùng được hiển thị',
        'Đổi khung thời gian và xem lớp che hiện dần rồi mờ đi',
        'So với cảnh Chỉ báo: chuyển đổi nhanh không bao giờ bị nháy',
      ],
    },
  },

  gallery: {
    eyebrow: 'Loại biểu đồ',
    title: 'Mọi loại biểu đồ, chạy trực tiếp trên trang',
    subtitleHtml:
      'Mỗi ô là một đối tượng <code>Chart</code> thật, không phải ảnh. Kéo để di chuyển, cuộn để phóng to và rê chuột để xem con trỏ chữ thập; mỗi ô tự phản hồi riêng.',
    tiles: {
      candlestick: { name: 'Nến', tag: 'OHLC' },
      heikinAshi: { name: 'Heikin-Ashi', tag: 'Xu hướng' },
      area: { name: 'Vùng', tag: 'Giá đóng cửa' },
      baseline: { name: 'Đường cơ sở', tag: 'Trên / dưới' },
      bar: { name: 'Thanh OHLC', tag: 'Cổ điển' },
      stepLine: { name: 'Đường bậc thang', tag: 'Rời rạc' },
    },
  },

  finance: {
    eyebrow: 'Biểu đồ tài chính',
    title: 'Không chỉ có nến',
    subtitle: 'Sparkline, đường cong vốn, độ sâu sổ lệnh, bản đồ thị trường theo ngành, biểu đồ thác nước, đồng hồ đo, biểu đồ cột, donut, scatter, histogram, lịch nhiệt và ma trận tương quan cho danh mục đầu tư và KPI.',
    portfolio: 'Hiệu suất danh mục',
    depth: 'Độ sâu sổ lệnh',
    heatmap: 'Bản đồ nhiệt thị trường crypto',
    flows: 'Khối ngoại mua ròng, tỷ đồng',
    flowSeries: 'Ròng',
    allocation: 'Phân bổ danh mục',
    allocationTotal: 'Tổng',
    assets: { stocks: 'Cổ phiếu', bonds: 'Trái phiếu', cash: 'Tiền mặt', gold: 'Vàng' },
    riskReturn: 'Ngân hàng: rủi ro và lợi nhuận',
    banks: 'Ngân hàng',
    volatility: 'Biến động',
    yearReturn: 'Lợi nhuận một năm',
    returns: 'Lợi nhuận theo ngày',
    mean: 'Trung bình',
    var: 'VaR 95%',
    calendar: 'Biến động theo từng phiên',
    sectorMap: 'Bản đồ thị trường theo ngành',
    sectors: { banks: 'Ngân hàng', realEstate: 'Bất động sản', steel: 'Thép', retail: 'Bán lẻ', energy: 'Năng lượng', tech: 'Công nghệ' },
    correlation: 'Cổ phiếu ngân hàng: tương quan lợi nhuận ngày',
    counterClock: 'Đường ngược chiều kim đồng hồ: giá theo khối lượng, trung bình 25 ngày',
    avgVolume: 'Khối lượng, trung bình',
    avgPrice: 'Giá, trung bình',
    payoff: 'Iron condor: lãi lỗ khi đáo hạn',
    smile: 'Implied volatility theo strike',
    weekdayReturns: 'Lợi nhuận ngày theo thứ trong tuần',
    scorecard: 'Chiến lược so với benchmark',
    strategy: 'Chiến lược',
    benchmark: 'Benchmark',
    allocationRings: 'Phân bổ theo loại tài sản và ngành',
    allocationOverTime: 'Phân bổ trong năm',
    volSurface: 'Implied volatility theo strike và kỳ hạn',
    strike: 'Strike',
    expiry: 'Kỳ hạn',
    depthOverTime: 'Độ sâu sổ lệnh theo thời gian',
    quarterReturns: 'Lợi nhuận theo quý và loại tài sản',
    turnHint: 'Kéo biểu đồ để xoay, nhấp đúp để quay về góc nhìn ban đầu.',
    exportLabel: 'Lưu biểu đồ danh mục',
    print: 'In',
    reportPdf: 'Mọi biểu đồ trong một PDF',
    pnl: 'Phân bổ lãi/lỗ',
    fearGreed: 'Chỉ số Sợ hãi & Tham lam',
    waterfall: {
      start: 'Đầu kỳ',
      btcLong: 'Long BTC',
      ethShort: 'Short ETH',
      solLong: 'Long SOL',
      fees: 'Phí',
      end: 'Cuối kỳ',
    },
    zones: {
      extremeFear: 'Cực kỳ sợ hãi',
      fear: 'Sợ hãi',
      neutral: 'Trung lập',
      greed: 'Tham lam',
      extremeGreed: 'Cực kỳ tham lam',
    },
  },

  engage: {
    click: 'Bấm để dùng biểu đồ',
    tap: 'Chạm để dùng biểu đồ',
  },

  terminal: {
    symbol: 'Mã',
    timeframe: 'Khung thời gian',
    chartType: 'Loại biểu đồ',
    types: {
      candlestick: 'Nến',
      heikinAshi: 'Heikin-Ashi',
      area: 'Vùng',
      bar: 'Thanh',
      baseline: 'Đường cơ sở',
    },
    unavailable: 'Không kết nối được dữ liệu trực tiếp: {error}',
    drawnWith: 'Vẽ bằng {renderer}',
    live: 'TRỰC TIẾP',
    offline: 'NGOẠI TUYẾN',
    connecting: 'ĐANG KẾT NỐI',
    hints: [
      ['Kéo', 'di chuyển'],
      ['Bấm rồi cuộn', 'phóng to'],
      ['Kéo trục', 'co giãn'],
    ],
  },

  copy: {
    copy: 'SAO CHÉP',
    copied: 'ĐÃ CHÉP',
    copiedAnnouncement: 'Đã sao chép vào bộ nhớ tạm',
    copyLabel: 'Sao chép {label}',
    copyCode: 'Sao chép mã nguồn',
    codeSample: 'Mã mẫu',
    packageManager: 'Trình quản lý gói',
    copyInstall: 'Sao chép lệnh cài đặt',
  },

  examples: {
    metaTitle: 'Ví dụ · TradeCanvas',
    description: 'Ví dụ chạy trực tiếp trên StackBlitz cho JS thuần, React, Vue, Svelte, ChartWidget và bảng điều khiển tài chính.',
    eyebrow: 'Ví dụ · StackBlitz',
    title: 'Ví dụ',
    subtitleHtml:
      'Sandbox chạy trực tiếp, fork chỉ với một cú bấm. Mỗi ví dụ mở trong StackBlitz, đã cài sẵn các gói 2.x mới nhất. Muốn thử tính năng mà không cần cài đặt gì, hãy dùng <a href="{lab}">Feature Lab</a> trên trang chủ.',
    open: 'Mở {title} trong StackBlitz',
    items: {
      vanilla: {
        title: 'Vanilla JS',
        blurb: 'Chart headless: luồng dữ liệu Binance trực tiếp, Bollinger + RSI và các công cụ vẽ trên giao diện của riêng bạn.',
      },
      widget: {
        title: 'ChartWidget',
        blurb: 'Toàn bộ giao diện giao dịch trong một lệnh gọi: thanh công cụ, 76 công cụ vẽ, danh mục theo dõi, giao dịch, phát lại, bằng 30 ngôn ngữ.',
      },
      react: {
        title: 'React',
        blurb: '@tradecanvas/react — props reactive, có kiểu, truy cập Chart bên dưới qua ref.',
      },
      vue: {
        title: 'Vue 3',
        blurb: '@tradecanvas/vue — script setup, props reactive, nhận Chart từ @ready.',
      },
      svelte: {
        title: 'Svelte 5',
        blurb: '@tradecanvas/svelte — runes, props reactive, bind:chart.',
      },
      finance: {
        title: 'Bảng điều khiển tài chính',
        blurb: 'Các bộ vẽ sparkline, đồng hồ đo, bản đồ nhiệt, độ sâu sổ lệnh và đường cong vốn trong cùng một bố cục.',
      },
    },
  },

  playground: {
    metaTitle: 'Playground · TradeCanvas',
    description: 'Fork một sandbox TradeCanvas tương tác trên StackBlitz và bắt tay vào code.',
    eyebrow: 'Playground · StackBlitz',
    title: 'Playground',
    subtitle: 'Một sandbox chỉnh sửa được trên StackBlitz, với ChartWidget đã kết nối sẵn dữ liệu Binance trực tiếp.',
    launch: 'Mở playground',
    more: 'Thêm ví dụ',
    insideTitle: 'Bên trong có gì',
    insideHtml:
      'Một dự án Vite + TypeScript tối giản với đúng một tệp, <code>src/main.ts</code>, gắn <code>ChartWidget</code> và kết nối một <code>BinanceAdapter</code>.',
  },

  changelog: {
    metaTitle: 'Nhật ký thay đổi — TradeCanvas',
    description: 'Ghi chú phát hành của mọi phiên bản TradeCanvas.',
    englishOnly: 'Ghi chú phát hành được viết bằng tiếng Anh.',
  },

  audit: {
    metaTitle: 'Audit hệ thống — TradeCanvas',
    description:
      'TradeCanvas làm được gì và nhanh tới đâu: mọi tính năng theo nhóm, thời gian vẽ một khung hình trên GPU tích hợp, đường đi của dữ liệu, dung lượng tải, cách kiểm thử và những giới hạn đã biết.',
    eyebrow: 'Audit hệ thống',
    title: 'Làm được gì, và nhanh tới đâu.',
    ledeHtml:
      'Mọi thứ trên trang này đều có trong <code>@tradecanvas/chart</code> {version}. Thời gian vẽ được đo trên Chrome, trên một laptop dùng GPU tích hợp (Intel UHD); lệnh <code>node scripts/bench-render.mjs</code> trong repo chạy đúng các cảnh này trên máy của bạn.',
    numbersTitle: 'Các con số',
    numbers: [
      'loại biểu đồ',
      'chỉ báo có sẵn',
      'công cụ vẽ',
      'ngôn ngữ của widget',
      'khoá style',
      'công tắc tính năng của widget',
      'thư viện bên thứ ba khi chạy',
      'unit test',
    ],

    perfTitle: 'Thời gian vẽ một khung hình',
    perfLede: 'Thời gian vẽ một khung hình khi kéo biểu đồ. 16,7 ms là 60 khung hình mỗi giây.',
    perfChart: 'Biểu đồ',
    perfRatio: 'Tỉ lệ điểm ảnh',
    perf: [
      '1600×900, 500 nến + 4 chỉ báo',
      '1600×900, thu nhỏ hết cỡ trên 200.000 nến + 4 chỉ báo',
      '1600×900, thu nhỏ hết cỡ trên 1.000.000 nến + 4 chỉ báo',
      '1600×900, heatmap độ sâu, 240 lần chụp × 80 mức giá',
      'Sáu biểu đồ, mỗi biểu đồ 500 nến và 2 chỉ báo',
      '2560×1400, 2.000 nến + 4 chỉ báo',
      '2560×1400, 2.000 nến + 4 chỉ báo',
      '2560×1400, 2.000 nến + 4 chỉ báo',
    ],
    perfNoteHtml:
      'Mặc định vẽ bằng Canvas 2D. <code>renderer: \'webgl\'</code> (hoặc <code>\'auto\'</code>) vẽ vùng biểu đồ bằng WebGL 2, và tự quay về Canvas 2D khi trình duyệt không có WebGL 2 hoặc mất context.',

    dataTitle: 'Đường đi của dữ liệu',
    data: [
      'Một tick trực tiếp, có Bollinger Bands, EMA, RSI và MACD trên 100.000 nến',
      'Tính lại toàn bộ bốn chỉ báo đó trên 100.000 nến',
      'Một đường 1.000.000 điểm trên màn hình, rút gọn cho một khung hình',
      'Vẽ lại khi rê chuột (crosshair, legend)',
      'Đổi mã hay khung thời gian chỉ hiện lớp chờ sau',
    ],

    sizeTitle: 'Dung lượng tải',
    sizeLede: 'Đã minify và gzip, gồm mọi thứ nó import.',
    size: ['Chart, phần API không giao diện', 'ChartWidget, giao diện đầy đủ', 'Bộ vẽ WebGL, chỉ tải khi dùng lần đầu'],

    qualityTitle: 'Cách kiểm tra',
    quality: [
      'Hơn 3.000 unit test trên bảy gói chạy trên CI với mọi pull request.',
      'Bộ vẽ WebGL vẽ nến trên đúng các điểm ảnh thiết bị như Canvas 2D; đường và vùng tô chỉ khác ở vài điểm ảnh khử răng cưa ở mép.',
      'Bộ vẽ WebGL đã được kiểm trên Chromium, Firefox và WebKit. Không có WebGL 2, hoặc khi mất context, biểu đồ vẽ tiếp bằng Canvas 2D.',
      'Các đoạn code mẫu trong tài liệu và trong agent skill được kiểm kiểu với API thật.',
      'Biểu đồ đọc được bằng trình đọc màn hình và dùng được bằng bàn phím; widget hiển thị phải sang trái với tiếng Ả Rập, Do Thái và Ba Tư.',
    ],

    catalogTitle: 'Tính năng',
    catalogLede: 'Lọc theo nhóm, hoặc tìm theo tên hay API.',
    search: 'Tìm tính năng',
    searchPlaceholder: 'replay, webgl, alert…',
    all: 'Tất cả',
    count: '{shown} / {total}',
    colCapability: 'Tính năng',
    colArea: 'Nhóm',
    colDetail: 'Chi tiết và API',
    areas: {
      chartTypes: 'Loại biểu đồ',
      rendering: 'Hiển thị',
      indicators: 'Chỉ báo',
      drawings: 'Công cụ vẽ',
      scales: 'Thang và thời gian',
      data: 'Dữ liệu và trực tiếp',
      trading: 'Giao dịch',
      alerts: 'Cảnh báo và replay',
      workspace: 'Không gian làm việc',
      customization: 'Tuỳ biến',
      access: 'Ngôn ngữ và trợ năng',
      developers: 'Nhà phát triển',
    },
    catalog: {
      chartTypes: [
        { name: 'Nến, thanh OHLC, đường, vùng, baseline, Heikin-Ashi, nến rỗng', detail: 'candlestick, bar, line, area, baseline, heikinAshi, hollowCandle' },
        { name: 'Renko, line break, Kagi, point & figure, range bars', detail: 'Cỡ ô hoặc ATR, số đường để đảo chiều, đảo chiều theo % hoặc theo giá, biên độ mỗi thanh' },
        { name: 'Volume candles, Equivolume, HLC area, step line, đường có điểm, high-low', detail: '25 loại biểu đồ tất cả' },
        { name: 'Ẩn chuỗi giá chính', detail: 'Chỉ giữ lại chỉ báo và hình vẽ' },
        { name: 'Biểu đồ cho dashboard', detail: 'Cột (nhóm, chồng, nằm ngang), donut và tròn, scatter và bong bóng, histogram, lịch, ma trận tương quan, bản đồ theo ngành, đường ngược chiều kim đồng hồ, sparkline, đồng hồ đo, bản đồ nhiệt và treemap, thác nước, độ sâu, đường cong vốn' },
      ],
      rendering: [
        { name: 'Canvas 2D hoặc WebGL 2', detail: "renderer: 'canvas' | 'webgl' | 'auto', setRenderer, sự kiện rendererChange" },
        { name: 'Mỗi cột điểm ảnh một nét khi thu nhỏ', detail: 'Đường, dải và histogram của chỉ báo khi mỗi nến hẹp hơn một điểm ảnh' },
        { name: 'Một triệu nến kéo vẫn mượt', detail: 'Kèm bốn chỉ báo, ở tỉ lệ điểm ảnh 2' },
        { name: 'Heatmap độ sâu, volume profile và market profile trên GPU', detail: 'pushDepthSnapshot(book, time)' },
        { name: 'Nhiều biểu đồ WebGL trên một trang', detail: 'Tối đa 8 (setMaxWebGLCharts); phần còn lại vẽ bằng Canvas 2D; trở lại WebGL khi context quay về' },
        { name: 'Sắc nét ở mọi tỉ lệ màn hình', detail: 'Nến, volume và hình vẽ nằm đúng điểm ảnh thiết bị ở 100%, 125% và 200%' },
        { name: 'Không phụ thuộc thư viện bên thứ ba khi chạy', detail: 'Không có gì khác phải cài hay rà soát' },
      ],
      indicators: [
        { name: '138 chỉ báo có sẵn', detail: 'Pivot points 6 kiểu, MA Cross, tương quan với mã khác' },
        { name: 'Chọn nguồn giá', detail: 'open, high, low, hl2, hlc3, ohlc4, hlcc4' },
        { name: 'Chỉ báo chồng lên chỉ báo', detail: 'Như đường trung bình của RSI, cập nhật theo từng tick' },
        { name: 'Nhiều chỉ báo trong một pane, chuyển giữa các pane', detail: 'moveIndicatorToPane' },
        { name: 'Nhiều bản của cùng một chỉ báo', detail: 'EMA 20 và EMA 50 cạnh nhau' },
        { name: 'Mức và ngưỡng', detail: 'RSI 30/70, CCI ±100, lưu cùng layout' },
        { name: 'Giá trị cuối trên trục', detail: 'Trên trục giá và trục của từng pane, theo màu của đường' },
        { name: 'Thu gọn, phóng to, sắp xếp pane', detail: 'Lưu cùng layout' },
        { name: 'Template chỉ báo', detail: 'Thông số, kiểu, mức và pane, lưu và áp dụng cùng lúc' },
        { name: 'Kiểu và ẩn/hiện từng đường', detail: 'Đường bị ẩn không kéo giãn thang; setIndicatorDefaults' },
        { name: 'Volume delta và CVD', detail: 'Ước tính từ nến' },
        { name: 'Xuất giá trị chỉ báo', detail: 'CSV hoặc JSON, mỗi đường một cột' },
        { name: 'Cập nhật tăng dần theo tick', detail: 'update() chỉ tính lại nến đang hình thành' },
      ],
      drawings: [
        { name: '76 công cụ vẽ', detail: 'Đường, kênh, Fibonacci, Gann, pitchfork, sóng Elliott, mô hình giá, chu kỳ, dự phóng' },
        { name: 'Cài đặt riêng cho từng công cụ', detail: 'Kiểu, thuộc tính và toạ độ theo lưới giá của mã' },
        { name: 'Vị thế mua và bán', detail: 'Tỉ lệ lời:lỗ, khối lượng tính từ rủi ro theo % hoặc theo tiền' },
        { name: 'Cảnh báo theo hình vẽ', detail: 'Khi giá cắt đường xu hướng hay kênh đúng như đã vẽ, cả trên thang log' },
        { name: 'Thứ tự lớp, nhóm và template', detail: 'Đưa lên, đưa xuống, gom nhóm, khoá, ẩn' },
        { name: 'Ghi chú, chú thích, mũi tên, cờ, bút vẽ, path, đường cong', detail: 'Vẽ tay và vẽ nhiều điểm' },
        { name: 'Anchored VWAP và volume profile theo khoảng', detail: 'Đọc nến của biểu đồ' },
        { name: 'Tẩy, zoom vùng, nam châm mạnh, phím tắt', detail: 'Alt+T, Alt+H, Alt+J, Alt+V, Alt+C, Alt+F' },
      ],
      scales: [
        { name: 'Đi tới ngày; khoảng 1D tới All', detail: 'Không giới hạn thu nhỏ' },
        { name: 'Múi giờ IANA có giờ mùa hè', detail: 'Hoặc múi giờ của chính sàn' },
        { name: 'Khung thời gian bất kỳ, và nến tick', detail: '7m, 90m, 2d dựng từ khung nguồn có; 100T từ các giao dịch' },
        { name: 'Thang trái và phải; log, đảo ngược và % theo từng pane', detail: 'Thang trái cho overlay hoặc lặp lại thang giá' },
        { name: 'So sánh mã, spread và ratio', detail: 'Trên thang hoặc pane riêng, khớp theo thời gian' },
        { name: 'Giờ giao dịch mở rộng', detail: 'Theo giờ phiên của mã' },
        { name: 'Định dạng giá và thời gian', detail: 'priceFormat dạng hàm hoặc phân số như 1/32; timeFormatter' },
        { name: 'Thang giá theo số lẻ và bước giá của mã', detail: 'pricePrecision, minTick: cổ phiếu có bước giá 10 không bao giờ hiện 21.705' },
        { name: 'Đường cao và thấp, giá mua và giá bán', detail: 'Giá mua và giá bán lấy từ tick của nguồn dữ liệu' },
        { name: 'Mốc sự kiện trên biểu đồ', detail: 'signalMarkerHover, signalMarkerClick' },
      ],
      data: [
        { name: 'Nguồn dữ liệu có sẵn và nguồn của bạn', detail: 'Binance, Bybit, Coinbase, Kraken, mock; WebSocketAdapter, PollingAdapter' },
        { name: 'Tải thêm lịch sử khi kéo sang trái', detail: 'fetchHistoryBefore' },
        { name: 'Tìm mã kèm thông tin', detail: 'searchSymbols, resolveSymbol: số lẻ, bước giá, phiên, múi giờ' },
        { name: 'Thông tin mã biết được sau khi kết nối', detail: 'Sự kiện symbolInfo của adapter' },
        { name: 'Sổ lệnh dạng thang', detail: 'Khối lượng mua và bán theo mức giá; bấm để đặt lệnh' },
        { name: 'Giá trực tiếp cho watchlist', detail: 'subscribeQuotes, setQuotes, getQuote' },
        { name: 'Tin tức và trạng thái thị trường', detail: 'fetchNews; đếm ngược tới giờ mở hay đóng cửa' },
        { name: 'Quy định của sàn', detail: 'setMarket: bước giá theo vùng giá, giá trần và giá sàn trong ngày, lô, phiên giao dịch; HOSE, HNX, UPCoM và hợp đồng tương lai VN30' },
      ],
      trading: [
        { name: 'Lệnh và vị thế trên biểu đồ', detail: 'Kéo để sửa; huỷ, đóng và đảo vị thế ngay trên đường' },
        { name: 'Dấu khớp lệnh', detail: 'Lý do và lãi/lỗ trong executionFill' },
        { name: 'Phiếu đặt lệnh', detail: 'Khối lượng, loại lệnh, cắt lỗ và chốt lời, hiệu lực, kiểm tra ngay khi nhập; bước giá, giá trần, giá sàn và lô của sàn' },
        { name: 'Bảng tài khoản', detail: 'Vị thế có lãi/lỗ trực tiếp, lệnh chờ, lịch sử khớp' },
        { name: 'Tín hiệu và vùng lệnh', detail: 'Khoá style markers.*, tradeZones.*' },
        { name: 'Backtest và chỉ số rủi ro', detail: '@tradecanvas/analytics: phí, trượt giá, Sharpe, Sortino, Calmar, sụt giảm' },
      ],
      alerts: [
        { name: 'Cảnh báo không chỉ theo mức giá', detail: 'Đường cắt đường, biến động N% trong N nến, khi đóng nến, có hạn dùng' },
        { name: 'Replay theo bước nhỏ hơn', detail: 'Khung lớn được phát lại từ nến nhỏ' },
        { name: 'Giao dịch giấy khi replay', detail: 'Lệnh khớp theo giá đang phát lại' },
        { name: 'Replay trên lưới nhiều biểu đồ', detail: 'Chạy đồng bộ' },
        { name: 'Replay cho ứng dụng', detail: 'startTime, hideHistory, duration, mốc hiện dần theo replay, replayComplete' },
      ],
      workspace: [
        { name: 'Lưới widget đồng bộ', detail: 'Tối đa 6, chung mã, khung thời gian, crosshair, thời gian và hình vẽ' },
        { name: 'Layout có tên, lưu ở nơi của bạn', detail: 'Lưu, mở, đổi tên, tự lưu; LayoutStorage cho máy chủ' },
        { name: 'Hoàn tác và làm lại cho mọi thứ', detail: 'Hình vẽ, chỉ báo, cài đặt và loại biểu đồ; recordUndo' },
        { name: 'Menu chuột phải theo vùng', detail: 'Hình vẽ, vùng giá, pane, trục giá, trục thời gian' },
        { name: 'Watchlist', detail: 'Nhiều danh sách, kéo để sắp xếp' },
        { name: 'Sự kiện cho ứng dụng', detail: 'symbolChange, timeframeChange, ordersChange, executionFill, styleChange và nhiều hơn' },
      ],
      customization: [
        { name: 'Bảy kiểu giao diện cho widget', detail: 'Graphite, Modern, Print, Studio, Terminal, Capsule, Desk; ui và setUI; biến CSS --tcw-*' },
        { name: 'Giao diện biểu đồ theo khoá', detail: 'applyOverrides trên 122 khoá có kiểu, ở lớp ứng dụng và lớp người dùng' },
        { name: 'Settings chỉnh được mọi khoá', detail: 'Tab style theo loại biểu đồ đang xem, tab giao dịch' },
        { name: '139 công tắc tính năng', detail: 'features, setFeatures, isFeatureOn; đổi được khi đang chạy' },
        { name: 'Thành phần của riêng bạn trong widget', detail: 'Nút và dropdown trên toolbar, nút sidebar, mục thanh trạng thái, slot, mục menu' },
        { name: 'Phím tắt của riêng bạn', detail: 'addHotkey theo bố cục bàn phím' },
      ],
      access: [
        { name: 'Widget bằng 30 ngôn ngữ', detail: 'Tiếng Ả Rập, Do Thái và Ba Tư hiển thị phải sang trái' },
        { name: 'Trình đọc màn hình và bàn phím', detail: 'Tóm tắt biểu đồ, đọc từng nến, hộp thoại dùng bằng bàn phím' },
        { name: 'Tài liệu bằng sáu ngôn ngữ, trang web bằng mười bốn', detail: 'English, Tiếng Việt, 简体中文, 日本語, 한국어, Español' },
      ],
      developers: [
        { name: 'Component cho React, Vue và Svelte', detail: 'Props phản ứng: overrides, indicators, features' },
        { name: 'Plugin', detail: 'Chỉ báo, công cụ vẽ, loại biểu đồ và overlay; overlayScale và getPriceStep để vẽ theo lưới giá' },
        { name: 'Tài liệu cho coding agent', detail: 'llms.txt, llms-full.txt và một agent skill' },
      ],
    },

    limitsTitle: 'Giới hạn đã biết',
    limits: [
      'Canvas 2D vẫn là bộ vẽ mặc định cho tới khi WebGL được thử trên nhiều thiết bị hơn; tốc độ khung hình trên Safari và màn hình 5K chưa được đo.',
      'Ở tỉ lệ điểm ảnh 2 với biểu đồ 2560×1400, riêng việc trình duyệt ghép các lớp đã mất khoảng 23 ms trên GPU tích hợp, nên khung hình WebGL ở đó trung bình 29 ms.',
      'Khung tick được dựng từ các giao dịch gần đây mà nguồn dữ liệu trả về; không tải được lịch sử tick cũ hơn.',
      'Volume delta và CVD được ước tính từ nến, không theo chiều của từng giao dịch.',
      'Tối đa 8 biểu đồ trên một trang vẽ bằng WebGL cùng lúc; các biểu đồ còn lại vẽ bằng Canvas 2D.',
    ],
  },

  business: {
    metaTitle: 'Cho doanh nghiệp — TradeCanvas',
    description:
      'TradeCanvas trong sản phẩm thương mại: giấy phép MIT, không logo trên chart, không cần đăng ký, không gửi dữ liệu đi đâu. Những gì bộ phận IT hay hỏi, kèm nguồn kiểm chứng, và chương trình đối tác đầu tiên.',
    eyebrow: 'Cho doanh nghiệp',
    title: 'Chart giao dịch mang thương hiệu của chính bạn.',
    lede: 'TradeCanvas dùng giấy phép MIT. Đưa vào sản phẩm thương mại, sửa theo ý, tự host: khách hàng của bạn chỉ thấy thương hiệu của bạn, và dữ liệu nằm trên máy chủ của bạn.',
    ctaContact: 'Liên hệ',
    ctaAudit: 'Xem báo cáo audit',

    freeTitle: 'Miễn phí, cho mọi mục đích',
    free: [
      {
        title: 'Không logo trên chart',
        body: 'TradeCanvas không vẽ gì của mình lên chart hay widget. Giấy phép MIT chỉ yêu cầu giữ văn bản giấy phép đi kèm mã nguồn.',
      },
      {
        title: 'Không gửi gì đi đâu',
        body: 'Thư viện không có telemetry. Nó chỉ mở kết nối qua một bộ kết nối dữ liệu do bạn khởi động: một trong các nguồn sàn có sẵn, hoặc của chính bạn.',
      },
      {
        title: 'Không xin phép, không chờ duyệt',
        body: 'npm install là xong, mọi tính năng trong báo cáo audit đều dùng được, kể cả bảng lệnh, biểu đồ độ sâu và heatmap.',
      },
      {
        title: 'Toàn bộ mã nguồn',
        body: 'Đọc, sửa, fork tuỳ ý. MIT không đặt điều kiện gì lên mã của bạn: mã đó vẫn là của bạn, và vẫn đóng nếu bạn muốn.',
      },
    ],

    reviewTitle: 'Sẵn sàng cho kiểm toán IT',
    reviewLede: 'Những gì một đợt đánh giá bảo mật hay đánh giá nhà cung cấp thường hỏi, và nơi kiểm chứng từng câu trả lời.',
    reviewHtml: [
      'Không có thư viện bên thứ ba khi chạy: gói chart chỉ phụ thuộc vào core và commons của chính TradeCanvas.',
      'Không dùng <code>eval</code> hay <code>new Function</code>, nên chạy được dưới Content Security Policy không có <code>unsafe-eval</code>.',
      "Widget chèn một thẻ <code>&lt;style&gt;</code> và vẽ biểu tượng trong ô nhập và ô đánh dấu của nó bằng ảnh <code>data:</code>, nên trang chứa nó cần <code>style-src 'unsafe-inline'</code> và <code>img-src data:</code>; <code>Chart</code> không giao diện thì không cần thứ nào trong hai.",
      'Lỗi bảo mật được báo riêng tư và được phản hồi trong vòng một tuần.',
      'Mọi pull request đều được build, kiểm tra kiểu và chạy test trên CI: hơn 3.000 unit test.',
      'Các bản phát hành được GitHub Actions publish từ repository, không phải từ máy của lập trình viên.',
      'Chrome 80+, Firefox 80+, Safari 14+ và Edge 80+.',
      'Giấy phép: MIT, một trang.',
    ],
    source: 'Nguồn',

    dataTitle: 'Dữ liệu của bạn, máy chủ của bạn',
    dataHtml:
      'Chart vẽ những nến, tick và lệnh mà bạn đưa vào. Kết nối backend của bạn bằng một <code>DataAdapter</code>, hoặc một <code>WebSocketAdapter</code> với URL, hàm lấy lịch sử và hàm đọc tin nhắn; lệnh được gửi đi qua execution adapter của bạn. Tài liệu Realtime và Trading hướng dẫn cách làm.',
    dataDocs: 'Tài liệu Realtime',
    tradingDocs: 'Tài liệu Trading',

    partnerTitle: 'Đối tác đầu tiên',
    partnerLede:
      'Chúng tôi đang tìm những công ty chứng khoán, nền tảng giao dịch và đội fintech đầu tiên đưa TradeCanvas đến khách hàng của họ.',
    partnerGetTitle: 'Bạn nhận được',
    partnerGet: [
      'Hỗ trợ kết nối nguồn dữ liệu và luồng lệnh của bạn',
      'Lỗi bạn gặp được ưu tiên sửa trước',
      'Tiếng nói trong việc làm gì tiếp theo',
    ],
    partnerGiveTitle: 'Chúng tôi cần ở bạn',
    partnerGive: ['Góp ý trong lúc bạn xây dựng', 'Cho phép nêu tên bạn là người dùng khi sản phẩm đã chạy'],
    partnerNote:
      'Hỗ trợ trả phí, với thời gian phản hồi ghi trong hợp đồng, hỗ trợ dài hạn cho một phiên bản lớn và module làm riêng, sẽ có sau. Nếu bạn cần ngay, cứ nói với chúng tôi.',

    contactTitle: 'Liên hệ',
    contactLede: 'Cho chúng tôi biết bạn là ai, đang xây dựng gì và cho thị trường nào.',
    contactPublic: 'Câu hỏi về mã nguồn nên hỏi công khai, trong mục issues trên GitHub.',

    faqTitle: 'Câu hỏi thường gặp',
    faq: [
      {
        q: 'Chúng tôi có phải hiển thị tên hay logo TradeCanvas không?',
        a: 'Không. Chỉ cần giữ văn bản giấy phép đi kèm mã nguồn, như nó vốn có sẵn trong node_modules; không có gì phải hiện trên màn hình.',
      },
      {
        q: 'Chúng tôi có phải công khai mã nguồn của mình không?',
        a: 'Không. MIT không đặt điều kiện gì lên phần mã xung quanh nó.',
      },
      {
        q: 'Giấy phép có thể bị đổi ngang không?',
        a: 'Mọi phiên bản đã phát hành đều là MIT và giữ nguyên MIT: giấy phép của một bản đã phát hành không thể bị thu hồi.',
      },
    ],
  },

  backtest: {
    title: 'Backtest trực tiếp — giao cắt SMA(10/30)',
    subtitle: '365 ngày dữ liệu giá tổng hợp, vốn ban đầu $10k, phí 0,05%, trượt giá 0,03%.',
    play: 'Phát',
    pause: 'Tạm dừng',
    replay: 'Phát lại',
    end: 'Cuối',
    running: 'Đang chạy backtest…',
    failed: 'Lỗi: {error}',
    bar: 'Nến {index}/{total}',
    totalReturn: 'Tổng lợi nhuận',
    maxDrawdown: 'Sụt giảm tối đa',
    winRate: 'Tỷ lệ thắng',
    profitFactor: 'Hệ số lợi nhuận',
    trades: 'Số giao dịch',
  },

  error: {
    notFound: 'Không tìm thấy trang',
    notFoundText: 'Trang này không tồn tại hoặc đã được chuyển đi.',
    other: 'Đã có lỗi xảy ra',
    otherText: 'Không hiển thị được trang này. Hãy thử lại, hoặc quay về trang chủ.',
    home: 'Về trang chủ',
    docs: 'Mở tài liệu',
  },

  docs: {
    titleSuffix: 'Tài liệu TradeCanvas',
    navLabel: 'Điều hướng tài liệu',
    groups: {
      start: 'Bắt đầu',
      chart: 'Biểu đồ',
      trading: 'Giao dịch',
    },
    pages: {
      'getting-started': 'Bắt đầu',
      frameworks: 'Framework',
      embed: 'Widget nhúng',
      migration: 'Chuyển sang 2.0',
      'migration-3': 'Chuyển sang 3.0',
      'from-tradingview': 'Chuyển từ TradingView',
      'how-it-works': 'Cách hoạt động',
      api: 'Tham chiếu API',
      styling: 'Giao diện',
      customization: 'Tùy biến',
      'chart-types': 'Loại biểu đồ',
      indicators: 'Chỉ báo',
      'drawing-tools': 'Công cụ vẽ',
      plugins: 'Plugin',
      scripts: 'Script',
      performance: 'Hiệu năng',
      trading: 'Lớp phủ giao dịch',
      finance: 'Biểu đồ tài chính',
      realtime: 'Thời gian thực & Phát lại',
      analytics: 'Phân tích',
    },
    notTranslated: 'Trang này chưa được dịch, nên đang hiển thị bằng tiếng Anh.',
  },
};

export default vi;
