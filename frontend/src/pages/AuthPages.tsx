import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, MailCheck, UserCheck } from 'lucide-react';
import { apiRequest, formatApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SeoHead } from '../components/ui/SeoHead';
import { Modal } from '../components/ui/Modal';

const loginSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(6, 'Password required'),
});

const registerSchema = z.object({
  name: z.string().min(2, 'Full name required'),
  email: z.string().email('Valid email required'),
  phone: z.string().min(10, 'Phone number required'),
  password: z.string().min(8, 'Minimum 8 characters required'),
});

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || (location.state as { from?: string } | null)?.from || '';
  const safeNext = nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '';
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    try {
      const { data } = await apiRequest<{ sent: boolean; message: string; dev_reset_token?: string }>(
        '/auth/forgot-password',
        { method: 'POST', body: JSON.stringify({ email: resetEmail }) },
      );
      if (data.dev_reset_token) {
        setResetToken(data.dev_reset_token);
      }
      setResetStep('confirm');
      pushToast(data.message);
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Could not request reset', 'error');
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, new_password: newPassword }),
      });
      pushToast('Password reset successfully. Please sign in.');
      setForgotOpen(false);
      setResetStep('request');
      setResetToken('');
      setNewPassword('');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Password reset failed', 'error');
    } finally {
      setResetBusy(false);
    }
  };

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (vals: z.infer<typeof loginSchema>) => {
    if (busy) return;
    setBusy(true);
    try {
      const user = await login(vals.email, vals.password);
      pushToast(`Welcome back, ${user.name}`);
      if (safeNext && (safeNext.startsWith('/admin') ? user.capabilities.includes('ayuntra_access_admin') : true)) {
        navigate(safeNext, { replace: true });
      } else {
        navigate(user.capabilities.includes('ayuntra_access_admin') ? '/admin' : '/account', { replace: true });
      }
    } catch (err: unknown) {
      pushToast(formatApiError(err, 'Login failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const quickFill = (email: string) => {
    setValue('email', email);
    setValue('password', 'Ayuntra@2026');
  };

  return (
    <div className="container-page py-12 sm:py-16 max-w-md">
      <SeoHead title="Sign In | Ayuntra Nutrition" description="Sign in to manage orders, wishlist, or Admin CMS." canonicalPath="/login" robots="noindex, nofollow" />
      <div className="rounded-3xl border border-[#E2D8C4] bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-1">
          <Lock className="h-8 w-8 mx-auto text-[#0F241D]" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Sign In</h1>
          <p className="text-xs sm:text-sm text-[#4D5E57]">Access your orders, wishlist, or authorized staff workspace</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#111D18] mb-1">Email</label>
            <input type="email" {...register('email')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
            {errors.email && <p className="text-xs text-red-700 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[#111D18]">Password</label>
              <button
                type="button"
                onClick={() => {
                  setResetStep('request');
                  setForgotOpen(true);
                }}
                className="text-xs font-semibold text-[#9F5B2A] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <input type="password" {...register('password')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
            {errors.password && <p className="text-xs text-red-700 mt-1">{errors.password.message}</p>}
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[46px] w-full rounded-full bg-[#0F241D] text-sm font-bold text-white hover:bg-[#18352B] cursor-pointer"
          >
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="rounded-2xl bg-[#FBF9F5] border border-[#E2D8C4] p-4 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#9F5B2A]">Quick Demo Accounts (PW: Ayuntra@2026)</div>
          <div className="flex flex-wrap gap-1.5">
            {[
              ['Customer', 'customer@ayuntranutrition.com'],
              ['Super Admin', 'superadmin@ayuntranutrition.com'],
              ['Product Mgr', 'products@ayuntranutrition.com'],
              ['Content Mgr', 'content@ayuntranutrition.com'],
            ].map(([label, email]) => (
              <button
                key={email}
                type="button"
                onClick={() => quickFill(email)}
                className="rounded-full bg-[#EFE7D8] px-3 py-1 text-[11px] font-semibold text-[#0F241D] hover:bg-[#E2D8C4] cursor-pointer"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-xs sm:text-sm text-[#4D5E57]">
          New to Ayuntra?{' '}
          <Link to="/register" className="font-bold text-[#0F241D] underline">
            Create an Account
          </Link>
        </p>
      </div>

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Reset Account Password">
        {resetStep === 'request' ? (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-[#4D5E57]">
              <MailCheck className="h-4 w-4 text-[#9F5B2A] shrink-0" />
              <span>Enter your registered email to receive a reset token.</span>
            </div>
            <input
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm"
            />
            <button
              type="submit"
              disabled={resetBusy}
              className="min-h-[44px] w-full rounded-full bg-[#0F241D] text-xs font-bold text-white cursor-pointer"
            >
              {resetBusy ? 'Sending...' : 'Send Reset Token'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleConfirmReset} className="space-y-3">
            <p className="text-xs text-[#4D5E57]">
              Enter the reset token and choose a new password (minimum 8 characters).
            </p>
            <input
              required
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              placeholder="Reset token"
              className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm font-mono"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (8+ characters)"
              className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] px-3 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setResetStep('request')}
                className="min-h-[42px] rounded-full border border-[#D4CBB8] px-4 text-xs font-semibold cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={resetBusy}
                className="flex-1 min-h-[42px] rounded-full bg-[#0F241D] text-xs font-bold text-white cursor-pointer"
              >
                {resetBusy ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register: signup } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    try {
      const { data } = await apiRequest<{ sent: boolean; message: string; dev_reset_token?: string }>(
        '/auth/forgot-password',
        { method: 'POST', body: JSON.stringify({ email: resetEmail }) },
      );
      if (data.dev_reset_token) {
        setResetToken(data.dev_reset_token);
      }
      setResetStep('confirm');
      pushToast(data.message);
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Could not request reset', 'error');
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, new_password: newPassword }),
      });
      pushToast('Password reset successfully. Please sign in.');
      setForgotOpen(false);
      setResetStep('request');
      setResetToken('');
      setNewPassword('');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Password reset failed', 'error');
    } finally {
      setResetBusy(false);
    }
  };

  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (vals: z.infer<typeof registerSchema>) => {
    setBusy(true);
    try {
      await signup(vals.name, vals.email, vals.phone, vals.password);
      pushToast('Account created successfully');
      navigate('/account');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Registration failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-page py-12 sm:py-16 max-w-md">
      <SeoHead title="Create Account | Ayuntra Nutrition" description="Register for faster checkout and order tracking." canonicalPath="/register" />
      <div className="rounded-3xl border border-[#E2D8C4] bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-1">
          <UserCheck className="h-8 w-8 mx-auto text-[#0F241D]" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">Create Account</h1>
          <p className="text-xs sm:text-sm text-[#4D5E57]">Track deliveries, save rituals, and manage subscriptions</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#111D18] mb-1">Full Name</label>
            <input {...register('name')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
            {errors.name && <p className="text-xs text-red-700 mt-1">{errors.name.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111D18] mb-1">Email</label>
            <input type="email" {...register('email')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
            {errors.email && <p className="text-xs text-red-700 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111D18] mb-1">Phone</label>
            <input {...register('phone')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
            {errors.phone && <p className="text-xs text-red-700 mt-1">{errors.phone.message}</p>}
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[#111D18]">Password</label>
              <button
                type="button"
                onClick={() => {
                  setResetStep('request');
                  setForgotOpen(true);
                }}
                className="text-xs font-semibold text-[#9F5B2A] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <input type="password" {...register('password')} className="w-full min-h-[44px] rounded-xl border border-[#D4CBB8] px-3.5 text-sm" />
            {errors.password && <p className="text-xs text-red-700 mt-1">{errors.password.message}</p>}
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[46px] w-full rounded-full bg-[#0F241D] text-sm font-bold text-white hover:bg-[#18352B] cursor-pointer"
          >
            {busy ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-xs sm:text-sm text-[#4D5E57]">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-[#0F241D] underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
};
