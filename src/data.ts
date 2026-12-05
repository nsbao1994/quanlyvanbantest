export type Task = { t: string; p: string };
export type Field = { id: string; name: string; focus: string; tasks: Task[] };

export const LEVELS = ['Xã / phường / thị trấn', 'Huyện / quận / thị xã', 'Tỉnh / thành phố', 'Sở, ban, ngành', 'Bộ / cơ quan Trung ương', 'Đơn vị sự nghiệp công lập'];

export const COMMON: Task[] = [
  { t: 'Soạn công văn', p: 'Soạn dự thảo công văn về việc: [NỘI DUNG]. Nơi nhận: [CƠ QUAN NHẬN]. Căn cứ: [NẾU CÓ].' },
  { t: 'Soạn tờ trình', p: 'Soạn dự thảo tờ trình đề nghị: [NỘI DUNG ĐỀ NGHỊ]. Gửi: [CẤP TRÌNH]. Thông tin cần thiết: [DÁN THÔNG TIN].' },
  { t: 'Viết báo cáo', p: 'Viết báo cáo [THÁNG/QUÝ/NĂM/CHUYÊN ĐỀ] từ dữ liệu sau, chỗ nào thiếu đánh dấu [CẦN BỔ SUNG]: [DÁN DỮ LIỆU]' },
  { t: 'Lập biên bản họp', p: 'Lập biên bản cuộc họp từ ghi chú sau (không suy đoán người dự hay quyết định chưa nêu): [DÁN GHI CHÚ]' },
  { t: 'Rà soát văn bản', p: 'Rà soát chính tả, ngữ pháp, văn phong hành chính và thể thức của văn bản sau, nêu rõ chỗ đã sửa: [DÁN VĂN BẢN]' },
  { t: 'Công thức Excel', p: 'Giúp tôi lập công thức Excel cho bảng có các cột [TÊN CỘT]. Yêu cầu: [MÔ TẢ]. Phiên bản Excel: [PHIÊN BẢN].' },
];

export const FIELDS: Field[] = [
  { id: 'vanphong', name: 'Văn phòng – Hành chính – Văn thư', focus: 'công tác văn phòng, văn thư lưu trữ, tổng hợp, hành chính quản trị, tổ chức hội nghị', tasks: [
    { t: 'Chương trình công tác tuần/tháng', p: 'Xây dựng chương trình công tác [TUẦN/THÁNG] của [ĐƠN VỊ] từ các đầu việc: [DÁN]' },
    { t: 'Quy chế nội bộ', p: 'Soạn dự thảo quy chế/quy định nội bộ về: [NỘI DUNG]' }] },
  { id: 'noivu', name: 'Tổ chức – Nội vụ – Cán bộ', focus: 'tổ chức bộ máy, cán bộ, công chức, viên chức, tuyển dụng, đánh giá, thi đua khen thưởng, cải cách hành chính', tasks: [
    { t: 'Đề nghị khen thưởng', p: 'Soạn tờ trình và báo cáo thành tích đề nghị khen thưởng cho [TẬP THỂ/CÁ NHÂN]. Thành tích: [DÁN]' },
    { t: 'Kế hoạch cải cách hành chính', p: 'Xây dựng kế hoạch cải cách hành chính năm [NĂM] của [ĐƠN VỊ].' }] },
  { id: 'taichinh', name: 'Tài chính – Kế toán – Kế hoạch đầu tư', focus: 'ngân sách, dự toán, quyết toán, kế toán, đầu tư công, kế hoạch kinh tế – xã hội', tasks: [
    { t: 'Báo cáo thu chi ngân sách', p: 'Viết báo cáo tình hình thu, chi ngân sách từ số liệu: [DÁN SỐ LIỆU]' },
    { t: 'Thuyết minh dự án đầu tư', p: 'Soạn thuyết minh sự cần thiết đầu tư dự án: [TÊN, MỤC TIÊU, NGUỒN VỐN]' }] },
  { id: 'tuphap', name: 'Tư pháp – Pháp chế – Hộ tịch', focus: 'xây dựng và kiểm tra văn bản quy phạm pháp luật, hộ tịch, chứng thực, phổ biến giáo dục pháp luật', tasks: [
    { t: 'Rà soát dự thảo văn bản', p: 'Rà soát dự thảo sau về thể thức, bố cục, sự thống nhất nội dung và điểm cần kiểm tra căn cứ pháp lý: [DÁN]' },
    { t: 'Báo cáo phổ biến pháp luật', p: 'Viết báo cáo công tác phổ biến, giáo dục pháp luật từ số liệu: [DÁN]' }] },
  { id: 'giaoduc', name: 'Giáo dục – Đào tạo', focus: 'quản lý giáo dục, kế hoạch năm học, chuyên môn, tổ chức nhà trường', tasks: [
    { t: 'Kế hoạch năm học', p: 'Xây dựng kế hoạch năm học [NĂM HỌC] của [ĐƠN VỊ].' },
    { t: 'Tổng kết năm học', p: 'Viết báo cáo tổng kết năm học từ kết quả: [DÁN]' }] },
  { id: 'yte', name: 'Y tế – Dân số', focus: 'quản lý y tế, y tế dự phòng, chương trình mục tiêu, dân số, truyền thông sức khỏe', tasks: [
    { t: 'Kế hoạch phòng chống dịch', p: 'Xây dựng kế hoạch phòng, chống dịch bệnh [TÊN BỆNH] tại [ĐỊA BÀN].' },
    { t: 'Báo cáo hoạt động y tế', p: 'Viết báo cáo hoạt động y tế [KỲ] từ số liệu: [DÁN]' }] },
  { id: 'tnmt', name: 'Tài nguyên – Môi trường – Đất đai', focus: 'quản lý đất đai, tài nguyên, bảo vệ môi trường', tasks: [
    { t: 'Trả lời kiến nghị về đất đai', p: 'Soạn văn bản trả lời kiến nghị của công dân về: [NỘI DUNG]. Hãy nêu rõ các căn cứ cần tôi xác minh.' },
    { t: 'Kế hoạch kiểm tra môi trường', p: 'Xây dựng kế hoạch kiểm tra bảo vệ môi trường tại [ĐỊA BÀN].' }] },
  { id: 'xaydung', name: 'Xây dựng – Giao thông – Đô thị', focus: 'đầu tư xây dựng, quy hoạch, hạ tầng giao thông, trật tự đô thị', tasks: [
    { t: 'Báo cáo tiến độ dự án', p: 'Viết báo cáo tiến độ thực hiện dự án [TÊN] từ thông tin: [DÁN]' },
    { t: 'Kế hoạch an toàn giao thông', p: 'Xây dựng kế hoạch bảo đảm trật tự, an toàn giao thông [KỲ] tại [ĐỊA BÀN].' }] },
  { id: 'nongnghiep', name: 'Nông nghiệp – Nông thôn mới', focus: 'sản xuất nông nghiệp, phòng chống thiên tai, dịch bệnh, xây dựng nông thôn mới', tasks: [
    { t: 'Báo cáo nông thôn mới', p: 'Viết báo cáo kết quả xây dựng nông thôn mới từ số liệu: [DÁN]' },
    { t: 'Kế hoạch ứng phó thiên tai', p: 'Xây dựng kế hoạch phòng chống thiên tai năm [NĂM] của [ĐỊA BÀN].' }] },
  { id: 'vhtt', name: 'Văn hóa – Thể thao – Du lịch', focus: 'hoạt động văn hóa, thể thao, du lịch, lễ hội, truyền thông', tasks: [
    { t: 'Kế hoạch tổ chức sự kiện', p: 'Xây dựng kế hoạch tổ chức [SỰ KIỆN] vào [THỜI GIAN] tại [ĐỊA ĐIỂM].' },
    { t: 'Bài truyền thông', p: 'Viết bài truyền thông về [HOẠT ĐỘNG], văn phong chính xác, không phóng đại thành tích.' }] },
  { id: 'ldtbxh', name: 'Lao động – Thương binh – Xã hội', focus: 'chính sách người có công, giảm nghèo, bảo trợ xã hội, việc làm, bảo hiểm', tasks: [
    { t: 'Báo cáo chính sách xã hội', p: 'Viết báo cáo kết quả thực hiện chính sách [TÊN CHÍNH SÁCH] từ số liệu: [DÁN]' },
    { t: 'Trả lời công dân về chính sách', p: 'Soạn văn bản trả lời công dân về chính sách [NỘI DUNG], nêu rõ điểm cần đối chiếu quy định hiện hành.' }] },
  { id: 'khcn', name: 'Khoa học công nghệ – Chuyển đổi số', focus: 'chuyển đổi số, công nghệ thông tin, an toàn thông tin, dịch vụ công trực tuyến, khoa học công nghệ', tasks: [
    { t: 'Kế hoạch chuyển đổi số', p: 'Xây dựng kế hoạch chuyển đổi số năm [NĂM] của [ĐƠN VỊ].' },
    { t: 'Báo cáo an toàn thông tin', p: 'Viết báo cáo công tác bảo đảm an toàn thông tin từ nội dung: [DÁN]' }] },
  { id: 'thanhtra', name: 'Thanh tra – Kiểm tra – Tiếp công dân', focus: 'thanh tra, kiểm tra, giải quyết khiếu nại tố cáo, tiếp công dân', tasks: [
    { t: 'Kế hoạch thanh tra, kiểm tra', p: 'Xây dựng kế hoạch thanh tra/kiểm tra [NỘI DUNG] đối với [ĐỐI TƯỢNG].' },
    { t: 'Trả lời đơn kiến nghị', p: 'Soạn văn bản trả lời đơn kiến nghị, phản ánh với nội dung: [DÁN]' }] },
  { id: 'dangdoan', name: 'Công tác Đảng – Đoàn thể', focus: 'công tác Đảng, Đoàn thanh niên, Mặt trận Tổ quốc, Hội Phụ nữ, Hội Cựu chiến binh, Hội Nông dân', tasks: [
    { t: 'Chuẩn bị sinh hoạt chi bộ/chi đoàn', p: 'Chuẩn bị nội dung sinh hoạt [CHI BỘ/CHI ĐOÀN] chủ đề [CHỦ ĐỀ]: chương trình, câu hỏi thảo luận, dự thảo kết luận.' },
    { t: 'Kế hoạch công tác', p: 'Xây dựng kế hoạch công tác [KỲ] của [TỔ CHỨC] gồm mục tiêu, nội dung, tiến độ, phân công.' }] },
  { id: 'motcua', name: 'Một cửa – Thủ tục hành chính', focus: 'tiếp nhận và giải quyết thủ tục hành chính, bộ phận một cửa, dịch vụ công', tasks: [
    { t: 'Hướng dẫn hồ sơ thủ tục', p: 'Soạn hướng dẫn dễ hiểu cho công dân về thủ tục [TÊN THỦ TỤC]. Đánh dấu phần tôi cần đối chiếu quy định hiện hành.' },
    { t: 'Báo cáo giải quyết TTHC', p: 'Viết báo cáo kết quả giải quyết thủ tục hành chính [KỲ] từ số liệu: [DÁN]' }] },
  { id: 'khac', name: 'Lĩnh vực khác', focus: '', tasks: [] },
];
