document.addEventListener("DOMContentLoaded", function () {
    const apiUrl = "../../backend/request-processing/api.php?action=catalog";
    const featuredGrid = document.querySelector(".Toppicks");
    if (!featuredGrid) return;

    fetch(apiUrl, { credentials: "same-origin" })
        .then(async function (response) {
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Could not load featured artwork.");
            return result.items.filter(function (item) { return item.is_featured; }).slice(0, 4);
        })
        .then(function (artworks) {
            if (!artworks.length) return;
            featuredGrid.replaceChildren();
            artworks.forEach(function (artwork) {
                const card = document.createElement("div");
                const image = document.createElement("img");
                image.src = artwork.image_path;
                image.alt = artwork.title + " by " + artwork.artist;
                const title = document.createElement("p");
                title.className = "featured-caption";
                title.textContent = artwork.title;
                const link = document.createElement("a");
                link.href = "ArtpopMarket-place.html";
                link.className = "cart-btn";
                link.textContent = "BROWSE ARTWORK";
                card.append(image, title, link);
                featuredGrid.appendChild(card);
            });
        })
        .catch(function (error) {
            // Keep the homepage's local featured cards visible if the
            // database-backed catalog is unavailable.
            console.warn("Featured artwork unavailable:", error.message);
        });
});
