document.addEventListener("DOMContentLoaded", function () {
    const apiUrl = "../../backend/request-processing/api.php";
    const list = document.querySelector(".cart-items-list");
    const checkoutButton = document.getElementById("checkout-btn");
    const removeButton = document.getElementById("remove-btn");
    const currency = new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP"
    });
    let items = [];

    async function request(action, values) {
        const tokenResponse = await fetch(apiUrl + "?action=csrf", {
            credentials: "same-origin"
        });
        const tokenData = await tokenResponse.json();
        if (!tokenResponse.ok) throw new Error(tokenData.error || "Could not start a secure session.");

        const response = await fetch(apiUrl + "?action=" + action, {
            method: values ? "POST" : "GET",
            credentials: "same-origin",
            headers: values ? {
                "Content-Type": "application/json",
                "X-CSRF-Token": tokenData.csrfToken
            } : {},
            body: values ? JSON.stringify(values) : undefined
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "The request could not be completed.");
        return result;
    }

    function render() {
        list.replaceChildren();
        if (!items.length) {
            const empty = document.createElement("p");
            empty.className = "empty-cart";
            empty.textContent = "Your cart is empty.";
            list.appendChild(empty);
            checkoutButton.disabled = true;
            checkoutButton.textContent = "Check out";
            return;
        }

        let total = 0;
        items.forEach(function (item) {
            total += item.price * item.quantity;

            const row = document.createElement("div");
            row.className = "cart-item-row";
            const thumb = document.createElement("div");
            thumb.className = "artwork-thumb-box";
            const image = document.createElement("img");
            image.src = item.image_path;
            image.alt = item.title;
            thumb.appendChild(image);

            const details = document.createElement("div");
            details.className = "artwork-details";
            const title = document.createElement("h2");
            title.className = "artwork-title";
            title.textContent = item.title;
            const artist = document.createElement("p");
            artist.className = "artwork-artist";
            artist.textContent = item.artist;
            const medium = document.createElement("p");
            medium.className = "artwork-medium";
            medium.textContent = item.quantity > 1
                ? item.quantity + " copies · " + currency.format(item.price) + " each"
                : currency.format(item.price);
            details.append(title, artist, medium);

            const select = document.createElement("div");
            select.className = "artwork-select";
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.className = "art-checkbox";
            checkbox.dataset.id = item.id;
            checkbox.setAttribute("aria-label", "Select " + item.title);
            select.appendChild(checkbox);
            row.append(thumb, details, select);
            list.appendChild(row);
        });

        checkoutButton.disabled = false;
        checkoutButton.textContent = "Check out (" + currency.format(total) + ")";
    }

    async function loadCart() {
        try {
            const cart = await request("cart");
            items = cart.items;
            render();
        } catch (error) {
            list.textContent = error.message;
            checkoutButton.disabled = true;
        }
    }

    removeButton.addEventListener("click", async function () {
        const selected = Array.from(list.querySelectorAll(".art-checkbox:checked"))
            .map(function (checkbox) { return Number(checkbox.dataset.id); });
        if (!selected.length) {
            window.alert("Select at least one artwork to remove.");
            return;
        }

        removeButton.disabled = true;
        try {
            for (const artworkId of selected) {
                await request("cart-remove", { artworkId: artworkId });
            }
            await loadCart();
        } catch (error) {
            window.alert(error.message);
        } finally {
            removeButton.disabled = false;
        }
    });

    checkoutButton.addEventListener("click", function () {
        if (items.length) window.location.assign("ArtpopCheckOut.html");
    });

    document.querySelectorAll("[data-logout]").forEach(function (link) {
        link.addEventListener("click", async function (event) {
            event.preventDefault();
            try {
                await request("logout", {});
                window.location.assign("login.html");
            } catch (error) {
                window.alert(error.message);
            }
        });
    });

    loadCart();
});
