export type Locale = 'en' | 'vi';

export interface CopyBundle {
  nav: {
    studio: string;
    anatomy: string;
    audition: string;
    collection: string;
    bag: string;
    themeDark: string;
    themeLight: string;
    soundOn: string;
    soundOff: string;
  };
  hero: {
    eyebrow: string;
    titleLine1: string;
    titleItalic: string;
    subtitle: string;
    interactiveHint: string;
    explodeOn: string;
    explodeOff: string;
    wireframeOn: string;
    wireframeOff: string;
    presets: {
      hero: string;
      crown: string;
      core: string;
      exploded: string;
    };
    configuratorTitle: string;
    finishLabel: string;
    standLabel: string;
    engravingLabel: string;
    engravingPlaceholder: string;
    engravingHint: string;
    platePreview: string;
    totalLabel: string;
    addToBag: string;
    addedConfirm: string;
    shippingNote: string;
  };
  marquee: string[];
  anatomy: {
    eyebrow: string;
    title: string;
    titleItalic: string;
    subtitle: string;
    scrollProgress: string;
    explodedDepth: string;
    activeAssembly: string;
    dragHint: string;
  };
  audition: {
    eyebrow: string;
    title: string;
    titleItalic: string;
    subtitle: string;
    playBtn: string;
    pauseBtn: string;
    volumeLabel: string;
    statusIdle: string;
    statusActive: string;
    profileTitle: string;
    profiles: {
      flat: { code: string; name: string; desc: string; eqTag: string };
      warm: { code: string; name: string; desc: string; eqTag: string };
      spatial: { code: string; name: string; desc: string; eqTag: string };
    };
    telemetry: {
      sampleRate: string;
      peakDb: string;
      dspEngine: string;
    };
  };
  collection: {
    eyebrow: string;
    title: string;
    titleItalic: string;
    subtitle: string;
    categories: {
      all: string;
      speakers: string;
      personal: string;
      studio: string;
      accessories: string;
    };
    sortLabel: string;
    sortOptions: {
      featured: string;
      priceAsc: string;
      priceDesc: string;
    };
    quickView: string;
    addToBag: string;
    added: string;
  };
  quickView: {
    close: string;
    finishSelect: string;
    freqTitle: string;
    specsTitle: string;
    addToBag: string;
    warranty: string;
  };
  cart: {
    title: string;
    emptyTitle: string;
    emptySub: string;
    exploreBtn: string;
    courierUnlocked: string;
    courierRemainingPrefix: string;
    courierRemainingSuffix: string;
    voucherLabel: string;
    voucherPlaceholder: string;
    voucherApply: string;
    voucherRemove: string;
    voucherHints: string;
    subtotal: string;
    discount: string;
    shipping: string;
    shippingFree: string;
    total: string;
    checkoutBtn: string;
    engravingTag: string;
    remove: string;
  };
  checkout: {
    title: string;
    step1: string;
    step2: string;
    step3: string;
    fillDemo: string;
    fillDemoCard: string;
    fields: {
      fullName: string;
      email: string;
      phone: string;
      address: string;
      city: string;
      country: string;
      postalCode: string;
      cardHolder: string;
      cardNumber: string;
      expiry: string;
      cvv: string;
    };
    continuePayment: string;
    backShipping: string;
    completeOrder: string;
    cardFlipHint: string;
    cert: {
      eyebrow: string;
      title: string;
      subtitle: string;
      serialLabel: string;
      hashLabel: string;
      ownerLabel: string;
      issuedLabel: string;
      ledgerTitle: string;
      printBtn: string;
      doneBtn: string;
    };
  };
  footer: {
    manifesto: string;
    atelierTitle: string;
    atelierLines: string[];
    craftTitle: string;
    craftLines: string[];
    credits: string;
    rights: string;
  };
  cursor: {
    explore: string;
    drag3d: string;
    audition: string;
    quickView: string;
    addToBag: string;
  };
}

export const COPY: Record<Locale, CopyBundle> = {
  en: {
    nav: {
      studio: 'Configurator',
      anatomy: 'Anatomy',
      audition: 'Audition Lab',
      collection: 'Collection',
      bag: 'Bag',
      themeDark: 'Atelier Obsidian',
      themeLight: 'Gallery Alabaster',
      soundOn: 'Tactile Detent On',
      soundOff: 'Tactile Detent Off'
    },
    hero: {
      eyebrow: 'SERIES 01 / REFERENCE SPATIAL HARDWARE',
      titleLine1: 'Sculpted',
      titleItalic: 'Silence.',
      subtitle:
        'Machined from solid aerospace titanium, brass, and kiln-fired ceramic. Experience 360-degree phase-coherent spatial audio engineered as a permanent architectural object.',
      interactiveHint: 'Drag to orbit 3D hardware',
      explodeOn: 'Assemble',
      explodeOff: 'Exploded View',
      wireframeOn: 'PBR Studio',
      wireframeOff: 'CAD Wireframe',
      presets: {
        hero: 'Hero 3/4',
        crown: 'Rotary Crown',
        core: 'Driver Core',
        exploded: 'Exploded CAD'
      },
      configuratorTitle: 'Bespoke Studio Configurator',
      finishLabel: '01 / Surface Metallurgy',
      standLabel: '02 / Acoustic Isolation',
      engravingLabel: '03 / Laser Spec-Plate Engraving',
      engravingPlaceholder: 'STUDIO EDITION',
      engravingHint: 'Up to 16 uppercase characters. Complimentary precision fiber-laser mark.',
      platePreview: 'LIVE PLATE PREVIEW',
      totalLabel: 'Bespoke Total',
      addToBag: 'Add Bespoke Edition to Bag',
      addedConfirm: 'Added to Shopping Bag',
      shippingNote: 'Complimentary white-glove insured air courier on orders over $1,500.'
    },
    marquee: [
      'PURE BERYLLIUM ACOUSTIC LENS',
      '0.005MM CNC AEROSPACE TOLERANCE',
      '640W TRI-AMPED GaN ARCHITECTURE',
      '360-DEGREE PHASE-COHERENT WAVEGUIDE',
      'HAND-ASSEMBLED IN LIMITED SERIALIZED BATCHES',
      '32-BIT FLOATING POINT ROOM CALIBRATION'
    ],
    anatomy: {
      eyebrow: 'INTERNAL ACOUSTIC ENGINEERING',
      title: 'Five Layers of',
      titleItalic: 'Zero-Resonance Precision.',
      subtitle:
        'Scroll through the vertical elevation axis to separate AETHER ONE into its five machined acoustic sub-assemblies in real time.',
      scrollProgress: 'EXPLOSION AXIS',
      explodedDepth: 'AXIAL SEPARATION',
      activeAssembly: 'ACTIVE SUB-ASSEMBLY',
      dragHint: 'Scroll to expand layers or drag 3D model to inspect tolerances'
    },
    audition: {
      eyebrow: 'WEB AUDIO API / LIVE DSP AUDITION LAB',
      title: 'Hear the',
      titleItalic: 'Acoustic Signature.',
      subtitle:
        'Synthesized live in your browser with real biquad filtering, stereo convolution reverb, and 60fps FFT harmonic field telemetry. Switch DSP voicings instantaneously.',
      playBtn: 'Audition Aether One',
      pauseBtn: 'Silence Audition',
      volumeLabel: 'Master Output',
      statusIdle: 'STANDBY / CLICK TO SYNTHESIZE SPATIAL FIELD',
      statusActive: 'LIVE DSP STREAM / 48 kHz FLOAT32 ACTIVE',
      profileTitle: 'DSP Voicing Profile',
      profiles: {
        flat: {
          code: '01',
          name: 'Flat Studio Reference',
          desc: 'Phase-linear analytical neutrality with tight studio room reflection and zero tonal coloration.',
          eqTag: '0.0 dB LINEAR / NEUTRAL'
        },
        warm: {
          code: '02',
          name: 'Warm Analog Tube',
          desc: 'Lush +5.5 dB low-end shelf warmth, silky rolled-off upper harmonics, and even-order triode sheen.',
          eqTag: '+5.5 dB LOW / SILK HIGHS'
        },
        spatial: {
          code: '03',
          name: '360° Spatial Concert Hall',
          desc: 'Expansive synthetic binaural convolution tail with dynamic horizontal panning and elevated air band.',
          eqTag: 'BINAURAL HALL / 360° SWEEP'
        }
      },
      telemetry: {
        sampleRate: 'SAMPLE CLOCK',
        peakDb: 'HARMONIC ENERGY',
        dspEngine: 'ACTIVE FILTER'
      }
    },
    collection: {
      eyebrow: 'THE PERMANENT COLLECTION',
      title: 'Six Instruments of',
      titleItalic: 'Industrial Clarity.',
      subtitle:
        'Select any finish swatch directly on an object to inspect real-time surface metallurgy, or open Quick View for measured 20Hz-20kHz frequency response charts.',
      categories: {
        all: 'All Objects',
        speakers: 'Speakers',
        personal: 'Personal Audio',
        studio: 'Studio DAC & Tools',
        accessories: 'Accessories'
      },
      sortLabel: 'Sort',
      sortOptions: {
        featured: 'Curated Order',
        priceAsc: 'Price: Low to High',
        priceDesc: 'Price: High to Low'
      },
      quickView: 'Quick View',
      addToBag: 'Add to Bag',
      added: 'In Bag'
    },
    quickView: {
      close: 'Close',
      finishSelect: 'Select Surface Finish',
      freqTitle: 'Measured Anechoic Response (20 Hz - 20 kHz)',
      specsTitle: 'Technical Architecture',
      addToBag: 'Add Instrument to Bag',
      warranty: '5-Year Atelier Warranty & Serialized Certificate Included'
    },
    cart: {
      title: 'Shopping Bag',
      emptyTitle: 'Your bag is currently empty.',
      emptySub: 'Configure AETHER ONE in 3D or curate instruments from the permanent collection.',
      exploreBtn: 'Explore Collection',
      courierUnlocked: 'Complimentary White-Glove Insured Courier Unlocked',
      courierRemainingPrefix: 'Add',
      courierRemainingSuffix: 'more for complimentary insured courier',
      voucherLabel: 'Atelier Privilege Code',
      voucherPlaceholder: 'Enter code (e.g. AETHER15)',
      voucherApply: 'Apply',
      voucherRemove: 'Remove',
      voucherHints: 'Active studio codes:',
      subtotal: 'Subtotal',
      discount: 'Privilege Savings',
      shipping: 'Insured Air Courier',
      shippingFree: 'Complimentary',
      total: 'Total Due',
      checkoutBtn: 'Proceed to Express Checkout',
      engravingTag: 'ENGRAVED',
      remove: 'Remove'
    },
    checkout: {
      title: 'Express Atelier Checkout',
      step1: '01 / Concierge Shipping',
      step2: '02 / Metallic Card Payment',
      step3: '03 / Authenticity Certificate',
      fillDemo: 'Fill Demo Concierge Details',
      fillDemoCard: 'Fill Demo Black Card',
      fields: {
        fullName: 'Recipient Full Name',
        email: 'Private Concierge Email',
        phone: 'Telephone',
        address: 'Street & Residence / Studio',
        city: 'City',
        country: 'Country',
        postalCode: 'Postal Code',
        cardHolder: 'Cardholder Name',
        cardNumber: 'Card Number',
        expiry: 'Expiry (MM/YY)',
        cvv: 'Security Code (CVV)'
      },
      continuePayment: 'Continue to Payment',
      backShipping: 'Back to Shipping',
      completeOrder: 'Authorize & Mint Certificate',
      cardFlipHint: 'Move pointer across card to tilt. Focus CVV to rotate rear magnetic panel.',
      cert: {
        eyebrow: 'OFFICIAL DIGITAL AUTHENTICITY CERTIFICATE',
        title: 'Commission Confirmed.',
        subtitle:
          'Your bespoke Aether Acoustics hardware order is serialized and cryptographically sealed for atelier fabrication.',
        serialLabel: 'SERIALIZED BUILD NUMBER',
        hashLabel: 'CRYPTOGRAPHIC RECEIPT HASH',
        ownerLabel: 'COMMISSIONED FOR',
        issuedLabel: 'ISSUED TIMESTAMP',
        ledgerTitle: 'Serialized Order Ledger',
        printBtn: 'Print Certificate',
        doneBtn: 'Return to Atelier'
      }
    },
    footer: {
      manifesto:
        'AETHER ACOUSTICS designs permanent acoustic architecture for listeners who treat silence and sound with equal reverence.',
      atelierTitle: 'ATELIER LOCATIONS',
      atelierLines: ['ZURICH / BAHNHOFSTRASSE 42', 'TOKYO / AOYAMA PAVILION', 'HO CHI MINH CITY / LAB 03'],
      craftTitle: 'ENGINEERING STANDARDS',
      craftLines: ['ISO-3745 ANECHOIC VERIFIED', 'FIVE-YEAR BILLET WARRANTY', 'CARBON-NEUTRAL COURIER'],
      credits: 'Crafted by Truong Van Tinh (tvt987) — Principal Full-Stack & Creative Systems Showcase',
      rights: '© 2026 AETHER ACOUSTICS ATELIER. ALL RIGHTS RESERVED.'
    },
    cursor: {
      explore: 'EXPLORE',
      drag3d: 'DRAG 3D',
      audition: 'AUDITION',
      quickView: 'QUICK VIEW',
      addToBag: 'ADD TO BAG'
    }
  },
  vi: {
    nav: {
      studio: 'Tùy Biến 3D',
      anatomy: 'Cấu Trúc',
      audition: 'Phòng Nghe DSP',
      collection: 'Bộ Sưu Tập',
      bag: 'Túi Hàng',
      themeDark: 'Atelier Hắc Diện',
      themeLight: 'Phòng Trưng Bày Thạch Cao',
      soundOn: 'Bật Tiếng Khấc Cơ Khí',
      soundOff: 'Tắt Tiếng Khấc Cơ Khí'
    },
    hero: {
      eyebrow: 'DÒNG 01 / THIẾT BỊ ÂM THANH KHÔNG GIAN THAM CHIẾU',
      titleLine1: 'Điêu Khắc',
      titleItalic: 'Tĩnh Lặng.',
      subtitle:
        'Phay CNC nguyên khối từ titan hàng không, đồng thau ánh lụa và gốm khoáng nung mờ. Trải nghiệm âm thanh không gian đồng pha 360 độ được chế tác như một tác phẩm kiến trúc vĩnh cửu.',
      interactiveHint: 'Kéo để xoay thiết bị 3D',
      explodeOn: 'Lắp Ghép Lại',
      explodeOff: 'Chế Độ Bóc Tách',
      wireframeOn: 'Chế Độ PBR Studio',
      wireframeOff: 'Lưới Kỹ Thuật CAD',
      presets: {
        hero: 'Góc 3/4 Chuẩn',
        crown: 'Núm Xoay Đỉnh',
        core: 'Lõi Củ Loa',
        exploded: 'Bóc Tách CAD'
      },
      configuratorTitle: 'Trình Chế Tác Bespoke 3D',
      finishLabel: '01 / Hoàn Thiện Kim Loại',
      standLabel: '02 / Hệ Thống Cách Ly Rung',
      engravingLabel: '03 / Khắc Laser Tấm Thông Số',
      engravingPlaceholder: 'BAN GIOI HAN',
      engravingHint: 'Tối đa 16 ký tự in hoa. Khắc laser sợi quang miễn phí trực tiếp lên tấm định danh.',
      platePreview: 'XEM TRƯỚC TẤM KHẮC',
      totalLabel: 'Giá Chế Tác Riêng',
      addToBag: 'Thêm Bản Chế Tác Vào Túi',
      addedConfirm: 'Đã Thêm Vào Túi Hàng',
      shippingNote: 'Miễn phí chuyển phát hàng không bảo hiểm cao cấp cho đơn từ $1,500.'
    },
    marquee: [
      'THẤU KÍNH TÁN ÂM BERYLLIUM TINH KHIẾT',
      'SAI SỐ PHAY CNC HÀNG KHÔNG 0.005MM',
      'KHUẾCH ĐẠI BA ĐƯỜNG TIẾNG 640W GaN',
      'ỐNG DẪN SÓNG ĐỒNG PHA 360 ĐỘ',
      'LẮP RÁP THỦ CÔNG THEO LÔ ĐỊNH DANH SỐ SERI',
      'CÂN CHỈNH PHÒNG DSP 32-BIT DẤU PHẨY ĐỘNG'
    ],
    anatomy: {
      eyebrow: 'KỸ THUẬT ÂM HỌC NỘI BỘ',
      title: 'Năm Tầng Kiến Trúc',
      titleItalic: 'Triệt Tiêu Cộng Hưởng.',
      subtitle:
        'Cuộn trang dọc theo trục kỹ thuật để tách rời AETHER ONE thành năm phân hệ cơ khí âm học chính xác theo thời gian thực.',
      scrollProgress: 'TRỤC BÓC TÁCH',
      explodedDepth: 'ĐỘ TÁCH TẦNG',
      activeAssembly: 'PHÂN HỆ ĐANG HIỂN THỊ',
      dragHint: 'Cuộn để mở rộng tầng cơ khí hoặc kéo mô hình 3D để quan sát dung sai'
    },
    audition: {
      eyebrow: 'WEB AUDIO API / PHÒNG THỬ ÂM DSP TRỰC TIẾP',
      title: 'Cảm Nhận',
      titleItalic: 'Chất Âm Đặc Trưng.',
      subtitle:
        'Tổng hợp trực tiếp ngay trên trình duyệt bằng bộ lọc Biquad thực, hồi âm tích chập không gian và đồ họa phổ sóng FFT 60fps. Chuyển đổi tức thì 3 cấu hình DSP.',
      playBtn: 'Nghe Thử Aether One',
      pauseBtn: 'Dừng Phát Âm',
      volumeLabel: 'Âm Lượng Tổng',
      statusIdle: 'CHẾ ĐỘ CHỜ / NHẤN ĐỂ TỔNG HỢP TRƯỜNG ÂM KHÔNG GIAN',
      statusActive: 'LUỒNG DSP TRỰC TIẾP / 48 kHz FLOAT32 ĐANG CHẠY',
      profileTitle: 'Cấu Hình Chất Âm DSP',
      profiles: {
        flat: {
          code: '01',
          name: 'Tham Chiếu Phòng Thu Phẳng',
          desc: 'Độ trung thực tuyến tính tuyệt đối, phản xạ phòng chặt chẽ và không pha màu âm sắc.',
          eqTag: '0.0 dB TUYẾN TÍNH / TRUNG TÍNH'
        },
        warm: {
          code: '02',
          name: 'Đèn Analog Ấm Áp',
          desc: 'Tăng cường +5.5 dB dải trầm mượt mà, làm dịu dải cao ánh lụa và họa âm bậc chẵn giàu cảm xúc.',
          eqTag: '+5.5 dB TRẦM / CAO ÁNH LỤA'
        },
        spatial: {
          code: '03',
          name: 'Nhà Hát Không Gian 360°',
          desc: 'Đuôi hồi âm tích chập hai tai rộng mở kết hợp quét trường âm ngang động và dải không khí thoáng đạt.',
          eqTag: 'HỒI ÂM NHÀ HÁT / QUÉT 360°'
        }
      },
      telemetry: {
        sampleRate: 'XUNG LẤY MẪU',
        peakDb: 'NĂNG LƯỢNG HỌA ÂM',
        dspEngine: 'BỘ LỌC ĐANG CHẠY'
      }
    },
    collection: {
      eyebrow: 'BỘ SƯU TẬP VĨNH CỬU',
      title: 'Sáu Tác Phẩm',
      titleItalic: 'Cơ Khí Thuần Khiết.',
      subtitle:
        'Chạm vào các mẫu hoàn thiện ngay trên từng thẻ sản phẩm để đổi sắc kim loại tức thì, hoặc mở Xem Nhanh để kiểm tra đồ thị đáp tuyến tần số 20Hz-20kHz.',
      categories: {
        all: 'Tất Cả Thiết Bị',
        speakers: 'Hệ Thống Loa',
        personal: 'Âm Thanh Cá Nhân',
        studio: 'DAC & Studio',
        accessories: 'Phụ Kiện CNC'
      },
      sortLabel: 'Sắp xếp',
      sortOptions: {
        featured: 'Thứ Tự Giám Tuyển',
        priceAsc: 'Giá: Thấp Đến Cao',
        priceDesc: 'Giá: Cao Đến Thấp'
      },
      quickView: 'Xem Nhanh',
      addToBag: 'Thêm Vào Túi',
      added: 'Đã Thêm'
    },
    quickView: {
      close: 'Đóng',
      finishSelect: 'Chọn Hoàn Thiện Bề Mặt',
      freqTitle: 'Đáp Tuyến Tần Số Phòng Tiêu Âm (20 Hz - 20 kHz)',
      specsTitle: 'Thông Số Kỹ Thuật',
      addToBag: 'Thêm Thiết Bị Vào Túi Hàng',
      warranty: 'Bảo Hành Atelier 5 Năm & Chứng Thư Xác Thực Số Seri Đi Kèm'
    },
    cart: {
      title: 'Túi Hàng Atelier',
      emptyTitle: 'Túi hàng của bạn đang trống.',
      emptySub: 'Hãy tùy biến AETHER ONE bằng 3D hoặc chọn thiết bị từ Bộ Sưu Tập Vĩnh Cửu.',
      exploreBtn: 'Khám Phá Bộ Sưu Tập',
      courierUnlocked: 'Đã Mở Khóa Chuyển Phát Hàng Không Bảo Hiểm Miễn Phí',
      courierRemainingPrefix: 'Thêm',
      courierRemainingSuffix: 'nữa để nhận chuyển phát bảo hiểm miễn phí',
      voucherLabel: 'Mã Đặc Quyền Atelier',
      voucherPlaceholder: 'Nhập mã (vd: AETHER15)',
      voucherApply: 'Áp Dụng',
      voucherRemove: 'Gỡ Mã',
      voucherHints: 'Mã đặc quyền đang hiệu lực:',
      subtotal: 'Tạm Tính',
      discount: 'Ưu Đãi Đặc Quyền',
      shipping: 'Vận Chuyển Bảo Hiểm',
      shippingFree: 'Miễn Phí',
      total: 'Tổng Thanh Toán',
      checkoutBtn: 'Tiến Hành Thanh Toán Nhanh',
      engravingTag: 'KHẮC LASER',
      remove: 'Xóa'
    },
    checkout: {
      title: 'Thanh Toán Atelier 3 Bước',
      step1: '01 / Giao Nhận Cao Cấp',
      step2: '02 / Thẻ Kim Loại 3D',
      step3: '03 / Chứng Thư Xác Thực',
      fillDemo: 'Điền Nhanh Dữ Liệu Mẫu',
      fillDemoCard: 'Điền Nhanh Thẻ Black Card',
      fields: {
        fullName: 'Họ Và Tên Người Nhận',
        email: 'Email Liên Hệ Riêng',
        phone: 'Số Điện Thoại',
        address: 'Địa Chỉ Nhà Riêng / Studio',
        city: 'Thành Phố',
        country: 'Quốc Gia',
        postalCode: 'Mã Bưu Chính',
        cardHolder: 'Tên Chủ Thẻ',
        cardNumber: 'Số Thẻ Thanh Toán',
        expiry: 'Hạn Dùng (MM/YY)',
        cvv: 'Mã Bảo Mật (CVV)'
      },
      continuePayment: 'Tiếp Tục Thanh Toán',
      backShipping: 'Quay Lại Giao Nhận',
      completeOrder: 'Xác Thực & Xuất Chứng Thư',
      cardFlipHint: 'Di chuyển chuột trên thẻ để nghiêng 3D. Nhấn vào ô CVV để lật mặt sau thẻ.',
      cert: {
        eyebrow: 'CHỨNG THƯ XÁC THỰC KỸ THUẬT SỐ CHÍNH THỨC',
        title: 'Đặt Chế Tác Thành Công.',
        subtitle:
          'Đơn hàng thiết bị Aether Acoustics của bạn đã được cấp mã định danh và niêm phong mã hóa để đưa vào dây chuyền chế tác.',
        serialLabel: 'SỐ SERI CHẾ TÁC ĐỘC BẢN',
        hashLabel: 'MÃ BĂM BIÊN LAI MẬT MÃ',
        ownerLabel: 'CHẾ TÁC DÀNH RIÊNG CHO',
        issuedLabel: 'THỜI ĐIỂM CẤP CHỨNG THƯ',
        ledgerTitle: 'Bảng Kê Định Danh Đơn Hàng',
        printBtn: 'In Chứng Thư',
        doneBtn: 'Quay Lại Atelier'
      }
    },
    footer: {
      manifesto:
        'AETHER ACOUSTICS kiến tạo những thiết bị âm thanh vĩnh cửu cho những người trân trọng cả sự tĩnh lặng lẫn âm thanh ở đẳng cấp ngang nhau.',
      atelierTitle: 'HỆ THỐNG ATELIER',
      atelierLines: ['ZURICH / BAHNHOFSTRASSE 42', 'TOKYO / AOYAMA PAVILION', 'TP. HỒ CHÍ MINH / LAB 03'],
      craftTitle: 'TIÊU CHUẨN CHẾ TÁC',
      craftLines: ['KIỂM ĐỊNH TIÊU ÂM ISO-3745', 'BẢO HÀNH PHÔI KIM LOẠI 5 NĂM', 'VẬN CHUYỂN TRUNG HÒA CARBON'],
      credits: 'Thiết kế & lập trình bởi Trương Văn Tình (tvt987) — Showcase Full-Stack & Creative Systems',
      rights: '© 2026 AETHER ACOUSTICS ATELIER. BẢO LƯU MỌI QUYỀN.'
    },
    cursor: {
      explore: 'KHÁM PHÁ',
      drag3d: 'XOAY 3D',
      audition: 'NGHE THỬ',
      quickView: 'XEM NHANH',
      addToBag: 'THÊM TÚI'
    }
  }
};
