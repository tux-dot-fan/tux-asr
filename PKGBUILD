# Maintainer: tux.fan <664543912@qq.com>
pkgname=tux-asr
pkgver=1.7.0
pkgrel=1
pkgdesc="Offline voice input method (GJS + GTK4 + WebKitGTK): shortcut overlay injects text at the cursor"
arch=('any')
url="https://github.com/tux-dot-fan/tux-asr"
license=('GPL-3.0-or-later')
depends=('gjs' 'gtk4' 'webkitgtk-6.0' 'libadwaita' 'gtk3' 'webkit2gtk-4.1' 'pipewire' 'wl-clipboard' 'curl' 'libnotify')
optdepends=(
  'docker: run the local sherpa-onnx ASR engine'
  'ydotool: inject the transcript with Ctrl+V (otherwise clipboard only)'
)
options=('!strip' '!debug')
source=("$pkgname-$pkgver.tar.gz::https://github.com/tux-dot-fan/tux-asr/archive/refs/tags/v$pkgver.tar.gz")
sha256sums=('SKIP')

package() {
  cd "$srcdir/$pkgname-$pkgver"

  install -d "$pkgdir/usr/lib/tux-asr/ui" "$pkgdir/usr/lib/tux-asr/template"
  install -d "$pkgdir/usr/bin" "$pkgdir/usr/share/applications"
  install -d "$pkgdir/usr/share/icons/hicolor/scalable/apps"

  install -m 755 launch.sh overlay-toggle.sh packaging/stop-running-instance.sh "$pkgdir/usr/lib/tux-asr/"
  install -m 644 asr.js overlay-helper.js "$pkgdir/usr/lib/tux-asr/"
  install -m 644 ui/* "$pkgdir/usr/lib/tux-asr/ui/"
  install -Dm 644 plugins/*.json -t "$pkgdir/usr/lib/tux-asr/plugins/"
  install -m 644 template/app.py template/Dockerfile "$pkgdir/usr/lib/tux-asr/template/"

  install -m 755 packaging/bin/tux-asr "$pkgdir/usr/bin/tux-asr"
  install -m 644 packaging/fan.tux.asr.desktop "$pkgdir/usr/share/applications/"
  install -m 644 asr.svg "$pkgdir/usr/share/icons/hicolor/scalable/apps/"

  install -Dm 644 LICENSE -t "$pkgdir/usr/share/licenses/$pkgname/"
}

post_install() {
  /usr/lib/tux-asr/stop-running-instance.sh /usr/lib/tux-asr || true
}

post_upgrade() {
  /usr/lib/tux-asr/stop-running-instance.sh /usr/lib/tux-asr || true
}

pre_remove() {
  /usr/lib/tux-asr/stop-running-instance.sh --no-relaunch /usr/lib/tux-asr || true
}
