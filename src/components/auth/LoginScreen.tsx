import React, { useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Layers, ShieldCheck } from 'lucide-react';
import { signInWithGoogle } from '../../lib/firebase';
import { PremierLogo } from '../layout/Sidebar';

export function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Unable to complete authentication. Please try again.',
      );
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] flex flex-col lg:flex-row">
      {/* Left Enterprise Brand Panel */}
      <div className="lg:w-[48%] bg-[#14243A] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
        <div>
          <PremierLogo />
          <div className="mt-12 lg:mt-20 max-w-lg">
            <p className="text-xs font-medium text-blue-300 tracking-wide mb-3">
              Enterprise IT Asset &amp; Consumables Control
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              PREMIER IT STOCK MOVEMENT TRACKER
            </h1>
            <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
              Centralized real-time inventory governance across Central Office Logistics and all 22
              company branches for printer cartridges, keyboards, and optical mice.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
            <div className="p-4 rounded-xl bg-white/5 border border-white/10">
              <Building2 className="w-5 h-5 text-blue-300 mb-2.5" />
              <h3 className="text-sm font-semibold text-white">23 Active Locations</h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Central Office HQ plus Branches 1–22 with real-time per-branch stock visibility.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-white/5 border border-white/10">
              <Layers className="w-5 h-5 text-blue-300 mb-2.5" />
              <h3 className="text-sm font-semibold text-white">Atomic Stock Ledger</h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Full Stock IN, Stock OUT, and Transfer confirmation workflow with audit trails.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Role-Based Access Control
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-blue-300" />
            Real-Time Ledger Synchronization
          </span>
        </div>
      </div>

      {/* Right Sign-In Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#1E293B]">Sign in to ERP Workspace</h2>
            <p className="text-sm text-[#64748B] mt-1">
              Authenticate with your corporate Google account to access inventory operations and
              branch reports.
            </p>
          </div>

          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#DC2626]/8 border border-[#DC2626]/25 text-xs text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            onClick={handleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-5 py-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
              />
            </svg>
            <span>{loading ? 'Authenticating...' : 'Continue with Corporate Google'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-[#64748B] space-y-1.5">
            <p className="font-medium text-[#1E293B]">Authorized Enterprise Access</p>
            <p className="leading-relaxed">
              Every stock receipt, issuance, and inter-branch transfer is recorded with your verified
              identity and timestamp.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
