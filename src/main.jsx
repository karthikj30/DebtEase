import React from 'react'
import ReactDOM from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import App from './App.jsx'
import './index.css'
 
// Initialize OneSignal
//
// A OneSignal web app works on exactly one site URL (set in the OneSignal
// dashboard: Settings -> Web -> Site URL). Calling init() anywhere else throws
// "Can only be used on: <that URL>". So ask OneSignal which site this app is
// set up for and only initialize there. Changing the Site URL in the
// dashboard turns push on for the new site without a redeploy.
const ONESIGNAL_APP_ID = "a097dab5-fd1e-4601-8972-6b6b4b1b3c77";

async function oneSignalSiteOrigin() {
  try {
    const res = await fetch(`https://onesignal.com/api/v1/sync/${ONESIGNAL_APP_ID}/web`);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.config?.origin ? new URL(data.config.origin).origin : null;
  } catch {
    return null; // offline or blocked: fall through and let init() decide
  }
}

window.OneSignalDeferred = window.OneSignalDeferred || [];
window.OneSignalDeferred.push(async function(OneSignal) {
  try {
    const allowedOrigin = await oneSignalSiteOrigin();
    if (allowedOrigin && allowedOrigin !== window.location.origin) {
      console.info(
        `OneSignal: push notifications are set up for ${allowedOrigin}, not ${window.location.origin}. ` +
        "Skipping. To enable them here, change the Site URL in the OneSignal dashboard."
      );
      return;
    }
    console.log("OneSignal: Initializing for DebtEase...");
    await OneSignal.init({
      appId: ONESIGNAL_APP_ID,
      serviceWorkerPath: "push/onesignal/OneSignalSDKWorker.js",
      serviceWorkerParam: { scope: "/push/onesignal/" },
      allowLocalhostAsSecureOrigin: true,
      notifyButton: {
        enable: true,
      },
    });

    const isSubscribed = await OneSignal.User.PushSubscription.optedIn;
    console.log("OneSignal: Subscribed Status:", isSubscribed);
    console.log("OneSignal: Notification Permission:", Notification.permission);

    if (!isSubscribed) {
      console.log("OneSignal: Not subscribed, attempting to show sliding prompt...");
      // Web SDK v16 API (SlidingPrompt.show() was the v15 name).
      await OneSignal.Slidedown.promptPush();
    }
  } catch (err) {
    console.error("OneSignal Initialization Error:", err);
  }
});

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

if (!clerkPublishableKey) {
  // Fail fast in dev if the key is missing so Clerk doesn't silently misconfigure
  // eslint-disable-next-line no-console
  console.warn('VITE_CLERK_PUBLISHABLE_KEY is not set. Clerk will not be initialized.')
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {clerkPublishableKey ? (
      <ClerkProvider publishableKey={clerkPublishableKey}>
        <App />
      </ClerkProvider>
    ) : (
      <App />
    )}
  </React.StrictMode>,
)
