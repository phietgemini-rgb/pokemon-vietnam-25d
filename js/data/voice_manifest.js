/* Tự động sinh bởi generate_ai_voices.py — Kho giọng lồng tiếng AI 100% */
(function (root) {
  'use strict';
  root.PKVN_VOICE_MANIFEST = {
  "version": "2.0.0",
  "provider": "Gemini 3.8 Flash TTS (vi-VN) + Gemini 2.5 TTS",
  "voices": {
    "female": {
      "warm": "Aoede",
      "energetic": "Zephyr",
      "label": "Nữ AI"
    },
    "male": {
      "warm": "Charon",
      "energetic": "Fenrir",
      "label": "Nam AI"
    },
    "voices38": {
      "gentle_care": {
        "female": "vi-vn-advisor-3",
        "male": "vi-vn-training-2"
      },
      "elder_poetic": {
        "female": "vi-vn-csagent-3",
        "male": "vi-vn-tutor-7"
      },
      "story_warm": {
        "female": "vi-vn-advisor-4",
        "male": "vi-vn-assistant-5"
      },
      "lively_friendly": {
        "female": "vi-vn-advisor-6",
        "male": "vi-vn-advisor-5"
      },
      "epic_authority": {
        "female": "vi-vn-advisor-7",
        "male": "vi-vn-advisor-2"
      },
      "esports_hype": {
        "female": "vi-vn-tutor-1",
        "male": "vi-vn-training-6"
      }
    }
  },
  "totalCues": 75,
  "expressiveCues": 36,
  "readyFemale": 75,
  "readyMale": 75,
  "cues": {
    "title_welcome": {
      "id": "title_welcome",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": false,
      "context": "title",
      "text": "Chào mừng bạn đến với Pokémon Việt Nam hai phẩy năm đê! Hành trình sáu mươi bốn tỉnh thành và Giải Vô Địch Thế Giới đang chờ đón bạn.",
      "durationF": 9.27,
      "durationM": 9.08,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/title_welcome.mp3?v=38",
        "male": "assets/voices/male/title_welcome.mp3?v=38"
      },
      "role": "story_warm",
      "voiceF": "vi-vn-advisor-4",
      "voiceM": "vi-vn-assistant-5"
    },
    "intro_elder": {
      "id": "intro_elder",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": false,
      "context": "intro",
      "text": "Chào nhà huấn luyện trẻ! Hành trình khám phá sáu mươi bốn tỉnh thành chữ ét của cháu bắt đầu từ hôm nay. Hãy bước ra ngoài, kết bạn cùng Pokémon và biến giấc mơ vô địch thành hiện thực nhé!",
      "durationF": 19.87,
      "durationM": 15.64,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/intro_elder.mp3?v=38",
        "male": "assets/voices/male/intro_elder.mp3?v=38"
      },
      "role": "elder_poetic",
      "voiceF": "vi-vn-csagent-3",
      "voiceM": "vi-vn-tutor-7"
    },
    "welcome_back": {
      "id": "welcome_back",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": false,
      "context": "welcome",
      "text": "Chào mừng Huấn Luyện Viên đã trở lại! Dải đất chữ ét vẫn đang chờ dấu chân khám phá của bạn.",
      "durationF": 5.26,
      "durationM": 6.1,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/welcome_back.mp3",
        "male": "assets/voices/male/welcome_back.mp3"
      }
    },
    "save_ok": {
      "id": "save_ok",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": false,
      "context": "system",
      "text": "Tiến trình hành trình của bạn đã được lưu giữ an toàn.",
      "durationF": 3.9,
      "durationM": 3.5,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/save_ok.mp3",
        "male": "assets/voices/male/save_ok.mp3"
      }
    },
    "rest_day": {
      "id": "rest_day",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": false,
      "context": "rest",
      "text": "Cả đội đã nghỉ ngơi nạp lại năng lượng, sẵn sàng cho chặng đường phía trước.",
      "durationF": 4.56,
      "durationM": 5.97,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/rest_day.mp3",
        "male": "assets/voices/male/rest_day.mp3"
      }
    },
    "rest_night": {
      "id": "rest_night",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": false,
      "context": "rest",
      "text": "Màn đêm buông xuống yên bình, các bạn Pokémon cùng nghỉ ngơi lấy lại sức lực cho ngày mới.",
      "durationF": 6.23,
      "durationM": 6.72,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/rest_night.mp3",
        "male": "assets/voices/male/rest_night.mp3"
      }
    },
    "warn_fainted": {
      "id": "warn_fainted",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "warn",
      "text": "Chú ý! Cả đội hình của bạn đã kiệt sức. Hãy đến Trung Tâm Pokémon hoặc hồi phục nhanh trước khi chiến đấu nhé!",
      "durationF": 6.43,
      "durationM": 6.75,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/warn_fainted.mp3",
        "male": "assets/voices/male/warn_fainted.mp3"
      }
    },
    "new_title": {
      "id": "new_title",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "title",
      "text": "Xin chúc mừng! Bạn vừa chinh phục một danh hiệu Huấn Luyện Viên mới đầy tự hào!",
      "durationF": 4.46,
      "durationM": 5.27,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/new_title.mp3",
        "male": "assets/voices/male/new_title.mp3"
      }
    },
    "quick_heal": {
      "id": "quick_heal",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": false,
      "context": "heal",
      "text": "Đội hình đã hồi phục sung mãn, tiếp tục tiến bước nào!",
      "durationF": 2.93,
      "durationM": 4.05,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/quick_heal.mp3",
        "male": "assets/voices/male/quick_heal.mp3"
      }
    },
    "pokecenter_greet": {
      "id": "pokecenter_greet",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": false,
      "context": "pokecenter",
      "text": "Chào mừng đến Trung Tâm Pokémon! Hãy để các bạn nhỏ nghỉ ngơi hoàn toàn miễn phí nhé.",
      "durationF": 5.19,
      "durationM": 5.49,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/pokecenter_greet.mp3?v=38",
        "male": "assets/voices/male/pokecenter_greet.mp3?v=38"
      },
      "role": "gentle_care",
      "voiceF": "vi-vn-advisor-3",
      "voiceM": "vi-vn-training-2"
    },
    "pokecenter_healed": {
      "id": "pokecenter_healed",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": false,
      "context": "pokecenter",
      "text": "Các bạn Pokémon đã hoàn toàn khỏe mạnh rồi, chúc bạn lên đường thật nhiều may mắn!",
      "durationF": 4.82,
      "durationM": 4.26,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/pokecenter_healed.mp3?v=38",
        "male": "assets/voices/male/pokecenter_healed.mp3?v=38"
      },
      "role": "gentle_care",
      "voiceF": "vi-vn-advisor-3",
      "voiceM": "vi-vn-training-2"
    },
    "market_greet": {
      "id": "market_greet",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": false,
      "context": "market",
      "text": "Ghé tiệm tạp hóa đi cháu! Bóng thu phục, thuốc hồi phục và đặc sản địa phương ở đây có đủ cả!",
      "durationF": 5.48,
      "durationM": 5.81,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/market_greet.mp3?v=38",
        "male": "assets/voices/male/market_greet.mp3?v=38"
      },
      "role": "lively_friendly",
      "voiceF": "vi-vn-advisor-6",
      "voiceM": "vi-vn-advisor-5"
    },
    "shop_buy": {
      "id": "shop_buy",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": false,
      "context": "market",
      "text": "Cảm ơn cháu đã ủng hộ! Chúc vật phẩm này giúp ích thật nhiều trên hành trình.",
      "durationF": 4.59,
      "durationM": 4.94,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/shop_buy.mp3",
        "male": "assets/voices/male/shop_buy.mp3"
      }
    },
    "arena_open": {
      "id": "arena_open",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "arena",
      "text": "Chào mừng tới đấu trường! Hôm nay đang mở đăng ký giải đấu, hãy bước lên võ đài khẳng định bản lĩnh nào!",
      "durationF": 7.73,
      "durationM": 5.8,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/arena_open.mp3?v=38",
        "male": "assets/voices/male/arena_open.mp3?v=38"
      },
      "role": "epic_authority",
      "voiceF": "vi-vn-advisor-7",
      "voiceM": "vi-vn-advisor-2"
    },
    "arena_closed": {
      "id": "arena_closed",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": false,
      "context": "arena",
      "text": "Hôm nay đấu trường tạm nghỉ chuẩn bị. Hãy xem lịch và quay lại đúng ngày khai mạc giải nhé!",
      "durationF": 5.27,
      "durationM": 5.72,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/arena_closed.mp3",
        "male": "assets/voices/male/arena_closed.mp3"
      }
    },
    "landmark_visit_1": {
      "id": "landmark_visit_1",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": true,
      "context": "landmark",
      "text": "Thật tuyệt vời! Một địa danh lịch sử văn hóa đặc sắc nữa đã được ghi dấu vào hành trình của bạn.",
      "durationF": 6.37,
      "durationM": 5.79,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/landmark_visit_1.mp3",
        "male": "assets/voices/male/landmark_visit_1.mp3"
      }
    },
    "landmark_visit_2": {
      "id": "landmark_visit_2",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": true,
      "context": "landmark",
      "text": "Khung cảnh nơi đây thật hùng vĩ và đậm đà bản sắc quê hương Việt Nam!",
      "durationF": 5.04,
      "durationM": 4.5,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/landmark_visit_2.mp3",
        "male": "assets/voices/male/landmark_visit_2.mp3"
      }
    },
    "landmark_visit_3": {
      "id": "landmark_visit_3",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": true,
      "context": "landmark",
      "text": "Bạn đã đặt chân tới thắng cảnh nổi tiếng, cảm nhận nhịp thở văn hóa nghìn năm trên mảnh đất này.",
      "durationF": 6.33,
      "durationM": 6.24,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/landmark_visit_3.mp3",
        "male": "assets/voices/male/landmark_visit_3.mp3"
      }
    },
    "guardian_intro_1": {
      "id": "guardian_intro_1",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "guardian",
      "text": "Ngươi đã đi được tới tận đây, hãy cho ta thấy bản lĩnh thật sự của đội hình ngươi!",
      "durationF": 5.4,
      "durationM": 5.64,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/guardian_intro_1.mp3?v=38",
        "male": "assets/voices/male/guardian_intro_1.mp3?v=38"
      },
      "role": "epic_authority",
      "voiceF": "vi-vn-advisor-7",
      "voiceM": "vi-vn-advisor-2"
    },
    "guardian_intro_2": {
      "id": "guardian_intro_2",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "guardian",
      "text": "Chào mừng kẻ thách thức! Muốn giành Ấn Chương của vùng đất này, hãy vượt qua ta trước đã!",
      "durationF": 5.69,
      "durationM": 5.89,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/guardian_intro_2.mp3?v=38",
        "male": "assets/voices/male/guardian_intro_2.mp3?v=38"
      },
      "role": "epic_authority",
      "voiceF": "vi-vn-advisor-7",
      "voiceM": "vi-vn-advisor-2"
    },
    "guardian_rematch": {
      "id": "guardian_rematch",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "guardian",
      "text": "Nhà chinh phục của vùng đất này đã trở lại! Sẵn sàng cho một trận tái đấu nảy lửa chưa?",
      "durationF": 5.62,
      "durationM": 5.06,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/guardian_rematch.mp3?v=38",
        "male": "assets/voices/male/guardian_rematch.mp3?v=38"
      },
      "role": "epic_authority",
      "voiceF": "vi-vn-advisor-7",
      "voiceM": "vi-vn-advisor-2"
    },
    "npc_greet_1": {
      "id": "npc_greet_1",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": true,
      "context": "npc",
      "text": "Chào cháu! Rất vui được gặp nhà huấn luyện trẻ ghé thăm quê hương mình.",
      "durationF": 4.68,
      "durationM": 4.38,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/npc_greet_1.mp3",
        "male": "assets/voices/male/npc_greet_1.mp3"
      }
    },
    "npc_greet_2": {
      "id": "npc_greet_2",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": true,
      "context": "npc",
      "text": "Hôm nay trời đẹp quá, chúc cháu có một chuyến phiêu lưu thật nhiều kỷ niệm đáng nhớ nhé!",
      "durationF": 5.63,
      "durationM": 5.92,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/npc_greet_2.mp3",
        "male": "assets/voices/male/npc_greet_2.mp3"
      }
    },
    "npc_quest_offer": {
      "id": "npc_quest_offer",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": true,
      "context": "npc",
      "text": "Cháu ơi, vùng đất này đang có một nhiệm vụ quan trọng rất cần sự giúp sức của cháu đấy!",
      "durationF": 5.1,
      "durationM": 6.13,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/npc_quest_offer.mp3",
        "male": "assets/voices/male/npc_quest_offer.mp3"
      }
    },
    "npc_quest_done": {
      "id": "npc_quest_done",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": true,
      "context": "quest",
      "text": "Xuất sắc lắm! Nhiệm vụ đã hoàn thành rồi, hãy nhận lấy phần thưởng xứng đáng nhé!",
      "durationF": 4.4,
      "durationM": 5.26,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/npc_quest_done.mp3",
        "male": "assets/voices/male/npc_quest_done.mp3"
      }
    },
    "npc_duel_challenge": {
      "id": "npc_duel_challenge",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": true,
      "context": "npc",
      "text": "Khoan đã! Hai nhà huấn luyện chạm mặt nhau thì phải so tài một trận ra trò chứ!",
      "durationF": 4.22,
      "durationM": 5.5,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/npc_duel_challenge.mp3",
        "male": "assets/voices/male/npc_duel_challenge.mp3"
      }
    },
    "world_invite": {
      "id": "world_invite",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "world",
      "text": "Chào mừng Đại Sư! Cánh cổng Giải Vô Địch Pokémon Thế Giới tại Việt Nam đã rộng mở chào đón bạn!",
      "durationF": 7.5,
      "durationM": 8.77,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/world_invite.mp3?v=38",
        "male": "assets/voices/male/world_invite.mp3?v=38"
      },
      "role": "epic_authority",
      "voiceF": "vi-vn-advisor-7",
      "voiceM": "vi-vn-advisor-2"
    },
    "map_open": {
      "id": "map_open",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": false,
      "context": "map",
      "text": "Bản đồ chữ ét sáu mươi bốn tỉnh thành đang rộng mở, điểm đến tiếp theo của bạn là đâu?",
      "durationF": 5.47,
      "durationM": 5.16,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/map_open.mp3",
        "male": "assets/voices/male/map_open.mp3"
      }
    },
    "travel_plane": {
      "id": "travel_plane",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": false,
      "context": "travel",
      "text": "Cất cánh vút bay trên bầu trời Việt Nam, hướng thẳng tới vùng đất mới!",
      "durationF": 4.12,
      "durationM": 4.98,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/travel_plane.mp3",
        "male": "assets/voices/male/travel_plane.mp3"
      }
    },
    "travel_train": {
      "id": "travel_train",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": false,
      "context": "travel",
      "text": "Chuyến tàu Thống Nhất lăn bánh đưa bạn băng qua những miền đất tuyệt đẹp của Tổ quốc.",
      "durationF": 5.61,
      "durationM": 5.72,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/travel_train.mp3",
        "male": "assets/voices/male/travel_train.mp3"
      }
    },
    "travel_road": {
      "id": "travel_road",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": true,
      "context": "travel",
      "text": "Lên đường thẳng tiến sang tỉnh kế tiếp, muôn vàn điều bất ngờ đang chờ phía trước!",
      "durationF": 5.1,
      "durationM": 5.38,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/travel_road.mp3",
        "male": "assets/voices/male/travel_road.mp3"
      }
    },
    "region_dong_bang_song_hong": {
      "id": "region_dong_bang_song_hong",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": false,
      "context": "region",
      "text": "Chào mừng tới Đồng bằng Sông Hồng — cái nôi văn hiến nghìn năm rực rỡ hào khí Thăng Long!",
      "durationF": 6.87,
      "durationM": 6.94,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/region_dong_bang_song_hong.mp3?v=38",
        "male": "assets/voices/male/region_dong_bang_song_hong.mp3?v=38"
      },
      "role": "elder_poetic",
      "voiceF": "vi-vn-csagent-3",
      "voiceM": "vi-vn-tutor-7"
    },
    "region_dong_bac_bo": {
      "id": "region_dong_bac_bo",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": false,
      "context": "region",
      "text": "Đặt chân tới Đông Bắc Bộ — non nước hữu tình giữa núi đá vôi trùng điệp và vịnh biển kỳ vĩ!",
      "durationF": 7.91,
      "durationM": 7.67,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/region_dong_bac_bo.mp3?v=38",
        "male": "assets/voices/male/region_dong_bac_bo.mp3?v=38"
      },
      "role": "elder_poetic",
      "voiceF": "vi-vn-csagent-3",
      "voiceM": "vi-vn-tutor-7"
    },
    "region_tay_bac_bo": {
      "id": "region_tay_bac_bo",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": false,
      "context": "region",
      "text": "Chào mừng đến với Tây Bắc Bộ — hùng vĩ mây ngàn và những thửa ruộng bậc thang vàng óng!",
      "durationF": 7.86,
      "durationM": 7.6,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/region_tay_bac_bo.mp3?v=38",
        "male": "assets/voices/male/region_tay_bac_bo.mp3?v=38"
      },
      "role": "story_warm",
      "voiceF": "vi-vn-advisor-4",
      "voiceM": "vi-vn-assistant-5"
    },
    "region_bac_trung_bo": {
      "id": "region_bac_trung_bo",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": false,
      "context": "region",
      "text": "Đặt chân lên mảnh đất Bắc Trung Bộ — nơi hội tụ di sản cố đô và những hang động kỳ quan thế giới!",
      "durationF": 8.33,
      "durationM": 9.73,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/region_bac_trung_bo.mp3?v=38",
        "male": "assets/voices/male/region_bac_trung_bo.mp3?v=38"
      },
      "role": "elder_poetic",
      "voiceF": "vi-vn-csagent-3",
      "voiceM": "vi-vn-tutor-7"
    },
    "region_nam_trung_bo": {
      "id": "region_nam_trung_bo",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": false,
      "context": "region",
      "text": "Chào mừng tới Nam Trung Bộ — nắng vàng rực rỡ, cát trắng mịn màng và gió biển lồng lộng!",
      "durationF": 5.83,
      "durationM": 6.89,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/region_nam_trung_bo.mp3?v=38",
        "male": "assets/voices/male/region_nam_trung_bo.mp3?v=38"
      },
      "role": "lively_friendly",
      "voiceF": "vi-vn-advisor-6",
      "voiceM": "vi-vn-advisor-5"
    },
    "region_tay_nguyen": {
      "id": "region_tay_nguyen",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "region",
      "text": "Chào mừng lên đại ngàn Tây Nguyên — tiếng cồng chiêng vang vọng giữa rừng thông đất đỏ bazan!",
      "durationF": 8.46,
      "durationM": 9.56,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/region_tay_nguyen.mp3?v=38",
        "male": "assets/voices/male/region_tay_nguyen.mp3?v=38"
      },
      "role": "epic_authority",
      "voiceF": "vi-vn-advisor-7",
      "voiceM": "vi-vn-advisor-2"
    },
    "region_dong_nam_bo": {
      "id": "region_dong_nam_bo",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": false,
      "context": "region",
      "text": "Chào mừng tới Đông Nam Bộ — vùng đất năng động, sôi nổi và rực sáng khát vọng vươn xa!",
      "durationF": 5.43,
      "durationM": 4.85,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/region_dong_nam_bo.mp3?v=38",
        "male": "assets/voices/male/region_dong_nam_bo.mp3?v=38"
      },
      "role": "lively_friendly",
      "voiceF": "vi-vn-advisor-6",
      "voiceM": "vi-vn-advisor-5"
    },
    "region_dong_bang_song_cuu_long": {
      "id": "region_dong_bang_song_cuu_long",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": false,
      "context": "region",
      "text": "Chào mừng về miền Tây sông nước Cửu Long — miệt vườn trù phú, chợ nổi rộn ràng nghĩa tình!",
      "durationF": 6.64,
      "durationM": 6.72,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/region_dong_bang_song_cuu_long.mp3?v=38",
        "male": "assets/voices/male/region_dong_bang_song_cuu_long.mp3?v=38"
      },
      "role": "lively_friendly",
      "voiceF": "vi-vn-advisor-6",
      "voiceM": "vi-vn-advisor-5"
    },
    "battle_wild_start_1": {
      "id": "battle_wild_start_1",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": true,
      "context": "battle",
      "text": "Chú ý! Một Pokémon hoang dã vừa nhảy ra từ bụi cỏ cao!",
      "durationF": 3.31,
      "durationM": 4.15,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/battle_wild_start_1.mp3",
        "male": "assets/voices/male/battle_wild_start_1.mp3"
      }
    },
    "battle_wild_start_2": {
      "id": "battle_wild_start_2",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": true,
      "context": "battle",
      "text": "Chạm trán bất ngờ! Hãy chuẩn bị đội hình sẵn sàng nghênh chiến!",
      "durationF": 3.07,
      "durationM": 3.71,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/battle_wild_start_2.mp3",
        "male": "assets/voices/male/battle_wild_start_2.mp3"
      }
    },
    "battle_wild_shiny": {
      "id": "battle_wild_shiny",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": false,
      "context": "battle",
      "text": "Không thể tin nổi! Một Pokémon lấp lánh cực hiếm vừa xuất hiện trước mắt bạn!",
      "durationF": 6.2,
      "durationM": 5.8,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_wild_shiny.mp3?v=38",
        "male": "assets/voices/male/battle_wild_shiny.mp3?v=38"
      },
      "role": "esports_hype",
      "voiceF": "vi-vn-tutor-1",
      "voiceM": "vi-vn-training-6"
    },
    "battle_wild_legend": {
      "id": "battle_wild_legend",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "battle",
      "text": "Khí thế áp đảo trời đất! Một Pokémon Huyền Thoại đang hiện diện ngay trước mắt bạn!",
      "durationF": 7.59,
      "durationM": 8.55,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_wild_legend.mp3?v=38",
        "male": "assets/voices/male/battle_wild_legend.mp3?v=38"
      },
      "role": "epic_authority",
      "voiceF": "vi-vn-advisor-7",
      "voiceM": "vi-vn-advisor-2"
    },
    "battle_trainer_start_1": {
      "id": "battle_trainer_start_1",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": true,
      "context": "battle",
      "text": "Trận đấu giữa hai Huấn Luyện Viên chính thức bắt đầu!",
      "durationF": 2.68,
      "durationM": 3.06,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/battle_trainer_start_1.mp3",
        "male": "assets/voices/male/battle_trainer_start_1.mp3"
      }
    },
    "battle_trainer_start_2": {
      "id": "battle_trainer_start_2",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": true,
      "context": "battle",
      "text": "Cả hai bên đã sẵn sàng, hãy cống hiến một màn so tài thật mãn nhãn!",
      "durationF": 4.26,
      "durationM": 4.78,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/battle_trainer_start_2.mp3",
        "male": "assets/voices/male/battle_trainer_start_2.mp3"
      }
    },
    "battle_guardian_start": {
      "id": "battle_guardian_start",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "battle",
      "text": "Trận chiến tranh Ấn Chương Tỉnh với Thủ Lĩnh chính thức khai màn! Khí thế bùng nổ!",
      "durationF": 4.72,
      "durationM": 4.34,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_guardian_start.mp3?v=38",
        "male": "assets/voices/male/battle_guardian_start.mp3?v=38"
      },
      "role": "esports_hype",
      "voiceF": "vi-vn-tutor-1",
      "voiceM": "vi-vn-training-6"
    },
    "battle_tour_start": {
      "id": "battle_tour_start",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "battle",
      "text": "Khán đài đang vỡ òa! Trận đấu thuộc Giải Đấu Tỉnh chính thức khởi tranh!",
      "durationF": 4.31,
      "durationM": 4.25,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_tour_start.mp3?v=38",
        "male": "assets/voices/male/battle_tour_start.mp3?v=38"
      },
      "role": "esports_hype",
      "voiceF": "vi-vn-tutor-1",
      "voiceM": "vi-vn-training-6"
    },
    "battle_world_start": {
      "id": "battle_world_start",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "battle",
      "text": "Chào mừng tới Đại Sân Vận Động Quốc Tế! Trận cầu đỉnh cao Giải Vô Địch Thế Giới chính thức bắt đầu!",
      "durationF": 8.51,
      "durationM": 9.47,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_world_start.mp3?v=38",
        "male": "assets/voices/male/battle_world_start.mp3?v=38"
      },
      "role": "esports_hype",
      "voiceF": "vi-vn-tutor-1",
      "voiceM": "vi-vn-training-6"
    },
    "battle_super_1": {
      "id": "battle_super_1",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": true,
      "context": "commentary",
      "text": "Một đòn đánh siêu hiệu quả! Khắc chế hoàn hảo đối thủ!",
      "durationF": 2.97,
      "durationM": 2.86,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_super_1.mp3?v=38",
        "male": "assets/voices/male/battle_super_1.mp3?v=38"
      },
      "role": "esports_hype",
      "voiceF": "vi-vn-tutor-1",
      "voiceM": "vi-vn-training-6"
    },
    "battle_super_2": {
      "id": "battle_super_2",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": true,
      "context": "commentary",
      "text": "Quá uy lực! Chiêu thức vừa giáng trúng điểm yếu chí tử!",
      "durationF": 3.41,
      "durationM": 2.92,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_super_2.mp3?v=38",
        "male": "assets/voices/male/battle_super_2.mp3?v=38"
      },
      "role": "esports_hype",
      "voiceF": "vi-vn-tutor-1",
      "voiceM": "vi-vn-training-6"
    },
    "battle_crit_1": {
      "id": "battle_crit_1",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": true,
      "context": "commentary",
      "text": "Đòn đánh chí mạng! Một pha ra chiêu quá xuất sắc!",
      "durationF": 3.04,
      "durationM": 2.4,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_crit_1.mp3?v=38",
        "male": "assets/voices/male/battle_crit_1.mp3?v=38"
      },
      "role": "esports_hype",
      "voiceF": "vi-vn-tutor-1",
      "voiceM": "vi-vn-training-6"
    },
    "battle_crit_2": {
      "id": "battle_crit_2",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": true,
      "context": "commentary",
      "text": "Tuyệt đỉnh! Cú đánh trúng huyệt làm rung chuyển cả đấu trường!",
      "durationF": 3.55,
      "durationM": 3.59,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_crit_2.mp3?v=38",
        "male": "assets/voices/male/battle_crit_2.mp3?v=38"
      },
      "role": "esports_hype",
      "voiceF": "vi-vn-tutor-1",
      "voiceM": "vi-vn-training-6"
    },
    "battle_weak": {
      "id": "battle_weak",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": true,
      "context": "commentary",
      "text": "Chiêu thức này có vẻ ít hiệu quả, hãy cân nhắc đổi chiến thuật nhé!",
      "durationF": 4.31,
      "durationM": 3.75,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/battle_weak.mp3",
        "male": "assets/voices/male/battle_weak.mp3"
      }
    },
    "battle_immune": {
      "id": "battle_immune",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": true,
      "context": "commentary",
      "text": "Đòn đánh hoàn toàn vô hiệu trước hệ của đối thủ!",
      "durationF": 3.48,
      "durationM": 3.34,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/battle_immune.mp3",
        "male": "assets/voices/male/battle_immune.mp3"
      }
    },
    "battle_ball_throw": {
      "id": "battle_ball_throw",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": true,
      "context": "battle",
      "text": "Ném bóng thu phục! Liệu có bắt thành công không đây?",
      "durationF": 5.06,
      "durationM": 3.22,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_ball_throw.mp3?v=38",
        "male": "assets/voices/male/battle_ball_throw.mp3?v=38"
      },
      "role": "esports_hype",
      "voiceF": "vi-vn-tutor-1",
      "voiceM": "vi-vn-training-6"
    },
    "battle_caught_1": {
      "id": "battle_caught_1",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": false,
      "context": "battle",
      "text": "Tuyệt vời! Bạn đã thu phục thành công người bạn Pokémon mới!",
      "durationF": 3.51,
      "durationM": 3.41,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_caught_1.mp3?v=38",
        "male": "assets/voices/male/battle_caught_1.mp3?v=38"
      },
      "role": "lively_friendly",
      "voiceF": "vi-vn-advisor-6",
      "voiceM": "vi-vn-advisor-5"
    },
    "battle_caught_new_dex": {
      "id": "battle_caught_new_dex",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": false,
      "context": "battle",
      "text": "Chúc mừng! Một loài mới tinh vừa được ghi tên vào cuốn Pokédex Quốc Gia!",
      "durationF": 4.68,
      "durationM": 5.05,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/battle_caught_new_dex.mp3",
        "male": "assets/voices/male/battle_caught_new_dex.mp3"
      }
    },
    "battle_catch_fail": {
      "id": "battle_catch_fail",
      "defaultGender": "male",
      "persona": "warm",
      "alternate": true,
      "context": "commentary",
      "text": "Ôi tiếc quá, nó vừa thoát ra khỏi bóng! Thử làm yếu đối thủ thêm chút nữa xem sao.",
      "durationF": 9.03,
      "durationM": 9.06,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/battle_catch_fail.mp3?v=38",
        "male": "assets/voices/male/battle_catch_fail.mp3?v=38"
      },
      "role": "gentle_care",
      "voiceF": "vi-vn-advisor-3",
      "voiceM": "vi-vn-training-2"
    },
    "battle_enemy_faint": {
      "id": "battle_enemy_faint",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": true,
      "context": "commentary",
      "text": "Đối thủ đã gục ngã! Lợi thế hoàn toàn nghiêng về phía bạn!",
      "durationF": 3.93,
      "durationM": 4.58,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/battle_enemy_faint.mp3",
        "male": "assets/voices/male/battle_enemy_faint.mp3"
      }
    },
    "battle_player_faint": {
      "id": "battle_player_faint",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": true,
      "context": "commentary",
      "text": "Pokémon của bạn đã kiệt sức, hãy cử đồng đội kế tiếp ra sân ngay!",
      "durationF": 4.33,
      "durationM": 3.63,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/battle_player_faint.mp3",
        "male": "assets/voices/male/battle_player_faint.mp3"
      }
    },
    "battle_levelup": {
      "id": "battle_levelup",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": true,
      "context": "battle",
      "text": "Thật ấn tượng! Pokémon của bạn vừa tăng cấp mạnh mẽ hơn!",
      "durationF": 4.23,
      "durationM": 4.46,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/battle_levelup.mp3",
        "male": "assets/voices/male/battle_levelup.mp3"
      }
    },
    "evo_ready": {
      "id": "evo_ready",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": false,
      "context": "evolution",
      "text": "Ánh sáng kỳ diệu bừng lên! Pokémon của bạn đã sẵn sàng tiến hóa!",
      "durationF": 6.19,
      "durationM": 5.16,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/evo_ready.mp3?v=38",
        "male": "assets/voices/male/evo_ready.mp3?v=38"
      },
      "role": "story_warm",
      "voiceF": "vi-vn-advisor-4",
      "voiceM": "vi-vn-assistant-5"
    },
    "evo_done": {
      "id": "evo_done",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "evolution",
      "text": "Chúc mừng! Cuộc tiến hóa đã thành công rực rỡ, sức mạnh bứt phá vượt bậc!",
      "durationF": 5.85,
      "durationM": 5.0,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/evo_done.mp3?v=38",
        "male": "assets/voices/male/evo_done.mp3?v=38"
      },
      "role": "epic_authority",
      "voiceF": "vi-vn-advisor-7",
      "voiceM": "vi-vn-advisor-2"
    },
    "quest_complete_1": {
      "id": "quest_complete_1",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": true,
      "context": "quest",
      "text": "Xin chúc mừng! Bạn đã hoàn thành xuất sắc một nhiệm vụ văn hóa!",
      "durationF": 3.93,
      "durationM": 4.37,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/quest_complete_1.mp3",
        "male": "assets/voices/male/quest_complete_1.mp3"
      }
    },
    "quest_complete_2": {
      "id": "quest_complete_2",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": true,
      "context": "quest",
      "text": "Nhiệm vụ hoàn tất! Đừng quên mở Sổ Nhiệm Vụ để nhận phần thưởng xứng đáng nhé!",
      "durationF": 5.19,
      "durationM": 5.69,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/quest_complete_2.mp3",
        "male": "assets/voices/male/quest_complete_2.mp3"
      }
    },
    "tour_register": {
      "id": "tour_register",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "tournament",
      "text": "Đăng ký giải đấu thành công! Hãy sẵn sàng bước ra võ đài vinh quang!",
      "durationF": 4.39,
      "durationM": 5.17,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/tour_register.mp3",
        "male": "assets/voices/male/tour_register.mp3"
      }
    },
    "res_win_wild": {
      "id": "res_win_wild",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": true,
      "context": "result",
      "text": "Chiến thắng gọn gàng! Kinh nghiệm chiến đấu của cả đội lại tăng thêm rồi!",
      "durationF": 4.54,
      "durationM": 4.69,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/res_win_wild.mp3",
        "male": "assets/voices/male/res_win_wild.mp3"
      }
    },
    "res_win_trainer": {
      "id": "res_win_trainer",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": true,
      "context": "result",
      "text": "Trận thắng đầy thuyết phục! Bản lĩnh chiến thuật của bạn thật đáng nể!",
      "durationF": 4.3,
      "durationM": 4.24,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/res_win_trainer.mp3",
        "male": "assets/voices/male/res_win_trainer.mp3"
      }
    },
    "res_win_guardian": {
      "id": "res_win_guardian",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "result",
      "text": "Vinh quang rực rỡ! Bạn đã đánh bại Thủ Lĩnh và giành lấy Ấn Chương danh giá của tỉnh!",
      "durationF": 5.99,
      "durationM": 5.95,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/res_win_guardian.mp3?v=38",
        "male": "assets/voices/male/res_win_guardian.mp3?v=38"
      },
      "role": "esports_hype",
      "voiceF": "vi-vn-tutor-1",
      "voiceM": "vi-vn-training-6"
    },
    "res_tour_round_win": {
      "id": "res_tour_round_win",
      "defaultGender": "female",
      "persona": "energetic",
      "alternate": true,
      "context": "result",
      "text": "Thắng lợi ấn tượng! Bạn hiên ngang bước tiếp vào vòng trong của giải đấu!",
      "durationF": 4.98,
      "durationM": 3.71,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/res_tour_round_win.mp3",
        "male": "assets/voices/male/res_tour_round_win.mp3"
      }
    },
    "res_tour_champion": {
      "id": "res_tour_champion",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "result",
      "text": "Quá ngoạn mục! Bạn đã đăng quang Ngôi Vô Địch của giải đấu lần này!",
      "durationF": 4.38,
      "durationM": 3.54,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/res_tour_champion.mp3",
        "male": "assets/voices/male/res_tour_champion.mp3"
      }
    },
    "res_world_champion": {
      "id": "res_world_champion",
      "defaultGender": "male",
      "persona": "energetic",
      "alternate": false,
      "context": "result",
      "text": "Lịch sử đã gọi tên bạn! Tân Nhà Vô Địch Pokémon Thế Giới ngay trên quê hương Việt Nam!",
      "durationF": 7.8,
      "durationM": 8.31,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/res_world_champion.mp3?v=38",
        "male": "assets/voices/male/res_world_champion.mp3?v=38"
      },
      "role": "esports_hype",
      "voiceF": "vi-vn-tutor-1",
      "voiceM": "vi-vn-training-6"
    },
    "res_lose": {
      "id": "res_lose",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": false,
      "context": "result",
      "text": "Đừng nản lòng nhé! Hãy hồi phục lại đội hình, rèn luyện thêm và trở lại mạnh mẽ hơn!",
      "durationF": 8.55,
      "durationM": 7.73,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/res_lose.mp3?v=38",
        "male": "assets/voices/male/res_lose.mp3?v=38"
      },
      "role": "gentle_care",
      "voiceF": "vi-vn-advisor-3",
      "voiceM": "vi-vn-training-2"
    },
    "res_fled": {
      "id": "res_fled",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": true,
      "context": "result",
      "text": "Bạn đã rút lui an toàn khỏi cuộc chạm trán.",
      "durationF": 3.06,
      "durationM": 3.02,
      "expressive": false,
      "files": {
        "female": "assets/voices/female/res_fled.mp3",
        "male": "assets/voices/male/res_fled.mp3"
      }
    },
    "sample_voice": {
      "id": "sample_voice",
      "defaultGender": "female",
      "persona": "warm",
      "alternate": true,
      "context": "sample",
      "text": "Xin chào Huấn Luyện Viên! Đây là giọng lồng tiếng trí tuệ nhân tạo đồng hành cùng bạn trên hành trình khám phá sáu mươi bốn tỉnh thành Việt Nam.",
      "durationF": 7.98,
      "durationM": 8.05,
      "expressive": true,
      "files": {
        "female": "assets/voices/female/sample_voice.mp3?v=38",
        "male": "assets/voices/male/sample_voice.mp3?v=38"
      },
      "role": "story_warm",
      "voiceF": "vi-vn-advisor-4",
      "voiceM": "vi-vn-assistant-5"
    }
  }
};
})(typeof window !== 'undefined' ? window : globalThis);
