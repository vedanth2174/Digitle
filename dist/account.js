import { supabaseUrl, supabasePublishableKey } from "./account-config.js";

const form = document.querySelector("#account-form");
const message = document.querySelector("#account-message");
const google = document.querySelector("#google");
const signOut = document.querySelector("#signout");
const redirect = "https://vedanth2174.github.io/Digitle/";
let activeUser = null;

if (supabaseUrl && supabasePublishableKey) {
  connect().catch(() => {
    message.textContent = "Accounts are temporarily unavailable. You can still play as a guest.";
  });
}

async function connect() {
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
  const client = createClient(supabaseUrl, supabasePublishableKey);
  let queue = Promise.resolve();

  async function loadAccount(user) {
    const userId = user?.id;
    if (!userId) {
      activeUser = null;
      form.hidden = false;
      google.hidden = false;
      signOut.hidden = true;
      message.textContent = "Sign in to sync your guesses and streak across devices.";
      window.dispatchEvent(new CustomEvent("digitle-account", { detail: { userId: null, records: [] } }));
      return;
    }
    activeUser = userId;
    form.hidden = true;
    google.hidden = true;
    signOut.hidden = false;
    message.textContent = "Signed in as " + user.email + ".";
    const records = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await client.from("digitle_progress").select("play_day,guesses")
        .eq("user_id", userId).order("play_day").range(offset, offset + 499);
      if (activeUser !== userId) return;
      if (error) {
        message.textContent = "Could not load account progress. Your guesses are saved on this browser.";
        break;
      }
      records.push(...data);
      if (data.length < 500) break;
    }
    if (activeUser === userId) {
      window.dispatchEvent(new CustomEvent("digitle-account", { detail: { userId, records } }));
    }
  }

  client.auth.onAuthStateChange((event, session) => {
    if (!["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT"].includes(event)) return;
    setTimeout(() => {
      if (event !== "SIGNED_IN" || activeUser !== session?.user?.id) {
        loadAccount(session?.user).catch(() => {
          message.textContent = "Could not load account progress.";
        });
      }
    }, 0);
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const credentials = { email: form.elements.email.value, password: form.elements.password.value };
    const signingUp = event.submitter?.value === "signup";
    const buttons = [...form.querySelectorAll("button")];
    buttons.forEach(button => { button.disabled = true; });
    message.textContent = signingUp ? "Creating account…" : "Signing in…";
    try {
      const { data, error } = signingUp
        ? await client.auth.signUp({ ...credentials, options: { emailRedirectTo: redirect } })
        : await client.auth.signInWithPassword(credentials);
      if (error) message.textContent = error.message;
      else {
        form.reset();
        if (signingUp && !data.session) message.textContent = "Check your email to confirm your account, then sign in.";
      }
    } catch {
      message.textContent = "Could not reach the account service. Try again.";
    } finally {
      buttons.forEach(button => { button.disabled = false; });
    }
  });

  google.addEventListener("click", async () => {
    google.disabled = true;
    try {
      const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirect } });
      if (error) message.textContent = error.message;
    } catch {
      message.textContent = "Could not reach Google sign-in. Try again.";
    } finally {
      google.disabled = false;
    }
  });

  signOut.addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) message.textContent = "Could not sign out. Try again.";
  });

  window.addEventListener("digitle-progress", event => {
    const { day, guesses, userId } = event.detail;
    if (!userId || userId !== activeUser) return;
    queue = queue.then(async () => {
      if (userId !== activeUser) return;
      const { data, error } = await client.rpc("digitle_save", { p_day: day, p_guesses: guesses });
      if (userId !== activeUser) return;
      if (error) throw error;
      window.dispatchEvent(new CustomEvent("digitle-synced", { detail: { userId, day, guesses: data } }));
    }).catch(() => {
      message.textContent = "Could not sync progress. Your guesses are saved on this browser.";
    });
  });
}
