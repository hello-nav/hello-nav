if (document.documentElement) {
  var isDarkTheme = false
  try {
    var savedTheme = window.localStorage.getItem('__THEME__')
    isDarkTheme = savedTheme === 'dark' || savedTheme === 'theme--dark'
    // Normalize preferences saved before the root used data-theme.
    if (savedTheme === 'theme--dark' || savedTheme === '') {
      window.localStorage.setItem('__THEME__', isDarkTheme ? 'dark' : 'light')
    }
  } catch (_) {
    // Storage may be unavailable in hardened privacy modes; light is safe.
  }

  document.documentElement.dataset.theme = isDarkTheme ? 'dark' : 'light'
  if (isDarkTheme) {
    document.querySelector('meta[name="theme-color"]').setAttribute('content', 'rgba(45, 46, 48, 0.9)')
  }
}
