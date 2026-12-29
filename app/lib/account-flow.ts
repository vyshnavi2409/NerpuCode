// Only recognized Netlify Identity callback fragments are passed to the SDK.
// Normal anchors (#learn, #topics) must remain ordinary navigation.
export function isIdentityCallback(hash: string): boolean {
  const value = new URLSearchParams(hash.replace(/^#/, ""));
  return ["access_token", "confirmation_token", "recovery_token", "invite_token",
    "email_change_token", "error", "error_description"].some(key => value.has(key));
}
export function validateAccountPassword(password: string, confirmation: string): string | null {
  if (password.length < 8) return "Choose a password with at least 8 characters.";
  if (password !== confirmation) return "Passwords do not match.";
  return null;
}
