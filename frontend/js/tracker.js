const Tracker = (() => {
  const sessionId = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
  const savedUser = (window.Auth && Auth.getCurrentUser()) || JSON.parse(localStorage.getItem("roshine_user") || "null");
  let currentUser = savedUser;

  function slugify(value) {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "player";
  }

  function setUser({ name, ageGroup = "", userId = null, username = "" }) {
    const cleanName = name.trim();
    const resolvedUserId = userId || `${slugify(cleanName)}-${cleanName.length}`;
    currentUser = {
      user_id: resolvedUserId,
      user_name: cleanName,
      age_group: ageGroup.trim(),
      username,
    };
    localStorage.setItem("roshine_user", JSON.stringify(currentUser));
    return currentUser;
  }

  function setCurrentUser(user) {
    currentUser = user;
    localStorage.setItem("roshine_user", JSON.stringify(user));
    return currentUser;
  }

  function getUser() {
    return currentUser;
  }

  async function trackEvent(eventName, payload = {}) {
    const body = {
      event_name: eventName,
      payload: {
        session_id: sessionId,
        ...(currentUser || {}),
        ...payload,
      },
      timestamp: new Date().toISOString(),
    };

    console.info("[track]", body);

    try {
      await fetch(`${CONFIG.API_BASE_URL}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      window.dispatchEvent(new CustomEvent("roshine:stats-changed", { detail: body }));
    } catch (error) {
      // The game should remain playable even when the backend is not running yet.
      console.warn("Tracking skipped:", error.message);
    }
  }

  return { sessionId, setUser, setCurrentUser, getUser, trackEvent };
})();
