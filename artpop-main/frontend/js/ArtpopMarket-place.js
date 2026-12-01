document.addEventListener("DOMContentLoaded", function () {
    const apiUrl = "../../backend/request-processing/api.php";
    const market = document.querySelector(".market-place");
    const currency = new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP"
    });

    async function getCsrfToken() {
        const response = await fetch(apiUrl + "?action=csrf", { credentials: "same-origin" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not start a secure session.");
        return result.csrfToken;
    }

    async function post(action, values) {
        const token = await getCsrfToken();
        const response = await fetch(apiUrl + "?action=" + action, {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                "X-CSRF-Token": token
            },
            body: JSON.stringify(values)
        });
        const result = await response.json();
        if (!response.ok) {
            const error = new Error(result.error || "The request could not be completed.");
            error.status = response.status;
            throw error;
        }
        return result;
    }

    function createArtworkCard(artwork) {
        const card = document.createElement("article");
        card.className = "market-place-box";

        const wrapper = document.createElement("div");
        wrapper.className = "img-wrapper";
        const image = document.createElement("img");
        image.className = "img_art";
        image.src = artwork.image_path;
        image.alt = artwork.title;
        wrapper.appendChild(image);

        const overlay = document.createElement("div");
        overlay.className = "img-overlay";
        const description = document.createElement("p");
        description.textContent = artwork.description;
        const artist = document.createElement("a");
        artist.href = "ArtpopProfile.html";
        artist.textContent = artwork.artist;
        overlay.append(description, artist);
        wrapper.appendChild(overlay);

        const title = document.createElement("p");
        title.className = "artwork-name";
        title.textContent = artwork.title;

        const priceRow = document.createElement("div");
        priceRow.className = "price-row";
        const price = document.createElement("p");
        price.textContent = currency.format(artwork.price);
        const buttons = document.createElement("div");
        buttons.className = "button-group";

        const addButton = document.createElement("button");
        addButton.className = "add-to-cart";
        addButton.type = "button";
        addButton.textContent = "ADD TO CART";
        addButton.addEventListener("click", async function () {
            addButton.disabled = true;
            try {
                await post("cart-add", { artworkId: artwork.id });
                addButton.textContent = "ADDED";
            } catch (error) {
                if (error.status === 401) {
                    window.location.assign("login.html");
                    return;
                }
                window.alert(error.message);
            } finally {
                addButton.disabled = false;
            }
        });

        const buyButton = document.createElement("button");
        buyButton.className = "buy-now";
        buyButton.type = "button";
        buyButton.textContent = "BUY";
        buyButton.addEventListener("click", async function () {
            buyButton.disabled = true;
            try {
                await post("cart-add", { artworkId: artwork.id });
                window.location.assign("ArtpopCheckOut.html");
            } catch (error) {
                if (error.status === 401) {
                    window.location.assign("login.html");
                    return;
                }
                window.alert(error.message);
                buyButton.disabled = false;
            }
        });

        buttons.append(addButton, buyButton);
        priceRow.append(price, buttons);
        card.append(wrapper, title, priceRow);
        return card;
    }

    async function loadCatalog() {
        if (!market) return;
        try {
            const response = await fetch(apiUrl + "?action=catalog", {
                credentials: "same-origin"
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Could not load artwork.");

            if (!result.items.length) {
                return;
            }
            market.replaceChildren();
            result.items.forEach(function (artwork) {
                market.appendChild(createArtworkCard(artwork));
            });
        } catch (error) {
            // Keep the locally built product cards visible when the database
            // is unavailable or has not been initialized yet.
            console.warn("Artwork catalog unavailable:", error.message);
        }
    }

    loadCatalog();
});
