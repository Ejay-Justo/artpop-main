document.addEventListener("DOMContentLoaded", function () {
    const apiUrl = "../../backend/request-processing/api.php";
    let catalogPromise;

    async function readResponse(response) {
        try {
            return await response.json();
        } catch (error) {
            throw new Error("The PHP API returned an invalid response. Run Artpop through the PHP server described in README.md.");
        }
    }

    function getCatalog() {
        if (!catalogPromise) {
            catalogPromise = fetch(apiUrl + "?action=catalog", { credentials: "same-origin" })
                .then(async function (response) {
                    const result = await readResponse(response);
                    if (!response.ok) throw new Error(result.error || "Could not load artwork.");
                    return result.items;
                });
        }
        return catalogPromise;
    }

    async function addArtwork(artwork) {
        const tokenResponse = await fetch(apiUrl + "?action=csrf", { credentials: "same-origin" });
        const tokenData = await readResponse(tokenResponse);
        if (!tokenResponse.ok) throw new Error(tokenData.error || "Could not start a secure session.");

        const response = await fetch(apiUrl + "?action=cart-add", {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                "X-CSRF-Token": tokenData.csrfToken
            },
            body: JSON.stringify({ artworkId: artwork.id })
        });
        const result = await readResponse(response);
        if (!response.ok) {
            const error = new Error(result.error || "Could not add this artwork.");
            error.status = response.status;
            throw error;
        }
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
        price.textContent = new Intl.NumberFormat("en-PH", {
            style: "currency",
            currency: "PHP"
        }).format(artwork.price);
        const buttons = document.createElement("div");
        buttons.className = "button-group";

        const addButton = document.createElement("button");
        addButton.className = "add-to-cart";
        addButton.type = "button";
        addButton.textContent = "ADD TO CART";
        addButton.addEventListener("click", async function () {
            addButton.disabled = true;
            try {
                await addArtwork(artwork);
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
                await addArtwork(artwork);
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

    const marketplace = document.querySelector(".market-place");
    if (marketplace) {
        const loadingMessage = document.createElement("p");
        loadingMessage.className = "catalog-message";
        loadingMessage.textContent = "Loading artwork…";
        marketplace.replaceChildren(loadingMessage);

        getCatalog()
            .then(function (artworks) {
                marketplace.replaceChildren();
                artworks.forEach(function (artwork) {
                    marketplace.appendChild(createArtworkCard(artwork));
                });
            })
            .catch(function (error) {
                marketplace.replaceChildren();
                const message = document.createElement("p");
                message.className = "catalog-message";
                message.textContent = "Artwork could not be loaded. " + error.message;
                marketplace.appendChild(message);
            });
    }

    const inquiryForm = document.getElementById("inquiry-form");
    const inquiryMessage = document.getElementById("inquiry-message");
    if (inquiryForm && inquiryMessage) {
        inquiryForm.addEventListener("submit", async function (event) {
            event.preventDefault();
            if (!inquiryForm.reportValidity()) return;

            const submitButton = inquiryForm.querySelector('button[type="submit"]');
            const formData = new FormData(inquiryForm);
            submitButton.disabled = true;
            inquiryMessage.textContent = "";
            try {
                const tokenResponse = await fetch(apiUrl + "?action=csrf", { credentials: "same-origin" });
                const tokenData = await readResponse(tokenResponse);
                if (!tokenResponse.ok) throw new Error(tokenData.error || "Could not start a secure session.");

                const response = await fetch(apiUrl + "?action=inquiry", {
                    method: "POST",
                    credentials: "same-origin",
                    headers: {
                        "Content-Type": "application/json",
                        "X-CSRF-Token": tokenData.csrfToken
                    },
                    body: JSON.stringify({
                        recipient: formData.get("recipient"),
                        email: formData.get("email"),
                        message: formData.get("message")
                    })
                });
                const result = await readResponse(response);
                if (!response.ok) throw new Error(result.error || "Could not send your inquiry.");
                inquiryMessage.textContent = result.message;
                inquiryForm.reset();
            } catch (error) {
                inquiryMessage.textContent = error.message;
            } finally {
                submitButton.disabled = false;
            }
        });
    }
});
