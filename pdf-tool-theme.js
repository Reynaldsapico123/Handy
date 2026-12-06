(() => {
  try {
    document.body.classList.toggle("dark", localStorage.getItem("handy-theme") === "dark");
  } catch {
    // Use the light theme when storage is unavailable.
  }
})();
