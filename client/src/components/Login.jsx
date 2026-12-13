import React, { useState, useRef, useEffect } from 'react';
import {
  Eye,
  EyeOff,
  Check,
  Lock,
  Smartphone,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Loader2,
  AlertCircle,
  MessageCircle,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const DIGIT_COUNT = 4;
const API_BASE_URL = 'http://localhost:5305/api/auth';

export default function Login() {
  const navigate = useNavigate();
  // 'login' | 'register' | 'forgot'
  const [activeTab, setActiveTab] = useState('login');
  // Inside 'login' tab: 'password' | 'otp'
  const [loginMode, setLoginMode] = useState('password');
  const [loading, setLoading] = useState(false);

  // Redirect if already authenticated
  useEffect(() => {
    const token = localStorage.getItem('aura_token');
    if (token) {
      navigate('/habit', { replace: true });
    }
  }, [navigate]);

  // ---- Login state ----
  const [loginMobile, setLoginMobile] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginPasswordVisible, setLoginPasswordVisible] = useState(false);
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [loginOtpDigits, setLoginOtpDigits] = useState(Array(DIGIT_COUNT).fill(''));

  // ---- Register state ----
  const [regMobile, setRegMobile] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpDigits, setOtpDigits] = useState(Array(DIGIT_COUNT).fill(''));
  const [verified, setVerified] = useState(false);
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordVisible, setRegPasswordVisible] = useState(false);

  // ---- Forgot Password state ----
  const [forgotMobile, setForgotMobile] = useState('');
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotOtpDigits, setForgotOtpDigits] = useState(Array(DIGIT_COUNT).fill(''));
  const [forgotVerified, setForgotVerified] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordVisible, setNewPasswordVisible] = useState(false);

  // ---- Unified Popup Toast State ----
  const [toast, setToast] = useState({ show: false, text: '', type: 'info' });
  const toastTimer = useRef(null);
  const regOtpRefs = useRef([]);
  const loginOtpRefs = useRef([]);
  const forgotOtpRefs = useRef([]);

  function showPopup(text, type = 'error', ms = 3800) {
    setToast({ show: true, text, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast((t) => ({ ...t, show: false }));
    }, ms);
  }

  function isValidMobile(v) {
    return /^[6-9]\d{9}$/.test(v);
  }

  function handleOtpChange(setter, refs, idx, value) {
    const digit = value.replace(/\D/g, '').slice(-1);
    setter((prev) => {
      const next = [...prev];
      next[idx] = digit;
      return next;
    });
    if (digit && refs.current[idx + 1]) {
      refs.current[idx + 1].focus();
    }
  }

  function handleOtpKeyDown(digits, refs, idx, e) {
    if (e.key === 'Backspace' && !digits[idx] && refs.current[idx - 1]) {
      refs.current[idx - 1].focus();
    }
  }

  // ---- 1A. Login with Password ----
  async function handleLoginSubmit(e) {
    e.preventDefault();

    if (!loginMobile.trim() || !loginPassword.trim()) {
      showPopup('Please fill all fields.');
      return;
    }

    if (!isValidMobile(loginMobile.trim())) {
      showPopup('Mobile and password not valid.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: loginMobile.trim(), password: loginPassword }),
      });
      const data = await response.json();

      if (data.success) {
        localStorage.setItem('aura_token', data.token);
        localStorage.setItem('aura_user', JSON.stringify(data.user));
        showPopup('Signed in! WhatsApp alert sent.', 'success', 1200);
        setTimeout(() => {
          navigate('/habit');
        }, 600);
      } else {
        showPopup(data.message || 'Mobile and password not valid.');
      }
    } catch (err) {
      showPopup('Cannot connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  // ---- 1B. Login with WhatsApp OTP ----
  async function handleSendLoginOtp() {
    if (!loginMobile.trim()) {
      showPopup('Please fill all fields.');
      return;
    }
    if (!isValidMobile(loginMobile.trim())) {
      showPopup('Please enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: loginMobile.trim(), purpose: 'login' }),
      });
      const data = await res.json();

      if (data.success) {
        setLoginOtpSent(true);
        setLoginOtpDigits(Array(DIGIT_COUNT).fill(''));
        showPopup('OTP sent to your WhatsApp & mobile number.', 'success');
        setTimeout(() => loginOtpRefs.current[0]?.focus(), 80);
      } else {
        showPopup(data.message || 'Failed to send OTP.');
      }
    } catch (err) {
      showPopup('Cannot connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyLoginOtp(e) {
    e.preventDefault();
    const entered = loginOtpDigits.join('');
    if (!loginMobile.trim() || entered.length < DIGIT_COUNT) {
      showPopup('Please fill all fields.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: loginMobile.trim(),
          otp: entered,
          purpose: 'login',
        }),
      });
      const data = await res.json();

      if (data.success && data.token) {
        localStorage.setItem('aura_token', data.token);
        localStorage.setItem('aura_user', JSON.stringify(data.user));
        showPopup('Signed in via WhatsApp OTP!', 'success', 1200);
        setTimeout(() => {
          navigate('/habit');
        }, 600);
      } else {
        showPopup(data.message || 'Invalid OTP code.');
      }
    } catch (err) {
      showPopup('Cannot connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  // ---- 2. Register Flow ----
  async function handleSendOtp() {
    if (!regMobile.trim()) {
      showPopup('Please fill all fields.');
      return;
    }
    if (!isValidMobile(regMobile.trim())) {
      showPopup('Please enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: regMobile.trim(), purpose: 'register' }),
      });
      const data = await res.json();

      if (data.success) {
        setOtpSent(true);
        setOtpDigits(Array(DIGIT_COUNT).fill(''));
        showPopup('OTP sent to your WhatsApp & mobile number.', 'success');
        setTimeout(() => regOtpRefs.current[0]?.focus(), 80);
      } else {
        showPopup(data.message || 'Failed to send OTP.');
      }
    } catch (err) {
      showPopup('Cannot connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    const entered = otpDigits.join('');
    if (!entered || entered.length < DIGIT_COUNT) {
      showPopup('Please fill all fields.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: regMobile.trim(), otp: entered, purpose: 'register' }),
      });
      const data = await res.json();

      if (data.success) {
        setVerified(true);
        showPopup('Mobile number verified successfully.', 'success');
      } else {
        showPopup(data.message || 'Invalid OTP code.');
      }
    } catch (err) {
      showPopup('Cannot connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();

    if (!regMobile.trim() || !regPassword.trim()) {
      showPopup('Please fill all fields.');
      return;
    }
    if (!verified) {
      showPopup('Please verify OTP first.');
      return;
    }
    if (regPassword.length < 6) {
      showPopup('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: regMobile.trim(), password: regPassword }),
      });
      const data = await res.json();

      if (data.success) {
        showPopup('Account registered! WhatsApp welcome sent. Please sign in.', 'success', 3200);
        setLoginMobile(regMobile.trim());
        setLoginPassword('');
        setLoginMode('password');
        setRegMobile('');
        setRegPassword('');
        setOtpSent(false);
        setVerified(false);
        setOtpDigits(Array(DIGIT_COUNT).fill(''));
        setActiveTab('login');
      } else {
        showPopup(data.message || 'Registration failed. Please try again.');
      }
    } catch (err) {
      showPopup('Cannot connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  // ---- 3. Forgot / Reset Password Flow ----
  async function handleSendForgotOtp() {
    if (!forgotMobile.trim()) {
      showPopup('Please fill all fields.');
      return;
    }
    if (!isValidMobile(forgotMobile.trim())) {
      showPopup('Please enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: forgotMobile.trim(), purpose: 'reset' }),
      });
      const data = await res.json();

      if (data.success) {
        setForgotOtpSent(true);
        setForgotOtpDigits(Array(DIGIT_COUNT).fill(''));
        showPopup('OTP sent to your WhatsApp & mobile number.', 'success');
        setTimeout(() => forgotOtpRefs.current[0]?.focus(), 80);
      } else {
        showPopup(data.message || 'Failed to send OTP.');
      }
    } catch (err) {
      showPopup('Cannot connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyForgotOtp() {
    const entered = forgotOtpDigits.join('');
    if (!entered || entered.length < DIGIT_COUNT) {
      showPopup('Please fill all fields.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: forgotMobile.trim(),
          otp: entered,
          purpose: 'reset',
        }),
      });
      const data = await res.json();

      if (data.success) {
        setForgotVerified(true);
        showPopup('Mobile verified. Set your new password.', 'success');
      } else {
        showPopup(data.message || 'Invalid OTP code.');
      }
    } catch (err) {
      showPopup('Cannot connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPasswordSubmit(e) {
    e.preventDefault();
    if (!forgotMobile.trim() || !newPassword.trim()) {
      showPopup('Please fill all fields.');
      return;
    }
    if (newPassword.length < 6) {
      showPopup('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: forgotMobile.trim(), newPassword }),
      });
      const data = await res.json();

      if (data.success) {
        showPopup('Password reset successfully. Please sign in.', 'success', 3000);
        setLoginMobile(forgotMobile.trim());
        setLoginPassword('');
        setForgotMobile('');
        setNewPassword('');
        setForgotOtpSent(false);
        setForgotVerified(false);
        setForgotOtpDigits(Array(DIGIT_COUNT).fill(''));
        setActiveTab('login');
        setLoginMode('password');
      } else {
        showPopup(data.message || 'Password reset failed.');
      }
    } catch (err) {
      showPopup('Cannot connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const weekLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const inputRowBase =
    'flex items-center border border-slate-200 rounded-xl bg-slate-50/70 overflow-hidden transition-all focus-within:border-indigo-600 focus-within:ring-4 focus-within:ring-indigo-600/10 focus-within:bg-white shadow-sm';
  const btnBase =
    'w-full py-3.5 rounded-xl font-bold text-sm tracking-wide transition active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer';
  const btnPrimary =
    'text-white bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 shadow-[0_10px_20px_-5px_rgba(79,70,229,0.5)] hover:shadow-[0_15px_25px_-5px_rgba(79,70,229,0.65)] disabled:opacity-50 disabled:cursor-not-allowed';
  const btnSecondary =
    'bg-white border-2 border-indigo-600 text-indigo-700 hover:bg-indigo-50 mt-2 font-semibold';
  const linkBtn = 'text-indigo-600 font-semibold text-[13px] hover:underline cursor-pointer';

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-3 sm:p-6 md:p-10 bg-gradient-to-br from-indigo-950 via-[#101935] to-[#0b1021] relative overflow-hidden">
      {/* Ambient background glows */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-indigo-600/25 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-blue-600/20 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative w-full max-w-[960px] bg-white rounded-3xl grid grid-cols-1 md:grid-cols-[0.9fr_1fr] overflow-hidden shadow-2xl border border-slate-100">
        {/* Left Decorative Brand Panel */}
        <section className="relative bg-gradient-to-br from-indigo-700 via-indigo-600 to-[#0e1e47] text-white p-7 sm:p-10 flex flex-col justify-between overflow-hidden">
          <span className="absolute w-[300px] h-[300px] rounded-full bg-white/[0.05] -right-24 -top-24 pointer-events-none" />
          <span className="absolute w-[200px] h-[200px] rounded-full bg-amber-400/20 -left-16 -bottom-16 blur-2xl pointer-events-none" />

          <div className="flex items-center gap-2.5 font-bold text-base relative z-10">
            <div className="w-8 h-8 rounded-xl bg-amber-400 flex items-center justify-center shadow-lg shadow-amber-400/30">
              <Sparkles size={18} className="text-indigo-950" />
            </div>
            <span>Aura Habit</span>
          </div>

          <div className="my-6 sm:my-auto relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-emerald-400/20 text-emerald-200 border border-emerald-400/30 mb-4">
              <MessageCircle size={13} /> WhatsApp Smart Reminders
            </span>
            <h1 className="font-extrabold text-3xl sm:text-4xl leading-tight tracking-tight mb-3">
              Daily Streak & Routine
            </h1>
            <p className="text-[13.5px] leading-relaxed text-indigo-100/90 max-w-[34ch]">
              Schedule your habits with Start & End times and get WhatsApp alerts 5 minutes before every routine.
            </p>

            <div className="flex gap-2.5 mt-7 items-center bg-white/10 backdrop-blur-md p-3.5 rounded-2xl w-fit">
              {weekLabels.map((d, i) => {
                const done = i < 4;
                const today = i === 4;
                return (
                  <div key={i} className="flex flex-col items-center gap-1">
                    <span
                      className={`h-3 w-3 rounded-full transition-all ${
                        done
                          ? 'bg-amber-400 ring-2 ring-amber-400/40'
                          : today
                          ? 'bg-white ring-2 ring-white/60 animate-pulse'
                          : 'bg-white/20'
                      }`}
                    />
                    <span className="font-mono text-[10px] text-indigo-200">{d}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="text-xs text-indigo-200/80 relative z-10 hidden sm:flex items-center gap-2">
            <MessageCircle size={14} className="text-emerald-300" />
            <span>WhatsApp OTP, Login Alerts & 5-Min Habit Reminders</span>
          </div>
        </section>

        {/* Right Form Panel */}
        <section className="p-6 sm:p-10 flex flex-col justify-center bg-white">
          {/* Tab Selector (hidden in forgot password view) */}
          {activeTab !== 'forgot' && (
            <div className="inline-flex bg-slate-100 p-1 rounded-2xl mb-6 relative w-full sm:w-fit self-start">
              <button
                type="button"
                onClick={() => setActiveTab('login')}
                className={`flex-1 sm:flex-none px-6 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                  activeTab === 'login'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('register')}
                className={`flex-1 sm:flex-none px-6 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
                  activeTab === 'register'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Register
              </button>
            </div>
          )}

          {/* SIGN IN TAB */}
          {activeTab === 'login' && (
            <div className="animate-[fadeIn_0.3s_ease]">
              <div className="flex items-start justify-between gap-2 mb-1">
                <h2 className="font-extrabold text-2xl text-slate-800">Sign In to Dashboard</h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mb-5">
                {loginMode === 'password'
                  ? 'Enter your registered mobile number and password.'
                  : 'Sign in instantly using your WhatsApp verification OTP.'}
              </p>

              {/* Login Mode Switcher: Password vs WhatsApp OTP */}
              <div className="grid grid-cols-2 gap-2 mb-5 bg-slate-50 p-1 rounded-xl border border-slate-200/70">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('password');
                    setLoginOtpSent(false);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    loginMode === 'password'
                      ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/70'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Lock size={13} /> Password
                </button>
                <button
                  type="button"
                  onClick={() => setLoginMode('otp')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    loginMode === 'otp'
                      ? 'bg-white text-emerald-700 shadow-sm border border-emerald-200/70'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <MessageCircle size={13} /> WhatsApp OTP
                </button>
              </div>

              {loginMode === 'password' ? (
                <form onSubmit={handleLoginSubmit} noValidate autoComplete="off">
                  <div className="mb-4">
                    <label
                      htmlFor="loginMobile"
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    >
                      Mobile Number
                    </label>
                    <div className={inputRowBase}>
                      <div className="flex items-center gap-1 font-mono text-sm font-semibold text-slate-600 pl-3.5 pr-2.5 border-r border-slate-200 bg-slate-100/50 py-3">
                        <Smartphone size={15} className="text-indigo-600" />
                        <span>+91</span>
                      </div>
                      <input
                        id="loginMobile"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="9876543210"
                        value={loginMobile}
                        onChange={(e) => setLoginMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        className="flex-1 border-none outline-none py-3 px-3 text-sm bg-transparent text-slate-800 placeholder:text-slate-400 font-medium"
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label
                      htmlFor="loginPassword"
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    >
                      Password
                    </label>
                    <div className={inputRowBase}>
                      <Lock className="ml-3.5 text-indigo-500 shrink-0" size={16} />
                      <input
                        id="loginPassword"
                        type={loginPasswordVisible ? 'text' : 'password'}
                        placeholder="Enter password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        className="flex-1 border-none outline-none py-3 px-3 text-sm bg-transparent text-slate-800 placeholder:text-slate-400 font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setLoginPasswordVisible((v) => !v)}
                        className="text-slate-400 hover:text-indigo-600 px-3.5 cursor-pointer"
                      >
                        {loginPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-end mb-5">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMobile(loginMobile);
                        setActiveTab('forgot');
                      }}
                      className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <button type="submit" disabled={loading} className={`${btnBase} ${btnPrimary}`}>
                    {loading ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <>
                        Sign In & Open Dashboard <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyLoginOtp} noValidate autoComplete="off">
                  <div className="mb-4">
                    <label
                      htmlFor="loginOtpMobile"
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    >
                      Registered Mobile Number
                    </label>
                    <div className={inputRowBase}>
                      <div className="flex items-center gap-1 font-mono text-sm font-semibold text-slate-600 pl-3.5 pr-2.5 border-r border-slate-200 bg-slate-100/50 py-3">
                        <Smartphone size={15} className="text-emerald-600" />
                        <span>+91</span>
                      </div>
                      <input
                        id="loginOtpMobile"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="9876543210"
                        value={loginMobile}
                        onChange={(e) => setLoginMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        disabled={loginOtpSent}
                        className="flex-1 border-none outline-none py-3 px-3 text-sm bg-transparent text-slate-800 placeholder:text-slate-400 font-medium disabled:text-slate-400"
                      />
                    </div>
                    {!loginOtpSent && (
                      <button
                        type="button"
                        onClick={handleSendLoginOtp}
                        disabled={loading}
                        className={`${btnBase} bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 mt-3`}
                      >
                        {loading ? (
                          <Loader2 size={17} className="animate-spin" />
                        ) : (
                          <>
                            <MessageCircle size={17} /> Send WhatsApp OTP
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {loginOtpSent && (
                    <div className="bg-emerald-50/70 border border-emerald-200/80 p-4 rounded-2xl mb-4">
                      <div className="flex justify-between items-center mb-2">
                        <label className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
                          Enter WhatsApp OTP
                        </label>
                        <button
                          type="button"
                          onClick={handleSendLoginOtp}
                          disabled={loading}
                          className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          Resend OTP
                        </button>
                      </div>

                      <div className="flex gap-2 sm:gap-3 my-2">
                        {loginOtpDigits.map((d, i) => (
                          <input
                            key={i}
                            ref={(el) => (loginOtpRefs.current[i] = el)}
                            maxLength={1}
                            inputMode="numeric"
                            value={d}
                            onChange={(e) =>
                              handleOtpChange(setLoginOtpDigits, loginOtpRefs, i, e.target.value)
                            }
                            onKeyDown={(e) =>
                              handleOtpKeyDown(loginOtpDigits, loginOtpRefs, i, e)
                            }
                            className={`w-full aspect-square text-center border-2 rounded-xl font-mono text-xl font-extrabold outline-none bg-white text-slate-800 transition-all ${
                              d ? 'border-emerald-600 ring-2 ring-emerald-500/20' : 'border-slate-200'
                            }`}
                          />
                        ))}
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className={`${btnBase} bg-emerald-600 hover:bg-emerald-700 text-white shadow-md mt-3`}
                      >
                        {loading ? (
                          <Loader2 size={17} className="animate-spin" />
                        ) : (
                          <>
                            <ShieldCheck size={17} /> Verify & Sign In
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </form>
              )}

              <div className="mt-5 flex items-center justify-center gap-1.5 text-[11.5px] text-emerald-700 bg-emerald-50 border border-emerald-200/60 py-2 px-3 rounded-xl font-semibold">
                <MessageCircle size={14} className="shrink-0" />
                <span>WhatsApp notification enabled on sign in & habit schedules</span>
              </div>

              <p className="text-center text-xs sm:text-sm text-slate-500 mt-5">
                Don&apos;t have an account?{' '}
                <button type="button" className={linkBtn} onClick={() => setActiveTab('register')}>
                  Register with Mobile OTP
                </button>
              </p>
            </div>
          )}

          {/* REGISTER (MOBILE OTP) TAB */}
          {activeTab === 'register' && (
            <div className="animate-[fadeIn_0.3s_ease]">
              <h2 className="font-extrabold text-2xl text-slate-800 mb-1">Mobile OTP Verification</h2>
              <p className="text-xs sm:text-sm text-slate-500 mb-6">
                Verify your mobile via WhatsApp/SMS OTP, set a password and sign in.
              </p>

              {/* Step 1: Mobile Input & Send OTP */}
              <div className="mb-4">
                <label
                  htmlFor="regMobile"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  WhatsApp / Mobile Number
                </label>
                <div className={inputRowBase}>
                  <div className="flex items-center gap-1 font-mono text-sm font-semibold text-slate-600 pl-3.5 pr-2.5 border-r border-slate-200 bg-slate-100/50 py-3">
                    <Smartphone size={15} className="text-indigo-600" />
                    <span>+91</span>
                  </div>
                  <input
                    id="regMobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="9876543210"
                    value={regMobile}
                    onChange={(e) => setRegMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    disabled={otpSent}
                    className="flex-1 border-none outline-none py-3 px-3 text-sm bg-transparent text-slate-800 placeholder:text-slate-400 font-medium disabled:text-slate-400"
                  />
                  {verified && <Check size={18} className="text-emerald-600 mr-3" />}
                </div>

                {!otpSent && (
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={loading}
                    className={`${btnBase} ${btnSecondary}`}
                  >
                    {loading ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <>
                        <MessageCircle size={16} /> Send OTP (WhatsApp & SMS)
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Step 2: OTP Verification Card */}
              {otpSent && !verified && (
                <div className="bg-indigo-50/60 border border-indigo-100 p-4 rounded-2xl mb-4">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold text-indigo-900 uppercase tracking-wider">
                      Enter 4-Digit OTP
                    </label>
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={loading}
                      className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      Resend OTP
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500 mb-2">
                    Code sent to +91 {regMobile}
                  </p>

                  <div className="flex gap-2 sm:gap-3 my-2">
                    {otpDigits.map((d, i) => (
                      <input
                        key={i}
                        ref={(el) => (regOtpRefs.current[i] = el)}
                        maxLength={1}
                        inputMode="numeric"
                        value={d}
                        onChange={(e) =>
                          handleOtpChange(setOtpDigits, regOtpRefs, i, e.target.value)
                        }
                        onKeyDown={(e) => handleOtpKeyDown(otpDigits, regOtpRefs, i, e)}
                        className={`w-full aspect-square text-center border-2 rounded-xl font-mono text-xl font-extrabold outline-none bg-white text-slate-800 transition-all ${
                          d ? 'border-indigo-600 ring-2 ring-indigo-500/20' : 'border-slate-200'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    disabled={loading}
                    className={`${btnBase} ${btnPrimary} mt-3`}
                  >
                    {loading ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck size={17} /> Verify OTP
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Step 3: Verified -> Set Password & Submit Registration */}
              {verified && (
                <form onSubmit={handleRegisterSubmit} noValidate className="mt-4">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-100/80 px-3 py-1.5 rounded-full mb-3">
                    <Check size={14} strokeWidth={3} /> Mobile Verified (+91 {regMobile})
                  </div>

                  <div className="mb-4">
                    <label
                      htmlFor="regPassword"
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    >
                      Create Password
                    </label>
                    <div className={inputRowBase}>
                      <Lock className="ml-3.5 text-indigo-500 shrink-0" size={16} />
                      <input
                        id="regPassword"
                        type={regPasswordVisible ? 'text' : 'password'}
                        placeholder="At least 6 characters"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="flex-1 border-none outline-none py-3 px-3 text-sm bg-transparent text-slate-800 placeholder:text-slate-400 font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setRegPasswordVisible((v) => !v)}
                        className="text-slate-400 hover:text-indigo-600 px-3.5 cursor-pointer"
                      >
                        {regPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>

                  <button type="submit" disabled={loading} className={`${btnBase} ${btnPrimary}`}>
                    {loading ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <>
                        Complete Registration <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </form>
              )}

              <p className="text-center text-xs sm:text-sm text-slate-500 mt-6">
                Already have an account?{' '}
                <button type="button" className={linkBtn} onClick={() => setActiveTab('login')}>
                  Sign In here
                </button>
              </p>
            </div>
          )}

          {/* FORGOT PASSWORD FLOW */}
          {activeTab === 'forgot' && (
            <div className="animate-[fadeIn_0.3s_ease]">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('login');
                  setForgotOtpSent(false);
                  setForgotVerified(false);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-indigo-600 mb-4 cursor-pointer"
              >
                <ArrowLeft size={14} /> Back to Sign In
              </button>

              <div className="flex items-center gap-2 mb-1">
                <KeyRound size={20} className="text-indigo-600" />
                <h2 className="font-extrabold text-2xl text-slate-800">Reset Password</h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mb-6">
                Verify your mobile via WhatsApp OTP to set a new password.
              </p>

              <div className="mb-4">
                <label
                  htmlFor="forgotMobile"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Registered Mobile Number
                </label>
                <div className={inputRowBase}>
                  <div className="flex items-center gap-1 font-mono text-sm font-semibold text-slate-600 pl-3.5 pr-2.5 border-r border-slate-200 bg-slate-100/50 py-3">
                    <Smartphone size={15} className="text-indigo-600" />
                    <span>+91</span>
                  </div>
                  <input
                    id="forgotMobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="9876543210"
                    value={forgotMobile}
                    onChange={(e) => setForgotMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    disabled={forgotOtpSent}
                    className="flex-1 border-none outline-none py-3 px-3 text-sm bg-transparent text-slate-800 placeholder:text-slate-400 font-medium disabled:text-slate-400"
                  />
                  {forgotVerified && <Check size={18} className="text-emerald-600 mr-3" />}
                </div>

                {!forgotOtpSent && (
                  <button
                    type="button"
                    onClick={handleSendForgotOtp}
                    disabled={loading}
                    className={`${btnBase} ${btnSecondary}`}
                  >
                    {loading ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <>
                        <MessageCircle size={16} /> Send Reset OTP
                      </>
                    )}
                  </button>
                )}
              </div>

              {forgotOtpSent && !forgotVerified && (
                <div className="bg-indigo-50/60 border border-indigo-100 p-4 rounded-2xl mb-4">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold text-indigo-900 uppercase tracking-wider">
                      Enter 4-Digit OTP
                    </label>
                    <button
                      type="button"
                      onClick={handleSendForgotOtp}
                      disabled={loading}
                      className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      Resend OTP
                    </button>
                  </div>

                  <div className="flex gap-2 sm:gap-3 my-2">
                    {forgotOtpDigits.map((d, i) => (
                      <input
                        key={i}
                        ref={(el) => (forgotOtpRefs.current[i] = el)}
                        maxLength={1}
                        inputMode="numeric"
                        value={d}
                        onChange={(e) =>
                          handleOtpChange(setForgotOtpDigits, forgotOtpRefs, i, e.target.value)
                        }
                        onKeyDown={(e) =>
                          handleOtpKeyDown(forgotOtpDigits, forgotOtpRefs, i, e)
                        }
                        className={`w-full aspect-square text-center border-2 rounded-xl font-mono text-xl font-extrabold outline-none bg-white text-slate-800 transition-all ${
                          d ? 'border-indigo-600 ring-2 ring-indigo-500/20' : 'border-slate-200'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleVerifyForgotOtp}
                    disabled={loading}
                    className={`${btnBase} ${btnPrimary} mt-3`}
                  >
                    {loading ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck size={17} /> Verify OTP
                      </>
                    )}
                  </button>
                </div>
              )}

              {forgotVerified && (
                <form onSubmit={handleResetPasswordSubmit} noValidate className="mt-4">
                  <div className="mb-4">
                    <label
                      htmlFor="newPassword"
                      className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                    >
                      New Password
                    </label>
                    <div className={inputRowBase}>
                      <Lock className="ml-3.5 text-indigo-500 shrink-0" size={16} />
                      <input
                        id="newPassword"
                        type={newPasswordVisible ? 'text' : 'password'}
                        placeholder="At least 6 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="flex-1 border-none outline-none py-3 px-3 text-sm bg-transparent text-slate-800 placeholder:text-slate-400 font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setNewPasswordVisible((v) => !v)}
                        className="text-slate-400 hover:text-indigo-600 px-3.5 cursor-pointer"
                      >
                        {newPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>

                  <button type="submit" disabled={loading} className={`${btnBase} ${btnPrimary}`}>
                    {loading ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <>
                        Save New Password <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Unified Popup Notification Modal / Toast */}
      <div
        className={`fixed top-6 left-1/2 -translate-x-1/2 px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold shadow-2xl transition-all duration-300 z-50 max-w-[90vw] text-center flex items-center gap-2 border ${
          toast.type === 'error'
            ? 'bg-rose-600 text-white border-rose-700 shadow-rose-600/30'
            : toast.type === 'success'
            ? 'bg-indigo-950 text-white border-indigo-800 shadow-indigo-950/40'
            : 'bg-slate-900 text-white border-slate-800'
        } ${toast.show ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'}`}
      >
        {toast.type === 'error' && <AlertCircle size={16} className="text-white shrink-0" />}
        {toast.type === 'success' && <Check size={16} className="text-emerald-400 shrink-0" />}
        <span>{toast.text}</span>
      </div>
    </div>
  );
}
