// Run by the Android wrapper in the app's page after it loads (not part of the web app).
// A file the app hands over (an <a download> with a blob: or data: link) goes to the phone through
// BabyAndroid.save(name, type, base64); window.print() goes to Android's print service.
(function () {
  if (window.__babyA || !window.BabyAndroid) return; window.__babyA = 1;
  var send = function (href, name) {
    fetch(href).then(function (r) { return r.blob(); }).then(function (b) {
      var fr = new FileReader();
      fr.onload = function () { var s = String(fr.result), i = s.indexOf(','); BabyAndroid.save(name || 'download', b.type || '', s.slice(i + 1)); };
      fr.readAsDataURL(b);
    }).catch(function (e) { BabyAndroid.failed(String(e)); });
  };
  var isFile = function (h) { return h.indexOf('blob:') === 0 || h.indexOf('data:') === 0; };
  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var h = this.href || '';
    if (this.hasAttribute('download') && isFile(h)) { send(h, this.getAttribute('download')); return; }
    return click.apply(this, arguments);
  };
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[download]'); if (!a) return;
    var h = a.href || ''; if (isFile(h)) { e.preventDefault(); send(h, a.getAttribute('download')); }
  }, true);
  window.print = function () { BabyAndroid.print(); };
})();
