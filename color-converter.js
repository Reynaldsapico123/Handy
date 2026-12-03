async function initializeColorConverter() {
  const mount = document.querySelector("#colorMount");
  if (!mount) throw new Error("Could not find the Color Converter mount.");
  const response = await window.handyFetchToolFragment("color-converter");
  if (!response.ok) throw new Error("Could not load the Color Converter.");
  mount.innerHTML = await response.text();

  const modal = document.querySelector("#colorModal");
  const hexInput = document.querySelector("#hexInput");
  const rgbOutput = document.querySelector("#rgbOutput");
  const hslOutput = document.querySelector("#hslOutput");
  const cmykOutput = document.querySelector("#cmykOutput");
  const colorSwatch = document.querySelector("#colorSwatch");
  const status = document.querySelector("#colorStatus");
  const copyButton = document.querySelector("#copyColor");

  function convertColor() {
    const hex = hexInput.value.trim().replace(/^#/, "");
    if (!/^[\da-f]{6}$/i.test(hex)) {
      status.textContent = "Enter a valid 6-digit HEX color.";
      rgbOutput.textContent = "—";
      hslOutput.textContent = "—";
      cmykOutput.textContent = "—";
      copyButton.disabled = true;
      return null;
    }

    const normalized = `#${hex.toUpperCase()}`;
    const [r, g, b] = [0, 1, 2].map((index) => parseInt(hex.slice(index * 2, index * 2 + 2), 16));
    const red = r / 255;
    const green = g / 255;
    const blue = b / 255;
    const maximum = Math.max(red, green, blue);
    const minimum = Math.min(red, green, blue);
    const delta = maximum - minimum;
    let hue = 0;
    if (delta) {
      if (maximum === red) hue = ((green - blue) / delta) % 6;
      else if (maximum === green) hue = (blue - red) / delta + 2;
      else hue = (red - green) / delta + 4;
      hue = Math.round((hue * 60 + 360) % 360);
    }
    const lightness = (maximum + minimum) / 2;
    const saturation = delta ? delta / (1 - Math.abs(2 * lightness - 1)) : 0;
    const black = 1 - maximum;
    const cyan = maximum === 0 ? 0 : (1 - red - black) / (1 - black);
    const magenta = maximum === 0 ? 0 : (1 - green - black) / (1 - black);
    const yellow = maximum === 0 ? 0 : (1 - blue - black) / (1 - black);

    hexInput.value = normalized;
    colorSwatch.style.backgroundColor = normalized;
    rgbOutput.textContent = `${r}, ${g}, ${b}`;
    hslOutput.textContent = `hsl(${hue}, ${Math.round(saturation * 100)}%, ${Math.round(lightness * 100)}%)`;
    cmykOutput.textContent = `C: ${Math.round(cyan * 100)}%, M: ${Math.round(magenta * 100)}%, Y: ${Math.round(yellow * 100)}%, K: ${Math.round(black * 100)}%`;
    status.textContent = "";
    copyButton.disabled = false;
    return normalized;
  }

  hexInput.addEventListener("input", convertColor);
  copyButton.addEventListener("click", async () => {
    const normalized = convertColor();
    if (!normalized) return;
    try {
      await navigator.clipboard.writeText(normalized);
      status.textContent = "HEX color copied.";
    } catch (error) {
      console.error("Could not copy the color.", error);
      status.textContent = "Copy is unavailable. Select and copy the HEX value manually.";
    }
  });
  modal.addEventListener("click", (event) => {
    if (event.target.closest("[data-close-color]")) modal.hidden = true;
  });
  convertColor();
  window.openColorConverter = () => { modal.hidden = false; };
}

const colorConverterInitialization = initializeColorConverter();
window.handyToolInitialization.set("color", colorConverterInitialization);