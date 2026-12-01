if (document.documentElement) {
  var isDarkTheme = false
  try {
    isDarkTheme = window.localStorage.__THEME__ === 'theme--dark'
  } catch (_) {
    // Storage may be unavailable in hardened privacy modes; light is safe.
  }

  document.documentElement.classList.toggle('theme--dark', isDarkTheme)
  if (isDarkTheme) {
    document.querySelector('meta[name="theme-color"]').setAttribute('content', 'rgba(45, 46, 48, 0.9)')
  }
}
