<div align="center">

# Kanagawa Theme & Live Studio for Google Antigravity 2.x

**Tùy biến giao diện kính mờ, hình nền 4K, kho ảnh online & AI phối màu tự động cho Google Antigravity & Antigravity IDE**

[🇻🇳 Tiếng Việt](#-tiếng-việt) · [🇺🇸 English](#-english) · [🎨 Bộ sưu tập Preset](#-bộ-sưu-tập-preset--preset-gallery) · [⚡ Cài đặt nhanh](#-2-cài-đặt-nhanh)

</div>

---

## ✨ Demo & Xem trước / Live Preview

| Workspace 3 cột Kính mờ (`Frosted Glass`) | Theme Studio 2 cánh — Hồ sơ & ✨ AI Tự phối màu (`🇻🇳 VI`) |
| :---: | :---: |
| ![Workspace 3 Columns Live](docs/screenshots/workspace-3col-live.jpg) | ![Theme Studio Profiles 2-Wing VI](docs/screenshots/studio-profiles-2wing-vi.jpg) |
| *Chat kính mờ + Avatar tùy chỉnh + Monaco Editor trong suốt & nút `Theme Studio` ngay dưới `+ New Conversation`* | *Bố cục 2 cánh mở trống giữa (`Kanagawa Dragon`): 10 hồ sơ bên trái, Live Preview & ✨ Tự thiết kế hồ sơ bên phải* |

| Kho hình nền Wallhaven 4K + Xem trước & Hiệu ứng (`🇺🇸 EN`) | Bảng màu Dark/Light & Thư viện Avatar tách riêng (`Nordic Frost`) |
| :---: | :---: |
| ![Theme Studio Wallpaper Online EN](docs/screenshots/studio-wallpaper-online-en.jpg) | ![Theme Studio Colors and Avatars 2-Wing EN](docs/screenshots/studio-colors-avatars-2wing-en.jpg) |
| *Tìm ảnh Wallhaven 4K, ướm thử lên app (`Try Live on App`) trước khi tải & kéo hiệu ứng thời gian thực bên phải* | *Chỉnh toàn bộ bảng màu, Gradient Composer bên trái & quản lý thư viện Avatar / Icon riêng bên phải* |

---

## 🎨 Bộ sưu tập Preset / Preset Gallery

Bấm **1-click** trong tab **Hồ sơ (Profiles)** để đổi trọn bộ **hình nền + bảng màu + độ mờ kính + viền Composer** (vẫn giữ nguyên avatar cá nhân của bạn):

| **Kanagawa Wave** *(Ukiyo-e Sóng Vàng)* | **Kanagawa Dragon** *(Đền Lồng Đêm 4K)* | **Nordic Frost** *(Cực quang Bắc Âu)* |
| :---: | :---: | :---: |
| ![Kanagawa Wave](kanagawa-theme/assets/wallpapers/preset-kanagawa-wave-xl77vl.jpg) | ![Kanagawa Dragon](kanagawa-theme/assets/wallpapers/preset-kanagawa-dragon-dpe6lm.jpg) | ![Nordic Frost](kanagawa-theme/assets/wallpapers/preset-nordic-frost-p8v5kj.jpg) |
| **Midnight Aqua** *(Hải đăng trăng sáng 4K)* | **Sakura Dusk** *(Ga tàu hoàng hôn anh đào)* | **Tokyo Night** *(Tokyo Neon 4K)* |
| ![Midnight Aqua](kanagawa-theme/assets/wallpapers/preset-midnight-aqua-zmjd7o.jpg) | ![Sakura Dusk](kanagawa-theme/assets/wallpapers/preset-sakura-dusk-8gd2gy.jpg) | ![Tokyo Night](kanagawa-theme/assets/wallpapers/wp6570018-tokyo-4k-772b162d7095.jpg) |

*(Ngoài ra còn có **Frosted Glass**, **Cherry Blossom**, **Minimal Clean** và **My Current Setup**.)*

---

## 🇻🇳 Tiếng Việt

### Tính năng nổi bật

- **Trang Theme Studio nguyên bản (2 cánh trái – phải):** Tích hợp nút **`Theme Studio`** ngay dưới `+ New Conversation` (hoặc phím tắt **`Ctrl+Alt+K`**). Khoảng giữa mở trống hoàn toàn để ngắm hình nền, cánh phải hiển thị **Live Preview 60fps** kèm nút **`👁 Xem nền` (Peek)**.
- **✨ Tự thiết kế hồ sơ theo hình nền & mô tả:** Thả bất kỳ hình nền nào vào, nhập vài chữ mô tả phong cách (*"kính trong suốt"*, *"dịu mắt dễ đọc"*, *"cyberpunk neon"*, *"pastel bo tròn"*...) → **Phối màu tức thì (Offline 0ms)** bằng trích xuất màu Canvas, hoặc bấm **🤖 Copy Prompt gửi Antigravity AI** để AI nhìn trực tiếp ảnh nền và thiết kế bộ hồ sơ chuyên sâu.
- **Tách riêng thư viện Hình nền & Avatar + Kho ảnh Online:**
  - Thư viện **`assets/wallpapers/`** và **`assets/avatars/`** tách biệt rõ ràng.
  - Dán trực tiếp **URL ảnh / link Pin Pinterest** hoặc nhấn **`Ctrl+V`** để dán ảnh từ clipboard.
  - Duyệt kho ảnh tích hợp (**Wallhaven 4K**, **Nekos.best**, **Iconify Emoji**) có **xem trước & ướm thử trực tiếp lên app** trước khi tải về.
- **Tự động khôi phục sau khi Antigravity Update:** Chạy `setup-auto-restore.ps1` một lần để tự phát hiện khi Antigravity cập nhật và tự patch lại theme, kèm shortcut **`Restore Antigravity Theme`** ngoài Desktop.
- **Hiệu năng mượt & an toàn:** Hỗ trợ Antigravity **2.35–2.39+**, tự động cắt vùng Browser nhúng (`data-browser-hole`) để không che webview, cô lập hoàn toàn **PDF Viewer** để không làm biến đổi chữ/nền file PDF, và tách lớp `backdrop-filter` tĩnh để tránh lag GPU.
- **Song ngữ `🌐 VI / EN`** và đồng bộ trực tiếp với **Antigravity IDE**.

---

### ⚡ 1. Yêu cầu hệ thống

- **Windows 10/11** đã cài **Google Antigravity 2.x** (`%LOCALAPPDATA%\Programs\Antigravity`) — tùy chọn **Antigravity IDE** (tự động liên kết nếu có cài).
- **Node.js v18+** — tải tại [nodejs.org](https://nodejs.org/).

### ⚡ 2. Cài đặt nhanh

#### Cách A — Tải ZIP (Không cần cài Git)
1. Bấm **Code → Download ZIP** trên GitHub và **giải nén** ra một thư mục cố định (ví dụ `C:\Tools\Antigravity-Theme`).
2. **Đóng hoàn toàn Antigravity và Antigravity IDE** (kiểm tra cả khay hệ thống / System Tray).
3. Nhấp đúp **`install.bat`** để cài đặt tự động.
4. Mở lại Antigravity → bấm **`Theme Studio`** ở sidebar trái (hoặc nhấn **`Ctrl+Alt+K`**).

#### Cách B — Dùng Git & PowerShell
> Chạy ở cửa sổ **PowerShell bên ngoài** (không chạy bên trong terminal của Antigravity vì `-KillRunning` sẽ đóng app để patch `app.asar`).

```powershell
git clone https://github.com/KwaiPowie/Antigravity-Theme.git
cd Antigravity-Theme
.\install.ps1 -KillRunning
```
*(Nếu gặp lỗi chứng chỉ SSL trên Windows khi clone, dùng: `git -c http.sslBackend=openssl clone https://github.com/KwaiPowie/Antigravity-Theme.git`.)*
*(Nếu chỉ muốn cài cho Antigravity chính và bỏ qua IDE, thêm `-SkipIde`: `.\install.ps1 -KillRunning -SkipIde`.)*

---

### 🔄 3. Tự động khôi phục khi Antigravity Update (Khuyên dùng)

Mỗi khi Antigravity tự cập nhật phiên bản mới, file `app.asar` gốc sẽ ghi đè bản patch. Để không phải chạy lại lệnh thủ công:

```powershell
.\setup-auto-restore.ps1
```
Lệnh này sẽ:
- Tạo bộ khởi chạy tự động kiểm tra & khôi phục theme ngay khi Antigravity vừa update.
- Tạo shortcut **`Restore Antigravity Theme`** ngay ngoài **Desktop** để bạn bấm khôi phục bất cứ lúc nào chỉ bằng 1 click.

---

### 🎛️ 4. Hướng dẫn dùng Theme Studio (`Ctrl+Alt+K`)

1. **Hồ sơ (Profiles):** Chọn nhanh 1-click trong 10 hồ sơ có sẵn, lưu hồ sơ mới, cập nhật hồ sơ hiện tại, hoặc **Copy / Dán JSON** để chia sẻ.
2. **Hình nền (Wallpaper):**
   - Kéo-thả ảnh, bấm **Chọn ảnh**, **Dán URL / link Pinterest**, hoặc nhấn **`Ctrl+V`** ngay trong Studio.
   - Mở **Kho ảnh Online (Wallhaven 4K)** → bấm vào ảnh để **Xem trước** hoặc **Ướm thử lên app** trước khi bấm tải bản nét.
   - Dùng thẻ **✨ Tự thiết kế hồ sơ theo hình nền** ở cánh phải để tự phối màu theo ảnh nền + mô tả chỉ trong 1 click.
3. **Kính & Mờ (Surfaces):** Chỉnh độ mờ kính (`Glass Blur`), độ đục từng vùng (Sidebar, Panel, Tin nhắn AI, Bong bóng User, Composer, Code Block, Monaco Editor/Terminal, Titlebar, Popup) và **Bo góc (`Border Radius`)** — xem đổi live 60fps ở khung **Live Preview** bên phải.
4. **Màu & Avatar (Colors & Avatars):** Chỉnh bảng màu Dark/Light, gradient Composer, quản lý **thư viện Avatar riêng**, kho **Nekos.best / Iconify Emoji**, chỉnh kích thước (`18–64px`), bo góc (`0–50%`) và góc nghiêng.
5. **Nâng cao (Advanced):** Đổi Font UI/Code, cỡ chữ, màn hình Loading, trình soạn **`custom.css`** (`Ctrl+S`), đổi ngôn ngữ `VI/EN` và Reset mặc định.

---

### 🛠️ 5. Đồng bộ nhanh, CLI & Gỡ cài đặt

- **Đồng bộ nóng CSS / Studio (không cần đóng Antigravity):**
  ```powershell
  .\switch-theme.ps1
  ```
- **Menu tương tác PowerShell:** `.\customize-kanagawa.ps1 -Menu` (hoặc nhấp đúp `customize-kanagawa.bat`).
- **Gỡ cài đặt hoàn toàn (khôi phục Antigravity & IDE gốc):**
  ```powershell
  .\uninstall.ps1 -KillRunning
  ```

---

## 🇺🇸 English

A customizable **Glassmorphism Theme & Native Full-Page Theme Studio (`Ctrl+Alt+K`)** for **Google Antigravity 2.x** and **Antigravity IDE** on Windows.

### Highlights

- **Native 2-Wing Full-Page Theme Studio:** Docked right under `+ New Conversation` (or press **`Ctrl+Alt+K`**). Transparent canvas keeps the center open to showcase your wallpaper, with a **60fps Live Preview** wing on the right and a 1-click **`👁 Peek`** toggle.
- **✨ Auto-Design Profile from Wallpaper & Prompt:** Drop any wallpaper, type a short style description (*"frosted glass"*, *"vibrant neon"*, *"cozy pastel"*, *"easy to read"*), and click **Auto-Style Now** (instant offline Canvas color extraction) — or click **Copy Prompt for Antigravity AI** to let Antigravity visually inspect the wallpaper and craft a bespoke profile.
- **Separated Wallpaper & Avatar Libraries + Online Explorer:** Dedicated `assets/wallpapers/` and `assets/avatars/` folders, **URL / Pinterest Pin import**, **`Ctrl+V` clipboard paste**, and built-in **Wallhaven 4K / Nekos.best / Iconify** explorer with **live preview before downloading**.
- **Auto-Restore on App Updates:** Run `.\setup-auto-restore.ps1` once to automatically re-patch after Antigravity updates and create a Desktop **`Restore Antigravity Theme`** shortcut.
- **Performance & Safety:** Supports Antigravity **2.35–2.39+**, automatic embedded browser cutout (`data-browser-hole`), isolated PDF viewer styling, static `::before` GPU glass layers, and bilingual **`🌐 VI / EN`** UI synced live with **Antigravity IDE**.

### Quick Install (Windows)

**Requirements:** Google Antigravity 2.x + **Node.js v18+** ([nodejs.org](https://nodejs.org/)).

Run from an **external PowerShell** window (not inside Antigravity's integrated terminal):

```powershell
git clone https://github.com/KwaiPowie/Antigravity-Theme.git
cd Antigravity-Theme
.\install.ps1 -KillRunning
```
*(Or download the ZIP, extract it, close Antigravity/IDE completely, and double-click **`install.bat`**.)*

- **Enable Auto-Restore after updates:** `.\setup-auto-restore.ps1`
- **Live hot-sync after local edits:** `.\switch-theme.ps1`
- **Uninstall & restore stock app:** `.\uninstall.ps1 -KillRunning`

---

### Credits
Forked and heavily extended from [Tuna285/Antigravity-Theme](https://github.com/Tuna285/Antigravity-Theme).
