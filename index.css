/* ===== PREMIUM TYPOGRAPHY ===== */
/* Space Grotesk = geometric, futuristic display face for the wordmark.
   Inter Tight  = razor-sharp UI type at every size for body copy.
   JetBrains Mono = engineered mono for badges / kickers.
   Fonts imported first so they take effect before any @layer rules. */
/* Google Fonts are now loaded via a <link rel="stylesheet"> in index.html
   (parallel, non-blocking) instead of an @import here - see index.html
   for the explanation. Do not re-add the @import. */
@import "tailwindcss";

body {
  font-family: 'Inter Tight', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  font-feature-settings: 'ss01', 'cv11';
}

/* World-class display wordmark - inspired by Linear / Vercel / Arc.
   Uses Space Grotesk with negative tracking + optical adjustments so
   the letterforms lock into a single elegant unit. */
.wordmark {
  font-family: 'Space Grotesk', 'Inter Tight', sans-serif;
  font-weight: 500;
  letter-spacing: -0.055em;
  font-feature-settings: 'ss01', 'ss02', 'ss03';
  font-optical-sizing: auto;
}
.wordmark-bold {
  font-weight: 600;
  letter-spacing: -0.06em;
}

.kicker {
  font-family: 'JetBrains Mono', ui-monospace, 'SF Mono', monospace;
  font-weight: 500;
  letter-spacing: 0.22em;
  font-variant-caps: all-small-caps;
}

/* ===== HERO EFFECTS - Premium landing animations ===== */
@keyframes wordmarkShimmer {
  0%   { background-position:   0% 50%; }
  50%  { background-position: 100% 50%; }
  100% { background-position:   0% 50%; }
}
.wordmark-shimmer {
  background: linear-gradient(
    110deg,
    #ffffff 0%,
    #ffffff 30%,
    #c4b5fd 45%,
    #f0abfc 52%,
    #a5b4fc 59%,
    #ffffff 74%,
    #ffffff 100%
  );
  background-size: 250% auto;
  -webkit-background-clip: text;
          background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: wordmarkShimmer 8s ease-in-out infinite;
}

@keyframes float-slow {
  0%, 100% { transform: translateY(0px) rotate(0deg); }
  50%      { transform: translateY(-14px) rotate(2deg); }
}
.animate-float-slow { animation: float-slow 7s ease-in-out infinite; }

@keyframes glow-pulse {
  0%, 100% { opacity: 0.55; transform: scale(1); }
  50%      { opacity: 0.85; transform: scale(1.08); }
}
.animate-glow-pulse { animation: glow-pulse 4.5s ease-in-out infinite; }

@keyframes orbit-rot {
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
}
.animate-orbit { animation: orbit-rot 22s linear infinite; }

@keyframes conic-spin {
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
}
.animate-conic-spin { animation: conic-spin 12s linear infinite; }

@keyframes drift-up {
  from { opacity: 0; transform: translateY(24px); filter: blur(6px); }
  to   { opacity: 1; transform: translateY(0);     filter: blur(0);  }
}
.animate-drift-up          { animation: drift-up 1.0s cubic-bezier(0.16, 1, 0.3, 1) both; }
.animate-drift-up.delay-1  { animation-delay: 0.15s; }
.animate-drift-up.delay-2  { animation-delay: 0.30s; }
.animate-drift-up.delay-3  { animation-delay: 0.45s; }
.animate-drift-up.delay-4  { animation-delay: 0.60s; }
.animate-drift-up.delay-5  { animation-delay: 0.75s; }

/* Aurora gradient background for the hero */
@keyframes aurora {
  0%, 100% { transform: translate3d(-8%, -6%, 0) rotate(0deg); }
  50%      { transform: translate3d( 8%,  4%, 0) rotate(180deg); }
}
.hero-aurora::before,
.hero-aurora::after {
  content: '';
  position: absolute;
  inset: -40%;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(closest-side, rgba(139,92,246,0.55), transparent 65%),
    radial-gradient(closest-side, rgba(217,70,239,0.35), transparent 65%),
    radial-gradient(closest-side, rgba(56,189,248,0.35), transparent 65%);
  background-position: 20% 30%, 70% 40%, 50% 80%;
  background-size: 55% 55%, 45% 45%, 50% 50%;
  background-repeat: no-repeat;
  filter: blur(70px);
  opacity: 0.75;
  animation: aurora 18s ease-in-out infinite;
}
.hero-aurora::after {
  animation-duration: 26s;
  animation-direction: reverse;
  opacity: 0.45;
}

/* Gradient border ring for the CTA */
.cta-ring {
  position: relative;
  isolation: isolate;
}
.cta-ring::before {
  content: '';
  position: absolute;
  inset: -1.5px;
  border-radius: inherit;
  padding: 1.5px;
  background: conic-gradient(from 180deg, #818cf8, #d946ef, #38bdf8, #818cf8);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
          mask-composite: exclude;
  z-index: -1;
  animation: conic-spin 6s linear infinite;
}

/* ===== ORIGINAL ANIMATIONS ===== */
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes slideUp {
  from { opacity: 0; transform: translateY(30px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes slideInRight {
  from { opacity: 0; transform: translateX(30px); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes scaleIn {
  from { transform: scale(0.9); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
@keyframes pulse-glow {
  0%, 100% { box-shadow: 0 0 0 0 rgba(99, 102, 241, 0.4); }
  50% { box-shadow: 0 0 0 15px rgba(99, 102, 241, 0); }
}

.animate-fadeIn { animation: fadeIn 0.4s ease-out; }
.animate-slideUp { animation: slideUp 0.5s ease-out; }
.animate-slideInRight { animation: slideInRight 0.4s ease-out; }
.animate-scaleIn { animation: scaleIn 0.3s ease-out; }

/* ===== SCROLLBAR ===== */
::-webkit-scrollbar { width: 4px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
::-webkit-scrollbar-thumb:hover { background: #94a3b8; }

/* ===== PRINT ===== */
@media print {
  body { background: white !important; }
  .no-print { display: none !important; }
  .print-shadow { box-shadow: none !important; }
  @page { margin: 0.5in; }
}

/* ===== LINE CLAMP ===== */
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* ===== GLASS EFFECT ===== */
.glass {
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(20px);
}

/* ===== SAFE AREA ===== */
.safe-area-bottom {
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

/* ===================================================== */
/* ===================== DARK MODE ===================== */
/* ===================================================== */
html.dark {
  color-scheme: dark;
  background-color: #0a0e17;
}

/* Base surfaces - page bg is darkest, cards are a step lighter (mirrors light mode
   where bg-slate-50 page is slightly darker/greyer than bg-white cards) */
.dark .bg-slate-50 { background-color: #0a0e17; }
.dark .bg-white { background-color: #131a2b; }
.dark .bg-slate-100 { background-color: #1c2438; }
.dark .bg-slate-200 { background-color: #2a3450; }
.dark .bg-slate-900 { background-color: #05070d; }

/* translucent surfaces (headers / nav bars use bg-white/xx) */
.dark .bg-white\/80 { background-color: rgba(19, 26, 43, 0.8); }
.dark .bg-white\/90 { background-color: rgba(19, 26, 43, 0.9); }
.dark .bg-white\/70 { background-color: rgba(19, 26, 43, 0.7); }

/* Text */
.dark .text-slate-900 { color: #f1f5f9; }
.dark .text-slate-800 { color: #e2e8f0; }
.dark .text-slate-700 { color: #cbd5e1; }
.dark .text-slate-600 { color: #a3adc2; }
.dark .text-slate-500 { color: #8a95ac; }
.dark .text-slate-400 { color: #6b7690; }
.dark .text-slate-300 { color: #4b5670; }
.dark .placeholder-slate-400::placeholder { color: #5b6784; }

/* Borders / dividers */
.dark .border-slate-100 { border-color: #1e2740; }
.dark .border-slate-200 { border-color: #2a3450; }
.dark .divide-slate-100 > :not([hidden]) ~ :not([hidden]) { border-color: #1e2740; }
.dark .divide-slate-50 > :not([hidden]) ~ :not([hidden]) { border-color: #1e2740; }

/* Form elements */
.dark input, .dark select, .dark textarea {
  background-color: #131a2b;
  color: #f1f5f9;
  border-color: #2a3450;
}
.dark input::placeholder, .dark textarea::placeholder { color: #5b6784; }

/* Hover states */
.dark .hover\:bg-slate-50:hover { background-color: #1c2438; }
.dark .hover\:bg-slate-100:hover { background-color: #232c46; }
.dark .hover\:bg-slate-200:hover { background-color: #2a3450; }
.dark .hover\:bg-red-50:hover { background-color: rgba(239, 68, 68, 0.15); }
.dark .hover\:bg-emerald-50:hover { background-color: rgba(16, 185, 129, 0.15); }
.dark .hover\:bg-blue-50:hover { background-color: rgba(59, 130, 246, 0.15); }
.dark .hover\:bg-indigo-50:hover { background-color: rgba(99, 102, 241, 0.18); }
.dark .hover\:text-indigo-800:hover { color: #a5b4fc; }
.dark .hover\:text-red-600:hover { color: #f87171; }
.dark .hover\:text-slate-600:hover { color: #cbd5e1; }
.dark .hover\:text-slate-800:hover { color: #e2e8f0; }
.dark .hover\:border-slate-300:hover { border-color: #384768; }

/* Soft tint badges & banners */
.dark .bg-emerald-50 { background-color: rgba(16, 185, 129, 0.12); }
.dark .bg-emerald-100 { background-color: rgba(16, 185, 129, 0.2); }
.dark .text-emerald-700 { color: #6ee7b7; }
.dark .text-emerald-600 { color: #34d399; }
.dark .border-emerald-100 { border-color: rgba(16, 185, 129, 0.25); }

.dark .bg-blue-100 { background-color: rgba(59, 130, 246, 0.2); }
.dark .text-blue-700 { color: #93c5fd; }
.dark .text-blue-600 { color: #60a5fa; }

.dark .bg-red-50 { background-color: rgba(239, 68, 68, 0.12); }
.dark .bg-red-100 { background-color: rgba(239, 68, 68, 0.2); }
.dark .text-red-700 { color: #fca5a5; }
.dark .text-red-600 { color: #f87171; }

.dark .bg-amber-100 { background-color: rgba(245, 158, 11, 0.2); }
.dark .text-amber-700 { color: #fcd34d; }
.dark .text-amber-600 { color: #fbbf24; }

.dark .bg-indigo-50 { background-color: rgba(99, 102, 241, 0.15); }
.dark .bg-indigo-100 { background-color: rgba(99, 102, 241, 0.25); }
.dark .text-indigo-700 { color: #a5b4fc; }
.dark .text-indigo-600 { color: #818cf8; }

.dark .bg-purple-100 { background-color: rgba(168, 85, 247, 0.2); }
.dark .text-purple-700 { color: #d8b4fe; }

.dark .bg-rose-100 { background-color: rgba(244, 63, 94, 0.2); }

/* Modal overlay stays black, fine as-is in both modes */

/* Scrollbar in dark mode */
.dark ::-webkit-scrollbar-thumb { background: #2a3450; }
.dark ::-webkit-scrollbar-thumb:hover { background: #384768; }
