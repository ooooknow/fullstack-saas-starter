(() => {
  try {
    const mode = localStorage.getItem("tutoro:admin:theme");
    const dark =
      mode === "dark" ||
      (mode !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  } catch {
    // localStorage may be unavailable; fall back to light theme
  }
})();
