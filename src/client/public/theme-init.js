(function () {
  var key = "vdab-theme";
  var fallback = "dark";
  var theme;
  try {
    theme = localStorage.getItem(key);
  } catch (error) {
    theme = null;
  }
  if (theme !== "light" && theme !== "dark") {
    theme = fallback;
  }
  var root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(theme);
  root.style.colorScheme = theme;
})();
