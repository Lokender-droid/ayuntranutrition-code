import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SeoHead } from '../components/ui/SeoHead';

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
  const [busy, setBusy] = useState(false);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (vals: z.infer<typeof loginSchema>) => {
    setBusy(true);
    try {
      const user = await login(vals.email, vals.password);
      pushToast(`Welcome back, ${user.name}`);
      navigate(user.capabilities.includes('ayuntra_access_admin') ? '/admin' : '/account');
    } catch (err: unknown) {
      pushToast(err instanceof Error ? err.message : 'Login failed', 'error');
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
      <SeoHead title="Sign In | Ayuntra Nutrition" description="Sign in to manage orders, wishlist, or Admin CMS." canonicalPath="/login" />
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
            <label className="block text-xs font-semibold text-[#111D18] mb-1">Password</label>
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
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register: signup } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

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
            <label className="block text-xs font-semibold text-[#111D18] mb-1">Password</label>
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
