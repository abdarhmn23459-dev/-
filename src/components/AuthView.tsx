import React, { useState } from 'react';
import { Bike, Car, Eye, EyeOff, Lock, Mail, MapPin, Moon, Phone, Settings, ShoppingBag, Sun, Truck, User } from 'lucide-react';
import { useMarket } from '../context/MarketContext';
import type { VehicleType } from '../types/market';

type AuthMode = 'login' | 'signup';
type SignupAccountType = 'customer' | 'agent';

export function AuthView({ onOpenSettings }: { onOpenSettings: () => void }) {
  const {
    storeSettings,
    resolvedTheme,
    toggleDarkMode,
    signInWithCredentials,
    registerCustomer,
    registerAgentApplication,
    signInWithGoogle,
    signInWithFacebook,
  } = useMarket();

  const [mode, setMode] = useState<AuthMode>('login');
  const [signupType, setSignupType] = useState<SignupAccountType>('customer');

  // Login form
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPwd, setShowLoginPwd] = useState(false);

  // Customer signup form
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custPassword, setCustPassword] = useState('');
  const [showCustPwd, setShowCustPwd] = useState(false);

  // Agent application form
  const [agentName, setAgentName] = useState('');
  const [agentPhone, setAgentPhone] = useState('');
  const [agentArea, setAgentArea] = useState('');
  const [agentVehicle, setAgentVehicle] = useState<VehicleType>('moto');
  const [agentEmail, setAgentEmail] = useState('');
  const [agentPassword, setAgentPassword] = useState('');
  const [showAgentPwd, setShowAgentPwd] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [busy, setBusy] = useState(false);

  const clearError = () => {
    if (errorMsg) setErrorMsg('');
    if (errorCode) setErrorCode('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    clearError();
    setBusy(true);
    try {
      const res = await signInWithCredentials(loginIdentifier, loginPassword);
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
        setErrorCode(res.code || '');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCustomerSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    clearError();
    setBusy(true);
    try {
      const res = await registerCustomer({
        name: custName,
        phone: custPhone,
        email: custEmail,
        password: custPassword,
      });
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
        setErrorCode(res.code || '');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAgentSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    clearError();
    setBusy(true);
    try {
      const res = await registerAgentApplication({
        name: agentName,
        phone: agentPhone,
        area: agentArea,
        vehicle: agentVehicle,
        email: agentEmail,
        password: agentPassword,
      });
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
        setErrorCode(res.code || '');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (busy) return;
    clearError();
    setBusy(true);
    try {
      const res = await signInWithGoogle();
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
        setErrorCode(res.code || '');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleFacebookLogin = async () => {
    if (busy) return;
    clearError();
    setBusy(true);
    try {
      const res = await signInWithFacebook();
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
        setErrorCode(res.code || '');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f0f2f5] dark:bg-[#0B1220] flex flex-col justify-between transition-colors duration-150">
      {/* Minimal clean top bar */}
      <div className="max-w-5xl w-full mx-auto px-3 sm:px-6 pt-2 sm:pt-4 flex items-center justify-between gap-2">
        <div className="text-sm sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 font-display">
          {storeSettings.storeName}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={resolvedTheme === 'dark' ? 'التبديل إلى الوضع الأبيض' : 'التبديل إلى الوضع الليلي'}
            title={resolvedTheme === 'dark' ? 'الوضع الأبيض' : 'الوضع الليلي'}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] flex items-center justify-center text-slate-700 dark:text-amber-300 hover:bg-slate-50 dark:hover:bg-[#223252] transition-colors"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="إعدادات الصوت والعرض"
            className="inline-flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-white dark:bg-[#19253D] border border-slate-200 dark:border-[#24324D] text-[10px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#223252] transition-colors"
          >
            <Settings className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>إعدادات العرض والصوت</span>
          </button>
        </div>
      </div>

      {/* Facebook-style two-column responsive layout */}
      <main className="max-w-5xl w-full mx-auto px-3 sm:px-6 py-2 sm:py-10 flex-1 flex items-center">
        <div className="w-full grid lg:grid-cols-12 gap-2.5 sm:gap-8 lg:gap-12 items-center">
          {/* Brand introduction column */}
          <div className="lg:col-span-6 space-y-0.5 sm:space-y-4 text-center lg:text-right">
            <h1 className="text-xl sm:text-4xl lg:text-5xl font-extrabold text-orange-600 dark:text-orange-500 tracking-tight font-display">
              {storeSettings.storeName}
            </h1>
            <p className="text-[11px] sm:text-lg lg:text-xl text-slate-700 dark:text-slate-300 font-medium leading-snug sm:leading-relaxed max-w-lg mx-auto lg:mx-0">
              {(storeSettings.tagline || '')
                .replace(/\s*·?\s*الدفع عند الاستلام/g, '')
                .trim() || 'اطلب من أقرب المطاعم والمحلات، أو انضم إلينا كمندوب توصيل في خطوات بسيطة.'}
            </p>
            <div className="hidden sm:block pt-2 w-full max-w-[440px] mx-auto lg:max-w-lg lg:mx-0 text-right">
              <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl shadow-sm p-4 flex items-center gap-3.5 w-full">
                <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    تسوق وتوصيل فوري
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    مئات المنتجات والمطاعم القريبة منك
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Clean Facebook-style Auth Card */}
          <div className="lg:col-span-6 w-full max-w-[440px] mx-auto">
            <div className="bg-white dark:bg-[#131D31] border border-slate-200 dark:border-[#24324D] rounded-2xl shadow-lg shadow-slate-200/60 dark:shadow-black/30 p-3 sm:p-6 space-y-2.5 sm:space-y-4">
              {/* Primary mode switcher: Login / Sign up */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-[#0B1220] rounded-xl" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => {
                    setMode('login');
                    clearError();
                  }}
                  className={`py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                    mode === 'login'
                      ? 'bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => {
                    setMode('signup');
                    clearError();
                  }}
                  className={`py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                    mode === 'signup'
                      ? 'bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  إنشاء حساب جديد
                </button>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 px-3 py-2 text-xs font-bold text-red-700 dark:text-red-300 leading-relaxed space-y-2"
                >
                  <div>{errorMsg}</div>
                  {errorCode === 'auth/operation-not-allowed' && (
                    <button
                      type="button"
                      onClick={() => void handleGoogleLogin()}
                      className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                    >
                      الدخول أو إنشاء حساب عبر Google الآن (يعمل فوراً)
                    </button>
                  )}
                </div>
              )}

              {mode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-2 sm:space-y-3" noValidate>
                  <div>
                    <label htmlFor="authLoginId" className="sr-only">
                      البريد الإلكتروني أو رقم الموبايل
                    </label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 sm:right-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="authLoginId"
                        type="text"
                        autoComplete="username"
                        value={loginIdentifier}
                        onChange={(e) => {
                          setLoginIdentifier(e.target.value);
                          clearError();
                        }}
                        placeholder="البريد الإلكتروني أو رقم الموبايل"
                        className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-9 sm:pr-10 pl-3 py-2 sm:py-2.5 text-xs sm:text-sm focus:border-[#1877F2] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="authLoginPwd" className="sr-only">
                      كلمة المرور
                    </label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 sm:right-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="authLoginPwd"
                        type={showLoginPwd ? 'text' : 'password'}
                        dir="ltr"
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => {
                          setLoginPassword(e.target.value);
                          clearError();
                        }}
                        placeholder="كلمة المرور"
                        className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-9 sm:pr-10 pl-9 sm:pl-10 py-2 sm:py-2.5 text-xs sm:text-sm focus:border-[#1877F2] focus:outline-none text-right"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPwd((v) => !v)}
                        aria-label={showLoginPwd ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {showLoginPwd ? <EyeOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2 sm:py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-extrabold text-xs sm:text-base transition-colors"
                  >
                    {busy ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}
                  </button>
                </form>
              ) : (
                <div className="space-y-2.5 sm:space-y-3">
                  {/* Two Public Registration Types Only: Customer vs Delivery Agent */}
                  <div>
                    <div className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1 sm:mb-1.5">
                      اختر نوع الحساب
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSignupType('customer');
                          clearError();
                        }}
                        className={`p-2 sm:p-3 rounded-xl border text-right transition-colors ${
                          signupType === 'customer'
                            ? 'border-orange-600 bg-orange-50/70 dark:bg-orange-500/15'
                            : 'border-slate-200 dark:border-[#24324D] hover:border-slate-300 dark:hover:border-[#34486D] bg-white dark:bg-[#19253D]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-extrabold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                          <ShoppingBag
                            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                              signupType === 'customer' ? 'text-orange-600 dark:text-orange-400' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          />
                          <span>عميل</span>
                        </div>
                        <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 sm:mt-1">
                          تصفح واطلب فوراً
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSignupType('agent');
                          clearError();
                        }}
                        className={`p-2 sm:p-3 rounded-xl border text-right transition-colors ${
                          signupType === 'agent'
                            ? 'border-orange-600 bg-orange-50/70 dark:bg-orange-500/15'
                            : 'border-slate-200 dark:border-[#24324D] hover:border-slate-300 dark:hover:border-[#34486D] bg-white dark:bg-[#19253D]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-extrabold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                          <Truck
                            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                              signupType === 'agent' ? 'text-orange-600 dark:text-orange-400' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          />
                          <span>مندوب توصيل</span>
                        </div>
                        <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 sm:mt-1">
                          تقديم طلب انضمام
                        </div>
                      </button>
                    </div>
                  </div>

                  {signupType === 'customer' ? (
                    <form onSubmit={handleCustomerSignup} className="space-y-2 sm:space-y-3" noValidate>
                      <div className="relative">
                        <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 sm:right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={custName}
                          onChange={(e) => {
                            setCustName(e.target.value);
                            clearError();
                          }}
                          placeholder="الاسم الكامل *"
                          className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-9 sm:pr-10 pl-3 py-2 sm:py-2.5 text-xs sm:text-sm focus:border-orange-600 focus:outline-none"
                        />
                      </div>

                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 sm:right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          inputMode="tel"
                          value={custPhone}
                          onChange={(e) => {
                            setCustPhone(e.target.value);
                            clearError();
                          }}
                          placeholder="رقم الموبايل (01XXXXXXXXX) *"
                          className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-9 sm:pr-10 pl-3 py-2 sm:py-2.5 text-xs sm:text-sm tabular-nums focus:border-orange-600 focus:outline-none"
                        />
                      </div>

                      <div className="relative">
                        <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 sm:right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          dir="ltr"
                          value={custEmail}
                          onChange={(e) => {
                            setCustEmail(e.target.value);
                            clearError();
                          }}
                          placeholder="البريد الإلكتروني (اختياري)"
                          className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-9 sm:pr-10 pl-3 py-2 sm:py-2.5 text-xs sm:text-sm focus:border-orange-600 focus:outline-none text-right"
                        />
                      </div>

                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 sm:right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showCustPwd ? 'text' : 'password'}
                          dir="ltr"
                          value={custPassword}
                          onChange={(e) => {
                            setCustPassword(e.target.value);
                            clearError();
                          }}
                          placeholder="كلمة المرور (6 أحرف على الأقل) *"
                          className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-9 sm:pr-10 pl-9 sm:pl-10 py-2 sm:py-2.5 text-xs sm:text-sm focus:border-orange-600 focus:outline-none text-right"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCustPwd((v) => !v)}
                          aria-label={showCustPwd ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        >
                          {showCustPwd ? <EyeOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                        </button>
                      </div>

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-2 sm:py-3 rounded-xl bg-[#42b72a] hover:bg-[#36a420] disabled:opacity-60 text-white font-extrabold text-xs sm:text-sm transition-colors"
                      >
                        {busy ? 'جاري إنشاء الحساب...' : 'إنشاء حساب عميل'}
                      </button>

                      {errorMsg && (
                        <div
                          role="status"
                          className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-[11px] font-bold text-red-700 leading-relaxed"
                        >
                          {errorMsg}
                        </div>
                      )}
                    </form>
                  ) : (
                    <form onSubmit={handleAgentSignup} className="space-y-2 sm:space-y-3" noValidate>
                      <div className="rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 px-2.5 py-1.5 sm:px-3 sm:py-2 text-[11px] sm:text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
                        سيتم مراجعة طلبك وسيتواصل معك فريقنا لتحديد موعد المقابلة واستكمال التفعيل.
                      </div>

                      <div className="relative">
                        <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 sm:right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={agentName}
                          onChange={(e) => {
                            setAgentName(e.target.value);
                            clearError();
                          }}
                          placeholder="الاسم الكامل *"
                          className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-9 sm:pr-10 pl-3 py-2 sm:py-2.5 text-xs sm:text-sm focus:border-orange-600 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="relative">
                          <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="tel"
                            inputMode="tel"
                            value={agentPhone}
                            onChange={(e) => {
                              setAgentPhone(e.target.value);
                              clearError();
                            }}
                            placeholder="01XXXXXXXXX *"
                            className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-8 sm:pr-9 pl-2 py-2 sm:py-2.5 text-xs sm:text-sm tabular-nums focus:border-orange-600 focus:outline-none"
                          />
                        </div>

                        <div className="relative">
                          <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={agentArea}
                            onChange={(e) => {
                              setAgentArea(e.target.value);
                              clearError();
                            }}
                            placeholder="منطقة العمل *"
                            className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-8 sm:pr-9 pl-2 py-2 sm:py-2.5 text-xs sm:text-sm focus:border-orange-600 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                          وسيلة التوصيل
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                          {[
                            { id: 'moto' as const, label: 'دراجة نارية', Icon: Truck },
                            { id: 'car' as const, label: 'سيارة', Icon: Car },
                            { id: 'bike' as const, label: 'دراجة هوائية', Icon: Bike },
                          ].map(({ id, label, Icon }) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setAgentVehicle(id)}
                              className={`py-1.5 sm:py-2 px-1.5 sm:px-2 rounded-xl border text-[10px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                                agentVehicle === id
                                  ? 'border-orange-600 bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300'
                                  : 'border-slate-200 dark:border-[#24324D] bg-white dark:bg-[#19253D] text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                              <span className="truncate">{label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="relative">
                        <Mail className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 sm:right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          dir="ltr"
                          value={agentEmail}
                          onChange={(e) => {
                            setAgentEmail(e.target.value);
                            clearError();
                          }}
                          placeholder="البريد الإلكتروني (اختياري)"
                          className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-9 sm:pr-10 pl-3 py-2 sm:py-2.5 text-xs sm:text-sm focus:border-orange-600 focus:outline-none text-right"
                        />
                      </div>

                      <div className="relative">
                        <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 absolute right-3 sm:right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showAgentPwd ? 'text' : 'password'}
                          dir="ltr"
                          value={agentPassword}
                          onChange={(e) => {
                            setAgentPassword(e.target.value);
                            clearError();
                          }}
                          placeholder="كلمة المرور (6 أحرف على الأقل) *"
                          className="w-full rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-9 sm:pr-10 pl-9 sm:pl-10 py-2 sm:py-2.5 text-xs sm:text-sm focus:border-orange-600 focus:outline-none text-right"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAgentPwd((v) => !v)}
                          aria-label={showAgentPwd ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                        >
                          {showAgentPwd ? <EyeOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                        </button>
                      </div>

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-2 sm:py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-extrabold text-xs sm:text-sm transition-colors"
                      >
                        {busy ? 'جاري إرسال الطلب...' : 'تقديم كمندوب توصيل'}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Social Auth Section (shown for Login & Customer Sign-Up) */}
              {(mode === 'login' || signupType === 'customer') && (
                <>
                  <div className="relative flex items-center py-0.5 sm:py-1">
                    <div className="flex-1 border-t border-slate-200 dark:border-[#24324D]" />
                    <span className="px-2.5 text-[11px] sm:text-xs font-bold text-slate-400">أو المتابعة عبر</span>
                    <div className="flex-1 border-t border-slate-200 dark:border-[#24324D]" />
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleGoogleLogin()}
                      className="w-full py-1.5 sm:py-2 px-2 sm:px-2.5 rounded-xl border border-slate-300 dark:border-[#2A3A58] bg-white dark:bg-[#19253D] hover:bg-slate-50 dark:hover:bg-[#223252] disabled:opacity-60 text-slate-800 dark:text-slate-100 text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      <span>Google</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleFacebookLogin()}
                      className="w-full py-1.5 sm:py-2 px-2 sm:px-2.5 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] disabled:opacity-60 text-white text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
                      <span>Facebook</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="py-2 sm:py-4 text-center text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
        {storeSettings.storeName} · جميع الحقوق محفوظة
      </footer>
    </div>
  );
}
