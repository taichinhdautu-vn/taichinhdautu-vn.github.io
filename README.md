# Trợ lý đầu tư

Trang theo dõi vàng bạc, chứng khoán Việt Nam, tiền ảo và sổ theo dõi giá đất có bản đồ.

- **Trang web:** GitHub Pages (`index.html`, `app.js`), không cần máy chủ.
- **Dữ liệu giá:** GitHub Actions chạy `scripts/fetch.mjs` khoảng 30 phút một lần trong giờ hành chính, ghi vào `data/latest.json` và lịch sử vàng trong nước vào `data/history/gold.json`.
- **Nguồn:** SJC, DOJI, PNJ, Bảo Tín Minh Châu (vàng trong nước); Yahoo Finance (vàng, bạc thế giới, tỷ giá); VNDirect / VPS (chứng khoán); CoinGecko, Binance (tiền ảo); alternative.me (chỉ số sợ hãi – tham lam).
- **Sổ theo dõi đất:** lưu trên Supabase (bảng `dt_plots`, mỗi người chỉ thấy dữ liệu của mình), bản đồ OpenStreetMap, tìm tọa độ bằng Nominatim.

## Đổi danh sách mã chứng khoán

Sửa `data/config.json`, lưu lại; Actions sẽ tự chạy lại.

## Chạy cập nhật bằng tay

Tab **Actions** → **Cập nhật dữ liệu giá** → **Run workflow**.

Tín hiệu trong app là chỉ báo kỹ thuật tính tự động, chỉ để tham khảo, không phải khuyến nghị đầu tư.
