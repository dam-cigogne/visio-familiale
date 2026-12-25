/* Écrit pour les très vieux navigateurs (iPad 2 par exemple), qui ignorent le reste de l'appli. */
(function () {
  if (window.RTCPeerConnection && 'noModule' in document.createElement('script')) {
    setTimeout(function () { // le navigateur sait faire de la visio mais l'appli n'a pas demarre
      if (window.__visio) return;
      var d = document.createElement('p'); d.style.cssText = 'position:fixed;left:0;right:0;top:0;padding:20px;margin:0;background:#C93A2E;color:#fff;font:22px sans-serif;text-align:center;z-index:99';
      d.textContent = 'L\u2019appli ne d\u00e9marre pas. Mets \u00e0 jour ce navigateur (sur le r\u00e9troprojecteur : \u00ab Android System WebView \u00bb dans le Play Store), puis recommence.'; document.body.appendChild(d);
    }, 15000);
    return;
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.body.innerHTML = '<div style="padding:40px;font:24px sans-serif;text-align:center"><h1>Appareil trop ancien</h1><p>Ce navigateur ne sait pas faire de visio. Sur iPhone ou iPad, il faut iOS 13 ou plus, dans Safari. Sur Android, ouvre le lien dans Chrome \u00e0 jour.</p></div>';
  });
})();
