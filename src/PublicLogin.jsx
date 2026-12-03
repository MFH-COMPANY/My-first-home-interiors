import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import './customer.css';
import './customer-overrides.css';
import './public-auth.css';

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

export default function PublicLogin() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [companies, setCompanies] = useState([]);
  const [companyId, setCompanyId] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async event => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const response = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, ...(companyId ? { companyId } : {}) }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Invalid email or password.');
      if (data.memberships?.length > 1 && !companyId) { setCompanies(data.memberships); return; }
      const membership = data.memberships?.find(item => item.companyId === companyId) || data.memberships?.[0];
      const role = data.dashboardRole || membership?.roles?.[0] || data.role || 'CLIENT';
      localStorage.setItem('mfh_access_token', data.accessToken);
      localStorage.setItem('mfh_refresh_token', data.refreshToken);
      localStorage.setItem('mfh_dashboard_role', role);
      if (companyId || membership?.companyId) localStorage.setItem('mfh_company_id', companyId || membership.companyId);
      if (['ADMIN', 'OWNER'].includes(role)) localStorage.setItem('mfh_admin_token', data.accessToken);
      else if (['MANAGER', 'VENDOR', 'DESIGNER', 'SITE_ENGINEER'].includes(role)) { localStorage.setItem('mfh_staff_token', data.accessToken); localStorage.setItem('mfh_staff_role', role); }
      window.location.assign(['ADMIN', 'OWNER', 'MANAGER', 'VENDOR', 'DESIGNER', 'SITE_ENGINEER'].includes(role) ? '/admin' : '/dashboard');
    } catch (reason) { setError(reason.message); } finally { setBusy(false); }
  };

  return <main className="customer-auth"><div className="auth-panel"><div className="customer-brand"><span>MFH</span><div>MY FIRST HOME<small>INTERIORS</small></div></div><p className="customer-kicker">SECURE CLIENT & TEAM ACCESS</p><h1>Welcome back.</h1><p className="auth-intro">Sign in to your private design journal or your authorized company workspace.</p><form onSubmit={submit}><label>Email address<input required autoComplete="email" type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })}/></label><label>Password<div className="password-field"><input required autoComplete="current-password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={event => setForm({ ...form, password: event.target.value })}/><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}</button></div></label>{companies.length > 1 && <label>Company workspace<select required value={companyId} onChange={event => setCompanyId(event.target.value)}><option value="">Select a company</option>{companies.map(company => <option key={company.companyId} value={company.companyId}>{company.companyId}</option>)}</select></label>}{error && <p className="customer-error" role="alert">{error}</p>}<button className="customer-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={16}/></button></form><button className="auth-switch" type="button" onClick={() => setError('Password reset is handled securely by the MFH team. Please contact us to request a reset.')}>Forgot password?</button><a className="auth-switch" href="/register">Create a customer account</a><a className="auth-switch" href="/">Return to the public website</a></div><div className="auth-image"><span>DESIGNING EMOTION<br/><em>DELIVERING ELEGANCE</em></span></div></main>;
}
