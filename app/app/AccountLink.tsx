"use client";
import { useEffect, useState } from "react";
import { getUser, onAuthChange } from "@netlify/identity";

export default function AccountLink() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let active = true;
    getUser().then(user => { if (active) setSignedIn(!!user); }).catch(() => {});
    const unsubscribe = onAuthChange((_event, user) => setSignedIn(!!user));
    return () => { active = false; unsubscribe(); };
  }, []);
  return <a href="/account" className="feedbackBtn">{signedIn ? "My account" : "Sign in"}</a>;
}
