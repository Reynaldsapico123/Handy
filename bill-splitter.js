async function initializeBillSplitter() {
  const buildId = document.querySelector('meta[name="handy-build"]')?.content || "development";
  const stylesheetUrl = new URL("bill-splitter.css", window.location.href);
  stylesheetUrl.searchParams.set("v", buildId);
  await new Promise((resolve, reject) => {
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = stylesheetUrl;
    stylesheet.onload = resolve;
    stylesheet.onerror = () => {
      stylesheet.remove();
      reject(new Error("Could not load bill splitter styles."));
    };
    document.head.append(stylesheet);
  });

  const mount = document.querySelector("#billSplitterMount");
  const fragmentUrl = new URL("bill-splitter.html", window.location.href);
  fragmentUrl.searchParams.set("v", buildId);
  const response = await fetch(fragmentUrl);
  if (!response.ok) throw new Error("Could not load the bill splitter");
  mount.innerHTML = await response.text();

  const modal = document.querySelector("#billSplitterModal");
  const subtotalInput = document.querySelector("#billSubtotal");
  const taxRateInput = document.querySelector("#billTaxRate");
  const tipRateInput = document.querySelector("#billTipRate");
  const dinersInput = document.querySelector("#billDiners");
  const customModeInput = document.querySelector("#billCustomMode");
  const results = document.querySelector("#billResults");
  const equalSplitSection = document.querySelector("#billEqualSplitSection");
  const customSplitSection = document.querySelector("#billCustomSplitSection");
  const customSharesContainer = document.querySelector("#billCustomShares");
  const customSumStatus = document.querySelector("#billCustomSum");
  const status = document.querySelector("#billStatus");
  const copyButton = document.querySelector("#billCopy");
  let summary = "";
  let customEntries = [];
  let equalShares = [];
  let lastTotalCents = 0;

  function formatMoney(cents) {
    return (cents / 100).toFixed(2);
  }

  function updateCustomEntries(count, initialShares = []) {
    customEntries = customEntries.slice(0, count);
    while (customEntries.length < count) {
      const index = customEntries.length;
      customEntries.push({
        name: `Person ${index + 1}`,
        amount: initialShares[index] === undefined ? "0.00" : formatMoney(initialShares[index])
      });
    }

    customSharesContainer.replaceChildren(...customEntries.map((entry, index) => {
      const row = document.createElement("div");
      row.className = "bill-splitter-custom-row";

      const nameLabel = document.createElement("label");
      nameLabel.textContent = `Person ${index + 1} name (optional)`;
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.maxLength = 50;
      nameInput.autocomplete = "off";
      nameInput.value = entry.name;
      nameInput.setAttribute("aria-label", `Person ${index + 1} name, optional`);
      nameInput.addEventListener("input", () => {
        entry.name = nameInput.value;
        updateCustomSummary();
      });
      nameLabel.append(nameInput);

      const amountLabel = document.createElement("label");
      amountLabel.textContent = "Amount";
      const amountInput = document.createElement("input");
      amountInput.type = "number";
      amountInput.min = "0";
      amountInput.max = "999999999";
      amountInput.step = "0.01";
      amountInput.inputMode = "decimal";
      amountInput.value = entry.amount;
      amountInput.setAttribute("aria-label", `Person ${index + 1} amount`);
      amountInput.addEventListener("input", () => {
        entry.amount = amountInput.value;
        updateCustomSummary();
      });
      amountLabel.append(amountInput);
      row.append(nameLabel, amountLabel);
      return row;
    }));
  }

  function updateCustomSummary(totalCents = lastTotalCents) {
    status.textContent = "";
    if (customEntries.length !== dinersInput.valueAsNumber) {
      customSumStatus.textContent = "Finish editing the number of people to update shares.";
      summary = "";
      copyButton.disabled = true;
      return;
    }
    const amounts = customEntries.map((entry) => {
      if (!entry.amount.trim()) return null;
      const amount = Number(entry.amount);
      if (!Number.isFinite(amount) || amount < 0 || amount > 999999999) return null;
      return Math.round(amount * 100);
    });
    if (amounts.some((amount) => amount === null)) {
      customSumStatus.textContent = "Enter a valid amount for each person.";
      summary = "";
      copyButton.disabled = true;
      return;
    }

    const assignedCents = amounts.reduce((sum, amount) => sum + amount, 0);
    const differenceCents = totalCents - assignedCents;
    if (differenceCents > 0) {
      customSumStatus.textContent = `${formatMoney(assignedCents)} assigned; ${formatMoney(differenceCents)} remaining.`;
      summary = "";
      copyButton.disabled = true;
      return;
    }
    if (differenceCents < 0) {
      customSumStatus.textContent = `${formatMoney(assignedCents)} assigned; ${formatMoney(Math.abs(differenceCents))} over the total.`;
      summary = "";
      copyButton.disabled = true;
      return;
    }

    customSumStatus.textContent = "Shares add up to the total.";
    summary = [
      `Subtotal: ${document.querySelector("#billSubtotalResult").textContent}`,
      `Tax: ${document.querySelector("#billTax").textContent}`,
      `Tip: ${document.querySelector("#billTip").textContent}`,
      `Total: ${formatMoney(totalCents)}`,
      ...customEntries.map((entry, index) =>
        `${entry.name.trim() || `Person ${index + 1}`}: ${formatMoney(amounts[index])}`
      )
    ].join("\n");
    copyButton.disabled = false;
  }

  function calculate() {
    status.textContent = "";
    const subtotal = subtotalInput.valueAsNumber;
    const taxRate = taxRateInput.valueAsNumber;
    const tipRate = tipRateInput.valueAsNumber;
    const diners = dinersInput.valueAsNumber;
    const valid = [subtotal, taxRate, tipRate, diners].every(Number.isFinite)
      && subtotal >= 0
      && subtotal <= 999999999
      && taxRate >= 0
      && taxRate <= 100
      && tipRate >= 0
      && tipRate <= 100
      && Number.isInteger(diners)
      && diners >= 1
      && diners <= 50;

    if (!valid) {
      results.hidden = true;
      copyButton.disabled = true;
      summary = "";
      status.textContent = "Enter a valid subtotal, tax, tip, and number of people.";
      return;
    }

    const subtotalCents = Math.round(subtotal * 100);
    const taxCents = Math.round(subtotalCents * taxRate / 100);
    const tipCents = Math.round(subtotalCents * tipRate / 100);
    const totalCents = subtotalCents + taxCents + tipCents;
    lastTotalCents = totalCents;
    const baseShare = Math.floor(totalCents / diners);
    const extraCents = totalCents % diners;
    const shares = Array.from({ length: diners }, (_, index) =>
      baseShare + (index < extraCents ? 1 : 0)
    );
    equalShares = shares;

    document.querySelector("#billSubtotalResult").textContent = formatMoney(subtotalCents);
    document.querySelector("#billTax").textContent = formatMoney(taxCents);
    document.querySelector("#billTip").textContent = formatMoney(tipCents);
    document.querySelector("#billTotal").textContent = formatMoney(totalCents);
    const shareItems = shares.map((share, index) => {
      const item = document.createElement("li");
      const person = document.createElement("span");
      const amount = document.createElement("strong");
      person.textContent = `Person ${index + 1}`;
      amount.textContent = formatMoney(share);
      item.append(person, amount);
      return item;
    });
    document.querySelector("#billShares").replaceChildren(...shareItems);
    results.hidden = false;
    equalSplitSection.hidden = customModeInput.checked;
    customSplitSection.hidden = !customModeInput.checked;
    if (customModeInput.checked) {
      updateCustomSummary(totalCents);
    } else {
      summary = [
        `Subtotal: ${formatMoney(subtotalCents)}`,
        `Tax: ${formatMoney(taxCents)}`,
        `Tip: ${formatMoney(tipCents)}`,
        `Total: ${formatMoney(totalCents)}`,
        ...shares.map((share, index) => `Person ${index + 1}: ${formatMoney(share)}`)
      ].join("\n");
      copyButton.disabled = false;
      customSumStatus.textContent = "";
    }
  }

  [subtotalInput, taxRateInput, tipRateInput, dinersInput].forEach((input) =>
    input.addEventListener("input", calculate)
  );
  customModeInput.addEventListener("change", () => {
    if (customModeInput.checked && customEntries.length !== dinersInput.valueAsNumber) {
      updateCustomEntries(dinersInput.valueAsNumber, equalShares);
    }
    calculate();
  });
  dinersInput.addEventListener("change", () => {
    const diners = dinersInput.valueAsNumber;
    if (Number.isInteger(diners) && diners >= 1 && diners <= 50 && customModeInput.checked) {
      updateCustomEntries(diners);
    }
    calculate();
  });
  copyButton.addEventListener("click", async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
      await navigator.clipboard.writeText(summary);
      status.textContent = "Split summary copied.";
    } catch (error) {
      console.error("Could not copy the bill split summary.", error);
      status.textContent = "Could not copy the summary. Check clipboard permissions.";
    }
  });

  window.openBillSplitter = function () {
    window.openAccessibleModal(modal);
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  };
  function close() {
    modal.hidden = true;
    document.body.style.overflow = "";
  }
  modal.querySelectorAll("[data-close-bill-splitter]").forEach((element) =>
    element.addEventListener("click", close)
  );
  calculate();
}

const billSplitterInitialization = initializeBillSplitter();
window.handyToolInitialization.set("bill-splitter", billSplitterInitialization);
billSplitterInitialization.catch((error) => console.error(error));
