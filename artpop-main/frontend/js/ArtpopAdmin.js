document.addEventListener("DOMContentLoaded", function () {
    const apiUrl = "../../backend/request-processing/api.php";
    const loading = document.getElementById("loading-state");
    const content = document.getElementById("admin-content");
    const message = document.getElementById("dashboard-message");
    const ordersBody = document.getElementById("orders-body");
    const inquiriesList = document.getElementById("inquiries-list");
    const currency = new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP"
    });
    const orderStatuses = ["pending", "confirmed", "shipped", "completed", "cancelled"];
    const inquiryStatuses = ["new", "in_progress", "closed"];

    async function request(action, values) {
        let token = "";
        if (values) {
            const tokenResponse = await fetch(apiUrl + "?action=csrf", {
                credentials: "same-origin"
            });
            const tokenData = await tokenResponse.json();
            if (!tokenResponse.ok) throw new Error(tokenData.error || "Your secure session could not be verified.");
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
        let result;
        try {
            result = await response.json();
        } catch (error) {
            throw new Error("The server returned an invalid response. Check the PHP server and database connection.");
        }
        if (!response.ok) {
            if (response.status === 401 || response.status === 403) {
                window.location.replace("login.html");
            }
            throw new Error(result.error || "The request could not be completed.");
        }
        return result;
    }

    function addOption(select, value, selected) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value.replace("_", " ");
        option.selected = value === selected;
        select.appendChild(option);
    }

    function renderOrders(orders) {
        ordersBody.replaceChildren();
        document.getElementById("orders-empty").hidden = orders.length !== 0;

        orders.forEach(function (order) {
            const row = document.createElement("tr");
            const reference = document.createElement("td");
            reference.className = "order-reference";
            reference.textContent = "#" + order.order_number.slice(0, 8).toUpperCase();

            const customer = document.createElement("td");
            customer.textContent = order.first_name + " " + order.last_name;
            const email = document.createElement("span");
            email.className = "customer-email";
            email.textContent = order.email;
            customer.appendChild(email);

            const date = document.createElement("td");
            const orderDate = new Date(order.created_at.replace(" ", "T"));
            date.textContent = Number.isNaN(orderDate.getTime())
                ? order.created_at
                : orderDate.toLocaleDateString();

            const count = document.createElement("td");
            count.textContent = order.item_count;
            const total = document.createElement("td");
            total.textContent = currency.format(Number(order.total));

            const statusCell = document.createElement("td");
            const select = document.createElement("select");
            select.className = "status-select";
            select.setAttribute("aria-label", "Order status");
            orderStatuses.forEach(function (status) { addOption(select, status, order.status); });
            statusCell.appendChild(select);

            const actionCell = document.createElement("td");
            const save = document.createElement("button");
            save.className = "save-status";
            save.type = "button";
            save.textContent = "Save";
            save.addEventListener("click", async function () {
                save.disabled = true;
                try {
                    await request("admin-order-status", {
                        orderNumber: order.order_number,
                        status: select.value
                    });
                    message.textContent = "Order status saved.";
                } catch (error) {
                    message.textContent = error.message;
                } finally {
                    save.disabled = false;
                }
            });
            actionCell.appendChild(save);
            row.append(reference, customer, date, count, total, statusCell, actionCell);
            ordersBody.appendChild(row);
        });
    }

    function renderInquiries(inquiries) {
        inquiriesList.replaceChildren();
        document.getElementById("inquiries-empty").hidden = inquiries.length !== 0;

        inquiries.forEach(function (inquiry) {
            const card = document.createElement("article");
            card.className = "inquiry-card";
            const sender = document.createElement("div");
            sender.className = "inquiry-sender";
            sender.textContent = inquiry.recipient_name;
            const email = document.createElement("span");
            email.textContent = inquiry.email;
            sender.appendChild(email);

            const text = document.createElement("p");
            text.className = "inquiry-message";
            text.textContent = inquiry.message;

            const meta = document.createElement("div");
            meta.className = "inquiry-meta";
            const date = document.createElement("span");
            const inquiryDate = new Date(inquiry.created_at.replace(" ", "T"));
            date.textContent = Number.isNaN(inquiryDate.getTime())
                ? inquiry.created_at
                : inquiryDate.toLocaleDateString();
            const select = document.createElement("select");
            select.className = "inquiry-status";
            select.setAttribute("aria-label", "Inquiry status");
            inquiryStatuses.forEach(function (status) { addOption(select, status, inquiry.status); });
            select.addEventListener("change", async function () {
                select.disabled = true;
                try {
                    await request("admin-inquiry-status", {
                        inquiryId: Number(inquiry.id),
                        status: select.value
                    });
                    message.textContent = "Inquiry status saved.";
                } catch (error) {
                    message.textContent = error.message;
                } finally {
                    select.disabled = false;
                }
            });
            meta.append(date, select);
            card.append(sender, text, meta);
            inquiriesList.appendChild(card);
        });
    }

    async function loadDashboard() {
        try {
            const result = await request("admin-dashboard");
            document.getElementById("admin-name").textContent = result.admin.firstName || "Administrator";
            document.getElementById("welcome-name").textContent = result.admin.firstName || "Admin";
            document.getElementById("stat-orders").textContent = result.stats.orders;
            document.getElementById("stat-pending").textContent = result.stats.pendingOrders;
            document.getElementById("stat-artworks").textContent = result.stats.artworks;
            document.getElementById("stat-users").textContent = result.stats.users;
            document.getElementById("stat-inquiries").textContent = result.stats.inquiries;
            document.getElementById("stat-revenue").textContent = currency.format(result.stats.revenue);
            renderOrders(result.orders);
            renderInquiries(result.inquiries);
            content.hidden = false;
            loading.hidden = true;
        } catch (error) {
            loading.textContent = error.message;
        }
    }

    document.getElementById("logout-button").addEventListener("click", async function (event) {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            await request("logout", {});
            window.location.replace("login.html");
        } catch (error) {
            message.textContent = error.message;
            button.disabled = false;
        }
    });

    loadDashboard();
});
