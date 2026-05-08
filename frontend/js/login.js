const form = document.querySelector("#loginForm");
const message = document.querySelector("#authMessage");

if (Auth.getCurrentUser()) {
  window.location.href = "index.html";
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);

  try {
    Auth.login({
      username: data.get("username"),
      password: data.get("password"),
    });
    window.location.href = "index.html";
  } catch (error) {
    message.textContent = error.message;
  }
});
