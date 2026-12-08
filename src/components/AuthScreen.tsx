import { useState, type FormEvent } from 'react';
import { ArrowRight, Globe2, LockKeyhole, Mail, Sparkles, UserRound, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../lib/supabase';

type AuthMode = 'sign-in' | 'sign-up' | 'reset' | 'update-password';

export default function AuthScreen({ onContinueDemo, recoveryOnly = false, onPasswordUpdated }: { onContinueDemo: () => void; recoveryOnly?: boolean; onPasswordUpdated?: () => void }) {
  const [mode, setMode] = useState<AuthMode>(recoveryOnly ? 'update-password' : 'sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (mode === 'sign-up') {
        if (name.trim().length < 2) throw new Error('Enter your full name.');
        if (password.length < 8) throw new Error('Use a password with at least 8 characters.');
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { data: { full_name: name.trim() } },
        });
        if (signUpError) throw signUpError;
        if (data.session) setMessage('Your account is ready. Opening your network…');
        else setMessage('Account created. Check your email for the confirmation link, then sign in.');
      } else if (mode === 'reset') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
          redirectTo: window.location.origin,
        });
        if (resetError) throw resetError;
        setMessage('Password reset instructions have been sent if that email is registered.');
      } else if (mode === 'update-password') {
        if (password.length < 8) throw new Error('Use a password with at least 8 characters.');
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        setMessage('Password updated successfully. You can continue to your network.');
        onPasswordUpdated?.();
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (signInError) throw signInError;
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'sign-up' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : mode === 'update-password' ? 'Choose a new password' : 'Welcome back';
  const subtitle = mode === 'sign-up'
    ? 'Create one profile for your network and every event.'
    : mode === 'reset'
      ? 'We will email you a secure password reset link.'
      : mode === 'update-password'
        ? 'Set a new password for your networking account.'
        : 'Sign in to continue building meaningful connections.';

  return (
    <main className="auth-screen">
      <div className="auth-ambient auth-ambient-one" />
      <div className="auth-ambient auth-ambient-two" />
      <section className="auth-card">
        <div className="auth-brand"><span className="auth-brand-mark"><Globe2 size={23} /></span><span>network<span className="auth-brand-dot">.</span><small>YOUR WORLD, CONNECTED</small></span></div>
        <div className="auth-kicker"><Sparkles size={14} /> YOUR GLOBAL NETWORK STARTS HERE</div>
        <h1>{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
        <form onSubmit={submit} className="auth-form">
          {mode === 'sign-up' && <label>Full name<div className="auth-input-wrap"><UserRound size={17}/><input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" required /></div></label>}
          {mode !== 'reset' && mode !== 'update-password' && <label>Email address<div className="auth-input-wrap"><Mail size={17}/><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required /></div></label>}
          {mode !== 'reset' && <label>Password<div className="auth-input-wrap"><LockKeyhole size={17}/><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'sign-up' ? 'At least 8 characters' : 'Your password'} required minLength={8}/><button type="button" className="auth-password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}</button></div></label>}
          {error && <div className="auth-feedback auth-error" role="alert">{error}</div>}
          {message && <div className="auth-feedback auth-success" role="status">{message}</div>}
          <button className="auth-submit" disabled={busy} type="submit">{busy ? 'Please wait…' : mode === 'sign-up' ? 'Create account' : mode === 'reset' ? 'Send reset link' : mode === 'update-password' ? 'Update password' : 'Sign in'} <ArrowRight size={17}/></button>
        </form>
        <div className="auth-links">
          {mode === 'sign-in' && <><button onClick={() => { setMode('reset'); setError(''); setMessage(''); }}>Forgot password?</button><span>New here? <button onClick={() => { setMode('sign-up'); setError(''); setMessage(''); }}>Create an account</button></span></>}
          {mode === 'sign-up' && <span>Already have an account? <button onClick={() => { setMode('sign-in'); setError(''); setMessage(''); }}>Sign in</button></span>}
          {mode === 'reset' && <span>Remembered your password? <button onClick={() => { setMode('sign-in'); setError(''); setMessage(''); }}>Back to sign in</button></span>}
          {mode === 'update-password' && message && <span><button onClick={onPasswordUpdated}>Continue to your network</button></span>}
        </div>
        {!recoveryOnly && mode !== 'update-password' && <><div className="auth-divider"><span>or</span></div>
        <button type="button" className="auth-demo-button" onClick={onContinueDemo}>Continue in demo mode</button></>}
        <p className="auth-legal">By continuing, you agree to use the platform responsibly and respect other members' privacy.</p>
      </section>
      <div className="auth-footer">One professional identity. Every connection. Every event.</div>
    </main>
  );
}
