/* ============================================================================
 * tournaments_schedule.js
 * Hệ Thống Lịch Thời Gian (GameClock), 132 Giải Đấu Địa Phương & Vùng Miền
 * Không Liên Tục Của 64 Tỉnh Thành Cũ (P01..P64) & Giải Vô Địch Pokémon Thế Giới
 * Tổ Chức Tại Việt Nam (VIETNAM_WORLD_CHAMPIONSHIP — Hạng S)
 *
 * Thuộc quyền sở hữu của Worker: tournaments-world
 * Tương thích 100% cả khi chạy chung và khi nạp độc lập trong Node.js / Browser.
 * ============================================================================ */
(function (global) {
  "use strict";

  var ROOT = global.PKVN_TOURNAMENTS = global.PKVN_TOURNAMENTS || {};

  // --------------------------------------------------------------------------
  // 1. Cấu hình Lịch Vũ Trụ (4 Mùa x 28 Ngày = 112 Ngày/Năm; 4 Buổi/Ngày)
  // --------------------------------------------------------------------------
  var CLOCK_CONFIG = {
    SEASONS: ["Xuân", "Hạ", "Thu", "Đông"],
    SEASON_KEYS: ["spring", "summer", "autumn", "winter"],
    DAYS_PER_SEASON: 28,
    SEASONS_PER_YEAR: 4,
    DAYS_PER_YEAR: 112,
    SLOTS: ["Sáng", "Chiều", "Hoàng Hôn", "Đêm"],
    SLOTS_PER_DAY: 4
  };

  // --------------------------------------------------------------------------
  // 2. Cấu hình Hạng Giải Đấu (D, C, B, A, S)
  // --------------------------------------------------------------------------
  var TIER_CONFIG = {
    D: {
      tier: "D",
      label: "Hạng D • Cơ Sở Địa Phương",
      teamSize: 3,
      levelRange: [10, 20],
      levelCap: 20,
      aiTier: 1,
      competitiveTier: "tier_D",
      bracketSize: 8,
      roundsCount: 3,
      roundNames: ["Tứ Kết", "Bán Kết", "Chung Kết"],
      minRating: 0,
      minPokedexCaught: 3,
      entryFee: 500,
      prizeMoney: 4500,
      ratingReward: 35,
      rewardItems: [{ id: "great_ball", qty: 3 }]
    },
    C: {
      tier: "C",
      label: "Hạng C • Cấp Tỉnh Thành",
      teamSize: 3,
      levelRange: [22, 35],
      levelCap: 35,
      aiTier: 2,
      competitiveTier: "tier_C",
      bracketSize: 8,
      roundsCount: 3,
      roundNames: ["Tứ Kết", "Bán Kết", "Chung Kết"],
      minRating: 120,
      minPokedexCaught: 12,
      entryFee: 1200,
      prizeMoney: 11000,
      ratingReward: 60,
      rewardItems: [{ id: "great_ball", qty: 5 }, { id: "super_potion", qty: 2 }]
    },
    B: {
      tier: "B",
      label: "Hạng B • Tinh Hoa Vùng Miền",
      teamSize: 4,
      levelRange: [38, 55],
      levelCap: 55,
      aiTier: 3,
      competitiveTier: "tier_B",
      bracketSize: 8,
      roundsCount: 3,
      roundNames: ["Tứ Kết", "Bán Kết", "Chung Kết"],
      minRating: 350,
      minPokedexCaught: 35,
      entryFee: 3000,
      prizeMoney: 26000,
      ratingReward: 100,
      rewardItems: [{ id: "ultra_ball", qty: 5 }, { id: "rare_candy", qty: 1 }]
    },
    A: {
      tier: "A",
      label: "Hạng A • Đại Hội Quốc Gia",
      teamSize: 6,
      levelRange: [58, 75],
      levelCap: 75,
      aiTier: 4,
      competitiveTier: "tier_A",
      bracketSize: 8,
      roundsCount: 3,
      roundNames: ["Tứ Kết", "Bán Kết", "Chung Kết"],
      minRating: 650,
      minPokedexCaught: 70,
      entryFee: 6000,
      prizeMoney: 65000,
      ratingReward: 165,
      rewardItems: [{ id: "ultra_ball", qty: 8 }, { id: "rare_candy", qty: 2 }]
    },
    S: {
      tier: "S",
      label: "Hạng S • Giải Vô Địch Thế Giới Tại Việt Nam",
      teamSize: 6,
      levelRange: [88, 100],
      levelCap: 100,
      aiTier: 5,
      competitiveTier: "world_S",
      bracketSize: 16,
      roundsCount: 4,
      roundNames: ["Vòng 1/8", "Tứ Kết", "Bán Kết", "Chung Kết Thế Giới"],
      minRating: 1000,
      minPokedexCaught: 120,
      minBadges: 6,
      entryFee: 0,
      prizeMoney: 500000,
      ratingReward: 400,
      rewardItems: [{ id: "master_ball", qty: 1 }, { id: "rare_candy", qty: 5 }]
    }
  };

  // --------------------------------------------------------------------------
  // 3. Bảng Dự Phòng 64 Tỉnh Thành Cũ (P01..P64, bảo đảm P02 Hà Tây tách riêng)
  //    Nếu PKVN_PROVINCE_BY_ID đã nạp, hệ thống ưu tiên tên chuẩn từ đó.
  // --------------------------------------------------------------------------
  var PROVINCE_META_64 = {
    P01: { id: "P01", name: "Hà Nội", region: "Đồng bằng Sông Hồng" },
    P02: { id: "P02", name: "Hà Tây", region: "Đồng bằng Sông Hồng" },
    P03: { id: "P03", name: "Hải Phòng", region: "Đồng bằng Sông Hồng" },
    P04: { id: "P04", name: "Hải Dương", region: "Đồng bằng Sông Hồng" },
    P05: { id: "P05", name: "Hưng Yên", region: "Đồng bằng Sông Hồng" },
    P06: { id: "P06", name: "Hà Nam", region: "Đồng bằng Sông Hồng" },
    P07: { id: "P07", name: "Nam Định", region: "Đồng bằng Sông Hồng" },
    P08: { id: "P08", name: "Thái Bình", region: "Đồng bằng Sông Hồng" },
    P09: { id: "P09", name: "Ninh Bình", region: "Đồng bằng Sông Hồng" },
    P10: { id: "P10", name: "Vĩnh Phúc", region: "Đồng bằng Sông Hồng" },
    P11: { id: "P11", name: "Bắc Ninh", region: "Đồng bằng Sông Hồng" },
    P12: { id: "P12", name: "Hà Giang", region: "Đông Bắc Bộ" },
    P13: { id: "P13", name: "Cao Bằng", region: "Đông Bắc Bộ" },
    P14: { id: "P14", name: "Bắc Kạn", region: "Đông Bắc Bộ" },
    P15: { id: "P15", name: "Tuyên Quang", region: "Đông Bắc Bộ" },
    P16: { id: "P16", name: "Thái Nguyên", region: "Đông Bắc Bộ" },
    P17: { id: "P17", name: "Lạng Sơn", region: "Đông Bắc Bộ" },
    P18: { id: "P18", name: "Bắc Giang", region: "Đông Bắc Bộ" },
    P19: { id: "P19", name: "Quảng Ninh", region: "Đông Bắc Bộ" },
    P20: { id: "P20", name: "Phú Thọ", region: "Đông Bắc Bộ" },
    P21: { id: "P21", name: "Lào Cai", region: "Đông Bắc Bộ" },
    P22: { id: "P22", name: "Yên Bái", region: "Đông Bắc Bộ" },
    P23: { id: "P23", name: "Hòa Bình", region: "Tây Bắc Bộ" },
    P24: { id: "P24", name: "Sơn La", region: "Tây Bắc Bộ" },
    P25: { id: "P25", name: "Điện Biên", region: "Tây Bắc Bộ" },
    P26: { id: "P26", name: "Lai Châu", region: "Tây Bắc Bộ" },
    P27: { id: "P27", name: "Thanh Hóa", region: "Bắc Trung Bộ" },
    P28: { id: "P28", name: "Nghệ An", region: "Bắc Trung Bộ" },
    P29: { id: "P29", name: "Hà Tĩnh", region: "Bắc Trung Bộ" },
    P30: { id: "P30", name: "Quảng Bình", region: "Bắc Trung Bộ" },
    P31: { id: "P31", name: "Quảng Trị", region: "Bắc Trung Bộ" },
    P32: { id: "P32", name: "Thừa Thiên Huế", region: "Bắc Trung Bộ" },
    P33: { id: "P33", name: "Đà Nẵng", region: "Nam Trung Bộ" },
    P34: { id: "P34", name: "Quảng Nam", region: "Nam Trung Bộ" },
    P35: { id: "P35", name: "Quảng Ngãi", region: "Nam Trung Bộ" },
    P36: { id: "P36", name: "Bình Định", region: "Nam Trung Bộ" },
    P37: { id: "P37", name: "Phú Yên", region: "Nam Trung Bộ" },
    P38: { id: "P38", name: "Khánh Hòa", region: "Nam Trung Bộ" },
    P39: { id: "P39", name: "Ninh Thuận", region: "Nam Trung Bộ" },
    P40: { id: "P40", name: "Bình Thuận", region: "Nam Trung Bộ" },
    P41: { id: "P41", name: "Kon Tum", region: "Tây Nguyên" },
    P42: { id: "P42", name: "Gia Lai", region: "Tây Nguyên" },
    P43: { id: "P43", name: "Đắk Lắk", region: "Tây Nguyên" },
    P44: { id: "P44", name: "Đắk Nông", region: "Tây Nguyên" },
    P45: { id: "P45", name: "Lâm Đồng", region: "Tây Nguyên" },
    P46: { id: "P46", name: "TP. Hồ Chí Minh", region: "Đông Nam Bộ" },
    P47: { id: "P47", name: "Bà Rịa - Vũng Tàu", region: "Đông Nam Bộ" },
    P48: { id: "P48", name: "Bình Dương", region: "Đông Nam Bộ" },
    P49: { id: "P49", name: "Bình Phước", region: "Đông Nam Bộ" },
    P50: { id: "P50", name: "Đồng Nai", region: "Đông Nam Bộ" },
    P51: { id: "P51", name: "Tây Ninh", region: "Đông Nam Bộ" },
    P52: { id: "P52", name: "Long An", region: "ĐBSCL" },
    P53: { id: "P53", name: "Tiền Giang", region: "ĐBSCL" },
    P54: { id: "P54", name: "Bến Tre", region: "ĐBSCL" },
    P55: { id: "P55", name: "Trà Vinh", region: "ĐBSCL" },
    P56: { id: "P56", name: "Vĩnh Long", region: "ĐBSCL" },
    P57: { id: "P57", name: "Đồng Tháp", region: "ĐBSCL" },
    P58: { id: "P58", name: "An Giang", region: "ĐBSCL" },
    P59: { id: "P59", name: "Kiên Giang", region: "ĐBSCL" },
    P60: { id: "P60", name: "Cần Thơ", region: "ĐBSCL" },
    P61: { id: "P61", name: "Hậu Giang", region: "ĐBSCL" },
    P62: { id: "P62", name: "Sóc Trăng", region: "ĐBSCL" },
    P63: { id: "P63", name: "Bạc Liêu", region: "ĐBSCL" },
    P64: { id: "P64", name: "Cà Mau", region: "ĐBSCL" }
  };

  // --------------------------------------------------------------------------
  // 4. Bảng Mẫu Pokémon Theo 18 Hệ & Hạng Giải (Dự phòng khi chạy độc lập)
  //    Khi PKVN_POKEMON_1025 có mặt, tournament_manager sẽ mở rộng thêm từ 1025 loài!
  // --------------------------------------------------------------------------
  var FALLBACK_TYPE_SPECIES = {
    normal:   { low: [16, 19, 39, 52, 84, 133], mid: [18, 20, 40, 53, 85, 108], high: [115, 128, 143, 217, 242, 289] },
    fire:     { low: [4, 37, 58, 155, 228, 255], mid: [5, 77, 156, 219, 256, 324], high: [6, 38, 59, 78, 157, 637] },
    water:    { low: [7, 54, 60, 72, 86, 98], mid: [8, 61, 87, 99, 117, 171], high: [9, 62, 121, 130, 260, 350] },
    grass:    { low: [1, 43, 46, 69, 102, 152], mid: [2, 44, 47, 70, 114, 153], high: [3, 45, 103, 154, 254, 598] },
    electric: { low: [25, 81, 100, 170, 179, 309], mid: [82, 171, 180, 310, 404, 417], high: [26, 101, 125, 135, 405, 462] },
    ice:      { low: [220, 225, 361, 363, 459, 582], mid: [87, 124, 215, 221, 362, 478], high: [91, 131, 365, 460, 473, 998] },
    fighting: { low: [56, 66, 236, 296, 307, 447], mid: [57, 67, 106, 107, 286, 297], high: [62, 68, 214, 257, 448, 534] },
    poison:   { low: [1, 13, 23, 29, 41, 43], mid: [2, 15, 24, 30, 42, 49], high: [3, 31, 34, 73, 89, 94] },
    ground:   { low: [27, 50, 74, 104, 111, 194], mid: [28, 51, 75, 95, 105, 195], high: [76, 208, 260, 330, 445, 530] },
    flying:   { low: [16, 21, 41, 84, 163, 177], mid: [12, 18, 22, 42, 85, 164], high: [6, 123, 130, 149, 334, 823] },
    psychic:  { low: [63, 79, 96, 102, 177, 280], mid: [64, 122, 124, 178, 202, 308], high: [65, 80, 103, 121, 196, 282] },
    bug:      { low: [10, 13, 46, 48, 165, 167], mid: [12, 15, 47, 49, 166, 193], high: [123, 127, 212, 214, 469, 637] },
    rock:     { low: [74, 111, 138, 140, 246, 304], mid: [75, 95, 185, 222, 247, 305], high: [76, 139, 142, 248, 306, 934] },
    ghost:    { low: [92, 292, 353, 355, 425, 562], mid: [93, 200, 302, 354, 478, 479], high: [94, 426, 442, 609, 681, 887] },
    dragon:   { low: [147, 329, 371, 443, 610, 633], mid: [148, 372, 444, 611, 634, 705], high: [149, 230, 330, 373, 445, 612] },
    dark:     { low: [228, 261, 274, 318, 434, 551], mid: [198, 215, 262, 275, 319, 342], high: [197, 229, 248, 430, 553, 983] },
    steel:    { low: [81, 304, 374, 410, 436, 597], mid: [82, 205, 227, 303, 375, 680], high: [208, 212, 306, 376, 448, 823] },
    fairy:    { low: [35, 39, 175, 183, 209, 280], mid: [40, 122, 176, 184, 303, 547], high: [36, 282, 468, 700, 778, 959] }
  };

  // --------------------------------------------------------------------------
  // 5. Đặc tả 128 Giải Đấu Của 64 Tỉnh Thành (Mỗi tỉnh 2 giải: Cơ sở + Tinh hoa)
  //    Cấu trúc gọn: [pid, name1, tier1, types1, venue1, desc1, name2, tier2, types2, venue2, desc2]
  // --------------------------------------------------------------------------
  var RAW_PROVINCE_CUPS = [
    ["P01", "Cúp Hồ Gươm Khởi Nguyên", "D", ["water", "psychic", "normal"], "Đài Nghiên - Bờ Hồ Hoàn Kiếm", "Giải đấu khởi đầu thanh lịch bên mặt nước Lục Thủy ngàn năm.",
            "Đại Hội Thăng Long Ngàn Năm", "A", ["dragon", "steel", "psychic", "fire"], "Đấu Trường Hoàng Thành Thăng Long", "Quy tụ tinh hoa Thủ đô tranh đoạt ấn ký Rồng Thiêng."],
    ["P02", "Hội Đấu Tơ Lụa Vạn Phúc", "C", ["bug", "fairy", "grass"], "Làng Lụa Vạn Phúc - Hà Đông", "Cuộc thi tinh tế tôn vinh loài Pokémon nhả tơ và hương hoa xứ Đoài.",
            "Đại Hội Sơn Thần Tản Viên", "B", ["fighting", "rock", "fairy", "grass"], "Đền Thượng Đỉnh Ba Vì", "Giải đấu hào hùng tưởng nhớ Sơn Tinh trên đỉnh núi mây mù."],
    ["P03", "Cúp Hoa Phượng Cảng Biển", "C", ["water", "electric", "steel"], "Cảng Hải Phòng - Đồ Sơn", "Sân chơi rực lửa hoa phượng đỏ dành cho các chiến binh cảng biển.",
            "Đại Hội Bạch Đằng Giang", "A", ["water", "dragon", "steel", "fighting"], "Bãi Cọc Bạch Đằng", "Chiến trường thủy chiến huyền thoại đòi hỏi bản lĩnh thép."],
    ["P04", "Giải Gốm Chu Đậu Khởi Sắc", "D", ["ground", "fire", "rock"], "Làng Gốm Chu Đậu", "Hội đấu rèn giũa ngọn lửa lò gốm cổ vùng đồng bằng Bắc Bộ.",
            "Hội Đấu Côn Sơn Kiếp Bạc", "B", ["steel", "fighting", "psychic", "grass"], "Khu Di Tích Côn Sơn - Kiếp Bạc", "Giải võ thuật thanh cao giữa rừng thông ngàn năm."],
    ["P05", "Cúp Nhãn Lồng Phố Hiến", "D", ["grass", "bug", "fairy"], "Vườn Nhãn Tiến Vua", "Giải đấu miệt vườn thơm hương nhãn lồng đất Hưng Yên.",
            "Đại Hội Thương Cảng Phố Hiến", "B", ["water", "steel", "normal", "electric"], "Văn Miếu Xích Đằng", "Hội ngộ thương nhân và các huấn luyện viên tài ba."],
    ["P06", "Giải Lụa Nha Xá", "D", ["bug", "normal", "fairy"], "Làng Dệt Nha Xá", "Giải đấu nhẹ nhàng nhưng đòi hỏi tốc độ khéo léo bên sông Hồng.",
            "Đại Hội Ngũ Động Tam Chúc", "B", ["water", "rock", "psychic", "ghost"], "Quần Thể Tam Chúc - Chùa Hương", "Đấu trường linh thiêng giữa non nước hữu tình."],
    ["P07", "Cúp Dệt Thành Nam", "D", ["normal", "bug", "fighting"], "Thành Cổ Nam Định", "Sân đấu sôi nổi của các huấn luyện viên trẻ đất Thành Nam.",
            "Thánh Hội Phủ Dầy", "B", ["psychic", "fairy", "ghost", "grass"], "Quần Thể Phủ Dầy", "Lễ hội tâm linh quy tụ những đội hình huyền bí bậc nhất."],
    ["P08", "Giải Chiếu Cói Hới", "D", ["grass", "water", "normal"], "Làng Nghề Chiếu Hới", "Giải đấu mộc mạc trên đồng cói xanh mướt ven sông Trà Lý.",
            "Đại Hội Đền Trần Hưng Hà", "B", ["fighting", "steel", "dragon", "fire"], "Đền Trần Thái Bình", "Hào khí Đông A rực sáng trong từng lượt đối kháng."],
    ["P09", "Cúp Tam Cốc Bích Động", "C", ["water", "rock", "grass"], "Bến Thuyền Tam Cốc", "Đấu trên những con thuyền giữa non xanh nước biếc Tràng An.",
            "Đại Hội Cố Đô Hoa Lư", "A", ["dragon", "rock", "steel", "fighting"], "Cố Đô Hoa Lư - Đinh Tiên Hoàng", "Giải đấu tầm cỡ Quốc Gia nơi đất tổ Cố đô ngàn năm."],
    ["P10", "Giải Gốm Hương Canh", "D", ["ground", "rock", "fire"], "Làng Gốm Hương Canh", "Thử thách sức bền với những chiến binh hệ Đất và Lửa.",
            "Đại Hội Mây Mù Tam Đảo", "B", ["flying", "fairy", "ice", "grass"], "Thị Trấn Mờ Sương Tam Đảo", "Đấu trường trên mây thử thách chiến thuật không chiến."],
    ["P11", "Cúp Dân Ca Quan Họ", "C", ["fairy", "normal", "psychic"], "Đồi Lim - Kinh Bắc", "Những trận đấu hòa quyện nhịp điệu thanh tao miền Kinh Bắc.",
            "Đại Hội Tranh Đông Hồ", "B", ["grass", "fire", "ghost", "fairy"], "Làng Tranh Đông Hồ - Chùa Phật Tích", "Sắc màu dân gian hóa thành chiến thuật biến ảo khôn lường."],
    ["P12", "Giải Tam Giác Mạch Cao Nguyên", "C", ["grass", "fairy", "rock"], "Cao Nguyên Đá Đồng Văn", "Sắc tím hoa tam giác mạch phủ kín khán đài đá tai mèo.",
            "Đại Hội Đèo Mã Pí Lèng", "A", ["rock", "flying", "dragon", "ground"], "Đỉnh Đèo Mã Pí Lèng", "Thử thách tột đỉnh trên con đường Hạnh Phúc hùng vĩ."],
    ["P13", "Cúp Thác Bản Giốc", "C", ["water", "ice", "grass"], "Chân Thác Bản Giốc", "Tiếng thác đổ ầm vang cổ vũ những trận thủy chiến sục sôi.",
            "Đại Hội Non Nước Cao Bằng", "B", ["rock", "steel", "fighting", "grass"], "Khu Di Tích Pác Bó", "Nơi rèn giũa ý chí kiên trung giữa núi rừng biên cương."],
    ["P14", "Giải Rừng Trúc Phia Oắc", "D", ["grass", "bug", "flying"], "Khu Bảo Tồn Phia Oắc", "Ẩn mình trong màn sương rừng trúc xanh mát miền Đông Bắc.",
            "Đại Hội Hồ Ba Bể", "B", ["water", "dragon", "grass", "psychic"], "Đảo Bà Góa - Hồ Ba Bể", "Đấu trường trên mặt hồ thiên thanh giữa núi đá vôi."],
    ["P15", "Giải Lễ Hội Thành Tuyên", "D", ["fire", "electric", "normal"], "Quảng Trường Nguyễn Tất Thành", "Đấu trường rực rỡ ánh đèn lồng khổng lồ đất Tuyên Quang.",
            "Đại Hội Chiến Khu Tân Trào", "B", ["fighting", "grass", "steel", "ground"], "Cây Đa Tân Trào", "Hội tụ tinh thần quả cảm của các huấn luyện viên vùng chiến khu."],
    ["P16", "Giải Đồi Chè Tân Cương", "D", ["grass", "bug", "normal"], "Đồi Chè Tân Cương", "Hương trà thơm ngát lan tỏa khắp sàn đấu xanh mướt.",
            "Đại Hội Hồ Núi Cốc", "B", ["water", "dragon", "steel", "electric"], "Hồ Núi Cốc - Thái Nguyên", "Luyện thép và thủy lực kết hợp trong trận chiến vùng trung du."],
    ["P17", "Giải Hoa Hồi Xứ Lạng", "C", ["grass", "poison", "fire"], "Chợ Kỳ Lừa - Đồng Đăng", "Hương hoa hồi nồng nàn kích thích bản năng chiến đấu.",
            "Đại Hội Ải Chi Lăng - Mẫu Sơn", "B", ["ice", "rock", "fighting", "steel"], "Đỉnh Mẫu Sơn Tuyết Phủ", "Khắc nghiệt gió rét vùng biên ải dành cho các chiến binh thiện chiến."],
    ["P18", "Giải Vải Thiều Lục Ngạn", "D", ["grass", "bug", "fairy"], "Thung Lũng Vải Lục Ngạn", "Mùa quả chín rộ đón các huấn luyện viên trẻ phương Bắc.",
            "Đại Hội Tây Yên Tử", "B", ["fighting", "rock", "psychic", "grass"], "Chùa Đồng Tây Yên Tử", "Bước chân hành hương lên đỉnh thiêng hội đấu."],
    ["P19", "Cúp Vịnh Rồng Hạ Long", "C", ["water", "dragon", "rock"], "Cảng Tuần Châu - Vịnh Hạ Long", "Thi đấu giữa hàng ngàn đảo đá vôi kỳ vĩ bậc nhất thế giới.",
            "Thánh Hội Đỉnh Yên Tử", "A", ["steel", "fighting", "dragon", "psychic"], "Chùa Đồng Đỉnh Yên Tử", "Giải đấu tinh hoa Hạng A nơi đất Phật thiêng liêng."],
    ["P20", "Giải Hát Xoan Đất Tổ", "C", ["normal", "fairy", "flying"], "Đình Hùng Lô - Việt Trì", "Thanh âm cổ truyền nâng bước những chiến binh Đất Tổ.",
            "Đại Hội Đền Hùng Lạc Hồng", "A", ["dragon", "fighting", "electric", "ground"], "Đỉnh Nghĩa Lĩnh - Đền Hùng", "Nơi hội tụ dòng máu Lạc Hồng tranh tài đỉnh cao."],
    ["P21", "Cúp Ruộng Bậc Thang Sa Pa", "C", ["grass", "ice", "water"], "Thung Lũng Mường Hoa", "Đấu trường giữa mây mù và thửa ruộng bậc thang kỳ vĩ.",
            "Đại Hội Đỉnh Phan Xi Păng", "A", ["ice", "flying", "dragon", "rock"], "Nóc Nhà Đông Dương 3.143m", "Chỉ những đội hình xuất sắc nhất mới trụ vững trên nóc nhà Đông Dương."],
    ["P22", "Giải Mù Cang Chải Mùa Vàng", "D", ["grass", "ground", "flying"], "Đồi Mâm Xôi Mù Cang Chải", "Sắc vàng lúa chín rực rỡ trên sườn núi Tây Bắc.",
            "Đại Hội Hồ Thác Bà", "B", ["water", "electric", "steel", "dragon"], "Nhà Máy Thủy Điện Thác Bà", "Sức mạnh thủy điện hòa quyện trên mặt hồ nghìn đảo."],
    ["P23", "Giải Cồng Chiêng Mường", "D", ["normal", "rock", "fighting"], "Bản Lác Mai Châu", "Nhịp cồng chiêng vang vọng núi rừng Hòa Bình.",
            "Đại Hội Thủy Điện Sông Đà", "B", ["electric", "water", "steel", "rock"], "Đập Thủy Điện Hòa Bình", "Nguồn năng lượng sấm sét khổng lồ vùng sông Đà."],
    ["P24", "Giải Thảo Nguyên Mộc Châu", "C", ["grass", "normal", "fairy"], "Đồi Chè Trái Tim Mộc Châu", "Thảo nguyên lộng gió nuôi dưỡng những Pokémon nhanh nhẹn.",
            "Đại Hội Tà Xùa Săn Mây", "B", ["flying", "ice", "dragon", "psychic"], "Sống Lưng Khủng Long Tà Xùa", "Biển mây trắng xóa bao phủ đấu trường trên đỉnh núi."],
    ["P25", "Giải Hoa Ban Mường Thanh", "C", ["grass", "fairy", "flying"], "Cánh Đồng Mường Thanh", "Sắc trắng hoa ban nở rộ chào đón các nhà chinh phục.",
            "Đại Hội Đồi A1 - Điện Biên Phủ", "A", ["fighting", "steel", "ground", "fire"], "Quần Thể Di Tích Đồi A1", "Giải Hạng A tôn vinh chiến lược và tinh thần bất khuất."],
    ["P26", "Giải Đỉnh Pu Ta Leng", "D", ["grass", "rock", "bug"], "Rừng Đỗ Quyên Pu Ta Leng", "Sắc hoa đỗ quyên rừng rực rỡ giữa đại ngàn Lai Châu.",
            "Đại Hội Đèo Ô Quy Hồ", "B", ["flying", "ice", "rock", "dragon"], "Cổng Trời Ô Quy Hồ", "Gió rít qua khe núi thử thách khả năng điều phối không chiến."],
    ["P27", "Giải Biển Sầm Sơn", "C", ["water", "electric", "flying"], "Hòn Trống Mái - Sầm Sơn", "Sóng bạc đầu vỗ nhịp cho các trận thủy đấu đầy khí thế.",
            "Đại Hội Thành Nhà Hồ - Lam Kinh", "A", ["rock", "steel", "dragon", "fighting"], "Thành Đá Tây Đô - Thanh Hóa", "Thành đá cổ uy nghi chứng kiến những trận chiến Hạng A."],
    ["P28", "Giải Làng Sen Nam Đàn", "C", ["grass", "water", "normal"], "Làng Sen Kim Liên", "Hương sen thanh khiết nơi miền quê xứ Nghệ.",
            "Đại Hội Đỉnh Pu Mát - Cửa Lò", "A", ["grass", "fighting", "dragon", "water"], "Vườn Quốc Gia Pù Mát", "Đại ngàn Trường Sơn Bắc thử thách mọi nhà vô địch."],
    ["P29", "Giải Dân Ca Ví Giặm", "D", ["normal", "grass", "water"], "Bến Sông Lam - Nghi Xuân", "Câu ví giặm sâu lắng mở màn cho đấu trường miền Trung.",
            "Đại Hội Đỉnh Hồng Lĩnh", "B", ["rock", "fire", "flying", "fighting"], "99 Ngọn Núi Hồng Lĩnh", "Ngọn núi thiêng với chín mươi chín đỉnh đá hùng vĩ."],
    ["P30", "Giải Cát Trắng Nhật Lệ", "C", ["water", "ground", "flying"], "Bãi Biển Nhật Lệ - Đồi Cát Quang Phú", "Nắng gió Quảng Bình rèn luyện những bước di chuyển linh hoạt.",
            "Đại Hội Hang Sơn Đoòng", "A", ["rock", "ground", "dark", "dragon"], "Vườn Quốc Gia Phong Nha - Kẻ Bàng", "Hang động lớn nhất hành tinh mở cửa cho đại hội Hạng A."],
    ["P31", "Giải Biển Cửa Tùng", "D", ["water", "flying", "normal"], "Nữ Hoàng Bãi Biển Cửa Tùng", "Vùng biển hiền hòa rèn luyện kỹ năng thủy chiến căn bản.",
            "Đại Hội Thành Cổ Quảng Trị", "B", ["steel", "fire", "ghost", "ground"], "Thành Cổ Quảng Trị - Đảo Cồn Cỏ", "Nơi tinh thần bất diệt hóa thành sức mạnh kiên cường."],
    ["P32", "Cúp Ngự Bình Sông Hương", "C", ["water", "psychic", "fairy"], "Cầu Trường Tiền - Sông Hương", "Dòng Hương Giang thơ mộng soi bóng những trận đấu nghệ thuật.",
            "Đại Nội Hoàng Gia Bôi", "A", ["dragon", "fire", "psychic", "steel"], "Quảng Trường Ngọ Môn - Kinh Thành Huế", "Đấu trường cung đình uy nghiêm bậc nhất miền Trung."],
    ["P33", "Cúp Sông Hàn Pháo Hoa", "C", ["fire", "electric", "water"], "Cầu Rồng - Sông Hàn", "Bầu trời Đà Nẵng rực sáng pháo hoa hòa cùng tia lửa đấu trường.",
            "Đại Hội Ngũ Hành Sơn - Hoàng Sa", "A", ["rock", "water", "dragon", "steel"], "Cung Tiên Sơn & Quần Đảo Hoàng Sa", "Khẳng định chủ quyền biển đảo và bản lĩnh Hạng A Quốc Gia."],
    ["P34", "Giải Đèn Lồng Hội An", "C", ["fire", "fairy", "ghost"], "Phố Cổ Hội An", "Ánh đèn lồng lung linh soi sáng những chiến thuật biến hóa.",
            "Đại Hội Thánh Địa Mỹ Sơn", "A", ["rock", "psychic", "fire", "dragon"], "Thung Lũng Thánh Địa Mỹ Sơn", "Quần thể đền tháp cổ bí ẩn ẩn chứa nguồn linh lực khổng lồ."],
    ["P35", "Giải Tỏi Lý Sơn - Sông Trà", "D", ["fire", "ground", "grass"], "Bờ Xe Nước Sông Trà Khúc", "Đất đỏ núi lửa màu mỡ sản sinh những đấu sĩ dẻo dai.",
            "Đại Hội Đảo Lửa Lý Sơn", "B", ["fire", "rock", "water", "electric"], "Đỉnh Thới Lới - Đảo Lý Sơn", "Miệng núi lửa tắt giữa biển khơi là sàn đấu cực kỳ khắc nghiệt."],
    ["P36", "Giải Tân Tinh Đất Võ", "C", ["fighting", "rock", "normal"], "Bảo Tàng Quang Trung - Tây Sơn", "Mảnh đất võ thuật rèn giũa quyền cước sấm sét.",
            "Đại Hội Võ Lâm Tây Sơn", "A", ["fighting", "steel", "fire", "dragon"], "Đài Kính Thiên - Bình Định", "Giải võ đài Hạng A nơi mọi đòn đánh đều mang khí phách Tây Sơn."],
    ["P37", "Giải Hoa Vàng Cỏ Xanh", "D", ["grass", "fairy", "flying"], "Bãi Xép - Đồi Cỏ Xanh", "Khung cảnh yên bình bên biển xanh cát trắng miền Trung.",
            "Đại Hội Gành Đá Đĩa - Mũi Điện", "B", ["rock", "water", "electric", "flying"], "Gành Đá Đĩa Phú Yên", "Những cột đá bazan lục giác kỳ vĩ bên sóng dữ Thái Bình Dương."],
    ["P38", "Cúp Tháp Bà Ponagar", "C", ["psychic", "fire", "rock"], "Tháp Bà Ponagar Nha Trang", "Vũ điệu Chăm cổ kính hòa cùng ánh nắng vịnh biển.",
            "Đại Hội Vịnh Nha Trang - Trường Sa", "A", ["water", "dragon", "steel", "electric"], "Đấu Trường Biển Đông & Quần Đảo Trường Sa", "Bảo vệ biển trời quê hương bằng sức mạnh tối thượng Hạng A."],
    ["P39", "Giải Tháp Chàm Poklong Garai", "D", ["fire", "ground", "rock"], "Tháp Chàm Poklong Garai", "Nắng gió Phan Rang tôi luyện khả năng chịu nhiệt phi thường.",
            "Đại Hội Sa Mạc Nắng Cát Sơn Hải", "B", ["ground", "fire", "rock", "dark"], "Đồi Cát Mũi Dinh - Vĩnh Hy", "Biển xanh kề sa mạc cát vàng tạo nên chiến trường cực đoan."],
    ["P40", "Giải Đồi Cát Mũi Né", "D", ["ground", "fire", "flying"], "Bàu Trắng - Mũi Né", "Những cồn cát di động thách thức sự thăng bằng của đội hình.",
            "Đại Hội Đảo Phú Quý", "B", ["water", "flying", "electric", "dragon"], "Hải Đăng Đảo Phú Quý", "Gió biển đảo xa thử thách tinh thần của những thủy thủ tinh anh."],
    ["P41", "Giải Nhà Rông Bắc Tây Nguyên", "D", ["grass", "fighting", "normal"], "Nhà Rông Kon Klor", "Mái nhà Rông cao vút vươn mình giữa trời xanh Tây Nguyên.",
            "Đại Hội Măng Đen - Đông Dương", "B", ["grass", "ice", "fairy", "flying"], "Cao Nguyên Măng Đen", "Rừng thông mát lạnh ẩn chứa những loài Pokémon quý hiếm."],
    ["P42", "Giải Biển Hồ Pleiku", "C", ["water", "grass", "psychic"], "Đôi Mắt Pleiku - Biển Hồ T'Nưng", "Mặt hồ núi lửa xanh thẳm phản chiếu bầu trời đại ngàn.",
            "Đại Hội Cồng Chiêng Chư Đăng Ya", "B", ["fire", "ground", "rock", "fighting"], "Núi Lửa Chư Đăng Ya", "Đất đỏ bazan rực cháy trong âm vang cồng chiêng Tây Nguyên."],
    ["P43", "Giải Cà Phê Buôn Ma Thuột", "C", ["grass", "ground", "dark"], "Bảo Tàng Thế Giới Cà Phê", "Hương cà phê nồng đượm tiếp thêm tinh lực cho huấn luyện viên.",
            "Đại Hội Bản Đôn - Hồ Lắk", "A", ["ground", "steel", "grass", "fighting"], "Cầu Treo Buôn Đôn", "Sức mạnh đại ngàn và đàn voi chiến tạo nên giải Hạng A đầy uy lực."],
    ["P44", "Giải Thác Dray Sáp", "D", ["water", "rock", "grass"], "Thác Khói Dray Sáp", "Màn sương thác trắng xóa che giấu những đòn tập kích bất ngờ.",
            "Đại Hội Hồ Tà Đùng", "B", ["water", "dragon", "flying", "rock"], "Vịnh Hạ Long Của Tây Nguyên - Tà Đùng", "Hàng chục hòn đảo nổi giữa hồ trên núi tạo sân khấu tuyệt mỹ."],
    ["P45", "Giải Thung Lũng Ngàn Hoa Đà Lạt", "C", ["grass", "fairy", "ice"], "Hồ Xuân Hương - Quảng Trường Lâm Viên", "Thành phố sương mù rực rỡ sắc hoa của các hệ Tiên và Cỏ.",
            "Đại Hội Đỉnh LangBiang", "A", ["fairy", "ice", "dragon", "flying"], "Đỉnh Rada - Núi LangBiang", "Đỉnh cao mây phủ huyền thoại nơi quyết định nhà vô địch cao nguyên."],
    ["P46", "Cúp Bến Bạch Đằng Sáng Tạo", "C", ["electric", "steel", "water"], "Bến Bạch Đằng - Sông Sài Gòn", "Đô thị hiện đại rực ánh đèn neon của các chiến binh công nghệ.",
            "Đại Hội Đấu Trường Phú Thọ", "A", ["electric", "steel", "dragon", "fighting"], "Nhà Thi Đấu Phú Thọ - TP.HCM", "Đấu trường lớn nhất miền Nam, bước đệm tiến thẳng ra Thế Giới."],
    ["P47", "Giải Hải Đăng Vũng Tàu", "C", ["water", "electric", "flying"], "Ngọn Hải Đăng Núi Nhỏ", "Ánh đèn biển dẫn lối những trận chiến đại dương sôi động.",
            "Đại Hội Côn Đảo Huyền Thoại", "A", ["water", "ghost", "dragon", "dark"], "Quần Đảo Côn Sơn - Côn Đảo", "Vùng biển thiêng liêng nơi những loài hiếm ẩn mình qua bao thế kỷ."],
    ["P48", "Giải Gốm Sứ Lái Thiêu", "D", ["ground", "fire", "bug"], "Làng Gốm Lái Thiêu - Vườn Cây", "Nét tài hoa thủ công mỹ nghệ phương Nam.",
            "Đại Hội Đại Nam Văn Hiến", "B", ["steel", "dragon", "fire", "psychic"], "Đấu Trường Lạc Cảnh Đại Nam", "Quần thể đấu trường đồ sộ hội tụ cao thủ miền Đông."],
    ["P49", "Giải Rừng Cao Su Bù Gia Mập", "D", ["grass", "bug", "poison"], "Vườn Quốc Gia Bù Gia Mập", "Cánh rừng bạt ngàn thử thách khả năng sinh tồn.",
            "Đại Hội Trảng Cỏ Bù Lạch", "B", ["grass", "normal", "ground", "fighting"], "Thảo Nguyên Bù Lạch", "Đồng cỏ mênh mông cho những cuộc rượt đuổi tốc độ cao."],
    ["P50", "Giải Rừng Nam Cát Tiên", "C", ["grass", "bug", "poison"], "Vườn Quốc Gia Nam Cát Tiên", "Khu dự trữ sinh quyển thế giới đa dạng sinh học bậc nhất.",
            "Đại Hội Hồ Trị An - Đá Ba Chồng", "B", ["water", "electric", "rock", "grass"], "Thủy Điện Trị An - Định Quán", "Sức mạnh thủy điện hòa cùng khối đá chồng kỳ thú."],
    ["P51", "Giải Thánh Địa Tây Ninh", "D", ["psychic", "fairy", "normal"], "Tòa Thánh Tây Ninh", "Kiến trúc rực rỡ và thanh tịnh của vùng đất biên giới Tây Nam.",
            "Đại Hội Đỉnh Núi Bà Đen", "A", ["rock", "psychic", "dragon", "flying"], "Nóc Nhà Nam Bộ - Núi Bà Đen", "Đỉnh núi thiêng cao nhất Nam Bộ thử thách bản lĩnh Hạng A."],
    ["P52", "Giải Làng Nổi Tân Lập", "D", ["water", "grass", "bug"], "Rừng Tràm Tân Lập", "Con đường xuyên rừng tràm xanh ngát miền Tây.",
            "Đại Hội Vàm Cỏ - Đồng Tháp Mười", "B", ["water", "grass", "poison", "flying"], "Sông Vàm Cỏ Tây", "Vùng ngập nước trù phú rèn luyện đội hình đa hệ."],
    ["P53", "Giải Vườn Trái Cây Cái Bè", "D", ["grass", "bug", "normal"], "Chợ Nổi Cái Bè - Cù Lao Tân Phong", "Miệt vườn cây trái sum suê đón chào huấn luyện viên trẻ.",
            "Đại Hội Rạch Gầm - Xoài Mút", "B", ["water", "fighting", "steel", "dragon"], "Khu Di Tích Rạch Gầm - Xoài Mút", "Chiến trường thủy chiến lẫy lừng trên sông Tiền."],
    ["P54", "Giải Xứ Dừa Ba Tri", "D", ["grass", "water", "normal"], "Rừng Dừa Bến Tre", "Xứ dừa xanh mát với những trận đấu đầy ngẫu hứng.",
            "Đại Hội Cồn Phụng Sông Tiền", "B", ["water", "grass", "fairy", "electric"], "Khu Du Lịch Cồn Phụng", "Hòn cù lao nổi giữa dòng sông Cửu Long cuộn chảy."],
    ["P55", "Giải Ao Bà Om - Chùa Hang", "D", ["water", "grass", "psychic"], "Khu Di Tích Ao Bà Om", "Mặt ao vuông phẳng lặng soi bóng hàng cổ thụ hàng trăm năm.",
            "Đại Hội Đua Ghe Ngo Ok Om Bok", "B", ["water", "fighting", "electric", "dragon"], "Sông Long Bình - Trà Vinh", "Nhịp chèo rộn rã của lễ hội Ok Om Bok truyền thống."],
    ["P56", "Giải Vương Quốc Gốm Mang Thít", "D", ["ground", "fire", "rock"], "Làng Gạch Gốm Mang Thít", "Những lò gạch đỏ rực ven dòng Cổ Chiên.",
            "Đại Hội Cù Lao An Bình", "B", ["water", "grass", "bug", "fairy"], "Cù Lao An Bình - Vĩnh Long", "Thiên đường sông nước với hệ sinh thái đa dạng."],
    ["P57", "Giải Sen Hồng Tháp Mười", "C", ["grass", "water", "fairy"], "Đồng Sen Tháp Mười", "Bạt ngàn sắc sen hồng nở rộ dưới nắng phương Nam.",
            "Đại Hội Sếu Đầu Đỏ Tràm Chim", "B", ["flying", "water", "grass", "psychic"], "Vườn Quốc Gia Tràm Chim", "Đàn chim quý bay lượn trên vùng ngập nước hoang sơ."],
    ["P58", "Giải Mùa Nước Nổi Châu Đốc", "C", ["water", "grass", "bug"], "Rừng Tràm Trà Sư", "Thảm bèo xanh mướt trong mùa nước nổi miền Tây.",
            "Đại Hội Thất Sơn Núi Cấm", "A", ["rock", "psychic", "dragon", "ghost"], "Đỉnh Thiên Cấm Sơn - Bảy Núi", "Bảy ngọn núi huyền bí nơi những chiến binh huyền thoại hội tụ."],
    ["P59", "Giải Hòn Phụ Tử Hà Tiên", "C", ["water", "rock", "dark"], "Thắng Cảnh Hà Tiên - Chùa Hang", "Vịnh biển Tây Nam huyền bí với những vách đá vôi dựng đứng.",
            "Đại Hội Đảo Ngọc Phú Quốc", "A", ["water", "dragon", "electric", "fairy"], "Đảo Ngọc Phú Quốc", "Đảo ngọc rực nắng đón các cao thủ Hạng A tranh tài."],
    ["P60", "Giải Chợ Nổi Cái Răng", "C", ["water", "normal", "grass"], "Chợ Nổi Cái Răng", "Nhộn nhịp ghe thuyền trên ngã ba sông Hậu.",
            "Đại Hội Tây Đô Sông Hậu", "A", ["water", "dragon", "electric", "steel"], "Công Viên Sông Hậu - Cần Thơ", "Thủ phủ miền Tây tổ chức giải Hạng A lừng danh vùng châu thổ."],
    ["P61", "Giải Khóm Cầu Đúc", "D", ["grass", "ground", "bug"], "Vùng Khóm Cầu Đúc", "Vị ngọt đồng quê Hậu Giang trong từng trận giao hữu.",
            "Đại Hội Lung Ngọc Hoàng", "B", ["water", "poison", "grass", "ghost"], "Khu Bảo Tồn Lung Ngọc Hoàng", "Lá phổi xanh bí ẩn của vùng Tây Sông Hậu."],
    ["P62", "Giải Bánh Pía Chùa Dơi", "D", ["dark", "flying", "poison"], "Chùa Mã Tộc (Chùa Dơi)", "Hàng vạn chú dơi treo mình trên tàng cây cổ thụ Sóc Trăng.",
            "Đại Hội Chợ Nổi Ngã Năm", "B", ["water", "normal", "electric", "fighting"], "Ngã Năm Sông Nước", "Năm nhánh sông hội tụ tạo nên những trận thủy đấu ngoạn mục."],
    ["P63", "Giải Đờn Ca Tài Tử Bạc Liêu", "D", ["normal", "psychic", "fairy"], "Nhà Công Tử Bạc Liêu", "Thanh âm đờn ca tài tử đi vào lòng người giữa trận đấu.",
            "Đại Hội Điện Gió Biển Đông", "B", ["electric", "flying", "steel", "water"], "Cánh Đồng Điện Gió Bạc Liêu", "Hàng trăm tuabin gió khổng lồ vươn mình ra biển Đông."],
    ["P64", "Giải Rừng Đước Năm Căn", "C", ["water", "grass", "poison"], "Vườn Quốc Gia Mũi Cà Mau", "Bộ rễ đước bám chặt giữ đất nơi cực Nam Tổ quốc.",
            "Đại Hội Đất Mũi Tận Cùng", "A", ["water", "dragon", "grass", "dark"], "Mũi Cà Mau - Tọa Độ GPS 0001", "Nơi đất liền chạm biển trời Tổ quốc, đích đến kiêu hãnh của nhà vô địch."]
  ];

  // 4 Giải Liên Vùng Quốc Gia mở rộng (allowAnyType: true — cho phép đa hệ chiến thuật)
  var REGIONAL_NATIONAL_CUPS = [
    {
      id: "T_NAT_NORTH",
      provinceId: "P01",
      provinceName: "Hà Nội",
      name: "Đại Hội Liên Vùng Bắc Bộ Mở Rộng",
      tier: "A",
      allowedTypes: ["normal","fire","water","grass","electric","ice","fighting","poison","ground","flying","psychic","bug","rock","ghost","dragon","dark","steel","fairy"],
      allowAnyType: true,
      venue: "Trung Tâm Huấn Luyện Quốc Gia Bắc Bộ — Hà Nội",
      desc: "Giải Quốc Gia mở rộng không giới hạn hệ cho các chiến lược gia miền Bắc.",
      openDaysOfSeason: [3, 17],
      durationDays: 1,
      registrationSlots: [0, 1, 2, 3],
      isRegionalOpen: true
    },
    {
      id: "T_NAT_CENTRAL",
      provinceId: "P32",
      provinceName: "Thừa Thiên Huế",
      name: "Đại Hội Liên Vùng Miền Trung Mở Rộng",
      tier: "A",
      allowedTypes: ["normal","fire","water","grass","electric","ice","fighting","poison","ground","flying","psychic","bug","rock","ghost","dragon","dark","steel","fairy"],
      allowAnyType: true,
      venue: "Hoàng Thành Đấu Trường — Thừa Thiên Huế",
      desc: "Giải Quốc Gia đa hệ quy tụ cao thủ Bắc Trung Bộ, Nam Trung Bộ & Tây Nguyên.",
      openDaysOfSeason: [7, 21],
      durationDays: 1,
      registrationSlots: [0, 1, 2, 3],
      isRegionalOpen: true
    },
    {
      id: "T_NAT_SOUTH_EAST",
      provinceId: "P46",
      provinceName: "TP. Hồ Chí Minh",
      name: "Đại Hội Liên Vùng Đông Nam Bộ Mở Rộng",
      tier: "A",
      allowedTypes: ["normal","fire","water","grass","electric","ice","fighting","poison","ground","flying","psychic","bug","rock","ghost","dragon","dark","steel","fairy"],
      allowAnyType: true,
      venue: "Đấu Trường Công Nghệ Phú Thọ — TP.HCM",
      desc: "Đấu trường tự do đa hệ chuẩn bị trực tiếp cho Giải Vô Địch Thế Giới.",
      openDaysOfSeason: [10, 24],
      durationDays: 1,
      registrationSlots: [0, 1, 2, 3],
      isRegionalOpen: true
    },
    {
      id: "T_NAT_MEKONG",
      provinceId: "P60",
      provinceName: "Cần Thơ",
      name: "Đại Hội Liên Vùng Cửu Long Mở Rộng",
      tier: "A",
      allowedTypes: ["normal","fire","water","grass","electric","ice","fighting","poison","ground","flying","psychic","bug","rock","ghost","dragon","dark","steel","fairy"],
      allowAnyType: true,
      venue: "Đấu Trường Tây Đô — Cần Thơ",
      desc: "Giải Quốc Gia đa hệ vinh danh những huấn luyện viên kiệt xuất miền Tây.",
      openDaysOfSeason: [12, 26],
      durationDays: 1,
      registrationSlots: [0, 1, 2, 3],
      isRegionalOpen: true
    }
  ];

  // Xây dựng mảng chuẩn hóa 132 giải đấu địa phương & vùng miền
  function buildProvinceTournaments() {
    var list = [];
    for (var i = 0; i < RAW_PROVINCE_CUPS.length; i++) {
      var r = RAW_PROVINCE_CUPS[i];
      var pid = r[0];
      var pMeta = PROVINCE_META_64[pid];
      // Lệch pha giữa các tỉnh và giữa Giải 1 - Giải 2 của cùng 1 tỉnh:
      // Giải 1: d1 = (i % 14) + 1 -> [d1, d1 + 14]
      // Giải 2: d2 = ((i + 7) % 14) + 1 -> [d2, d2 + 14]
      // Bảo đảm 100% giải KHÔNG liên tục (mở 1 ngày, nghỉ 13 ngày)
      // và mỗi ngày luôn có 8-11 giải mở rải rác khắp 64 tỉnh!
      var d1 = (i % 14) + 1;
      var d2 = ((i + 7) % 14) + 1;

      var cfg1 = TIER_CONFIG[r[2]];
      var cfg2 = TIER_CONFIG[r[7]];

      list.push({
        id: "T_" + pid + "_1",
        provinceId: pid,
        provinceName: pMeta.name,
        region: pMeta.region,
        name: r[1],
        tier: r[2],
        tierLabel: cfg1.label,
        allowedTypes: r[3].slice(),
        allowAnyType: false,
        venue: r[4],
        desc: r[5],
        openDaysOfSeason: [d1, d1 + 14],
        durationDays: 1,
        registrationSlots: [0, 1, 2, 3],
        teamSize: cfg1.teamSize,
        levelRange: cfg1.levelRange.slice(),
        levelCap: cfg1.levelCap,
        aiTier: cfg1.aiTier,
        competitiveTier: cfg1.competitiveTier,
        bracketSize: cfg1.bracketSize,
        roundNames: cfg1.roundNames.slice(),
        minRating: cfg1.minRating,
        minPokedexCaught: cfg1.minPokedexCaught,
        entryFee: cfg1.entryFee,
        rewards: {
          money: cfg1.prizeMoney,
          ratingPts: cfg1.ratingReward,
          items: cfg1.rewardItems.slice(),
          badge: null
        },
        isWorld: false
      });

      list.push({
        id: "T_" + pid + "_2",
        provinceId: pid,
        provinceName: pMeta.name,
        region: pMeta.region,
        name: r[6],
        tier: r[7],
        tierLabel: cfg2.label,
        allowedTypes: r[8].slice(),
        allowAnyType: false,
        venue: r[9],
        desc: r[10],
        openDaysOfSeason: [d2, d2 + 14],
        durationDays: 1,
        registrationSlots: [0, 1, 2, 3],
        teamSize: cfg2.teamSize,
        levelRange: cfg2.levelRange.slice(),
        levelCap: cfg2.levelCap,
        aiTier: cfg2.aiTier,
        competitiveTier: cfg2.competitiveTier,
        bracketSize: cfg2.bracketSize,
        roundNames: cfg2.roundNames.slice(),
        minRating: cfg2.minRating,
        minPokedexCaught: cfg2.minPokedexCaught,
        entryFee: cfg2.entryFee,
        rewards: {
          money: cfg2.prizeMoney,
          ratingPts: cfg2.ratingReward,
          items: cfg2.rewardItems.slice(),
          badge: null
        },
        isWorld: false
      });
    }

    for (var j = 0; j < REGIONAL_NATIONAL_CUPS.length; j++) {
      var nat = REGIONAL_NATIONAL_CUPS[j];
      var cfgA = TIER_CONFIG[nat.tier];
      var pm = PROVINCE_META_64[nat.provinceId];
      list.push({
        id: nat.id,
        provinceId: nat.provinceId,
        provinceName: pm.name,
        region: pm.region,
        name: nat.name,
        tier: nat.tier,
        tierLabel: cfgA.label,
        allowedTypes: nat.allowedTypes.slice(),
        allowAnyType: true,
        isRegionalOpen: true,
        venue: nat.venue,
        desc: nat.desc,
        openDaysOfSeason: nat.openDaysOfSeason.slice(),
        durationDays: 1,
        registrationSlots: [0, 1, 2, 3],
        teamSize: cfgA.teamSize,
        levelRange: cfgA.levelRange.slice(),
        levelCap: cfgA.levelCap,
        aiTier: cfgA.aiTier,
        competitiveTier: cfgA.competitiveTier,
        bracketSize: cfgA.bracketSize,
        roundNames: cfgA.roundNames.slice(),
        minRating: cfgA.minRating,
        minPokedexCaught: cfgA.minPokedexCaught,
        entryFee: cfgA.entryFee,
        rewards: {
          money: Math.round(cfgA.prizeMoney * 1.25),
          ratingPts: cfgA.ratingReward + 35,
          items: [{ id: "ultra_ball", qty: 10 }, { id: "rare_candy", qty: 3 }],
          badge: null
        },
        isWorld: false
      });
    }

    return list;
  }

  var PROVINCE_TOURNAMENTS = buildProvinceTournaments();
  var TOURNAMENT_BY_ID = {};
  var TOURNAMENTS_BY_PROVINCE = {};
  for (var idx = 0; idx < PROVINCE_TOURNAMENTS.length; idx++) {
    var tObj = PROVINCE_TOURNAMENTS[idx];
    TOURNAMENT_BY_ID[tObj.id] = tObj;
    if (!TOURNAMENTS_BY_PROVINCE[tObj.provinceId]) {
      TOURNAMENTS_BY_PROVINCE[tObj.provinceId] = [];
    }
    TOURNAMENTS_BY_PROVINCE[tObj.provinceId].push(tObj);
  }

  // --------------------------------------------------------------------------
  // 6. Giải Vô Địch Pokémon Thế Giới Tổ Chức Tại Việt Nam (Hạng S)
  // --------------------------------------------------------------------------
  var WORLD_HOST_ROTATION = [
    { seasonIndex: 0, seasonName: "Xuân", provinceId: "P01", provinceName: "Hà Nội", venueName: "Sân Vận Động Quốc Gia Mỹ Đình — Hà Nội" },
    { seasonIndex: 1, seasonName: "Hạ",   provinceId: "P33", provinceName: "Đà Nẵng", venueName: "Cung Thể Thao Tiên Sơn — Đà Nẵng" },
    { seasonIndex: 2, seasonName: "Thu",  provinceId: "P46", provinceName: "TP. Hồ Chí Minh", venueName: "Đấu Trường Phú Thọ — TP. Hồ Chí Minh" },
    { seasonIndex: 3, seasonName: "Đông", provinceId: "P32", provinceName: "Thừa Thiên Huế", venueName: "Quảng Trường Ngọ Môn — Cố Đô Huế" }
  ];

  var WORLD_CHAMPIONSHIP = {
    id: "VIETNAM_WORLD_CHAMPIONSHIP",
    name: "Giải Vô Địch Pokémon Thế Giới — Việt Nam",
    shortName: "World Championship Vietnam",
    tier: "S",
    tierLabel: TIER_CONFIG.S.label,
    allowedTypes: ["normal","fire","water","grass","electric","ice","fighting","poison","ground","flying","psychic","bug","rock","ghost","dragon","dark","steel","fairy"],
    allowAnyType: true,
    openDaysOfSeason: [14, 28],
    durationDays: 1,
    registrationSlots: [0, 1, 2, 3],
    hostRotation: WORLD_HOST_ROTATION,
    teamSize: 6,
    levelRange: [88, 100],
    levelCap: 100,
    aiTier: 5,
    competitiveTier: "world_S",
    bracketSize: 16,
    roundNames: ["Vòng 1/8", "Tứ Kết", "Bán Kết", "Chung Kết Thế Giới"],
    minRating: 1000,
    minPokedexCaught: 120,
    minBadges: 6,
    entryFee: 0,
    rewards: {
      money: 500000,
      ratingPts: 400,
      items: [{ id: "master_ball", qty: 1 }, { id: "rare_candy", qty: 5 }],
      title: "Nhà Vô Địch Thế Giới Tại Việt Nam"
    },
    isWorld: true,
    desc: "Đại hội Pokémon đỉnh cao nhất hành tinh đăng cai luân phiên tại Hà Nội, Đà Nẵng, TP.HCM và Huế vào Ngày 14 & Ngày 28 mỗi mùa."
  };

  TOURNAMENT_BY_ID[WORLD_CHAMPIONSHIP.id] = WORLD_CHAMPIONSHIP;

  // --------------------------------------------------------------------------
  // 7. Hồ Sơ 16 Đại Kiện Tướng Quốc Tế & Chủ Nhà Việt Nam (6 Pokémon Meta Lv 88-100)
  //    100% speciesId hợp lệ từ 1..1025 đã đối chiếu với pokemon_1025.js
  // --------------------------------------------------------------------------
  var WORLD_OPPONENTS = [
    {
      id: "WC_01",
      seed: 1,
      name: "Akira Kurosawa",
      country: "Nhật Bản",
      flag: "🇯🇵",
      title: "Bậc Thầy Kanto - Paldea",
      strategy: "Cường công tốc độ cao kết hợp Gengar & Dragapult ép sân ngay lượt đầu.",
      quote: "Từ Kanto tới Việt Nam, từng nhịp ra chiêu đều phải sắc bén như lưỡi kiếm Katana!",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 94,  level: 90, heldItem: "focus_sash" },    // Gengar
        { speciesId: 130, level: 91, heldItem: "leftovers" },     // Gyarados
        { speciesId: 212, level: 91, heldItem: "life_orb" },      // Scizor
        { speciesId: 887, level: 93, heldItem: "choice_specs" },  // Dragapult
        { speciesId: 983, level: 94, heldItem: "assault_vest" },  // Kingambit
        { speciesId: 149, level: 96, heldItem: "lum_berry" }      // Dragonite
      ]
    },
    {
      id: "WC_02",
      seed: 2,
      name: "Ji-hoon Park",
      country: "Hàn Quốc",
      flag: "🇰🇷",
      title: "Chiến Lược Gia Seoul",
      strategy: "Kiểm soát thế trận chặt chẽ, đổi quân liên hoàn giữa Ferrothorn, Rotom & Chi-Yu.",
      quote: "Mọi nước đi của bạn đều đã nằm trong bảng tính toán của tôi trước ba lượt.",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 598,  level: 90, heldItem: "leftovers" },    // Ferrothorn
        { speciesId: 479,  level: 91, heldItem: "sitrus_berry" }, // Rotom
        { speciesId: 987,  level: 93, heldItem: "choice_specs" }, // Flutter Mane
        { speciesId: 1004, level: 94, heldItem: "choice_scarf" }, // Chi-Yu
        { speciesId: 445,  level: 95, heldItem: "life_orb" },     // Garchomp
        { speciesId: 1000, level: 96, heldItem: "leftovers" }     // Gholdengo
      ]
    },
    {
      id: "WC_03",
      seed: 3,
      name: "Marcus Vance",
      country: "Hoa Kỳ",
      flag: "🇺🇸",
      title: "Quán Quân Unova",
      strategy: "Hỏa lực áp đảo với Hydreigon, Volcarona và Iron Valiant.",
      quote: "Đừng chớp mắt! Sân đấu Mỹ Đình hôm nay sẽ rung chuyển dưới sức mạnh Unova!",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 530,  level: 90, heldItem: "focus_sash" },   // Excadrill
        { speciesId: 637,  level: 92, heldItem: "leftovers" },    // Volcarona
        { speciesId: 635,  level: 93, heldItem: "choice_specs" }, // Hydreigon
        { speciesId: 979,  level: 94, heldItem: "leftovers" },    // Annihilape
        { speciesId: 1006, level: 95, heldItem: "life_orb" },     // Iron Valiant
        { speciesId: 644,  level: 97, heldItem: "choice_band" }   // Zekrom
      ]
    },
    {
      id: "WC_04",
      seed: 4,
      name: "Claire Moreau",
      country: "Pháp",
      flag: "🇫🇷",
      title: "Hoa Hậu Ánh Sáng Kalos",
      strategy: "Đội hình Tiên - Tâm Linh hoa mỹ nhưng ẩn chứa sát thương chí mạng từ Xerneas.",
      quote: "Vẻ đẹp thực sự trên sàn đấu nằm ở sự chính xác tuyệt đối không một tì vết.",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 700, level: 90, heldItem: "leftovers" },     // Sylveon
        { speciesId: 282, level: 91, heldItem: "choice_scarf" },  // Gardevoir
        { speciesId: 681, level: 92, heldItem: "assault_vest" },  // Aegislash
        { speciesId: 658, level: 94, heldItem: "life_orb" },      // Greninja
        { speciesId: 959, level: 94, heldItem: "sitrus_berry" },  // Tinkaton
        { speciesId: 716, level: 97, heldItem: "lum_berry" }      // Xerneas
      ]
    },
    {
      id: "WC_05",
      seed: 5,
      name: "Alistair Pendelton",
      country: "Anh Quốc",
      flag: "🇬🇧",
      title: "Hiệp Sĩ Hoàng Gia Galar",
      strategy: "Phòng thủ thép Corviknight mở đường cho Kiếm Vương Zacian càn quét.",
      quote: "Lưỡi kiếm Hoàng gia Galar xin được giao đấu công bằng cùng anh tài Việt Nam!",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 823, level: 90, heldItem: "leftovers" },     // Corviknight
        { speciesId: 815, level: 91, heldItem: "life_orb" },      // Cinderace
        { speciesId: 861, level: 92, heldItem: "sitrus_berry" },  // Grimmsnarl
        { speciesId: 892, level: 94, heldItem: "choice_band" },   // Urshifu
        { speciesId: 887, level: 95, heldItem: "choice_scarf" },  // Dragapult
        { speciesId: 888, level: 98, heldItem: "life_orb" }       // Zacian
      ]
    },
    {
      id: "WC_06",
      seed: 6,
      name: "Lukas Weber",
      country: "Đức",
      flag: "🇩🇪",
      title: "Kiến Trúc Sư Thiết Giáp",
      strategy: "Bức tường Thép - Rồng kiên cố với Metagross, Archaludon & Dialga.",
      quote: "Kỷ luật sắt đá là thứ vũ khí không bao giờ phản bội người huấn luyện.",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 462,  level: 90, heldItem: "assault_vest" }, // Magnezone
        { speciesId: 376,  level: 92, heldItem: "choice_band" },  // Metagross
        { speciesId: 1018, level: 93, heldItem: "leftovers" },    // Archaludon
        { speciesId: 485,  level: 94, heldItem: "leftovers" },    // Heatran
        { speciesId: 248,  level: 95, heldItem: "sitrus_berry" }, // Tyranitar
        { speciesId: 483,  level: 97, heldItem: "life_orb" }      // Dialga
      ]
    },
    {
      id: "WC_07",
      seed: 7,
      name: "Camila Silva",
      country: "Brazil",
      flag: "🇧🇷",
      title: "Nữ Hoàng Rừng Rậm Amazon",
      strategy: "Nhịp điệu tấn công hoang dã với Rillaboom, Meowscarada & Ogerpon.",
      quote: "Âm nhạc rừng rậm không bao giờ ngừng, và đòn đánh của tôi cũng vậy!",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 812,  level: 90, heldItem: "choice_band" },  // Rillaboom
        { speciesId: 908,  level: 91, heldItem: "focus_sash" },   // Meowscarada
        { speciesId: 701,  level: 92, heldItem: "sitrus_berry" }, // Hawlucha
        { speciesId: 1017, level: 94, heldItem: "life_orb" },     // Ogerpon
        { speciesId: 727,  level: 94, heldItem: "assault_vest" }, // Incineroar
        { speciesId: 384,  level: 97, heldItem: "choice_scarf" }  // Rayquaza
      ]
    },
    {
      id: "WC_08",
      seed: 8,
      name: "Liam O'Connor",
      country: "Úc",
      flag: "🇦🇺",
      title: "Thợ Săn Sa Mạc Đỏ",
      strategy: "Kiểm soát địa chấn với Gliscor, Ting-Lu & Groudon.",
      quote: "Vùng đất khắc nghiệt nhất rèn nên những chiến binh lì lợm nhất!",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 472,  level: 90, heldItem: "leftovers" },    // Gliscor
        { speciesId: 553,  level: 91, heldItem: "choice_scarf" }, // Krookodile
        { speciesId: 934,  level: 92, heldItem: "leftovers" },    // Garganacl
        { speciesId: 1003, level: 94, heldItem: "assault_vest" }, // Ting-Lu
        { speciesId: 645,  level: 95, heldItem: "life_orb" },     // Landorus
        { speciesId: 383,  level: 97, heldItem: "sitrus_berry" }  // Groudon
      ]
    },
    {
      id: "WC_09",
      seed: 9,
      name: "Mateo Delgado",
      country: "Tây Ban Nha",
      flag: "🇪🇸",
      title: "Đấu Sĩ Paldea",
      strategy: "Cặp song sát Paldea Ceruledge - Baxcalibur kết hợp Koraidon.",
      quote: "Mỗi trận chiến tại Việt Nam là một bản trường ca rực lửa!",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 937,  level: 90, heldItem: "focus_sash" },   // Ceruledge
        { speciesId: 911,  level: 91, heldItem: "leftovers" },    // Skeledirge
        { speciesId: 964,  level: 92, heldItem: "choice_band" },  // Palafin
        { speciesId: 998,  level: 94, heldItem: "lum_berry" },    // Baxcalibur
        { speciesId: 1005, level: 95, heldItem: "life_orb" },     // Roaring Moon
        { speciesId: 1007, level: 98, heldItem: "choice_scarf" }  // Koraidon
      ]
    },
    {
      id: "WC_10",
      seed: 10,
      name: "Aarav Sharma",
      country: "Ấn Độ",
      flag: "🇮🇳",
      title: "Hiền Triết Tâm Linh Sông Hằng",
      strategy: "Sức mạnh siêu linh áp đảo từ Alakazam, Armarouge & Mewtwo.",
      quote: "Tâm tĩnh như mặt nước, đòn đánh nhanh như ánh chớp.",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 65,   level: 90, heldItem: "focus_sash" },   // Alakazam
        { speciesId: 936,  level: 91, heldItem: "life_orb" },     // Armarouge
        { speciesId: 488,  level: 92, heldItem: "leftovers" },    // Cresselia
        { speciesId: 381,  level: 94, heldItem: "choice_specs" }, // Latios
        { speciesId: 800,  level: 95, heldItem: "assault_vest" }, // Necrozma
        { speciesId: 150,  level: 98, heldItem: "life_orb" }      // Mewtwo
      ]
    },
    {
      id: "WC_11",
      seed: 11,
      name: "Amira Hassan",
      country: "Ai Cập",
      flag: "🇪🇬",
      title: "Người Gác Đền Kim Tự Tháp",
      strategy: "Lời nguyền bóng tối & cổ ngữ từ Chandelure, Spiritomb & Lunala.",
      quote: "Bóng tối sa mạc ngàn năm sẽ nuốt chửng bất kỳ kẻ nào khinh suất.",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 609, level: 90, heldItem: "choice_scarf" },  // Chandelure
        { speciesId: 778, level: 91, heldItem: "life_orb" },      // Mimikyu
        { speciesId: 448, level: 92, heldItem: "focus_sash" },    // Lucario
        { speciesId: 491, level: 94, heldItem: "life_orb" },      // Darkrai
        { speciesId: 791, level: 96, heldItem: "assault_vest" },  // Solgaleo
        { speciesId: 792, level: 97, heldItem: "leftovers" }      // Lunala
      ]
    },
    {
      id: "WC_12",
      seed: 12,
      name: "Chloe Tremblay",
      country: "Canada",
      flag: "🇨🇦",
      title: "Nữ Công Tước Băng Giá",
      strategy: "Cơn bão tuyết xuyên phá từ Mamoswine, Chien-Pao & Kyurem.",
      quote: "Ngay cả dưới nắng nhiệt đới Việt Nam, cơn bão băng của ta vẫn đóng băng tất cả!",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 473,  level: 90, heldItem: "focus_sash" },   // Mamoswine
        { speciesId: 991,  level: 91, heldItem: "choice_specs" }, // Iron Bundle
        { speciesId: 468,  level: 92, heldItem: "leftovers" },    // Togekiss
        { speciesId: 1002, level: 94, heldItem: "choice_band" },  // Chien-Pao
        { speciesId: 245,  level: 95, heldItem: "leftovers" },    // Suicune
        { speciesId: 646,  level: 97, heldItem: "life_orb" }      // Kyurem
      ]
    },
    {
      id: "WC_13",
      seed: 13,
      name: "Lorenzo Conti",
      country: "Ý",
      flag: "🇮🇹",
      title: "Nghệ Sĩ Đấu Trường La Mã",
      strategy: "Cân bằng công thủ hoàn mỹ với Toxapex, Milotic, Salamence & Ho-Oh.",
      quote: "Mỗi pha chuyển quân là một nét cọ kiệt tác trên đấu trường rực lửa!",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 748, level: 90, heldItem: "leftovers" },     // Toxapex
        { speciesId: 350, level: 91, heldItem: "sitrus_berry" },  // Milotic
        { speciesId: 373, level: 93, heldItem: "life_orb" },      // Salamence
        { speciesId: 145, level: 94, heldItem: "choice_specs" },  // Zapdos
        { speciesId: 248, level: 95, heldItem: "assault_vest" },  // Tyranitar
        { speciesId: 250, level: 98, heldItem: "leftovers" }      // Ho-Oh
      ]
    },
    {
      id: "WC_14",
      seed: 14,
      name: "Sofia Morales",
      country: "Mexico",
      flag: "🇲🇽",
      title: "Vũ Công Nhật Thực",
      strategy: "Tốc độ biến ảo cùng Quaquaval, Kommo-o & Miraidon.",
      quote: "Năng lượng mặt trời và lôi điện sẽ thắp sáng cả khán đài đêm nay!",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 914,  level: 90, heldItem: "life_orb" },     // Quaquaval
        { speciesId: 784,  level: 92, heldItem: "lum_berry" },    // Kommo-o
        { speciesId: 785,  level: 93, heldItem: "choice_specs" }, // Tapu Koko
        { speciesId: 1004, level: 94, heldItem: "focus_sash" },   // Chi-Yu
        { speciesId: 1009, level: 95, heldItem: "choice_scarf" }, // Walking Wake
        { speciesId: 1008, level: 98, heldItem: "choice_specs" }  // Miraidon
      ]
    },
    {
      id: "WC_15",
      seed: 15,
      name: "Lạc Long Quân",
      country: "Việt Nam (Chủ Nhà)",
      flag: "🇻🇳",
      title: "Tổng Tư Lệnh Rồng Việt Nam",
      strategy: "Hội tụ Long Tộc và Biển Đông với Gyarados, Dragonite, Palkia & Rayquaza.",
      quote: "Con Rồng Cháu Tiên đứng trên đất mẹ Việt Nam, mời bạn tung hết bản lĩnh!",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 130,  level: 92, heldItem: "lum_berry" },    // Gyarados
        { speciesId: 149,  level: 94, heldItem: "choice_band" },  // Dragonite
        { speciesId: 448,  level: 94, heldItem: "life_orb" },     // Lucario
        { speciesId: 1018, level: 96, heldItem: "assault_vest" }, // Archaludon
        { speciesId: 484,  level: 98, heldItem: "choice_specs" }, // Palkia
        { speciesId: 384,  level: 99, heldItem: "life_orb" }      // Rayquaza
      ]
    },
    {
      id: "WC_16",
      seed: 16,
      name: "Leonhart Sterling",
      country: "Đương Kim Vô Địch",
      flag: "🏆",
      title: "Nhà Đương Kim Vô Địch Thế Giới",
      strategy: "Đội hình Tối Thượng gần như không có điểm yếu với 6 huyền thoại & chuẩn meta Lv 95-100.",
      quote: "Vượt qua hàng triệu huấn luyện viên mới đứng được trước mặt ta. Cho ta xem tất cả sức mạnh của Việt Nam!",
      aiTier: 5,
      competitiveTier: "world_S",
      team: [
        { speciesId: 987,  level: 95, heldItem: "focus_sash" },   // Flutter Mane
        { speciesId: 1000, level: 96, heldItem: "leftovers" },    // Gholdengo
        { speciesId: 1007, level: 97, heldItem: "choice_band" },  // Koraidon
        { speciesId: 1008, level: 98, heldItem: "choice_scarf" }, // Miraidon
        { speciesId: 888,  level: 99, heldItem: "life_orb" },     // Zacian
        { speciesId: 493,  level: 100, heldItem: "lum_berry" }    // Arceus
      ]
    }
  ];

  // Bảng Vinh Danh Lịch Sử Thế Giới mặc định
  var WORLD_HALL_OF_FAME = [
    { year: 0, seasonName: "Mùa Đông", provinceName: "Hà Nội", winnerName: "Leonhart Sterling", country: "🏆 Đương Kim Vô Địch", aceName: "Arceus", rating: 1850 },
    { year: 0, seasonName: "Mùa Thu",  provinceName: "TP. Hồ Chí Minh", winnerName: "Lạc Long Quân", country: "🇻🇳 Việt Nam", aceName: "Rayquaza", rating: 1790 }
  ];

  // Danh sách tên NPC địa phương tạo đội hình 7 đối thủ trong Bracket 8 người
  var LOCAL_NPC_PREFIXES = [
    "Võ Sĩ", "Đạo Sư", "Học Giả", "Thợ Săn", "Nghệ Nhân", "Kiếm Sĩ", "Thủ Lĩnh Trẻ", "Kỳ Tài"
  ];
  var LOCAL_NPC_NAMES = [
    "Minh Khôi", "Bảo Ngọc", "Quốc Tuấn", "Thảo Vy", "Hoàng Nam", "Gia Hân", "Đức Thịnh",
    "Khánh Linh", "Trọng Nghĩa", "Thanh Trúc", "Anh Khoa", "Phương Anh", "Nhật Hào", "Ngọc Diệp"
  ];

  // Gắn vào PKVN_TOURNAMENTS
  ROOT.CLOCK_CONFIG = CLOCK_CONFIG;
  ROOT.TIER_CONFIG = TIER_CONFIG;
  ROOT.PROVINCE_META_64 = PROVINCE_META_64;
  ROOT.FALLBACK_TYPE_SPECIES = FALLBACK_TYPE_SPECIES;
  ROOT.PROVINCE_TOURNAMENTS = PROVINCE_TOURNAMENTS;
  ROOT.TOURNAMENT_BY_ID = TOURNAMENT_BY_ID;
  ROOT.TOURNAMENTS_BY_PROVINCE = TOURNAMENTS_BY_PROVINCE;
  ROOT.WORLD_HOST_ROTATION = WORLD_HOST_ROTATION;
  ROOT.WORLD_CHAMPIONSHIP = WORLD_CHAMPIONSHIP;
  ROOT.WORLD_OPPONENTS = WORLD_OPPONENTS;
  ROOT.WORLD_CHAMPIONS_16 = WORLD_OPPONENTS;
  ROOT.WORLD_HALL_OF_FAME = WORLD_HALL_OF_FAME;
  ROOT.LOCAL_NPC_PREFIXES = LOCAL_NPC_PREFIXES;
  ROOT.LOCAL_NPC_NAMES = LOCAL_NPC_NAMES;

})(typeof window !== "undefined" ? window : globalThis);
