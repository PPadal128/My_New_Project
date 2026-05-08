const Auth = (() => {
  const ACCOUNTS_KEY = "roshine_accounts";
  const SESSION_KEY = "roshine_current_account";

  function readAccounts() {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]");
  }

  function writeAccounts(accounts) {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }

  function slugify(value) {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "player";
  }

  function publicUser(account) {
    return {
      user_id: account.user_id,
      user_name: account.name,
      age_group: account.age_group || "",
      username: account.username,
    };
  }

  function createAccount({ name, username, password, ageGroup = "" }) {
    const accounts = readAccounts();
    const cleanUsername = username.trim().toLowerCase();

    if (accounts.some((account) => account.username === cleanUsername)) {
      throw new Error("Username already exists. Please log in or choose another one.");
    }

    const account = {
      user_id: `${slugify(cleanUsername)}-${Date.now().toString(36)}`,
      name: name.trim(),
      username: cleanUsername,
      password,
      age_group: ageGroup.trim(),
      created_at: new Date().toISOString(),
    };

    accounts.push(account);
    writeAccounts(accounts);
    login({ username: cleanUsername, password });
    return publicUser(account);
  }

  function login({ username, password }) {
    const cleanUsername = username.trim().toLowerCase();
    const account = readAccounts().find((item) => item.username === cleanUsername && item.password === password);

    if (!account) {
      throw new Error("Invalid username or password.");
    }

    const user = publicUser(account);
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    localStorage.setItem("roshine_user", JSON.stringify(user));
    return user;
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem("roshine_user");
  }

  function getCurrentUser() {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  }

  function requireAuth() {
    const user = getCurrentUser();
    if (!user) {
      window.location.href = "login.html";
      return null;
    }
    localStorage.setItem("roshine_user", JSON.stringify(user));
    return user;
  }

  return { createAccount, login, logout, getCurrentUser, requireAuth };
})();
