document.addEventListener("DOMContentLoaded", function () {
    const apiUrl = "../../backend/request-processing/api.php";
    const cartItems = document.getElementById("cart-items");
    const emptyCartMessage = document.getElementById("empty-cart-message");
    const summaryCount = document.getElementById("summary-count");
    const subtotalElement = document.getElementById("checkout-subtotal");
    const discountElement = document.getElementById("checkout-discount");
    const shippingElement = document.getElementById("checkout-shipping");
    const taxElement = document.getElementById("checkout-tax");
    const totalElement = document.getElementById("checkout-total");
    const orderButtonPrice = document.getElementById("order-button-price");
    const couponInput = document.getElementById("coupon-input");
    const couponMessage = document.getElementById("coupon-message");
    const placeOrderButton = document.querySelector(".place-order");
    const orderMessage = document.getElementById("order-message");
    const checkoutForm = document.getElementById("checkout-form");
    const currency = new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP"
    });
    let shippingFee = 0;
    let taxRate = 0;
    let items = [];
    let couponCode = "";

    function roundedAmount(value) {
        return Math.round((value + Number.EPSILON) * 100) / 100;
    }

    async function request(action, values) {
        let token = "";
        if (values) {
            const tokenResponse = await fetch(apiUrl + "?action=csrf", {
                credentials: "same-origin"
            });
            const tokenData = await tokenResponse.json();
            if (!tokenResponse.ok) throw new Error(tokenData.error || "Could not start a secure session.");
            token = tokenData.csrfToken;
        }

        const response = await fetch(apiUrl + "?action=" + action, {
            method: values ? "POST" : "GET",
            credentials: "same-origin",
            headers: values ? {
                "Content-Type": "application/json",
                "X-CSRF-Token": token
            } : {},
            body: values ? JSON.stringify(values) : undefined
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "The request could not be completed.");
        return result;
    }

    function updateTotals() {
        const subtotal = items.reduce(function (sum, item) {
            return sum + item.price * item.quantity;
        }, 0);
        const rate = couponCode === "ARTPOP10" ? 0.10 : couponCode === "ARTPOP20" ? 0.20 : 0;
        const discount = roundedAmount(subtotal * rate);
        const shipping = items.length ? shippingFee : 0;
        const tax = roundedAmount((subtotal - discount) * taxRate);
        const total = roundedAmount(subtotal - discount + shipping + tax);

        subtotalElement.textContent = currency.format(subtotal);
        discountElement.textContent = "-" + currency.format(discount);
        shippingElement.textContent = currency.format(shipping);
        taxElement.textContent = currency.format(tax);
        totalElement.textContent = currency.format(total);
        orderButtonPrice.textContent = items.length
            ? "Place order · " + currency.format(total)
            : "Cart is empty";
        placeOrderButton.disabled = !items.length;
    }

    function renderCart() {
        cartItems.replaceChildren();
        if (!items.length) {
            emptyCartMessage.style.display = "block";
            summaryCount.textContent = "0 items";
        } else {
            emptyCartMessage.style.display = "none";
            const itemCount = items.reduce(function (count, item) {
                return count + item.quantity;
            }, 0);
            summaryCount.textContent = itemCount + (itemCount === 1 ? " item" : " items");

            items.forEach(function (artwork) {
                const item = document.createElement("div");
                item.className = "cart-item";
                const imageWrapper = document.createElement("div");
                imageWrapper.className = "artwork";
                const image = document.createElement("img");
                image.src = artwork.image_path;
                image.alt = artwork.title;
                imageWrapper.appendChild(image);

                const info = document.createElement("div");
                info.className = "product-info";
                const title = document.createElement("h3");
                title.textContent = artwork.title;
                const price = document.createElement("span");
                price.textContent = currency.format(artwork.price * artwork.quantity);
                info.append(title, price);
                item.append(imageWrapper, info);
                cartItems.appendChild(item);
            });
        }
        updateTotals();
    }

    async function loadCart() {
        try {
            const cart = await request("cart");
            items = cart.items;
            shippingFee = cart.shippingFee;
            taxRate = cart.taxRate;
            renderCart();
        } catch (error) {
            orderMessage.textContent = error.message;
            placeOrderButton.disabled = true;
        }
    }

    document.getElementById("apply-coupon").addEventListener("click", async function () {
        couponMessage.textContent = "";
        if (!items.length) {
            couponMessage.textContent = "Add artwork to your cart before applying a discount.";
            return;
        }
        try {
            const result = await request("coupon", { code: couponInput.value.trim() });
            couponCode = result.code;
            couponMessage.textContent = "Discount applied.";
            updateTotals();
        } catch (error) {
            couponCode = "";
            couponMessage.textContent = error.message;
            updateTotals();
        }
    });

    checkoutForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        orderMessage.textContent = "";
        if (!checkoutForm.reportValidity()) return;

        const formData = new FormData(checkoutForm);
        const values = {
            email: formData.get("email"),
            firstName: formData.get("firstName"),
            lastName: formData.get("lastName"),
            streetAddress: formData.get("streetAddress"),
            apartment: formData.get("apartment"),
            city: formData.get("city"),
            postalCode: formData.get("postalCode"),
            region: formData.get("region"),
            phone: formData.get("phone"),
            couponCode: couponCode
        };

        placeOrderButton.disabled = true;
        try {
            const result = await request("checkout", values);
            orderMessage.textContent = result.message + " Order reference: " + result.orderNumber;
            items = [];
            renderCart();
        } catch (error) {
            orderMessage.textContent = error.message;
            placeOrderButton.disabled = !items.length;
        }
    });

    loadCart();
});
