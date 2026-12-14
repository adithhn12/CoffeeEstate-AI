import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ScanEye,
  ArrowRight,
  UploadCloud,
  Grid2x2,
  Trees,
  Users,
  Camera,
  Cpu,
  ClipboardCheck,
  ShieldCheck,
  LogIn,
  UserPlus,
  LucideIcon,
} from 'lucide-react';
import { ScrollReveal } from '../components/ScrollReveal';
import { usePublicAuthModal } from '../components/PublicLayout';

interface ToolCardItem {
  title: string;
  description: string;
  badge?: string;
  badgeTone: 'public' | 'workspace';
  accentColor: string;
  iconBg: string;
  iconColor: string;
  icon: LucideIcon;
  ctaLabel: string;
  action: 'analysis' | 'login' | 'register';
}

const TOOL_CARDS: ToolCardItem[] = [
  {
    title: 'Branch Ripeness Scanner',
    description:
      'Upload close-up branch images to count cherries across 5 ripeness stages with bounding boxes.',
    badge: 'Free • No Login',
    badgeTone: 'public',
    accentColor: 'bg-estate-900',
    iconBg: 'bg-estate-100 border-estate-200',
    iconColor: 'text-estate-900',
    icon: ScanEye,
    ctaLabel: 'Open Analyzer',
    action: 'analysis',
  },
  {
    title: 'Whole-Plant Canopy Tiling',
    description:
      'Run overlapping 640px tile inference across full coffee bushes with weighted ripeness scoring.',
    badge: 'Estate Account',
    badgeTone: 'workspace',
    accentColor: 'bg-emerald-600',
    iconBg: 'bg-emerald-50 border-emerald-200',
    iconColor: 'text-emerald-800',
    icon: Grid2x2,
    ctaLabel: 'Sign in to Unlock',
    action: 'login',
  },
  {
    title: 'Section Freshness & Harvest',
    description:
      'Track block-by-block ripeness history, daily harvest logs, and cycle target completion.',
    badge: 'Estate Account',
    badgeTone: 'workspace',
    accentColor: 'bg-amber-600',
    iconBg: 'bg-amber-50 border-amber-200',
    iconColor: 'text-amber-800',
    icon: Trees,
    ctaLabel: 'Sign in to Unlock',
    action: 'login',
  },
  {
    title: 'Labour Allocation Engine',
    description:
      'Allocate field pickers automatically based on ripe cherry density, section acreage, and priority.',
    badge: 'Estate Account',
    badgeTone: 'workspace',
    accentColor: 'bg-stone-800',
    iconBg: 'bg-stone-100 border-stone-200',
    iconColor: 'text-stone-800',
    icon: Users,
    ctaLabel: 'Create Estate',
    action: 'register',
  },
];

const CHERRY_CLASSES = [
  {
    id: '03',
    name: 'Red Cherry',
    stage: 'Prime Ripe',
    barColor: '#ef4444',
    detail: 'Target harvest window for premium washed or natural processing.',
  },
  {
    id: '04',
    name: 'Yellow Cherry',
    stage: 'Semi-Ripe',
    barColor: '#f59e0b',
    detail: 'Turning phase approaching optimal maturity within 5–10 days.',
  },
  {
    id: '01',
    name: 'Green Cherry',
    stage: 'Unripe',
    barColor: '#10b981',
    detail: 'Immature fruit retained on the branch for future picking passes.',
  },
  {
    id: '00',
    name: 'Dark Brown Cherry',
    stage: 'Overripe / Dried',
    barColor: '#78350f',
    detail: 'Past-peak fruit flagged for immediate stripping to protect cup quality.',
  },
  {
    id: '02',
    name: 'Low Visibility / Unsure',
    stage: 'Occluded',
    barColor: '#06b6d4',
    detail: 'Shaded or occluded berries excluded from the evaluable ripeness denominator.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Capture or Drop Branch Photos',
    description:
      'Drag and drop one or multiple close-up coffee branch photos (JPG or PNG) straight from your phone or field camera.',
    icon: Camera,
    barClass: 'bg-estate-900',
  },
  {
    step: '02',
    title: 'Faster R-CNN 5-Class Inference',
    description:
      'Our ResNet50-FPN detector localizes individual cherries, filters occluded berries, and computes exact evaluable percentages.',
    icon: Cpu,
    barClass: 'bg-emerald-600',
  },
  {
    step: '03',
    title: 'Harvest & Processing Guidance',
    description:
      'Get immediate selective-picking recommendations, processing route suggestions, and optional estate section logging.',
    icon: ClipboardCheck,
    barClass: 'bg-amber-600',
  },
];

export const PublicLanding: React.FC = () => {
  const navigate = useNavigate();
  const { openAuth } = usePublicAuthModal();

  const tiltCardRef = useRef<HTMLDivElement | null>(null);
  const quickInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = tiltCardRef.current;
    if (!card) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(1, rect.width);
    const y = (e.clientY - rect.top) / Math.max(1, rect.height);
    const rotateY = (x - 0.5) * 9;
    const rotateX = (0.5 - y) * 9;

    card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(0)`;
  };

  const handleCardMouseLeave = () => {
    const card = tiltCardRef.current;
    if (!card) return;
    card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0)';
  };

  const forwardFilesToAnalyzer = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const validFiles = Array.from(fileList).filter((file) =>
      file.type.startsWith('image/')
    );
    if (validFiles.length === 0) {
      setUploadNotice('Please select valid JPG or PNG branch photos.');
      return;
    }
    setUploadNotice(null);
    navigate('/analysis', { state: { preloadedFiles: validFiles } });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    forwardFilesToAnalyzer(e.dataTransfer.files);
  };

  const handleToolClick = (action: ToolCardItem['action']) => {
    if (action === 'analysis') {
      navigate('/analysis');
    } else {
      openAuth(action);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-10 space-y-16 sm:space-y-20">
      {/* ================= 1. SPLIT HERO ================= */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-estate-100/90 border border-estate-300/80 text-estate-950 text-xs font-semibold">
            <ScanEye size={14} className="text-estate-900 shrink-0" />
            <span>Faster R-CNN ResNet50-FPN &bull; 5-Class Vision</span>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-stone-950 leading-[1.12]">
              Detect Coffee Cherry Ripeness in Seconds
            </h1>
            <p className="text-base sm:text-[17px] text-stone-600 leading-relaxed max-w-xl">
              Upload branch photos to classify ripe, semi-ripe, unripe, and overripe cherries
              with color-coded bounding boxes and instant harvest recommendations—right in your
              browser.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate('/analysis')}
              className="btn-shine inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-estate-900 hover:bg-estate-800 active:bg-estate-950 text-white font-semibold text-sm sm:text-base shadow-sm transition-colors cursor-pointer"
            >
              <span>Analyze Cherry Photo</span>
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-white/90 hover:bg-white border border-stone-300 text-stone-800 font-semibold text-sm sm:text-base shadow-2xs transition-colors cursor-pointer"
            >
              <span>Sign in for Estate Suite</span>
            </button>
          </div>

          {/* 3 Compact Highlight Metrics */}
          <div className="grid grid-cols-3 gap-3 pt-2 max-w-lg">
            <div className="bg-white/90 border border-stone-200/90 rounded-xl px-3.5 py-3">
              <div className="h-1 w-7 bg-estate-900 rounded-xs mb-2" />
              <div className="text-lg sm:text-xl font-bold text-stone-950 tabular-nums">5</div>
              <div className="text-[11px] font-medium text-stone-500">Cherry Classes</div>
            </div>
            <div className="bg-white/90 border border-stone-200/90 rounded-xl px-3.5 py-3">
              <div className="h-1 w-7 bg-rose-500 rounded-xs mb-2" />
              <div className="text-lg sm:text-xl font-bold text-stone-950 tabular-nums">89.6%</div>
              <div className="text-[11px] font-medium text-stone-500">Ripe AP@0.50</div>
            </div>
            <div className="bg-white/90 border border-stone-200/90 rounded-xl px-3.5 py-3">
              <div className="h-1 w-7 bg-amber-500 rounded-xs mb-2" />
              <div className="text-lg sm:text-xl font-bold text-stone-950 tabular-nums">8,333</div>
              <div className="text-[11px] font-medium text-stone-500">Training Photos</div>
            </div>
          </div>
        </div>

        {/* Right Column: 3D Mouse-Tilt Preview Card + Quick Upload Box */}
        <div className="lg:col-span-6">
          <div
            ref={tiltCardRef}
            onMouseMove={handleCardMouseMove}
            onMouseLeave={handleCardMouseLeave}
            className="bg-white/90 border border-stone-200/90 rounded-2xl shadow-lg p-5 sm:p-6 transition-transform duration-200 ease-out will-change-transform"
          >
            {/* Card Header */}
            <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-stone-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-1.5 h-5 rounded-xs bg-estate-900" />
                <span className="text-xs font-bold uppercase tracking-wider text-stone-800">
                  Live Detection Preview
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-estate-50 border border-estate-200 text-[11px] font-semibold text-estate-900">
                <ShieldCheck size={12} />
                Branch Mode
              </span>
            </div>

            {/* Simulated Branch Detection Viewport + Sweeping Scanline */}
            <div className="mt-4 relative rounded-xl overflow-hidden bg-[#0f271d] border border-estate-900 aspect-[16/9]">
              <svg
                viewBox="0 0 480 270"
                className="w-full h-full block"
                aria-label="Coffee branch detection bounding box illustration"
              >
                <defs>
                  <linearGradient id="branchBg" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#133325" />
                    <stop offset="100%" stopColor="#0b1f17" />
                  </linearGradient>
                </defs>
                <rect width="480" height="270" fill="url(#branchBg)" />

                {/* Subtle grid lines */}
                <g stroke="#28493f" strokeWidth="0.6" strokeOpacity="0.45">
                  <line x1="0" y1="90" x2="480" y2="90" />
                  <line x1="0" y1="180" x2="480" y2="180" />
                  <line x1="160" y1="0" x2="160" y2="270" />
                  <line x1="320" y1="0" x2="320" y2="270" />
                </g>

                {/* Stylized coffee branch & leaves */}
                <path
                  d="M36 168 Q170 135 440 105"
                  stroke="#6b4f35"
                  strokeWidth="6"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M115 148 Q95 95 148 74 Q165 118 115 148 Z"
                  fill="#2f5b4e"
                  opacity="0.85"
                />
                <path
                  d="M285 123 Q310 66 368 62 Q355 112 285 123 Z"
                  fill="#2f5b4e"
                  opacity="0.85"
                />
                <path
                  d="M210 134 Q248 182 296 196 Q270 150 210 134 Z"
                  fill="#28493f"
                  opacity="0.9"
                />

                {/* Cherries */}
                <circle cx="136" cy="158" r="14" fill="#ef4444" />
                <circle cx="164" cy="144" r="13" fill="#ef4444" />
                <circle cx="195" cy="154" r="12" fill="#f59e0b" />
                <circle cx="242" cy="126" r="14" fill="#ef4444" />
                <circle cx="272" cy="136" r="12" fill="#10b981" />
                <circle cx="326" cy="122" r="13" fill="#ef4444" />
                <circle cx="356" cy="112" r="11" fill="#78350f" />
                <circle cx="384" cy="124" r="12" fill="#f59e0b" />

                {/* Detection Bounding Boxes */}
                <g fill="none" strokeWidth="2">
                  <rect x="118" y="138" width="36" height="36" rx="4" stroke="#ef4444" />
                  <rect x="148" y="126" width="32" height="34" rx="4" stroke="#ef4444" />
                  <rect x="179" y="138" width="32" height="32" rx="4" stroke="#f59e0b" />
                  <rect x="224" y="108" width="36" height="36" rx="4" stroke="#ef4444" />
                  <rect x="256" y="120" width="32" height="32" rx="4" stroke="#10b981" />
                  <rect x="309" y="105" width="34" height="34" rx="4" stroke="#ef4444" />
                  <rect x="342" y="98" width="28" height="28" rx="4" stroke="#a16207" />
                </g>

                {/* Crisp Labels */}
                <g fontFamily="Inter, sans-serif" fontSize="9" fontWeight="600">
                  <rect x="118" y="124" width="54" height="14" rx="2" fill="#ef4444" />
                  <text x="122" y="134" fill="#ffffff">Ripe 0.94</text>

                  <rect x="179" y="124" width="52" height="14" rx="2" fill="#f59e0b" />
                  <text x="183" y="134" fill="#1c1917">Semi 0.88</text>

                  <rect x="256" y="106" width="56" height="14" rx="2" fill="#10b981" />
                  <text x="260" y="116" fill="#ffffff">Green 0.91</text>

                  <rect x="309" y="91" width="54" height="14" rx="2" fill="#ef4444" />
                  <text x="313" y="101" fill="#ffffff">Ripe 0.96</text>
                </g>
              </svg>

              {/* Animated Sweeping Scanline */}
              <div
                aria-hidden="true"
                className="scanline-sweep pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-emerald-400/25 to-emerald-300/60 border-b border-emerald-300/80"
              />
            </div>

            {/* Sample Progress Bar */}
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-stone-800">
                  Sample Ripeness Distribution
                </span>
                <span className="font-bold text-estate-900 tabular-nums">
                  64% Prime Ripe &bull; Ready to Pick
                </span>
              </div>
              <div className="h-2.5 w-full rounded-sm bg-stone-100 overflow-hidden flex border border-stone-200/80">
                <div className="h-full bg-rose-500" style={{ width: '64%' }} title="Red Cherry 64%" />
                <div className="h-full bg-amber-500" style={{ width: '18%' }} title="Yellow Cherry 18%" />
                <div className="h-full bg-emerald-500" style={{ width: '14%' }} title="Green Cherry 14%" />
                <div className="h-full bg-amber-900" style={{ width: '4%' }} title="Dark Brown 4%" />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-1.5 bg-rose-500 rounded-xs inline-block" /> Red 64%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-1.5 bg-amber-500 rounded-xs inline-block" /> Yellow 18%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-1.5 bg-emerald-500 rounded-xs inline-block" /> Green 14%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-1.5 bg-amber-900 rounded-xs inline-block" /> Brown 4%
                </span>
              </div>
            </div>

            {/* Drag-and-Drop Quick Upload Box */}
            <div className="mt-4 pt-4 border-t border-stone-200/80">
              <input
                ref={quickInputRef}
                type="file"
                accept="image/jpeg,image/png,image/jpg,image/webp"
                multiple
                onChange={(e) => forwardFilesToAnalyzer(e.target.files)}
                className="hidden"
              />
              <div
                role="button"
                tabIndex={0}
                onClick={() => quickInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    quickInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-xl border-2 border-dashed p-4 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-estate-700 bg-estate-100/70'
                    : 'border-stone-300 hover:border-estate-700 bg-[#faf8f5]/80 hover:bg-estate-50/60'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white border border-stone-200 text-estate-900 flex items-center justify-center shrink-0 shadow-2xs">
                    <UploadCloud size={20} />
                  </div>
                  <div className="text-center sm:text-left">
                    <p className="text-xs sm:text-sm font-semibold text-stone-900">
                      Drop coffee branch photos here or click to upload
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Forwards your photos straight into the Ripeness Analyzer (JPG, PNG)
                    </p>
                  </div>
                </div>
              </div>
              {uploadNotice && (
                <p className="mt-2 text-xs font-medium text-rose-700">{uploadNotice}</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ================= 2. 4-COLUMN TOOL GRID ================= */}
      <section id="tools" className="scroll-mt-24 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-950">
              Precision Tools for Field &amp; Estate Teams
            </h2>
            <p className="text-sm text-stone-600 mt-1 max-w-2xl">
              Start immediately with the public Branch Ripeness Scanner, or sign in for full-estate
              section tracking and workforce allocation.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {TOOL_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={() => handleToolClick(card.action)}
                className="group relative text-left bg-white/90 border border-stone-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md hover:-translate-y-1 hover:border-estate-400 transition-all duration-200 overflow-hidden flex flex-col justify-between cursor-pointer"
              >
                {/* Top Accent Bar Reveal on Hover */}
                <span
                  aria-hidden="true"
                  className={`absolute top-0 left-0 right-0 h-1 ${card.accentColor} scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-left`}
                />

                <div>
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center ${card.iconBg} ${card.iconColor}`}
                    >
                      <Icon size={22} />
                    </div>
                    {card.badge && (
                      <span
                        className={`text-[10px] font-semibold px-2.5 py-1 rounded-md border ${
                          card.badgeTone === 'public'
                            ? 'bg-estate-50 text-estate-900 border-estate-200'
                            : 'bg-stone-100 text-stone-700 border-stone-200'
                        }`}
                      >
                        {card.badge}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-stone-950 mb-1.5">
                    {card.title}
                  </h3>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    {card.description}
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-stone-100 flex items-center justify-between text-xs font-semibold text-estate-900">
                  <span>{card.ctaLabel}</span>
                  <ArrowRight
                    size={15}
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ================= 3. DOMAIN BREAKDOWN STRIP ================= */}
      <ScrollReveal>
        <section id="classes" className="scroll-mt-24 space-y-5">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-stone-950">
              5-Class Biological Cherry Breakdown
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Every detected fruit is assigned to one of five maturity categories; occluded cherries
              are isolated so ripeness percentages stay accurate.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {CHERRY_CLASSES.map((item) => (
              <div
                key={item.id}
                className="bg-white/90 border border-stone-200/90 rounded-2xl p-4 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div
                    className="h-1.5 w-full rounded-xs mb-3.5"
                    style={{ backgroundColor: item.barColor }}
                  />
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-bold text-stone-950">{item.name}</span>
                    <span className="text-[10px] font-mono font-semibold text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded">
                      #{item.id}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-estate-800 mb-2">
                    {item.stage}
                  </div>
                  <p className="text-xs text-stone-600 leading-relaxed">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </ScrollReveal>

      {/* ================= 4. 3-STEP HOW IT WORKS ================= */}
      <ScrollReveal delayMs={60}>
        <section id="how-it-works" className="scroll-mt-24 space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-stone-950">
              How It Works
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              From branch photograph to harvest decision in three transparent steps.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {HOW_IT_WORKS_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.step}
                  className="bg-white/90 border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-estate-50 border border-estate-200 text-estate-900 flex items-center justify-center">
                      <Icon size={20} />
                    </div>
                    <span className="text-xs font-mono font-bold text-stone-500">
                      STEP {step.step}
                    </span>
                  </div>
                  <div className={`h-1 w-12 rounded-xs ${step.barClass}`} />
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-stone-950">{step.title}</h3>
                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </ScrollReveal>

      {/* ================= 5. BOTTOM SIGN-IN CALLOUT ================= */}
      <ScrollReveal delayMs={80}>
        <section className="bg-estate-950 text-white rounded-2xl p-6 sm:p-9 border border-estate-900 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <span className="w-6 h-1 bg-emerald-400 rounded-xs inline-block" />
              <span>Private Estate Workspace</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Unlock Section Tracking, Whole-Plant Tiling &amp; Labour Planning
            </h2>
            <p className="text-xs sm:text-sm text-estate-200 leading-relaxed">
              Sign in or register your coffee estate to persist block ripeness history, log daily
              harvest yields, and automate picker allocation across sections.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-estate-800 hover:bg-estate-700 border border-estate-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <LogIn size={16} />
              <span>Log in</span>
            </button>
            <button
              type="button"
              onClick={() => openAuth('register')}
              className="btn-shine inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-stone-100 text-estate-950 text-sm font-semibold transition-colors cursor-pointer"
            >
              <UserPlus size={16} />
              <span>Sign up</span>
            </button>
          </div>
        </section>
      </ScrollReveal>
    </div>
  );
};
