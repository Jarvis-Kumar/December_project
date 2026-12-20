import React, { useState, useEffect, useCallback } from 'react';
import { 
  ShieldAlert, ShieldCheck, Bug, Radio, CloudLightning, Activity, 
  Trash2, FileWarning, RefreshCw, X, Shield, Lock, Eye, KeyRound,
  Plug, Power, Plus, CheckCircle2, AlertCircle
} from 'lucide-react';
import { monitor } from '../services/security/monitoring';
import { authFetch } from '../utils/auth';

interface HardeningControlCenterProps {
  hasBottomAssistant?: boolean;
}

interface RegistryProviderItem {
  id: string;
  name: string;
  category: string;
  description: string;
  builtIn: boolean;
  enabled: boolean;
  removed: boolean;
  configured: boolean;
  integrationStatus: string;
  credentialStatus: string;
  source: string;
  supportsFallback: string[];
  maskedCredentials?: Record<string, string>;
  validationErrors?: string[];
  lastSuccessAt: string | null;
  lastError: string | null;
  lastErrorAt: string | null;
  lastLatencyMs: number | null;
  updatedAt?: string | null;
}

export const HardeningControlCenter: React.FC<HardeningControlCenterProps> = ({ hasBottomAssistant = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'headers' | 'registry' | 'sentry' | 'analytics' | 'uploads' | 'ratelimits' | 'captcha'>('headers');
  const [sentryLogs, setSentryLogs] = useState<any[]>([]);
  const [gaLogs, setGaLogs] = useState<any[]>([]);
  const [perfLogs, setPerfLogs] = useState<any[]>([]);
  const [captchaStatus, setCaptchaStatus] = useState<'pending' | 'success' | 'failed'>('pending');
  const [consoleBanner, setConsoleBanner] = useState<{ title: string; desc: string; tone: 'success' | 'info' | 'error' } | null>(null);

  const [providers, setProviders] = useState<RegistryProviderItem[]>([]);
  const [registryLoading, setRegistryLoading] = useState(false);
  const [isAdminAuthorized, setIsAdminAuthorized] = useState(false);
  const [sourcesMeta, setSourcesMeta] = useState<{ loadedKeysCount?: number; fileExists?: boolean; routedViaFalProviders?: string[] } | null>(null);
  const [testingProviderId, setTestingProviderId] = useState<string | null>(null);
  const [busyProviderId, setBusyProviderId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formId, setFormId] = useState('');
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<'ai' | 'storage' | 'payments' | 'email' | 'cache' | 'custom'>('custom');
  const [formKeyField, setFormKeyField] = useState('apiKey');
  const [formCredential, setFormCredential] = useState('');
  const [formDescription, setFormDescription] = useState('');

  const [rateLimitSim, setRateLimitSim] = useState<{ [key: string]: number }>({
    'ai': 30,
    'auth': 15,
    'storage': 20,
    'payment': 20
  });

  useEffect(() => {
    if (!isOpen) return;

    const updateLogs = () => {
      setSentryLogs([...((window as any)._sentry_errors || [])]);
      setGaLogs([...((window as any)._ga_events || [])]);
      setPerfLogs([...((window as any)._perf_metrics || [])]);
    };

    updateLogs();
    const interval = setInterval(updateLogs, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  const showToast = useCallback((title: string, desc: string, tone: 'success' | 'info' | 'error') => {
    setConsoleBanner({ title, desc, tone });
  }, []);

  const fetchApiRegistry = useCallback(async () => {
    setRegistryLoading(true);
    try {
      const publicRes = await fetch('/api/integrations/status');
      const publicData = publicRes.ok ? await publicRes.json() : null;
      if (publicData) {
        setSourcesMeta({
          loadedKeysCount: publicData.loadedKeysCount,
          fileExists: publicData.apiSourcesLoaded,
        });
      }

      const adminRes = await authFetch('/api/admin/api-registry').catch(() => null);
      if (adminRes && adminRes.ok) {
        const adminData = await adminRes.json();
        setIsAdminAuthorized(true);
        setProviders(Array.isArray(adminData.providers) ? adminData.providers : []);
        if (adminData.apiSourcesMetadata) {
          setSourcesMeta(adminData.apiSourcesMetadata);
        }
      } else {
        setIsAdminAuthorized(false);
        setProviders(Array.isArray(publicData?.providers) ? publicData.providers : []);
      }
    } catch (e: any) {
      showToast('Registry Error', e?.message || 'Unable to inspect API provider status.', 'error');
    } finally {
      setRegistryLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isOpen && activeTab === 'registry') {
      fetchApiRegistry();
    }
  }, [isOpen, activeTab, fetchApiRegistry]);

  const handleToggleProvider = async (provider: RegistryProviderItem) => {
    setBusyProviderId(provider.id);
    try {
      const res = await authFetch(`/api/admin/api-registry/${encodeURIComponent(provider.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !provider.enabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Update failed');
      showToast(
        `${provider.name} ${!provider.enabled ? 'Enabled' : 'Disabled'}`,
        !provider.enabled ? 'Provider routing is now active.' : 'Provider disabled cleanly without modifying API_SOURCES.txt.',
        'info'
      );
      await fetchApiRegistry();
    } catch (e: any) {
      showToast('Toggle Failed', e?.message || 'Admin authorization required.', 'error');
    } finally {
      setBusyProviderId(null);
    }
  };

  const handleTestProvider = async (providerId: string) => {
    setTestingProviderId(providerId);
    try {
      const res = await authFetch(`/api/admin/api-registry/${encodeURIComponent(providerId)}/test`, {
        method: 'POST',
      });
      const data = await res.json();
      showToast(
        data.success ? `Verified: ${providerId}` : `Check Failed: ${providerId}`,
        data.message || (data.success ? 'Live connection passed.' : 'Provider verification failed.'),
        data.success ? 'success' : 'error'
      );
      await fetchApiRegistry();
    } catch (e: any) {
      showToast('Test Error', e?.message || 'Connection test failed.', 'error');
    } finally {
      setTestingProviderId(null);
    }
  };

  const handleRemoveProvider = async (provider: RegistryProviderItem) => {
    setBusyProviderId(provider.id);
    try {
      const res = await authFetch(`/api/admin/api-registry/${encodeURIComponent(provider.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Remove failed');
      showToast(
        `Removed: ${provider.name}`,
        provider.builtIn
          ? 'Runtime override cleared & provider disabled (API_SOURCES.txt remains untouched).'
          : 'Custom provider deleted from encrypted registry.',
        'info'
      );
      await fetchApiRegistry();
    } catch (e: any) {
      showToast('Remove Failed', e?.message || 'Unable to remove provider.', 'error');
    } finally {
      setBusyProviderId(null);
    }
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formId.trim()) {
      showToast('Validation', 'Provider ID is required (e.g. stripe, fal, custom_llm).', 'error');
      return;
    }
    setBusyProviderId(formId.trim());
    try {
      const credentials = formCredential.trim() ? { [formKeyField.trim() || 'apiKey']: formCredential.trim() } : undefined;
      const res = await authFetch('/api/admin/api-registry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: formId.trim(),
          name: formName.trim() || undefined,
          category: formCategory,
          description: formDescription.trim() || undefined,
          enabled: true,
          credentials,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to save provider');
      showToast('Provider Saved', `Encrypted configuration stored for "${data.provider?.name || formId}".`, 'success');
      setFormId('');
      setFormName('');
      setFormCredential('');
      setFormDescription('');
      setShowAddForm(false);
      await fetchApiRegistry();
    } catch (err: any) {
      showToast('Save Failed', err?.message || 'Failed to save provider.', 'error');
    } finally {
      setBusyProviderId(null);
    }
  };

  const runLiveDiagnostics = async () => {
    const t0 = performance.now();
    try {
      const res = await fetch('/api/integrations/status');
      const durationMs = Math.round(performance.now() - t0);
      const data = await res.json();
      monitor.measurePerformance('/api/integrations/status', durationMs);
      monitor.trackEvent('live_diagnostics_checked', { durationMs, apiSourcesLoaded: Boolean(data?.apiSourcesLoaded) });
      setRateLimitSim((prev) => ({ ...prev }));
      showToast('Live Diagnostics', `Checked /api/integrations/status in ${durationMs}ms.`, 'success');
    } catch (e: any) {
      monitor.captureException(e, { triggerPath: 'HardeningControlCenter > runLiveDiagnostics' });
      showToast('Diagnostics Error', e?.message || 'Failed to probe server endpoints.', 'error');
    }
  };

  const pingLiveRateLimits = async (key: string) => {
    const t0 = performance.now();
    try {
      const res = await fetch('/api/redis/ping');
      const remainingHeader = Number(res.headers.get('X-RateLimit-Remaining'));
      const ms = Math.round(performance.now() - t0);
      monitor.measurePerformance(`/api/redis/ping (${key})`, ms);
      if (Number.isFinite(remainingHeader)) {
        setRateLimitSim((prev) => ({ ...prev, [key]: remainingHeader }));
      }
    } catch (e: any) {
      showToast('Endpoint Error', e?.message || 'Network check failed.', 'error');
    }
  };

  const checkLiveCaptchaConfig = async () => {
    try {
      const res = await fetch('/health');
      setCaptchaStatus(res.ok ? 'success' : 'failed');
      monitor.trackEvent('captcha_health_checked', { ok: res.ok });
    } catch {
      setCaptchaStatus('failed');
    }
  };

  const clearCapturedLogs = () => {
    (window as any)._sentry_errors = [];
    (window as any)._ga_events = [];
    (window as any)._perf_metrics = [];
    setSentryLogs([]);
    setGaLogs([]);
    setPerfLogs([]);
    showToast('Audit Console Wiped', 'Active local sessions storage log vectors cleared.', 'info');
  };

  const securityPolicies = [
    { name: 'Content-Security-Policy', value: 'default-src \'self\'; script-src \'self\' https://www.googletagmanager.com https://checkout.razorpay.com; frame-src \'self\' https://api.razorpay.com https://checkout.razorpay.com;', status: 'ARMED' },
    { name: 'X-Frame-Options', value: 'SAMEORIGIN (strict iframe hijacking prevention)', status: 'ARMED' },
    { name: 'X-Content-Type-Options', value: 'nosniff (mime-type sniffing block)', status: 'ARMED' },
    { name: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload (HSTS Forced TLS)', status: 'ARMED' },
    { name: 'Referrer-Policy', value: 'strict-origin-when-cross-origin', status: 'ARMED' },
    { name: 'X-XSS-Protection', value: '1; mode=block', status: 'ARMED' },
  ];

  const forbiddenExtensions = ['.exe', '.bat', '.cmd', '.sh', '.msi', '.vbs', '.js', '.jar', '.vbe', '.wsf', '.paf'];
  const uploadBands = [
    { plan: 'Free', limit: '25 MB' },
    { plan: 'Pro', limit: '100 MB' },
    { plan: 'Creator', limit: '250 MB' },
    { plan: 'Business', limit: '5 GB' },
  ];

  return (
    <>
      {/* Floating Launcher Trigger Badge */}
      <button
        onClick={() => setIsOpen(true)}
        className={`fixed right-6 z-[100] group flex items-center justify-center p-3.5 bg-gradient-to-r from-red-600 to-fuchsia-600 text-white rounded-full shadow-[0_0_25px_rgba(239,68,68,0.5)] hover:shadow-[0_0_35px_rgba(239,68,68,0.7)] hover:scale-110 active:scale-95 transition-all cursor-pointer border border-white/10 ${
          hasBottomAssistant ? 'bottom-20' : 'bottom-6'
        }`}
        title="Open Pre-Launch Shield Console"
      >
        <Shield size={22} className="text-white animate-pulse" />
        <span className="max-w-0 overflow-hidden group-hover:max-w-xs group-hover:ml-2.5 text-[10px] font-black uppercase tracking-widest transition-all duration-300">
          Shield Console
        </span>
      </button>

      {/* Main Console Modal Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-[200] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative bg-[#0b0c10] border border-white/10 rounded-2xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-[0_0_60px_rgba(0,0,0,0.9)] overflow-hidden font-mono text-xs text-gray-300">
            
            {/* Header section with telemetry pulse */}
            <div className="flex items-center justify-between p-5 bg-[#12131a] border-b border-white/5 relative">
              <div className="absolute top-0 left-0 w-full h-[1.5px] bg-gradient-to-r from-amber-500 via-red-500 to-fuchsia-500" />
              <div className="flex items-center gap-3">
                <div className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                </div>
                <div>
                  <h3 className="text-sm font-black text-white tracking-widest uppercase flex items-center gap-1.5">
                    <ShieldCheck size={16} className="text-amber-400" /> Pre-Launch Hardening Audit Control Node
                  </h3>
                  <p className="text-[9.5px] text-slate-500 uppercase tracking-wider">Enterprise Reliability • Active Threat Defenses</p>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="p-1.5 bg-white/5 hover:bg-red-500/10 rounded-lg hover:text-red-400 transition-all cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Sub-navigation tabs */}
            <div className="flex bg-[#0f1017] border-b border-white/5 overflow-x-auto select-none">
              {[
                { id: 'headers', label: 'CSP Headers', icon: Lock },
                { id: 'registry', label: 'API Registry', icon: KeyRound },
                { id: 'sentry', label: 'Sentry Captures', icon: Bug },
                { id: 'analytics', label: 'Telemetry Events', icon: Radio },
                { id: 'uploads', label: 'File Policies', icon: FileWarning },
                { id: 'ratelimits', label: 'Rate-Limit Simulator', icon: CloudLightning },
                { id: 'captcha', label: 'CAPTCHA Toggles', icon: Eye },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-5 py-3.5 border-b-2 flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10px] transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === tab.id 
                      ? 'border-amber-400 text-amber-300 bg-white/5' 
                      : 'border-transparent text-slate-400 hover:text-white hover:bg-white/[0.02]'
                  }`}
                >
                  <tab.icon size={12} />
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab content screens */}
            <div className="flex-grow p-6 overflow-y-auto space-y-6">

              {consoleBanner && (
                <div
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                    consoleBanner.tone === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : consoleBanner.tone === 'error'
                        ? 'bg-red-500/10 border-red-500/30 text-red-300'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  }`}
                >
                  <div>
                    <span className="font-black uppercase tracking-wider block text-[10px]">{consoleBanner.title}</span>
                    <span className="text-[10.5px] opacity-90">{consoleBanner.desc}</span>
                  </div>
                  <button
                    onClick={() => setConsoleBanner(null)}
                    className="p-1 hover:bg-white/10 rounded cursor-pointer"
                    aria-label="Dismiss banner"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
              
              {activeTab === 'headers' && (
                <div className="space-y-5 animate-fade-in">
                  <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-1.5">
                    <h4 className="font-black text-amber-300 uppercase tracking-wider flex items-center gap-2">
                      <Shield size={14} /> Global Security Headers Verification
                    </h4>
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      Express custom middleware injects secure, compliant transport layers blocking visual hijacking, framing, and clickjacking attacks in standard iframe sandboxes.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {securityPolicies.map((p, i) => (
                      <div key={i} className="p-3 bg-white/[0.03] border border-white/5 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-2 hover:border-amber-400/20 transition-all">
                        <div className="space-y-1">
                          <span className="text-[10.5px] font-black text-white">{p.name}</span>
                          <p className="text-[10px] text-slate-400 font-mono select-all break-all">{p.value}</p>
                        </div>
                        <span className="self-start md:self-center bg-emerald-500/10 text-emerald-400 text-[9px] font-bold px-2.5 py-1 rounded border border-emerald-500/25 tracking-widest uppercase">
                          {p.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'registry' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="font-black text-amber-300 uppercase tracking-wider flex items-center gap-2">
                        <KeyRound size={14} /> Centralized API Key Registry & Protection Layer
                      </h4>
                      <p className="text-[10px] text-slate-400">
                        Read-only loader ({sourcesMeta?.loadedKeysCount ?? 0} keys from protected API_SOURCES) + AES-256-GCM encrypted runtime management. Full secrets never leave the server.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={fetchApiRegistry}
                        disabled={registryLoading}
                        className="px-3 py-2 bg-white/5 hover:bg-white/10 text-slate-200 rounded-lg font-bold border border-white/10 transition-all uppercase tracking-wider text-[9.5px] cursor-pointer flex items-center gap-1.5"
                      >
                        <RefreshCw size={11} className={registryLoading ? 'animate-spin' : ''} /> Refresh
                      </button>
                      {isAdminAuthorized && (
                        <button
                          onClick={() => setShowAddForm((v) => !v)}
                          className="px-3.5 py-2 bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-black rounded-lg font-bold border border-amber-500/30 transition-all uppercase tracking-wider text-[9.5px] cursor-pointer flex items-center gap-1.5"
                        >
                          <Plus size={12} /> {showAddForm ? 'Close Form' : 'Add / Update Key'}
                        </button>
                      )}
                    </div>
                  </div>

                  {!isAdminAuthorized && (
                    <div className="p-3 bg-white/[0.03] border border-white/10 rounded-xl text-[10px] text-slate-400 flex items-center gap-2">
                      <Lock size={13} className="text-amber-400 shrink-0" />
                      <span>
                        Showing safe public provider status. Sign in with an administrator account to view masked key previews, test live connections, or add/disable runtime keys.
                      </span>
                    </div>
                  )}

                  {showAddForm && isAdminAuthorized && (
                    <form onSubmit={handleSaveProvider} className="p-4 bg-[#141620] border border-amber-500/25 rounded-xl space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[9px] text-slate-400 uppercase mb-1">Provider ID *</label>
                          <input
                            type="text"
                            value={formId}
                            onChange={(e) => setFormId(e.target.value)}
                            placeholder="e.g. fal, stripe, custom_ai"
                            className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-white text-[11px] focus:outline-none focus:border-amber-400"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] text-slate-400 uppercase mb-1">Display Name</label>
                          <input
                            type="text"
                            value={formName}
                            onChange={(e) => setFormName(e.target.value)}
                            placeholder="e.g. Anthropic / Stripe"
                            className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-white text-[11px] focus:outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] text-slate-400 uppercase mb-1">Category</label>
                          <select
                            value={formCategory}
                            onChange={(e) => setFormCategory(e.target.value as any)}
                            className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-white text-[11px] focus:outline-none focus:border-amber-400"
                          >
                            <option value="ai">AI</option>
                            <option value="storage">Storage</option>
                            <option value="payments">Payments</option>
                            <option value="email">Email</option>
                            <option value="cache">Cache</option>
                            <option value="custom">Custom</option>
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[9px] text-slate-400 uppercase mb-1">Credential Field Name</label>
                          <input
                            type="text"
                            value={formKeyField}
                            onChange={(e) => setFormKeyField(e.target.value)}
                            placeholder="apiKey, apiToken, keySecret..."
                            className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-white text-[11px] focus:outline-none focus:border-amber-400"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-[9px] text-slate-400 uppercase mb-1">Secret / Key Value (AES-256-GCM Encrypted)</label>
                          <input
                            type="password"
                            value={formCredential}
                            onChange={(e) => setFormCredential(e.target.value)}
                            placeholder="Enter new credential (saved encrypted in runtime vault)"
                            autoComplete="off"
                            className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-white text-[11px] focus:outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[9px] text-slate-400 uppercase mb-1">Description</label>
                        <input
                          type="text"
                          value={formDescription}
                          onChange={(e) => setFormDescription(e.target.value)}
                          placeholder="Optional provider role description"
                          className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-white text-[11px] focus:outline-none focus:border-amber-400"
                        />
                      </div>
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setShowAddForm(false)}
                          className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-lg text-[10px] font-bold uppercase cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={Boolean(busyProviderId)}
                          className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-black rounded-lg text-[10px] font-black uppercase cursor-pointer"
                        >
                          Save Encrypted Provider
                        </button>
                      </div>
                    </form>
                  )}

                  {registryLoading && providers.length === 0 ? (
                    <div className="p-10 border border-dashed border-white/10 rounded-xl text-center text-slate-400 uppercase tracking-widest text-[10px]">
                      Loading centralized API registry...
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {providers.map((p) => {
                        const statusColor =
                          p.integrationStatus === 'connected' || p.integrationStatus === 'configured'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : p.integrationStatus === 'disabled'
                              ? 'bg-slate-700/30 text-slate-400 border-slate-600/40'
                              : p.integrationStatus === 'degraded'
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                : 'bg-red-500/15 text-red-300 border-red-500/30';

                        return (
                          <div key={p.id} className="p-3.5 bg-white/[0.025] border border-white/10 rounded-xl space-y-2.5 hover:border-amber-400/25 transition-all">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11.5px] font-black text-white">{p.name}</span>
                                  <span className="text-[8.5px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-slate-400 uppercase">
                                    {p.category}
                                  </span>
                                  <span className={`text-[8.5px] px-2 py-0.5 rounded border font-bold uppercase ${statusColor}`}>
                                    {p.integrationStatus}
                                  </span>
                                  <span className="text-[8.5px] px-2 py-0.5 rounded bg-black/40 border border-white/10 text-slate-300 uppercase">
                                    cred: {p.credentialStatus}
                                  </span>
                                  <span className="text-[8.5px] text-slate-500 uppercase">
                                    src: {p.source}
                                  </span>
                                </div>
                                <p className="text-[9.5px] text-slate-400 mt-1">{p.description}</p>
                              </div>

                              {isAdminAuthorized && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    onClick={() => handleTestProvider(p.id)}
                                    disabled={testingProviderId === p.id || !p.enabled}
                                    className="px-2.5 py-1 bg-cyan-500/10 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 rounded text-[9px] font-bold uppercase flex items-center gap-1 cursor-pointer disabled:opacity-40"
                                    title="Run live provider connection check"
                                  >
                                    <Plug size={10} /> {testingProviderId === p.id ? 'Testing...' : 'Test'}
                                  </button>
                                  <button
                                    onClick={() => handleToggleProvider(p)}
                                    disabled={busyProviderId === p.id}
                                    className={`px-2.5 py-1 rounded border text-[9px] font-bold uppercase flex items-center gap-1 cursor-pointer ${
                                      p.enabled
                                        ? 'bg-emerald-500/10 hover:bg-amber-500/20 text-emerald-300 border-emerald-500/30'
                                        : 'bg-white/5 hover:bg-emerald-500/20 text-slate-400 border-white/15'
                                    }`}
                                  >
                                    <Power size={10} /> {p.enabled ? 'Enabled' : 'Disabled'}
                                  </button>
                                  <button
                                    onClick={() => {
                                      setFormId(p.id);
                                      setFormName(p.name);
                                      setFormCategory((p.category as any) || 'custom');
                                      setFormDescription(p.description);
                                      setShowAddForm(true);
                                    }}
                                    className="px-2.5 py-1 bg-white/5 hover:bg-white/15 text-slate-300 border border-white/10 rounded text-[9px] font-bold uppercase cursor-pointer"
                                  >
                                    Update
                                  </button>
                                  <button
                                    onClick={() => handleRemoveProvider(p)}
                                    disabled={busyProviderId === p.id}
                                    className="p-1.5 bg-red-500/10 hover:bg-red-500/25 text-red-400 border border-red-500/25 rounded cursor-pointer"
                                    title={p.builtIn ? 'Clear override & disable provider' : 'Delete custom provider'}
                                  >
                                    <Trash2 size={10} />
                                  </button>
                                </div>
                              )}
                            </div>

                            {p.maskedCredentials && Object.keys(p.maskedCredentials).length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-1 border-t border-white/5">
                                {Object.entries(p.maskedCredentials).map(([fieldKey, maskedVal]) => (
                                  <span key={fieldKey} className="text-[9px] bg-black/50 border border-white/10 px-2 py-0.5 rounded text-slate-300 font-mono">
                                    <span className="text-slate-500">{fieldKey}:</span> {maskedVal || '—'}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] text-slate-500">
                              <span className="flex items-center gap-1">
                                {p.lastSuccessAt ? (
                                  <>
                                    <CheckCircle2 size={10} className="text-emerald-400" />
                                    Last OK: {new Date(p.lastSuccessAt).toLocaleString()}
                                    {p.lastLatencyMs !== null ? ` (${p.lastLatencyMs}ms)` : ''}
                                  </>
                                ) : (
                                  <span>No live test logged yet</span>
                                )}
                              </span>
                              {p.lastError && (
                                <span className="flex items-center gap-1 text-red-400 truncate max-w-[420px]" title={p.lastError}>
                                  <AlertCircle size={10} /> {p.lastError}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'sentry' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="font-black text-red-400 uppercase tracking-wider flex items-center gap-2">
                        <Bug size={14} /> Sentry Integrated Exception Logs
                      </h4>
                      <p className="text-[10px] text-slate-400">Captured runtime errors and promise exceptions are reported instantly.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={runLiveDiagnostics}
                        className="px-4 py-2 bg-red-600/15 text-red-300 hover:bg-red-600 hover:text-white rounded-lg font-bold border border-red-500/30 transition-all uppercase tracking-wider text-[9.5px] cursor-pointer"
                      >
                        Run Live Endpoint Probe
                      </button>
                      <button
                        onClick={clearCapturedLogs}
                        className="p-2 bg-white/5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
                        title="Clear Local Log Arrays"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {sentryLogs.length === 0 ? (
                    <div className="p-10 border border-dashed border-white/5 rounded-xl text-center flex flex-col items-center justify-center gap-2.5">
                      <ShieldCheck size={28} className="text-emerald-500/50" />
                      <p className="text-[10.5px] font-bold text-slate-500 uppercase tracking-widest">No exceptions captured yet in active workspace</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[350px] overflow-y-auto">
                      {sentryLogs.map((log, index) => (
                        <div key={index} className="p-3.5 bg-red-950/10 border border-red-500/15 rounded-xl space-y-2">
                          <div className="flex justify-between text-[10px] pb-1 border-b border-red-500/10">
                            <span className="font-black text-red-400">{log.name || 'Error'}</span>
                            <span className="text-slate-500 text-[9px]">{log.timestamp}</span>
                          </div>
                          <span className="text-white font-bold leading-normal block">{log.message}</span>
                          {log.stack && (
                            <pre className="p-2 bg-black/40 rounded text-[9.5px] text-slate-400 overflow-x-auto whitespace-pre font-mono max-h-[100px]">
                              {log.stack}
                            </pre>
                          )}
                          <div className="text-[9px] text-slate-500">
                            DSN Node: <span className="text-[8px] text-amber-500">{log.sentryDsn}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'analytics' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="font-black text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                        <Radio size={14} /> Telemetry & Google Analytics Stream
                      </h4>
                      <p className="text-[10px] text-slate-400">Live operational events dispatched from the front-end user actions.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={runLiveDiagnostics}
                        className="px-3.5 py-2 bg-[#8DB8CC]/15 text-[#8DB8CC] hover:bg-[#8DB8CC] hover:text-[#050709] rounded-lg font-bold border border-[#8DB8CC]/30 transition-all uppercase tracking-wider text-[9.5px] cursor-pointer flex items-center gap-1 shadow-sm"
                      >
                        <Activity size={10} className="text-[#8DB8CC]" /> Measure Live Latency
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Event Pipeline Column */}
                    <div className="space-y-3">
                      <span className="text-[9px] font-black uppercase tracking-widest text-[#8DB8CC] flex items-center gap-1.5">
                        <Radio size={10} className="animate-pulse" /> Active Event Pipeline ({gaLogs.length})
                      </span>
                      {gaLogs.length === 0 ? (
                        <div className="p-6 border border-dashed border-white/5 rounded-xl text-center text-slate-500 uppercase tracking-wider text-[9.5px]">
                          Waiting for event dispatches...
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[250px] overflow-y-auto">
                          {gaLogs.map((evt, i) => (
                            <div key={i} className="p-3 bg-white/[0.02] border border-white/5 rounded-xl space-y-1 hover:bg-white/[0.04]">
                              <div className="flex justify-between items-center text-[9px]">
                                <span className="font-bold text-slate-400">gtag_event</span>
                                <span className="text-slate-500 text-[8px]">{evt.timestamp}</span>
                              </div>
                              <span className="font-black text-[#8DB8CC] block">{evt.eventName}</span>
                              <pre className="text-[8.5px] text-slate-500 font-mono whitespace-pre-wrap leading-tight">{JSON.stringify(evt.params, null, 2)}</pre>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Performance Latency Trackers */}
                    <div className="space-y-3">
                      <span className="text-[9px] font-black uppercase tracking-widest text-[#AFC3CF] flex items-center gap-1.5">
                        <Activity size={10} className="text-[#8DB8CC]" /> API Performance Metrics ({perfLogs.length})
                      </span>
                      {perfLogs.length === 0 ? (
                        <div className="p-6 border border-dashed border-white/5 rounded-xl text-center text-slate-500 uppercase tracking-wider text-[9.5px]">
                          No latency measurements logged...
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[250px] overflow-y-auto">
                          {perfLogs.map((p, i) => (
                            <div key={i} className="p-3 bg-white/[0.02] border border-white/5 rounded-xl space-y-1.5">
                              <div className="flex justify-between text-[9px] leading-tight text-slate-400">
                                <span className="truncate max-w-[200px] text-slate-300 font-mono block">{p.label}</span>
                                <span className="text-[#8DB8CC] font-bold">{p.durationMs}ms</span>
                              </div>
                              <div className="w-full bg-slate-800/50 h-1.5 rounded-full overflow-hidden">
                                <div 
                                  className={`h-full rounded-full ${p.durationMs > 350 ? 'bg-red-500' : p.durationMs > 200 ? 'bg-amber-500' : 'bg-emerald-500'}`} 
                                  style={{ width: `${Math.min(100, (p.durationMs / 500) * 100)}%` }} 
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'uploads' && (
                <div className="space-y-5">
                  <div className="p-4 bg-fuchsia-500/5 border border-fuchsia-500/20 rounded-xl space-y-1.5">
                    <h4 className="font-black text-fuchsia-300 uppercase tracking-wider flex items-center gap-2">
                      <FileWarning size={14} /> File Extension & Plan Size Hardening
                    </h4>
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      Uploads undergo verification. Executable variants, reverse traversals (`../`), and files exceeding plan size thresholds are instantly blocked and rejected by the server boundary.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Extension Block panel */}
                    <div className="p-4 bg-white/[0.02] border border-white/5 rounded-xl space-y-3">
                      <span className="text-[9.5px] font-black uppercase tracking-widest text-slate-400 block pb-1 border-b border-white/5">
                        Executable Extensions Blocked (400 Bad Request)
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {forbiddenExtensions.map((ext, idx) => (
                          <span key={idx} className="bg-red-500/10 text-red-400 text-[10px] font-bold font-mono px-2 py-1 rounded border border-red-500/20 uppercase">
                            {ext}
                          </span>
                        ))}
                      </div>
                      <p className="text-[9px] text-slate-500 italic leading-snug pt-1">
                        * Verification: The backend checks files both by parameter extension suffix AND MIME signatures.
                      </p>
                    </div>

                    {/* Plan upload limits */}
                    <div className="p-4 bg-white/[0.02] border border-white/5 rounded-xl space-y-3">
                      <span className="text-[9.5px] font-black uppercase tracking-widest text-slate-400 block pb-1 border-b border-white/5">
                        Plan upload size limits
                      </span>
                      <div className="space-y-2">
                        {uploadBands.map((band, idx) => (
                          <div key={idx} className="flex justify-between items-center text-[10px] p-1.5 bg-black/40 rounded border border-white/5">
                            <span className="font-bold text-white uppercase">{band.plan} Plan</span>
                            <span className="font-bold text-amber-300 font-mono uppercase">{band.limit} max</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'ratelimits' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="font-black text-amber-400 uppercase tracking-wider flex items-center gap-2">
                        <CloudLightning size={14} /> Server-Side Rate Limiting Sandbox
                      </h4>
                      <p className="text-[10px] text-slate-400">Simulate rapid API traffic across specific subpaths. Limits refresh automatically each minute.</p>
                    </div>
                    <button
                      onClick={() => pingLiveRateLimits('ai')}
                      className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold border border-white/10 transition-all uppercase tracking-wider text-[9.5px] cursor-pointer flex items-center gap-1.5"
                    >
                      <RefreshCw size={11} /> Check Server Counters
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { key: 'ai', route: '/api/ai/*', desc: 'Model generation rates limit', limit: 30 },
                      { key: 'auth', route: '/api/mobile/*', desc: 'Login, registration & token credentials', limit: 15 },
                      { key: 'storage', route: '/api/storage/*', desc: 'Storage uploads and files cataloging ops', limit: 20 },
                      { key: 'payment', route: '/api/paypal/*', desc: 'Payment checkouts & order checks', limit: 20 },
                    ].map(lim => {
                      const rem = rateLimitSim[lim.key] ?? lim.limit;
                      const ratio = (rem / lim.limit) * 100;
                      return (
                        <div key={lim.key} className="p-4 bg-white/[0.02] border border-white/5 rounded-xl space-y-3 hover:border-amber-400/20 transition-all">
                          <div className="flex justify-between items-center">
                            <div>
                              <span className="font-black text-[10.5px] text-white block font-mono">{lim.route}</span>
                              <p className="text-[9.5px] text-slate-500 uppercase">{lim.desc}</p>
                            </div>
                            <span className={`text-[10.5px] font-black font-mono ${rem === 0 ? 'text-red-500 animate-pulse' : 'text-amber-400'}`}>
                              {rem}/{lim.limit}
                            </span>
                          </div>

                          <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-white/5">
                            <div 
                              className={`h-full rounded-full transition-all duration-300 ${rem === 0 ? 'bg-red-500' : ratio < 35 ? 'bg-rose-500 animate-pulse' : ratio < 70 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                              style={{ width: `${ratio}%` }}
                            />
                          </div>

                          <div className="flex justify-between items-center gap-2">
                            <span className="text-[8px] text-slate-500 uppercase tracking-wider font-bold">INTERVAL: 60 SECS</span>
                            <button
                              onClick={() => pingLiveRateLimits(lim.key)}
                              className="px-2.5 py-1 bg-white/5 hover:bg-amber-400/10 hover:text-amber-300 rounded font-bold font-mono text-[9px] border border-white/5 transition-all text-slate-400 cursor-pointer"
                            >
                              Probe /api/redis/ping
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === 'captcha' && (
                <div className="space-y-5">
                  <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-1.5">
                    <h4 className="font-black text-amber-300 uppercase tracking-wider flex items-center gap-2">
                      <Eye size={14} /> Cloudflare Turnstile Server Verification
                    </h4>
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      Protects entrypoints (Registration, Login, OTP, Password Reset) via server-side Turnstile token validation.
                    </p>
                  </div>

                  <div className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl flex flex-col items-center justify-center space-y-5 max-w-md mx-auto text-center">
                    <div className="w-full bg-[#16171e] border border-white/10 rounded-xl p-4 flex items-center justify-between shadow-lg">
                      <div className="flex items-center gap-3">
                        {captchaStatus === 'success' ? (
                          <div className="w-7 h-7 bg-emerald-500/15 rounded-full flex items-center justify-center border border-emerald-500/30">
                            <ShieldCheck size={14} className="text-emerald-400" />
                          </div>
                        ) : captchaStatus === 'failed' ? (
                          <div className="w-7 h-7 bg-red-500/15 rounded-full flex items-center justify-center border border-red-500/30">
                            <ShieldAlert size={14} className="text-red-400" />
                          </div>
                        ) : (
                          <div className="w-7 h-7 bg-amber-500/15 rounded-full flex items-center justify-center border border-amber-500/30">
                            <RefreshCw size={13} className="text-amber-400" />
                          </div>
                        )}
                        <div className="text-left font-sans select-none">
                          <span className="text-[10.5px] font-bold text-white block">Cloudflare Turnstile Gate</span>
                          <span className="text-[8.5px] text-slate-500 font-mono tracking-wide uppercase">Live /health endpoint check</span>
                        </div>
                      </div>

                      <button 
                        onClick={checkLiveCaptchaConfig}
                        className="px-3 py-1 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500 hover:text-white rounded text-[9.5px] font-bold transition-all border border-emerald-500/30 cursor-pointer"
                      >
                        Check Server Health
                      </button>
                    </div>

                    <div className="space-y-1">
                      <span className="text-slate-500 text-[9px] uppercase tracking-wider block font-bold">CURRENT SERVER GATEWAY STATUS</span>
                      <p className={`text-[10px] font-black uppercase tracking-widest ${
                        captchaStatus === 'success' ? 'text-emerald-400' : captchaStatus === 'failed' ? 'text-red-400' : 'text-amber-400'
                      }`}>
                        {captchaStatus === 'success' ? 'SERVER_HEALTH_OK' : captchaStatus === 'failed' ? 'SERVER_UNREACHABLE' : 'READY_TO_CHECK'}
                      </p>
                    </div>

                    <div className="w-full pt-3 border-t border-white/5 text-left space-y-1 text-slate-500 text-[9px] leading-relaxed">
                      <span>• Configure <code className="font-mono text-amber-500 text-[8px] bg-black/40 px-1 py-0.5 rounded">TURNSTILE_SECRET_KEY</code> in environment variables to enforce live bot checks.</span>
                      <span className="block">• Handled by: Server verification via POST body captchaToken checks.</span>
                    </div>

                  </div>
                </div>
              )}

            </div>

            {/* Footer console controller block */}
            <div className="p-4 bg-[#12131a] border-t border-white/5 flex flex-wrap items-center justify-between gap-4">
              <span className="text-slate-500 text-[9px] leading-none uppercase tracking-wider font-bold">
                ALGOEDIT HARDENING MONITOR • GTM-5662BVFP
              </span>
              <button 
                onClick={() => setIsOpen(false)}
                className="px-5 py-2.5 bg-white text-black font-black uppercase tracking-widest rounded-xl hover:bg-slate-200 transition-all text-[9.5px] shadow-lg hover:scale-105 active:scale-95 cursor-pointer"
              >
                CLOSE CONSOLE
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
};
