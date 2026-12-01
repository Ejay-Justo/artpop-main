document.addEventListener("DOMContentLoaded", function () {
  const apiUrl = "../../backend/request-processing/api.php";
  let csrfToken = "";

  async function getCsrfToken() {
    if (csrfToken) return csrfToken;

    const response = await fetch(apiUrl + "?action=csrf", {
      credentials: "same-origin"
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not start a secure session.");
    csrfToken = result.csrfToken;
    return csrfToken;
  }

  async function submitForm(form, action, values) {
    const message = form.querySelector(".form-message");
    const button = form.querySelector('button[type="submit"]');
    message.textContent = "";
    button.disabled = true;

    try {
      const token = await getCsrfToken();
      const isFormData = values instanceof FormData;
      const response = await fetch(apiUrl + "?action=" + action, {
        method: "POST",
        credentials: "same-origin",
        headers: isFormData
          ? { "X-CSRF-Token": token }
          : {
              "Content-Type": "application/json",
              "X-CSRF-Token": token
            },
        body: isFormData ? values : JSON.stringify(values)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The request could not be completed.");

      message.textContent = action === "login"
        ? "Signed in. Redirecting…"
        : "Your account is ready. Redirecting…";
      window.location.assign(result.user && result.user.role === "admin"
        ? "admin-dashboard.html"
        : "ArtpopHomepage.html");
    } catch (error) {
      message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  }

  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!loginForm.reportValidity()) return;
      const formData = new FormData(loginForm);
      submitForm(loginForm, "login", {
        email: formData.get("email"),
        password: formData.get("password")
      });
    });
  }

  const personalForm = document.getElementById("personalForm");
  if (personalForm) {
    personalForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!personalForm.reportValidity()) return;
      const formData = new FormData(personalForm);
      submitForm(personalForm, "register", {
        accountType: "personal",
        handle: formData.get("userId"),
        firstName: formData.get("firstName"),
        lastName: formData.get("lastName"),
        email: formData.get("email"),
        password: formData.get("password")
      });
    });
  }

  const businessForm = document.getElementById("businessForm");
  if (businessForm) {
    businessForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!businessForm.reportValidity()) return;
      const formData = new FormData(businessForm);
      formData.set("accountType", "business");
      formData.set("handle", formData.get("sellerId"));
      submitForm(businessForm, "register", formData);
    });
  }

  const fileInput = document.getElementById("profileImage");
  const preview = document.getElementById("imagePreview");
  if (fileInput && preview) {
    fileInput.addEventListener("change", function () {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        fileInput.value = "";
        return;
      }

      const reader = new FileReader();
      reader.onload = function () {
        preview.replaceChildren();
        const image = document.createElement("img");
        image.src = reader.result;
        image.alt = "Selected shop profile image";
        preview.appendChild(image);
      };
      reader.readAsDataURL(file);
    });
  }

  document.querySelectorAll("[data-logout]").forEach(function (link) {
    link.addEventListener("click", async function (event) {
      event.preventDefault();
      try {
        const token = await getCsrfToken();
        const response = await fetch(apiUrl + "?action=logout", {
          method: "POST",
          credentials: "same-origin",
          headers: { "X-CSRF-Token": token }
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not sign out.");
        window.location.assign("login.html");
      } catch (error) {
        window.alert(error.message);
      }
    });
  });
});
