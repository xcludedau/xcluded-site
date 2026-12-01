
/* XCLUDED - Instant Quote Calculator */

// Our standard retail prices
let tintPrices = {};
let tintRemovalPrice;
let bookingDeposit;

// Calculate an estimated quote
function calculateQuote(vehicleType, needsRemoval) {

    const tintPrice = tintPrices[vehicleType];

    if (!Number.isFinite(tintPrice) || !Number.isFinite(tintRemovalPrice) || !Number.isFinite(bookingDeposit)) {
        return null;
    }

    const removalCost = needsRemoval ? tintRemovalPrice : 0;

    const total = tintPrice + removalCost;

    return {
        tintPrice: tintPrice,
        removalCost: removalCost,
        total: total,
        deposit: bookingDeposit,
        remainingBalance: total - bookingDeposit
    };
}

/* Update the quote displayed on the website */

const vehicleSelect = document.getElementById("vehicleType");
const removalCheckbox = document.getElementById("tintRemoval");
const quoteTotal = document.getElementById("quoteTotal");
const quoteBreakdown = document.getElementById("quoteBreakdown");

function updateQuote() {

    const vehicleType = vehicleSelect.value;
    const needsRemoval = removalCheckbox.checked;

    const quote = calculateQuote(vehicleType, needsRemoval);

    if (quote === null) {
        quoteTotal.textContent = "Manual quote / price to be confirmed";
        quoteBreakdown.textContent = "";
        return;
    }

    quoteTotal.textContent = "$" + quote.total;

    quoteBreakdown.textContent =
        "Vehicle tinting: $" + quote.tintPrice +
        " | Removal: $" + quote.removalCost +
        " | $" + quote.deposit + " deposit credited towards total after confirmation";
}

// Update when a customer changes their selection
vehicleSelect.addEventListener("change", updateQuote);
removalCheckbox.addEventListener("change", updateQuote);

// Display the correct quote when the page loads
updateQuote();
fetch(window.XCLUDED_ENQUIRY_ENDPOINT).then(r=>{if(!r.ok)throw Error();return r.json()}).then(r=>{tintPrices=Object.fromEntries(r.pricing.map(x=>[x.code,x.amount_cents/100]));tintRemovalPrice=tintPrices.removal;bookingDeposit=tintPrices.deposit;updateQuote()}).catch(()=>updateQuote());

// Pass the current estimate to the booking form in the same browser.
const quoteBookingLink = document.getElementById("quoteBookingLink");
if (quoteBookingLink) {
    quoteBookingLink.addEventListener("click", (event) => {
        const quote = calculateQuote(vehicleSelect.value, removalCheckbox.checked);
        const year = document.getElementById("vehicleYear").value.trim();
        const make = document.getElementById("vehicleMake").value.trim();
        const model = document.getElementById("vehicleModel").value.trim();
        const warning = document.getElementById("quoteValidation");
        warning.hidden = true;
        if (year && (!/^\d{4}$/.test(year) || Number(year) < 1950 || Number(year) > new Date().getFullYear() + 1)) {
            event.preventDefault();
            warning.textContent = "Please enter a valid vehicle year, or leave it blank if unsure.";
            warning.hidden = false;
            document.getElementById("vehicleYear").focus();
            return;
        }
        try { sessionStorage.setItem("xcludedQuoteDraft", JSON.stringify({
            vehicleType: vehicleSelect.value,
            vehicle: [year, make, model].filter(Boolean).join(" "),
            year: year,
            make: make,
            model: model,
            shade: document.getElementById("tintShade").value,
            removal: removalCheckbox.checked,
            quote: quote
        })); } catch {}
        const params = new URLSearchParams({
            year, make, model,
            shade: document.getElementById("tintShade").value,
            vehicleType: vehicleSelect.value,
            removal: removalCheckbox.checked ? "Yes" : "No",
            estimate: quote ? String(quote.total) : ''
        });
        quoteBookingLink.href = "booking.html?" + params.toString();
    });
}
