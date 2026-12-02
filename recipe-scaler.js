async function initializeRecipeScaler() {
  const buildId = document.querySelector('meta[name="handy-build"]')?.content || "development";
  const stylesheetUrl = new URL("recipe-scaler.css", window.location.href);
  stylesheetUrl.searchParams.set("v", buildId);
  await new Promise((resolve, reject) => {
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = stylesheetUrl;
    stylesheet.onload = resolve;
    stylesheet.onerror = () => {
      stylesheet.remove();
      reject(new Error("Could not load recipe scaler styles."));
    };
    document.head.append(stylesheet);
  });

  const fragmentUrl = new URL("recipe-scaler.html", window.location.href);
  fragmentUrl.searchParams.set("v", buildId);
  const response = await fetch(fragmentUrl);
  if (!response.ok) throw new Error("Could not load the recipe scaler");
  document.querySelector("#recipeScalerMount").innerHTML = await response.text();

  const modal = document.querySelector("#recipeScalerModal");
  const originalServings = document.querySelector("#recipeOriginalServings");
  const targetServings = document.querySelector("#recipeTargetServings");
  const ingredientRowsElement = document.querySelector("#recipeIngredientRows");
  const results = document.querySelector("#recipeResults");
  const scaledIngredients = document.querySelector("#recipeScaledIngredients");
  const status = document.querySelector("#recipeScaleStatus");
  const copyButton = document.querySelector("#recipeCopy");
  let ingredients = [{ amount: "", unit: "", name: "" }];
  let summary = "";

  function formatAmount(value) {
    const whole = Math.floor(value);
    const fraction = value - whole;
    let best = null;
    for (const denominator of [2, 3, 4, 8, 16]) {
      const numerator = Math.round(fraction * denominator);
      const candidate = numerator / denominator;
      const difference = Math.abs(fraction - candidate);
      if (!best || difference < best.difference) {
        best = { numerator, denominator, difference };
      }
    }

    if (best && best.difference <= 0.015) {
      if (best.numerator === best.denominator) return String(whole + 1);
      if (best.numerator === 0) return String(whole);
      let numerator = best.numerator;
      let denominator = best.denominator;
      let divisor = numerator;
      let remainder = denominator;
      while (remainder) [divisor, remainder] = [remainder, divisor % remainder];
      numerator /= divisor;
      denominator /= divisor;
      const fractionText = `${numerator}/${denominator}`;
      return whole ? `${whole} ${fractionText}` : fractionText;
    }

    return value.toFixed(2).replace(/\.?0+$/, "");
  }

  function renderIngredientRows() {
    ingredientRowsElement.replaceChildren(...ingredients.map((ingredient, index) => {
      const row = document.createElement("div");
      row.className = "recipe-ingredient-row";

      const amountLabel = document.createElement("label");
      amountLabel.textContent = "Amount";
      const amountInput = document.createElement("input");
      amountInput.type = "number";
      amountInput.min = "0";
      amountInput.max = "1000000";
      amountInput.step = "any";
      amountInput.inputMode = "decimal";
      amountInput.required = true;
      amountInput.value = ingredient.amount;
      amountInput.setAttribute("aria-label", `Ingredient ${index + 1} amount`);
      amountInput.addEventListener("input", () => {
        ingredient.amount = amountInput.value;
        updateScaledRecipe();
      });
      amountLabel.append(amountInput);

      const unitLabel = document.createElement("label");
      unitLabel.textContent = "Unit";
      const unitInput = document.createElement("input");
      unitInput.type = "text";
      unitInput.maxLength = 24;
      unitInput.value = ingredient.unit;
      unitInput.setAttribute("aria-label", `Ingredient ${index + 1} unit, optional`);
      unitInput.addEventListener("input", () => {
        ingredient.unit = unitInput.value;
        updateScaledRecipe();
      });
      unitLabel.append(unitInput);

      const nameLabel = document.createElement("label");
      nameLabel.textContent = "Ingredient";
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.maxLength = 100;
      nameInput.required = true;
      nameInput.value = ingredient.name;
      nameInput.setAttribute("aria-label", `Ingredient ${index + 1} name`);
      nameInput.addEventListener("input", () => {
        ingredient.name = nameInput.value;
        updateScaledRecipe();
      });
      nameLabel.append(nameInput);

      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "recipe-remove-ingredient";
      removeButton.textContent = "×";
      removeButton.disabled = ingredients.length === 1;
      removeButton.setAttribute("aria-label", `Remove ingredient ${index + 1}`);
      removeButton.addEventListener("click", () => {
        if (ingredients.length <= 1) return;
        ingredients.splice(index, 1);
        renderIngredientRows();
        updateScaledRecipe();
      });

      row.append(amountLabel, unitLabel, nameLabel, removeButton);
      return row;
    }));
  }

  function updateScaledRecipe() {
    status.textContent = "";
    const original = originalServings.valueAsNumber;
    const target = targetServings.valueAsNumber;
    const validServings = Number.isInteger(original) && original >= 1 && original <= 100
      && Number.isInteger(target) && target >= 1 && target <= 100;
    const validIngredients = ingredients.length > 0 && ingredients.every((ingredient) => {
      const amount = Number(ingredient.amount);
      return ingredient.amount.trim() !== ""
        && Number.isFinite(amount)
        && amount > 0
        && amount <= 1000000
        && ingredient.name.trim() !== "";
    });

    if (!validServings || !validIngredients) {
      results.hidden = true;
      copyButton.disabled = true;
      summary = "";
      status.textContent = "Enter valid servings and complete each ingredient row.";
      return;
    }

    const factor = target / original;
    const scaled = ingredients.map((ingredient) => {
      const amount = formatAmount(Number(ingredient.amount) * factor);
      return [amount, ingredient.unit.trim(), ingredient.name.trim()].filter(Boolean).join(" ");
    });
    scaledIngredients.replaceChildren(...scaled.map((line) => {
      const item = document.createElement("li");
      item.textContent = line;
      return item;
    }));
    summary = [`Scaled for ${target} servings`, ...scaled].join("\n");
    results.hidden = false;
    copyButton.disabled = false;
    status.textContent = `Scaled for ${target} servings.`;
  }

  document.querySelector("#recipeAddIngredient").addEventListener("click", () => {
    ingredients.push({ amount: "", unit: "", name: "" });
    renderIngredientRows();
    updateScaledRecipe();
    ingredientRowsElement.lastElementChild?.querySelector('input[aria-label$="name"]')?.focus();
  });
  [originalServings, targetServings].forEach((input) =>
    input.addEventListener("input", updateScaledRecipe)
  );
  copyButton.addEventListener("click", async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
      await navigator.clipboard.writeText(summary);
      status.textContent = "Scaled recipe copied.";
    } catch (error) {
      console.error("Could not copy the scaled recipe.", error);
      status.textContent = "Could not copy the recipe. Check clipboard permissions.";
    }
  });

  window.openRecipeScaler = function () {
    window.openAccessibleModal(modal);
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  };
  function close() {
    modal.hidden = true;
    document.body.style.overflow = "";
  }
  modal.querySelectorAll("[data-close-recipe-scaler]").forEach((element) =>
    element.addEventListener("click", close)
  );
  renderIngredientRows();
  updateScaledRecipe();
}

const recipeScalerInitialization = initializeRecipeScaler();
window.handyToolInitialization.set("recipe-scaler", recipeScalerInitialization);
recipeScalerInitialization.catch((error) => console.error(error));
