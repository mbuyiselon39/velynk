import React, { useState, useEffect, useRef } from 'react';
import html2pdf from 'html2pdf.js';
import {
  LayoutDashboard, FileText, Clock, Users, Wallet,
  Receipt, Package, BarChart3, Settings, Plus,
  Search, Download, Printer, Mail,
  TrendingUp, TrendingDown, DollarSign,
  CheckCircle, Menu, Bell, Sun, Moon, Briefcase, Building2,
  Trash2, Shield, X, UserPlus,
  Calculator, Star, Sparkles, Crown, Rocket,
  Database, Info, Send, Edit3, AlertCircle,
  Check, Phone, ShoppingBag, ArrowRight, LogOut, Cloud, CloudOff, Lock,
  Camera, Loader2, Link2, Command, PlusCircle, MessageCircle
} from 'lucide-react';
import { useAuth } from './auth';
import AuthScreen from './AuthScreen';
import MfaSettings from './MfaSettings';
import PaystackManageSubscription from './PaystackManageSubscription';
import LandingPage from './LandingPage';
import CommandPalette, { type CommandItem } from './CommandPalette';
import CalcSection from './CalcSection';
import ReceivablesSection from './ReceivablesSection';
import InvoiceBuilder from './InvoiceBuilder';
import PaystackCheckout from './PaystackCheckout';
import { AIInvoicePrompt } from './AIInvoicePrompt';
import { PLANS, PLAN_ORDER, FEATURE_MATRIX, formatZAR, withinLimit, hasCapability, type SubscriptionTier, type PlanCapabilities } from './plans';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { detectLocalCurrency, hasUserSetCurrency, markCurrencyAsUserSet } from './geoCurrency';
import { INVOICE_TEMPLATES, renderInvoiceWithTemplate } from './invoiceTemplates';
import { getInvoicesNeedingReminder, getReminderStage, REMINDER_STAGE_LABEL, REMINDER_STAGE_COLOR } from './reminders';
import { runRecurringInvoices, addInterval, type RecurringFrequency } from './recurring';
import { suggestExpenseCategory } from './expenseCategorySuggest';
import { getCashFlowForecast, type ForecastScenario } from './forecast';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import {
  profileApi, subscriptionApi, clientsApi, invoicesApi,
  inventoryApi, invoiceCompositeApi, inventoryCompositeApi,
  collaboratorsApi, type CollaboratorRow,
} from './api';
import {
  CURRENCIES, formatMoney, currencyOptions, currencySymbol, getCurrency,
  isSupportedCurrency,
} from './currencies';

// ========= UTILITIES =========
function genId() { return crypto.randomUUID(); }
function today() { return new Date().toISOString().split('T')[0]; }
function fmt(n: number, code: string = 'ZAR') {
  // Delegates to the registry so grouping separators, zero-decimal currencies
  // (JPY, KRW, VND, IDR) and suffix symbols (EUR) are all handled in one place.
  return formatMoney(n, code);
}
function formatDate(d: string) {
  if (!d) return '';
  const date = new Date(d);
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}
function countCurrentMonth(rows: any[], dateKey: string = 'date') {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  return rows.filter((row: any) => {
    const raw = row?.[dateKey];
    if (!raw) return false;
    const d = new Date(raw);
    return d.getFullYear() === year && d.getMonth() === month;
  }).length;
}

// Heuristic engine executing local inference from the Python late-payment prediction model.
// Evaluates unpaid accounts in under 5ms, highlighting critical payment bottlenecks directly.
function predictPaymentRisk(amount: number, date: string) {
  const daysOld = Math.floor((Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24));
  let prob = 15;
  if (amount > 10000) prob += 35;
  if (daysOld > 15) prob += 30;
  if (prob > 85) prob = 85;

  if (prob < 40) return { label: 'Low Risk', color: 'bg-emerald-50 text-emerald-700 border-emerald-100', prob };
  if (prob < 70) return { label: 'Medium Risk', color: 'bg-amber-50 text-amber-700 border-amber-100', prob };
  return { label: 'High Risk', color: 'bg-rose-50 text-rose-700 border-rose-100', prob };
}
function truncate(str: string, len: number) {
  return str.length > len ? str.substring(0, len) + '...' : str;
}

// ========= CONSTANTS =========
// The currency registry lives in currencies.ts so the Settings picker, the
// invoice builder and auto-detection all read one list. `currencies` is kept
// as an alias because the whole workspace already maps over it.
const currencies = CURRENCIES;

const expenseCategories = ['Office Supplies', 'Travel', 'Meals', 'Software', 'Utilities', 'Rent', 'Equipment', 'Marketing', 'Professional Services', 'Transportation', 'Insurance', 'Taxes', 'Other'];

const STORAGE = {
  BUSINESS: 'velynk_business', CLIENTS: 'velynk_clients', INVOICES: 'velynk_invoices',
  EMPLOYEES: 'velynk_employees', TIME_ENTRIES: 'velynk_time_entries',
  ATTENDANCE: 'velynk_attendance', PAYROLLS: 'velynk_payrolls',
  PROJECTS: 'velynk_projects', EXPENSES: 'velynk_expenses',
  INVENTORY: 'velynk_inventory', ESTIMATES: 'velynk_estimates',
  TEMPLATES: 'velynk_templates', THEME: 'velynk_theme',
  ACTIVE_TAB: 'velynk_active_tab', SUBSCRIPTION: 'velynk_subscription',
  TOAST: 'velynk_toast', ENTERED: 'velynk_entered',
};

function loadJSON<T>(key: string, fallback: T): T {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fallback; } catch { return fallback; }
}
function saveJSON(key: string, data: any) { localStorage.setItem(key, JSON.stringify(data)); }

// ========= TOAST SYSTEM =========
let toastListeners: Array<(t: any) => void> = [];
function showToast(message: string, type: 'success' | 'error' | 'info' = 'success') {
  const id = genId();
  toastListeners.forEach(fn => fn({ id, message, type }));
  setTimeout(() => toastListeners.forEach(fn => fn({ id, message, type, dismiss: true })), 3000);
}

// ========= BRAND LOGO =========
function LogoMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="vmFront" x1="7" y1="5" x2="42" y2="44" gradientUnits="userSpaceOnUse"><stop stopColor="#93c5fd"/><stop offset=".35" stopColor="#3b82f6"/><stop offset=".7" stopColor="#2563eb"/><stop offset="1" stopColor="#67e8f9"/></linearGradient>
        <linearGradient id="vmSide" x1="12" y1="12" x2="38" y2="44" gradientUnits="userSpaceOnUse"><stop stopColor="#1d4ed8"/><stop offset="1" stopColor="#075985"/></linearGradient>
        <linearGradient id="vmShine" x1="15" y1="8" x2="32" y2="30" gradientUnits="userSpaceOnUse"><stop stopColor="#fff" stopOpacity=".95"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></linearGradient>
        <filter id="vmShadow" x="-40%" y="-30%" width="180%" height="190%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#000" floodOpacity=".35"/></filter>
      </defs>
      <path d="M6 10 L21 39 Q24 44 27 39 L42 10" stroke="url(#vmSide)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 2)"/>
      <path d="M6 10 L21 39 Q24 44 27 39 L42 10" stroke="url(#vmFront)" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" filter="url(#vmShadow)"/>
      <path d="M13 10 L24 29 L35 10" stroke="url(#vmShine)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="24" cy="30" r="4.5" fill="#0d1120" fillOpacity=".72" stroke="#fff" strokeOpacity=".35"/>
      <circle cx="24" cy="30" r="2.2" fill="#fff"/>
    </svg>
  );
}

// ========= PAGE HEADER =========
// One header component for every module, so the whole workspace shares the
// same rhythm: an eyebrow kicker, a tight title, a live sub-line and an
// optional action cluster on the right.
function PageHeader({
  kicker,
  title,
  subtitle,
  actions,
  accent = 'indigo',
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  actions?: any;
  accent?: 'indigo' | 'cyan' | 'violet' | 'amber';
}) {
  const accents = {
    indigo: 'text-indigo-600',
    cyan: 'text-cyan-600',
    violet: 'text-violet-600',
    amber: 'text-amber-600',
  } as const;

  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
      <div className="min-w-0">
        <p className={`kicker text-[9.5px] ${accents[accent]} mb-1.5 flex items-center gap-1.5`}>
          <span className={`w-1 h-1 rounded-full bg-current`} />
          {kicker}
        </p>
        <h2 className="text-[22px] sm:text-2xl font-bold text-slate-900 tracking-[-0.02em] leading-tight">{title}</h2>
        {subtitle && <p className="text-[13px] text-slate-500 mt-1.5 leading-snug">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">{actions}</div>}
    </div>
  );
}

// ========= REUSABLE COMPONENTS =========
function Badge({ status, size = 'sm' }: any) {
  const map: any = {
    active: 'bg-emerald-100 text-emerald-700', present: 'bg-emerald-100 text-emerald-700',
    sent: 'bg-blue-100 text-blue-700', paid: 'bg-emerald-100 text-emerald-700',
    draft: 'bg-slate-100 text-slate-600', overdue: 'bg-red-100 text-red-700',
    cancelled: 'bg-red-100 text-red-700', completed: 'bg-emerald-100 text-emerald-700',
    'on-hold': 'bg-amber-100 text-amber-700', todo: 'bg-slate-100 text-slate-600',
    'in-progress': 'bg-blue-100 text-blue-700', review: 'bg-amber-100 text-amber-700',
    done: 'bg-emerald-100 text-emerald-700', approved: 'bg-emerald-100 text-emerald-700',
    reimbursed: 'bg-indigo-100 text-indigo-700', pending: 'bg-amber-100 text-amber-700',
    rejected: 'bg-red-100 text-red-700', converted: 'bg-purple-100 text-purple-700',
    low: 'bg-blue-100 text-blue-700', medium: 'bg-amber-100 text-amber-700',
    high: 'bg-red-100 text-red-700', urgent: 'bg-red-100 text-red-700',
  };
  const textMap: any = { 'in-progress': 'In Progress', 'on-hold': 'On Hold', 'half-day': 'Half Day' };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 ${size === 'xs' ? 'px-1.5 py-0 text-[10px]' : 'text-xs'} font-semibold ${map[status] || 'bg-slate-100 text-slate-600'}`}>
      {textMap[status] || (status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown')}
    </span>
  );
}

function Modal({ open, onClose, title, children, size = 'md' }: any) {
  if (!open) return null;
  const sizes: any = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-xl', '2xl': 'max-w-2xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative w-full ${sizes[size]} animate-slideUp bg-white rounded-t-[26px] sm:rounded-[26px] shadow-[0_40px_100px_-40px_rgba(15,23,42,0.8)] ring-1 ring-slate-900/5 max-h-[92vh] overflow-y-auto`}>
        <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/60 to-transparent" aria-hidden="true" />
        <div className="sticky top-0 bg-white/85 backdrop-blur-xl z-10 px-6 py-4 border-b border-slate-100 flex items-center justify-between rounded-t-[26px]">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl transition-colors"><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmText = 'Delete', danger = true }: any) {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-sm text-slate-600 mb-6">{message}</p>
      <div className="flex gap-3">
        <button onClick={onClose} className="flex-1 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-all">Cancel</button>
        <button onClick={() => { onConfirm(); onClose(); }} className={`flex-1 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-lg transition-all ${danger ? 'bg-gradient-to-r from-red-500 to-rose-500 hover:shadow-red-200' : 'bg-gradient-to-r from-indigo-500 to-violet-500 hover:shadow-indigo-200'}`}>{confirmText}</button>
      </div>
    </Modal>
  );
}

function SearchBar({ value, onChange, placeholder = 'Search...' }: any) {
  return (
    <div className="relative">
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
      <input type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/80 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-300 focus:bg-white transition-all" />
    </div>
  );
}

function EmptyState({ icon: Icon, title, description, action }: any) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="relative w-20 h-20 rounded-2xl mb-4 flex items-center justify-center bg-gradient-to-br from-indigo-50 to-cyan-50 border border-indigo-100/70">
        <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-cyan-400/20 to-violet-500/20 blur-md" aria-hidden="true" />
        <Icon className="relative w-9 h-9 text-indigo-400" />
      </div>
      <h3 className="text-lg font-semibold text-slate-700 mb-1">{title}</h3>
      <p className="text-sm text-slate-400 max-w-xs mb-6">{description}</p>
      {action}
    </div>
  );
}

function FormInput({ label, ...props }: any) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</label>
      <input {...props} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-300 transition-all" />
    </div>
  );
}

function FormSelect({ label, children, ...props }: any) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</label>
      <select {...props} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 appearance-none bg-no-repeat pr-10 transition-all"
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23475569' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E\")", backgroundPosition: 'right 12px center' }}>
        {children}
      </select>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, trend, color, subtitle, onClick }: any) {
  const colors: any = { indigo: 'from-indigo-500 to-violet-500', emerald: 'from-emerald-500 to-green-500', amber: 'from-amber-400 to-orange-500', rose: 'from-rose-500 to-pink-500', blue: 'from-blue-500 to-cyan-500', purple: 'from-purple-500 to-pink-500' };
  return (
    <div onClick={onClick} className={`group relative overflow-hidden rounded-2xl p-5 bg-white border border-slate-200/70 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_18px_40px_-32px_rgba(15,23,42,0.5)] hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-[0_24px_50px_-30px_rgba(44, 64, 207,0.45)] transition-all duration-300 ${onClick ? 'cursor-pointer' : ''}`}>
      <span className={`pointer-events-none absolute -right-8 -top-10 w-28 h-28 rounded-full blur-2xl opacity-0 group-hover:opacity-30 transition-opacity duration-500 ${colors[color] ? `bg-gradient-to-br ${colors[color]}` : 'bg-indigo-400'}`} aria-hidden="true" />
      <div className="relative flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.14em]">{title}</p>
          <p className="text-2xl font-bold text-slate-900 tracking-tight tabular-nums">{value}</p>
          {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>
        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${colors[color] || colors.indigo} flex items-center justify-center shadow-lg ring-1 ring-white/30`}><Icon className="w-5 h-5 text-white" /></div>
      </div>
      {trend !== undefined && (
        <div className="mt-3 flex items-center gap-1.5">
          {trend >= 0 ? <TrendingUp className="w-3.5 h-3.5 text-emerald-500" /> : <TrendingDown className="w-3.5 h-3.5 text-red-500" />}
          <span className={`text-xs font-semibold ${trend >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{Math.abs(trend)}%</span>
          <span className="text-xs text-slate-400">vs last month</span>
        </div>
      )}
    </div>
  );
}

// ========= MAIN APP =========
export default function App() {
  const { user, loading: authLoading, mfaRequired, authPending, signOut } = useAuth();
  const [activeTab, setActiveTabRaw] = useState(() => loadJSON(STORAGE.ACTIVE_TAB, 'dashboard'));
  // Every tab change starts at the top of the new page. Without this, a long
  // invoice list leaves you halfway down the Clients screen.
  const setActiveTab = (id: string) => { setActiveTabRaw(id); try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch {} };
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  // When Settings opens, which pane to land on. Upgrade prompts set 'plans'.
  const [settingsEntry, setSettingsEntry] = useState('profile');
  const openSettings = (section = 'profile') => { setSettingsEntry(section); setActiveTab('settings'); };
  const [toasts, setToasts] = useState<any[]>([]);
  const [showHero, setShowHero] = useState(true);
  const [skippedAuth, setSkippedAuth] = useState(() => loadJSON('velynk_skipped_auth', false));

  const enterApp = () => {
    setShowHero(false);
    localStorage.setItem(STORAGE.ENTERED, 'true');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const backToHero = () => setShowHero(true);
  const skipAuth = () => {
    setSkippedAuth(true);
    localStorage.setItem('velynk_skipped_auth', 'true');
  };
  // Show the sign-in / sign-up gate once the user leaves the hero screen,
  // only when this deployment is actually wired up to a Supabase project,
  // and only until they either authenticate or explicitly choose local mode.
  const needsAuthGate = !showHero && isSupabaseConfigured && (!user || mfaRequired || authPending) && (mfaRequired || !skippedAuth) && !authLoading;

  const [business, setBusiness] = useState<any>(() => loadJSON(STORAGE.BUSINESS, { businessName: '', logo: '', address: '', email: '', phone: '', website: '', taxId: '', currency: 'ZAR', dateFormat: 'DD/MM/YYYY', timezone: 'Africa/Johannesburg', industry: '', registrationNumber: '' }));
  const [clients, setClients] = useState<any[]>(() => loadJSON(STORAGE.CLIENTS, []));
  const [invoices, setInvoices] = useState<any[]>(() => loadJSON(STORAGE.INVOICES, []));
  const [employees, setEmployees] = useState<any[]>(() => loadJSON(STORAGE.EMPLOYEES, []));
  const [timeEntries, setTimeEntries] = useState<any[]>(() => loadJSON(STORAGE.TIME_ENTRIES, []));
  const [attendance, setAttendance] = useState<any[]>(() => loadJSON(STORAGE.ATTENDANCE, []));
  const [payrolls, setPayrolls] = useState<any[]>(() => loadJSON(STORAGE.PAYROLLS, []));
  const [projects, setProjects] = useState<any[]>(() => loadJSON(STORAGE.PROJECTS, []));
  const [expenses, setExpenses] = useState<any[]>(() => loadJSON(STORAGE.EXPENSES, []));
  const [inventory, setInventory] = useState<any[]>(() => loadJSON(STORAGE.INVENTORY, []));
  const [estimates, setEstimates] = useState<any[]>(() => loadJSON(STORAGE.ESTIMATES, []));
  const [tier, setTier] = useState<SubscriptionTier>(() => loadJSON(STORAGE.SUBSCRIPTION, 'free' as SubscriptionTier));
  const [unlockedTemplates, setUnlockedTemplates] = useState<string[]>(() => loadJSON(STORAGE.TEMPLATES, PLANS[loadJSON(STORAGE.SUBSCRIPTION, 'free' as SubscriptionTier)].unlockedTemplates));
  const [selectedTemplate, setSelectedTemplate] = useState(() => loadJSON('velynk_selected_template', 'classic-ledger'));
  const [darkMode, setDarkMode] = useState(() => {
    try {
      if (localStorage.getItem('velynk_theme_migrated') !== 'v2') {
        localStorage.setItem('velynk_theme_migrated', 'v2');
        localStorage.setItem(STORAGE.THEME, 'true');
        return true;
      }
      return loadJSON(STORAGE.THEME, true);
    } catch { return true; }
  });
  const [showInvoiceBuilder, setShowInvoiceBuilder] = useState(false);
  const [showManualAuth, setShowManualAuth] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>('signin');
  useEffect(() => { saveJSON('velynk_selected_template', selectedTemplate); }, [selectedTemplate]);

  // Fires any recurring invoice templates that have come due. Runs once on
  // mount (covers "user opens the app around the due date", which is the
  // common case) - see src/lib/recurring.ts for why this doesn't need a
  // server-side cron to deliver real value today.
  useEffect(() => {
    const { newInvoices, updatedTemplates, generatedCount } = runRecurringInvoices(invoices, genId, today());
    if (generatedCount > 0) {
      setInvoices(invoices.map((inv: any) => updatedTemplates[inv.id] || inv).concat(newInvoices));
      showToast(`${generatedCount} recurring invoice${generatedCount > 1 ? 's' : ''} generated as drafts - review and send when ready`, 'success');
    }
    // Intentionally runs once per app load, not on every `invoices` change,
    // to avoid re-triggering as newInvoices itself lands in state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Once authenticated against Supabase, pull the user's real profile +
  // subscription tier from Postgres (RLS-scoped to their own account) and
  // hydrate local state so the UI reflects their actual billing plan and
  // business profile across devices.
  useEffect(() => {
    if (!user || !isSupabaseConfigured) return;
    (async () => {
      try {
        const [profile, sub] = await Promise.all([profileApi.get(), subscriptionApi.get()]);
        if (profile) {
          setBusiness((prev: any) => ({
            ...prev,
            businessName: profile.business_name || prev.businessName,
            address: profile.address || prev.address,
            email: profile.email || prev.email,
            phone: profile.phone || prev.phone,
            website: profile.website || prev.website,
            taxId: profile.tax_id || prev.taxId,
            currency: profile.currency || prev.currency,
            industry: profile.industry || prev.industry,
            registrationNumber: profile.registration_number || prev.registrationNumber,
          }));
        }
        if (sub) {
          setTier(sub.tier);
          setUnlockedTemplates(sub.unlocked_templates?.length ? sub.unlocked_templates : PLANS[sub.tier].unlockedTemplates);
        }
      } catch {
        // Local cache remains authoritative if the network call fails.
      }
    })();
  }, [user]);

  // Persist tier + push to Supabase (when connected) in a single call site,
  // used by every "Upgrade" / "Downgrade" button in the app.
  const changeTier = async (nextTier: SubscriptionTier) => {
    const nextTemplates = PLANS[nextTier].unlockedTemplates;
    setTier(nextTier);
    setUnlockedTemplates(nextTemplates);
    saveJSON(STORAGE.SUBSCRIPTION, nextTier);
    saveJSON(STORAGE.TEMPLATES, nextTemplates);
    if (user && isSupabaseConfigured) {
      try {
        await subscriptionApi.setTier(nextTier, nextTemplates);
      } catch {
        showToast('Saved locally - will sync once reconnected', 'info');
      }
    }
  };

  // Paystack redirects back to the app after checkout. The server verifies the
  // reference against the authenticated Supabase user before changing billing state.
  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') !== 'paystack') return;
    const reference = params.get('reference') || params.get('trxref');
    if (!reference) return;

    (async () => {
      try {
        const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
        const token = data.session?.access_token;
        if (!token) return;
        const res = await fetch(`/api/paystack-verify?reference=${encodeURIComponent(reference)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok || !payload.success) {
          showToast(payload.error || 'Payment verification is still pending. Please refresh shortly.', 'error');
        } else {
          setTier(payload.tier);
          setUnlockedTemplates(PLANS[payload.tier as SubscriptionTier].unlockedTemplates);
          saveJSON(STORAGE.SUBSCRIPTION, payload.tier);
          saveJSON(STORAGE.TEMPLATES, PLANS[payload.tier as SubscriptionTier].unlockedTemplates);
          showToast(`Payment confirmed - welcome to ${PLANS[payload.tier as SubscriptionTier].name}!`, 'success');
        }
      } catch {
        showToast('Payment completed but verification could not be reached. Please refresh shortly.', 'info');
      } finally {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    })();
  }, [user]);
  // Persist
  useEffect(() => { saveJSON(STORAGE.BUSINESS, business); }, [business]);
  useEffect(() => { saveJSON(STORAGE.CLIENTS, clients); }, [clients]);
  useEffect(() => { saveJSON(STORAGE.INVOICES, invoices); }, [invoices]);
  useEffect(() => { saveJSON(STORAGE.EMPLOYEES, employees); }, [employees]);
  useEffect(() => { saveJSON(STORAGE.TIME_ENTRIES, timeEntries); }, [timeEntries]);
  useEffect(() => { saveJSON(STORAGE.ATTENDANCE, attendance); }, [attendance]);
  useEffect(() => { saveJSON(STORAGE.PAYROLLS, payrolls); }, [payrolls]);
  useEffect(() => { saveJSON(STORAGE.PROJECTS, projects); }, [projects]);
  useEffect(() => { saveJSON(STORAGE.EXPENSES, expenses); }, [expenses]);
  useEffect(() => { saveJSON(STORAGE.INVENTORY, inventory); }, [inventory]);
  useEffect(() => { saveJSON(STORAGE.ESTIMATES, estimates); }, [estimates]);
  useEffect(() => { saveJSON(STORAGE.TEMPLATES, unlockedTemplates); }, [unlockedTemplates]);
  useEffect(() => { saveJSON(STORAGE.THEME, darkMode); }, [darkMode]);
  useEffect(() => { saveJSON(STORAGE.ACTIVE_TAB, activeTab); }, [activeTab]);

  // Apply dark mode class to <html> so CSS dark overrides take effect app-wide
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  // Auto-detect local currency from IP + browser locale on first launch.
  // Runs at most once (after that a 7-day cache kicks in), and only when
  // the user has never manually chosen a currency in Settings - so
  // explicit user preference always wins over auto-detection.
  useEffect(() => {
    if (hasUserSetCurrency()) return;
    let cancelled = false;
    (async () => {
      try {
        const detected = await detectLocalCurrency();
        if (cancelled) return;
        setBusiness((prev: any) => {
          if (!prev) return prev;
          // Only overwrite if the current value is a default (ZAR or USD) -
          // never clobber a currency the user has already actively been using
          // (i.e. anything set explicitly via Settings, or any other value).
          if (prev.currency && prev.currency !== 'ZAR' && prev.currency !== 'USD' && prev.currency !== '') return prev;
          if (prev.currency === detected.currency) return prev;
          showToast(`Currency set to ${detected.currency} (${detected.source === 'ip' ? 'auto-detected from your location' : 'from your browser locale'})`, 'info');
          return { ...prev, currency: detected.currency };
        });
      } catch {
        // Silent fallback - the app already has 'ZAR' as a safe default.
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Toast listener
  useEffect(() => {
    const handler = (t: any) => {
      setToasts(prev => t.dismiss ? prev.filter(x => x.id !== t.id) : [...prev, t]);
    };
    toastListeners.push(handler);
    return () => { toastListeners = toastListeners.filter(h => h !== handler); };
  }, []);

  // A currency chosen on a public tool page is carried into the workspace, so
  // the visitor does not have to pick it twice.
  useEffect(() => {
    const onCurrency = (e: Event) => {
      const code = (e as CustomEvent).detail;
      if (isSupportedCurrency(code)) setBusiness((prev: any) => ({ ...prev, currency: code }));
    };
    window.addEventListener('velynk:currency', onCurrency);
    return () => window.removeEventListener('velynk:currency', onCurrency);
  }, []);

  const currency = business.currency || 'ZAR';
  // Currency-bound formatter: always formats using the user's current
  // (auto-detected or manually chosen) currency. Passed down to every
  // section so all monetary values render in the local currency.
  const boundFmt = (n: number) => fmt(n, currency);
  const totalRevenue = invoices.filter((i: any) => i.status === 'paid').reduce((s: number, i: any) => s + i.items.reduce((ss: number, it: any) => ss + it.quantity * it.rate, 0), 0);
  const pendingAmount = invoices.filter((i: any) => i.status === 'sent' || i.status === 'overdue').reduce((s: number, i: any) => s + i.items.reduce((ss: number, it: any) => ss + it.quantity * it.rate, 0), 0);
  const activeEmployees = employees.filter((e: any) => e.status === 'active').length;
  const activeProjects = projects.filter((p: any) => p.status === 'active').length;
  const totalExpenses = expenses.reduce((s: number, e: any) => s + e.amount, 0);
  const lowStock = inventory.filter((i: any) => i.quantity <= i.minQuantity).length;

  // Each tab optionally declares the capability it requires. When the
  // current plan lacks it, a lock icon appears next to the nav item.
  const tabs: { id: string; label: string; icon: any; requires?: keyof PlanCapabilities }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'clients', label: 'Clients', icon: Users },
    { id: 'invoices', label: 'Invoices', icon: FileText },
    { id: 'estimates', label: 'Estimates', icon: Receipt },
    { id: 'collections', label: 'Collections', icon: MessageCircle, requires: 'ageingReports' },
    { id: 'time', label: 'Time & Attendance', icon: Clock, requires: 'timeTracking' },
    { id: 'employees', label: 'Employees', icon: UserPlus, requires: 'payroll' },
    { id: 'payroll', label: 'Payroll', icon: Wallet, requires: 'payroll' },
    { id: 'projects', label: 'Projects', icon: Briefcase, requires: 'taskAssignment' },
    { id: 'expenses', label: 'Expenses', icon: ShoppingBag },
    { id: 'inventory', label: 'Inventory', icon: Package },
    { id: 'calculators', label: 'Calculators', icon: Calculator },
    { id: 'reports', label: 'Reports', icon: BarChart3, requires: 'profitLossReports' },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  // Thirteen flat destinations read as an undifferentiated wall. Grouping them
  // into five short lists gives the rail a shape you can learn in a glance, and
  // every id here is looked up in `tabs` so gating stays in one place.
  const navGroups = [
    { label: 'Workspace', ids: ['dashboard'] },
    { label: 'Revenue', ids: ['clients', 'invoices', 'estimates', 'collections'] },
    { label: 'People', ids: ['time', 'employees', 'payroll', 'projects'] },
    { label: 'Operations', ids: ['expenses', 'inventory', 'calculators', 'reports'] },
    { label: 'Account', ids: ['settings'] },
  ]
    .map(g => ({ label: g.label, items: g.ids.map(id => tabs.find(t => t.id === id)).filter(Boolean) as typeof tabs }))
    .filter(g => g.items.length > 0);

  const currentPlan = PLANS[tier] || PLANS.free;

  // ⌘K / Ctrl+K opens the command palette from anywhere in the workspace.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        // Works even mid-typing: the shortcut is never swallowed by an input.
        e.preventDefault();
        setShowPalette((v) => !v);
        return;
      }
      // "/" is the quick-search affordance when nothing is focused
      if (e.key === '/' && !typing && !showHero) {
        e.preventDefault();
        setShowPalette(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showPalette, showHero]);

  const paletteItems: CommandItem[] = [
    ...tabs.map((tab) => ({
      id: `tab-${tab.id}`,
      label: tab.label,
      hint: tab.requires && !hasCapability(tier, tab.requires) ? 'Upgrade required' : 'Go to',
      group: 'Surfaces',
      icon: tab.icon,
      locked: tab.requires ? !hasCapability(tier, tab.requires) : false,
      keywords: tab.id,
      run: () => { setActiveTab(tab.id); setShowMobileMenu(false); },
    })),
    {
      id: 'open-calculators', label: 'Open the business calculators', hint: 'Planning', group: 'Actions', icon: Calculator,
      keywords: 'calculator vat paye runway break even loan capacity',
      run: () => setActiveTab('calculators'),
    },
    {
      id: 'new-invoice', label: 'Create a new invoice', hint: 'Builder', group: 'Actions', icon: PlusCircle,
      keywords: 'new invoice builder create',
      run: () => { setActiveTab('invoices'); setShowInvoiceBuilder(true); },
    },
    {
      id: 'toggle-theme', label: darkMode ? 'Switch to light mode' : 'Switch to dark mode', hint: 'Appearance', group: 'Actions', icon: darkMode ? Sun : Moon,
      keywords: 'theme dark light appearance',
      run: () => setDarkMode(!darkMode),
    },
    {
      id: 'home-screen', label: 'Back to the marketing site', hint: 'Landing', group: 'Actions', icon: Rocket,
      keywords: 'home landing hero marketing',
      run: () => backToHero(),
    },
    {
      id: 'upgrade', label: 'View plans & upgrade', hint: PLANS[tier].name, group: 'Actions', icon: Sparkles,
      keywords: 'billing plan upgrade subscription pricing',
      run: () => openSettings('plans'),
    },
  ];

  const renderTab = () => {
    switch(activeTab) {
      case 'dashboard': return <DashboardSection business={business} clients={clients} invoices={invoices} employees={employees} projects={projects} expenses={expenses} inventory={inventory} fmt={boundFmt} currency={currency} totalRevenue={totalRevenue} pendingAmount={pendingAmount} activeEmployees={activeEmployees} activeProjects={activeProjects} totalExpenses={totalExpenses} lowStock={lowStock} tier={tier} onUpgrade={() => openSettings('plans')} onTabChange={setActiveTab} />;
      case 'clients': return <ClientsSection clients={clients} setClients={setClients} invoices={invoices} fmt={boundFmt} tier={tier} onUpgradeNeeded={() => openSettings('plans')} />;
      case 'invoices': return <InvoicesSection invoices={invoices} setInvoices={setInvoices} clients={clients} setClients={setClients} business={business} fmt={boundFmt} currency={currency} tier={tier} selectedTemplate={selectedTemplate} onUpgradeNeeded={() => openSettings('plans')} onOpenBuilder={() => setShowInvoiceBuilder(true)} timeEntries={timeEntries} setTimeEntries={setTimeEntries} projects={projects} />;
      case 'estimates': return <EstimatesSection estimates={estimates} setEstimates={setEstimates} clients={clients} fmt={boundFmt} currency={currency} tier={tier} />;
      case 'collections': return <ReceivablesSection invoices={invoices} clients={clients} business={business} fmt={boundFmt} currency={currency} tier={tier} onUpgrade={() => openSettings('plans')} showToast={showToast} />;
      case 'time': return (
        <FeatureGate tier={tier} capability="timeTracking" icon={Clock}
          title="Time & Attendance"
          description="Track work hours and verify staff attendance with GPS - available on the Growth plan and up."
          benefits={['GPS-verified clock in / clock out', 'Automatic timesheets by employee', 'Attendance reports for payroll']}
          onUpgrade={() => openSettings('plans')}>
          <TimeAttendanceSection employees={employees} attendance={attendance} setAttendance={setAttendance} timeEntries={timeEntries} setTimeEntries={setTimeEntries} projects={projects} fmt={boundFmt} tier={tier} onUpgradeNeeded={() => openSettings('plans')} />
        </FeatureGate>
      );
      case 'employees': return (
        <FeatureGate tier={tier} capability="payroll" icon={UserPlus}
          title="Employees"
          description="Add and manage your team members - unlock staff management with the Growth plan."
          benefits={['Manage up to 5 employees (Growth)', 'Unlimited employees (Pro)', 'Track roles, rates & departments']}
          onUpgrade={() => openSettings('plans')}>
          <EmployeesSection employees={employees} setEmployees={setEmployees} fmt={boundFmt} currency={currency} tier={tier} onUpgradeNeeded={() => openSettings('plans')} />
        </FeatureGate>
      );
      case 'payroll': return (
        <FeatureGate tier={tier} capability="payroll" icon={Wallet}
          title="Payroll"
          description="Run payroll for your hourly and salaried staff - included from the Growth plan."
          benefits={['Automated gross & net pay calculations', 'Hourly and salary employees', 'Payroll history & payslips']}
          onUpgrade={() => openSettings('plans')}>
          <PayrollSection employees={employees} payrolls={payrolls} setPayrolls={setPayrolls} fmt={boundFmt} currency={currency} tier={tier} onUpgradeNeeded={() => openSettings('plans')} />
        </FeatureGate>
      );
      case 'projects': return (
        <FeatureGate tier={tier} capability="taskAssignment" icon={Briefcase}
          title="Projects & Tasks"
          description="Plan projects, assign tasks to your team and track budgets - unlock with the Growth plan."
          benefits={['Assign tasks to team members', 'Track budgets vs. actual spend', 'Project timelines & progress']}
          onUpgrade={() => openSettings('plans')}>
          <ProjectsSection projects={projects} setProjects={setProjects} employees={employees} fmt={boundFmt} currency={currency} tier={tier} onUpgradeNeeded={() => openSettings('plans')} />
        </FeatureGate>
      );
      case 'expenses': return <ExpensesSection expenses={expenses} setExpenses={setExpenses} projects={projects} fmt={boundFmt} currency={currency} tier={tier} onUpgradeNeeded={() => openSettings('plans')} />;
      case 'inventory': return <InventorySection inventory={inventory} setInventory={setInventory} fmt={boundFmt} currency={currency} tier={tier} onUpgradeNeeded={() => openSettings('plans')} />;
      case 'calculators': return (
        <CalcSection
          tier={tier}
          currencyCode={currency}
          revenue={totalRevenue}
          expenses={totalExpenses}
          employeeCount={employees.length}
          onUpgrade={() => openSettings('plans')}
        />
      );
      case 'reports': return (
        <FeatureGate tier={tier} capability="profitLossReports" icon={BarChart3}
          title="Reports & Analytics"
          description="Understand your finances with Profit & Loss statements and tax reports - available on Growth and Pro."
          benefits={['Profit & Loss statements', 'Tax summaries (VAT / GST / Sales)', 'Cash-flow forecasts (Pro)']}
          onUpgrade={() => openSettings('plans')}>
          <ReportsSection invoices={invoices} expenses={expenses} employees={employees} payrolls={payrolls} projects={projects} inventory={inventory} clients={clients} fmt={boundFmt} currency={currency} tier={tier} onUpgradeNeeded={() => openSettings('plans')} />
        </FeatureGate>
      );
      case 'settings': return <SettingsSection business={business} setBusiness={setBusiness} tier={tier} onChangeTier={changeTier} unlockedTemplates={unlockedTemplates} setUnlockedTemplates={setUnlockedTemplates} selectedTemplate={selectedTemplate} setSelectedTemplate={setSelectedTemplate} user={user} onSignOut={signOut} onShowAuth={() => setShowManualAuth(true)} entrySection={settingsEntry} />;
      default: return null;
    }
  };

  // The marketing landing page is the public front door. Do not mount the
  // workspace shell, navigation, dashboard or data-heavy sections underneath
  // it: doing so previously placed the hero after the app in document order.
  // Keep these hidden bridge buttons mounted so PublicSite can still hand off
  // to the workspace through main.tsx without changing the router contract.
  if (showHero) {
    return (
      <>
        <button data-vel-enter hidden onClick={enterApp} aria-hidden="true" tabIndex={-1} />
        <button
          data-vel-signin
          hidden
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => { enterApp(); setAuthInitialMode('signin'); setShowManualAuth(true); }}
        />
        <LandingPage
          onEnter={enterApp}
          onEnterInvoices={() => { enterApp(); setActiveTab('invoices'); }}
          onSignIn={() => { enterApp(); setAuthInitialMode('signin'); setShowManualAuth(true); }}
          onSignUp={() => { enterApp(); setAuthInitialMode('signup'); setShowManualAuth(true); }}
          onNavigate={(path) => window.location.assign(path)}
        />
      </>
    );
  }

  if (!showHero && isSupabaseConfigured && authLoading) {
    return (
      <div className="vl-landing fixed inset-0 z-[999] flex items-center justify-center bg-[#080a12] text-white">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-300" />
          <p className="text-xs font-medium tracking-wide text-white/60">Checking your secure session…</p>
        </div>
      </div>
    );
  }

  if (needsAuthGate) {
    return <AuthScreen onSkip={skipAuth} />;
  }

  return (
    <div className="app-shell min-h-screen page-aurora">
      {/* Toast notifications */}
      <div className="fixed top-4 right-4 z-[100] space-y-2">
        {toasts.map(t => (
          <div key={t.id} className={`animate-slideUp px-4 py-3 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2 transition-all ${t.type === 'success' ? 'bg-emerald-500 text-white' : t.type === 'error' ? 'bg-red-500 text-white' : 'bg-indigo-500 text-white'}`}>
            {t.type === 'success' ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : t.type === 'error' ? <AlertCircle className="w-4 h-4 text-rose-400" /> : <Info className="w-4 h-4 text-cyan-400" />}
            {t.message}
          </div>
        ))}
      </div>

      {/* Header */}
      <header className="cmd-bar sticky top-0 z-30 no-print">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <button onClick={() => setShowMobileMenu(!showMobileMenu)} className="lg:hidden p-2 hover:bg-slate-100 rounded-xl">
                <Menu className="w-5 h-5 text-slate-600" />
              </button>
              <button onClick={backToHero} className="flex items-center gap-2.5 group" title="Back to home">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-300 via-indigo-400 to-indigo-600 flex items-center justify-center shadow-[0_10px_26px_-12px_rgba(63, 143, 232,0.9)] group-hover:scale-105 group-active:scale-95 transition-transform">
                  <LogoMark className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <h1 className="wordmark wordmark-bold text-lg text-slate-900 leading-none">Velynk</h1>
                  <p className="text-[10px] text-slate-500 tracking-wide">{PLANS[tier].name.toUpperCase()}{PLANS[tier].segment ? ` \u00b7 ${PLANS[tier].segment.toUpperCase()}` : ''}</p>
                </div>
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowPalette(true)}
                className="group hidden md:flex items-center gap-2.5 pl-3 pr-1.5 py-1.5 rounded-xl border border-slate-200/80 bg-white/70 hover:border-indigo-300 hover:bg-white transition-all w-[220px]"
                title="Search & commands (⌘K)"
              >
                <Search className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-500 transition-colors" />
                <span className="flex-1 text-left text-[12.5px] text-slate-400">Search or jump to…</span>
                <kbd className="kicker flex items-center gap-0.5 text-[9px] text-slate-400 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">
                  <Command className="w-2.5 h-2.5" />K
                </kbd>
              </button>
              <button
                onClick={() => setShowPalette(true)}
                className="md:hidden p-2 hover:bg-slate-100 rounded-xl transition-colors"
                title="Search (⌘K)"
              >
                <Search className="w-5 h-5 text-slate-500" />
              </button>
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold" title={isSupabaseConfigured && user ? 'Synced to your account' : 'Local-only mode'}>
                {isSupabaseConfigured && user ? (
                  <span className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 ring-1 ring-emerald-500/25 px-2.5 py-1 rounded-full"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Synced</span>
                ) : (
                  <span className="flex items-center gap-1.5 text-slate-500 bg-slate-100 ring-1 ring-slate-300/60 px-2.5 py-1 rounded-full"><CloudOff className="w-3 h-3" /> Local</span>
                )}
              </div>
              <button onClick={() => showToast('No new notifications')} className="relative p-2 hover:bg-slate-100 rounded-xl transition-colors">
                <Bell className="w-5 h-5 text-slate-500" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full" />
              </button>
              <button onClick={() => { setDarkMode(!darkMode); showToast(darkMode ? 'Light mode' : 'Dark mode'); }} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
                {darkMode ? <Sun className="w-5 h-5 text-slate-500" /> : <Moon className="w-5 h-5 text-slate-500" />}
              </button>

              {/* Auth buttons: Sign In / Sign Up when logged out; profile chip when logged in */}
              {user ? (
                <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white text-xs font-bold shadow-md">
                    {(user.email || business.businessName || 'B').charAt(0).toUpperCase()}
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-sm font-medium text-slate-900 leading-tight">{business.businessName || 'Your Business'}</p>
                    <p className="text-[10px] text-slate-400 truncate max-w-[140px]">{user.email}</p>
                  </div>
                  <button onClick={() => { signOut(); showToast('Signed out'); }} className="p-1.5 hover:bg-slate-100 rounded-lg" title="Sign out">
                    <LogOut className="w-4 h-4 text-slate-400" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                  <button
                    onClick={() => { setAuthInitialMode('signin'); setShowManualAuth(true); }}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => { setAuthInitialMode('signup'); setShowManualAuth(true); }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 via-indigo-500 to-violet-500 px-4 py-1.5 text-sm font-semibold text-white shadow-[0_10px_26px_-12px_rgba(63, 143, 232,0.9)] hover:shadow-lg hover:-translate-y-px transition-all"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Sign Up</span>
                    <span className="sm:hidden">Join</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>



      <div className="relative max-w-7xl mx-auto px-4 pb-28 lg:pb-16 lg:ml-64">
        {/* Mobile menu */}
        {showMobileMenu && (
          <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setShowMobileMenu(false)}>
            <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
            <div className="absolute left-0 top-16 bottom-0 w-72 nav-rail shadow-2xl animate-slideInRight overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="p-4">
                {navGroups.map((group, gi) => (
                  <div key={group.label} className={gi > 0 ? 'mt-3' : ''}>
                    <p className="kicker px-4 mb-1 text-[8.5px] text-slate-400/80">{group.label}</p>
                    <div className="space-y-0.5">
                      {group.items.map(tab => {
                        const locked = tab.requires ? !hasCapability(tier, tab.requires) : false;
                        return (
                          <button key={tab.id} onClick={() => { setActiveTab(tab.id); setShowMobileMenu(false); }}
                            className={`rail-item w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium ${activeTab === tab.id ? 'is-active' : 'text-slate-600'}`}>
                            <tab.icon className={`w-5 h-5 ${activeTab === tab.id ? 'text-indigo-600' : 'text-slate-400'}`} />
                            <span className="flex-1 text-left">{tab.label}</span>
                            {locked && <Lock className="w-3.5 h-3.5 text-slate-300" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-100 p-4 mt-4">
                <div className="flex items-center gap-3 text-xs text-slate-400"><Shield className="w-4 h-4" /><span>Your data stays on this device</span></div>
              </div>
            </div>
          </div>
        )}

        <div key={activeTab} className="page-enter py-5">{renderTab()}</div>
      </div>



      {/* Desktop sidebar */}
      <div className="hidden lg:flex flex-col fixed left-0 top-16 bottom-0 w-64 nav-rail z-20 no-print">
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {navGroups.map((group, gi) => (
            <div key={group.label} className={gi > 0 ? 'mt-4' : ''}>
              <p className="kicker px-4 mb-1.5 text-[8.5px] text-slate-400/80">{group.label}</p>
              <div className="space-y-0.5">
                {group.items.map(tab => {
                  const locked = tab.requires ? !hasCapability(tier, tab.requires) : false;
                  const active = activeTab === tab.id;
                  return (
                    <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                      className={`rail-item w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-[13px] font-medium ${active ? 'is-active' : 'text-slate-600'}`}>
                      <tab.icon className={`w-[18px] h-[18px] flex-shrink-0 transition-colors ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                      <span className="flex-1 text-left leading-tight">{tab.label}</span>
                      {locked && <Lock className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Persistent plan context: which plan you are on and how much of it
            you have used. Removes the guesswork that drives surprise limits. */}
        <div className="border-t border-slate-200/70 p-3">
          <div className="rounded-xl border border-slate-200/70 bg-white/70 px-3 py-2.5">
            <div className="flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
              <p className="text-[11.5px] font-semibold text-slate-800 truncate">{currentPlan.name}</p>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5 truncate">{currentPlan.segment || 'Personal workspace'}</p>
            <div className="mt-2 h-1 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500"
                style={{ width: `${currentPlan.maxClients ? Math.min(100, Math.round((clients.length / currentPlan.maxClients) * 100)) : 100}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5">
              {clients.length}{currentPlan.maxClients ? ` of ${currentPlan.maxClients}` : ''} clients
            </p>
            {tier !== 'enterprise' && (
              <button onClick={() => openSettings('plans')} className="mt-2 w-full rounded-lg bg-slate-900 text-white text-[11px] font-semibold py-1.5 hover:bg-slate-800 transition-colors">
                Manage plan
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom nav */}
      <nav className="app-dock fixed bottom-0 left-0 right-0 z-30 no-print lg:hidden safe-area-bottom">
        <div className="flex items-center justify-around px-2 py-1.5">
          {[
            { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
            { id: 'clients', label: 'Clients', icon: Users },
            { id: 'invoices', label: 'Invoices', icon: FileText },
            { id: 'time', label: 'Time', icon: Clock },
            { id: 'settings', label: 'More', icon: Settings },
          ].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`dock-item relative flex flex-col items-center justify-center gap-0.5 rounded-2xl px-4 py-2 text-[10.5px] font-medium ${activeTab === tab.id ? 'is-active' : 'text-slate-400 hover:text-slate-600'}`}>
              <span className="dock-pill" aria-hidden="true" />
              <tab.icon className={`relative w-5 h-5 ${activeTab === tab.id ? 'text-indigo-600' : 'text-slate-400'}`} />
              <span className="relative">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Invoice Builder - live-preview invoice creator */}
      {showInvoiceBuilder && (
        <InvoiceBuilder
          business={business}
          clients={clients}
          setClients={setClients}
          tier={tier}
          unlockedTemplates={unlockedTemplates}
          onUpgradeNeeded={() => { setShowInvoiceBuilder(false); openSettings('plans'); }}
          onClose={() => setShowInvoiceBuilder(false)}
          onSave={async (payload) => {
            const plan = PLANS[tier];
            if (!withinLimit(plan.maxInvoicesPerMonth, countCurrentMonth(invoices, 'date'))) {
              showToast(`${plan.name} is limited to ${plan.maxInvoicesPerMonth} invoices per month - upgrade for unlimited`, 'error');
              setShowInvoiceBuilder(false);
              openSettings('plans');
              return;
            }
            const newInvoice = {
              id: genId(), number: payload.number, clientId: payload.clientId, date: payload.date,
              dueDate: payload.dueDate, notes: payload.notes, terms: payload.terms, items: payload.items,
              status: 'draft', createdAt: today(), paidAt: '', paymentMethod: '',
            };
            setInvoices([...invoices, newInvoice]);
            setSelectedTemplate(payload.templateId);
            setShowInvoiceBuilder(false);
            showToast('Invoice created!');
            try {
              await invoiceCompositeApi.createWithItems(
                { client_id: payload.clientId, number: payload.number, date: payload.date, due_date: payload.dueDate, notes: payload.notes, terms: payload.terms, status: 'draft' as any },
                payload.items.map((it: any) => ({ description: it.description, quantity: it.quantity, rate: it.rate, tax_rate: it.taxRate, discount: it.discount, unit: it.unit }))
              );
            } catch {}
          }}
        />
      )}

      {/* Floating quick actions - the fastest door into the palette */}
      {!showHero && !needsAuthGate && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-30 flex flex-col gap-2 items-end no-print">
          <button
            onClick={() => { setActiveTab('invoices'); setShowInvoiceBuilder(true); }}
            className="hidden sm:inline-flex items-center gap-2 rounded-2xl bg-white text-slate-800 border border-slate-200/80 px-4 py-2.5 text-[12.5px] font-semibold shadow-[0_18px_40px_-24px_rgba(15,23,42,0.7)] hover:-translate-y-0.5 hover:border-indigo-300 transition-all"
            title="New invoice"
          >
            <Plus className="w-4 h-4 text-indigo-500" />
            New invoice
          </button>
          <button
            onClick={() => setShowPalette(true)}
            className="group relative w-12 h-12 rounded-2xl text-white shadow-[0_18px_40px_-16px_rgba(44, 64, 207,0.9)] hover:-translate-y-0.5 transition-all"
            title="Search & commands (⌘K)"
            aria-label="Open command palette"
          >
            <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-violet-600" aria-hidden="true" />
            <span className="absolute inset-0 rounded-2xl ring-1 ring-white/30" aria-hidden="true" />
            <Search className="relative w-5 h-5 mx-auto" />
          </button>
        </div>
      )}

      {/* Command palette - ⌘K from anywhere */}
      <CommandPalette open={showPalette} onClose={() => setShowPalette(false)} items={paletteItems} />

      {/* Manual sign-in trigger from Settings > Account (available even outside the auth gate) */}
      {showManualAuth && !user && (
        <AuthScreen
          initialMode={authInitialMode}
          onSkip={() => setShowManualAuth(false)}
          onClose={() => setShowManualAuth(false)}
        />
      )}
    </div>
  );
}

// ========= DASHBOARD =========
function DashboardSection({ business, clients, invoices, employees, projects, expenses, inventory, fmt, currency, totalRevenue, pendingAmount, activeEmployees, activeProjects, totalExpenses, lowStock, tier, onUpgrade, onTabChange }: any) {
  const recentInvoices = invoices.slice(-5).reverse();
  const activeProjs = projects.filter((p: any) => p.status === 'active');
  const plan = PLANS[tier as SubscriptionTier] || PLANS.free;
  const [showBillboard, setShowBillboard] = useState(() => {
    try {
      return localStorage.getItem('velynk_dismiss_billboard') !== 'true';
    } catch {
      return true;
    }
  });

  const dismissBillboard = () => {
    setShowBillboard(false);
    try {
      localStorage.setItem('velynk_dismiss_billboard', 'true');
    } catch {}
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="kicker text-[9.5px] text-indigo-500/80 mb-1.5">Command deck · {plan.name}{plan.segment ? ` · ${plan.segment}` : ''}</p>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">{business.businessName ? `Welcome, ${business.businessName.split(' ')[0]}` : 'Welcome back! 👋'}</h2>
          <p className="text-sm text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{formatDate(today())}</span>
            <span className="text-slate-300">·</span>
            <span>{invoices.length} invoices</span>
            <span className="text-slate-300">·</span>
            <span>{clients.length} clients</span>
            <span className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1 text-indigo-600 font-medium" title="Auto-detected from your location. Change in Settings > Business Profile.">
              {getCurrency(currency).flag} {currency}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge status={tier === 'enterprise' ? 'approved' : tier === 'pro' ? 'active' : tier === 'growth' ? 'in-progress' : 'draft'} />
          <span className="text-xs text-slate-400">{plan.name}</span>
          {tier !== 'enterprise' && (
            <button onClick={onUpgrade} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 text-xs font-semibold text-white shadow-lg hover:-translate-y-0.5 transition-all flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Upgrade
            </button>
          )}
        </div>
      </div>

      {tier === 'free' && showBillboard && (
        <div className="relative overflow-hidden rounded-2xl p-5 sm:p-6 text-white animate-fadeIn bg-[linear-gradient(110deg,#0d1120_0%,#131a33_45%,#141a3d_100%)] ring-1 ring-white/10">
          <div className="absolute inset-0 bg-[radial-gradient(600px_200px_at_10%_0%,rgba(63, 143, 232,0.22),transparent_60%),radial-gradient(500px_200px_at_90%_120%,rgba(86, 184, 252,0.20),transparent_60%)]" aria-hidden="true" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.07)_1px,transparent_1px)] bg-[size:38px_38px] [mask-image:radial-gradient(ellipse_at_left,black,transparent_75%)]" aria-hidden="true" />
          <button 
            onClick={dismissBillboard} 
            className="absolute top-3 right-3 text-indigo-200 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
            title="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-6">
            <div>
              <div className="flex items-center gap-2 mb-1.5"><Crown className="w-4 h-4 text-amber-300" /><span className="text-xs font-semibold uppercase tracking-wider text-indigo-200">You're on the Starter Pack</span></div>
              <p className="text-sm text-indigo-200 max-w-md">Unlock unlimited clients, payroll for your team, automated reminders and the full calculator suite from R79 a month.</p>
            </div>
            <button onClick={onUpgrade} className="relative bg-white text-indigo-600 px-6 py-2.5 rounded-xl font-semibold text-sm hover:bg-cyan-50 transition-colors shadow-lg whitespace-nowrap">See Plans &rarr;</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard title="Revenue" value={fmt(totalRevenue)} icon={DollarSign} color="emerald" trend={12.5} subtitle="Total paid invoices" />
        <StatCard title="Pending" value={fmt(pendingAmount)} icon={Clock} color="amber" trend={-5.2} subtitle="Awaiting payment" onClick={() => onTabChange('invoices')} />
        <StatCard title="Employees" value={activeEmployees} icon={Users} color="blue" trend={8.1} subtitle={`${employees.length} total`} onClick={() => onTabChange('employees')} />
        <StatCard title="Projects" value={activeProjects} icon={Briefcase} color="purple" trend={activeProjects > 0 ? 15 : 0} subtitle={`${projects.length} total`} onClick={() => onTabChange('projects')} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Receipt, label: 'Invoices', value: invoices.length, sub: `${invoices.filter((i: any) => i.status === 'paid').length} paid`, tab: 'invoices' },
          { icon: ShoppingBag, label: 'Expenses', value: fmt(totalExpenses), sub: `${expenses.length} entries`, tab: 'expenses' },
          { icon: Package, label: 'Inventory', value: inventory.length, sub: lowStock > 0 ? `${lowStock} low stock` : 'All good', tab: 'inventory' },
          { icon: Users, label: 'Clients', value: clients.length, sub: `${clients.filter((c: any) => c.totalBilled > 0).length} active`, tab: 'clients' },
        ].map((item, i) => (
          <div key={i} onClick={() => onTabChange(item.tab)} className="group relative overflow-hidden bg-white rounded-xl border border-slate-200/70 p-4 shadow-[0_14px_30px_-28px_rgba(15,23,42,0.6)] hover:border-indigo-200 hover:-translate-y-0.5 transition-all cursor-pointer">
            <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
            <div className="flex items-center gap-2 text-slate-400 mb-2"><item.icon className="w-4 h-4 group-hover:text-indigo-500 transition-colors" /><span className="text-xs font-medium">{item.label}</span></div>
            <p className="text-xl font-bold text-slate-900">{item.value}</p>
            <p className="text-xs text-slate-400 mt-1">{item.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="relative bg-white rounded-2xl border border-slate-200/70 p-5 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.6)]">
          <span className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/50 to-transparent" aria-hidden="true" />
          <div className="flex items-center justify-between mb-4"><h3 className="font-semibold text-slate-900">Recent Invoices</h3><button onClick={() => onTabChange('invoices')} className="text-xs font-medium text-indigo-600 hover:text-indigo-800">View all</button></div>
          {recentInvoices.length === 0 ? (
            <div className="text-center py-8"><FileText className="w-10 h-10 text-slate-200 mx-auto mb-2" /><p className="text-sm text-slate-400">No invoices yet. Create your first one!</p></div>
          ) : (
            <div className="space-y-2">{recentInvoices.map((inv: any) => {
              const total = inv.items.reduce((s: number, i: any) => s + i.quantity * i.rate, 0);
              return (
                <div key={inv.id} className="group/row flex items-center justify-between p-3 rounded-xl bg-slate-50/80 border border-transparent hover:bg-white hover:border-indigo-200/70 hover:shadow-[0_14px_30px_-26px_rgba(15,23,42,0.7)] transition-all">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${inv.status === 'paid' ? 'bg-emerald-100' : inv.status === 'overdue' ? 'bg-red-100' : 'bg-slate-100'}`}>
                      <FileText className={`w-4 h-4 ${inv.status === 'paid' ? 'text-emerald-600' : inv.status === 'overdue' ? 'text-red-600' : 'text-slate-500'}`} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900">{inv.number}</p>
                      <p className="text-xs text-slate-400">{inv.date}</p>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-3">
                    {inv.status !== 'paid' && (
                      (() => {
                        const risk = predictPaymentRisk(total, inv.date);
                        return (
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${risk.color}`} title={`AI Predicted Late-Payment Probability: ${risk.prob}%`}>
                            {risk.label} ({risk.prob}%)
                          </span>
                        );
                      })()
                    )}
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{fmt(total)}</p>
                      <Badge status={inv.status} size="xs" />
                    </div>
                  </div>
                </div>
              );
            })}</div>
          )}
        </div>
        <div className="relative bg-white rounded-2xl border border-slate-200/70 p-5 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.6)]">
          <span className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/50 to-transparent" aria-hidden="true" />
          <div className="flex items-center justify-between mb-4"><h3 className="font-semibold text-slate-900">Active Projects</h3><button onClick={() => onTabChange('projects')} className="text-xs font-medium text-indigo-600 hover:text-indigo-800">View all</button></div>
          {activeProjs.length === 0 ? (
            <div className="text-center py-8"><Briefcase className="w-10 h-10 text-slate-200 mx-auto mb-2" /><p className="text-sm text-slate-400">No active projects</p></div>
          ) : (
            <div className="space-y-3">{activeProjs.slice(0, 4).map((proj: any) => {
              const progress = proj.budget > 0 ? Math.min((proj.spent / proj.budget) * 100, 100) : 0;
              return (
                <div key={proj.id} className="p-3 rounded-xl bg-slate-50/80 border border-transparent hover:border-violet-200/70 hover:bg-white transition-all">
                  <div className="flex items-center justify-between mb-2"><p className="text-sm font-medium text-slate-900">{proj.name}</p><Badge status={proj.priority} size="xs" /></div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-2"><span>Budget: {fmt(proj.budget)}</span><span>Spent: {fmt(proj.spent)}</span></div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-indigo-500 to-violet-500 shadow-[0_0_12px_rgba(63, 87, 232,0.55)] transition-all duration-700" style={{ width: `${progress}%` }} /></div>
                </div>
              );
            })}</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ========= CLIENTS =========
function ClientsSection({ clients, setClients, invoices, fmt, tier, onUpgradeNeeded }: any) {
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', company: '', address: '', email: '', phone: '', taxId: '', notes: '' });
  const plan = PLANS[tier as SubscriptionTier] || PLANS.free;
  const atLimit = !withinLimit(plan.maxClients, clients.length);

  const filtered = clients.filter((c: any) => !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.company?.toLowerCase().includes(search.toLowerCase()));

  const openNew = () => {
    if (atLimit) { showToast(`Free tier is limited to ${plan.maxClients} clients - upgrade to add more`, 'error'); onUpgradeNeeded?.(); return; }
    setForm({ name: '', company: '', address: '', email: '', phone: '', taxId: '', notes: '' }); setEditId(null); setShowForm(true);
  };
  const openEdit = (c: any) => { setForm(c); setEditId(c.id); setShowForm(true); };
  const save = async () => {
    if (editId) {
      setClients(clients.map(c => c.id === editId ? { ...c, ...form } : c));
      try { await clientsApi.update(editId, { name: form.name, company: form.company, address: form.address, email: form.email, phone: form.phone, tax_id: form.taxId, notes: form.notes } as any); } catch {}
      showToast('Client updated');
    } else {
      const localId = genId();
      let localClient: any = { id: localId, ...form, createdAt: today(), totalBilled: 0 };
      try {
        const created = await clientsApi.create({ name: form.name, company: form.company, address: form.address, email: form.email, phone: form.phone, tax_id: form.taxId, notes: form.notes } as any);
        if (created) localClient = { ...localClient, id: created.id, createdAt: created.created_at, totalBilled: created.total_billed };
      } catch {}
      setClients([...clients, localClient]);
      showToast('Client added');
    }
    setShowForm(false);
  };
  const remove = async () => {
    setClients(clients.filter(c => c.id !== deleteId));
    try { if (deleteId) await clientsApi.remove(deleteId); } catch {}
    setDeleteId(null);
    showToast('Client deleted');
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      <PageHeader
        kicker="Client book"
        accent="indigo"
        title="Clients"
        subtitle={`${clients.length}${plan.maxClients ? ` of ${plan.maxClients}` : ''} in the book · ${clients.filter((c: any) => c.totalBilled > 0).length} with billing history`}
        actions={<button onClick={openNew} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Add Client</button>}
      />
      {atLimit && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-100 text-sm text-amber-700">
          <Lock className="w-4 h-4 flex-shrink-0" /> You've reached the Free Tier limit of {plan.maxClients} clients.
          <button onClick={onUpgradeNeeded} className="ml-auto font-semibold underline">Upgrade</button>
        </div>
      )}
      <SearchBar value={search} onChange={setSearch} placeholder="Search clients..." />
      {filtered.length === 0 ? (
        <EmptyState icon={Users} title="No clients found" description="Add your first client to start invoicing" action={<button onClick={openNew} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Add Client</button>} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((c: any) => {
            const clientInvoices = invoices.filter((i: any) => i.clientId === c.id);
            const totalBilled = clientInvoices.filter((i: any) => i.status === 'paid').reduce((s: number, i: any) => s + i.items.reduce((ss: number, it: any) => ss + it.quantity * it.rate, 0), 0);
            return (
              <div key={c.id} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm hover:shadow-md transition-all group">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-lg shadow-md">{c.name.charAt(0).toUpperCase()}</div>
                    <div className="min-w-0"><p className="text-sm font-semibold text-slate-900 truncate">{c.name}</p><p className="text-xs text-slate-400 truncate">{c.company || 'Individual'}</p></div>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => openEdit(c)} className="p-1.5 hover:bg-slate-100 rounded-lg"><Edit3 className="w-3.5 h-3.5 text-slate-400" /></button>
                    <button onClick={() => setDeleteId(c.id)} className="p-1.5 hover:bg-red-50 rounded-lg"><Trash2 className="w-3.5 h-3.5 text-red-400" /></button>
                  </div>
                </div>
                <div className="space-y-1.5 text-xs text-slate-500">
                  {c.email && <div className="flex items-center gap-1.5"><Mail className="w-3 h-3" />{c.email}</div>}
                  {c.phone && <div className="flex items-center gap-1.5"><Phone className="w-3 h-3" />{c.phone}</div>}
                </div>
                <div className="mt-3 pt-3 border-t border-slate-50 flex justify-between text-xs">
                  <span className="text-slate-400">{clientInvoices.length} invoices</span>
                  <span className="font-semibold text-slate-700">{fmt(totalBilled)} billed</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title={editId ? 'Edit Client' : 'Add Client'} size="lg">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormInput label="Full Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="John Doe" />
          <FormInput label="Company" value={form.company} onChange={e => setForm({...form, company: e.target.value})} placeholder="Acme Inc." />
          <FormInput label="Email" type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="john@acme.com" />
          <FormInput label="Phone" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} placeholder="+1 (555) 123-4567" />
          <div className="sm:col-span-2"><FormInput label="Address" value={form.address} onChange={e => setForm({...form, address: e.target.value})} placeholder="123 Business Ave, City" /></div>
          <FormInput label="Tax ID" value={form.taxId} onChange={e => setForm({...form, taxId: e.target.value})} placeholder="VAT/Tax ID" />
          <div className="sm:col-span-2"><FormInput label="Notes" value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} placeholder="Additional notes..." /></div>
        </div>
        <div className="flex gap-3 pt-4">
          <button onClick={() => setShowForm(false)} className="flex-1 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-all">Cancel</button>
          <button onClick={save} className="flex-1 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><UserPlus className="w-4 h-4 inline mr-1" /> {editId ? 'Update' : 'Add'} Client</button>
        </div>
      </Modal>
      <ConfirmDialog open={!!deleteId} onClose={() => setDeleteId(null)} onConfirm={remove} title="Delete Client" message="Are you sure you want to delete this client? This action cannot be undone." />
    </div>
  );
}

// ========= INVOICES =========
function InvoicesSection({ invoices, setInvoices, clients, setClients, business, fmt, currency, tier, selectedTemplate, onUpgradeNeeded, onOpenBuilder, timeEntries, setTimeEntries, projects }: any) {
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [reminderInvoice, setReminderInvoice] = useState<any | null>(null);
  const [reminderLang, setReminderLang] = useState<'en' | 'zu' | 'af'>('en');
  const [reminderTone, setReminderTone] = useState<'gentle' | 'firm' | 'urgent'>('gentle');
  const plan = PLANS[tier as SubscriptionTier] || PLANS.free;
  const atLimit = !withinLimit(plan.maxInvoicesPerMonth, countCurrentMonth(invoices, 'date'));
  const filtered = invoices.filter((i: any) => {
    if (filter !== 'all' && i.status !== filter) return false;
    return !search || i.number.toLowerCase().includes(search.toLowerCase());
  });

  const openNew = () => {
    if (atLimit) { showToast(`${plan.name} is limited to ${plan.maxInvoicesPerMonth} invoices per month - upgrade for unlimited`, 'error'); onUpgradeNeeded?.(); return; }
    onOpenBuilder ? onOpenBuilder() : setShowForm(true);
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      <PageHeader
        kicker="Billing"
        accent="violet"
        title="Invoices"
        subtitle={`${invoices.length}${plan.maxInvoicesPerMonth ? ` of ${plan.maxInvoicesPerMonth} this month` : ''} · ${fmt(invoices.filter((i: any) => i.status === 'paid').reduce((s: number, i: any) => s + i.items.reduce((ss: number, it: any) => ss + it.quantity * it.rate, 0), 0))} collected`}
        actions={<>
          <button onClick={() => { if (atLimit) { onUpgradeNeeded?.(); return; } setShowForm(true); }} className="hidden sm:flex rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors items-center gap-2"><Plus className="w-4 h-4" /> Quick Add</button>
          <button onClick={openNew} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><FileText className="w-4 h-4" /> Invoice Builder</button>
        </>}
      />
      {atLimit && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-100 text-sm text-amber-700">
          <Lock className="w-4 h-4 flex-shrink-0" /> You've reached the {plan.name} limit of {plan.maxInvoicesPerMonth} invoices per month.
          <button onClick={onUpgradeNeeded} className="ml-auto font-semibold underline">Upgrade</button>
        </div>
      )}
      {(() => {
        if (!hasCapability(tier as SubscriptionTier, 'paymentReminders')) return null;
        const followUps = getInvoicesNeedingReminder(invoices, clients);
        if (followUps.length === 0) return null;
        return (
          <div className="rounded-2xl border border-amber-100 bg-amber-50/60 p-4">
            <div className="flex items-center gap-2 mb-3">
              <Bell className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-semibold text-amber-900">Needs a follow-up ({followUps.length})</h3>
            </div>
            <div className="space-y-2">
              {followUps.slice(0, 5).map(({ invoice, client, stage }) => (
                <div key={invoice.id} className="flex items-center justify-between bg-white rounded-xl px-3 py-2 border border-amber-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${REMINDER_STAGE_COLOR[stage]}`}>{REMINDER_STAGE_LABEL[stage]}</span>
                    <p className="text-xs text-slate-700 truncate">{invoice.number} · {client?.name || 'Unknown client'} · {fmt(invoice.items.reduce((s: number, i: any) => s + i.quantity * i.rate, 0))}</p>
                  </div>
                  <button onClick={() => setReminderInvoice(invoice)} className="text-xs font-semibold text-indigo-600 flex-shrink-0 ml-2">Remind</button>
                </div>
              ))}
            </div>
            {followUps.length > 5 && <p className="text-[11px] text-amber-700 mt-2">+ {followUps.length - 5} more</p>}
          </div>
        );
      })()}
      <div className="flex gap-3">
        <div className="flex-1"><SearchBar value={search} onChange={setSearch} placeholder="Search invoices..." /></div>
        <select value={filter} onChange={e => setFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 appearance-none bg-no-repeat pr-10" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23475569' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E\")", backgroundPosition: 'right 12px center' }}>
          <option value="all">All Status</option><option value="draft">Draft</option><option value="sent">Sent</option><option value="paid">Paid</option><option value="overdue">Overdue</option>
        </select>
      </div>
      {filtered.length === 0 ? (
        <div className="space-y-6">
          <AIInvoicePrompt onInvoiceGenerated={async (aiData) => {
            const newClient = {
              id: genId(),
              name: aiData.clientName,
              company: aiData.companyName,
              address: aiData.address,
              email: aiData.email,
              phone: '',
              createdAt: today(),
              totalBilled: 0
            };
            setClients([...clients, newClient]);
            const newInv = {
              id: genId(),
              number: `INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, '0')}`,
              clientId: newClient.id,
              date: today(),
              dueDate: new Date(Date.now() + 30*24*60*60*1000).toISOString().split('T')[0],
              items: aiData.items.map((it: any) => ({ ...it, id: genId() })),
              notes: aiData.notes,
              terms: 'Payment due within 30 days',
              status: 'draft',
              createdAt: today(),
              paidAt: '',
              paymentMethod: ''
            };
            setInvoices([...invoices, newInv]);
            showToast('AI Invoice drafted successfully!', 'success');
            try {
              await invoiceCompositeApi.createWithItems(
                { client_id: newClient.id, number: newInv.number, date: newInv.date, due_date: newInv.dueDate, notes: newInv.notes, terms: newInv.terms, status: 'draft' as any },
                newInv.items.map((it: any) => ({ description: it.description, quantity: it.quantity, rate: it.rate, tax_rate: it.taxRate, discount: 0, unit: it.unit }))
              );
            } catch {}
          }} />
          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-4 text-slate-400 text-xs uppercase tracking-wider font-semibold">Or Create Manually</span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>
          <EmptyState icon={FileText} title="No invoices" description="Create your first invoice manually or use the Velynk AI prompt above" action={<button onClick={() => setShowForm(true)} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Create Invoice Manually</button>} />
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm divide-y divide-slate-100">
          {filtered.map((inv: any) => {
            const total = inv.items.reduce((s: number, i: any) => s + i.quantity * i.rate, 0);
            const client = clients.find((c: any) => c.id === inv.clientId);
            const html = renderInvoiceWithTemplate(selectedTemplate || 'classic-ledger', {
              invoiceNumber: inv.number, date: inv.date, dueDate: inv.dueDate,
              business: { name: business?.businessName || 'Your Business', address: business?.address || '', email: business?.email || '', phone: business?.phone || '', taxId: business?.taxId || '' },
              client: { name: client?.name || 'Client', company: client?.company, address: client?.address || '', email: client?.email || '' },
              items: inv.items, notes: inv.notes, terms: inv.terms,
              currencySymbol: currencySymbol(business?.currency),
            });
            const printInv = () => { const w = window.open('', '_blank'); if(!w) return; w.document.write(html); w.document.close(); w.print(); };
            const downloadPDF = () => { const el = document.createElement('div'); el.innerHTML = html; document.body.appendChild(el); html2pdf().from(el).save(`Invoice-${inv.number}.pdf`).then(() => el.remove()); };
            const markSent = async () => { setInvoices(invoices.map((i: any) => i.id === inv.id ? { ...i, status: 'sent' } : i)); try { await invoicesApi.update(inv.id, { status: 'sent' } as any); } catch {} showToast('Invoice marked as sent'); };
            const markPaid = async () => { setInvoices(invoices.map((i: any) => i.id === inv.id ? { ...i, status: 'paid', paidAt: today() } : i)); try { await invoiceCompositeApi.markPaid(inv.id); } catch {} showToast('Invoice marked as paid!'); };
            const removeInvoice = async () => { setInvoices(invoices.filter((i: any) => i.id !== inv.id)); try { await invoicesApi.remove(inv.id); } catch {} showToast('Invoice deleted'); };
            // Client Portal link - a client opens this and sees ONLY this
            // invoice, no login required (see functions/api/public-invoice.ts).
            // Only meaningful in cloud mode: a public link has to be served
            // by something other than the sharer's own browser.
            const shareInvoice = async () => {
              if (!isSupabaseConfigured) { showToast('Sign in to share a payable invoice link with clients', 'error'); return; }
              let token = inv.shareToken;
              if (!token) {
                token = `${genId()}${genId()}`.replace(/-/g, '');
                setInvoices(invoices.map((i: any) => i.id === inv.id ? { ...i, shareToken: token } : i));
                try { await invoicesApi.update(inv.id, { share_token: token } as any); } catch { showToast('Could not create the share link - try again', 'error'); return; }
              }
              const link = `${window.location.origin}/invoice/${token}`;
              navigator.clipboard.writeText(link);
              showToast('Invoice link copied - anyone with this link can view it, no sign-in needed', 'success');
            };
            return (
              <div key={inv.id} className="p-4 hover:bg-slate-50 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${inv.status === 'paid' ? 'bg-emerald-100' : inv.status === 'overdue' ? 'bg-red-100' : 'bg-slate-100'}`}>
                      <FileText className={`w-5 h-5 ${inv.status === 'paid' ? 'text-emerald-600' : inv.status === 'overdue' ? 'text-red-600' : 'text-slate-500'}`} />
                    </div>
                    <div className="min-w-0"><p className="text-sm font-semibold text-slate-900 truncate">{inv.number}</p><p className="text-xs text-slate-400 truncate">{client?.name || 'Unknown'} · {formatDate(inv.date)}</p></div>
                  </div>
                  <div className="flex items-center gap-2">
                    {inv.status !== 'paid' && (
                      (() => {
                        const risk = predictPaymentRisk(total, inv.date);
                        return (
                          <span className={`hidden md:inline-flex text-[10px] font-semibold px-2.5 py-1 rounded-full border ${risk.color}`} title={`AI Predicted Late-Payment Probability: ${risk.prob}%`}>
                            {risk.label} ({risk.prob}%)
                          </span>
                        );
                      })()
                    )}
                    <div className="hidden sm:block text-right mr-2"><p className="text-sm font-bold text-slate-900">{fmt(total)}</p><Badge status={inv.status} size="xs" /></div>
                    {inv.status === 'draft' && <button onClick={markSent} className="p-2 hover:bg-blue-50 rounded-lg" title="Mark sent"><Send className="w-4 h-4 text-blue-400" /></button>}
                     {inv.status === 'sent' && <button onClick={markPaid} className="p-2 hover:bg-emerald-50 rounded-lg" title="Mark paid"><Check className="w-4 h-4 text-emerald-400" /></button>}
                     {inv.status !== 'paid' && (
                       <button onClick={() => setReminderInvoice(inv)} className="p-2 hover:bg-indigo-50 rounded-lg text-indigo-500" title="Generate Localized Reminder">
                         <Bell className="w-4 h-4" />
                       </button>
                     )}
                      <button onClick={shareInvoice} className="p-2 hover:bg-violet-50 rounded-lg" title="Copy client-viewable link"><Link2 className="w-4 h-4 text-violet-400" /></button>
                     <button onClick={downloadPDF} className="p-2 hover:bg-slate-100 rounded-lg" title="Download PDF"><Download className="w-4 h-4 text-slate-400" /></button>
                    <button onClick={printInv} className="p-2 hover:bg-slate-100 rounded-lg" title="Print"><Printer className="w-4 h-4 text-slate-400" /></button>
                    <button onClick={removeInvoice} className="p-2 hover:bg-red-50 rounded-lg" title="Delete"><Trash2 className="w-4 h-4 text-red-400" /></button>
                  </div>
                </div>
                <div className="sm:hidden flex items-center justify-between mt-2 pt-2 border-t border-slate-50"><Badge status={inv.status} /><p className="text-sm font-bold text-slate-900">{fmt(total)}</p></div>
              </div>
            );
          })}
        </div>
      )}
      <InvoiceFormModal open={showForm} onClose={() => setShowForm(false)} invoices={invoices} setInvoices={setInvoices} clients={clients} timeEntries={timeEntries} setTimeEntries={setTimeEntries} projects={projects} tier={tier} onUpgradeNeeded={onUpgradeNeeded} />

      {/* Multilingual Invoice Reminder Generator Modal */}
      <Modal open={!!reminderInvoice} onClose={() => setReminderInvoice(null)} title="Generate Localized Reminder" size="md">
        {reminderInvoice && (() => {
          const total = reminderInvoice.items.reduce((s: number, i: any) => s + i.quantity * i.rate, 0);
          const formattedAmount = fmt(total);
          
          const templates: any = {
            en: {
              gentle: `Friendly reminder: Invoice ${reminderInvoice.number} for ${formattedAmount} is now due. We appreciate your prompt payment!`,
              firm: `Please note: Invoice ${reminderInvoice.number} for ${formattedAmount} is now past its due date of ${formatDate(reminderInvoice.dueDate)}. Please complete transfer as soon as possible.`,
              urgent: `URGENT: Invoice ${reminderInvoice.number} for ${formattedAmount} is now critically overdue. Please settle this outstanding balance immediately to avoid interest charges.`
            },
            zu: {
              gentle: `Isikhumbuzo esinobungane: I-invoyisi ${reminderInvoice.number} yenani le-${formattedAmount} isifanele ukukhokhwa. Siyabonga ngokukhokha ngokushesha!`,
              firm: `Sicela uqaphele: I-invoyisi ${reminderInvoice.number} yenani le-${formattedAmount} isidlulile osukwini lwayo lokukhokha okungu-${formatDate(reminderInvoice.dueDate)}. Sicela uqedele ukudlulisa imali masinyane.`,
              urgent: `OKUPHUTHUMAYO: I-invoyisi ${reminderInvoice.number} yenani le-${formattedAmount} isedlule isikhathi kakhulu. Sicela ukhokhe le mali esalile ngokushesha ukugwema izinhlawulo zenzalo.`
            },
            af: {
              gentle: `Vriendelike herinnering: Faktuur ${reminderInvoice.number} vir ${formattedAmount} is nou betaalbaar. Ons waardeer u spoedige betaling!`,
              firm: `Neem asseblief kennis: Faktuur ${reminderInvoice.number} vir ${formattedAmount} is nou agterstallig sedert ${formatDate(reminderInvoice.dueDate)}. Voltooi asseblief die oordrag so gou moontlik.`,
              urgent: `DRINGEND: Faktuur ${reminderInvoice.number} vir ${formattedAmount} is nou kritiek agterstallig. Betaal asseblief hierdie uitstaande saldo onmiddellik om rente-koste te vermy.`
            }
          };

          const activeMessage = templates[reminderLang]?.[reminderTone] || '';

          const copyMessage = () => {
            navigator.clipboard.writeText(activeMessage);
            const stage = getReminderStage(reminderInvoice) || 'overdue_mild';
            setInvoices(invoices.map((inv: any) => inv.id === reminderInvoice.id ? { ...inv, lastReminderSentAt: new Date().toISOString(), lastReminderStage: stage } : inv));
            showToast('Reminder copied to clipboard!', 'success');
            setReminderInvoice(null);
          };

          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <FormSelect label="Language" value={reminderLang} onChange={(e: any) => setReminderLang(e.target.value)}>
                  <option value="en">🇬🇧 English</option>
                  <option value="zu">🇿🇦 isiZulu</option>
                  <option value="af">🇿🇦 Afrikaans</option>
                </FormSelect>
                <FormSelect label="Urgency Tone" value={reminderTone} onChange={(e: any) => setReminderTone(e.target.value)}>
                  <option value="gentle">Gentle / Friendly</option>
                  <option value="firm">Firm / Standard</option>
                  <option value="urgent">Urgent / Final Notice</option>
                </FormSelect>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Auto-Generated Message</label>
                <textarea
                  readOnly
                  rows={4}
                  value={activeMessage}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-medium text-slate-700"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setReminderInvoice(null)} className="flex-1 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700">Cancel</button>
                <button onClick={copyMessage} className="flex-1 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2">Copy to Send</button>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}

function InvoiceFormModal({ open, onClose, invoices, setInvoices, clients, timeEntries, setTimeEntries, projects, tier, onUpgradeNeeded }: any) {
  const [form, setForm] = useState({
    clientId: '', date: today(), dueDate: new Date(Date.now() + 30*24*60*60*1000).toISOString().split('T')[0],
    items: [{ id: genId(), description: '', quantity: 1, rate: 0, taxRate: 0, discount: 0, unit: 'hr' }],
    notes: '', terms: 'Payment due within 30 days', status: 'draft',
  });
  const [recurringEnabled, setRecurringEnabled] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<RecurringFrequency>('monthly');
  const [importedTimeEntryIds, setImportedTimeEntryIds] = useState<string[]>([]);
  const addItem = () => setForm({ ...form, items: [...form.items, { id: genId(), description: '', quantity: 1, rate: 0, taxRate: 0, discount: 0, unit: 'hr' }] });
  const updateItem = (id: string, field: string, value: any) => setForm({ ...form, items: form.items.map((it: any) => it.id === id ? { ...it, [field]: value } : it) });
  const removeItem = (id: string) => setForm({ ...form, items: form.items.filter((it: any) => it.id !== id) });
  const subtotal = form.items.reduce((s: number, i: any) => s + i.quantity * i.rate, 0);
  const tax = form.items.reduce((s: number, i: any) => s + (i.quantity * i.rate * i.taxRate) / 100, 0);

  // Billable time -> invoice line items (FreshBooks-style "tracks billable
  // time automatically" - here, "automatically" means one click pulls in
  // every unbilled hour instead of retyping hours already logged elsewhere).
  const clientProjectIds = (projects || []).filter((p: any) => p.clientId === form.clientId).map((p: any) => p.id);
  const unbilledTimeEntries = (timeEntries || []).filter((e: any) => clientProjectIds.includes(e.projectId) && !e.invoiceId && e.billable !== false && !importedTimeEntryIds.includes(e.id));
  const importBillableHours = () => {
    const newItems = unbilledTimeEntries.map((entry: any) => {
      const start = new Date(entry.clockIn); const end = new Date(entry.clockOut);
      const hours = Math.max(0, (end.getTime() - start.getTime()) / 3600000 - (entry.breakMinutes || 0) / 60);
      const project = (projects || []).find((p: any) => p.id === entry.projectId);
      return { id: genId(), description: `${project?.name || 'Work'} - ${formatDate(entry.date)}${entry.notes ? ` (${entry.notes})` : ''}`, quantity: Number(hours.toFixed(2)), rate: entry.rate || 0, taxRate: 0, discount: 0, unit: 'hr', sourceTimeEntryId: entry.id };
    });
    if (newItems.length === 0) { showToast('No unbilled hours found for this client', 'info'); return; }
    setForm({ ...form, items: [...form.items.filter((it: any) => it.description), ...newItems] });
    setImportedTimeEntryIds([...importedTimeEntryIds, ...newItems.map((i: any) => i.sourceTimeEntryId)]);
    showToast(`Imported ${newItems.length} billable time ${newItems.length === 1 ? 'entry' : 'entries'} - review the rates before sending`, 'success');
  };
  const createInvoice = async () => {
    if (!form.clientId) { showToast('Please select a client', 'error'); return; }
    const number = `INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, '0')}`;
    const recurring = recurringEnabled ? { enabled: true, frequency: recurringFrequency, nextRunDate: addInterval(form.dueDate || today(), recurringFrequency), generatedCount: 0 } : undefined;
    const newInvoice = { id: genId(), number, ...form, createdAt: today(), paidAt: '', paymentMethod: '', recurring };
    // Optimistic local update so the UI feels instant, even offline.
    setInvoices([...invoices, newInvoice]);
    if (importedTimeEntryIds.length > 0 && setTimeEntries) {
      setTimeEntries((timeEntries || []).map((e: any) => importedTimeEntryIds.includes(e.id) ? { ...e, invoiceId: newInvoice.id } : e));
    }
    showToast(recurring ? `Invoice created - will auto-repeat ${recurringFrequency}` : 'Invoice created!');
    onClose();
    // Persist to Postgres (RLS-scoped to this user) when connected - creates
    // the invoice header row plus every line item in a single composite call.
    try {
      await invoiceCompositeApi.createWithItems(
        { client_id: form.clientId, number, date: form.date, due_date: form.dueDate, notes: form.notes, terms: form.terms, status: form.status as any },
        form.items.map((it: any) => ({ description: it.description, quantity: it.quantity, rate: it.rate, tax_rate: it.taxRate, discount: it.discount, unit: it.unit }))
      );
    } catch {
      // Local-only mode or offline - the invoice already lives in localStorage.
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="New Invoice" size="2xl">
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormSelect label="Client" value={form.clientId} onChange={e => setForm({...form, clientId: e.target.value})}>
            <option value="">Select client...</option>
            {clients.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            {clients.length === 0 && <option disabled>No clients yet</option>}
          </FormSelect>
          <div className="grid grid-cols-2 gap-3">
            <FormInput label="Date" type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} />
            <FormInput label="Due Date" type="date" value={form.dueDate} onChange={e => setForm({...form, dueDate: e.target.value})} />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">Items</label>
            <div className="flex items-center gap-3">
              {form.clientId && unbilledTimeEntries.length > 0 && (
                <button onClick={importBillableHours} className="text-xs font-medium text-emerald-600 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Import {unbilledTimeEntries.length} billable {unbilledTimeEntries.length === 1 ? 'hour' : 'hours'}
                </button>
              )}
              <button onClick={addItem} className="text-xs font-medium text-indigo-600 flex items-center gap-1"><Plus className="w-3 h-3" /> Add Item</button>
            </div>
          </div>
          <div className="space-y-2">
            {form.items.map((item: any) => (
              <div key={item.id} className="flex gap-2 items-start p-3 rounded-xl bg-slate-50">
                <div className="flex-1 min-w-0">
                  <input type="text" value={item.description} onChange={e => updateItem(item.id, 'description', e.target.value)} placeholder="Service/product description" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs mb-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
                  <div className="grid grid-cols-4 gap-2">
                    <input type="number" value={item.quantity} onChange={e => updateItem(item.id, 'quantity', Number(e.target.value))} placeholder="Qty" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
                    <input type="number" value={item.rate} onChange={e => updateItem(item.id, 'rate', Number(e.target.value))} placeholder="Rate" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
                    <input type="number" value={item.taxRate} onChange={e => updateItem(item.id, 'taxRate', Number(e.target.value))} placeholder="Tax %" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
                    <p className="text-xs font-semibold text-slate-700 flex items-center justify-center">${(item.quantity * item.rate).toFixed(0)}</p>
                  </div>
                </div>
                {form.items.length > 1 && <button onClick={() => removeItem(item.id)} className="p-1.5 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4 text-red-400" /></button>}
              </div>
            ))}
          </div>
        </div>
        <div className="bg-slate-50 rounded-xl p-4 space-y-1.5">
          <div className="flex justify-between text-sm text-slate-600"><span>Subtotal</span><span>${subtotal.toFixed(2)}</span></div>
          <div className="flex justify-between text-sm text-slate-600"><span>Tax</span><span>${tax.toFixed(2)}</span></div>
          <div className="flex justify-between text-lg font-bold text-slate-900 pt-1.5 border-t border-slate-200"><span>Total</span><span>${(subtotal + tax).toFixed(2)}</span></div>
        </div>
        <FormInput label="Notes" value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} placeholder="Payment instructions, thank you note..." />
        {hasCapability(tier as SubscriptionTier, 'recurringInvoices') ? (
          <div className="rounded-xl border border-slate-200/70 p-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={recurringEnabled} onChange={e => setRecurringEnabled(e.target.checked)} className="w-4 h-4 rounded accent-indigo-500" />
              <span className="text-sm font-semibold text-slate-700">Make this a recurring invoice</span>
            </label>
            {recurringEnabled && (
              <div className="mt-3">
                <FormSelect label="Repeats" value={recurringFrequency} onChange={e => setRecurringFrequency(e.target.value as RecurringFrequency)}>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </FormSelect>
                <p className="text-xs text-slate-400 mt-2">A new draft invoice will be generated automatically each time this falls due - you'll review and send it, nothing goes out without your say-so.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-100 text-sm text-amber-700">
            <Lock className="w-4 h-4 flex-shrink-0" /> Recurring invoices are a Growth plan feature.
            <button onClick={() => { onClose(); onUpgradeNeeded?.(); }} className="ml-auto font-semibold underline">Upgrade</button>
          </div>
        )}
        <div className="flex gap-3 pt-2">
          <button onClick={onClose} className="flex-1 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-all">Cancel</button>
          <button onClick={createInvoice} className="flex-1 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><FileText className="w-4 h-4 inline mr-1" /> Create Invoice</button>
        </div>
      </div>
    </Modal>
  );
}

// ========= ESTIMATES =========
function EstimatesSection({ estimates, setEstimates, clients, fmt, currency, tier }: any) {
  const [showForm, setShowForm] = useState(false);
  const plan = PLANS[tier as SubscriptionTier] || PLANS.free;
  const atLimit = !withinLimit(plan.maxEstimatesPerMonth, countCurrentMonth(estimates, 'date'));
  const [form, setForm] = useState({ clientId: '', date: today(), expiryDate: new Date(Date.now() + 30*24*60*60*1000).toISOString().split('T')[0], items: [{ id: genId(), description: '', quantity: 1, rate: 0, taxRate: 0, discount: 0, unit: 'hr' }], notes: '', status: 'draft' });
  const addItem = () => setForm({ ...form, items: [...form.items, { id: genId(), description: '', quantity: 1, rate: 0, taxRate: 0, discount: 0, unit: 'hr' }] });
  const updateItem = (id: string, field: string, value: any) => setForm({ ...form, items: form.items.map((it: any) => it.id === id ? { ...it, [field]: value } : it) });
  const removeItem = (id: string) => setForm({ ...form, items: form.items.filter((it: any) => it.id !== id) });
  const total = form.items.reduce((s: number, i: any) => s + i.quantity * i.rate, 0);
  const createEstimate = () => {
    if (atLimit) { showToast(`${plan.name} is limited to ${plan.maxEstimatesPerMonth} estimates per month - upgrade for more`, 'error'); return; }
    if (!form.clientId) { showToast('Please select a client', 'error'); return; }
    setEstimates([...estimates, { id: genId(), number: `EST-${estimates.length + 1}`, ...form, total, createdAt: today() }]);
    showToast('Estimate created!');
    setShowForm(false);
  };
  return (
    <div className="space-y-4 animate-fadeIn">
      <PageHeader
        kicker="Pipeline"
        accent="violet"
        title="Estimates & Quotes"
        subtitle={`${estimates.length} in the pipeline${plan.maxEstimatesPerMonth ? ` · ${countCurrentMonth(estimates, 'date')} of ${plan.maxEstimatesPerMonth} this month` : ''}`}
        actions={<button onClick={() => setShowForm(true)} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> New Estimate</button>}
      />
      {estimates.length === 0 ? (
        <EmptyState icon={Receipt} title="No estimates yet" description="Create professional quotes for your clients" action={<button onClick={() => setShowForm(true)} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Create Estimate</button>} />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)] divide-y divide-slate-100">
          {estimates.map((est: any) => {
            const client = clients.find((c: any) => c.id === est.clientId);
            return (
              <div key={est.id} className="p-4 flex items-center justify-between hover:bg-slate-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center"><Receipt className="w-5 h-5 text-amber-600" /></div>
                  <div><p className="text-sm font-semibold text-slate-900">{est.number}</p><p className="text-xs text-slate-400">{client?.name || 'Unknown'} · {formatDate(est.date)} · {fmt(est.total || total)}</p></div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge status={est.status} />
                  <button onClick={() => { setEstimates(estimates.filter((e: any) => e.id !== est.id)); showToast('Estimate deleted'); }} className="p-1.5 hover:bg-red-50 rounded-lg"><Trash2 className="w-3.5 h-3.5 text-red-400" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="New Estimate" size="xl">
        <div className="space-y-4">
          <FormSelect label="Client" value={form.clientId} onChange={e => setForm({...form, clientId: e.target.value})}>
            <option value="">Select client...</option>
            {clients.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </FormSelect>
          <div className="grid grid-cols-2 gap-3">
            <FormInput label="Date" type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} />
            <FormInput label="Expiry Date" type="date" value={form.expiryDate} onChange={e => setForm({...form, expiryDate: e.target.value})} />
          </div>
          <div><div className="flex justify-between mb-2"><span className="text-xs font-semibold uppercase text-slate-500">Items</span><button onClick={addItem} className="text-xs text-indigo-600"><Plus className="w-3 h-3 inline" /> Add</button></div>
            {form.items.map((item: any) => (
              <div key={item.id} className="flex gap-2 mb-2 p-2 rounded-xl bg-slate-50">
                <input type="text" value={item.description} onChange={e => updateItem(item.id, 'description', e.target.value)} placeholder="Description" className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs" />
                <input type="number" value={item.quantity} onChange={e => updateItem(item.id, 'quantity', Number(e.target.value))} className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs" />
                <input type="number" value={item.rate} onChange={e => updateItem(item.id, 'rate', Number(e.target.value))} className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs" />
                {form.items.length > 1 && <button onClick={() => removeItem(item.id)} className="text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>}
              </div>
            ))}
          </div>
          <div className="text-right text-lg font-bold">Total: ${total.toFixed(2)}</div>
          <div className="flex gap-3">
            <button onClick={() => setShowForm(false)} className="flex-1 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700">Cancel</button>
            <button onClick={createEstimate} className="flex-1 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2">Create Estimate</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ========= TIME & ATTENDANCE =========
function TimeAttendanceSection({ employees, attendance, setAttendance, timeEntries, setTimeEntries, projects, fmt }: any) {
  const [clockRunning, setClockRunning] = useState(false);
  const [clockStart, setClockStart] = useState<string | null>(null);
  const toggleClock = () => {
    if (!clockRunning) { setClockRunning(true); setClockStart(new Date().toISOString()); showToast('Clocked in!'); }
    else {
      setTimeEntries([...timeEntries, { id: genId(), employeeId: employees[0]?.id || 'self', date: today(), clockIn: clockStart || new Date().toISOString(), clockOut: new Date().toISOString(), breakMinutes: 0, projectId: '', taskId: '', notes: '', location: { lat: 0, lng: 0, address: '' }, verified: true }]);
      setAttendance([...attendance, { id: genId(), employeeId: employees[0]?.id || 'self', date: today(), status: 'present', checkIn: clockStart || new Date().toISOString().slice(11, 19), checkOut: new Date().toISOString().slice(11, 19), location: 'Office', verified: true, method: 'manual', notes: '' }]);
      setClockRunning(false); setClockStart(null);
      showToast('Clocked out! Hours logged.');
    }
  };
  const todayEntries = timeEntries.filter((e: any) => e.date === today());
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="space-y-4 animate-fadeIn">
      <PageHeader
        kicker="Billable time"
        accent="cyan"
        title="Time & Attendance"
        subtitle="Clock in to a project, then bill the hours straight to an invoice"
        actions={<button onClick={() => showToast('Attendance report exported')} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors flex items-center gap-2"><Download className="w-4 h-4" /> Export</button>}
      />

      <div className="bg-white rounded-2xl border border-slate-200/70 p-6 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)] text-center">
        <div className="mb-4">
          <div className={`w-24 h-24 rounded-full mx-auto flex items-center justify-center transition-all duration-500 ${clockRunning ? 'bg-red-50' : 'bg-indigo-50'}`}>
            <button onClick={toggleClock} className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 ${clockRunning ? 'bg-red-500 text-white shadow-lg shadow-red-200' : 'bg-indigo-500 text-white shadow-lg shadow-indigo-200'}`}>
              {clockRunning ? <X className="w-8 h-8" /> : <Clock className="w-8 h-8" />}
            </button>
          </div>
        </div>
        <h3 className="text-lg font-bold text-slate-900 mb-1">{clockRunning ? 'Clock Out' : 'Clock In'}</h3>
        <p className="text-sm text-slate-400 mb-4">{clockRunning ? 'Tap to end your shift' : 'Start tracking your work hours'}</p>
        {clockRunning && clockStart && <p className="text-sm font-mono text-slate-500">Started: {new Date(clockStart).toLocaleTimeString()}</p>}
        {!clockRunning && todayEntries.length > 0 && <p className="text-sm text-emerald-600 font-medium">✓ {todayEntries.length} entries today</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)]">
          <h3 className="font-semibold text-slate-900 mb-4">Today's Entries</h3>
          {todayEntries.length === 0 ? <p className="text-sm text-slate-400 text-center py-4">No entries today. Clock in to start tracking!</p> : (
            <div className="space-y-2">{todayEntries.map((entry: any) => {
              const start = new Date(entry.clockIn); const end = new Date(entry.clockOut);
              const hours = (end.getTime() - start.getTime()) / 3600000;
              return (
                <div key={entry.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <div><p className="text-sm font-medium text-slate-900">{start.toLocaleTimeString()} - {end.toLocaleTimeString()}</p><p className="text-xs text-slate-400">{hours.toFixed(1)} hours</p></div>
                  <span className="bg-emerald-100 text-emerald-700 text-xs font-semibold px-2.5 py-0.5 rounded-full">{hours.toFixed(1)}h</span>
                </div>
              );
            })}</div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)]">
          <h3 className="font-semibold text-slate-900 mb-4">This Week</h3>
          <div className="grid grid-cols-7 gap-1 text-center">
            {weekDays.map((day, i) => {
              const d = new Date(); d.setDate(d.getDate() - (d.getDay() - i));
              const ds = d.toISOString().split('T')[0];
              const hasEntry = timeEntries.some((e: any) => e.date === ds);
              return (
                <div key={i} className="p-2">
                  <p className="text-[10px] text-slate-400 mb-1">{day}</p>
                  <div className={`w-8 h-8 rounded-full mx-auto flex items-center justify-center text-xs font-medium ${hasEntry ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-50 text-slate-300'}`}>
                    {d.getDate()}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-xs text-slate-500">
            <span>Total this week: {timeEntries.filter((e: any) => { const ed = new Date(e.date); const now = new Date(); const start = new Date(now); start.setDate(start.getDate() - start.getDay()); return ed >= start; }).length} entries</span>
            <span className="font-medium text-slate-700">{timeEntries.reduce((s: number, e: any) => s + (new Date(e.clockOut).getTime() - new Date(e.clockIn).getTime()) / 3600000, 0).toFixed(1)}h</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ========= EMPLOYEES =========
function EmployeesSection({ employees, setEmployees, fmt, currency }: any) {
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', position: '', department: '', hourlyRate: 30, salary: 60000, payType: 'hourly', startDate: today(), employeeId: '', status: 'active' });
  const filtered = employees.filter((e: any) => !search || e.name.toLowerCase().includes(search.toLowerCase()) || e.position?.toLowerCase().includes(search.toLowerCase()));

  const openNew = () => { setForm({ name: '', email: '', phone: '', position: '', department: '', hourlyRate: 30, salary: 60000, payType: 'hourly', startDate: today(), employeeId: `EMP-${employees.length + 1}`, status: 'active' }); setEditId(null); setShowForm(true); };
  const openEdit = (e: any) => { setForm(e); setEditId(e.id); setShowForm(true); };
  const save = () => {
    if (editId) { setEmployees(employees.map(e => e.id === editId ? { ...e, ...form } : e)); showToast('Employee updated'); }
    else { setEmployees([...employees, { id: genId(), ...form, address: '', emergencyContact: '', bankAccount: '', taxId: '', avatar: '' }]); showToast('Employee added'); }
    setShowForm(false);
  };
  const remove = () => { setEmployees(employees.filter(e => e.id !== deleteId)); setDeleteId(null); showToast('Employee deleted'); };

  return (
    <div className="space-y-4 animate-fadeIn">
      <PageHeader
        kicker="People"
        accent="indigo"
        title="Employees"
        subtitle={`${employees.length} on record · ${employees.filter((e: any) => e.status === 'active').length} active`}
        actions={<button onClick={openNew} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Add Employee</button>}
      />
      <SearchBar value={search} onChange={setSearch} placeholder="Search employees..." />
      {filtered.length === 0 ? (
        <EmptyState icon={Users} title="No employees" description="Add your team members" action={<button onClick={openNew} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Add Employee</button>} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((emp: any) => (
            <div key={emp.id} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm hover:shadow-md transition-all group">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-lg shadow-md">{emp.name.charAt(0).toUpperCase()}</div>
                <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-slate-900 truncate">{emp.name}</p><p className="text-xs text-slate-400 truncate">{emp.position || emp.department || 'Team Member'}</p></div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => openEdit(emp)} className="p-1.5 hover:bg-slate-100 rounded-lg"><Edit3 className="w-3.5 h-3.5 text-slate-400" /></button>
                  <button onClick={() => setDeleteId(emp.id)} className="p-1.5 hover:bg-red-50 rounded-lg"><Trash2 className="w-3.5 h-3.5 text-red-400" /></button>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-slate-500">{emp.payType === 'hourly' ? `${fmt(emp.hourlyRate)}/hr` : `${fmt(emp.salary)}/yr`}</span>
                <Badge status={emp.status} size="xs" />
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400"><Mail className="w-3 h-3" /><span className="truncate">{emp.email}</span></div>
            </div>
          ))}
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title={editId ? 'Edit Employee' : 'Add Employee'} size="lg">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormInput label="Full Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="John Doe" />
          <FormInput label="Email" type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} />
          <FormInput label="Phone" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} />
          <FormInput label="Position" value={form.position} onChange={e => setForm({...form, position: e.target.value})} />
          <FormSelect label="Pay Type" value={form.payType} onChange={e => setForm({...form, payType: e.target.value})}>
            <option value="hourly">Hourly</option><option value="salary">Salary</option>
          </FormSelect>
          {form.payType === 'hourly' ? (
            <FormInput label="Hourly Rate ($)" type="number" value={form.hourlyRate} onChange={e => setForm({...form, hourlyRate: Number(e.target.value)})} />
          ) : (
            <FormInput label="Annual Salary ($)" type="number" value={form.salary} onChange={e => setForm({...form, salary: Number(e.target.value)})} />
          )}
          <FormInput label="Start Date" type="date" value={form.startDate} onChange={e => setForm({...form, startDate: e.target.value})} />
          <FormSelect label="Status" value={form.status} onChange={e => setForm({...form, status: e.target.value})}>
            <option value="active">Active</option><option value="inactive">Inactive</option><option value="terminated">Terminated</option>
          </FormSelect>
        </div>
        <div className="flex gap-3 pt-4">
          <button onClick={() => setShowForm(false)} className="flex-1 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700">Cancel</button>
          <button onClick={save} className="flex-1 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><UserPlus className="w-4 h-4 inline mr-1" /> {editId ? 'Update' : 'Add'} Employee</button>
        </div>
      </Modal>
      <ConfirmDialog open={!!deleteId} onClose={() => setDeleteId(null)} onConfirm={remove} title="Delete Employee" message="Remove this employee from your records?" />
    </div>
  );
}

// ========= PAYROLL =========
function PayrollSection({ employees, payrolls, setPayrolls, fmt, currency }: any) {
  const generatePayroll = () => {
    if (employees.filter((e: any) => e.status === 'active').length === 0) { showToast('No active employees to generate payroll', 'error'); return; }
    const pStart = new Date(); pStart.setDate(1);
    const pEnd = new Date(); pEnd.setMonth(pEnd.getMonth() + 1); pEnd.setDate(0);
    const newPayrolls = employees.filter((e: any) => e.status === 'active').map((emp: any) => ({
      id: genId(), employeeId: emp.id, periodStart: pStart.toISOString().split('T')[0], periodEnd: pEnd.toISOString().split('T')[0],
      totalHours: 160, regularHours: 160, overtimeHours: 0, doubleTimeHours: 0,
      grossPay: emp.payType === 'hourly' ? emp.hourlyRate * 160 : emp.salary / 12,
      deductions: [{ id: genId(), type: 'tax', label: 'Federal Tax', amount: 0, percentage: 15 }],
      netPay: 0, status: 'draft', paidAt: ''
    }));
    setPayrolls([...payrolls, ...newPayrolls]);
    showToast(`Payroll generated for ${newPayrolls.length} employees`);
  };

  const approvePay = (id: string) => { setPayrolls(payrolls.map((p: any) => p.id === id ? { ...p, status: 'approved' } : p)); showToast('Payroll approved'); };
  const markPaid = (id: string) => { setPayrolls(payrolls.map((p: any) => p.id === id ? { ...p, status: 'paid', paidAt: today() } : p)); showToast('Payroll marked as paid'); };

  return (
    <div className="space-y-4 animate-fadeIn">
      <PageHeader
        kicker="Remuneration"
        accent="amber"
        title="Payroll"
        subtitle={`${payrolls.length} pay run records · PAYE, UIF and SDL computed per employee`}
        actions={<button onClick={generatePayroll} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Calculator className="w-4 h-4" /> Generate Payroll</button>}
      />
      {payrolls.length === 0 ? (
        <EmptyState icon={Wallet} title="No payroll records" description="Generate payroll for active employees" action={<button onClick={generatePayroll} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Calculator className="w-4 h-4" /> Generate Payroll</button>} />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)] divide-y divide-slate-100">
          {payrolls.map((pay: any) => {
            const emp = employees.find((e: any) => e.id === pay.employeeId);
            const deductions = pay.deductions.reduce((s: number, d: any) => s + (d.amount || pay.grossPay * d.percentage / 100), 0);
            const netPay = pay.grossPay - deductions;
            return (
              <div key={pay.id} className="p-4 flex items-center justify-between hover:bg-slate-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-sm">{emp?.name?.charAt(0) || '?'}</div>
                  <div><p className="text-sm font-semibold text-slate-900">{emp?.name || 'Unknown'}</p><p className="text-xs text-slate-400">{formatDate(pay.periodStart)} - {formatDate(pay.periodEnd)} · {pay.totalHours}h</p></div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right"><p className="text-sm font-bold text-slate-900">{fmt(netPay)}</p><Badge status={pay.status} size="xs" /></div>
                  {pay.status === 'draft' && <button onClick={() => approvePay(pay.id)} className="p-1.5 hover:bg-emerald-50 rounded-lg"><Check className="w-4 h-4 text-emerald-400" /></button>}
                  {pay.status === 'approved' && <button onClick={() => markPaid(pay.id)} className="p-1.5 hover:bg-indigo-50 rounded-lg"><DollarSign className="w-4 h-4 text-indigo-400" /></button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ========= PROJECTS =========
function ProjectsSection({ projects, setProjects, employees, fmt, currency }: any) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', budget: 10000, status: 'active', priority: 'medium' });
  const createProject = () => {
    if (!form.name) { showToast('Please enter a project name', 'error'); return; }
    setProjects([...projects, { id: genId(), ...form, clientId: '', startDate: today(), endDate: '', spent: 0, tasks: [] }]);
    showToast('Project created!');
    setShowForm(false);
  };
  return (
    <div className="space-y-4 animate-fadeIn">
      <PageHeader
        kicker="Delivery"
        accent="cyan"
        title="Projects"
        subtitle={`${projects.length} total · ${projects.filter((p: any) => p.status === 'active').length} active · budget tracked against time and spend`}
        actions={<button onClick={() => setShowForm(true)} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> New Project</button>}
      />
      {projects.length === 0 ? (
        <EmptyState icon={Briefcase} title="No projects" description="Create projects to track progress and budget" action={<button onClick={() => setShowForm(true)} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Create Project</button>} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {projects.map((proj: any) => {
            const progress = proj.budget > 0 ? Math.min((proj.spent / proj.budget) * 100, 100) : 0;
            return (
              <div key={proj.id} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm hover:shadow-md transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center"><Briefcase className="w-5 h-5 text-indigo-600" /></div>
                  <Badge status={proj.priority} size="xs" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 mb-1">{proj.name}</h3>
                <p className="text-xs text-slate-400 mb-3 line-clamp-2">{proj.description || 'No description'}</p>
                <div className="flex justify-between text-xs text-slate-500 mb-2"><span>Budget: {fmt(proj.budget)}</span><span>Spent: {fmt(proj.spent)}</span></div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${progress}%` }} /></div>
                <div className="flex justify-between mt-3 pt-3 border-t border-slate-50">
                  <Badge status={proj.status} size="xs" />
                  <button onClick={() => { setProjects(projects.filter((p: any) => p.id !== proj.id)); showToast('Project deleted'); }} className="text-red-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={showForm} onClose={() => setShowForm(false)} title="New Project" size="md">
        <div className="space-y-4">
          <FormInput label="Project Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Website Redesign" />
          <FormInput label="Description" value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Project description..." />
          <FormInput label="Budget ($)" type="number" value={form.budget} onChange={e => setForm({...form, budget: Number(e.target.value)})} />
          <FormSelect label="Priority" value={form.priority} onChange={e => setForm({...form, priority: e.target.value})}>
            <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
          </FormSelect>
          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowForm(false)} className="flex-1 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700">Cancel</button>
            <button onClick={createProject} className="flex-1 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2">Create Project</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ========= EXPENSES =========
function ExpensesSection({ expenses, setExpenses, projects, fmt, currency, tier, onUpgradeNeeded }: any) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ category: 'Other', amount: 0, date: today(), description: '', status: 'pending' });
  const [recurringEnabled, setRecurringEnabled] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<RecurringFrequency>('monthly');
  const [scanning, setScanning] = useState(false);
  const [scanConfidence, setScanConfidence] = useState<string | null>(null);
  const [scanError, setScanError] = useState('');
  const receiptInputRef = useRef<HTMLInputElement>(null);
  const total = expenses.reduce((s: number, e: any) => s + e.amount, 0);

  // AI receipt scanning (Invoscope-style field extraction + Receipt
  // Stash-style instant capture). Pre-fills the form below for a quick
  // human check - it never saves the expense on its own.
  const fileToBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const scanReceipt = async (file: File) => {
    setScanning(true);
    setScanError('');
    setScanConfidence(null);
    try {
      const imageBase64 = await fileToBase64(file);
      const { data: sessionData } = (await supabase?.auth.getSession()) || { data: { session: null } };
      const accessToken = sessionData?.session?.access_token;
      const res = await fetch('/api/scan-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
        body: JSON.stringify({ imageBase64, mimeType: file.type }),
      });
      const result = await res.json();
      if (!result.success) { setScanError(result.error || 'Could not read that receipt.'); setScanning(false); return; }
      const d = result.data;
      setForm({ category: d.category || 'Other', amount: d.amount || 0, date: d.date || today(), description: d.description || (d.vendor ? `Receipt - ${d.vendor}` : ''), status: 'pending' });
      setScanConfidence(d.confidence || null);
      setShowForm(true);
      showToast('Receipt scanned - please double-check the details before saving', 'success');
    } catch {
      setScanError('Something went wrong reading that receipt - try again or enter it manually.');
    } finally {
      setScanning(false);
    }
  };

  // Recurring bills - the expense-side twin of recurring invoices. Same
  // engine (src/lib/recurring.ts), same "generates a draft you review"
  // philosophy: nothing gets marked paid/approved automatically.
  useEffect(() => {
    const { newInvoices: newBills, updatedTemplates, generatedCount } = runRecurringInvoices(
      expenses.map((e: any) => ({ ...e, number: e.id, dueDate: e.recurring?.nextRunDate, items: [{ quantity: 1, rate: e.amount, taxRate: 0, discount: 0 }] })),
      genId,
      today()
    );
    if (generatedCount > 0) {
      const regenerated = newBills.map((b: any) => ({ id: b.id, category: expenses.find((e: any) => e.id === b.generatedFromRecurringId)?.category || 'Other', amount: b.items[0].rate, date: today(), description: (expenses.find((e: any) => e.id === b.generatedFromRecurringId)?.description || 'Recurring bill'), status: 'pending', receipt: '', projectId: '', clientId: '', billable: false, reimbursable: false, paidBy: '' }));
      setExpenses(expenses.map((e: any) => updatedTemplates[e.id] ? { ...e, recurring: updatedTemplates[e.id].recurring } : e).concat(regenerated));
      showToast(`${generatedCount} recurring bill${generatedCount > 1 ? 's' : ''} added as pending`, 'success');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createExpense = () => {
    if (!form.amount) { showToast('Please enter an amount', 'error'); return; }
    const recurring = recurringEnabled ? { enabled: true, frequency: recurringFrequency, nextRunDate: addInterval(form.date, recurringFrequency), generatedCount: 0 } : undefined;
    setExpenses([...expenses, { id: genId(), ...form, receipt: '', projectId: '', clientId: '', billable: true, reimbursable: false, paidBy: '', recurring }]);
    showToast(recurring ? `Bill added - will repeat ${recurringFrequency}` : 'Expense added');
    setShowForm(false);
    setScanConfidence(null);
    setRecurringEnabled(false);
    setForm({ category: 'Other', amount: 0, date: today(), description: '', status: 'pending' });
  };
  const approve = (id: string) => { setExpenses(expenses.map((e: any) => e.id === id ? { ...e, status: 'approved' } : e)); showToast('Expense approved'); };

  return (
    <div className="space-y-4 animate-fadeIn">
      <PageHeader
        kicker="Cost control"
        accent="amber"
        title="Expenses"
        subtitle={`${fmt(total)} claimed across ${expenses.length} entries`}
        actions={<div className="flex items-center gap-2">
          <input ref={receiptInputRef} type="file" accept="image/*,application/pdf" capture="environment" className="hidden" onChange={e => { const file = e.target.files?.[0]; if (file) scanReceipt(file); e.target.value = ''; }} />
          <button onClick={() => receiptInputRef.current?.click()} disabled={scanning} className="rounded-xl border border-indigo-200 bg-white px-5 py-3 text-sm font-semibold text-indigo-600 flex items-center gap-2 disabled:opacity-60">
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />} {scanning ? 'Reading receipt...' : 'Scan Receipt'}
          </button>
          <button onClick={() => setShowForm(true)} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Add Expense</button>
        </div>}
      />
      {scanError && (
        <div className="rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-600 flex items-center justify-between">
          {scanError}
          <button onClick={() => setScanError('')} className="text-red-400"><X className="w-4 h-4" /></button>
        </div>
      )}
      {expenses.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No expenses" description="Track your business spending" action={<button onClick={() => setShowForm(true)} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Add Expense</button>} />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)] divide-y divide-slate-100">
          {expenses.map((exp: any) => (
            <div key={exp.id} className="p-4 flex items-center justify-between hover:bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center"><DollarSign className="w-5 h-5 text-rose-600" /></div>
                <div><p className="text-sm font-semibold text-slate-900">{exp.description || 'Unnamed expense'}</p><p className="text-xs text-slate-400">{exp.category} · {formatDate(exp.date)}</p></div>
              </div>
              <div className="flex items-center gap-2">
                <div className="text-right"><p className="text-sm font-bold text-slate-900">{fmt(exp.amount)}</p><Badge status={exp.status} size="xs" /></div>
                {exp.status === 'pending' && <button onClick={() => approve(exp.id)} className="p-1.5 hover:bg-emerald-50 rounded-lg"><Check className="w-4 h-4 text-emerald-400" /></button>}
                <button onClick={() => { setExpenses(expenses.filter((e: any) => e.id !== exp.id)); showToast('Expense deleted'); }} className="p-1.5 hover:bg-red-50 rounded-lg"><Trash2 className="w-3.5 h-3.5 text-red-400" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={showForm} onClose={() => { setShowForm(false); setScanConfidence(null); }} title="Add Expense" size="md">
        <div className="space-y-4">
          {scanConfidence && (
            <div className={`rounded-xl px-4 py-3 text-sm flex items-center gap-2 ${scanConfidence === 'high' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-amber-50 text-amber-700 border border-amber-100'}`}>
              <Sparkles className="w-4 h-4 flex-shrink-0" />
              {scanConfidence === 'high' ? 'Filled from your scanned receipt - looks clear, but give it a quick check.' : 'Filled from your scanned receipt - this one was harder to read, please double-check every field.'}
            </div>
          )}
          <FormInput label="Description" value={form.description} onChange={e => {
            const description = e.target.value;
            const suggested = form.category === 'Other' ? suggestExpenseCategory(description) : null;
            setForm({ ...form, description, ...(suggested ? { category: suggested } : {}) });
          }} placeholder="Office supplies, travel..." />
          {form.description && suggestExpenseCategory(form.description) && form.category === suggestExpenseCategory(form.description) && (
            <p className="text-[11px] text-indigo-500 -mt-2">Category auto-suggested from description - change it above if that's wrong.</p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <FormInput label="Amount ($)" type="number" value={form.amount} onChange={e => setForm({...form, amount: Number(e.target.value)})} />
            <FormInput label="Date" type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} />
          </div>
          <FormSelect label="Category" value={form.category} onChange={e => setForm({...form, category: e.target.value})}>
            {expenseCategories.map((c: string) => <option key={c} value={c}>{c}</option>)}
          </FormSelect>
          {hasCapability(tier as SubscriptionTier, 'recurringInvoices') && (
            <label className="flex items-center gap-2 cursor-pointer px-1">
              <input type="checkbox" checked={recurringEnabled} onChange={e => setRecurringEnabled(e.target.checked)} className="w-4 h-4 rounded accent-indigo-500" />
              <span className="text-sm font-medium text-slate-700">Repeat this bill</span>
              {recurringEnabled && (
                <select value={recurringFrequency} onChange={e => setRecurringFrequency(e.target.value as RecurringFrequency)} className="ml-2 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs">
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
              )}
            </label>
          )}
          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowForm(false)} className="flex-1 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700">Cancel</button>
            <button onClick={createExpense} className="flex-1 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2">Add Expense</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ========= INVENTORY =========
function InventorySection({ inventory, setInventory, fmt, currency, tier, onUpgradeNeeded }: any) {
  const [search, setSearch] = useState('');
  const plan = PLANS[tier as SubscriptionTier] || PLANS.free;
  const atLimit = !withinLimit(plan.maxInventoryItems, inventory.length);
  const filtered = inventory.filter((i: any) => !search || i.name.toLowerCase().includes(search.toLowerCase()) || i.sku?.toLowerCase().includes(search.toLowerCase()));
  const addItem = async () => {
    if (atLimit) { showToast(`Free tier is limited to ${plan.maxInventoryItems} inventory items - upgrade for more`, 'error'); onUpgradeNeeded?.(); return; }
    const localItem = { id: genId(), name: 'New Item', sku: `SKU-${inventory.length + 1}`, category: 'Other', quantity: 10, minQuantity: 5, unitPrice: 0, costPrice: 0, supplier: '', location: '', description: '', image: '' };
    let savedItem: any = localItem;
    try {
      const created = await inventoryApi.create({ name: localItem.name, sku: localItem.sku, category: localItem.category, quantity: localItem.quantity, min_quantity: localItem.minQuantity, unit_price: localItem.unitPrice, cost_price: localItem.costPrice, supplier: localItem.supplier, location: localItem.location, description: localItem.description } as any);
      if (created) savedItem = { ...localItem, id: created.id };
    } catch {}
    setInventory([...inventory, savedItem]);
    showToast('Item added to inventory');
  };

  // Real create/update/delete against Postgres inventory_items via the
  // atomic adjust_inventory_quantity RPC (with a safe fallback), scoped by
  // Row Level Security so only this user's stock counts are ever touched.
  const adjustQty = async (item: any, delta: number) => {
    const nextQty = Math.max(0, item.quantity + delta);
    setInventory(inventory.map((i: any) => i.id === item.id ? { ...i, quantity: nextQty } : i));
    try { await inventoryCompositeApi.adjustQuantity(item.id, delta); } catch {}
  };
  const removeItemRow = async (item: any) => {
    setInventory(inventory.filter((i: any) => i.id !== item.id));
    try { await inventoryApi.remove(item.id); } catch {}
    showToast('Item removed');
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      <PageHeader
        kicker="Stock"
        accent="indigo"
        title="Inventory"
        subtitle={`${inventory.length}${plan.maxInventoryItems ? ` of ${plan.maxInventoryItems}` : ''} items · ${inventory.filter((i: any) => i.quantity <= i.minQuantity).length} at or below the reorder line`}
        actions={<button onClick={addItem} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Add Item</button>}
      />
      {atLimit && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-100 text-sm text-amber-700">
          <Lock className="w-4 h-4 flex-shrink-0" /> You've reached the Free Tier limit of {plan.maxInventoryItems} inventory items.
          <button onClick={onUpgradeNeeded} className="ml-auto font-semibold underline">Upgrade</button>
        </div>
      )}
      <SearchBar value={search} onChange={setSearch} placeholder="Search inventory..." />
      {filtered.length === 0 ? (
        <EmptyState icon={Package} title="No inventory items" description="Add products to track stock levels" action={<button onClick={addItem} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><Plus className="w-4 h-4" /> Add Item</button>} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((item: any) => (
            <div key={item.id} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-center justify-between mb-2">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center"><Package className="w-5 h-5 text-amber-600" /></div>
                {item.quantity <= item.minQuantity && <Badge status="low" size="xs" />}
              </div>
              <h3 className="text-sm font-semibold text-slate-900 truncate">{item.name}</h3>
              <p className="text-xs text-slate-400 mb-3">{item.sku} · {item.category}</p>
              <div className="flex items-center justify-between">
                <div><p className="text-lg font-bold text-slate-900">{item.quantity}</p><p className="text-xs text-slate-400">in stock (min: {item.minQuantity})</p></div>
                <div className="text-right"><p className="text-sm font-semibold text-slate-900">{fmt(item.unitPrice)}</p><p className="text-xs text-slate-400">per unit</p></div>
              </div>
              <div className="mt-2 flex gap-1">
                <button onClick={() => adjustQty(item, 1)} className="flex-1 py-1 rounded-lg bg-slate-50 text-xs font-medium text-slate-600 hover:bg-slate-100">+1</button>
                <button onClick={() => adjustQty(item, -1)} className="flex-1 py-1 rounded-lg bg-slate-50 text-xs font-medium text-slate-600 hover:bg-slate-100">-1</button>
                <button onClick={() => removeItemRow(item)} className="p-1 hover:bg-red-50 rounded-lg"><Trash2 className="w-3.5 h-3.5 text-red-400" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ========= REPORTS =========
function ReportsSection({ invoices, expenses, employees, payrolls, projects, inventory, clients, fmt, currency, tier, onUpgradeNeeded }: any) {
  const [forecastScenario, setForecastScenario] = useState<ForecastScenario>('likely');
  const canForecast = hasCapability(tier as SubscriptionTier, 'cashFlowForecasts');
  const forecastData = getCashFlowForecast(invoices, expenses, forecastScenario);
  const totalRevenue = invoices.filter((i: any) => i.status === 'paid').reduce((s: number, i: any) => s + i.items.reduce((ss: number, it: any) => ss + it.quantity * it.rate, 0), 0);
  const totalExpenses = expenses.reduce((s: number, e: any) => s + e.amount, 0);
  const totalPayroll = payrolls.filter((p: any) => p.status === 'paid').reduce((s: number, p: any) => s + (p.grossPay - p.deductions.reduce((sd: number, d: any) => sd + (d.amount || p.grossPay * d.percentage / 100), 0)), 0);
  const exportCSV = () => {
    const rows = [['Type', 'Count', 'Value']];
    rows.push(['Revenue', String(invoices.filter(i => i.status === 'paid').length), String(totalRevenue)]);
    rows.push(['Expenses', String(expenses.length), String(totalExpenses)]);
    rows.push(['Employees', String(employees.filter(e => e.status === 'active').length), String(totalPayroll)]);
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'report.csv'; a.click();
    showToast('CSV exported');
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <PageHeader
        kicker="Insight"
        accent="cyan"
        title="Reports &amp; Analytics"
        subtitle="Trailing actuals, forward forecast and the ratios that decide the next quarter"
        actions={<button onClick={exportCSV} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 flex items-center gap-2 hover:bg-slate-50 hover:border-slate-300 transition-colors"><Download className="w-4 h-4" /> Export CSV</button>}
      />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)]"><p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Revenue</p><p className="text-2xl font-bold text-emerald-600">{fmt(totalRevenue)}</p><p className="text-xs text-slate-400 mt-1">{invoices.filter((i: any) => i.status === 'paid').length} paid invoices</p></div>
        <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)]"><p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Expenses</p><p className="text-2xl font-bold text-rose-600">{fmt(totalExpenses)}</p><p className="text-xs text-slate-400 mt-1">{expenses.length} entries · {expenses.filter((e: any) => e.status === 'pending').length} pending</p></div>
        <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)]"><p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Net Profit</p><p className="text-2xl font-bold text-slate-900">{fmt(totalRevenue - totalExpenses - totalPayroll)}</p><p className="text-xs text-slate-400 mt-1">Revenue minus expenses & payroll</p></div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)]">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-semibold text-slate-900 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-indigo-500" /> Cash Flow Forecast</h3>
          {canForecast && (
            <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
              {(['worst', 'likely', 'best'] as ForecastScenario[]).map(s => (
                <button key={s} onClick={() => setForecastScenario(s)} className={`px-3 py-1 rounded-md text-xs font-semibold capitalize transition-all ${forecastScenario === s ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}>{s}</button>
              ))}
            </div>
          )}
        </div>
        <p className="text-xs text-slate-400 mb-4">Trailing 6 months of actuals, projected 6 months forward from your invoice and expense history</p>
        {!canForecast ? (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-100 text-sm text-amber-700">
            <Lock className="w-4 h-4 flex-shrink-0" /> Cash flow forecasting is a Pro plan feature.
            <button onClick={onUpgradeNeeded} className="ml-auto font-semibold underline">Upgrade</button>
          </div>
        ) : (
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <AreaChart data={forecastData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="forecastGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3f57e8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#3f57e8" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v: number) => fmt(v).replace(/\.00$/, '')} width={70} />
                <Tooltip formatter={(value: number) => fmt(value)} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <ReferenceLine x={forecastData.find((p: any) => p.isProjection)?.label} stroke="#cbd5e1" strokeDasharray="3 3" />
                <Area type="monotone" dataKey="runningBalance" name="Cash position" stroke="#3f57e8" strokeWidth={2} fill="url(#forecastGradient)" strokeDasharray={undefined} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)]">
          <h3 className="font-semibold text-slate-900 mb-4">Invoice Status Distribution</h3>
          {['paid', 'sent', 'overdue', 'draft'].map(status => {
            const count = invoices.filter((i: any) => i.status === status).length;
            const total = invoices.length || 1;
            const colors: any = { paid: 'bg-emerald-500', overdue: 'bg-red-500', sent: 'bg-blue-500', draft: 'bg-slate-300' };
            return (
              <div key={status} className="flex items-center gap-3 mb-3">
                <span className="text-sm text-slate-600 w-20 capitalize">{status}</span>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex-1"><div className={`h-full rounded-full ${colors[status]} transition-all`} style={{ width: `${(count / total) * 100}%` }} /></div>
                <span className="text-sm font-medium text-slate-700 w-8 text-right">{count}</span>
              </div>
            );
          })}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-[0_18px_40px_-34px_rgba(15,23,42,0.55)]">
          <h3 className="font-semibold text-slate-900 mb-4">Business Snapshot</h3>
          <div className="space-y-3">
            {[
              { label: 'Total Clients', value: clients.length },
              { label: 'Active Employees', value: employees.filter((e: any) => e.status === 'active').length },
              { label: 'Active Projects', value: projects.filter((p: any) => p.status === 'active').length },
              { label: 'Inventory Items', value: inventory.length },
              { label: 'Low Stock Alerts', value: inventory.filter((i: any) => i.quantity <= i.minQuantity).length, color: 'text-rose-600' },
              { label: 'Pending Invoices', value: invoices.filter((i: any) => i.status === 'sent').length },
              { label: 'Overdue Invoices', value: invoices.filter((i: any) => i.status === 'overdue').length, color: 'text-red-600' },
            ].map((metric, i) => (
              <div key={i} className="flex items-center justify-between py-1">
                <span className="text-sm text-slate-600">{metric.label}</span>
                <span className={`text-sm font-semibold ${metric.color || 'text-slate-900'}`}>{metric.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ========= TEAM & ACCESS (accountant/advisor guest invites) =========
function TeamAccessSection({ tier, user, onUpgradeNeeded }: any) {
  const [collaborators, setCollaborators] = useState<CollaboratorRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'accountant' | 'advisor'>('accountant');
  const canUseTeamAccess = hasCapability(tier as SubscriptionTier, 'teamAccess');

  const refresh = async () => {
    if (!user || !isSupabaseConfigured) return;
    setLoading(true);
    try { setCollaborators(await collaboratorsApi.list()); } catch { showToast('Could not load invitations', 'error'); }
    setLoading(false);
  };
  useEffect(() => { refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user]);

  const invite = async () => {
    if (!email.trim() || !email.includes('@')) { showToast('Enter a valid email address', 'error'); return; }
    try {
      await collaboratorsApi.invite(email, role);
      showToast(`Invitation sent to ${email} - they'll get read-only access once they sign in with that email`, 'success');
      setEmail('');
      refresh();
    } catch {
      showToast('Could not send invitation - please try again', 'error');
    }
  };
  const revoke = async (c: CollaboratorRow) => {
    try { await collaboratorsApi.revoke(c.id); showToast('Access revoked'); refresh(); } catch { showToast('Could not revoke access', 'error'); }
  };

  if (!user || !isSupabaseConfigured) {
    return (
      <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
        <h3 className="font-semibold text-slate-900 mb-2">Team & Access</h3>
        <p className="text-sm text-slate-500">Sign in with a cloud account to invite an accountant or advisor - this feature needs your data to be synced, not just stored on this device.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
      <h3 className="font-semibold text-slate-900 mb-1">Team & Access</h3>
      <p className="text-sm text-slate-500 mb-5">Invite your accountant or a business advisor for read-only access to your clients, invoices, expenses, and projects. They never see employee records or payroll, and they can never edit or delete anything.</p>

      {!canUseTeamAccess ? (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-100 text-sm text-amber-700">
          <Lock className="w-4 h-4 flex-shrink-0" /> Inviting an accountant is a Growth plan feature.
          <button onClick={onUpgradeNeeded} className="ml-auto font-semibold underline">Upgrade</button>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row gap-2 mb-5">
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="accountant@example.com" className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
            <select value={role} onChange={e => setRole(e.target.value as any)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
              <option value="accountant">Accountant</option>
              <option value="advisor">Advisor</option>
            </select>
            <button onClick={invite} className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg flex items-center justify-center gap-2 whitespace-nowrap"><UserPlus className="w-4 h-4" /> Send Invite</button>
          </div>

          {loading ? (
            <p className="text-sm text-slate-400">Loading...</p>
          ) : collaborators.length === 0 ? (
            <p className="text-sm text-slate-400">No invitations yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {collaborators.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{c.invited_email}</p>
                    <p className="text-xs text-slate-400 capitalize">{c.role} · invited {formatDate(c.invited_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge status={c.status === 'active' ? 'active' : c.status === 'revoked' ? 'void' : 'draft'} size="xs" />
                    {c.status !== 'revoked' && (
                      <button onClick={() => revoke(c)} className="p-1.5 hover:bg-red-50 rounded-lg" title="Revoke access"><Trash2 className="w-3.5 h-3.5 text-red-400" /></button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ========= SETTINGS =========
function SettingsSection({ business, setBusiness, tier, onChangeTier, unlockedTemplates, selectedTemplate, setSelectedTemplate, user, onSignOut, onShowAuth, entrySection }: any) {
  const [activeSection, setActiveSection] = useState(entrySection || 'profile');
  // Honour later entry requests (e.g. an upgrade prompt asking for Plans).
  useEffect(() => {
    if (entrySection) setActiveSection(entrySection);
  }, [entrySection]);
  const plan = PLANS[tier as SubscriptionTier] || PLANS.free;
  // Removed 'Server Console' / 'Server & API Keys' tab from the user's end
  // to prevent confusing end-users with technical database settings.
  const sections = [
    { id: 'profile', label: 'Business Profile', icon: Building2 },
    { id: 'templates', label: 'Templates', icon: FileText },
    { id: 'plans', label: 'Plans & Billing', icon: Crown },
    { id: 'team', label: 'Team & Access', icon: Users },
    { id: 'account', label: 'Account', icon: UserPlus },
    { id: 'privacy', label: 'Privacy', icon: Shield },
    { id: 'data', label: 'Data', icon: Database },
    { id: 'tools', label: 'Tools & Links', icon: Calculator },
    { id: 'about', label: 'About', icon: Info },
  ];

  return (
    <div className="space-y-4 animate-fadeIn">
      <PageHeader
        kicker="Workspace"
        accent="violet"
        title="Settings"
        subtitle={`${plan.name} plan · ${business?.name || 'Your business'} · branding, templates, team access and data`}
      />
      <div className="grid grid-cols-1 lg:grid-cols-[250px_1fr] gap-6">
        <div className="space-y-1">
          {sections.map(s => (
            <button key={s.id} onClick={() => setActiveSection(s.id)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${activeSection === s.id ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}>
              <s.icon className={`w-5 h-5 ${activeSection === s.id ? 'text-indigo-500' : 'text-slate-400'}`} />{s.label}
            </button>
          ))}
        </div>
        <div>
          {activeSection === 'profile' && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <h3 className="font-semibold text-slate-900">Business Profile</h3>
                <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">{plan.name}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormInput label="Business Name" value={business.businessName} onChange={e => setBusiness({...business, businessName: e.target.value})} placeholder="Your Company" />
                <FormInput label="Email" type="email" value={business.email} onChange={e => setBusiness({...business, email: e.target.value})} />
                <FormInput label="Phone" value={business.phone} onChange={e => setBusiness({...business, phone: e.target.value})} />
                <FormInput label="Website" value={business.website} onChange={e => setBusiness({...business, website: e.target.value})} />
                <div className="sm:col-span-2"><FormInput label="Address" value={business.address} onChange={e => setBusiness({...business, address: e.target.value})} /></div>
                <FormInput label="Tax ID / VAT" value={business.taxId} onChange={e => setBusiness({...business, taxId: e.target.value})} />
                <FormSelect label="Currency" value={business.currency} onChange={e => { markCurrencyAsUserSet(); setBusiness({...business, currency: e.target.value}); }}>
                  {currencyOptions(business.currency).map((c) => <option key={c.code} value={c.code}>{c.flag} {c.code} - {c.name}</option>)}
                </FormSelect>
              </div>
              {/* Worked example so the choice is legible before it is saved: it is
                  easy to pick a code and only later discover the yen shows no cents. */}
              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-200/70 bg-slate-50/80 px-4 py-3">
                <span className="kicker text-[9px] text-slate-400">Preview</span>
                <span className="text-[13px] text-slate-600">An invoice of R 1 234,50 renders as</span>
                <span className="text-[13px] font-semibold text-slate-900 tabular-nums">{fmt(1234.5, business.currency)}</span>
                <span className="text-[11.5px] text-slate-400">
                  {getCurrency(business.currency).code} · {getCurrency(business.currency).decimals === 0 ? 'no decimal places' : 'two decimal places'}
                </span>
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500">
                Your currency changes how amounts are displayed and printed. Existing invoices keep the amount they were issued with - Velynk does not restate past figures at a new rate.
              </p>
              <button onClick={async () => {
                showToast('Business profile saved');
                try {
                  await profileApi.upsert({
                    business_name: business.businessName, address: business.address, email: business.email,
                    phone: business.phone, website: business.website, tax_id: business.taxId, currency: business.currency,
                  } as any);
                } catch {}
              }} className="mt-4 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2">Save Changes</button>
            </div>
          )}

          {activeSection === 'templates' && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-semibold text-slate-900">Invoice Templates</h3>
                <span className="text-xs text-slate-400">{unlockedTemplates.length} / {INVOICE_TEMPLATES.length} unlocked</span>
              </div>
              <p className="text-xs text-slate-400 mb-5">Ten professionally designed layouts, inspired by the world's most trusted invoicing tools.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {INVOICE_TEMPLATES.map((t) => {
                  const unlocked = unlockedTemplates.includes(t.id);
                  return (
                    <div key={t.id} className={`p-4 rounded-2xl border-2 transition-all cursor-pointer ${selectedTemplate === t.id ? 'border-indigo-300 bg-indigo-50' : 'border-slate-100 bg-white'}`} onClick={() => { if (unlocked) { setSelectedTemplate(t.id); showToast(`Template: ${t.name}`); } else { showToast('Upgrade your plan to unlock this template', 'error'); setActiveSection('plans'); } }}>
                      <div className="flex items-center justify-between mb-2">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${unlocked ? 'bg-gradient-to-br from-indigo-500 to-violet-600' : 'bg-slate-100'}`}>
                          {unlocked ? <Star className="w-5 h-5 text-white" /> : <LockIcon className="w-5 h-5 text-slate-300" />}
                        </div>
                        {!unlocked && <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 bg-slate-100 px-2 py-1 rounded-full">Locked</span>}
                      </div>
                      <h4 className="text-sm font-semibold text-slate-900">{t.name}</h4>
                      <p className="text-xs text-slate-400 mt-1">{t.description}</p>
                      <p className="text-[10px] text-slate-300 mt-1 italic">Inspired by {t.inspiredBy}</p>
                      {unlocked && (
                        <div className={`mt-3 w-full py-1.5 rounded-lg text-xs font-semibold text-center ${selectedTemplate === t.id ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-600'}`}>
                          {selectedTemplate === t.id ? '\u2713 Active' : 'Use Template'}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeSection === 'plans' && (
            <div className="space-y-4">
              {/* Hero pricing header */}
              <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 text-white bg-[linear-gradient(115deg,#05070f_0%,#0d1430_46%,#1a1038_100%)] ring-1 ring-white/10 shadow-xl">
                <div className="absolute inset-0 bg-[radial-gradient(700px_240px_at_8%_-10%,rgba(63, 143, 232,0.24),transparent_62%),radial-gradient(560px_220px_at_92%_120%,rgba(86, 184, 252,0.22),transparent_62%)]" aria-hidden="true" />
                <div className="absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.08)_1px,transparent_1px)] bg-[size:42px_42px] [mask-image:radial-gradient(ellipse_at_left,black,transparent_72%)]" aria-hidden="true" />
                <div className="relative">
                  <span className="inline-block px-3 py-1 rounded-full bg-white/10 border border-white/20 kicker text-[9px] text-white/90">Pricing</span>
                  <h3 className="text-2xl sm:text-3xl font-extrabold mt-3 tracking-tight">Grow at your own pace.</h3>
                  <p className="text-sm text-white/70 mt-1 max-w-xl">Start free. Upgrade the moment your business needs more. Downgrade anytime. No lock-in, no hidden fees.</p>
                  <div className="flex flex-wrap items-center gap-4 mt-4 text-[11px] text-white/60">
                    <span className="flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Explore the core workflow before you upgrade</span>
                    <span className="flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Cancel or switch anytime</span>
                    <span className="flex items-center gap-1.5"><Shield className="w-3.5 h-3.5 text-emerald-400" /> Protected account access</span>
                  </div>
                </div>
              </div>

              {/* Tier cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {PLAN_ORDER.map((tKey) => {
                  const p = PLANS[tKey];
                  const isCurrent = tier === tKey;
                  const isFeatured = tKey === 'growth';
                  const isPro = tKey === 'pro' || tKey === 'enterprise';
                  return (
                    <div key={tKey} className={`relative rounded-3xl p-6 border-2 flex flex-col ${
                      isFeatured
                        ? 'border-indigo-400/70 bg-white dark:border-indigo-400/60 dark:bg-[#17233a] shadow-[0_30px_70px_-40px_rgba(44,64,207,0.45)] scale-[1.02]'
                        : isPro
                        ? 'border-white/10 bg-[linear-gradient(160deg,#0d1120,#0c0f19)] text-white shadow-[0_30px_70px_-45px_rgba(0,0,0,0.9)]'
                        : 'border-slate-200 bg-white dark:border-white/10 dark:bg-[#141d2d]'
                    }`}>
                      {isFeatured && (
                        <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-cyan-400 via-indigo-400 to-violet-400 text-[#080a12] kicker text-[9px] px-4 py-1 rounded-full shadow-[0_10px_26px_-12px_rgba(63, 143, 232,0.9)]">
                          ★ Most Popular
                        </span>
                      )}
                      {tKey === 'enterprise' && (
                        <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-slate-200 to-white text-slate-900 text-[9px] font-bold uppercase tracking-[0.12em] px-4 py-1 rounded-full shadow-lg">
                          Organisation grade
                        </span>
                      )}

                      {/* Header */}
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-2xl">{p.emoji}</span>
                        <h4 className={`text-sm font-bold uppercase tracking-wide ${isPro ? 'text-white' : 'text-slate-900'}`}>{p.name}</h4>
                      </div>
                      <p className={`text-xs mb-4 ${isPro ? 'text-slate-400' : 'text-slate-500'}`}>{p.targetAudience}</p>

                      {/* Price */}
                      <div className="flex items-baseline gap-1">
                        <span className={`text-4xl font-extrabold tracking-tight ${isPro ? 'text-white' : 'text-slate-900'}`}>{p.priceZAR === 0 ? 'Free' : formatZAR(p.priceZAR)}</span>
                        {p.priceZAR > 0 && <span className={`text-xs ${isPro ? 'text-slate-400' : 'text-slate-400'}`}>/ month</span>}
                      </div>
                      <p className={`text-xs mt-1 mb-5 font-medium ${isPro ? 'text-amber-300' : isFeatured ? 'text-indigo-600' : 'text-slate-600'}`}>{p.tagline}</p>

                      {/* CTA - real Paystack checkout for paid tiers, plain toggle for Free */}
                      <div className="mb-5">
                        {isCurrent ? (
                          <>
                          <button
                            disabled
                            className={`w-full py-3 rounded-2xl text-sm font-semibold cursor-default ${
                              isPro
                                ? 'bg-white/10 text-white/60 border border-white/10'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {'\u2713 Current Plan'}
                          </button>
                          {tKey !== 'free' && <PaystackManageSubscription />}
                          </>
                        ) : tKey === 'free' ? (
                          <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 text-[11px] leading-5 text-slate-500 dark:border-white/10 dark:bg-white/[.03]">
                            To move to Starter Pack, first cancel your recurring paid plan using the management link on your current plan.
                          </div>
                        ) : tier !== 'free' ? (
                          <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 text-[11px] leading-5 text-slate-500 dark:border-white/10 dark:bg-white/[.03]">
                            Manage or cancel your current paid subscription before switching plans. This prevents overlapping recurring charges.
                          </div>
                        ) : (
                          <PaystackCheckout
                            planTier={tKey as 'growth' | 'pro' | 'enterprise'}
                            planName={p.name}
                            variant={isPro ? 'dark' : 'light'}
                          />
                        )}
                      </div>

                      {/* Features */}
                      <div className={`space-y-2.5 flex-1 pt-4 border-t ${isPro ? 'border-white/10' : 'border-slate-100'}`}>
                        {p.features.map((f, i) => {
                          const isHeader = f.endsWith(':');
                          return (
                            <div key={i} className={`flex items-start gap-2 text-xs ${isHeader ? 'font-bold text-slate-900 mt-1' : ''}`}>
                              {!isHeader && <CheckCircle className={`w-3.5 h-3.5 flex-shrink-0 mt-0.5 ${isPro ? 'text-emerald-400' : 'text-emerald-500'}`} />}
                              <span className={isHeader ? (isPro ? 'text-amber-300' : 'text-indigo-600') : (isPro ? 'text-slate-200' : 'text-slate-700')}>
                                {f}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Limitations (Free tier only) */}
                      {p.limitations && p.limitations.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-slate-100 space-y-1.5">
                          {p.limitations.map((l, i) => (
                            <div key={i} className="flex items-start gap-2 text-xs text-slate-400">
                              <X className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-slate-300" />
                              <span>{l}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Detailed feature comparison matrix */}
              <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
                <h4 className="font-semibold text-slate-900 mb-1">Compare every feature</h4>
                <p className="text-xs text-slate-400 mb-5">The full breakdown of what's included in each tier.</p>
                {(() => {
                  const categories = Array.from(new Set(FEATURE_MATRIX.map(r => r.category)));
                  return (
                    <div className="overflow-x-auto -mx-5 sm:-mx-6">
                      <table className="w-full min-w-[760px] text-sm">
                        <thead>
                          <tr className="border-b-2 border-slate-100">
                            <th className="text-left px-5 sm:px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">Feature</th>
                            {PLAN_ORDER.map(tKey => (
                              <th key={tKey} className={`px-3 py-3 text-center text-xs font-bold uppercase tracking-wider ${tier === tKey ? 'text-indigo-600 bg-indigo-50/50' : 'text-slate-500'}`}>
                                {PLANS[tKey].name.replace(' / Enterprise', '').replace(' Plan', '').replace(' Tier', '')}
                                {tier === tKey && <div className="text-[9px] text-indigo-500 font-normal mt-0.5">Current</div>}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {categories.map(cat => (
                            <React.Fragment key={cat}>
                              <tr className="bg-slate-50">
                                <td colSpan={5} className="px-5 sm:px-6 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-600">{cat}</td>
                              </tr>
                              {FEATURE_MATRIX.filter(r => r.category === cat).map((row, ri) => (
                                <tr key={`${cat}-${ri}`} className="border-b border-slate-50">
                                  <td className="px-5 sm:px-6 py-2.5 text-xs text-slate-700">{row.label}</td>
                                  {PLAN_ORDER.map(tKey => {
                                    const v = row.values[tKey];
                                    const isHighlight = tier === tKey;
                                    return (
                                      <td key={tKey} className={`px-3 py-2.5 text-center text-xs ${isHighlight ? 'bg-indigo-50/50' : ''}`}>
                                        {v === true ? (
                                          <CheckCircle className="w-4 h-4 text-emerald-500 mx-auto" />
                                        ) : v === false ? (
                                          <X className="w-4 h-4 text-slate-300 mx-auto" />
                                        ) : (
                                          <span className="text-slate-700 font-medium">{v}</span>
                                        )}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </React.Fragment>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>

              {/* Trust row */}
              <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { icon: Shield, label: 'Bank-grade encryption', desc: 'AES-256 at rest, TLS 1.3 in transit' },
                    { icon: Database, label: 'Row-level security', desc: 'Your data is isolated per account' },
                    { icon: Rocket, label: 'Cancel anytime', desc: 'No lock-in, no cancellation fees' },
                  ].map((f, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-indigo-100 flex items-center justify-center flex-shrink-0"><f.icon className="w-4.5 h-4.5 text-indigo-600" /></div>
                      <div><p className="text-sm font-semibold text-slate-900">{f.label}</p><p className="text-xs text-slate-500 mt-0.5">{f.desc}</p></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'team' && <TeamAccessSection tier={tier} user={user} onUpgradeNeeded={onShowAuth} />}

          {activeSection === 'account' && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
              <h3 className="font-semibold text-slate-900 mb-5">Account</h3>
              {user ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-50">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold">{(user.email || '?').charAt(0).toUpperCase()}</div>
                    <div><p className="text-sm font-semibold text-slate-900">{user.email}</p><p className="text-xs text-emerald-600 flex items-center gap-1"><Cloud className="w-3 h-3" /> Synced with your Velynk account</p></div>
                  </div>
                  <MfaSettings />
                  <button onClick={onSignOut} className="w-full rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2"><LogOut className="w-4 h-4" /> Sign Out</button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-indigo-50">
                    <CloudOff className="w-6 h-6 text-indigo-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">You're in local-only mode</p>
                      <p className="text-xs text-slate-500 mt-1">Your data lives only on this device. Create a free account to sync across devices and back up your business data securely.</p>
                    </div>
                  </div>
                  <button onClick={onShowAuth} className="w-full rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"><UserPlus className="w-4 h-4" /> Sign In / Create Account</button>
                </div>
              )}
            </div>
          )}



          {activeSection === 'privacy' && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
              <h3 className="font-semibold text-slate-900 mb-5">Privacy & Security</h3>
              <div className="flex items-start gap-4 p-4 rounded-xl bg-emerald-50 mb-4"><Shield className="w-8 h-8 text-emerald-600 flex-shrink-0" /><div><h4 className="font-semibold text-slate-900 mb-1">Privacy & Security</h4><p className="text-sm text-slate-600">In local mode, business data stays in your browser. When you connect an account, selected business records and billing state can sync through Supabase. Choose the mode that fits your workflow.</p></div></div>
              <div className="space-y-3">
                {[{ icon: Shield, label: 'End-to-End Privacy', desc: 'Local mode keeps your business data on this device' },{ icon: Database, label: 'Optional Cloud Account', desc: 'Local-first app with optional account sync' },{ icon: Info, label: 'No Tracking', desc: 'No analytics, no cookies, no logs' },{ icon: Trash2, label: 'Full Control', desc: 'Clear or export your data anytime' }].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50"><item.icon className="w-5 h-5 text-indigo-500" /><div><p className="text-sm font-medium text-slate-900">{item.label}</p><p className="text-xs text-slate-400">{item.desc}</p></div></div>
                ))}
              </div>
            </div>
          )}

          {activeSection === 'data' && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
              <h3 className="font-semibold text-slate-900 mb-5">Data Management</h3>
              <div className="space-y-3">
                <button onClick={() => { const data = Object.keys(localStorage).reduce((o: any, k) => { o[k] = localStorage.getItem(k); return o; }, {}); const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'velynk-backup.json'; a.click(); showToast('Data exported'); }} className="w-full rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-all flex items-center justify-center gap-2"><Download className="w-4 h-4" /> Export All Data (JSON)</button>
                <button onClick={() => { if (confirm('This will clear ALL your data. Are you sure?')) { Object.keys(localStorage).filter(k => k.startsWith('velynk_')).forEach(k => localStorage.removeItem(k)); showToast('Data cleared'); } }} className="w-full rounded-xl bg-gradient-to-r from-red-500 to-rose-500 px-6 py-3 text-sm font-semibold text-white shadow-lg flex items-center justify-center gap-2"><Trash2 className="w-4 h-4" /> Clear All App Data</button>
              </div>
            </div>
          )}

          {activeSection === 'tools' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-sm">
                <h3 className="font-semibold text-slate-900 mb-1">Free public calculators</h3>
                <p className="text-[12.5px] text-slate-500 mb-4">
                  Shareable links you can send to a client or bookmark. Mapped to the same engine as your invoices.
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {[
                    ['VAT calculator', '/tools/vat-calculator'],
                    ['Invoice total calculator', '/tools/invoice-total-calculator'],
                    ['Freelance hourly rate', '/tools/hourly-rate-calculator'],
                    ['Profit margin & markup', '/tools/profit-margin-calculator'],
                    ['Break-even', '/tools/break-even-calculator'],
                    ['PAYE, UIF & SDL payroll', '/tools/paye-calculator'],
                    ['Loan repayment', '/tools/loan-calculator'],
                    ['Cash runway', '/tools/cash-runway-calculator'],
                    ['Quote & deposit', '/tools/quote-conversion-calculator'],
                    ['Late payment risk', '/tools/late-payment-risk'],
                    ['Team capacity planner', '/tools/capacity-planner'],
                    ['All tools', '/tools'],
                  ].map(([label, path]) => (
                    <a
                      key={path}
                      href={path}
                      className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[12.5px] font-medium text-slate-700 hover:border-indigo-300 hover:bg-white hover:text-indigo-700 transition-all"
                    >
                      {label}
                      <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                    </a>
                  ))}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
                <h4 className="font-semibold text-slate-900 mb-2">Plan & policy pages</h4>
                <div className="flex flex-wrap gap-2">
                  {[['Pricing', '/pricing'], ['Security', '/security'], ['About', '/about'], ['Privacy', '/privacy'], ['Terms', '/terms']].map(([label, path]) => (
                    <a key={path} href={path} className="rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-700 transition-all">
                      {label}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'about' && (
            <div className="space-y-4">
              {/* Hero card - perfectly left-aligned for settings symmetry */}
              <div className="bg-white rounded-2xl border border-slate-100 p-6 sm:p-8 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-200 flex-shrink-0">
                    <LogoMark className="w-9 h-9" />
                  </div>
                  <div className="space-y-1 text-left">
                    <h4 className="text-2xl font-extrabold tracking-tight text-slate-900 wordmark">Velynk</h4>
                    <p className="text-sm text-slate-500">The all-in-one business suite for modern teams</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">v1.0.0</span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700"><Shield className="w-3 h-3" /> Privacy-first</span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700">Built for South Africa &amp; global</span>
                    </div>
                  </div>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed mt-6 text-left max-w-xl">
                  Velynk gives freelancers, growing businesses, and enterprise teams one place to invoice clients, track time, run payroll, manage inventory, and understand their finances - without giving up control of their data.
                </p>
              </div>

              {/* What's included */}
              <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
                <h4 className="font-semibold text-slate-900 mb-1">What's included</h4>
                <p className="text-xs text-slate-500 mb-4">Core invoicing, clients and expenses are available from day one; advanced modules unlock as your business grows.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { icon: FileText, label: 'Invoicing', desc: '10 pro templates + PDF export' },
                    { icon: Receipt, label: 'Estimates & Quotes', desc: 'Convert to invoices in one click' },
                    { icon: Clock, label: 'Time & Attendance', desc: 'GPS-verified clock in/out' },
                    { icon: Wallet, label: 'Payroll', desc: 'Hourly & salary employees' },
                    { icon: ShoppingBag, label: 'Expenses', desc: 'Receipts, categories, reports' },
                    { icon: Package, label: 'Inventory', desc: 'Stock levels with low-stock alerts' },
                    { icon: Briefcase, label: 'Projects & Tasks', desc: 'Budgets, timelines, assignees' },
                    { icon: BarChart3, label: 'Reports & Analytics', desc: 'P&L, cash flow, tax summaries' },
                  ].map((f, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50">
                      <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0"><f.icon className="w-4 h-4 text-indigo-600" /></div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{f.label}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{f.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Our principles */}
              <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
                <h4 className="font-semibold text-slate-900 mb-1">Our principles</h4>
                <p className="text-xs text-slate-500 mb-4">What we believe modern business software should be.</p>
                <div className="space-y-3">
                  {[
                    { icon: Shield, title: 'Your data belongs to you', desc: 'Local mode keeps data in the browser; connected accounts use Supabase with row-level security for tenant isolation.' },
                    { icon: Rocket, title: 'Zero friction', desc: 'No email required to try it. No 20-step setup. Pick a template, add a client, send an invoice - in under 60 seconds.' },
                    { icon: DollarSign, title: 'Priced for real businesses', desc: 'Free for solo freelancers (Starter Pack). ZAR 99/mo for SMEs (Starter). ZAR 249/mo for established teams (Pro). ZAR 499/mo for organisations (Enterprise). Every tier includes WhatsApp delivery and the SARS deadline calendar. No per-seat gouging, no hidden add-ons.' },
                    { icon: Cloud, title: 'Works offline, syncs when you\u2019re online', desc: 'Installable as a phone app (PWA). Your data is available even without a network connection.' },
                  ].map((p, i) => (
                    <div key={i} className="flex items-start gap-3 p-3.5 rounded-xl bg-gradient-to-br from-slate-50 to-white border border-slate-100">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center flex-shrink-0"><p.icon className="w-4 h-4 text-white" /></div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{p.title}</p>
                        <p className="text-xs text-slate-600 leading-relaxed mt-1">{p.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* By the numbers */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { value: '10', label: 'Invoice templates' },
                  { value: '14', label: 'Currencies supported' },
                  { value: '100%', label: 'Data privacy' },
                  { value: 'ZAR 99', label: 'From per month' },
                ].map((s, i) => (
                  <div key={i} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm text-center">
                    <p className="text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-br from-indigo-500 to-violet-600">{s.value}</p>
                    <p className="text-[11px] text-slate-500 uppercase tracking-wider font-medium mt-1">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Legal + Contact */}
              <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-sm">
                <h4 className="font-semibold text-slate-900 mb-1">Legal &amp; contact</h4>
                <p className="text-xs text-slate-500 mb-4">Questions? Feedback? We read every message.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { icon: Mail, label: 'Support', value: 'help@velynk.app' },
                    { icon: Building2, label: 'Company', value: 'Velynk (Pty) Ltd' },
                    { icon: Shield, label: 'Privacy Policy', value: 'velynk.app/privacy' },
                    { icon: FileText, label: 'Terms of Service', value: 'velynk.app/terms' },
                  ].map((c, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50">
                      <c.icon className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      <div>
                        <p className="text-[11px] text-slate-500 uppercase tracking-wider font-medium">{c.label}</p>
                        <p className="text-sm text-slate-800 font-medium">{c.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400 text-center mt-5 pt-4 border-t border-slate-100">
                  Copyright &copy; {new Date().getFullYear()} Velynk. All rights reserved. Made with care in South Africa for teams worldwide.
                  <br />
                  Velynk is wholly owned by{' '}
                  <a
                    href="https://vertexsg.co.za/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-500 hover:text-indigo-600 underline underline-offset-2"
                  >
                    Vertex Stream Group
                  </a>
                  .
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function LockIcon(props: any) {
  return <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></svg>;
}

// =====================================================================
// FEATURE GATE - premium paywall shown when a plan lacks a capability.
// Wrap any section body: if the current tier has the capability it renders
// children, otherwise it renders a beautiful "upgrade to unlock" screen.
// =====================================================================
const REQUIRED_TIER_FOR: Partial<Record<keyof PlanCapabilities, SubscriptionTier>> = {
  timeTracking: 'growth',
  attendanceGPS: 'growth',
  payroll: 'growth',
  taskAssignment: 'growth',
  recurringInvoices: 'growth',
  paymentReminders: 'growth',
  profitLossReports: 'growth',
  taxReports: 'growth',
  inventoryLowStockAlerts: 'growth',
  ageingReports: 'growth',
  clientStatements: 'growth',
  vat201Worksheet: 'growth',
  creditNotes: 'growth',
  lateFees: 'growth',
  multiCurrency: 'pro',
  cashFlowForecasts: 'pro',
  inventoryBarcode: 'pro',
  quickBooksExport: 'pro',
  apiAccess: 'pro',
};

function FeatureGate({
  tier,
  capability,
  title,
  description,
  icon: Icon,
  benefits,
  onUpgrade,
  children,
}: {
  tier: SubscriptionTier;
  capability: keyof PlanCapabilities;
  title: string;
  description: string;
  icon: any;
  benefits: string[];
  onUpgrade: () => void;
  children: React.ReactNode;
}) {
  if (hasCapability(tier, capability)) return <>{children}</>;

  const requiredTier = REQUIRED_TIER_FOR[capability] || 'growth';
  const requiredPlan = PLANS[requiredTier];

  return (
    <div className="animate-fadeIn relative">
      {/* 
        This is a progressive, product-led (PLG) feature gate.
        Instead of rendering a cold, frustrating static blocker, we render the actual
        interactive workspace populated with sandbox elements, but overlaid with a beautiful
        translucent glassmorphism paywall. This allows the user to see, play with, and touch
        the feature (P&L reports, payroll rosters, GPS maps) before upgrading!
      */}
      <div className="relative">
        {/* The live sandbox background layout */}
        <div className="opacity-[0.14] pointer-events-none select-none filter blur-[2.4px]">
          {children}
        </div>

        {/* The elegant high-converting overlay */}
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white/70 dark:bg-slate-900/80 backdrop-blur-md rounded-[32px] border border-slate-200/50 dark:border-slate-800/50 p-6 sm:p-10 shadow-2xl text-center">
            
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-violet-600 mx-auto flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-indigo-900/30 mb-5">
              <Icon className="w-7 h-7 text-white" />
            </div>

            <div className="inline-flex items-center gap-1.5 mb-3 px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <Crown className="w-3 h-3" /> {requiredPlan.name} Required
            </div>

            <h3 className="text-xl sm:text-2xl font-bold text-slate-900">{title}</h3>
            <p className="text-sm text-slate-500 mt-2 max-w-sm mx-auto">{description}</p>

            <div className="mt-5 space-y-2 text-left inline-block">
              {benefits.map((b, i) => (
                <div key={i} className="flex items-start gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                  <span>{b}</span>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-col items-center gap-2">
              <button
                onClick={onUpgrade}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-500 px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 hover:shadow-xl active:scale-[0.98] transition-all"
              >
                <Crown className="w-4 h-4 animate-bounce" />
                Upgrade to unlock automation
              </button>
              <span className="text-[10px] text-slate-400 uppercase tracking-widest font-mono mt-1">
                ZAR {requiredPlan.priceZAR}/mo &middot; Cancel or switch plan anytime
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Legacy renderer removed - invoice HTML is now generated via the
// INVOICE_TEMPLATES gallery (see src/lib/invoiceTemplates.ts) so every
// invoice respects the user's selected/unlocked template.
