const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export function validateEmail(value) {
  const email = String(value || '').trim();
  if (!email) return { valid: false, error: 'Email là bắt buộc' };
  if (/\s/.test(email)) return { valid: false, error: 'Email không được chứa khoảng trắng' };
  if (email.length > 254) return { valid: false, error: 'Email quá dài' };
  if (!EMAIL_REGEX.test(email)) return { valid: false, error: 'Email chưa đúng định dạng' };
  const domain = email.split('@')[1] || '';
  const tld = domain.split('.').pop() || '';
  if (!/^[A-Za-z]{2,}$/.test(tld)) return { valid: false, error: 'Email chưa đúng định dạng' };
  return { valid: true, error: '' };
}

export function evaluatePassword(value) {
  const password = String(value || '');
  const checks = {
    length8: password.length >= 8,
    lower: /[a-z]/.test(password),
    upper: /[A-Z]/.test(password),
    digit: /\d/.test(password),
    symbol: /[^A-Za-z0-9\s]/.test(password),
    noSpace: password.length > 0 && !/\s/.test(password)
  };
  const passed = Object.values(checks).filter(Boolean).length;
  const acceptable = passed === Object.keys(checks).length;
  const level = !acceptable ? 'weak' : password.length >= 12 ? 'strong' : 'medium';
  return { checks, passed, acceptable, level, length: password.length };
}

export function getPasswordError(value) {
  const result = evaluatePassword(value);
  if (!value) return 'Mật khẩu là bắt buộc';
  if (!result.acceptable) return 'Mật khẩu chưa đủ mạnh';
  return '';
}
