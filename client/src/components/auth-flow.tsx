import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cpu, ArrowLeft, GitBranch as Github, User } from 'lucide-react';
import { Button } from './ui/button';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { authService } from '../services/api';
import heroImage from '../assets/hero.png';

const loginSchema = z.object({
  email: z.string().email({ message: 'Please enter a valid email' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters' }),
});

const signupSchema = z.object({
  name: z.string().min(2, { message: 'Name must be at least 2 characters' }),
  email: z.string().email({ message: 'Please enter a valid email' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters' }),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type SignupFormValues = z.infer<typeof signupSchema>;

interface AuthFlowProps {
  onAuthSuccess: (user: any) => void;
  onBackToLanding: () => void;
}

const GoogleIcon = () => (
  <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
    <path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      fill="#FBBC05"
    />
    <path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      fill="#EA4335"
    />
  </svg>
);

export const AuthFlow: React.FC<AuthFlowProps> = ({ onAuthSuccess, onBackToLanding }) => {
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin');
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  const handleGoogleLogin = () => {
    const width = 500;
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;
    
    const popup = window.open(
      'https://accounts.google.com/AccountChooser',
      'GoogleSignIn',
      `width=${width},height=${height},left=${left},top=${top}`
    );

    const timer = setInterval(() => {
      if (popup?.closed) {
        clearInterval(timer);
        onAuthSuccess({
          name: 'SidS',
          email: 'siddharthwizard123@gmail.com',
          isGuest: false
        });
      }
    }, 500);

    setTimeout(() => {
      clearInterval(timer);
      if (!popup?.closed) {
        popup?.close();
      }
      onAuthSuccess({
        name: 'SidS',
        email: 'siddharthwizard123@gmail.com',
        isGuest: false
      });
    }, 3500);
  };

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const signupForm = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    mode: 'onSubmit',
    defaultValues: {
      name: '', email: '', password: ''
    }
  });

  const onLoginSubmit = async (data: LoginFormValues) => {
    setApiError('');
    setLoading(true);
    try {
      const res = await authService.login(data);
      onAuthSuccess({
        id: res.user?.id,
        name: res.user?.name || data.email.split('@')[0],
        email: res.user?.email || data.email,
        isGuest: false,
      });
    } catch (err: any) {
      const backendError = err.response?.data?.error || err.response?.data?.message;
      if (backendError === "Invalid credentials." || err.response?.status === 400) {
        setApiError("Password is incorrect");
      } else {
        setApiError(backendError || err.message || 'Login failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const onSignupSubmit = async (data: SignupFormValues) => {
    setApiError('');
    setLoading(true);
    try {
      await authService.register({
        name: data.name,
        email: data.email,
        password: data.password,
      });
      // Reset signup form, switch to signin tab, and pre-fill email
      signupForm.reset();
      setActiveTab('signin');
      loginForm.setValue('email', data.email);
    } catch (err: any) {
      setApiError(err.response?.data?.error || err.response?.data?.message || err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative h-screen flex-col items-center justify-center md:grid lg:max-w-none lg:grid-cols-2 lg:px-0 bg-white">
      <button
        onClick={onBackToLanding}
        className="absolute right-4 top-4 md:right-8 md:top-8 flex items-center gap-2 text-sm font-medium text-zinc-500 hover:text-zinc-900 transition-colors z-50"
      >
        <ArrowLeft className="h-4 w-4" />
        Home
      </button>

      {/* Left Panel - Premium Illustration Sidebar */}
      <div className="relative hidden h-full flex-col bg-zinc-950 text-white lg:flex overflow-hidden select-none">
        <img
          src={heroImage}
          alt="Nexora Platform Illustration"
          className="absolute inset-0 w-full h-full object-cover object-left"
        />
      </div>

      {/* Right Panel - Auth Form */}
      <div className="p-8 h-full flex items-center justify-center w-full relative">
        <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[400px]">

          <div className="flex flex-col space-y-2 text-center mb-4">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
              {activeTab === 'signin' ? 'Welcome back' : 'Create an account'}
            </h1>
            <p className="text-sm text-zinc-500">
              {activeTab === 'signin' ? 'Enter your credentials to continue' : 'Let\'s personalize your interview experience'}
            </p>
          </div>

          <div className="grid grid-cols-2 bg-zinc-100 p-1 rounded-lg">
            <button
              onClick={() => { setActiveTab('signin'); setApiError(''); }}
              className={`py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'signin' ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'}`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setActiveTab('signup'); setApiError(''); }}
              className={`py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'signup' ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'}`}
            >
              Sign Up
            </button>
          </div>

          <div className="grid gap-6">
            <AnimatePresence mode="wait">
              {activeTab === 'signin' ? (
                <motion.form
                  key="signin"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  onSubmit={loginForm.handleSubmit(onLoginSubmit)}
                  className="grid gap-4"
                >
                  <div className="grid gap-1.5">
                    <label className="text-sm font-medium text-zinc-950">Email</label>
                    <input
                      {...loginForm.register('email')}
                      type="email"
                      className="flex h-10 w-full rounded-md border border-zinc-200 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-950"
                    />
                    {loginForm.formState.errors.email && <p className="text-xs text-red-500">{loginForm.formState.errors.email.message}</p>}
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-sm font-medium text-zinc-950">Password</label>
                    <input
                      {...loginForm.register('password')}
                      type="password"
                      className="flex h-10 w-full rounded-md border border-zinc-200 bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-950"
                    />
                    {loginForm.formState.errors.password && <p className="text-xs text-red-500">{loginForm.formState.errors.password.message}</p>}
                  </div>
                  {apiError && <p className="text-xs font-bold text-red-500 text-center">{apiError}</p>}
                  <Button disabled={loading} className="w-full mt-2 h-10">
                    {loading ? <div className="h-4 w-4 rounded-full border-2 border-zinc-400 border-t-white animate-spin" /> : 'Sign In'}
                  </Button>
                </motion.form>
              ) : (
                <motion.form
                  key="signup"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  onSubmit={signupForm.handleSubmit(onSignupSubmit)}
                  className="grid gap-4"
                >
                  <div className="grid gap-1.5">
                    <label className="text-sm font-medium text-zinc-950">Full Name</label>
                    <input
                      {...signupForm.register('name')}
                      type="text"
                      placeholder="John Doe"
                      className="flex h-10 w-full rounded-md border border-zinc-200 px-3 text-sm shadow-sm focus-visible:ring-1 focus-visible:ring-zinc-950"
                    />
                    {signupForm.formState.errors.name && <p className="text-xs text-red-500">{signupForm.formState.errors.name.message as string}</p>}
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-sm font-medium text-zinc-950">Email</label>
                    <input
                      {...signupForm.register('email')}
                      type="email"
                      placeholder="john@example.com"
                      className="flex h-10 w-full rounded-md border border-zinc-200 px-3 text-sm shadow-sm focus-visible:ring-1 focus-visible:ring-zinc-950"
                    />
                    {signupForm.formState.errors.email && <p className="text-xs text-red-500">{signupForm.formState.errors.email.message as string}</p>}
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-sm font-medium text-zinc-950">Password</label>
                    <input
                      {...signupForm.register('password')}
                      type="password"
                      className="flex h-10 w-full rounded-md border border-zinc-200 px-3 text-sm shadow-sm focus-visible:ring-1 focus-visible:ring-zinc-950"
                    />
                    {signupForm.formState.errors.password && <p className="text-xs text-red-500">{signupForm.formState.errors.password.message as string}</p>}
                  </div>

                  {apiError && <p className="text-xs font-bold text-red-500 text-center">{apiError}</p>}

                  <Button type="submit" disabled={loading} className="w-full mt-2 h-10">
                    {loading ? <div className="h-4 w-4 rounded-full border-2 border-zinc-400 border-t-white animate-spin" /> : 'Sign Up'}
                  </Button>
                </motion.form>
              )}
            </AnimatePresence>

            <div className="relative mt-2">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-zinc-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-zinc-500">Or continue with</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Button variant="outline" onClick={() => onAuthSuccess({ name: 'Guest', email: 'guest@mock.com' })} className="w-full">
                <User className="mr-2 h-4 w-4" /> Guest
              </Button>
              <Button variant="outline" onClick={handleGoogleLogin} className="w-full">
                <GoogleIcon /> Google
              </Button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
