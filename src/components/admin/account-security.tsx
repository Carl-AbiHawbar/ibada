'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Laptop, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { AdminButton, AdminCard, AdminField, AdminInput } from '@/components/admin/ui';
import { authClient } from '@/lib/auth-client';

export function ChangePasswordCard() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next.length < 10) return toast.error('New password must be at least 10 characters.');
    if (next !== confirm) return toast.error('New passwords do not match.');
    setBusy(true);
    const { error } = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true });
    setBusy(false);
    if (error) return toast.error('Current password is not correct.');
    setCurrent('');
    setNext('');
    setConfirm('');
    toast.success('Password changed. Other devices were signed out.');
  };

  return (
    <AdminCard title="Change password">
      <form onSubmit={submit} className="grid gap-4 sm:max-w-md">
        <AdminField id="current" label="Current password">
          <AdminInput id="current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        </AdminField>
        <AdminField id="new" label="New password" hint="At least 10 characters.">
          <AdminInput id="new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
        </AdminField>
        <AdminField id="confirm" label="Repeat new password">
          <AdminInput id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        </AdminField>
        <AdminButton type="submit" disabled={busy} className="justify-self-start">
          Update password
        </AdminButton>
      </form>
    </AdminCard>
  );
}

type SessionRow = { id: string; token: string; userAgent?: string | null; createdAt: Date | string; ipAddress?: string | null };

export function SessionsCard() {
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [current, setCurrent] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [list, me] = await Promise.all([authClient.listSessions(), authClient.getSession()]);
    setSessions((list.data as SessionRow[] | null) ?? []);
    setCurrent(me.data?.session.token ?? null);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const revokeOthers = async () => {
    const { error } = await authClient.revokeOtherSessions();
    if (error) return toast.error('Could not sign out other devices.');
    toast.success('Signed out of all other devices.');
    void load();
  };

  return (
    <AdminCard title="Active sessions" actions={<AdminButton size="sm" variant="secondary" onClick={revokeOthers}>Sign out other devices</AdminButton>}>
      {!sessions ? (
        <div className="h-16 animate-pulse rounded-xl bg-[#f1f1f1]" />
      ) : (
        <ul className="divide-y divide-[#ebebeb]">
          {sessions.map((s) => {
            const mobile = /iPhone|Android|Mobile/.test(s.userAgent ?? '');
            const Icon = mobile ? Smartphone : Laptop;
            return (
              <li key={s.id} className="flex items-center gap-3 py-3 text-sm">
                <Icon className="size-5 text-[#8a8a8a]" aria-hidden />
                <span className="flex-1 text-[#303030]">
                  {mobile ? 'Phone' : 'Computer'} · since {new Date(s.createdAt).toLocaleDateString('en-GB', { timeZone: 'Asia/Beirut' })}
                </span>
                {s.token === current && <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">This device</span>}
              </li>
            );
          })}
        </ul>
      )}
    </AdminCard>
  );
}
