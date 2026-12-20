import React, { useState } from 'react';
import { OnNavigateType } from '../types';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  fetchSignInMethodsForEmail,
  AuthCredential,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../services/firebase';
import { authFetch, formatFirebaseAuthError, linkPendingFirebaseCredential } from '../utils/auth';

interface SignInPageProps {
  onNavigate: OnNavigateType;
}

const SignInPage: React.FC<SignInPageProps> = ({ onNavigate }) => {
  const [isLoginView, setIsLoginView] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [pendingCredential, setPendingCredential] = useState<AuthCredential | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string>('');

  const handleAuthSuccess = async (
    user: any,
    displayName?: string,
    providerId?: string,
    isNewRegistration: boolean = false
  ) => {
    // Link any previously pending cross-provider OAuth credential cleanly
    if (pendingCredential) {
      try {
        await linkPendingFirebaseCredential(pendingCredential);
        setPendingCredential(null);
        setPendingEmail('');
      } catch (linkErr: any) {
        console.warn('Credential linking notice:', linkErr?.message || linkErr);
      }
    }

    if (isNewRegistration && user && !user.emailVerified) {
      sendEmailVerification(user).catch(() => {});
    }

    try {
      const idToken = await user?.getIdToken?.();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (idToken) headers.Authorization = `Bearer ${idToken}`;

      // Authoritative backend session sync (canonical deduplicated 15 credits, Welcome email, cooldown-gated login alert)
      await fetch('/api/auth/sync-session', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: displayName || user?.displayName || undefined,
          photoURL: user?.photoURL || undefined,
          providerId: providerId || user?.providerData?.[0]?.providerId || 'password',
          isNewSignup: isNewRegistration,
        }),
      });
    } catch {
      // Non-blocking sync
    }
    onNavigate('studio');
  };

  const handleOAuthPopup = async (providerType: 'google.com' | 'apple.com') => {
    setError(null);
    setInfoMessage(null);
    setIsLoading(true);
    try {
      const provider =
        providerType === 'apple.com'
          ? (() => {
              const p = new OAuthProvider('apple.com');
              p.addScope('email');
              p.addScope('name');
              return p;
            })()
          : (() => {
              const p = new GoogleAuthProvider();
              p.addScope('email');
              p.addScope('profile');
              p.setCustomParameters({ prompt: 'select_account' });
              return p;
            })();

      const result = await signInWithPopup(auth, provider);
      const isNew = Boolean((result as any)?._tokenResponse?.isNewUser);
      await handleAuthSuccess(result.user, result.user?.displayName || undefined, providerType, isNew);
    } catch (err: any) {
      if (err?.code === 'auth/account-exists-with-different-credential') {
        const cred = OAuthProvider.credentialFromError(err) || GoogleAuthProvider.credentialFromError(err);
        const existingEmail = err?.customData?.email || email;
        if (cred) setPendingCredential(cred);
        if (existingEmail) {
          setPendingEmail(existingEmail);
          setEmail(existingEmail);
          try {
            const methods = await fetchSignInMethodsForEmail(auth, existingEmail);
            setError(
              `An account already exists for ${existingEmail} via ${methods.join(', ') || 'another provider'}. Sign in with that method to automatically link your accounts.`
            );
          } catch {
            setError(`An account already exists for ${existingEmail}. Sign in with your original method to link accounts.`);
          }
        } else {
          setError('An account already exists with a different sign-in method.');
        }
      } else {
        setError(formatFirebaseAuthError(err, 'OAuth authentication failed.'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setInfoMessage(null);
    if (!email.trim()) {
      setError('Enter your email address first to receive a password reset link.');
      return;
    }
    setIsLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      await authFetch('/api/auth/password-reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      }).catch(() => {});
      setInfoMessage(`Password reset instructions sent to ${email.trim()}.`);
    } catch (err: any) {
      setError(formatFirebaseAuthError(err, 'Unable to send password reset email.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setIsLoading(true);
    try {
      if (isLoginView) {
        const result = await signInWithEmailAndPassword(auth, email.trim(), password);
        await handleAuthSuccess(result.user, result.user.displayName || undefined, 'password', false);
      } else {
        const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(result.user, { displayName: name.trim() });
        }
        await handleAuthSuccess(result.user, name.trim(), 'password', true);
      }
    } catch (err: any) {
      setError(formatFirebaseAuthError(err, 'An unexpected error occurred.'));
    } finally {
      setIsLoading(false);
    }
  };

  const toggleView = () => {
    setIsLoginView(!isLoginView);
    setError(null);
    setInfoMessage(null);
    setName('');
    setPassword('');
  };

  return (
    <div className="flex-grow flex flex-col items-center justify-center p-6 bg-[#03050C]">
      <div className="w-full max-w-sm">
        <div className="ai-modal p-10">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-black italic tracking-tighter uppercase mb-2">
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-white via-[#E8F0F4] to-[#AFC3CF]">
                {isLoginView ? 'Welcome Back' : 'Create Account'}
              </span>
            </h2>
            <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] opacity-80">
              {isLoginView ? 'Access your Neural OS Space' : 'Register your digital protocol'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {!isLoginView && (
              <div className="space-y-2">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Full Name</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} required className="w-full ai-input" placeholder="Neural Entity Name" />
              </div>
            )}
            <div className="space-y-2">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Email Address</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="w-full ai-input" placeholder="entity@neural.link" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Password</label>
                {isLoginView && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-[10px] font-bold text-[#AFC3CF] hover:text-white uppercase tracking-wider cursor-pointer bg-transparent border-none p-0"
                  >
                    Forgot?
                  </button>
                )}
              </div>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="w-full ai-input" placeholder="••••••••" />
            </div>

            {pendingEmail && (
              <p className="text-amber-400 text-[10px] font-bold text-center uppercase tracking-wider">
                Account linking queued for {pendingEmail}
              </p>
            )}
            {infoMessage && <p className="text-emerald-400 text-[10px] font-bold text-center uppercase tracking-wider">{infoMessage}</p>}
            {error && <p className="text-rose-500 text-[10px] font-bold text-center uppercase tracking-wider">{error}</p>}

            <button type="submit" disabled={isLoading} className="w-full flex justify-center ai-button disabled:opacity-50">
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  <span>Processing...</span>
                </div>
              ) : (isLoginView ? 'Sign In' : 'Sign Up')}
            </button>
          </form>

          <div className="relative flex py-8 items-center">
            <div className="flex-grow border-t border-white/10"></div>
            <span className="flex-shrink mx-4 text-slate-600 text-[10px] font-black uppercase tracking-widest">Or</span>
            <div className="flex-grow border-t border-white/10"></div>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => handleOAuthPopup('google.com')}
              disabled={isLoading}
              className="flex justify-center w-full ai-button-outline gap-2 disabled:opacity-50"
            >
              <svg className="w-4 h-4 fill-white shrink-0" viewBox="0 0 24 24"><path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"/></svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              onClick={() => handleOAuthPopup('apple.com')}
              disabled={isLoading}
              className="flex justify-center w-full ai-button-outline gap-2 disabled:opacity-50"
            >
              <svg className="w-4 h-4 fill-white shrink-0" viewBox="0 0 24 24"><path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z"/></svg>
              <span>Continue with Apple</span>
            </button>
          </div>

          <p className="text-center text-[10px] font-bold text-slate-500 pt-10 uppercase tracking-widest leading-loose">
            {isLoginView ? "Don't have an account?" : "Already have an account?"}
            <button onClick={toggleView} className="font-bold text-[#AFC3CF] hover:text-white transition-colors ml-2 underline underline-offset-4 decoration-[#AFC3CF]/30">
              {isLoginView ? 'Sign Up' : 'Sign In'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignInPage;