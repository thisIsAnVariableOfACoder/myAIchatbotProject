import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { IS_OFFLINE } from '../config';
import { api } from '../api';
import { useNavigate } from 'react-router-dom';
import { evaluatePassword, validateEmail } from '../authValidation';
import { useLanguage } from '../i18n';

function EyeIcon({ hidden }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      {hidden ? (
        <>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.6 5.2A9.8 9.8 0 0121 12a10.4 10.4 0 01-3 3.9M6.6 6.9A10.2 10.2 0 003 12a9.8 9.8 0 0011.3 6.3" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.9 9.9a3 3 0 004.2 4.2" />
        </>
      ) : (
        <>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

export default function Auth() {
  const { login, user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [retypePassword, setRetypePassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showRetypePassword, setShowRetypePassword] = useState(false);
  const [userType, setUserType] = useState('high_school');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const emailValidation = useMemo(() => validateEmail(identifier), [identifier]);
  const passwordStrength = useMemo(() => evaluatePassword(password), [password]);
  const passwordsMatch = retypePassword.length > 0 && retypePassword === password;
  const passwordsMismatch = retypePassword.length > 0 && retypePassword !== password;
  const canRegister = emailValidation.valid && passwordStrength.acceptable && passwordsMatch;

  function localizeServerError(message, fallbackKey) {
    const raw = String(message || '').trim();
    if (!raw) return t(fallbackKey);
    if (raw === 'Email chưa đúng định dạng' || raw === 'Email là bắt buộc' || raw.includes('Email không được chứa khoảng trắng') || raw.includes('Email quá dài')) {
      if (raw === 'Email là bắt buộc') return t('auth.emailRequired');
      if (raw.includes('khoảng trắng')) return t('auth.emailSpace');
      if (raw.includes('quá dài')) return t('auth.emailLong');
      return t('auth.emailInvalid');
    }
    if (raw.startsWith('Mật khẩu chưa đủ mạnh')) return t('auth.passwordWeak');
    if (raw === 'Mật khẩu nhập lại không khớp') return t('auth.passwordMismatch');
    if (raw === 'Tài khoản đã tồn tại') return t('auth.accountExists');
    if (raw === 'Mật khẩu là bắt buộc') return t('auth.passwordRequired');
    return raw;
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError('');
    if (nextMode === 'register' && !username && identifier) {
      setUsername(identifier);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    setError('');

    if (mode === 'register') {
      if (!identifier.trim()) {
        setError(t('auth.emailRequired'));
        return;
      }
      if (!emailValidation.valid) {
        setError(localizeServerError(emailValidation.error, 'auth.emailInvalid'));
        return;
      }
      if (!password) {
        setError(t('auth.passwordRequired'));
        return;
      }
      if (!passwordStrength.acceptable) {
        setError(t('auth.passwordWeak'));
        return;
      }
      if (retypePassword !== password) {
        setError(t('auth.passwordMismatch'));
        return;
      }
    }

    setSubmitting(true);

    try {
      let body;

      if (mode === 'login') {
        body = {
          email: identifier,
          username: identifier,
          password
        };
      } else {
        body = {
          email: identifier.trim(),
          username: username.trim() || identifier.trim(),
          password,
          confirm_password: retypePassword,
          user_type: userType
        };
      }

      const json = mode === 'login'
        ? await api.login(body)
        : await api.register(body);

      if (!json?.success) {
        setError(localizeServerError(json?.error, mode === 'login' ? 'auth.loginFailed' : 'auth.registerFailed'));
        return;
      }

      login(json.data);
      try {
        sessionStorage.setItem('authSuccessNotice', mode === 'login' ? 'login' : 'register');
      } catch {
        // sessionStorage unavailable (private mode) — notice is best-effort.
      }
      navigate('/');
    } catch (err) {
      setError(err?.message || t('auth.loginError'));
    } finally {
      setSubmitting(false);
    }
  }

  if (user) {
    return (
      <div className="max-w-md mx-auto card card-elevated p-6 text-center" data-i18n-skip>
        <div className="text-lg font-semibold">{t('auth.loggedIn')}</div>
        <div className="text-sm text-[#5B5B57] mt-2">{user.username || user.email}</div>
        <button
          className="btn-primary w-full rounded-lg py-2 mt-4"
          onClick={() => navigate('/')}
        >
          {t('auth.backToChat')}
        </button>
      </div>
    );
  }

  const criteria = [
    { key: 'length8', label: t('auth.criteria.length8') },
    { key: 'lower', label: t('auth.criteria.lower') },
    { key: 'upper', label: t('auth.criteria.upper') },
    { key: 'digit', label: t('auth.criteria.digit') },
    { key: 'symbol', label: t('auth.criteria.symbol') },
    { key: 'noSpace', label: t('auth.criteria.noSpace') }
  ];
  const strengthMeta = {
    weak: { label: t('auth.weak'), className: 'border-red-200 bg-red-50 text-red-700' },
    medium: { label: t('auth.medium'), className: 'border-amber-200 bg-amber-50 text-amber-700' },
    strong: { label: t('auth.strong'), className: 'border-green-200 bg-green-50 text-green-700' }
  }[passwordStrength.level];

  return (
    <div className="max-w-md mx-auto card card-elevated p-6" data-i18n-skip>
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          className={`px-3 py-2 rounded-lg text-sm ${mode === 'login' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => switchMode('login')}
        >
          {t('auth.login')}
        </button>
        <button
          type="button"
          className={`px-3 py-2 rounded-lg text-sm ${mode === 'register' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => switchMode('register')}
        >
          {t('auth.register')}
        </button>
      </div>
      {IS_OFFLINE && (
        <div className="mb-3 text-xs text-[#B91C1C]">
          {t('auth.offlineDemo')}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="text-xs text-[#5B5B57]" htmlFor="identifier">
            {mode === 'login' ? t('auth.emailOrUsername') : t('auth.email')}
          </label>
          <input
            id="identifier"
            className="input-elevated mt-1 w-full px-3 py-2 text-sm"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={mode === 'login' ? t('auth.identifierPlaceholder') : t('auth.emailPlaceholder')}
            autoComplete="email"
          />
          {mode === 'register' && identifier.trim() && (
            <div className={`mt-1 text-xs ${emailValidation.valid ? 'text-green-700' : 'text-red-600'}`}>
              {emailValidation.valid ? `✓ ${t('auth.emailValid')}` : `✕ ${localizeServerError(emailValidation.error, 'auth.emailInvalid')}`}
            </div>
          )}
        </div>
        {mode === 'register' && (
          <div>
            <label className="text-xs text-[#5B5B57]" htmlFor="username">{t('auth.usernameOptional')}</label>
            <input
              id="username"
              className="input-elevated mt-1 w-full px-3 py-2 text-sm"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t('auth.usernamePlaceholder')}
              autoComplete="username"
            />
          </div>
        )}
        <div>
          <label className="text-xs text-[#5B5B57]" htmlFor="password">{t('auth.password')}</label>
          <div className="relative mt-1">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              className="input-elevated w-full px-3 py-2 pr-11 text-sm"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              title={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-[#5B5B57] hover:text-[var(--c-primary)]"
            >
              <EyeIcon hidden={showPassword} />
            </button>
          </div>

          {mode === 'register' && (
            <div className="mt-2 rounded-lg border border-[#E8E2D8] bg-[#FFFDF8] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#5B5B57]">{t('auth.strength')}</span>
                <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${strengthMeta.className}`}>
                  {strengthMeta.label}
                </span>
              </div>
              <ul className="space-y-1">
                {criteria.map((criterion) => {
                  const ok = Boolean(passwordStrength.checks[criterion.key]);
                  return (
                    <li key={criterion.key} className={`flex items-center gap-2 text-xs ${ok ? 'text-green-700' : 'text-red-600'}`}>
                      <span aria-hidden="true" className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {ok ? '✓' : '✕'}
                      </span>
                      <span>{criterion.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {mode === 'register' && (
          <div>
            <label className="text-xs text-[#5B5B57]" htmlFor="retypePassword">{t('auth.retypePassword')}</label>
            <div className="relative mt-1">
              <input
                id="retypePassword"
                type={showRetypePassword ? 'text' : 'password'}
                className="input-elevated w-full px-3 py-2 pr-11 text-sm"
                value={retypePassword}
                onChange={(e) => setRetypePassword(e.target.value)}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowRetypePassword((v) => !v)}
                aria-label={showRetypePassword ? t('auth.hidePassword') : t('auth.showPassword')}
                title={showRetypePassword ? t('auth.hidePassword') : t('auth.showPassword')}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[#5B5B57] hover:text-[var(--c-primary)]"
              >
                <EyeIcon hidden={showRetypePassword} />
              </button>
            </div>
            {retypePassword.length > 0 && (
              <div className={`mt-1 text-xs ${passwordsMatch ? 'text-green-700' : 'text-red-600'}`}>
                {passwordsMatch ? `✓ ${t('auth.passwordMatch')}` : `✕ ${t('auth.passwordMismatch')}`}
              </div>
            )}
          </div>
        )}

        {mode === 'register' && (
          <div>
            <label className="text-xs text-[#5B5B57]" htmlFor="userType">{t('auth.userType')}</label>
            <select
              id="userType"
              className="input-elevated mt-1 w-full px-3 py-2 text-sm"
              value={userType}
              onChange={(e) => setUserType(e.target.value)}
            >
              <option value="high_school">{t('auth.highSchool')}</option>
              <option value="university">{t('auth.university')}</option>
              <option value="professional">{t('auth.professional')}</option>
            </select>
            <div className="mt-2 text-[11px] text-[#5B5B57]">{t('auth.adminFixed')}</div>
          </div>
        )}
        <button
          className="btn-primary w-full rounded-lg py-2 disabled:cursor-not-allowed disabled:opacity-60"
          type="submit"
          disabled={submitting || (mode === 'register' && !canRegister)}
        >
          {submitting ? t('auth.processing') : (mode === 'login' ? t('auth.login') : t('auth.register'))}
        </button>
      </form>
      {error && <div className="mt-3 text-xs text-[#D64545]">{error}</div>}
    </div>
  );
}
