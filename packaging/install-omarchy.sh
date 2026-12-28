#!/usr/bin/env bash
set -euo pipefail

echo "==> Installing Omarchy Canvas..."

# Ensure Arch/Omarchy native build dependencies exist
if command -v pacman >/dev/null 2>&1; then
  missing=()
  for pkg in webkit2gtk-4.1 gtk3 libayatana-appindicator librsvg openssl base-devel; do
    pacman -Qi "$pkg" >/dev/null 2>&1 || missing+=("$pkg")
  done
  if [ ${#missing[@]} -gt 0 ]; then
    echo "==> Installing required packages: ${missing[*]}"
    sudo pacman -S --needed --noconfirm "${missing[@]}"
  fi
fi

echo "==> Building frontend bundle..."
npm install
npm run build

echo "==> Compiling native Rust Tauri binary (release)..."
cargo build --release --manifest-path src-tauri/Cargo.toml

echo "==> Installing binary, icon, and Omarchy launcher entry..."
mkdir -p "$HOME/.local/bin" "$HOME/.local/share/applications" "$HOME/.local/share/icons/hicolor/scalable/apps" "$HOME/.local/share/icons/hicolor/128x128/apps"

install -m755 src-tauri/target/release/omarchy-canvas "$HOME/.local/bin/omarchy-canvas"
install -m644 src-tauri/icons/icon.svg "$HOME/.local/share/icons/hicolor/scalable/apps/omarchy-canvas.svg"
install -m644 src-tauri/icons/128x128.png "$HOME/.local/share/icons/hicolor/128x128/apps/omarchy-canvas.png"
sed "s|^Exec=.*|Exec=$HOME/.local/bin/omarchy-canvas|" packaging/omarchy-canvas.desktop > "$HOME/.local/share/applications/omarchy-canvas.desktop"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$HOME/.local/share/applications" || true
fi

echo ""
echo "Done! Launch 'Omarchy Canvas' from the Omarchy app launcher (Super + Space)"
echo "or run: ~/.local/bin/omarchy-canvas"
echo "Optional Hyprland keybinding snippet: packaging/hyprland-rules.conf"
