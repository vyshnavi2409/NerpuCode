"use client";

import { useEffect, useRef, useState } from "react";
import { acceptInvite, getSettings, getUser, handleAuthCallback, login, logout, oauthLogin, requestPasswordRecovery, signup, updateUser, type User, type Settings, type CallbackResult } from "@netlify/identity";
import { isIdentityCallback, validateAccountPassword } from "../lib/account-flow";

type Mode = "signin" | "signup" | "forgot" | "reset" | "invite";
type Init = { settings: Settings; current: User | null; callback: CallbackResult | null; callbackFailed: boolean };

// Avoid redeeming a one-time callback twice during React Strict Mode.
let initialLoad: Promise<Init> | null = null;
function initialize(): Promise<Init> {
  return initialLoad ??= (async () => {
    const settings = await getSettings();
    let callback: CallbackResult | null = null;
    let callbackFailed = false;
    if (isIdentityCallback(window.location.hash)) {
      try {
        callback = await handleAuthCallback();
        if (!callback) { callbackFailed = true; window.history.replaceState(null, "", window.location.pathname + window.location.search); }
      }
      catch { callbackFailed = true; window.history.replaceState(null, "", window.location.pathname + window.location.search); }
    }
    return { settings, current: callback?.user ?? await getUser(), callback, callbackFailed };
  })();
}

export default function AccountClient() {
  const [mode, setMode] = useState<Mode>("signin");
  const [settings, setSettings] = useState<Settings | null>(null);
  const [current, setCurrent] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const inviteToken = useRef("");
  const processing = useRef(false);

  useEffect(() => {
    let active = true;
    if (new URLSearchParams(window.location.search).get("mode") === "signup") setMode("signup");
    initialize().then(({ settings: s, current: u, callback, callbackFailed }) => {
      if (!active) return;
      setSettings(s); setCurrent(u);
      if (callbackFailed) setError("The sign-in or verification link could not be completed. Please try again.");
      if (callback?.type === "recovery") setMode("reset");
      else if (callback?.type === "invite" && callback.token) {
        inviteToken.current = callback.token; setMode("invite");
      } else if (callback?.type === "confirmation") setNotice("Email verified. Your account is ready.");
      else if (callback?.type === "oauth") setNotice("Google sign-in completed.");
      else if (callback?.type === "email_change") setNotice("Your email address has been updated.");
    }).catch(() => { if (active) setUnavailable(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function switchMode(next: Mode) {
    setMode(next); setPassword(""); setConfirmPassword(""); setError(""); setNotice("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (processing.current || !settings) return;
    setError(""); setNotice("");
    if (mode === "signup" || mode === "reset" || mode === "invite") {
      const invalid = validateAccountPassword(password, confirmPassword);
      if (invalid) { setError(invalid); return; }
    }
    processing.current = true; setBusy(true);
    try {
      if (mode === "signin") {
        setCurrent(await login(email.trim(), password));
        setNotice("Welcome back!");
      } else if (mode === "signup") {
        if (settings.disableSignup) throw new Error("Registration is disabled.");
        await signup(email.trim(), password, name.trim() ? { full_name: name.trim() } : undefined);
        const activeUser = await getUser();
        setCurrent(activeUser);
        if (activeUser) setNotice("Welcome to NerpuCode!");
        else { setMode("signin"); setNotice("If registration was successful, check your email for a verification link before signing in."); }
      } else if (mode === "forgot") {
        try { await requestPasswordRecovery(email.trim()); } catch { /* Do not disclose account existence. */ }
        setMode("signin"); setNotice("If the account exists, a password reset link will be sent to that email.");
      } else if (mode === "reset") {
        const user = await updateUser({ password });
        setCurrent(user); setMode("signin"); setNotice("Your password has been updated.");
      } else if (mode === "invite") {
        const user = await acceptInvite(inviteToken.current, password);
        inviteToken.current = ""; setCurrent(user); setMode("signin"); setNotice("Welcome to NerpuCode!");
      }
    } catch {
      const messages: Record<Mode, string> = {
        signin: "Sign-in failed. Check your email and password, and verify your email if needed.",
        signup: "Could not create an account. Check your details or try signing in if you already have an account.",
        forgot: "Unable to request a reset. Try again later.",
        reset: "Could not change your password. Request a new reset link and try again.",
        invite: "Unable to accept this invitation. Ask for a new invitation.",
      };
      setError(messages[mode]);
    } finally {
      setPassword(""); setConfirmPassword(""); setBusy(false); processing.current = false;
    }
  }

  async function signOut() {
    if (processing.current) return;
    processing.current = true; setBusy(true); setError("");
    try { await logout(); setCurrent(null); switchMode("signin"); setNotice("You are signed out."); }
    catch { setCurrent(await getUser()); setError("Could not confirm sign-out. Please try again."); }
    finally { processing.current = false; setBusy(false); }
  }

  function google() {
    if (!settings?.providers.google || processing.current) return;
    setError(""); setBusy(true);
    try { oauthLogin("google"); }
    catch (failure) {
      // The SDK throws this sentinel after assigning the OAuth redirect URL.
      if (failure instanceof Error && failure.message === "Redirecting to OAuth provider") return;
      setBusy(false); setError("Google sign-in could not start. Try again.");
    }
  }

  const isPasswordChoice = mode === "signup" || mode === "reset" || mode === "invite";
  const signedIn = current && mode !== "reset" && mode !== "invite";
  const title = signedIn ? "Your account" : ({
    signin: "Welcome back.", signup: "Start your journey.", forgot: "Reset your password.",
    reset: "Choose a new password.", invite: "Accept your invitation.",
  })[mode];

  return (
    <main className="accountPage">
      <a href="/landing.html" className="accountBrand" aria-label="NerpuCode home">
        <span aria-hidden="true">N</span>NerpuCode
      </a>
      <section className="accountCard" aria-label="NerpuCode account">
        <p className="accountKicker">YOUR LEARNING SPACE</p>
        <h1>{title}</h1>
        <p className="accountLead">{signedIn ? "You're signed in to NerpuCode." : "Learn coding in your language, at your pace."}</p>
        {loading ? <p role="status">Checking account service…</p> : unavailable ? (
          <div className="accountNotice" role="status">Account sign-in is temporarily unavailable. You can still use the tutor as a guest.</div>
        ) : signedIn ? (
          <div className="accountProfile">
            <div className="accountAvatar" aria-hidden="true">{(current.name || current.email || "N").charAt(0).toUpperCase()}</div>
            <div><strong>{current.name || "NerpuCode learner"}</strong><p>{current.email || "Signed in"}</p></div>
          </div>
        ) : (
          <>
            {(mode === "signin" || mode === "signup") && (
              <>
                <div className="accountTabs" role="group" aria-label="Account action">
                  <button type="button" aria-pressed={mode === "signin"} onClick={() => switchMode("signin")} disabled={busy}>Sign in</button>
                  {!settings?.disableSignup && <button type="button" aria-pressed={mode === "signup"} onClick={() => switchMode("signup")} disabled={busy}>Sign up</button>}
                </div>
                {settings?.providers.google && !(mode === "signup" && settings.disableSignup) && <>
                  <button type="button" className="accountGoogle" onClick={google} disabled={busy}><span aria-hidden="true">G</span>{mode === "signup" ? "Sign up with Google" : "Sign in with Google"}</button>
                  {settings?.providers.email && <div className="accountDivider">or use email</div>}
                </>}
              </>
            )}
            {mode === "signup" && settings?.disableSignup ? (
              <p>New registrations are currently closed. <button className="accountTextButton" onClick={() => switchMode("signin")}>Sign in instead</button></p>
            ) : !settings?.providers.email && (mode === "signin" || mode === "signup" || mode === "forgot") ? (
              <p className="accountLead">Email sign-in is not enabled on this deployment.</p>
            ) : (
              <form className="accountForm" onSubmit={submit}>
                {mode === "signup" && <label>Full name <input name="name" autoComplete="name" value={name} maxLength={100} onChange={e => setName(e.target.value)} disabled={busy} placeholder="Your name" /></label>}
                {mode !== "reset" && mode !== "invite" && <label>Email address <input type="email" name="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} disabled={busy} placeholder="you@example.com" /></label>}
                {mode !== "forgot" && <label>{isPasswordChoice ? "Choose a password" : "Password"} <input type="password" name="password" required minLength={isPasswordChoice ? 8 : undefined} autoComplete={isPasswordChoice ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} disabled={busy} placeholder={isPasswordChoice ? "At least 8 characters" : "Your password"} /></label>}
                {isPasswordChoice && <label>Confirm password <input type="password" name="confirm-password" required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} disabled={busy} /></label>}
                {mode === "signin" && <button type="button" className="accountTextButton accountForgot" onClick={() => switchMode("forgot")} disabled={busy}>Forgot password?</button>}
                <button className="accountPrimary" type="submit" disabled={busy}>{busy ? "Please wait…" : ({
                  signin: "Sign in", signup: "Create account", forgot: "Send reset link", reset: "Update password", invite: "Accept invitation",
                })[mode]}</button>
                {mode === "forgot" && <button type="button" className="accountTextButton" onClick={() => switchMode("signin")} disabled={busy}>Back to sign in</button>}
              </form>
            )}
          </>
        )}
        {notice && <p className="accountNotice" role="status">{notice}</p>}
        {error && <p className="accountError" role="alert">{error}</p>}
        {signedIn ? <div className="accountActions"><a href="/app#learn" className="accountPrimary">Continue learning</a><button className="accountTextButton" onClick={signOut} disabled={busy}>Sign out</button></div>
          : <a href="/app#learn" className="accountGuest">Continue as a guest →</a>}
        <p className="accountPrivacy">Learning progress is saved on this browser, not synchronized across devices.</p>
      </section>
    </main>
  );
}
