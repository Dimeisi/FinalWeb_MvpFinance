// =====================================================================
// theme-boot.js — loaded in <head> WITHOUT defer, so it runs before the
// page is drawn. A visitor who chose the dark theme never sees a white
// flash while the other scripts load. (assem.js keeps the button in step.)
// =====================================================================
try {
  if (localStorage.getItem('ortaq-theme') === 'dark') document.documentElement.classList.add('dark');
} catch {
  // storage blocked: the light theme is used
}
