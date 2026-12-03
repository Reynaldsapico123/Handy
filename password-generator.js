async function initializePasswordGenerator() {
  const mount = document.querySelector("#passwordMount");
  if (!mount) throw new Error("Could not find the Password Generator mount.");
  const response = await window.handyFetchToolFragment("password-generator");
  if (!response.ok) throw new Error("Could not load the Password Generator.");
  mount.innerHTML = await response.text();

  const modal = document.querySelector("#passwordModal");
  const lengthSlider = document.querySelector("#passwordLength");
  const lengthValue = document.querySelector("#lengthValue");
  const uppercaseToggle = document.querySelector("#uppercaseToggle");
  const numbersToggle = document.querySelector("#numbersToggle");
  const symbolsToggle = document.querySelector("#symbolsToggle");
  const passwordDisplay = document.querySelector("#generatedPassword");
  const copyButton = document.querySelector("#copyPassword");
  const status = document.querySelector("#passwordStatus");
  const lowercase = "abcdefghijklmnopqrstuvwxyz";
  const characterSets = {
    uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    numbers: "0123456789",
    symbols: "!@#$%^&*()-_=+[]{}|;:,.<>?/`~"
  };

  function randomIndex(max) {
    const range = 0x100000000;
    const limit = range - (range % max);
    const value = new Uint32Array(1);
    do {
      crypto.getRandomValues(value);
    } while (value[0] >= limit);
    return value[0] % max;
  }

  function generatePassword(length) {
    const selectedSets = [
      ...(uppercaseToggle.checked ? [characterSets.uppercase] : []),
      ...(numbersToggle.checked ? [characterSets.numbers] : []),
      ...(symbolsToggle.checked ? [characterSets.symbols] : [])
    ];
    const pool = lowercase + selectedSets.join("");
    const characters = selectedSets.map((set) => set[randomIndex(set.length)]);
    while (characters.length < length) characters.push(pool[randomIndex(pool.length)]);
    for (let index = characters.length - 1; index > 0; index -= 1) {
      const swapIndex = randomIndex(index + 1);
      [characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]];
    }
    return characters.join("");
  }

  lengthValue.value = lengthSlider.value;
  lengthValue.textContent = lengthSlider.value;
  lengthSlider.addEventListener("input", () => {
    lengthValue.value = lengthSlider.value;
    lengthValue.textContent = lengthSlider.value;
  });
  document.querySelector("#generatePassword").addEventListener("click", () => {
    try {
      passwordDisplay.textContent = generatePassword(Number(lengthSlider.value));
      copyButton.disabled = false;
      status.textContent = "";
    } catch (error) {
      console.error("Could not generate a secure password.", error);
      status.textContent = "Secure password generation is unavailable in this browser.";
    }
  });
  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(passwordDisplay.textContent);
      status.textContent = "Password copied.";
    } catch (error) {
      console.error("Could not copy the password.", error);
      status.textContent = "Copy is unavailable. Select and copy the password manually.";
    }
  });
  modal.addEventListener("click", (event) => {
    if (event.target.closest("[data-close-password]")) modal.hidden = true;
  });

  window.openPasswordGenerator = () => {
    if (typeof window.isHandyPremium === "function" && !window.isHandyPremium()) {
      showToast("Password Generator is a Premium feature. Upgrade to unlock it.");
      return;
    }
    modal.hidden = false;
  };
}

const passwordGeneratorInitialization = initializePasswordGenerator();
window.handyToolInitialization.set("password", passwordGeneratorInitialization);