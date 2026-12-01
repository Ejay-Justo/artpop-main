document.addEventListener("DOMContentLoaded", function () {
  const apiUrl = "../../backend/request-processing/api.php?action=gallery";
  const grid = document.querySelector(".all-categ");
  const pills = Array.from(document.querySelectorAll(".frame-9 > div"));
  const modal = document.getElementById("artwork-modal");
  const modalImage = document.getElementById("modal-image");
  const modalTitle = document.getElementById("modal-title");
  const modalArtist = document.getElementById("modal-artist");
  const modalShop = document.getElementById("modal-shop");
  const modalDescription = document.getElementById("modal-description");
  const closeButton = document.getElementById("modal-close");
  if (!grid || !modal || !closeButton) return;

  let cards = [];
  let lastClickedCard = null;

  function applyFilter(label) {
    let shown = 0;
    cards.forEach(function (card) {
      const category = card.dataset.category.toLowerCase();
      const visible = label === "all" || category === label;
      card.classList.toggle("is-hidden", !visible);
      if (visible) shown++;
    });

    emptyMessage.classList.toggle("is-hidden", shown > 0);
    pills.forEach(function (pill) {
      const active = pill.textContent.trim().toLowerCase() === label;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-pressed", String(active));
    });
  }

  const emptyMessage = document.createElement("p");
  emptyMessage.className = "gallery-empty is-hidden";
  emptyMessage.textContent = "No artworks in this category yet.";

  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastClickedCard) lastClickedCard.focus();
  }

  function openModal(card) {
    lastClickedCard = card;
    const artwork = card.artwork;
    modalTitle.textContent = artwork.title;
    modalArtist.textContent = artwork.artist;
    modalImage.src = artwork.image_path;
    modalImage.alt = artwork.title;
    modalDescription.textContent = artwork.description;
    modalShop.hidden = true;
    modal.hidden = false;
    modal.scrollTop = 0;
    document.body.classList.add("modal-open");
    closeButton.focus();
  }

  function createCard(artwork) {
    const card = document.createElement("article");
    card.className = "frame-14";
    card.dataset.category = artwork.category || "";
    card.artwork = artwork;
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", "View " + artwork.title);

    const imageWrap = document.createElement("div");
    imageWrap.className = "art-wrap";
    const image = document.createElement("img");
    image.className = "img";
    image.src = artwork.image_path;
    image.alt = artwork.title;
    imageWrap.appendChild(image);

    const viewBar = document.createElement("span");
    viewBar.className = "view-bar";
    viewBar.textContent = "View artwork";
    imageWrap.appendChild(viewBar);

    const info = document.createElement("p");
    info.className = "p";
    const title = document.createElement("span");
    title.className = "span";
    title.textContent = artwork.title;
    const artist = document.createElement("span");
    artist.className = "text-wrapper-14";
    artist.textContent = "Art by " + artwork.artist;
    const description = document.createElement("span");
    description.className = "card-description";
    description.hidden = true;
    description.textContent = artwork.description;
    info.append(title, artist, description);
    card.append(imageWrap, info);

    card.addEventListener("click", function () {
      openModal(card);
    });
    card.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openModal(card);
      }
    });
    return card;
  }

  pills.forEach(function (pill) {
    const label = pill.textContent.trim().toLowerCase();
    pill.setAttribute("role", "button");
    pill.setAttribute("tabindex", "0");
    pill.setAttribute("aria-pressed", "false");
    pill.addEventListener("click", function () { applyFilter(label); });
    pill.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        applyFilter(label);
      }
    });
  });

  closeButton.addEventListener("click", closeModal);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !modal.hidden) closeModal();
  });
  modal.addEventListener("click", function (event) {
    if (event.target === modal) closeModal();
  });

  fetch(apiUrl, { credentials: "same-origin" })
    .then(async function (response) {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load the gallery.");
      return result.items;
    })
    .then(function (artworks) {
      grid.replaceChildren();
      cards = artworks.map(function (artwork) {
        const card = createCard(artwork);
        grid.appendChild(card);
        return card;
      });
      grid.appendChild(emptyMessage);
      applyFilter("all");
    })
    .catch(function (error) {
      grid.replaceChildren();
      const message = document.createElement("p");
      message.className = "gallery-empty";
      message.textContent = "The gallery could not be loaded. " + error.message;
      grid.appendChild(message);
    });
});
