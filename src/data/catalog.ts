export type FinishId = 'obsidian' | 'aluminum' | 'champagne' | 'ceramic';
export type StandId = 'isolator' | 'pedestal';
export type ProductCategory = 'all' | 'speakers' | 'personal' | 'studio' | 'accessories';

export interface FinishOption {
  id: FinishId;
  nameEn: string;
  nameVi: string;
  subtitleEn: string;
  subtitleVi: string;
  swatchHex: string;
  accentHex: string;
  priceDelta: number;
  basePriceOne: number;
  pbr: {
    bodyColor: string;
    grilleColor: string;
    accentColor: string;
    coreColor: string;
    metalness: number;
    roughness: number;
    clearcoat: number;
    clearcoatRoughness: number;
  };
  svg: {
    bodyLight: string;
    bodyMid: string;
    bodyDark: string;
    rim: string;
    accent: string;
    detail: string;
  };
}

export interface StandOption {
  id: StandId;
  nameEn: string;
  nameVi: string;
  descEn: string;
  descVi: string;
  priceDelta: number;
}

export interface AcousticSpec {
  labelEn: string;
  labelVi: string;
  value: string;
}

export interface CatalogProduct {
  id: string;
  code: string;
  name: string;
  category: Exclude<ProductCategory, 'all'>;
  basePrice: number;
  taglineEn: string;
  taglineVi: string;
  descriptionEn: string;
  descriptionVi: string;
  availableFinishes: FinishId[];
  defaultFinish: FinishId;
  badgeEn?: string;
  badgeVi?: string;
  weightKg: string;
  frequencyRange: string;
  thd: string;
  maxSpl: string;
  specs: AcousticSpec[];
  /** Normalized dB deviation points across 20Hz..20kHz log axis (12 points) */
  frequencyCurveDb: number[];
}

export interface AnatomyLayer {
  index: string;
  id: string;
  titleEn: string;
  titleVi: string;
  materialEn: string;
  materialVi: string;
  tolerance: string;
  metric: string;
  descEn: string;
  descVi: string;
  elevationMm: string;
}

export const FINISH_OPTIONS: Record<FinishId, FinishOption> = {
  obsidian: {
    id: 'obsidian',
    nameEn: 'Obsidian Titanium',
    nameVi: 'Titan Hắc Diện',
    subtitleEn: 'Matte anodized Grade-5 titanium + vermilion signature ring',
    subtitleVi: 'Titan Grade-5 anodized mờ + vòng chỉ thị đỏ son đặc trưng',
    swatchHex: '#16171A',
    accentHex: '#E04E2B',
    priceDelta: 0,
    basePriceOne: 2490,
    pbr: {
      bodyColor: '#2c303a',
      grilleColor: '#222630',
      accentColor: '#e04e2b',
      coreColor: '#343844',
      metalness: 0.88,
      roughness: 0.28,
      clearcoat: 0.24,
      clearcoatRoughness: 0.28
    },
    svg: {
      bodyLight: '#373b44',
      bodyMid: '#1d1f25',
      bodyDark: '#0f1014',
      rim: '#565c69',
      accent: '#e04e2b',
      detail: '#9096a3'
    }
  },
  aluminum: {
    id: 'aluminum',
    nameEn: 'Raw Brushed Aluminum',
    nameVi: 'Nhôm Phay Xước Nguyên Bản',
    subtitleEn: 'Dieter Rams bead-blasted 6061-T6 aerospace silver',
    subtitleVi: 'Nhôm hàng không 6061-T6 phun cát siêu mịn chuẩn Dieter Rams',
    swatchHex: '#C8CCD0',
    accentHex: '#E04E2B',
    priceDelta: 0,
    basePriceOne: 2490,
    pbr: {
      bodyColor: '#cfd3d8',
      grilleColor: '#989ea8',
      accentColor: '#e04e2b',
      coreColor: '#282b30',
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.08,
      clearcoatRoughness: 0.28
    },
    svg: {
      bodyLight: '#eef1f4',
      bodyMid: '#c6cbd1',
      bodyDark: '#868d96',
      rim: '#ffffff',
      accent: '#e04e2b',
      detail: '#343840'
    }
  },
  champagne: {
    id: 'champagne',
    nameEn: 'Warm Champagne Brass',
    nameVi: 'Đồng Champagne Ánh Lụa',
    subtitleEn: 'Hand-satin architectural PVD brass + bronze tweeter',
    subtitleVi: 'Đồng thau kiến trúc PVD chải lụa thủ công + nón loa đồng đỏ',
    swatchHex: '#C8A97E',
    accentHex: '#B66E3E',
    priceDelta: 300,
    basePriceOne: 2790,
    pbr: {
      bodyColor: '#ccb087',
      grilleColor: '#8d7351',
      accentColor: '#d9763b',
      coreColor: '#2c241b',
      metalness: 0.94,
      roughness: 0.22,
      clearcoat: 0.16,
      clearcoatRoughness: 0.25
    },
    svg: {
      bodyLight: '#ecd8b8',
      bodyMid: '#c5a578',
      bodyDark: '#7b613f',
      rim: '#f7ead4',
      accent: '#d9763b',
      detail: '#443521'
    }
  },
  ceramic: {
    id: 'ceramic',
    nameEn: 'Archival Ceramic',
    nameVi: 'Gốm Khoáng Lưu Trữ',
    subtitleEn: 'Kiln-fired porcelain matte glaze + obsidian acoustic core',
    subtitleVi: 'Men sứ nung mờ kiến trúc + lõi tán âm Hắc Diện tương phản',
    swatchHex: '#EAE6DF',
    accentHex: '#16171A',
    priceDelta: 200,
    basePriceOne: 2690,
    pbr: {
      bodyColor: '#ece8e0',
      grilleColor: '#222429',
      accentColor: '#e04e2b',
      coreColor: '#18191d',
      metalness: 0.12,
      roughness: 0.28,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18
    },
    svg: {
      bodyLight: '#faf8f4',
      bodyMid: '#e6e1d7',
      bodyDark: '#b8b1a4',
      rim: '#ffffff',
      accent: '#e04e2b',
      detail: '#1b1d22'
    }
  }
};

export const FINISH_LIST: FinishOption[] = [
  FINISH_OPTIONS.obsidian,
  FINISH_OPTIONS.aluminum,
  FINISH_OPTIONS.champagne,
  FINISH_OPTIONS.ceramic
];

export const STAND_OPTIONS: Record<StandId, StandOption> = {
  isolator: {
    id: 'isolator',
    nameEn: 'Desktop Isolator',
    nameVi: 'Đế Triệt Rung Để Bàn',
    descEn: 'Elastomer-decoupled CNC base ring for credenzas and studio desks.',
    descVi: 'Vòng đế CNC cách ly đàn hồi triệt cộng hưởng cho bàn làm việc và tủ kệ.',
    priceDelta: 0
  },
  pedestal: {
    id: 'pedestal',
    nameEn: 'Floating Magnetic Pedestal',
    nameVi: 'Chân Đế Từ Trường Nổi',
    descEn: 'Weighted milled billet column with neodymium suspension decoupling.',
    descVi: 'Trụ nguyên khối đối trọng tích hợp hệ thống giảm chấn từ trường Neodymium.',
    priceDelta: 320
  }
};

export const CATALOG_PRODUCTS: CatalogProduct[] = [
  {
    id: 'aether-one',
    code: 'AETH-01',
    name: 'AETHER ONE',
    category: 'speakers',
    basePrice: 2490,
    taglineEn: 'Reference Spatial Monolith',
    taglineVi: 'Khối Loa Tán Âm Không Gian Chuẩn Tham Chiếu',
    descriptionEn:
      'CNC-milled from a single aerospace billet. Houses a pure beryllium acoustic lens, 360-degree planar waveguide, and dual-core 32-bit DSP room calibration.',
    descriptionVi:
      'Phay nguyên khối CNC từ phôi kim loại hàng không. Tích hợp thấu kính tán âm Beryllium tinh khiết, ống dẫn sóng phẳng 360 độ và bộ cân chỉnh phòng DSP 32-bit lõi kép.',
    availableFinishes: ['obsidian', 'aluminum', 'champagne', 'ceramic'],
    defaultFinish: 'obsidian',
    badgeEn: 'Flagship',
    badgeVi: 'Tuyệt Tác Chủ Lực',
    weightKg: '9.4 kg',
    frequencyRange: '24 Hz - 38 kHz (+/-1.5 dB)',
    thd: '0.004% @ 95 dB',
    maxSpl: '112 dB SPL @ 1m',
    specs: [
      { labelEn: 'Amplification', labelVi: 'Khuếch Đại', value: '640W Tri-Amped Class-D GaN' },
      { labelEn: 'Tweeter', labelVi: 'Loa Treble', value: '28mm Pure Beryllium Dome' },
      { labelEn: 'Midrange', labelVi: 'Loa Trung', value: '110mm Planar Magnetic Ring' },
      { labelEn: 'Woofer', labelVi: 'Loa Trầm', value: '165mm Dual-Opposed Copper Coil' },
      { labelEn: 'Connectivity', labelVi: 'Kết Nối', value: 'AirPlay 2, Roon Ready, XLR, USB-C' },
      { labelEn: 'Dimensions', labelVi: 'Kích Thước', value: '220 x 220 x 365 mm' }
    ],
    frequencyCurveDb: [-1.4, -0.3, 0.1, 0.2, 0.0, -0.1, 0.0, 0.1, 0.3, 0.2, -0.2, -0.8]
  },
  {
    id: 'aether-arc',
    code: 'AETH-02',
    name: 'AETHER ARC',
    category: 'personal',
    basePrice: 1290,
    taglineEn: 'Planar Magnetic Reference Headphones',
    taglineVi: 'Tai Nghe Từ Phẳng Tham Chiếu Phòng Thu',
    descriptionEn:
      'Ultra-thin 1.2-micron nanoscale diaphragm suspended between matched flux arrays, framed in precision-machined yokes and Italian aniline lambskin.',
    descriptionVi:
      'Màng loa nano siêu mỏng 1.2 micron treo giữa hệ nam châm đối xứng, khung gọng tiện cơ khí chính xác kết hợp da cừu aniline Ý thủ công.',
    availableFinishes: ['obsidian', 'aluminum', 'champagne'],
    defaultFinish: 'aluminum',
    badgeEn: 'Studio Reference',
    badgeVi: 'Chuẩn Phòng Thu',
    weightKg: '0.36 kg',
    frequencyRange: '10 Hz - 50 kHz',
    thd: '0.008% @ 100 dB',
    maxSpl: '124 dB SPL',
    specs: [
      { labelEn: 'Transducer', labelVi: 'Củ Loa', value: '96mm Open-Back Planar Magnetic' },
      { labelEn: 'Impedance', labelVi: 'Trở Kháng', value: '32 Ohms (Pure Resistive)' },
      { labelEn: 'Sensitivity', labelVi: 'Độ Nhạy', value: '98 dB / 1 mW' },
      { labelEn: 'Cable', labelVi: 'Cáp Tín Hiệu', value: 'Braided OCC Silver 4.4mm + 6.35mm' },
      { labelEn: 'Architecture', labelVi: 'Cấu Trúc', value: 'CNC Yoke + Acoustic Mesh' },
      { labelEn: 'Weight', labelVi: 'Trọng Lượng', value: '360 g' }
    ],
    frequencyCurveDb: [-0.2, 0.0, 0.3, 0.2, 0.0, 0.1, 0.4, 0.2, -0.4, 0.2, 0.1, -0.3]
  },
  {
    id: 'aether-dac-01',
    code: 'AETH-03',
    name: 'AETHER DAC-01',
    category: 'studio',
    basePrice: 890,
    taglineEn: 'Balanced Dual-Mono Desktop Converter',
    taglineVi: 'Bộ Giải Mã Dual-Mono Cân Bằng Để Bàn',
    descriptionEn:
      'Discrete R-2R ladder architecture paired with femtosecond OCXO clocking and a solid brass weighted stepped attenuator for vanishingly low noise floors.',
    descriptionVi:
      'Kiến trúc giải mã R-2R rời kết hợp bộ tạo xung femto giây OCXO và chiết áp bước tiện đồng nguyên khối cho nền âm tĩnh lặng tuyệt đối.',
    availableFinishes: ['obsidian', 'aluminum', 'champagne'],
    defaultFinish: 'obsidian',
    weightKg: '2.1 kg',
    frequencyRange: '5 Hz - 80 kHz (-0.2 dB)',
    thd: '0.00018% (SINAD 122 dB)',
    maxSpl: '6.2 Vrms Balanced Out',
    specs: [
      { labelEn: 'Architecture', labelVi: 'Kiến Trúc', value: 'Dual-Mono 24-Bit Discrete R-2R' },
      { labelEn: 'Sample Rates', labelVi: 'Tần Số Lấy Mẫu', value: 'PCM 768kHz / DSD512 Native' },
      { labelEn: 'Clock Jitter', labelVi: 'Nhiễu Xung Nhịp', value: '< 45 Femtoseconds RMS' },
      { labelEn: 'Outputs', labelVi: 'Ngõ Ra', value: 'Dual XLR, RCA, 4.4mm Pentaconn' },
      { labelEn: 'Chassis', labelVi: 'Thân Vỏ', value: 'Bead-Blasted Billet Shielded Enclosure' },
      { labelEn: 'Display', labelVi: 'Màn Hình', value: 'Micro-Pinhole Amber Matrix OLED' }
    ],
    frequencyCurveDb: [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, -0.05, -0.08, -0.1, -0.15]
  },
  {
    id: 'aether-field',
    code: 'AETH-04',
    name: 'AETHER FIELD',
    category: 'studio',
    basePrice: 1150,
    taglineEn: 'CNC Portable Synth & Field Recorder',
    taglineVi: 'Máy Tổng Hợp & Thu Âm Hiện Trường CNC Di Động',
    descriptionEn:
      'A tactile 14mm-thin machined instrument uniting 32-bit float omnidirectional spatial capture with an 8-voice polyphonic physical-modeling synthesizer.',
    descriptionVi:
      'Nhạc cụ cơ khí nguyên khối dày chỉ 14mm kết hợp thu âm không gian 32-bit float đa hướng cùng bộ tổng hợp mô phỏng vật lý 8 giọng phức âm.',
    availableFinishes: ['aluminum', 'obsidian', 'ceramic'],
    defaultFinish: 'aluminum',
    badgeEn: 'Limited Batch',
    badgeVi: 'Phiên Bản Giới Hạn',
    weightKg: '0.48 kg',
    frequencyRange: '18 Hz - 44 kHz (96 kHz Capture)',
    thd: '0.0012% Preamp Floor',
    maxSpl: '134 dB Acoustic Overload',
    specs: [
      { labelEn: 'Capture Engine', labelVi: 'Bộ Thu Âm', value: '4-Channel 32-Bit Float MEMS Array' },
      { labelEn: 'Synth Core', labelVi: 'Lõi Tổng Hợp', value: '8-Voice Granular + FM + Tape Loop' },
      { labelEn: 'Encoders', labelVi: 'Núm Xoay', value: '4 Detented Hall-Effect Color Encoders' },
      { labelEn: 'Battery', labelVi: 'Thời Lượng Pin', value: '18 Hours Continuous USB-C PD' },
      { labelEn: 'Storage', labelVi: 'Lưu Trữ', value: '256 GB Internal NVMe Flash' },
      { labelEn: 'Thickness', labelVi: 'Độ Mỏng', value: '14.2 mm Machined Unibody' }
    ],
    frequencyCurveDb: [-0.6, -0.2, 0.0, 0.1, 0.0, 0.2, 0.3, 0.1, 0.0, -0.1, -0.2, -0.4]
  },
  {
    id: 'aether-sub-x',
    code: 'AETH-05',
    name: 'AETHER SUB-X',
    category: 'speakers',
    basePrice: 1850,
    taglineEn: 'Isobaric Floor Resonator',
    taglineVi: 'Loa Siêu Trầm Đẳng Áp Đặt Sàn',
    descriptionEn:
      'Force-canceling dual 220mm opposing woofers eliminate cabinet vibration completely, delivering visceral 16Hz architectural bass that never excites floors.',
    descriptionVi:
      'Cặp củ loa 220mm bố trí đối xung triệt tiêu 100% rung chấn thùng loa, tái hiện dải siêu trầm 16Hz uy lực nhưng giữ sàn nhà tĩnh lặng hoàn hảo.',
    availableFinishes: ['obsidian', 'ceramic', 'champagne'],
    defaultFinish: 'obsidian',
    weightKg: '18.2 kg',
    frequencyRange: '16 Hz - 180 Hz (+/-1 dB)',
    thd: '0.02% @ 30 Hz',
    maxSpl: '116 dB Peak Output',
    specs: [
      { labelEn: 'Topology', labelVi: 'Cấu Trúc', value: 'Force-Canceling Isobaric Sealed' },
      { labelEn: 'Power', labelVi: 'Công Suất', value: '1,200W RMS Active Servo Amp' },
      { labelEn: 'Drivers', labelVi: 'Củ Loa', value: 'Dual 220mm Carbon-Nomex Long Throw' },
      { labelEn: 'Sync', labelVi: 'Đồng Bộ', value: 'Zero-Latency Aether Link UWB' },
      { labelEn: 'Calibration', labelVi: 'Cân Chỉnh', value: 'Automatic Room Mode Parametric EQ' },
      { labelEn: 'Dimensions', labelVi: 'Kích Thước', value: '340 x 340 x 380 mm' }
    ],
    frequencyCurveDb: [1.8, 2.2, 1.9, 0.8, -1.2, -4.5, -8.0, -10.0, -11.0, -11.5, -12.0, -12.0]
  },
  {
    id: 'aether-stand',
    code: 'AETH-06',
    name: 'AETHER STAND',
    category: 'accessories',
    basePrice: 320,
    taglineEn: 'Milled Billet Isolation Pedestal',
    taglineVi: 'Chân Đế Cách Ly Nguyên Khối CNC',
    descriptionEn:
      'Engineered to elevate AETHER ONE to ear-axis listening height with concealed braided power routing and micro-adjustable magnetic leveling feet.',
    descriptionVi:
      'Thiết kế nâng AETHER ONE lên đúng trục tai người nghe, tích hợp rãnh đi dây nguồn ẩn bên trong và chân cân chỉnh từ trường siêu chính xác.',
    availableFinishes: ['obsidian', 'aluminum', 'champagne', 'ceramic'],
    defaultFinish: 'obsidian',
    weightKg: '6.8 kg',
    frequencyRange: 'Resonance Decoupled < 4.5 Hz',
    thd: 'Zero Mechanical Rattle',
    maxSpl: 'Supports up to 24 kg',
    specs: [
      { labelEn: 'Material', labelVi: 'Vật Liệu', value: 'Solid 6061 Aluminum + Brass Core' },
      { labelEn: 'Decoupling', labelVi: 'Cách Ly Rung', value: 'Neodymium + Sorbothane Matrix' },
      { labelEn: 'Height', labelVi: 'Chiều Cao', value: '680 mm Acoustic Ear-Axis' },
      { labelEn: 'Cable Channel', labelVi: 'Rãnh Dây', value: 'Internal Flush Magnetic Conduit' },
      { labelEn: 'Compatibility', labelVi: 'Tương Thích', value: 'AETHER ONE / Universal Monitor' },
      { labelEn: 'Finish', labelVi: 'Hoàn Thiện', value: 'Matched Anodized / PVD Coating' }
    ],
    frequencyCurveDb: [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]
  }
];

export const ANATOMY_LAYERS: AnatomyLayer[] = [
  {
    index: '01',
    id: 'tweeter',
    titleEn: 'Beryllium Tweeter Dome & Rotary Crown',
    titleVi: 'Vòm Treble Beryllium & Núm Xoay Cơ Khí',
    materialEn: '99.4% Pure Beryllium + Knurled Grade-5 Titanium',
    materialVi: 'Beryllium Tinh Khiết 99.4% + Titan Khía Cạnh Grade-5',
    tolerance: '0.005 mm CNC Tolerance',
    metric: '38 kHz Linear Extension',
    descEn:
      'A featherweight vapor-deposited beryllium acoustic dome floats beneath the magnetic rotary crown, dispersing airy micro-transients across a uniform 360-degree horizontal plane.',
    descVi:
      'Vòm tán âm Beryllium siêu nhẹ nằm ngay dưới núm xoay từ trường có khấc cơ khí, phân tán dải cao giàu chi tiết đồng đều 360 độ theo phương ngang.',
    elevationMm: '+148 mm'
  },
  {
    index: '02',
    id: 'midrange',
    titleEn: 'Planar Midrange Waveguide Ring',
    titleVi: 'Vòng Dẫn Sóng Trung Âm Từ Phẳng',
    materialEn: 'Concentric Micro-Perforated Waveguide Matrix',
    materialVi: 'Ma Trận Ống Dẫn Sóng Vi Lỗ Đồng Tâm',
    tolerance: '1,440 Laser-Etched Apertures',
    metric: '180 Hz - 4.2 kHz Phase Lock',
    descEn:
      'Vocals and acoustic instruments emerge with uncanny tactile presence through a zero-diffraction radial grille calculated using finite-element acoustic modeling.',
    descVi:
      'Giọng hát và nhạc cụ mộc hiện lên sống động như thật nhờ lưới tản âm hướng tâm không nhiễu xạ, được tối ưu bằng mô phỏng phần tử hữu hạn.',
    elevationMm: '+74 mm'
  },
  {
    index: '03',
    id: 'chamber',
    titleEn: 'Carbon Fiber Acoustic Chamber',
    titleVi: 'Buồng Cộng Hưởng Sợi Carbon Nguyên Khối',
    materialEn: 'Autoclave Monocoque Carbon + Aerospace Billet Shell',
    materialVi: 'Carbon Monocoque Nén Áp Suất + Vỏ Phôi Hàng Không',
    tolerance: '14 mm Wall Stiffness Ratio',
    metric: '-42 dB Internal Resonance',
    descEn:
      'An asymmetric Fibonacci internal baffle eliminates standing waves before they form, leaving only dead-silent black background between musical notes.',
    descVi:
      'Hệ vách ngăn Fibonacci bất đối xứng bên trong triệt tiêu hoàn toàn sóng đứng, mang lại nền âm tĩnh lặng tuyệt đối giữa từng nốt nhạc.',
    elevationMm: '0 mm Datum'
  },
  {
    index: '04',
    id: 'coil',
    titleEn: 'Dual-Opposed Copper Voice Coil Driver',
    titleVi: 'Củ Loa Cuộn Dây Đồng Đối Xung Kép',
    materialEn: 'Oxygen-Free Flat-Wound Copper + Neodymium N52',
    materialVi: 'Đồng Không Oxy Quấn Phẳng + Nam Châm Neodymium N52',
    tolerance: '640W Tri-Amped GaN Drive',
    metric: '24 Hz Effortless Floor',
    descEn:
      'Precision flat-wound OFC copper coils suspended inside a high-flux magnetic gap deliver instantaneous transient slam with vanishingly low thermal compression.',
    descVi:
      'Cuộn dây đồng OFC quấn phẳng treo trong khe từ mật độ siêu cao tái tạo lực đánh tức thời chính xác mà không hề suy hao nhiệt.',
    elevationMm: '-72 mm'
  },
  {
    index: '05',
    id: 'pedestal',
    titleEn: 'Weighted Magnetic Isolation Pedestal',
    titleVi: 'Chân Đế Đối Trọng Cách Ly Từ Trường',
    materialEn: 'Solid Milled Brass Core + Elastomer Damper Ring',
    materialVi: 'Lõi Đồng Tiện Nguyên Khối + Vòng Đệm Đàn Hồi',
    tolerance: '4.5 Hz Isolation Cutoff',
    metric: '99.2% Vibration Decoupling',
    descEn:
      'Anchors the monolith to architectural surfaces while magnetically decoupling mechanical energy so furniture never colors the low-frequency response.',
    descVi:
      'Cố định vững chắc khối loa trên mọi mặt phẳng kiến trúc đồng thời cách ly năng lượng cơ học bằng từ trường, tránh cộng hưởng lên mặt bàn.',
    elevationMm: '-142 mm'
  }
];

export const FREQ_AXIS_LABELS = [
  '20Hz',
  '40Hz',
  '80Hz',
  '160Hz',
  '315Hz',
  '630Hz',
  '1.2k',
  '2.5k',
  '5k',
  '10k',
  '16k',
  '20k'
];
