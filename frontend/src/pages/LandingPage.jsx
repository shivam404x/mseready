import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Clock,
  FolderLock,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Users,
  ArrowRight,
  ChevronDown,
  Send,
  Building2,
  IndianRupee,
  Lock,
  FileCheck2,
  Briefcase,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { BrandLogo } from '../components/common/BrandLogo.jsx';

const FAQS = [
  {
    q: 'Does MSEReady provide legal advice or automatically file MSME Samadhaan claims?',
    a: 'No. MSEReady is strictly a document-readiness workspace. It helps Indian micro and small businesses organize invoices, purchase orders, delivery proofs, buyer acknowledgements, and payment logs into one structured record. It does not provide legal advice, does not guarantee payment recovery, and is not officially integrated with MSME Samadhaan.',
  },
  {
    q: 'What does the Document Completeness Checklist actually measure?',
    a: 'The checklist is a rule-based indicator that checks whether expected commercial records (Purchase Order, Tax Invoice, Dispatch/Delivery Proof, Buyer Acknowledgement, Payment Proof) have been uploaded to a transaction. It measures document presence only—never legal eligibility.',
  },
  {
    q: 'How are my sensitive business invoices and buyer records stored?',
    a: 'All uploaded PDFs and images are stored privately (AWS S3 / Cloudflare R2 private buckets, or private local storage in development). Files are never exposed publicly and can only be accessed via short-lived signed URLs after authentication and workspace authorization.',
  },
  {
    q: 'Can my Chartered Accountant or advisor access my workspace?',
    a: 'Yes, only when you explicitly invite them through the Professional Workspace and assign granular permissions. You can update or revoke their access immediately at any time.',
  },
];

export function LandingPage() {
  const { isAuthenticated, demoLogin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [previewTab, setPreviewTab] = useState('dashboard');
  const [openFaq, setOpenFaq] = useState(0);
  const [contact, setContact] = useState({ name: '', email: '', company: '', message: '' });
  const [submittingContact, setSubmittingContact] = useState(false);
  const [contactSent, setContactSent] = useState(false);
  const [demoRoleBusy, setDemoRoleBusy] = useState('');

  const handleInstantDemo = async (role) => {
    setDemoRoleBusy(role);
    try {
      const signedInUser = await demoLogin(role);
      toast.success(`Signed in as ${signedInUser.name}`);
      navigate(signedInUser.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Demo sign-in unavailable.'));
    } finally {
      setDemoRoleBusy('');
    }
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setSubmittingContact(true);
    try {
      await api.post('/contact', contact);
      setContactSent(true);
      setContact({ name: '', email: '', company: '', message: '' });
      toast.success('Inquiry submitted successfully.');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSubmittingContact(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="focus:outline-none">
            <BrandLogo size="md" darkText />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#problem" className="hover:text-navy-900 transition-colors">Why MSEReady</a>
            <a href="#how-it-works" className="hover:text-navy-900 transition-colors">Workflow</a>
            <a href="#features" className="hover:text-navy-900 transition-colors">Features</a>
            <a href="#preview" className="hover:text-navy-900 transition-colors">Product</a>
            <a href="#pricing" className="hover:text-navy-900 transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-navy-900 transition-colors">FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors"
              >
                Open Workspace
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-navy-900 hover:bg-slate-100 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-tealbrand-600 text-white text-sm font-semibold hover:bg-tealbrand-700 shadow-sm transition-colors"
                >
                  Start Free
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 1. Clean Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-50 via-white to-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-tealbrand-50 border border-tealbrand-200 text-tealbrand-800 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-tealbrand-600" />
              Document-Readiness Workspace for Indian MSMEs
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-navy-900 leading-[1.12]">
              Prepare the proof.{' '}
              <span className="text-tealbrand-600">Move the claim forward.</span>
            </h1>
            <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              Keep every B2B purchase order, tax invoice, delivery challan, e-way bill, buyer acknowledgement, and payment log organized in one private workspace—so nothing slows you down when payments get delayed.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={isAuthenticated ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm shadow-md transition-colors"
              >
                {isAuthenticated ? 'Go to Dashboard' : 'Create Free Workspace'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#preview"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-navy-900 font-semibold text-sm transition-colors"
              >
                See Inside Workspace
              </a>
            </div>
            {!isAuthenticated && (
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 mr-1">
                  Instant Demo:
                </span>
                {[
                  { role: 'business_owner', label: 'Business Owner', icon: Building2 },
                  { role: 'accountant', label: 'Accountant / CA', icon: Briefcase },
                  { role: 'admin', label: 'Admin', icon: ShieldCheck },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.role}
                      type="button"
                      disabled={Boolean(demoRoleBusy)}
                      onClick={() => handleInstantDemo(item.role)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-tealbrand-50 hover:border-tealbrand-300 text-xs font-semibold text-navy-900 transition-colors disabled:opacity-60"
                    >
                      <Icon className="w-3.5 h-3.5 text-tealbrand-600" />
                      {demoRoleBusy === item.role ? 'Signing in...' : item.label}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="text-xs text-slate-500 pt-1">
              Organizes business records only — not legal advice, no recovery guarantee, and no MSME Samadhaan integration.
            </p>
          </div>

          {/* Crisp Visual Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-white p-6 shadow-[0_20px_50px_-12px_rgba(15,41,66,0.12)] border border-slate-200/90">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-tealbrand-700">
                    Case Pack Readiness
                  </div>
                  <div className="font-bold text-navy-900 text-lg mt-0.5">SPC/25-26/0412</div>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  Partially Paid
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 my-5">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <div className="text-xs text-slate-500">Invoice Amount</div>
                  <div className="text-lg font-bold text-navy-900 tabular-nums mt-0.5">₹4,85,000</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/70">
                  <div className="text-xs text-rose-700">Outstanding</div>
                  <div className="text-lg font-bold text-rose-800 tabular-nums mt-0.5">₹3,35,000</div>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between font-semibold text-navy-900">
                  <span>Document Checklist</span>
                  <span className="text-tealbrand-700">71% Complete</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-tealbrand-600 rounded-full" style={{ width: '71%' }} />
                </div>
                <div className="pt-2 space-y-2">
                  {[
                    { name: 'Purchase Order & Tax Invoice', ok: true },
                    { name: 'Delivery Challan & Signed POD', ok: true },
                    { name: 'NEFT Partial Payment Receipt', ok: true },
                    { name: 'Buyer Acknowledgement (GRN)', ok: false },
                  ].map((row) => (
                    <div
                      key={row.name}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50/80"
                    >
                      <span className="text-slate-700 font-medium">{row.name}</span>
                      {row.ok ? (
                        <span className="inline-flex items-center gap-1 text-tealbrand-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Available
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" /> Missing
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Problem Section */}
      <section id="problem" className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-tealbrand-700">
            Why MSEReady
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 mt-2 tracking-tight">
            Delayed payments shouldn’t mean missing paperwork.
          </h2>
          <p className="mt-3 text-slate-600 text-sm sm:text-base leading-relaxed">
            Small suppliers often lose weeks hunting across email threads, dispatch registers, and bank statements to assemble proof for overdue invoices.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mt-10">
          {[
            {
              icon: FolderLock,
              title: 'Scattered Proof',
              desc: 'Keep POs, challans, PODs, and buyer confirmations linked directly to each invoice instead of buried in chats.',
            },
            {
              icon: AlertTriangle,
              title: 'Silent Missing Records',
              desc: 'Spot missing acknowledgements or dispatch proofs right away—not months after the due date passes.',
            },
            {
              icon: Clock,
              title: 'Manual Reconciliation',
              desc: 'Track multiple partial NEFT/RTGS receipts and generate an organized Case Pack PDF in one click.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-slate-50/60 border border-slate-200/80 rounded-2xl p-6 hover:bg-white hover:shadow-md transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-navy-900 flex items-center justify-center mb-4 shadow-xs">
                  <Icon className="w-5 h-5 text-tealbrand-600" />
                </div>
                <h3 className="font-semibold text-navy-900 text-base">{item.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. How It Works */}
      <section id="how-it-works" className="py-16 bg-slate-50 border-y border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-tealbrand-700">
              Simple 4-Step Flow
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 mt-2 tracking-tight">
              From scattered files to an organized Case Pack
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-10">
            {[
              {
                step: '01',
                title: 'Add Business & Buyers',
                desc: 'Save your MSME profile (optional GSTIN & Udyam) and verified buyer directory.',
              },
              {
                step: '02',
                title: 'Log Invoices & Payments',
                desc: 'Record invoice dates, due dates, and partial payments with live balance math.',
              },
              {
                step: '03',
                title: 'Upload & Check Gaps',
                desc: 'Upload across 9 categories and see missing documents via the checklist.',
              },
              {
                step: '04',
                title: 'Export Case Pack',
                desc: 'Download a clean 10-section PDF dossier and original attachments ZIP.',
              },
            ].map((s) => (
              <div key={s.step} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-tealbrand-50 text-tealbrand-700 text-xs font-bold">
                  Step {s.step}
                </span>
                <h3 className="font-semibold text-navy-900 mt-3 text-base">{s.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Features */}
      <section id="features" className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-tealbrand-700">
            Core Capabilities
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 mt-2 tracking-tight">
            Built for clarity, security, and speed
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-10">
          {[
            {
              icon: FileText,
              title: 'Receivable & Balance Ledger',
              desc: 'Track invoice amounts, multiple partial remittances, and overdue timelines accurately.',
            },
            {
              icon: Lock,
              title: 'Private Signed Document Vault',
              desc: 'Files are signature-checked, privately stored, and accessed only via 120s signed URLs.',
            },
            {
              icon: CheckCircle2,
              title: 'Rule-Based Checklist',
              desc: 'Instant visibility into uploaded vs. missing records—distinct from legal advice.',
            },
            {
              icon: Clock,
              title: 'Audited Event Timeline',
              desc: 'Chronological history from PO to delivery and reminders with immutable edit trails.',
            },
            {
              icon: FileCheck2,
              title: 'Branded Case Pack PDF',
              desc: 'Generate clean multi-section transaction dossiers alongside original attachments.',
            },
            {
              icon: Users,
              title: 'Accountant Workspace',
              desc: 'Invite advisors with granular permissions and revoke access anytime in one click.',
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs">
                <div className="w-10 h-10 rounded-xl bg-tealbrand-50 text-tealbrand-700 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-navy-900">{f.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Target Customers */}
      <section className="py-14 bg-navy-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-tealbrand-400">
              Who Uses MSEReady
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold mt-2 tracking-tight">
              Tailored for Indian B2B MSMEs and their advisors
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-8">
            {[
              {
                icon: Building2,
                title: 'Small Manufacturers',
                desc: 'Component makers and fabrication units supplying industrial buyers.',
              },
              {
                icon: IndianRupee,
                title: 'Traders & Suppliers',
                desc: 'B2B distributors tracking multi-invoice credit windows.',
              },
              {
                icon: Users,
                title: 'Service MSMEs',
                desc: 'Agencies, logistics, and engineering vendors tracking acceptance proofs.',
              },
              {
                icon: ShieldCheck,
                title: 'Chartered Accountants',
                desc: 'Advisors reviewing client document completeness in dedicated workspaces.',
              },
            ].map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.title} className="rounded-2xl bg-white/5 border border-white/10 p-5">
                  <Icon className="w-5 h-5 text-tealbrand-400 mb-3" />
                  <h3 className="font-semibold text-white">{c.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">{c.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Product Preview */}
      <section id="preview" className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-tealbrand-700">
              Product Experience
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 mt-2 tracking-tight">
              Simple, structured, and uncluttered
            </h2>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            {[
              { id: 'dashboard', label: 'Receivables Dashboard' },
              { id: 'checklist', label: 'Checklist & Vault' },
              { id: 'casepack', label: 'Case Pack Export' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPreviewTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                  previewTab === tab.id
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-lg overflow-hidden">
          <div className="bg-navy-950 px-5 py-3 flex items-center justify-between text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <span className="ml-2 font-mono text-slate-400">mseready.app/{previewTab}</span>
            </div>
            <span className="text-tealbrand-300 font-medium">Workspace Preview</span>
          </div>

          {previewTab === 'dashboard' && (
            <div className="p-6 bg-slate-50/70 space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Invoice Value', value: '₹9,51,500', sub: '3 active transactions' },
                  { label: 'Pending Receivables', value: '₹8,01,500', sub: 'Across 3 buyers' },
                  { label: 'Overdue Invoices', value: '2', sub: 'Follow-up needed' },
                  { label: 'Incomplete Records', value: '3', sub: 'Missing supporting proof' },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white rounded-xl border border-slate-200 p-4">
                    <div className="text-xs text-slate-500">{kpi.label}</div>
                    <div className="text-xl font-bold text-navy-900 tabular-nums mt-1">{kpi.value}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{kpi.sub}</div>
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs sm:text-sm">
                {[
                  { code: 'MSE-2026-0001', buyer: 'Apex Heavy Engineering Ltd.', amt: '₹3,35,000', status: 'Partially Paid', pct: '71%' },
                  { code: 'MSE-2026-0002', buyer: 'Bharat Auto Assemblies Pvt. Ltd.', amt: '₹2,74,500', status: 'Overdue', pct: '17%' },
                  { code: 'MSE-2026-0003', buyer: 'Narmada Infra Logistics LLP', amt: '₹1,92,000', status: 'Active', pct: '17%' },
                ].map((r) => (
                  <div key={r.code} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-navy-900">{r.code}</span>
                      <span className="text-slate-500 ml-2">{r.buyer}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-semibold tabular-nums">{r.amt}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{r.status}</span>
                      <span className="text-xs font-semibold text-tealbrand-700">{r.pct} docs</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {previewTab === 'checklist' && (
            <div className="p-6 bg-slate-50/70 grid md:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2.5">
                <div className="font-semibold text-navy-900 text-sm">Document Completeness Checklist</div>
                {[
                  { cat: 'Purchase Order', status: 'Available' },
                  { cat: 'Tax Invoice', status: 'Available' },
                  { cat: 'Dispatch Record (Challan / E-way)', status: 'Available' },
                  { cat: 'Delivery Proof / POD', status: 'Available' },
                  { cat: 'Buyer Acknowledgement', status: 'Missing' },
                  { cat: 'Payment / Partial Receipt Proof', status: 'Available' },
                ].map((c) => (
                  <div key={c.cat} className="flex items-center justify-between text-xs sm:text-sm py-1.5 border-b border-slate-100 last:border-0">
                    <span>{c.cat}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${c.status === 'Available' ? 'bg-tealbrand-50 text-tealbrand-800' : 'bg-rose-50 text-rose-800'}`}>
                      {c.status}
                    </span>
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <div className="font-semibold text-navy-900 text-sm">Private Storage & Versioning</div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Uploaded PDF, JPG, and PNG files undergo signature validation, SHA-256 hashing, and private storage. Previews open through 120-second signed URLs, and replacements preserve version history.
                </p>
                <div className="rounded-xl bg-tealbrand-50 border border-tealbrand-200 p-3 text-xs text-tealbrand-800">
                  Tracks uploaded records only—never asserts legal eligibility.
                </div>
              </div>
            </div>
          )}

          {previewTab === 'casepack' && (
            <div className="p-6 bg-slate-50/70 grid md:grid-cols-2 gap-6 items-center">
              <div className="space-y-2.5">
                <div className="font-bold text-navy-900 text-lg">10-Section Branded PDF Case Pack</div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Export a clean PDF summary with Business & Buyer GSTIN details, Invoice & Payment breakdown, Chronological Timeline, Document Index, and Missing Record Checklist.
                </p>
                <p className="text-xs text-slate-500">
                  Download original supporting documents individually or as a ZIP bundle.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs text-xs space-y-2">
                <div className="bg-navy-900 text-white px-3 py-2 rounded-lg font-semibold">
                  MSEReady Case Pack • MSE-2026-0001
                </div>
                <div className="text-slate-600">1. Business & Udyam Profile</div>
                <div className="text-slate-600">2. Buyer Company & GSTIN Details</div>
                <div className="text-slate-600">3. Invoice, Partial Payments & Outstanding Balance</div>
                <div className="text-slate-600">4. Chronological Timeline & Audit Corrections</div>
                <div className="text-slate-600">5. Document Index & Missing Checklist</div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 7. Pricing */}
      <section id="pricing" className="py-16 bg-slate-50 border-y border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-tealbrand-700">
              Pricing
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 mt-2 tracking-tight">
              Simple plans that scale with your receivables
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5 mt-10">
            {[
              {
                name: 'Free Starter',
                price: '₹0',
                cadence: '/ month',
                desc: 'Basic transaction tracking, limited vault storage, and checklist.',
                features: ['25 active transactions', '50 MB private storage', '3 PDF Case Packs / month'],
                cta: 'Start Free',
                highlight: false,
              },
              {
                name: 'Pay-Per-Case',
                price: '₹199–₹499',
                cadence: '/ case export',
                desc: 'On-demand Case Pack exports for occasional delayed invoices.',
                features: ['100 transactions', '250 MB private storage', 'PDF & ZIP attachment bundles'],
                cta: 'Select in App',
                highlight: false,
              },
              {
                name: 'Monthly Workspace',
                price: '₹299–₹799',
                cadence: '/ month',
                desc: 'Ongoing receivable tracking, reminders, and priority exports.',
                features: ['500 transactions', '2 GB private storage', '100 PDF Case Packs / month'],
                cta: 'Get Started',
                highlight: true,
              },
              {
                name: 'Professional Workspace',
                price: 'Custom',
                cadence: 'after validation',
                desc: 'Multi-client workspace for Chartered Accountants & advisors.',
                features: ['50 client businesses', '10 GB private storage', 'Granular permissions & CSVs'],
                cta: 'Contact Us',
                highlight: false,
              },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`rounded-2xl p-6 flex flex-col justify-between border ${
                  plan.highlight
                    ? 'bg-navy-900 text-white border-navy-900 shadow-xl'
                    : 'bg-white text-slate-900 border-slate-200'
                }`}
              >
                <div>
                  <div className="text-sm font-bold">{plan.name}</div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-2xl font-extrabold">{plan.price}</span>
                    <span className={`text-xs ${plan.highlight ? 'text-slate-300' : 'text-slate-500'}`}>
                      {plan.cadence}
                    </span>
                  </div>
                  <p className={`mt-2 text-xs leading-relaxed ${plan.highlight ? 'text-slate-300' : 'text-slate-600'}`}>
                    {plan.desc}
                  </p>
                  <ul className="mt-5 space-y-2 text-xs">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            plan.highlight ? 'text-tealbrand-400' : 'text-tealbrand-600'
                          }`}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  to={isAuthenticated ? '/billing' : '/register'}
                  className={`mt-6 w-full py-2.5 rounded-xl text-center text-xs font-semibold transition-colors ${
                    plan.highlight
                      ? 'bg-tealbrand-600 hover:bg-tealbrand-500 text-white'
                      : 'bg-slate-50 border border-slate-200 hover:bg-slate-100 text-navy-900'
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FAQ */}
      <section id="faq" className="py-16 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 text-center tracking-tight">
          Frequently Asked Questions
        </h2>
        <div className="mt-8 space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left font-semibold text-sm sm:text-base text-navy-900"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. Contact Section */}
      <section id="contact" className="py-16 bg-slate-50 border-t border-slate-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-2 gap-10 items-start">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-tealbrand-700">
              Contact
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 mt-2 tracking-tight">
              Need help setting up your team or CA workspace?
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Send an inquiry for Chartered Accountant multi-client onboarding or custom deployment guidance.
            </p>
            <div className="mt-6 rounded-2xl bg-white border border-tealbrand-200 p-4 text-xs text-tealbrand-900 leading-relaxed">
              <strong>Important Notice:</strong> MSEReady does not provide legal advice, debt collection, or official MSME Samadhaan filing.
            </div>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs"
          >
            {contactSent && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800">
                Thank you — your inquiry has been recorded.
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={contact.name}
                onChange={(e) => setContact({ ...contact, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand-500"
                placeholder="Rajesh Sharma"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email</label>
                <input
                  type="email"
                  required
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand-500"
                  placeholder="accounts@company.in"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Business Name</label>
                <input
                  type="text"
                  value={contact.company}
                  onChange={(e) => setContact({ ...contact, company: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand-500"
                  placeholder="Optional"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
              <textarea
                rows={4}
                required
                minLength={10}
                value={contact.message}
                onChange={(e) => setContact({ ...contact, message: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-tealbrand-500"
                placeholder="Tell us about your document workflow..."
              />
            </div>
            <button
              type="submit"
              disabled={submittingContact}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold text-sm disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {submittingContact ? 'Sending...' : 'Send Inquiry'}
            </button>
          </form>
        </div>
      </section>

      {/* 10. Footer */}
      <footer className="bg-navy-950 text-slate-400 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <BrandLogo size="sm" darkText={false} />
            <p className="text-xs mt-2 text-slate-400">
              Prepare the proof. Move the claim forward.
            </p>
            <p className="text-[11px] mt-2 max-w-xl text-slate-500">
              Disclaimer: MSEReady helps Indian micro and small businesses organize B2B transaction records. It provides no legal advice, makes no recovery guarantee, and has no official integration with MSME Samadhaan.
            </p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs font-medium">
            <Link to="/login" className="hover:text-white">Sign In</Link>
            <Link to="/register" className="hover:text-white">Register</Link>
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#pricing" className="hover:text-white">Pricing</a>
            <a href="#faq" className="hover:text-white">FAQ</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
