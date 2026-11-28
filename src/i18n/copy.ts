export type Locale = 'en' | 'vi';

export interface CopyBundle {
  nav: {
    studio: string;
    anatomy: string;
    roomPhysics: string;
    placementCad: string;
    audition: string;
    collection: string;
    bag: string;
    compare: string;
    versionBadge: string;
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
    audioPulseOn: string;
    audioPulseOff: string;
    lightingLabel: string;
    lightingMoods: {
      obsidian: string;
      daylight: string;
      amber: string;
      blueprint: string;
    };
    presets: {
      hero: string;
      crown: string;
      core: string;
      pedestal: string;
    };
    configuratorTitle: string;
    finishLabel: string;
    standLabel: string;
    engravingLabel: string;
    engravingPlaceholder: string;
    engravingHint: string;
    platePreview: string;
    plate3dLiveBadge: string;
    totalLabel: string;
    addToBag: string;
    addedConfirm: string;
    exportSpecBtn: string;
    exportedSpecConfirm: string;
    shippingNotePrefix: string;
    shippingNoteSuffix: string;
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
    stemLabel: string;
    visualizerSpectrum: string;
    visualizerOscilloscope: string;
    profileTitle: string;
    eqTitle: string;
    eqReset: string;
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
    room: {
      eyebrow: string;
      title: string;
      subtitle: string;
      dragHint: string;
      centerBtn: string;
      materialsTitle: string;
      sweetSpotLocked: string;
      sweetSpotOffAxis: string;
      rt60Label: string;
      coherenceLabel: string;
      panLabel: string;
      pathDeltaLabel: string;
      panCenter: string;
      listenerTag: string;
      absorptionTag: string;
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
    compareAdd: string;
    compareSelected: string;
    compareOpenBtn: string;
    compareMaxNote: string;
  };
  compare: {
    eyebrow: string;
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptySub: string;
    loadFlagshipTrio: string;
    addSlotTitle: string;
    freqCompareTitle: string;
    specsMatrixTitle: string;
    removeBtn: string;
    addToBag: string;
    added: string;
    clearAll: string;
    close: string;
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
      exportJsonBtn: string;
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
      studio: 'Studio',
      anatomy: 'Anatomy',
      roomPhysics: 'Room Lab',
      placementCad: 'SBIR CAD',
      audition: 'Audition',
      collection: 'Collection',
      bag: 'Bag',
      compare: 'Compare',
      versionBadge: 'V6.0 PRO',
      themeDark: 'Atelier Obsidian',
      themeLight: 'Gallery Alabaster',
      soundOn: 'Tactile Detent On',
      soundOff: 'Tactile Detent Off'
    },
    hero: {
      eyebrow: 'SERIES 06 / 3D RAY-TRACED ACOUSTIC CHAMBER & BINAURAL HRTF STUDIO',
      titleLine1: 'Sculpted',
      titleItalic: 'Silence.',
      subtitle:
        'Machined from solid aerospace titanium, brass, and kiln-fired ceramic. Drag speakers & listener directly inside our 60fps 3D ray-traced listening chamber, install physical Nordic Oak QRD diffusers on walls, and audition binaural HRTF acoustics live.',
      interactiveHint: 'Drag to orbit 3D hardware',
      explodeOn: 'Assemble',
      explodeOff: 'Exploded View',
      wireframeOn: 'PBR Studio',
      wireframeOff: 'CAD Wireframe',
      audioPulseOn: 'Live DSP Active',
      audioPulseOff: 'Pulse Audio',
      lightingLabel: 'STUDIO LIGHTING',
      lightingMoods: {
        obsidian: 'Obsidian Stage',
        daylight: 'Gallery Daylight',
        amber: 'Amber Tube',
        blueprint: 'CAD Blueprint'
      },
      presets: {
        hero: 'Hero 3/4',
        crown: 'Crown Dial',
        core: 'Core Cutaway',
        pedestal: 'Pedestal'
      },
      configuratorTitle: 'Bespoke Studio Configurator',
      finishLabel: '01 / Surface Metallurgy',
      standLabel: '02 / Acoustic Isolation',
      engravingLabel: '03 / Laser Spec-Plate Engraving',
      engravingPlaceholder: 'STUDIO EDITION',
      engravingHint: 'Mapped live onto the 3D machined chassis plaque. Up to 16 uppercase characters.',
      platePreview: 'LIVE CHASSIS PLATE',
      plate3dLiveBadge: 'SYNCED TO 3D',
      totalLabel: 'Bespoke Total',
      addToBag: 'Add Bespoke Edition to Bag',
      addedConfirm: 'Added to Shopping Bag',
      exportSpecBtn: 'Spec Sheet (.JSON)',
      exportedSpecConfirm: 'Spec Downloaded',
      shippingNotePrefix: 'Complimentary white-glove insured air courier on orders over',
      shippingNoteSuffix: '.'
    },
    marquee: [
      'SERIES 06 / 60FPS 3D ACOUSTIC RAY-TRACING & STANDING-WAVE HEATMAP',
      'LIVE WEB AUDIO BINAURAL HRTF PANNER & ROOM CONVOLUTION DSP',
      'CLICKABLE 3D NORDIC OAK QRD DIFFUSERS & CORNER BASS TRAPS',
      '0.0018% THD+N CLASS-D GaN REFERENCE STAGE',
      'CARDAS GOLDEN-RATIO SBIR 2D PLACEMENT CAD & SUB-MS ITD',
      'MBBANK VIETQR BESPOKE COMMISSION & SERIALIZED CERT'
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
      eyebrow: 'WEB AUDIO API / 5-BAND PARAMETRIC DSP & ROOM STUDIO',
      title: 'Hear the',
      titleItalic: 'Acoustic Signature.',
      subtitle:
        'Sculpt 5 cascaded hardware-grade Biquad EQ filters across 3 audiophile synthesized stems, switch between 64-bar FFT spectrum and phosphor oscilloscope, and calibrate room reflections live.',
      playBtn: 'Audition Aether One',
      pauseBtn: 'Silence Audition',
      volumeLabel: 'Master Output',
      statusIdle: 'STANDBY / CLICK TO SYNTHESIZE SPATIAL FIELD',
      statusActive: 'LIVE DSP STREAM / 48 kHz FLOAT32 ACTIVE',
      stemLabel: 'REFERENCE STEM',
      visualizerSpectrum: '64-Bar Spectrum',
      visualizerOscilloscope: 'Oscilloscope',
      profileTitle: 'DSP Voicing Profile',
      eqTitle: '5-Band Parametric EQ',
      eqReset: 'Reset 0 dB',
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
          desc: 'Lush low-end warmth, silky upper harmonics, and even-order triode soft saturation.',
          eqTag: '+4.5 dB SUB / SILK HIGHS'
        },
        spatial: {
          code: '03',
          name: '360° Spatial Concert Hall',
          desc: 'Expansive binaural convolution tail with dynamic horizontal sweep and elevated air band.',
          eqTag: 'BINAURAL HALL / 360° SWEEP'
        }
      },
      telemetry: {
        sampleRate: 'SAMPLE CLOCK',
        peakDb: 'HARMONIC ENERGY',
        dspEngine: 'ACTIVE VOICING'
      },
      room: {
        eyebrow: 'TOP-DOWN ACOUSTIC SIMULATION / LIVE STEREO PANNER',
        title: 'Room Calibration Studio',
        subtitle:
          'Drag the listener head anywhere across the 6.4m x 5.2m listening room and switch architectural wall materials to compute real-time RT60 decay, phase coherence, and Web Audio stereo steering.',
        dragHint: 'DRAG LISTENER POSITION TO STEER STEREO FIELD',
        centerBtn: 'Snap Sweet Spot',
        materialsTitle: 'Architectural Surface Material',
        sweetSpotLocked: 'SWEET SPOT LOCKED',
        sweetSpotOffAxis: 'OFF-AXIS IMAGING',
        rt60Label: 'RT60 DECAY',
        coherenceLabel: 'PHASE COHERENCE',
        panLabel: 'STEREO PANNER',
        pathDeltaLabel: 'L/R PATH DELTA',
        panCenter: 'CENTER 0%',
        listenerTag: 'LISTENER',
        absorptionTag: 'ALPHA'
      }
    },
    collection: {
      eyebrow: 'THE PERMANENT COLLECTION',
      title: 'Six Instruments of',
      titleItalic: 'Industrial Clarity.',
      subtitle:
        'Select any finish swatch directly on an object to inspect real-time surface metallurgy, compare up to 3 instruments side by side, or open Quick View for measured frequency curves.',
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
      added: 'In Bag',
      compareAdd: 'Compare',
      compareSelected: 'Comparing',
      compareOpenBtn: 'Compare Hardware',
      compareMaxNote: 'Max 3 instruments selected'
    },
    compare: {
      eyebrow: 'SIDE-BY-SIDE ACOUSTIC MATRIX',
      title: 'Hardware Comparison',
      subtitle:
        'Inspect up to 3 Aether Acoustics instruments simultaneously across anechoic frequency response, distortion ceiling, and billet architecture.',
      emptyTitle: 'No instruments queued for comparison.',
      emptySub: 'Select up to 3 instruments from the collection or load the flagship reference trio below.',
      loadFlagshipTrio: 'Load Flagship Reference Trio',
      addSlotTitle: 'Add Instrument to Matrix',
      freqCompareTitle: 'Overlaid Anechoic Frequency Response (20 Hz - 20 kHz)',
      specsMatrixTitle: 'Normalized Engineering Specifications',
      removeBtn: 'Remove',
      addToBag: 'Add to Bag',
      added: 'Added',
      clearAll: 'Clear Matrix',
      close: 'Close Comparison'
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
      step2: '02 / MBBank VietQR & Card',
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
        exportJsonBtn: 'Export Spec Sheet (.JSON)',
        doneBtn: 'Return to Atelier'
      }
    },
    footer: {
      manifesto:
        'AETHER ACOUSTICS designs permanent acoustic architecture for listeners who treat silence and sound with equal reverence.',
      atelierTitle: 'ATELIER LOCATIONS',
      atelierLines: ['ZURICH / BAHNHOFSTRASSE 42', 'TOKYO / AOYAMA PAVILION', 'HO CHI MINH CITY / LAB 03'],
      craftTitle: 'ENGINEERING STANDARDS',
      craftLines: ['ISO-3745 ANECHOIC VERIFIED', '0.0018% THD+N GaN BENCHMARK', 'SERIES 06 V6.0 RAY-TRACED PRO'],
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
      studio: 'Studio 3D',
      anatomy: 'Cấu Trúc',
      roomPhysics: 'Phòng Âm',
      placementCad: 'CAD SBIR',
      audition: 'DSP Lab',
      collection: 'Bộ Sưu Tập',
      bag: 'Túi Hàng',
      compare: 'So Sánh',
      versionBadge: 'V6.0 PRO',
      themeDark: 'Atelier Hắc Diện',
      themeLight: 'Phòng Trưng Bày Thạch Cao',
      soundOn: 'Bật Tiếng Khấc Cơ Khí',
      soundOff: 'Tắt Tiếng Khấc Cơ Khí'
    },
    hero: {
      eyebrow: 'DÒNG 06 / BUỒNG ÂM HỌC DÒ TIA 3D & STUDIO BINAURAL HRTF V6.0',
      titleLine1: 'Điêu Khắc',
      titleItalic: 'Tĩnh Lặng.',
      subtitle:
        'Phay CNC nguyên khối từ titan hàng không, đồng thau ánh lụa và gốm khoáng. Kéo loa & ghế trực tiếp trong buồng âm dò tia 3D 60fps, gắn tán âm gỗ Sồi QRD lên tường và nghe thử trường âm hai tai HRTF thời gian thực.',
      interactiveHint: 'Kéo để xoay thiết bị 3D',
      explodeOn: 'Lắp Ghép Lại',
      explodeOff: 'Chế Độ Bóc Tách',
      wireframeOn: 'Chế Độ PBR Studio',
      wireframeOff: 'Lưới Kỹ Thuật CAD',
      audioPulseOn: 'DSP Đang Phát',
      audioPulseOff: 'Kích Hoạt Sóng Âm',
      lightingLabel: 'ÁNH SÁNG STUDIO',
      lightingMoods: {
        obsidian: 'Sân Khấu Hắc Diện',
        daylight: 'Ánh Sáng Gallery',
        amber: 'Đèn Hổ Phách',
        blueprint: 'Bản Vẽ CAD'
      },
      presets: {
        hero: 'Góc 3/4 Chuẩn',
        crown: 'Núm Xoay Đỉnh',
        core: 'Mặt Cắt Lõi',
        pedestal: 'Chân Đế'
      },
      configuratorTitle: 'Trình Chế Tác Bespoke 3D',
      finishLabel: '01 / Hoàn Thiện Kim Loại',
      standLabel: '02 / Hệ Thống Cách Ly Rung',
      engravingLabel: '03 / Khắc Laser Tấm Thông Số',
      engravingPlaceholder: 'BAN GIOI HAN',
      engravingHint: 'Hiển thị trực tiếp trên tấm kim loại thân loa 3D. Tối đa 16 ký tự in hoa.',
      platePreview: 'TẤM ĐỊNH DANH THÂN VỎ',
      plate3dLiveBadge: 'ĐỒNG BỘ 3D',
      totalLabel: 'Giá Chế Tác Riêng',
      addToBag: 'Thêm Bản Chế Tác Vào Túi',
      addedConfirm: 'Đã Thêm Vào Túi Hàng',
      exportSpecBtn: 'Hồ Sơ (.JSON)',
      exportedSpecConfirm: 'Đã Tải JSON',
      shippingNotePrefix: 'Miễn phí chuyển phát hàng không bảo hiểm cao cấp cho đơn từ',
      shippingNoteSuffix: '.'
    },
    marquee: [
      'DÒNG 06 / BUỒNG ÂM HỌC DÒ TIA 3D 60FPS & BẢN ĐỒ SÓNG ĐỨNG',
      'ÂM THANH KHÔNG GIAN HAI TAI WEB AUDIO HRTF & CONVOLUTION',
      'GẮN TÁN ÂM GỖ SỒI QRD & BẪY TRẦM GÓC TRỰC TIẾP TRÊN TƯỜNG 3D',
      '0.0018% THD+N KHUẾCH ĐẠI CLASS-D GaN THAM CHIẾU',
      'CAD BỐ TRÍ LOA TỶ LỆ VÀNG CARDAS & ĐO TRỄ LIÊN TAI ITD',
      'ĐẶT CHẾ TÁC QUA MBBANK VIETQR & CHỨNG THƯ SỐ SERI'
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
      eyebrow: 'WEB AUDIO API / EQ 5 BĂNG TẦN & MÔ PHỎNG PHÒNG NGHE',
      title: 'Cảm Nhận',
      titleItalic: 'Chất Âm Đặc Trưng.',
      subtitle:
        'Tinh chỉnh trực tiếp 5 bộ lọc Biquad Parametric EQ trên 3 bản thu tổng hợp chuẩn audiophile, chuyển đổi giữa phổ sóng 64 cột và dao động ký Oscilloscope, cùng cân chỉnh âm học phòng nghe theo thời gian thực.',
      playBtn: 'Nghe Thử Aether One',
      pauseBtn: 'Dừng Phát Âm',
      volumeLabel: 'Âm Lượng Tổng',
      statusIdle: 'CHẾ ĐỘ CHỜ / NHẤN ĐỂ TỔNG HỢP TRƯỜNG ÂM KHÔNG GIAN',
      statusActive: 'LUỒNG DSP TRỰC TIẾP / 48 kHz FLOAT32 ĐANG CHẠY',
      stemLabel: 'NGUỒN ÂM THAM CHIẾU',
      visualizerSpectrum: 'Phổ 64 Cột',
      visualizerOscilloscope: 'Dao Động Ký',
      profileTitle: 'Cấu Hình Chất Âm DSP',
      eqTitle: 'Parametric EQ 5 Băng Tần',
      eqReset: 'Đặt Lại 0 dB',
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
          desc: 'Tăng cường dải trầm mượt mà, làm dịu dải cao ánh lụa và họa âm bậc chẵn giàu cảm xúc.',
          eqTag: '+4.5 dB TRẦM / CAO ÁNH LỤA'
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
        dspEngine: 'CẤU HÌNH ĐANG CHẠY'
      },
      room: {
        eyebrow: 'MÔ PHỎNG MẶT BẰNG PHÒNG NGHE / ĐIỀU HƯỚNG STEREO TRỰC TIẾP',
        title: 'Phòng Cân Chỉnh Âm Học',
        subtitle:
          'Kéo vị trí đầu người nghe đi bất cứ đâu trong không gian 6.4m x 5.2m và đổi vật liệu tường để đo RT60, độ đồng pha điểm ngọt và điều hướng StereoPannerNode theo thời gian thực.',
        dragHint: 'KÉO VỊ TRÍ NGƯỜI NGHE ĐỂ ĐIỀU HƯỚNG TRƯỜNG ÂM STEREO',
        centerBtn: 'Về Điểm Ngọt',
        materialsTitle: 'Vật Liệu Bề Mặt Phòng Nghe',
        sweetSpotLocked: 'KHÓA ĐIỂM NGỌT',
        sweetSpotOffAxis: 'LỆCH TRỤC NGHE',
        rt60Label: 'ĐỘ VANG RT60',
        coherenceLabel: 'ĐỒNG PHA ĐIỂM NGỌT',
        panLabel: 'ĐIỀU HƯỚNG STEREO',
        pathDeltaLabel: 'LỆCH QUÃNG ĐƯỜNG L/R',
        panCenter: 'TRUNG TÂM 0%',
        listenerTag: 'NGƯỜI NGHE',
        absorptionTag: 'HẤP THỤ'
      }
    },
    collection: {
      eyebrow: 'BỘ SƯU TẬP VĨNH CỬU',
      title: 'Sáu Tác Phẩm',
      titleItalic: 'Cơ Khí Thuần Khiết.',
      subtitle:
        'Chạm vào các mẫu hoàn thiện ngay trên từng thẻ sản phẩm, so sánh tối đa 3 thiết bị song song hoặc mở Xem Nhanh để kiểm tra đồ thị đáp tuyến tần số 20Hz-20kHz.',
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
      added: 'Đã Thêm',
      compareAdd: 'So Sánh',
      compareSelected: 'Đang So Sánh',
      compareOpenBtn: 'Mở Bảng So Sánh',
      compareMaxNote: 'Tối đa 3 thiết bị cùng lúc'
    },
    compare: {
      eyebrow: 'MA TRẬN THÔNG SỐ ÂM HỌC SONG SONG',
      title: 'So Sánh Thiết Bị',
      subtitle:
        'Đối chiếu tối đa 3 thiết bị Aether Acoustics trên cùng đồ thị đáp tuyến phòng tiêu âm, ngưỡng méo hài và kết cấu cơ khí.',
      emptyTitle: 'Chưa có thiết bị nào trong bảng so sánh.',
      emptySub: 'Chọn tối đa 3 thiết bị từ Bộ Sưu Tập hoặc nạp nhanh bộ ba tham chiếu chủ lực bên dưới.',
      loadFlagshipTrio: 'Nạp Bộ Ba Tham Chiếu Chủ Lực',
      addSlotTitle: 'Thêm Thiết Bị Vào Ma Trận',
      freqCompareTitle: 'Đồ Thị Đáp Tuyến Phòng Tiêu Âm Chồng Lớp (20 Hz - 20 kHz)',
      specsMatrixTitle: 'Bảng Đối Chiếu Kỹ Thuật Chuẩn Hóa',
      removeBtn: 'Bỏ Chọn',
      addToBag: 'Thêm Vào Túi',
      added: 'Đã Thêm',
      clearAll: 'Xóa Tất Cả',
      close: 'Đóng So Sánh'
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
      step2: '02 / MBBank VietQR & Thẻ 3D',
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
        exportJsonBtn: 'Xuất Hồ Sơ Kỹ Thuật (.JSON)',
        doneBtn: 'Quay Lại Atelier'
      }
    },
    footer: {
      manifesto:
        'AETHER ACOUSTICS kiến tạo những thiết bị âm thanh vĩnh cửu cho những người trân trọng cả sự tĩnh lặng lẫn âm thanh ở đẳng cấp ngang nhau.',
      atelierTitle: 'HỆ THỐNG ATELIER',
      atelierLines: ['ZURICH / BAHNHOFSTRASSE 42', 'TOKYO / AOYAMA PAVILION', 'TP. HỒ CHÍ MINH / LAB 03'],
      craftTitle: 'TIÊU CHUẨN CHẾ TÁC',
      craftLines: ['KIỂM ĐỊNH TIÊU ÂM ISO-3745', 'CHUẨN MÉO HÀI 0.0018% THD+N GaN', 'NỀN TẢNG DÒNG 06 V6.0 RAY-TRACED PRO'],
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
