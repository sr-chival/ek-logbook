import { useState } from 'preact/hooks';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { Field } from '../components/ui';

const MSG: Record<string, string> = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'No account with that email. Tap "Create account".',
  'auth/email-already-in-use': 'That email already has an account. Sign in instead.',
  'auth/weak-password': 'Password needs at least 6 characters.',
  'auth/network-request-failed': 'No connection. Signing in needs internet once per device.',
  'auth/invalid-email': 'That email looks wrong.',
};

export function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: Event) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (mode === 'in') await signInWithEmailAndPassword(auth!, email.trim(), pw);
      else await createUserWithEmailAndPassword(auth!, email.trim(), pw);
    } catch (x: any) { setErr(MSG[x.code] || x.message); }
    setBusy(false);
  };
  const reset = async () => {
    if (!email) return setErr('Type your email first.');
    try { await sendPasswordResetEmail(auth!, email.trim()); setErr('Reset email sent.'); } catch (x: any) { setErr(MSG[x.code] || x.message); }
  };
  return (
    <main class="center">
      <form class="card login" onSubmit={submit}>
        <div class="logo">✈</div>
        <h1>Logbook</h1>
        <p class="muted">{mode === 'in' ? 'Sign in once on each device. After that it works offline.' : 'Create your account. Use the same one on every device.'}</p>
        <Field label="Email"><input type="email" autocomplete="username" value={email} onInput={e => setEmail((e.target as HTMLInputElement).value)} required /></Field>
        <Field label="Password"><input type="password" autocomplete={mode === 'in' ? 'current-password' : 'new-password'} value={pw} onInput={e => setPw((e.target as HTMLInputElement).value)} required /></Field>
        {err ? <p class="err">{err}</p> : null}
        <button class="btn pri wide" disabled={busy}>{busy ? '…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
        <div class="btns spread">
          <button type="button" class="link" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(''); }}>{mode === 'in' ? 'Create account' : 'I have an account'}</button>
          {mode === 'in' ? <button type="button" class="link" onClick={reset}>Forgot password</button> : null}
        </div>
      </form>
    </main>
  );
}
