# Trợ lý số 2026 – MVP

Website PWA dạng cổng tập hợp AI, prompt nghiệp vụ và công cụ văn phòng. Phiên bản này ưu tiên Công tác Đoàn Thanh niên Việt Nam năm 2026, đồng thời có Công tác Đảng ủy, hành chính và công cụ văn phòng.

## Kiến trúc
- React + TypeScript + Vite.
- Firebase Authentication chỉ để đăng nhập Google.
- Không sử dụng Firestore hoặc Firebase Storage.
- Lịch sử, prompt yêu thích và API key được lưu trong localStorage của trình duyệt.
- Chế độ A: mở dịch vụ AI bên ngoài.
- Chế độ B: gọi Gemini API hoặc OpenAI API trực tiếp từ trình duyệt.

## Chạy trên máy
1. Cài Node.js bản LTS.
2. Giải nén dự án, mở terminal tại thư mục.
3. Chạy `npm install`.
4. Chạy `npm run dev`.
5. Mở địa chỉ Vite hiển thị trên terminal.

## Bật đăng nhập Google
1. Tạo Firebase project tại https://console.firebase.google.com/
2. Thêm Web App và sao chép Firebase config.
3. Vào Authentication > Sign-in method, bật Google.
4. Vào Authentication > Settings > Authorized domains, thêm domain triển khai.
5. Điền `apiKey`, `authDomain`, `projectId`, `appId` trong `src/firebase.ts`.
6. Không cần tạo Firestore hoặc Storage.

Nếu chưa cấu hình Firebase, website vẫn chạy ở chế độ khách và các chức năng prompt, AI link, lịch sử cục bộ vẫn dùng được.

## Cấu hình AI trực tiếp
- Gemini: tạo API key tại https://aistudio.google.com/app/apikey
- OpenAI: tạo API key tại https://platform.openai.com/api-keys
- Nhập key trong mục “AI trực tiếp bằng API”. Key được lưu trong localStorage trên trình duyệt hiện tại.
- Đây là bản MVP gọi API từ trình duyệt. Một số dịch vụ có thể giới hạn CORS; khi triển khai thực tế cần kiểm tra chính sách và hỗ trợ của nhà cung cấp.

## Triển khai
Có thể triển khai frontend tĩnh lên Firebase Hosting, Vercel hoặc Netlify. Cấu hình Firebase Authentication cần thêm domain triển khai vào Authorized domains.

## Quyền riêng tư và giới hạn
- Google sign-in chỉ xác thực người dùng, không gửi lịch sử hội thoại lên Firebase.
- Lịch sử localStorage không tự đồng bộ giữa các thiết bị và có thể mất khi người dùng xóa dữ liệu trình duyệt.
- API key lưu ở trình duyệt có thể bị người có quyền truy cập thiết bị đọc. Không dùng máy công cộng hoặc thiết bị dùng chung.
- Khi dùng AI bên ngoài hoặc API, nội dung prompt được gửi đến nhà cung cấp AI tương ứng; website không thể bảo đảm nhà cung cấp không lưu dữ liệu. Không nhập tài liệu mật, dữ liệu cá nhân nhạy cảm hoặc hồ sơ không được phép chia sẻ.
- Kết quả AI chỉ là bản hỗ trợ dự thảo. Cần kiểm tra văn bản quy phạm, hiệu lực, số liệu, thẩm quyền và thể thức trước khi sử dụng chính thức.

## Cấu trúc
- `src/App.tsx`: giao diện và luồng tính năng.
- `src/data.ts`: danh mục prompt nghiệp vụ và liên kết AI.
- `src/firebase.ts`: cấu hình đăng nhập Google.
- `src/style.css`: giao diện responsive.
