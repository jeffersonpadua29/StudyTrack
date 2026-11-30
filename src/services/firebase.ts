import { initializeApp } from "@firebase/app";
import { getAuth, signOut, type User } from "@firebase/auth";

const env = import.meta.env;
const config = {
  apiKey: env?.VITE_FIREBASE_API_KEY,
  authDomain: env?.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env?.VITE_FIREBASE_PROJECT_ID,
  appId: env?.VITE_FIREBASE_APP_ID,
};

export const firebaseAuth = Object.values(config).every(Boolean)
  ? getAuth(initializeApp(config))
  : null;

export async function signOutAccount() {
  if (firebaseAuth) await signOut(firebaseAuth);
}

export function hasPassword(user: User | null | undefined) {
  return (
    user?.providerData.some((provider) => provider.providerId === "password") ??
    false
  );
}
