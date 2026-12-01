import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

function roleLabel(role) {
  return role?.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Member';
}

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [affiliations, setAffiliations] = useState([]);
  const [affiliationsLoading, setAffiliationsLoading] = useState(true);
  const [affiliationsError, setAffiliationsError] = useState('');

  useEffect(() => {
    let active = true;
    api('/auth/me')
      .then((result) => {
        if (active) setAffiliations(result.user?.affiliations || []);
      })
      .catch((loadError) => {
        if (active) setAffiliationsError(loadError.message);
      })
      .finally(() => {
        if (active) setAffiliationsLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function save(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (newPassword && newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setBusy(true);
    try {
      await updateProfile({ name, email, currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Your account settings have been saved.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="mx-auto max-w-6xl">
    <header className="relative mb-7 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 px-6 py-7 text-white shadow-card sm:px-9 sm:py-9">
      <div aria-hidden="true" className="hero-grid pointer-events-none absolute inset-0 opacity-60" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-32 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
        <div><p className="mb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-indigo-300">Account center</p><h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Profile & settings</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Your campus identity, club responsibilities, and account security in one place.</p></div>
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-100"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Account active</span>
      </div>
    </header>

    {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
    {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(19rem,.8fr)]">
      <form onSubmit={save} className="card !p-5 shadow-sm sm:!p-7">
        <div className="mb-6 flex items-start gap-3 border-b border-slate-100 pb-5"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0M19 5v4m-2-2h4" strokeLinecap="round"/></svg></span><div><h2 className="font-semibold tracking-tight text-zinc-900">Personal information</h2><p className="mt-1 text-xs leading-5 text-zinc-500">Keep your contact details current. Confirm your password before saving.</p></div></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Full name<input className="field mt-1.5" name="name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required /></label>
          <label className="label">Email address<input className="field mt-1.5" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        </div>
        <div className="my-7 flex items-center gap-3"><span className="h-px flex-1 bg-slate-100"/><span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Security</span><span className="h-px flex-1 bg-slate-100"/></div>
        <div className="mb-4"><h2 className="font-semibold tracking-tight text-zinc-900">Password</h2><p className="mt-1 text-xs leading-5 text-zinc-500">Leave the new password fields blank to keep your current password.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">New password<input className="field mt-1.5" name="newPassword" type="password" autoComplete="new-password" minLength={10} maxLength={72} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
          <label className="label">Confirm new password<input className="field mt-1.5" name="confirmPassword" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
        </div>
        <label className="label mt-4">Current password<input className="field mt-1.5" name="currentPassword" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><p className="text-xs text-slate-500">Your password is never shown on your profile.</p><button className="btn-primary min-w-36" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></div>
      </form>

      <aside className="space-y-5">
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="h-20 bg-gradient-to-r from-slate-950 via-indigo-900 to-indigo-700" />
          <div className="px-5 pb-5">
            <div className="-mt-7 flex items-end justify-between gap-3"><span className="flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-br from-indigo-100 to-violet-100 text-xl font-bold text-indigo-700 shadow-sm">{user.name?.slice(0, 1).toUpperCase()}</span><span className="mb-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">CampusHub account</span></div>
            <div className="mt-3"><h2 className="truncate text-lg font-bold tracking-tight text-zinc-950">{user.name}</h2><p className="truncate text-sm text-slate-500">{user.email}</p></div>
            <div className="mt-4 flex flex-wrap items-center gap-2"><span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">{roleLabel(user.role)}</span><span className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600">Account #{user.id}</span></div>
          </div>
        </section>

        <section className="card !p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">Campus connections</p><h2 className="mt-1 font-semibold tracking-tight text-zinc-900">Your clubs & contacts</h2></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">{affiliations.length}</span></div>
          {affiliationsLoading ? <div className="space-y-3" role="status" aria-label="Loading club positions"><div className="h-32 animate-pulse rounded-xl bg-slate-100" /><div className="h-32 animate-pulse rounded-xl bg-slate-100" /></div>
            : affiliationsError ? <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs leading-5 text-rose-700">Could not load club positions: {affiliationsError}</p>
              : affiliations.length ? <div className="space-y-3">{affiliations.map((affiliation) => <article key={affiliation.clubId} className="rounded-xl border border-slate-200/80 bg-white p-4 transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-sm">
                <div className="flex items-start justify-between gap-3"><h3 className="text-sm font-semibold text-zinc-950">{affiliation.clubName}</h3><span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-700">{affiliation.positions.join(' · ')}</span></div>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                  <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Executive / Lead</p><p className="mt-1 truncate text-xs font-medium text-slate-700">{affiliation.executiveName}</p></div>
                  <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Faculty advisor</p><p className="mt-1 truncate text-xs font-medium text-slate-700">{affiliation.advisorName}</p></div>
                </div>
              </article>)}</div>
                : <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center"><span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.7"><path d="M3 10.5 12 4l9 6.5M5 9v11h14V9M9 20v-6h6v6" strokeLinecap="round" strokeLinejoin="round"/></svg></span><p className="mt-3 text-sm font-semibold text-zinc-800">No club connections yet</p><p className="mt-1 text-xs leading-5 text-slate-500">Your club position and its executive and advisor contacts will appear here.</p><Link to="/clubs" className="mt-4 inline-flex text-xs font-semibold text-indigo-700 transition hover:text-indigo-900">Explore the club directory <span aria-hidden="true" className="ml-1">→</span></Link></div>}
        </section>
      </aside>
    </div>
  </div>;
}
