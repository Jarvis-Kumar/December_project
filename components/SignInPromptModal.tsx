




import React, { useState, useEffect } from 'react';
import { Page, OnNavigateType } from '../types';

declare global {
    interface Window {
        google: any;
    }
}

import { 
  signInWithEmailAndPassword, 
  GoogleAuthProvider, 
  signInWithPopup
} from 'firebase/auth';
import { auth } from '../services/firebase';
import { provisionUserWithOneTimeSignupCredits } from '../services/signupCreditService';
import { formatFirebaseAuthError } from '../utils/auth';

interface SignInPromptModalProps {
  onClose: () => void;
  onNavigate: OnNavigateType;
}

const SignInPromptModal: React.FC<SignInPromptModalProps> = ({ onClose, onNavigate }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Polling logic removed, using signInWithPopup
  }, []);

  const syncAfterAuth = async (user: any, providerId: string, isNewSignup = false) => {
    try {
      const idToken = await user?.getIdToken?.();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
      await fetch('/api/auth/sync-session', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: user?.displayName || undefined,
          photoURL: user?.photoURL || undefined,
          providerId,
          isNewSignup,
        }),
      });
    } catch {
      // Non-blocking backend session sync
    }
    try {
      await provisionUserWithOneTimeSignupCredits(user, { providerId });
    } catch {
      // Non-fatal if Firestore client rules are not yet deployed on algoedit2026
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('email');
      provider.addScope('profile');
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      const isNew = Boolean((result as any)?._tokenResponse?.isNewUser);
      await syncAfterAuth(result.user, 'google.com', isNew);
      onClose();
    } catch (err: any) {
      setError(formatFirebaseAuthError(err, 'Google sign-in failed.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const result = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncAfterAuth(result.user, 'password', false);
      onClose(); 
    } catch (err) {
      setError(formatFirebaseAuthError(err, 'An unexpected error occurred.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md ai-modal" onClick={(e) => e.stopPropagation()}>
        <header className="p-6 border-b border-white/10 flex justify-between items-center bg-white/5">
          <h2 className="text-xl font-black text-white italic uppercase tracking-tighter">Sign In to Continue</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </header>
        <main className="p-8">
          <p className="text-slate-400 mb-8 text-center text-xs font-bold uppercase tracking-wide leading-relaxed">Please sign in to access this feature. This helps us save your work and manage your usage limits.</p>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Email Address</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="w-full ai-input" placeholder="Enter your email" />
            </div>
            <div className="space-y-2">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} required className="w-full ai-input" placeholder="••••••••" />
            </div>
            {error && <p className="text-rose-500 text-[10px] font-bold text-center uppercase tracking-wider">{error}</p>}
            <button type="submit" disabled={isLoading} className="w-full flex justify-center ai-button disabled:opacity-50 disabled:cursor-not-allowed">
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  <span>Verifying...</span>
                </div>
              ) : 'Sign In'}
            </button>
          </form>
           <div className="relative flex py-8 items-center">
                <div className="flex-grow border-t border-white/10"></div>
                <span className="flex-shrink mx-4 text-slate-600 text-[10px] font-black uppercase tracking-widest">Or</span>
                <div className="flex-grow border-t border-white/10"></div>
            </div>
            <button 
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoading}
              className="flex justify-center w-full ai-button-outline gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4 fill-white shrink-0" viewBox="0 0 24 24"><path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"/></svg>
              <span>Continue with Google</span>
            </button>
           <p className="text-center text-[10px] font-bold text-slate-500 pt-8 uppercase tracking-widest leading-loose">
                Don't have an account?
                <button onClick={() => { onClose(); onNavigate('signin'); }} className="font-bold text-[#8DB8CC] hover:text-white transition-colors ml-2 underline underline-offset-4 decoration-[#8DB8CC]/40">
                    Sign Up
                </button>
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full py-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-white transition-colors border border-white/10 hover:border-white/25 rounded-xl cursor-pointer"
            >
              Continue Without Signing In
            </button>
        </main>
      </div>
    </div>
  );
};

export default SignInPromptModal;