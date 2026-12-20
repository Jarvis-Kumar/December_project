
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
    User as UserIcon, 
    Settings, 
    Shield, 
    Bell, 
    Palette, 
    CreditCard, 
    Mail, 
    Lock, 
    Save, 
    Loader2, 
    ChevronRight,
    Camera,
    Plus,
    X,
    Eye,
    EyeOff,
    CheckCircle2,
    Monitor,
    Cloud,
    Smartphone
} from 'lucide-react';
import { User } from '../types';
import { auth } from '../services/firebase';
import {
    updateProfile,
    sendEmailVerification,
    sendPasswordResetEmail,
    signOut as firebaseSignOut,
} from 'firebase/auth';
import { authFetch } from '../utils/auth';
import { fileToDataUrl } from '../utils/fileUtils';

interface AccountSettingsProps {
    user: User | null;
    onUpdateUser: (updates: Partial<User>) => Promise<void>;
    onNavigate: (page: any) => void;
}

type SettingsSection = 'profile' | 'security' | 'preferences' | 'notifications' | 'billing' | 'sessions';

const AccountSettingsPage: React.FC<AccountSettingsProps> = ({ user, onUpdateUser, onNavigate }) => {
    const [activeSection, setActiveSection] = useState<SettingsSection>('profile');
    const [formData, setFormData] = useState<Partial<User>>(user ? { ...user } : {});
    const [isSaving, setIsSaving] = useState(false);
    const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
    const [showPassword, setShowPassword] = useState(false);
    const [resetRequestState, setResetRequestState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
    const [resetRequestFeedback, setResetRequestFeedback] = useState('');

    // Real Email Preferences & Payment History from Backend
    const [emailPrefs, setEmailPrefs] = useState({
        loginAlerts: true,
        lowCreditAlerts: true,
        productUpdates: true,
        marketingEmails: false,
    });
    const [prefsLoading, setPrefsLoading] = useState(false);
    const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [deletingAccount, setDeletingAccount] = useState(false);
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [avatarFeedback, setAvatarFeedback] = useState<string>('');
    const [sessionFeedback, setSessionFeedback] = useState<string>('');
    const [verificationFeedback, setVerificationFeedback] = useState<string>('');

    useEffect(() => {
        if (user) {
            setFormData({ ...user });
        }
    }, [user]);

    useEffect(() => {
        if (!user?.uid) return;
        setPrefsLoading(true);
        authFetch('/api/auth/preferences')
            .then(async (res) => {
                if (res.ok) {
                    const data = await res.json();
                    if (data?.preferences) {
                        const p = data.preferences;
                        setEmailPrefs((prev) => ({
                            ...prev,
                            loginAlerts: p.loginAlerts ?? prev.loginAlerts,
                            lowCreditAlerts: p.lowCreditAlerts ?? p.creditAlerts ?? prev.lowCreditAlerts,
                            productUpdates: p.productUpdates ?? prev.productUpdates,
                            marketingEmails: p.marketingEmails ?? p.marketing ?? prev.marketingEmails,
                        }));
                    }
                }
            })
            .catch(() => {})
            .finally(() => setPrefsLoading(false));

        setHistoryLoading(true);
        authFetch(`/api/payments/history?userId=${encodeURIComponent(user.uid)}`)
            .then(async (res) => {
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data?.payments)) {
                        setPaymentHistory(data.payments);
                    }
                }
            })
            .catch(() => {})
            .finally(() => setHistoryLoading(false));
    }, [user?.uid]);

    if (!user) {
        return (
            <div className="h-[60vh] flex flex-col items-center justify-center space-y-6 text-center">
                <div className="w-20 h-20 rounded-3xl bg-white/5 flex items-center justify-center text-slate-700 animate-pulse">
                    <Shield size={40} />
                </div>
                <div className="space-y-2">
                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest">Neural Authorization Required</h3>
                    <p className="text-[10px] text-slate-600 font-bold uppercase tracking-[0.2em]">Authentication is mandatory for configuration access</p>
                </div>
                <button 
                    onClick={() => onNavigate('signin')}
                    className="px-8 py-3 rounded-xl bg-gradient-to-r from-white via-[#E8F0F4] to-[#AFC3CF] text-[10px] font-black text-[#050709] hover:brightness-110 uppercase tracking-widest transition-all shadow-[0_0_15px_rgba(255,255,255,0.25)] cursor-pointer"
                >
                    Initialize_Identity
                </button>
            </div>
        );
    }

    const handleInputChange = (field: keyof User | string, value: any) => {
        if (field.includes('.')) {
            const [parent, child] = field.split('.');
            setFormData(prev => ({
                ...prev,
                [parent]: {
                    ...(prev[parent as keyof User] as any),
                    [child]: value
                }
            }));
        } else {
            setFormData(prev => ({ ...prev, [field]: value }));
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        setSaveStatus('idle');

        try {
            // If name or picture changed, update firebase auth profile too
            if (formData.name !== user.name || formData.picture !== user.picture) {
                if (auth.currentUser) {
                    await updateProfile(auth.currentUser, {
                        displayName: formData.name,
                        photoURL: formData.picture
                    });
                }
            }

            await onUpdateUser(formData);
            setSaveStatus('success');
            setTimeout(() => setSaveStatus('idle'), 3000);
        } catch (error) {
            console.error('Failed to update profile:', error);
            setSaveStatus('error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !user?.uid) return;
        if (!file.type.startsWith('image/')) {
            setAvatarFeedback('Please choose an image file.');
            return;
        }
        setUploadingAvatar(true);
        setAvatarFeedback('');
        try {
            const dataUrl = await fileToDataUrl(file);
            const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
            const key = `users/${user.uid}/avatars/avatar_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
            const res = await authFetch('/api/storage/upload-proxy', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: user.uid,
                    key,
                    contentType: file.type,
                    fileName: file.name,
                    base64Data,
                    type: 'image',
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.message || data?.error || 'Avatar upload failed.');

            let uploadedUrl = data.downloadUrl;
            if (!uploadedUrl && data?.fileRecord?.key) {
                const urlRes = await authFetch(`/api/storage/download-url?key=${encodeURIComponent(data.fileRecord.key)}`);
                const urlData = await urlRes.json().catch(() => ({}));
                uploadedUrl = urlData.url;
            }
            const nextPicture = uploadedUrl || dataUrl;
            setFormData(prev => ({ ...prev, picture: nextPicture }));
            if (auth.currentUser && nextPicture.startsWith('http')) {
                await updateProfile(auth.currentUser, { photoURL: nextPicture }).catch(() => {});
            }
            await onUpdateUser({ picture: nextPicture });
            setAvatarFeedback('Profile photo uploaded to Cloudflare R2.');
        } catch (err: any) {
            setAvatarFeedback(err?.message || 'Failed to upload profile photo.');
        } finally {
            setUploadingAvatar(false);
            e.target.value = '';
        }
    };

    const SECTIONS: { id: SettingsSection; name: string; icon: React.ReactNode; desc: string }[] = [
        { id: 'profile', name: 'Profile Information', icon: <UserIcon size={18} />, desc: 'Manage your public presence' },
        { id: 'security', name: 'Security & Access', icon: <Shield size={18} />, desc: 'Passwords and authentication' },
        { id: 'preferences', name: 'App Preferences', icon: <Palette size={18} />, desc: 'Customize your interface' },
        { id: 'notifications', name: 'Notifications', icon: <Bell size={18} />, desc: 'Configure your alerts' },
        { id: 'billing', name: 'Subscription & Credits', icon: <CreditCard size={18} />, desc: 'Manage your pro features' },
        { id: 'sessions', name: 'Sessions', icon: <Monitor size={18} />, desc: 'Active devices and logins' },
    ];

    return (
        <div className="min-h-full py-4 space-y-8 animate-in fade-in duration-700">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-black text-white italic uppercase tracking-tighter">Neural_Config</h1>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.3em] mt-1">System User Parameters v4.0</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Navigation Sidebar */}
                <div className="lg:col-span-3 space-y-2">
                    {SECTIONS.map(s => (
                        <button
                            key={s.id}
                            onClick={() => setActiveSection(s.id)}
                            className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all border cursor-pointer ${activeSection === s.id ? 'bg-[#8DB8CC]/15 border-[#8DB8CC]/40 text-white shadow-[0_0_12px_rgba(141,184,204,0.15)]' : 'bg-white/[0.02] border-transparent text-slate-500 hover:text-slate-300 hover:bg-white/[0.05]'}`}
                        >
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${activeSection === s.id ? 'bg-[#10161B] border border-[#26313A] text-[#8DB8CC]' : 'bg-white/5 text-slate-600'}`}>
                                {s.icon}
                            </div>
                            <div className="text-left">
                                <div className="text-xs font-black uppercase tracking-wider">{s.name}</div>
                                <div className="text-[9px] font-medium opacity-50">{s.desc}</div>
                            </div>
                            {activeSection === s.id && <ChevronRight size={14} className="ml-auto text-[#8DB8CC]" />}
                        </button>
                    ))}
                </div>

                {/* Content Area */}
                <div className="lg:col-span-9">
                    <form onSubmit={handleSave} className="ai-card border-white/5 bg-white/[0.01] p-8 lg:p-12 relative overflow-hidden min-h-[600px]">
                        <div className="absolute top-0 right-0 w-96 h-96 bg-[#8DB8CC]/5 blur-[120px] -z-10" />
                        
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={activeSection}
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="space-y-10"
                            >
                                {/* PROFILE SECTION */}
                                {activeSection === 'profile' && (
                                    <div className="space-y-10">
                                        <div className="flex flex-col md:flex-row items-center gap-8 pb-10 border-b border-white/5">
                                            <div className="relative group">
                                                <div className="w-32 h-32 rounded-[40px] border-2 border-dashed border-white/10 p-1 group-hover:border-[#8DB8CC]/50 transition-all">
                                                    {formData.picture ? (
                                                        <img 
                                                            src={formData.picture} 
                                                            className="w-full h-full object-cover rounded-[32px] opacity-80 group-hover:opacity-100 transition-opacity"
                                                            alt="Profile"
                                                        />
                                                    ) : (
                                                        <div className="w-full h-full rounded-[32px] bg-[#10161B] flex items-center justify-center text-3xl font-black text-[#8DB8CC]">
                                                            {(user.name || user.email || 'A').charAt(0).toUpperCase()}
                                                        </div>
                                                    )}
                                                </div>
                                                <label className="absolute -bottom-2 -right-2 w-10 h-10 bg-[#10161B] border border-[#26313A] hover:border-[#AFC3CF]/40 rounded-2xl flex items-center justify-center text-[#8DB8CC] shadow-xl hover:scale-110 transition-transform cursor-pointer">
                                                    {uploadingAvatar ? <Loader2 size={16} className="animate-spin" /> : <Camera size={18} />}
                                                    <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} disabled={uploadingAvatar} />
                                                </label>
                                            </div>
                                            <div className="space-y-3 text-center md:text-left">
                                                <h3 className="text-2xl font-black text-white italic tracking-tight">{user.name}</h3>
                                                <p className="text-xs text-slate-500 font-mono tracking-widest">{user.email}</p>
                                                {avatarFeedback && <p className="text-[11px] font-mono text-[#8DB8CC]">{avatarFeedback}</p>}
                                                <div className="flex flex-wrap gap-2 justify-center md:justify-start">
                                                    <span className="px-3 py-1 rounded-full bg-[#10161B] border border-[#26313A] text-[9px] font-black text-[#AFC3CF] uppercase tracking-widest">
                                                        {user.creatorTier || 'Explorer'} Tier
                                                    </span>
                                                    <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[9px] font-black text-slate-500 uppercase tracking-widest">
                                                        Level {user.creatorLevel || 1}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Full Identity Name</label>
                                                <input 
                                                    type="text" 
                                                    value={formData.name || ''}
                                                    onChange={(e) => handleInputChange('name', e.target.value)}
                                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-sm text-white focus:border-[#8DB8CC]/50 focus:bg-white/[0.04] outline-none transition-all"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Neural_Handle (Username)</label>
                                                <div className="relative">
                                                    <span className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-600 font-mono">@</span>
                                                    <input 
                                                        type="text" 
                                                        value={formData.username || ''}
                                                        onChange={(e) => handleInputChange('username', e.target.value)}
                                                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 pl-10 text-sm text-white focus:border-[#8DB8CC]/50 outline-none transition-all"
                                                        placeholder="username"
                                                    />
                                                </div>
                                            </div>
                                            <div className="space-y-2 md:col-span-2">
                                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Creator Bio</label>
                                                <textarea 
                                                    value={formData.bio || ''}
                                                    onChange={(e) => handleInputChange('bio', e.target.value)}
                                                    rows={4}
                                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-sm text-white focus:border-[#8DB8CC]/50 outline-none transition-all resize-none"
                                                    placeholder="Synthesizing digital realities..."
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* SECURITY SECTION */}
                                {activeSection === 'security' && (
                                    <div className="space-y-10">
                                        <div className="p-8 rounded-3xl bg-studio-accent-purple/5 border border-studio-accent-purple/20 flex items-center gap-6">
                                            <div className="w-14 h-14 rounded-2xl bg-studio-accent-purple/20 flex items-center justify-center text-studio-accent-purple">
                                                <Shield size={28} />
                                            </div>
                                            <div>
                                                <h4 className="text-lg font-black text-white italic tracking-tight">Security Hardening</h4>
                                                <p className="text-xs text-slate-500 mt-1">Manage your access tokens and authentication layers.</p>
                                            </div>
                                        </div>

                                        <div className="space-y-8">
                                            <div className="space-y-4">
                                                <div className="flex items-center justify-between">
                                                    <h5 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Email Authentication</h5>
                                                    <div className="flex items-center gap-2">
                                                        {auth.currentUser?.emailVerified ? (
                                                            <span className="flex items-center gap-1.5 text-[10px] font-black text-emerald-500 uppercase"><CheckCircle2 size={12} /> Verified</span>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={async () => {
                                                                    if (!auth.currentUser) return;
                                                                    try {
                                                                        await sendEmailVerification(auth.currentUser);
                                                                        setVerificationFeedback(`Verification link sent to ${user.email}.`);
                                                                    } catch (err: any) {
                                                                        setVerificationFeedback(err?.message || 'Unable to send verification link.');
                                                                    }
                                                                }}
                                                                className="text-[10px] font-black text-amber-400 hover:text-amber-300 uppercase underline"
                                                            >
                                                                Send Verification Email
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                {verificationFeedback && <p className="text-[10px] text-emerald-400 font-bold">{verificationFeedback}</p>}
                                                <div className="flex gap-4">
                                                    <input 
                                                        type="email" 
                                                        disabled
                                                        value={user.email}
                                                        className="flex-grow bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-sm text-slate-500 font-mono"
                                                    />
                                                </div>
                                            </div>

                                            <div className="space-y-4 pt-6 border-t border-white/5">
                                                <h5 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Password Protocol</h5>
                                                <div className="relative">
                                                    <input 
                                                        type={showPassword ? 'text' : 'password'}
                                                        defaultValue="********"
                                                        disabled
                                                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-sm text-slate-500"
                                                    />
                                                    <button 
                                                        type="button"
                                                        onClick={() => setShowPassword(!showPassword)}
                                                        className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                                                    >
                                                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                                    </button>
                                                </div>
                                                <p className="text-[10px] text-slate-600 font-medium">To change your password, an encryption reset link will be sent to your primary email.</p>
                                                <div className="flex flex-wrap items-center gap-3">
                                                    <button
                                                        type="button"
                                                        disabled={resetRequestState === 'sending'}
                                                        onClick={async () => {
                                                            setResetRequestState('sending');
                                                            setResetRequestFeedback('');
                                                            try {
                                                                if (auth.currentUser && user.email) {
                                                                    await sendPasswordResetEmail(auth, user.email).catch(() => {});
                                                                }
                                                                const res = await authFetch('/api/auth/password-reset/request', {
                                                                    method: 'POST',
                                                                    headers: { 'Content-Type': 'application/json' },
                                                                    body: JSON.stringify({
                                                                        email: user.email,
                                                                        userName: user.name,
                                                                    }),
                                                                });
                                                                const data = await res.json();
                                                                if (!res.ok) throw new Error(data?.error || 'Reset request failed');
                                                                setResetRequestState('sent');
                                                                setResetRequestFeedback(`Password reset link sent to ${user.email}.`);
                                                            } catch (err: any) {
                                                                setResetRequestState('error');
                                                                setResetRequestFeedback(err?.message || 'Unable to send reset email.');
                                                            }
                                                        }}
                                                        className="px-8 py-3 rounded-2xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10 disabled:opacity-50"
                                                    >
                                                        {resetRequestState === 'sending' ? 'Sending...' : 'Request_Password_Reset'}
                                                    </button>
                                                    {resetRequestFeedback && (
                                                        <span className={`text-[10px] font-bold ${resetRequestState === 'sent' ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                            {resetRequestFeedback}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="space-y-4 pt-6 border-t border-white/5">
                                                <h5 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Multi-Factor Neural Auth</h5>
                                                <div className="flex items-center justify-between p-6 rounded-2xl bg-white/[0.02] border border-white/5">
                                                    <div className="flex items-center gap-4">
                                                        <Smartphone className="text-slate-500" size={20} />
                                                        <div>
                                                            <div className="text-xs font-bold text-white uppercase tracking-wider">SMS / Authenticator App</div>
                                                            <div className="text-[10px] text-slate-500 mt-0.5">Secure your account with a secondary layer.</div>
                                                        </div>
                                                    </div>
                                                    <div className="w-12 h-6 bg-slate-800 rounded-full relative p-1 cursor-pointer">
                                                        <div className="w-4 h-4 bg-slate-400 rounded-full" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* PREFERENCES SECTION */}
                                {activeSection === 'preferences' && (
                                    <div className="space-y-10">
                                         <div>
                                            <h4 className="text-lg font-black text-white italic tracking-tight">Neural_Interface_Preferences</h4>
                                            <p className="text-xs text-slate-500 mt-1">Configure your personal synthesis environment.</p>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                            <div className="space-y-4">
                                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Visual Architecture (Theme)</label>
                                                <div className="grid grid-cols-3 gap-3">
                                                    {(['dark', 'light', 'amoled'] as const).map(t => (
                                                        <button
                                                            key={t}
                                                            type="button"
                                                            onClick={() => handleInputChange('preferences.theme', t)}
                                                            className={`p-4 rounded-xl border flex flex-col items-center gap-2 transition-all ${formData.preferences?.theme === t ? 'bg-studio-accent-blue/10 border-studio-accent-blue/30 text-white' : 'bg-white/5 border-white/5 text-slate-500 hover:border-white/10'}`}
                                                        >
                                                            <div className={`w-full aspect-square rounded-lg ${t === 'dark' ? 'bg-[#03050C]' : t === 'amoled' ? 'bg-black' : 'bg-slate-200'} border border-white/10`} />
                                                            <span className="text-[9px] font-black uppercase tracking-widest">{t}</span>
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="space-y-4">
                                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">System Language</label>
                                                <select 
                                                    value={formData.preferences?.language || 'en'}
                                                    onChange={(e) => handleInputChange('preferences.language', e.target.value)}
                                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-sm text-white focus:border-studio-accent-blue outline-none"
                                                >
                                                    <option value="en" className="bg-slate-900">English (Global)</option>
                                                    <option value="hi" className="bg-slate-900">Hindi (Native)</option>
                                                    <option value="jp" className="bg-slate-900">Japanese (Neural)</option>
                                                    <option value="de" className="bg-slate-900">German (Logic)</option>
                                                </select>
                                            </div>

                                            <div className="space-y-4 md:col-span-2">
                                                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Visual Detail Level</label>
                                                <div className="p-8 rounded-3xl bg-white/[0.02] border border-white/5 space-y-6">
                                                    <div className="flex justify-between text-[10px] font-black text-slate-500 uppercase tracking-wider">
                                                        <span>Performant</span>
                                                        <span className="text-studio-accent-blue">Cinematic</span>
                                                    </div>
                                                    <input type="range" className="w-full accent-studio-accent-blue" />
                                                    <p className="text-[9px] text-slate-600 italic">Adjusting this will impact UI blur effects and animation complexity during generation.</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* NOTIFICATIONS SECTION */}
                                {activeSection === 'notifications' && (
                                    <div className="space-y-8">
                                        <div>
                                            <h4 className="text-lg font-black text-white italic tracking-tight">Transactional Email Preferences</h4>
                                            <p className="text-xs text-slate-500 mt-1">Manage automated security and credit notifications delivered via Resend.</p>
                                        </div>

                                        <div className="space-y-4">
                                            {[
                                                { key: 'loginAlerts' as const, label: 'Login & Security Alerts', desc: 'Send login notices when signing in after inactivity.' },
                                                { key: 'lowCreditAlerts' as const, label: 'Low & Exhausted Credit Warnings', desc: 'Alert when AI credits reach 5 or fewer, or hit 0.' },
                                                { key: 'productUpdates' as const, label: 'Product & Release Updates', desc: 'Studio tool releases and platform announcements.' },
                                            ].map((pref) => (
                                                <div key={pref.key} className="flex items-center justify-between p-6 rounded-2xl bg-white/[0.02] border border-white/5">
                                                    <div>
                                                        <div className="text-xs font-bold text-white uppercase tracking-wider">{pref.label}</div>
                                                        <div className="text-[10px] text-slate-500 mt-0.5">{pref.desc}</div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        disabled={prefsLoading}
                                                        onClick={async () => {
                                                            const next = { ...emailPrefs, [pref.key]: !emailPrefs[pref.key] };
                                                            setEmailPrefs(next);
                                                            await authFetch('/api/auth/preferences', {
                                                                method: 'POST',
                                                                headers: { 'Content-Type': 'application/json' },
                                                                body: JSON.stringify({
                                                                    loginAlerts: next.loginAlerts,
                                                                    creditAlerts: next.lowCreditAlerts,
                                                                    lowCreditAlerts: next.lowCreditAlerts,
                                                                    productUpdates: next.productUpdates,
                                                                    marketing: next.marketingEmails,
                                                                    marketingEmails: next.marketingEmails,
                                                                }),
                                                            }).catch(() => {});
                                                        }}
                                                        className={`w-12 h-6 rounded-full relative p-1 transition-colors cursor-pointer ${emailPrefs[pref.key] ? 'bg-[#8DB8CC]' : 'bg-slate-800'}`}
                                                    >
                                                        <div className={`w-4 h-4 rounded-full bg-white transition-transform ${emailPrefs[pref.key] ? 'translate-x-6' : 'translate-x-0'}`} />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* BILLING SECTION */}
                                {activeSection === 'billing' && (
                                    <div className="space-y-10">
                                         <div className="flex flex-col md:flex-row items-center justify-between gap-6 p-10 rounded-[40px] bg-gradient-to-br from-[#10161B] via-[#0A0E12] to-[#050709] border border-[#26313A] relative overflow-hidden shadow-2xl">
                                             <div className="absolute top-0 right-0 w-64 h-64 bg-[#8DB8CC]/10 blur-[80px] -z-0" />
                                             <div className="relative z-10 space-y-2">
                                                 <span className="px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[10px] font-black text-white uppercase tracking-widest">Active Plan</span>
                                                 <h3 className="text-4xl font-black text-white italic tracking-tighter uppercase">{user ? (user.creatorTier || 'Explorer') : 'Explorer'}</h3>
                                                 <p className="text-slate-400 text-xs font-bold leading-relaxed">Billing Mode: <span className="text-[#8DB8CC] font-black underline">Server-Verified Razorpay Checkout</span></p>
                                             </div>
                                             <div className="relative z-10 flex flex-col items-center">
                                                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Neural Tokens</span>
                                                 <div className="text-5xl font-black text-white italic tracking-tighter">{(user.tokens || 0).toLocaleString()}</div>
                                                 <button type="button" onClick={() => onNavigate('pricing')} className="mt-4 px-6 py-2 rounded-xl bg-gradient-to-r from-white via-[#E8F0F4] to-[#AFC3CF] text-[#050709] text-[10px] font-black uppercase tracking-widest shadow-xl hover:scale-105 transition-transform cursor-pointer">Get_More</button>
                                             </div>
                                         </div>

                                         <div className="space-y-4 text-left">
                                             <div className="flex items-center justify-between">
                                                 <div>
                                                     <h5 className="text-[11px] font-black text-slate-500 uppercase tracking-widest">Verified Payment History</h5>
                                                     <p className="text-[10px] text-slate-600 mt-1 uppercase tracking-wide font-semibold">Live ledger from Razorpay & backend verification</p>
                                                 </div>
                                                 <button type="button" onClick={() => onNavigate('razorpay-billing')} className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10">
                                                     Open Billing Portal
                                                 </button>
                                             </div>

                                             {historyLoading ? (
                                                 <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/5 text-xs text-slate-500">Loading payment history...</div>
                                             ) : paymentHistory.length === 0 ? (
                                                 <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/5 text-xs text-slate-500">
                                                     No verified purchases yet. All payments are processed securely via Razorpay.
                                                 </div>
                                             ) : (
                                                 <div className="space-y-3">
                                                     {paymentHistory.slice(0, 5).map((p: any) => (
                                                         <div key={p.id || p.paymentId} className="flex items-center justify-between p-5 rounded-2xl bg-white/[0.02] border border-white/5">
                                                             <div>
                                                                 <div className="text-xs font-bold text-white font-mono">{p.paymentId || p.id}</div>
                                                                 <div className="text-[10px] text-slate-500 mt-0.5">{p.plan || p.itemId} • {p.createdAt || p.verifiedAt}</div>
                                                             </div>
                                                             <div className="text-right">
                                                                 <div className="text-xs font-black text-emerald-400">{p.currency || 'INR'} {p.amount ?? p.amountINR}</div>
                                                                 <div className="text-[9px] font-bold text-slate-500 uppercase">{p.status || 'VERIFIED'}</div>
                                                             </div>
                                                         </div>
                                                     ))}
                                                 </div>
                                             )}
                                         </div>
                                    </div>
                                )}

                                {/* SESSIONS SECTION */}
                                {activeSection === 'sessions' && (
                                    <div className="space-y-10">
                                        <div>
                                            <h4 className="text-lg font-black text-white italic tracking-tight">Active_Neural_Links</h4>
                                            <p className="text-xs text-slate-500 mt-1">Current authenticated Firebase session and account lifecycle controls.</p>
                                        </div>

                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between p-6 rounded-3xl bg-white/[0.02] border border-white/5">
                                                <div className="flex items-center gap-6">
                                                    <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-emerald-400">
                                                        <Monitor />
                                                    </div>
                                                    <div>
                                                        <div className="text-sm font-bold text-white uppercase tracking-tight">Current Browser Session</div>
                                                        <div className="text-[10px] text-slate-500 mt-0.5">
                                                            UID: <span className="font-mono text-slate-400">{user.uid}</span> • Last sign-in:{' '}
                                                            <span className="text-emerald-400">
                                                                {auth.currentUser?.metadata?.lastSignInTime || 'Active now'}
                                                            </span>
                                                        </div>
                                                        <div className="text-[10px] text-slate-600 mt-0.5">
                                                            Providers: {(auth.currentUser?.providerData || []).map((p) => p.providerId).join(', ') || 'password'}
                                                        </div>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={async () => {
                                                        try {
                                                            await auth.currentUser?.getIdToken(true);
                                                            setSessionFeedback('ID token refreshed successfully.');
                                                        } catch {
                                                            setSessionFeedback('Could not refresh session token.');
                                                        }
                                                    }}
                                                    className="px-4 py-2 rounded-xl bg-white/5 text-[9px] font-black text-slate-300 uppercase tracking-widest hover:bg-white/10 transition-all"
                                                >
                                                    Refresh Token
                                                </button>
                                            </div>
                                        </div>

                                        {sessionFeedback && (
                                            <p className="text-xs text-emerald-400 font-bold">{sessionFeedback}</p>
                                        )}

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    await firebaseSignOut(auth);
                                                    onNavigate('home');
                                                }}
                                                className="w-full py-4 bg-white/5 border border-white/10 rounded-3xl text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10 transition-all"
                                            >
                                                Sign Out Current Session
                                            </button>
                                            {!confirmDeleteOpen ? (
                                                <button
                                                    type="button"
                                                    disabled={deletingAccount}
                                                    onClick={() => setConfirmDeleteOpen(true)}
                                                    className="w-full py-4 bg-rose-500/10 border border-rose-500/20 rounded-3xl text-[10px] font-black uppercase tracking-widest text-rose-500 hover:bg-rose-500 hover:text-white transition-all disabled:opacity-50"
                                                >
                                                    Delete Account Permanently
                                                </button>
                                            ) : (
                                                <div className="w-full p-3 bg-rose-500/10 border border-rose-500/30 rounded-3xl flex items-center justify-between gap-2">
                                                    <span className="text-[10px] font-bold text-rose-300 pl-2">Permanent action. Confirm?</span>
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmDeleteOpen(false)}
                                                            className="px-3 py-2 rounded-2xl bg-white/5 text-[10px] font-black uppercase text-slate-300 hover:bg-white/10"
                                                        >
                                                            Cancel
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={deletingAccount}
                                                            onClick={async () => {
                                                                if (!auth.currentUser) return;
                                                                setDeletingAccount(true);
                                                                try {
                                                                    const res = await authFetch('/api/auth/account', { method: 'DELETE' });
                                                                    if (!res.ok) throw new Error('Backend deletion failed');
                                                                    await auth.currentUser.delete().catch(() => firebaseSignOut(auth));
                                                                    onNavigate('home');
                                                                } catch (err: any) {
                                                                    setSessionFeedback(err?.message || 'Please re-authenticate recently before deleting your account.');
                                                                    setConfirmDeleteOpen(false);
                                                                } finally {
                                                                    setDeletingAccount(false);
                                                                }
                                                            }}
                                                            className="px-3 py-2 rounded-2xl bg-rose-600 text-[10px] font-black uppercase text-white hover:bg-rose-500 disabled:opacity-50"
                                                        >
                                                            {deletingAccount ? 'Deleting...' : 'Confirm Delete'}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </motion.div>
                        </AnimatePresence>

                        {/* Footer Action Bar */}
                        <div className="absolute bottom-0 left-0 right-0 p-8 lg:p-12 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/95 to-transparent flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <AnimatePresence>
                                    {saveStatus === 'success' && (
                                        <motion.div 
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0 }}
                                            className="flex items-center gap-2 text-emerald-500 text-[10px] font-black uppercase tracking-widest"
                                        >
                                            <CheckCircle2 size={14} />
                                            Configuration Saved
                                        </motion.div>
                                    )}
                                    {saveStatus === 'error' && (
                                        <motion.div 
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0 }}
                                            className="flex items-center gap-2 text-rose-500 text-[10px] font-black uppercase tracking-widest"
                                        >
                                            <X size={14} />
                                            Update Failed
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                            <div className="flex gap-4">
                                <button
                                    type="button"
                                    onClick={() => setFormData({ ...user })}
                                    className="px-8 py-3 rounded-2xl text-[11px] font-black uppercase tracking-widest text-slate-500 hover:text-white transition-all"
                                >
                                    Reset_Changes
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="px-10 py-4 bg-studio-accent-blue hover:bg-studio-accent-blue/80 disabled:bg-slate-800 rounded-2xl text-[11px] font-black uppercase tracking-widest text-white shadow-xl shadow-studio-accent-blue/20 flex items-center gap-3 transition-all"
                                >
                                    {isSaving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                                    Commit_Neural_Update
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default AccountSettingsPage;
