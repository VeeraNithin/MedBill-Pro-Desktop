# MedBill Pro — Installable 3-in-1 Offline Billing Software (Windows Desktop)

Standalone Windows desktop billing software for **Pharmacy, Clinic, and Medical Agency (GST)** built by **NGI (Nithin Group of Industries)**.

## How to Build the Windows `.exe` Installer

### Option 1: One-Click Local Build on Windows
1. Download ZIP of this repo and extract it.
2. Double-click **`BUILD_EXE.bat`**.
3. Inside the `dist/` folder, you will get:
   - **`MedBill-Pro-1.0.0-nsis.exe`** — Full Windows Installer (Desktop + Start Menu shortcut + Control Panel Uninstaller)
   - **`MedBill-Pro-1.0.0-portable.exe`** — Portable `.exe` (copy to pendrive and run on any PC without installing)

### Option 2: Build `.exe` Automatically in GitHub Cloud (No PC Needed)
Add `.github/workflows/build-windows.yml` in the GitHub Actions tab to compile the Windows `.exe` installer directly on GitHub's Windows servers and publish it to Releases automatically.

## Features
- **100% Offline-First Desktop App:** Runs in its own Windows window (no browser needed), bundles `JsBarcode` offline, and saves all bills/items/settings locally on the PC.
- **Auto Google Sheets Sync:** Automatically batch-syncs all offline & pending bills when internet connects (with duplicate invoice protection).
- **Barcode Sticker Printing & Scanning:** Add item details, choose sticker quantity, print scannable Code-128 barcodes, and scan directly with USB/Bluetooth scanners.
- **Dynamic Printer Sizes:** Supports **58mm Thermal**, **80mm Thermal**, **A5**, and **A4 Full GST**.
- **Separate Store Settings:** Independent Business Name, Address, Phone, GSTIN, Drug License, Prefix & Footer for Pharmacy, Clinic, and Agency, plus 1-click Local JSON Backup/Restore.
