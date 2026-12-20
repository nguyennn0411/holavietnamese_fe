/**
 * Thông tin tóm tắt của khóa học thử cho trang chủ và thẻ khóa học (nhẹ, không kèm nội dung bài).
 * Phải khớp với trialCoursesFull.json; qa/guest-trial-courses.test.mjs kiểm tra điều này.
 */
export const TRIAL_COURSE_SUMMARIES = [
  {
    "id": "hoc-thu-1",
    "code": "HOC-THU-1",
    "slug": "hoc-thu-1",
    "level": "A1",
    "title": "First steps in Vietnamese: letters and tones",
    "titleVi": "Làm quen tiếng Việt: chữ cái và thanh điệu",
    "description": "Meet the Vietnamese alphabet, hear the 6 tones and say your first food and drink words.",
    "descriptionVi": "Làm quen bảng chữ cái, nghe 6 thanh điệu và nói những từ đầu tiên về đồ ăn, thức uống.",
    "estimatedMinutes": 30,
    "learningOutcomes": "Nhận ra 7 chữ cái đặc biệt. Phân biệt 6 thanh điệu. Gọi món bằng một câu ngắn / Spot the 7 special letters. Tell the 6 tones apart. Order food with one short sentence",
    "coverImage": "/design/hero/vietnam-pho-banner.jpg",
    "badgeVi": "Khóa học thử #1 · Chữ và âm",
    "badgeEn": "Trial Course #1 · Letters & sounds",
    "difficultyVi": "Rất dễ · Bắt đầu từ số 0",
    "difficultyEn": "Very easy · Start from zero",
    "highlightVi": "3 bài ngắn: bảng chữ cái, 6 thanh điệu và những từ tiếng Việt đầu tiên.",
    "highlightEn": "3 short lessons: the alphabet, the 6 tones and your first Vietnamese words.",
    "totalLessons": 3,
    "moduleCount": 1,
    "quizCount": 3,
    "questionCount": 12,
    "vocabCount": 19,
    "totalActivities": 9,
    "firstLessonSlug": "hoc-thu-1-bang-chu-cai",
    "previewLessons": [
      {
        "slug": "hoc-thu-1-bang-chu-cai",
        "lessonOrder": 1,
        "titleVi": "Bảng chữ cái tiếng Việt",
        "title": "The Vietnamese alphabet",
        "estimatedMinutes": 10
      },
      {
        "slug": "hoc-thu-1-sau-thanh-dieu",
        "lessonOrder": 2,
        "titleVi": "Sáu thanh điệu",
        "title": "The 6 tones",
        "estimatedMinutes": 10
      },
      {
        "slug": "hoc-thu-1-tu-dau-tien",
        "lessonOrder": 3,
        "titleVi": "Từ đầu tiên: đồ ăn, thức uống",
        "title": "Your first words: food and drinks",
        "estimatedMinutes": 10
      }
    ]
  },
  {
    "id": "hoc-thu-2",
    "code": "HOC-THU-2",
    "slug": "hoc-thu-2",
    "level": "A1",
    "title": "Say hello and introduce yourself",
    "titleVi": "Chào hỏi và giới thiệu bản thân",
    "description": "Learn two short everyday conversations: greeting a friend and saying your name.",
    "descriptionVi": "Học hai đoạn hội thoại ngắn hằng ngày: chào một người bạn và nói tên của mình.",
    "estimatedMinutes": 20,
    "learningOutcomes": "Chào hỏi và tạm biệt. Hỏi và nói tên. Nói bạn là người nước nào / Say hello and goodbye. Ask for and give a name. Say where you are from",
    "coverImage": "/design/hero/hero_real_cafe_study.jpg",
    "badgeVi": "Khóa học thử #2 · Giao tiếp",
    "badgeEn": "Trial Course #2 · Conversation",
    "difficultyVi": "Rất dễ · Câu ngắn",
    "difficultyEn": "Very easy · Short sentences",
    "highlightVi": "2 bài ngắn: chào hỏi bạn bè và nói tên, quốc tịch của bạn.",
    "highlightEn": "2 short lessons: greet a friend, then share your name and nationality.",
    "totalLessons": 2,
    "moduleCount": 1,
    "quizCount": 2,
    "questionCount": 8,
    "vocabCount": 12,
    "totalActivities": 6,
    "firstLessonSlug": "hoc-thu-2-xin-chao",
    "previewLessons": [
      {
        "slug": "hoc-thu-2-xin-chao",
        "lessonOrder": 1,
        "titleVi": "Xin chào!",
        "title": "Hello!",
        "estimatedMinutes": 10
      },
      {
        "slug": "hoc-thu-2-ban-ten-la-gi",
        "lessonOrder": 2,
        "titleVi": "Bạn tên là gì?",
        "title": "What's your name?",
        "estimatedMinutes": 10
      }
    ]
  }
];

export default TRIAL_COURSE_SUMMARIES;
