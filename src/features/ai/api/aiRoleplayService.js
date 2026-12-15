// AI Roleplay & Scenarios Service (Người 4: /ai-scenarios, /ai-scenarios/:id, /ai-roleplay/:id, /ai-sessions/:id/result)

import { bilingualLabel } from '@/shared/components/common/BilingualText';
import axiosClient from '../../../shared/api/axiosClient.js';
import { detectInputLanguage, getCurrentUserStorageKey } from './aiTutorService.js';

// Cấp độ, chủ đề và kịch bản hội thoại mặc định.
export const SCENARIO_LEVELS = [
  { id: 'all', label: 'Tất cả trình độ', labelVi: 'Tất cả trình độ', labelEn: 'All Levels' },
  { id: 'A1', label: 'A1 - Sơ cấp 1', labelVi: 'A1 - Sơ cấp 1', labelEn: 'A1 - Beginner 1' },
  { id: 'A2', label: 'A2 - Sơ cấp 2', labelVi: 'A2 - Sơ cấp 2', labelEn: 'A2 - Beginner 2' },
  { id: 'B1', label: 'B1 - Trung cấp 1', labelVi: 'B1 - Trung cấp 1', labelEn: 'B1 - Intermediate 1' },
  { id: 'B2', label: 'B2 - Trung cấp 2', labelVi: 'B2 - Trung cấp 2', labelEn: 'B2 - Intermediate 2' },
  { id: 'C1', label: 'C1 - Nâng cao', labelVi: 'C1 - Nâng cao', labelEn: 'C1 - Advanced' },
  { id: 'C2', label: 'C2 - Thành thạo', labelVi: 'C2 - Thành thạo', labelEn: 'C2 - Proficient' },
];

export const SCENARIO_TOPICS = [
  { id: 'all', label: 'Tất cả chủ đề', labelVi: 'Tất cả chủ đề', labelEn: 'All Topics' },
  { id: 'dining', label: '🍜 Ẩm thực & Quán xá', labelVi: '🍜 Ẩm thực & Quán xá', labelEn: '🍜 Dining & Eateries' },
  { id: 'shopping', label: '🛍️ Mua sắm & Mặc cả', labelVi: '🛍️ Mua sắm & Mặc cả', labelEn: '🛍️ Shopping & Bargaining' },
  { id: 'travel', label: '🛵 Di chuyển & Du lịch', labelVi: '🛵 Di chuyển & Du lịch', labelEn: '🛵 Travel & Transport' },
  { id: 'hospitality', label: '🏨 Khách sạn & Nghỉ dưỡng', labelVi: '🏨 Khách sạn & Nghỉ dưỡng', labelEn: '🏨 Hotel & Lodging' },
  { id: 'social', label: '🏡 Gia đình & Bạn bè', labelVi: '🏡 Gia đình & Bạn bè', labelEn: '🏡 Family & Friends' },
  { id: 'work', label: '💼 Giao tiếp công sở', labelVi: '💼 Giao tiếp công sở', labelEn: '💼 Workplace & Business' },
];

export const SCENARIOS = [
  {
    id: 'goi-mon-pho-ha-noi',
    title: 'Gọi món tại quán Phở gia truyền Hà Nội',
    titleVi: 'Gọi món tại quán Phở gia truyền Hà Nội',
    titleEn: 'Ordering at a Traditional Hanoi Pho Shop',
    level: 'A1',
    levelLabel: 'A1 • Sơ cấp 1',
    levelLabelVi: 'A1 • Sơ cấp 1',
    levelLabelEn: 'A1 • Beginner 1',
    topic: 'dining',
    topicLabel: 'Ẩm thực & Quán xá',
    topicLabelVi: 'Ẩm thực & Quán xá',
    topicLabelEn: 'Dining & Eateries',
    destination: 'Hà Nội',
    destinationVi: 'Hà Nội',
    destinationEn: 'Hanoi',
    difficulty: 'Dễ',
    difficultyVi: 'Dễ',
    difficultyEn: 'Easy',
    duration: '5-10 phút',
    durationVi: '5-10 phút',
    durationEn: '5-10 mins',
    thumbnail: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=80',
    coverImage: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=1200&q=80',
    overview: 'Bạn vừa đặt chân đến phố cổ Hà Nội vào một buổi sáng sớm se lạnh và ghé vào một quán phở bò gia truyền đông đúc trên phố Bát Đàn.',
    overviewVi: 'Bạn vừa đặt chân đến phố cổ Hà Nội vào một buổi sáng sớm se lạnh và ghé vào một quán phở bò gia truyền đông đúc trên phố Bát Đàn.',
    overviewEn: 'You have just arrived in Hanoi Old Quarter on a chilly early morning and walked into a crowded traditional beef pho restaurant on Bat Dan Street.',
    aiRole: {
      name: 'Cô Mai (Chủ quán Phở)',
      nameEn: 'Auntie Mai (Pho Shop Owner)',
      role: 'Chủ quán phở Hà Nội nhanh nhẹn, xưng hô "cô - cháu"',
      roleVi: 'Chủ quán phở Hà Nội nhanh nhẹn, xưng hô "cô - cháu"',
      roleEn: 'Energetic Hanoi pho shop owner, addressing with "Auntie - Niece/Nephew"',
      avatar: '👩‍🍳',
      tone: 'Thân thiện, xởi lởi, giọng Bắc chuẩn Tràng An, phục vụ nhanh nhẹn',
      toneVi: 'Thân thiện, xởi lởi, giọng Bắc chuẩn Tràng An, phục vụ nhanh nhẹn',
      toneEn: 'Friendly, welcoming, authentic Hanoi accent, quick service',
      initialGreeting: 'Chào cháu! Quán cô đang có bàn trống trong góc kìa, vào ngồi đi cháu! Hôm nay cháu muốn ăn phở bò tái, chín, hay nạm gầu nào?',
    },
    learnerRole: {
      role: 'Du khách lần đầu thưởng thức phở truyền thống',
      roleVi: 'Du khách lần đầu thưởng thức phở truyền thống',
      roleEn: 'Tourist tasting traditional pho for the first time',
      context: 'Bạn cần tìm chỗ ngồi, gọi một bát phở bò theo khẩu vị riêng (ít hành, không cay) và gọi thêm đồ uống.',
      contextVi: 'Bạn cần tìm chỗ ngồi, gọi một bát phở bò theo khẩu vị riêng (ít hành, không cay) và gọi thêm đồ uống.',
      contextEn: 'Find a seat, order a bowl of beef pho tailored to your taste (less scallion, not spicy), and order drinks.',
    },
    objectives: [
      { id: 'task-1', label: 'Chào hỏi và xác nhận chỗ ngồi tại quán', labelVi: 'Chào hỏi và xác nhận chỗ ngồi tại quán', labelEn: 'Greet and confirm an available table', completed: false },
      { id: 'task-2', label: 'Gọi một bát phở bò (tái/chín) kèm yêu cầu đặc biệt (ít hành/ớt)', labelVi: 'Gọi một bát phở bò (tái/chín) kèm yêu cầu đặc biệt (ít hành/ớt)', labelEn: 'Order beef pho with special requests (less scallion/chili)', completed: false },
      { id: 'task-3', label: 'Gọi thêm đồ uống (trà đá/sữa đậu nành) và quẩy giòn', labelVi: 'Gọi thêm đồ uống (trà đá/sữa đậu nành) và quẩy giòn', labelEn: 'Order drinks (iced tea/soy milk) and fried dough sticks', completed: false },
      { id: 'task-4', label: 'Hỏi giá tiền và cảm ơn thanh toán', labelVi: 'Hỏi giá tiền và cảm ơn thanh toán', labelEn: 'Ask for the bill and thank the host', completed: false },
    ],
    vocabularyHints: [
      { word: 'Bát phở tái chín', meaning: 'Bowl of pho with rare and well-done beef' },
      { word: 'Cho cháu ít hành thôi ạ', meaning: 'Please give me just a little scallion' },
      { word: 'Một đĩa quẩy giòn', meaning: 'A plate of crispy fried dough sticks' },
      { word: 'Một ly trà đá', meaning: 'An iced green tea' },
      { word: 'Hết bao nhiêu tiền ạ?', meaning: 'How much does it cost in total?' },
    ],
    culturalTip: 'Tại các quán phở truyền thống miền Bắc, quẩy được nhúng trực tiếp vào nước dùng phở để hút trọn vị ngọt béo của xương bò.',
    culturalTipVi: 'Tại các quán phở truyền thống miền Bắc, quẩy được nhúng trực tiếp vào nước dùng phở để hút trọn vị ngọt béo của xương bò.',
    culturalTipEn: 'At traditional Northern pho shops, fried dough sticks (quẩy) are dipped directly into the hot broth to absorb the savory beef marrow flavors.',
  },
  {
    id: 'tra-gia-cho-ben-thanh',
    title: 'Trả giá quà lưu niệm tại Chợ Bến Thành',
    titleVi: 'Trả giá quà lưu niệm tại Chợ Bến Thành',
    titleEn: 'Bargaining for Souvenirs at Ben Thanh Market',
    level: 'A2',
    levelLabel: 'A2 • Sơ cấp 2',
    levelLabelVi: 'A2 • Sơ cấp 2',
    levelLabelEn: 'A2 • Beginner 2',
    topic: 'shopping',
    topicLabel: 'Mua sắm & Mặc cả',
    topicLabelVi: 'Mua sắm & Mặc cả',
    topicLabelEn: 'Shopping & Bargaining',
    destination: 'TP. Hồ Chí Minh',
    destinationVi: 'TP. Hồ Chí Minh',
    destinationEn: 'Ho Chi Minh City',
    difficulty: 'Trung bình',
    difficultyVi: 'Trung bình',
    difficultyEn: 'Medium',
    duration: '8-12 phút',
    durationVi: '8-12 phút',
    durationEn: '8-12 mins',
    thumbnail: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80',
    coverImage: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80',
    overview: 'Bạn ghé thăm chợ Bến Thành ở Sài Gòn để mua quà lưu niệm cho bạn bè: nón lá vẽ tay và cà phê Robusta rang xay thơm lừng.',
    overviewVi: 'Bạn ghé thăm chợ Bến Thành ở Sài Gòn để mua quà lưu niệm cho bạn bè: nón lá vẽ tay và cà phê Robusta rang xay thơm lừng.',
    overviewEn: 'You visit Saigon Ben Thanh Market to buy souvenirs for friends: hand-painted conical hats and fragrant roasted Robusta coffee.',
    aiRole: {
      name: 'Chị Ba Bến Thành',
      nameEn: 'Sister Ba (Ben Thanh Vendor)',
      role: 'Tiểu thương sành sỏi, hoạt ngôn, xưng hô "chị - em"',
      roleVi: 'Tiểu thương sành sỏi, hoạt ngôn, xưng hô "chị - em"',
      roleEn: 'Experienced and articulate vendor, addressing with "Older sister - Younger sibling"',
      avatar: '🧣',
      tone: 'Niềm nở, dẻo miệng, giọng Nam Bộ ngọt ngào nhưng báo giá hơi cao',
      toneVi: 'Niềm nở, dẻo miệng, giọng Nam Bộ ngọt ngào nhưng báo giá hơi cao',
      toneEn: 'Welcoming, persuasive, sweet Southern accent, initially quoting high prices',
      initialGreeting: 'Ủa em trai / em gái, ghé sạp chị Ba coi nón lá với cà phê nè! Hàng xịn thủ công loại một đó cưng, mở hàng cho chị một món lấy hên đi!',
    },
    learnerRole: {
      role: 'Khách du lịch muốn mua quà lưu niệm với giá hợp lý',
      roleVi: 'Khách du lịch muốn mua quà lưu niệm với giá hợp lý',
      roleEn: 'Tourist looking for souvenirs at a reasonable price',
      context: 'Hỏi giá, khen sản phẩm đẹp, nhưng khéo léo thương lượng giảm từ 20-30% hoặc mua combo để được giá tốt.',
      contextVi: 'Hỏi giá, khen sản phẩm đẹp, nhưng khéo léo thương lượng giảm từ 20-30% hoặc mua combo để được giá tốt.',
      contextEn: 'Ask for prices, compliment items, and politely negotiate a 20-30% discount or combo deal.',
    },
    objectives: [
      { id: 'task-1', label: 'Hỏi giá món đồ lưu niệm bằng tiếng Việt', labelVi: 'Hỏi giá món đồ lưu niệm bằng tiếng Việt', labelEn: 'Ask the price of souvenirs in Vietnamese', completed: false },
      { id: 'task-2', label: 'Khen món đồ và đưa ra đề xuất giảm giá lịch sự', labelVi: 'Khen món đồ và đưa ra đề xuất giảm giá lịch sự', labelEn: 'Compliment the item and propose a polite discount', completed: false },
      { id: 'task-3', label: 'Đàm phán mua số lượng 2 món để được bớt thêm', labelVi: 'Đàm phán mua số lượng 2 món để được bớt thêm', labelEn: 'Negotiate buying 2 items for extra savings', completed: false },
      { id: 'task-4', label: 'Chốt giá thân thiện và hoàn tất thanh toán', labelVi: 'Chốt giá thân thiện và hoàn tất thanh toán', labelEn: 'Agree on a friendly price and complete payment', completed: false },
    ],
    vocabularyHints: [
      { word: 'Cái nón này bao nhiêu tiền chị?', meaning: 'How much is this conical hat, sister?' },
      { word: 'Đắt quá, bớt cho em chút đi!', meaning: 'Too expensive, give me a discount please!' },
      { word: 'Nếu em lấy 2 cái thì chị tính bao nhiêu?', meaning: 'If I take 2, how much will you charge?' },
      { word: 'Giá hữu nghị / Giá mở hàng', meaning: 'Friendly price / First-sale good luck price' },
    ],
    culturalTip: 'Ở miền Nam, nụ cười tươi và cách xưng hô thân mật "Chị Ba ơi, bớt em xíu nghen" luôn là vũ khí trả giá hiệu quả nhất!',
    culturalTipVi: 'Ở miền Nam, nụ cười tươi và cách xưng hô thân mật "Chị Ba ơi, bớt em xíu nghen" luôn là vũ khí trả giá hiệu quả nhất!',
    culturalTipEn: 'In the South, a warm smile and affectionate address like "Chị Ba ơi, bớt em xíu nghen" (Sister Ba, give me a little discount please) is the most effective bargaining tactic!',
  },
  {
    id: 'bat-xe-om-cong-nghe',
    title: 'Đón xe ôm công nghệ & Chỉ đường đến điểm hẹn',
    titleVi: 'Đón xe ôm công nghệ & Chỉ đường đến điểm hẹn',
    titleEn: 'Catching a Ride-Hailing Motorbike & Giving Directions',
    level: 'A2',
    levelLabel: 'A2 • Sơ cấp 2',
    levelLabelVi: 'A2 • Sơ cấp 2',
    levelLabelEn: 'A2 • Beginner 2',
    topic: 'travel',
    topicLabel: 'Di chuyển & Du lịch',
    topicLabelVi: 'Di chuyển & Du lịch',
    topicLabelEn: 'Travel & Transport',
    destination: 'Hà Nội / TP.HCM',
    destinationVi: 'Hà Nội / TP.HCM',
    destinationEn: 'Hanoi / HCMC',
    difficulty: 'Dễ - Trung bình',
    difficultyVi: 'Dễ - Trung bình',
    difficultyEn: 'Easy - Medium',
    duration: '6-10 phút',
    durationVi: '6-10 phút',
    durationEn: '6-10 mins',
    thumbnail: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=800&q=80',
    coverImage: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1200&q=80',
    overview: 'Bạn vừa đặt một chuyến xe ôm công nghệ trên app và bác tài xế gọi điện thoại xác nhận điểm đón.',
    overviewVi: 'Bạn vừa đặt một chuyến xe ôm công nghệ trên app và bác tài xế gọi điện thoại xác nhận điểm đón.',
    overviewEn: 'You have just booked a ride-hailing motorbike trip on the app and the driver calls to confirm your pickup spot.',
    aiRole: {
      name: 'Bác Hùng (Tài xế công nghệ)',
      nameEn: 'Uncle Hung (Ride-Hailing Driver)',
      role: 'Tài xế xe ôm nhiều năm kinh nghiệm, nhiệt tình và mến khách',
      roleVi: 'Tài xế xe ôm nhiều năm kinh nghiệm, nhiệt tình và mến khách',
      roleEn: 'Experienced ride-hailing driver, helpful and hospitable',
      avatar: '🛵',
      tone: 'Bình dân, hào sảng, nói chuyện gọn gàng đúng chất tài xế ngoài đời (hay dùng "Oke cháu", "Ờ rồi", "Đợi chú tí nha"); luôn xưng "chú" - gọi "cháu"',
      toneVi: 'Bình dân, hào sảng, nói chuyện gọn gàng đúng chất tài xế ngoài đời (hay dùng "Oke cháu", "Ờ rồi", "Đợi chú tí nha"); luôn xưng "chú" - gọi "cháu"',
      toneEn: 'Down-to-earth, cheerful everyday driver style, consistently addressing with "Uncle (chú) - Niece/Nephew (cháu)"',
      initialGreeting: 'A lô, cháu có phải là người đặt chuyến xe đi Bảo tàng Lịch sử không? Chú đang chạy tới gần rồi, cháu mặc áo màu gì, đứng chỗ nào để chú tấp vào đón?',
      initialGreetingTranslation: 'Hello, are you the one who booked the ride to the History Museum? I am almost there—what color shirt are you wearing and where are you standing so I can pull over?',
      initialGreetingExplanation: 'Bác Hùng gọi điện xác nhận điểm đón theo đúng văn phong tài xế ngoài đời và xưng hô thân mật "chú – cháu". Bạn hãy mô tả màu áo và vị trí đang đứng nhé!',
    },
    learnerRole: {
      role: 'Hành khách đang chờ đón ở cổng địa điểm',
      roleVi: 'Hành khách đang chờ đón ở cổng địa điểm',
      roleEn: 'Passenger waiting at the gate for pickup',
      context: 'Mô tả vị trí đang đứng, nhận diện biển số xe, yêu cầu tài xế chạy cẩn thận và hỏi han giao thông trên đường.',
      contextVi: 'Mô tả vị trí đang đứng, nhận diện biển số xe, yêu cầu tài xế chạy cẩn thận và hỏi han giao thông trên đường.',
      contextEn: 'Describe your location, confirm the license plate, ask for a safe ride, and chat about traffic.',
      pronounGuideVi: 'Hãy xưng "cháu" – gọi "chú" tự nhiên kèm "ạ", "nhé chú" như cách nói chuyện hàng ngày với bác tài lớn tuổi nhé!',
      pronounGuideEn: 'Address the driver as "chú" and refer to yourself as "cháu" naturally with polite everyday particles like "ạ" and "nhé chú"!',
    },
    objectives: [
      { id: 'task-1', label: 'Mô tả vị trí và trang phục nhận diện cho tài xế', labelVi: 'Mô tả vị trí và trang phục nhận diện cho tài xế', labelEn: 'Describe your location and clothing to the driver', completed: false },
      { id: 'task-2', label: 'Xác nhận biển số xe và đội mũ bảo hiểm', labelVi: 'Xác nhận biển số xe và đội mũ bảo hiểm', labelEn: 'Confirm license plate and put on helmet', completed: false },
      { id: 'task-3', label: 'Trò chuyện ngắn về đường xá hoặc thời tiết hôm nay', labelVi: 'Trò chuyện ngắn về đường xá hoặc thời tiết hôm nay', labelEn: 'Short chat about road traffic or weather today', completed: false },
      { id: 'task-4', label: 'Hỏi quét mã QR thanh toán và gửi lời cảm ơn', labelVi: 'Hỏi quét mã QR thanh toán và gửi lời cảm ơn', labelEn: 'Ask to scan QR code for payment and thank the driver', completed: false },
    ],
    vocabularyHints: [
      { word: 'Cháu đang đứng trước cổng', meaning: 'I am standing in front of the gate' },
      { word: 'Biển số xe của chú là 29-B1...', meaning: 'Your license plate is 29-B1...' },
      { word: 'Đoạn này có hay bị kẹt xe không chú?', meaning: 'Does this stretch often get traffic jams, uncle?' },
      { word: 'Cháu quét mã QR chuyển khoản nhé', meaning: 'I will scan the QR code to transfer money' },
    ],
    culturalTip: 'Các bác tài xế xe ôm Việt Nam rất thích trò chuyện vui vẻ về cuộc sống và sẵn sàng chỉ cho bạn các quán ăn địa phương ngon nhất.',
    culturalTipVi: 'Các bác tài xế xe ôm Việt Nam rất thích trò chuyện vui vẻ về cuộc sống và sẵn sàng chỉ cho bạn các quán ăn địa phương ngon nhất.',
    culturalTipEn: 'Vietnamese motorbike drivers love casual chats about life and are delighted to recommend hidden local food gems.',
  },
  {
    id: 'checkin-khach-san-da-nang',
    title: 'Nhận phòng khách sạn & Hỏi dịch vụ tại Đà Nẵng',
    titleVi: 'Nhận phòng khách sạn & Hỏi dịch vụ tại Đà Nẵng',
    titleEn: 'Hotel Check-in & Inquiring Services in Da Nang',
    level: 'B1',
    levelLabel: 'B1 • Trung cấp 1',
    levelLabelVi: 'B1 • Trung cấp 1',
    levelLabelEn: 'B1 • Intermediate 1',
    topic: 'hospitality',
    topicLabel: 'Khách sạn & Nghỉ dưỡng',
    topicLabelVi: 'Khách sạn & Nghỉ dưỡng',
    topicLabelEn: 'Hotel & Lodging',
    destination: 'Đà Nẵng',
    destinationVi: 'Đà Nẵng',
    destinationEn: 'Da Nang',
    difficulty: 'Trung bình',
    difficultyVi: 'Trung bình',
    difficultyEn: 'Medium',
    duration: '8-12 phút',
    durationVi: '8-12 phút',
    durationEn: '8-12 mins',
    thumbnail: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80',
    coverImage: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    overview: 'Bạn vừa đến khách sạn 4 sao ven biển Mỹ Khê Đà Nẵng sau chuyến bay dài và làm thủ tục check-in tại quầy lễ tân.',
    overviewVi: 'Bạn vừa đến khách sạn 4 sao ven biển Mỹ Khê Đà Nẵng sau chuyến bay dài và làm thủ tục check-in tại quầy lễ tân.',
    overviewEn: 'You have just arrived at a 4-star hotel along My Khe beach in Da Nang after a long flight and are checking in at reception.',
    aiRole: {
      name: 'Lễ tân Như Ý',
      nameEn: 'Receptionist Nhu Y',
      role: 'Nhân viên lễ tân khách sạn Đà Nẵng chuyên nghiệp, chu đáo',
      roleVi: 'Nhân viên lễ tân khách sạn Đà Nẵng chuyên nghiệp, chu đáo',
      roleEn: 'Professional and attentive Da Nang hotel receptionist',
      avatar: '🛎️',
      tone: 'Lịch thiệp, chuẩn mực dịch vụ, giọng miền Trung nhẹ nhàng dễ thương',
      toneVi: 'Lịch thiệp, chuẩn mực dịch vụ, giọng miền Trung nhẹ nhàng dễ thương',
      toneEn: 'Polite, professional service standards, gentle Central Vietnamese accent',
      initialGreeting: 'Dạ em chào quý khách! Chào mừng anh/chị đã đến với Danang Sun Beach Hotel. Em có thể hỗ trợ anh/chị nhận phòng hoặc ký gửi hành lý ạ?',
    },
    learnerRole: {
      role: 'Khách du lịch đã đặt phòng trực tuyến',
      roleVi: 'Khách du lịch đã đặt phòng trực tuyến',
      roleEn: 'Tourist who has booked a room online',
      context: 'Cung cấp mã đặt phòng, đề xuất đổi sang phòng tầng cao ngắm biển, hỏi thời gian buffet sáng và xin tư vấn thuê xe máy.',
      contextVi: 'Cung cấp mã đặt phòng, đề xuất đổi sang phòng tầng cao ngắm biển, hỏi thời gian buffet sáng và xin tư vấn thuê xe máy.',
      contextEn: 'Provide booking code, request a high-floor sea view room, ask about breakfast buffet hours, and inquire about motorbike rental.',
    },
    objectives: [
      { id: 'task-1', label: 'Cung cấp tên và mã đặt phòng kèm giấy tờ tùy thân', labelVi: 'Cung cấp tên và mã đặt phòng kèm giấy tờ tùy thân', labelEn: 'Provide guest name, booking code, and passport/ID', completed: false },
      { id: 'task-2', label: 'Yêu cầu phòng tầng cao có ban công hướng biển', labelVi: 'Yêu cầu phòng tầng cao có ban công hướng biển', labelEn: 'Request a high-floor room with sea view balcony', completed: false },
      { id: 'task-3', label: 'Hỏi giờ phục vụ ăn sáng và mật khẩu WiFi', labelVi: 'Hỏi giờ phục vụ ăn sáng và mật khẩu WiFi', labelEn: 'Ask breakfast buffet hours and WiFi password', completed: false },
      { id: 'task-4', label: 'Hỏi thủ tục thuê xe máy vi vu bán đảo Sơn Trà', labelVi: 'Hỏi thủ tục thuê xe máy vi vu bán đảo Sơn Trà', labelEn: 'Inquire about motorbike rental to explore Son Tra peninsula', completed: false },
    ],
    vocabularyHints: [
      { word: 'Tôi đã đặt phòng qua mạng', meaning: 'I have booked a room online' },
      { word: 'Phòng ban công hướng biển', meaning: 'Balcony room with ocean view' },
      { word: 'Buffet sáng phục vụ từ mấy giờ?', meaning: 'What time is the breakfast buffet served?' },
      { word: 'Khách sạn có dịch vụ thuê xe máy không?', meaning: 'Does the hotel offer motorbike rental service?' },
    ],
    culturalTip: 'Người Đà Nẵng nổi tiếng thân thiện và mến khách bậc nhất cả nước, luôn sẵn sàng hướng dẫn bạn các quán hải sản người bản địa hay ăn.',
    culturalTipVi: 'Người Đà Nẵng nổi tiếng thân thiện và mến khách bậc nhất cả nước, luôn sẵn sàng hướng dẫn bạn các quán hải sản người bản địa hay ăn.',
    culturalTipEn: 'Da Nang locals are famous for being extraordinarily friendly and welcoming, always ready to point you to authentic local seafood joints.',
  },
  {
    id: 'ra-mat-gia-dinh-ban',
    title: 'Gặp gỡ và chào hỏi gia đình bạn người Việt',
    titleVi: 'Gặp gỡ và chào hỏi gia đình bạn người Việt',
    titleEn: 'Meeting & Greeting a Vietnamese Friend\'s Family',
    level: 'B2',
    levelLabel: 'B2 • Trung cấp 2',
    levelLabelVi: 'B2 • Trung cấp 2',
    levelLabelEn: 'B2 • Intermediate 2',
    topic: 'social',
    topicLabel: 'Gia đình & Bạn bè',
    topicLabelVi: 'Gia đình & Bạn bè',
    topicLabelEn: 'Family & Friends',
    destination: 'Toàn quốc',
    destinationVi: 'Toàn quốc',
    destinationEn: 'Nationwide',
    difficulty: 'Nâng cao',
    difficultyVi: 'Nâng cao',
    difficultyEn: 'Advanced',
    duration: '10-15 phút',
    durationVi: '10-15 phút',
    durationEn: '10-15 mins',
    thumbnail: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=800&q=80',
    coverImage: 'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80',
    overview: 'Bạn được một người bạn thân mời về thăm nhà dùng cơm trưa nhân dịp cuối tuần. Đây là lần đầu bạn gặp mặt bố mẹ của bạn mình.',
    overviewVi: 'Bạn được một người bạn thân mời về thăm nhà dùng cơm trưa nhân dịp cuối tuần. Đây là lần đầu bạn gặp mặt bố mẹ của bạn mình.',
    overviewEn: 'You are invited by a close friend to visit their family for weekend lunch. This is your first time meeting your friend\'s parents.',
    aiRole: {
      name: 'Bác Hai (Bố của bạn)',
      nameEn: 'Uncle Hai (Friend\'s Father)',
      role: 'Chủ nhà nồng hậu, quý mến bạn của con cái',
      roleVi: 'Chủ nhà nồng hậu, quý mến bạn của con cái',
      roleEn: 'Warm host who warmly welcomes his child\'s foreign friend',
      avatar: '👴',
      tone: 'Ấm áp, ân cần, coi trọng lễ nghĩa gia phong',
      toneVi: 'Ấm áp, ân cần, coi trọng lễ nghĩa gia phong',
      toneEn: 'Warm, caring, valuing traditional family etiquette',
      initialGreeting: 'À chào cháu! Bác nghe Nam kể nhiều về cháu lắm rồi, hôm nay mới có dịp gặp mặt. Vào nhà uống chén trà cho mát nhé cháu!',
      initialGreetingTranslation: 'Oh hello dear! I have heard Nam talk so much about you, and today we finally meet. Come inside and have a cup of tea to cool down!',
      initialGreetingExplanation: 'Bác Hai chào đón thân mật với vai bậc trưởng bối trong gia đình (xưng "bác" – gọi "cháu"). Bạn hãy lễ phép chào lại hai bác nhé!',
    },
    learnerRole: {
      role: 'Người bạn ngoại quốc đến thăm nhà dùng cơm',
      roleVi: 'Người bạn ngoại quốc đến thăm nhà dùng cơm',
      roleEn: 'Foreign friend visiting family for lunch',
      context: 'Chào hỏi lễ phép với kính ngữ chuẩn mực, trao món quà nhỏ kèm lời chúc, khen ngợi món ăn và mời cơm đúng phép tắc.',
      contextVi: 'Chào hỏi lễ phép với kính ngữ chuẩn mực, trao món quà nhỏ kèm lời chúc, khen ngợi món ăn và mời cơm đúng phép tắc.',
      contextEn: 'Greet respectfully with proper honorifics, present a small gift with warm wishes, compliment the food, and follow dining etiquette.',
      pronounGuideVi: 'Hãy xưng "cháu" (hoặc "con") – gọi "bác / hai bác" kèm "Dạ", "ạ" để thể hiện sự lễ phép với người lớn trong gia đình!',
      pronounGuideEn: 'Refer to yourself as "cháu" (or "con") and address the hosts as "bác / hai bác" with "Dạ" and "ạ" to show respect!',
    },
    objectives: [
      { id: 'task-1', label: 'Chào hỏi bằng kính ngữ "Dạ con chào hai bác ạ"', labelVi: 'Chào hỏi bằng kính ngữ "Dạ con chào hai bác ạ"', labelEn: 'Greet using polite honorific "Dạ con chào hai bác ạ"', completed: false },
      { id: 'task-2', label: 'Tặng quà lưu niệm và giải thích ý nghĩa lịch sự', labelVi: 'Tặng quà lưu niệm và giải thích ý nghĩa lịch sự', labelEn: 'Present a small gift and politely explain its meaning', completed: false },
      { id: 'task-3', label: 'Mời cơm người lớn trước khi cầm đũa', labelVi: 'Mời cơm người lớn trước khi cầm đũa', labelEn: 'Invite elders to dine before picking up chopsticks', completed: false },
      { id: 'task-4', label: 'Cảm ơn lòng hiếu khách trước khi xin phép ra về', labelVi: 'Cảm ơn lòng hiếu khách trước khi xin phép ra về', labelEn: 'Thank the hosts for their hospitality before departing', completed: false },
    ],
    vocabularyHints: [
      { word: 'Dạ, con chào hai bác ạ!', meaning: 'Polite greeting to the host parents' },
      { word: 'Con có chút hoa quả biếu hai bác', meaning: 'I have some fruits as a gift for you two' },
      { word: 'Con mời hai bác xơi cơm', meaning: 'Polite invitation to eat before starting meal' },
      { word: 'Bác gái nấu ăn ngon quá ạ!', meaning: 'Auntie cooks so deliciously!' },
    ],
    culturalTip: 'Khi đến thăm nhà người Việt, mang theo một giỏ trái cây tươi hoặc trà ngon làm quà biếu là hành động cực kỳ tinh tế và được quý trọng.',
    culturalTipVi: 'Khi đến thăm nhà người Việt, mang theo một giỏ trái cây tươi hoặc trà ngon làm quà biếu là hành động cực kỳ tinh tế và được quý trọng.',
    culturalTipEn: 'When visiting a Vietnamese home, bringing fresh fruits or fine tea as a gift is considered very thoughtful and respectful.',
  },
  {
    id: 'phong-van-xin-viec-cong-so',
    title: 'Phỏng vấn xin việc tại doanh nghiệp Việt Nam',
    titleVi: 'Phỏng vấn xin việc tại doanh nghiệp Việt Nam',
    titleEn: 'Job Interview at a Vietnamese Enterprise',
    level: 'C1',
    levelLabel: 'C1 • Nâng cao',
    levelLabelVi: 'C1 • Nâng cao',
    levelLabelEn: 'C1 • Advanced',
    topic: 'work',
    topicLabel: 'Giao tiếp công sở',
    topicLabelVi: 'Giao tiếp công sở',
    topicLabelEn: 'Workplace & Business',
    destination: 'Hà Nội / TP.HCM',
    destinationVi: 'Hà Nội / TP.HCM',
    destinationEn: 'Hanoi / HCMC',
    difficulty: 'Thử thách',
    difficultyVi: 'Thử thách',
    difficultyEn: 'Challenging',
    duration: '12-18 phút',
    durationVi: '12-18 phút',
    durationEn: '12-18 mins',
    thumbnail: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=800&q=80',
    coverImage: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=1200&q=80',
    overview: 'Bạn đang tham gia vòng phỏng vấn chuyên sâu cho vị trí Chuyên viên Hợp tác Quốc tế tại một tập đoàn công nghệ lớn ở Việt Nam.',
    overviewVi: 'Bạn đang tham gia vòng phỏng vấn chuyên sâu cho vị trí Chuyên viên Hợp tác Quốc tế tại một tập đoàn công nghệ lớn ở Việt Nam.',
    overviewEn: 'You are attending an in-depth interview for an International Cooperation Specialist position at a major tech corporation in Vietnam.',
    aiRole: {
      name: 'Chị Lan Hương (Giám đốc Nhân sự)',
      nameEn: 'Ms. Lan Huong (HR Director)',
      role: 'Nhà tuyển dụng chuyên nghiệp, đặt câu hỏi logic và tình huống thực tế',
      roleVi: 'Nhà tuyển dụng chuyên nghiệp, đặt câu hỏi logic và tình huống thực tế',
      roleEn: 'Professional interviewer asking analytical and situational questions',
      avatar: '💼',
      tone: 'Trang trọng, chuyên nghiệp, đánh giá cao sự lưu loát và hòa nhập văn hóa',
      toneVi: 'Trang trọng, chuyên nghiệp, đánh giá cao sự lưu loát và hòa nhập văn hóa',
      toneEn: 'Formal, professional, highly valuing fluency and cultural adaptability',
      initialGreeting: 'Chào bạn. Cảm ơn bạn đã quan tâm đến cơ hội nghề nghiệp tại công ty chúng tôi. Trước hết, bạn vui lòng giới thiệu ngắn gọn về bản thân và lý do bạn muốn làm việc tại Việt Nam nhé.',
    },
    learnerRole: {
      role: 'Ứng viên sáng giá cho vị trí công việc chuyên nghiệp',
      roleVi: 'Ứng viên sáng giá cho vị trí công việc chuyên nghiệp',
      roleEn: 'Candidate for a professional role',
      context: 'Trình bày bản thân bằng tiếng Việt chuẩn mực, nêu bật kỹ năng thế mạnh, cách thích nghi môi trường đa văn hóa và hỏi lại nhà tuyển dụng.',
      contextVi: 'Trình bày bản thân bằng tiếng Việt chuẩn mực, nêu bật kỹ năng thế mạnh, cách thích nghi môi trường đa văn hóa và hỏi lại nhà tuyển dụng.',
      contextEn: 'Present yourself in standard Vietnamese, highlight core competencies, discuss multicultural adaptability, and ask thoughtful questions.',
    },
    objectives: [
      { id: 'task-1', label: 'Tự giới thiệu bản thân và kinh nghiệm chuyên môn lưu loát', labelVi: 'Tự giới thiệu bản thân và kinh nghiệm chuyên môn lưu loát', labelEn: 'Introduce yourself and relevant professional experience fluently', completed: false },
      { id: 'task-2', label: 'Trình bày động lực làm việc và tình cảm với môi trường Việt Nam', labelVi: 'Trình bày động lực làm việc và tình cảm với môi trường Việt Nam', labelEn: 'Express career motivation and affinity for working in Vietnam', completed: false },
      { id: 'task-3', label: 'Trả lời câu hỏi xử lý bất đồng văn hóa trong làm việc nhóm', labelVi: 'Trả lời câu hỏi xử lý bất đồng văn hóa trong làm việc nhóm', labelEn: 'Answer situational question about managing cross-cultural team conflicts', completed: false },
      { id: 'task-4', label: 'Đặt câu hỏi thông minh về định hướng phát triển của công ty', labelVi: 'Đặt câu hỏi thông minh về định hướng phát triển của công ty', labelEn: 'Ask an insightful question about the company\'s strategic direction', completed: false },
    ],
    vocabularyHints: [
      { word: 'Kinh nghiệm chuyên môn', meaning: 'Professional expertise and experience' },
      { word: 'Thích ứng môi trường đa văn hóa', meaning: 'Adapting to multicultural environment' },
      { word: 'Tinh thần làm việc nhóm', meaning: 'Teamwork spirit and collaboration' },
      { word: 'Đóng góp vào sự phát triển', meaning: 'Contribute to the growth/development' },
    ],
    culturalTip: 'Trong văn hóa doanh nghiệp Việt Nam, sự tôn trọng đồng nghiệp, tinh thần đoàn kết và tính khiêm tốn được đánh giá cao ngang bằng với năng lực chuyên môn.',
    culturalTipVi: 'Trong văn hóa doanh nghiệp Việt Nam, sự tôn trọng đồng nghiệp, tinh thần đoàn kết và tính khiêm tốn được đánh giá cao ngang bằng với năng lực chuyên môn.',
    culturalTipEn: 'In Vietnamese corporate culture, mutual respect, solidarity, and humility are valued as much as professional expertise.',
  },
];

const ROLEPLAY_SESSION_STORAGE = 'hola_ai_roleplay_session_v2_';
const ROLEPLAY_RESULT_STORAGE = 'hola_ai_roleplay_result_v2_';
const starts = new Map();
const finishes = new Map();
const rpConfig = { handleRoleplayAccessError: true };

function checkOwner(owner) {
  if (owner !== getCurrentUserStorageKey()) {
    throw new Error(bilingualLabel('Tài khoản đã thay đổi. Hãy mở lại hội thoại.', 'Account changed. Reopen the conversation.'));
  }
}

function staleError() {
  return new Error(bilingualLabel('Phiên cũ không còn khả dụng. Hãy bắt đầu lại hội thoại.', 'This session is unavailable. Restart the conversation.'));
}

async function ownsSession(session, owner) {
  const res = await axiosClient.get('/api/ai/sessions', { ...rpConfig, params: { mode: 'roleplay' } });
  checkOwner(owner);
  const rows = res?.result ?? res;
  if (!Array.isArray(rows)) {
    throw new Error(bilingualLabel('Không thể xác minh phiên hội thoại.', 'Unable to validate session.'));
  }
  const match = rows.find(r => (
    String(r.id) === String(session.backendSessionId)
    && String(r.scenarioId) === String(session.scenarioId)
    && (!r.mode || String(r.mode).toLowerCase() === 'roleplay')
  ));
  if (!match) return false;
  if (match.status && String(match.status).toUpperCase() === 'COMPLETED') {
    return Boolean(session.completionReported);
  }
  return true;
}

const getRoleplaySessionKey = (scenarioId) => `${ROLEPLAY_SESSION_STORAGE}${getCurrentUserStorageKey()}_${scenarioId}`;
const getRoleplayResultKey = (scenarioId) => `${ROLEPLAY_RESULT_STORAGE}${getCurrentUserStorageKey()}_${scenarioId}`;
const AI_PROVIDER = import.meta?.env?.VITE_AI_PROVIDER || 'openrouter';
const AI_MODEL = import.meta?.env?.VITE_AI_MODEL || 'openrouter/free';
const AI_REQUEST_TIMEOUT_MS = Math.max(5000, Number(import.meta?.env?.VITE_AI_REQUEST_TIMEOUT_MS) || 30000);

const unwrapAiPayload = (response) => response?.result ?? response?.data ?? response ?? {};

const getAiText = (payload) => (
  payload?.text
  ?? payload?.content
  ?? payload?.answer
  ?? payload?.reply
  ?? payload?.message?.text
  ?? payload?.choices?.[0]?.message?.content
  ?? payload?.choices?.[0]?.text
  ?? payload?.output_text
  ?? payload?.output?.[0]?.content?.[0]?.text
  ?? null
);

const normalizeAiPayload = (payload) => {
  const rawText = getAiText(payload);
  if (typeof rawText !== 'string') return payload;
  const candidate = rawText.trim();
  if (!candidate.startsWith('{') || !candidate.endsWith('}')) return payload;
  try {
    const parsed = JSON.parse(candidate);
    return parsed && typeof parsed === 'object' ? { ...payload, ...parsed } : payload;
  } catch {
    return payload;
  }
};

// Tạo ngữ cảnh gửi cho AI (vai diễn, mục tiêu, trình độ).
const buildRoleplayContext = (scenario, session, lang = 'vi') => {
  const completed = new Set(session.completedTasks || []);
  const remainingObjectives = (scenario.objectives || [])
    .filter(objective => !completed.has(objective.id))
    .map(objective => `- ${objective.id}: ${objective.label}`)
    .join('\\n');
  const recentMessages = (session.messages || [])
    .slice(-8)
    .map(message => `${message.sender === 'user' ? 'HỌC VIÊN' : scenario.aiRole.name}: ${message.text}`)
    .join('\\n');

  return [
    'Bạn đang tham gia roleplay học tiếng Việt theo kịch bản bắt buộc.',
    `KỊCH BẢN: ${scenario.title}`,
    `BỐI CẢNH: ${scenario.overview}`,
    `VAI AI: ${scenario.aiRole.name} — ${scenario.aiRole.role}`,
    `GIỌNG ĐIỆU: ${scenario.aiRole.tone}`,
    `VAI HỌC VIÊN: ${scenario.learnerRole?.role}`,
    `MỤC TIÊU: ${scenario.learnerRole?.context}`,
    'MỤC TIÊU CHƯA HOÀN THÀNH:',
    remainingObjectives || '- Không còn mục tiêu bắt buộc; hãy kết thúc tự nhiên.',
    `TỪ/CỤM TỪ NÊN KHUYẾN KHÍCH: ${(scenario.vocabularyHints || []).map(item => item.word).join(', ')}`,
    `LƯU Ý VĂN HÓA: ${scenario.culturalTip}`,
    'LỊCH SỬ GẦN ĐÂY:',
    recentMessages,
    lang === 'en'
      ? 'QUY TẮC: Học viên vừa hỏi/nói bằng TIẾNG ANH. Hãy ở trong vai và trả lời bằng TIẾNG ANH (có thể kèm cụm từ tiếng Việt ngắn trong ngoặc). Bám sát kịch bản, trả JSON hợp lệ gồm text, translation, explanation, completedTasks; không bọc markdown.'
      : 'QUY TẮC: Học viên vừa hỏi/nói bằng TIẾNG VIỆT. Luôn ở trong vai, trả lời bằng TIẾNG VIỆT và bám kịch bản. Nếu học viên nói lệch chủ đề, trả lời ngắn tối đa một câu rồi kéo họ về mục tiêu gần nhất. Trả JSON hợp lệ gồm text, translation, explanation, completedTasks; không bọc markdown.',
  ].join('\\n');
};

let dynamicScenarios = [...SCENARIOS];

// Các lượt chấm đang chạy, để cùng một hội thoại không bị gửi AI chấm hai lần.
const pendingReviews = new Map();

// --- Objective evaluator -------------------------------------------------
// The backend roleplay endpoint only returns the character's reply, so the
// learner's progress is evaluated here from what the learner actually said.
const normalizeVi = (text = '') => String(text)
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd')
  .replace(/[^a-z0-9\s]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

/*
 * Offline objective rules for the built-in scenarios (used only when the backend AI judge is
 * unavailable). Each objective is a list of groups: the learner's message must hit EVERY group
 * (one phrase per group is enough), so multi-part objectives ("hỏi giá VÀ cảm ơn") need all parts.
 * Phrases without diacritics are matched on the accent-free text; phrases with diacritics are
 * matched on the accented text, so "dạ"/"ạ" (honorifics) are not confused with "đã"/"à".
 */
const OBJECTIVE_RULES = {
  'goi-mon-pho-ha-noi': {
    // Chào hỏi và xác nhận chỗ ngồi tại quán
    'task-1': [
      ['chao', 'hello', 'hi'],
      ['cho ngoi', 'con cho', 'ban trong', 'ban nay', 'ban kia', 'ngoi day', 'ngoi o', 'ngoi ban', 'ngoi goc', 'ngoi duoc', 'ngồi', 'seat', 'table'],
    ],
    // Gọi một bát phở bò (tái/chín) kèm yêu cầu đặc biệt (ít hành/ớt)
    'task-2': [
      ['pho', 'beef pho'],
      ['it hanh', 'khong hanh', 'nhieu hanh', 'them hanh', 'bot hanh', 'hành', 'it ot', 'khong ot', 'them ot', 'ớt', 'khong cay', 'it cay', 'bot cay', 'scallion', 'scallions', 'onion', 'chili', 'spicy'],
    ],
    // Gọi thêm đồ uống (trà đá/sữa đậu nành) và quẩy giòn
    'task-3': [
      ['tra da', 'sua dau', 'coc tra', 'ly tra', 'nuoc ngot', 'do uong', 'nuoc cam', 'nuoc chanh', 'iced tea', 'soy milk', 'drink'],
      ['quẩy', 'quay gion', 'dia quay', 'dough stick', 'dough sticks', 'youtiao'],
    ],
    // Hỏi giá tiền và cảm ơn thanh toán
    'task-4': [
      ['bao nhieu', 'tinh tien', 'thanh toan', 'tra tien', 'gui tien', 'gui co', 'tien mat', 'chuyen khoan', 'how much', 'bill', 'pay'],
      ['cam on', 'cám ơn', 'thank', 'thanks'],
    ],
  },
  'tra-gia-cho-ben-thanh': {
    // Hỏi giá món đồ lưu niệm bằng tiếng Việt (English does not count here)
    'task-1': [
      ['bao nhieu', 'gia the nao', 'gia ca', 'gia sao', 'ban sao', 'ban gia', 'may tien', 'gia nhieu', 'gia bao nhieu'],
    ],
    // Khen món đồ và đưa ra đề xuất giảm giá lịch sự
    'task-2': [
      ['đẹp', 'xinh', 'tinh xao', 'chat luong', 'ky qua', 'thích', 'ưng', 'beautiful', 'pretty', 'lovely', 'nice'],
      ['bớt', 'giảm', 'gia mem', 're hon', 'rẻ', 'discount', 'cheaper', 'lower'],
    ],
    // Đàm phán mua số lượng 2 món để được bớt thêm
    'task-3': [
      ['hai cai', '2 cai', 'hai chiec', '2 chiec', 'hai mon', '2 mon', 'hai goi', '2 goi', 'lay hai', 'lay 2', 'mua hai', 'mua 2', 'two', 'buy 2', '2 items'],
      ['bớt', 'giảm', 'rẻ', 'gia huu nghi', 'gia tot', 'tinh gia', 'gia si', 'discount', 'cheaper', 'better price', 'deal'],
    ],
    // Chốt giá thân thiện và hoàn tất thanh toán
    'task-4': [
      ['chot', 'dong y', 'lay luon', 'mua luon', 'duoc roi', 'ok chi', 'vay nha', 'deal', 'take it'],
      ['thanh toan', 'tra tien', 'gui chi', 'gui tien', 'chuyen khoan', 'tien mat', 'quet ma', 'pay', 'cash', 'transfer'],
    ],
  },
  'bat-xe-om-cong-nghe': {
    // Mô tả vị trí và trang phục nhận diện cho tài xế
    'task-1': [
      ['áo', 'mặc', 'mau trang', 'mau den', 'mau xanh', 'mau do', 'mau vang', 'trang phuc', 'deo balo', 'đội nón', 'đội mũ', 'wearing', 'shirt', 'jacket', 'hat'],
      ['đứng', 'cạnh', 'trước', 'cổng', 'tram xe', 'xe buyt', 'xe bus', 'ben xe', 'cay atm', 'goc duong', 'via he', 'standing', 'bus stop', 'gate', 'corner', 'in front'],
    ],
    // Xác nhận biển số xe và đội mũ bảo hiểm
    'task-2': [
      ['bien so', 'so xe', '29 b1', 'khop', 'license plate', 'plate'],
      ['mũ', 'nón', 'mu bao hiem', 'non bao hiem', 'helmet'],
    ],
    // Trò chuyện ngắn về đường xá hoặc thời tiết hôm nay
    'task-3': [
      ['ket xe', 'tac duong', 'bi tac', 'hay tac', 'tắc', 'kẹt', 'dong xe', 'duong xa', 'duong dong', 'gio cao diem',
        'thoi tiet', 'troi nang', 'troi mua', 'troi mat', 'nong qua', 'lanh qua', 'traffic', 'weather'],
    ],
    // Hỏi quét mã QR thanh toán và gửi lời cảm ơn
    'task-4': [
      ['qr', 'quet ma', 'chuyen khoan', 'scan', 'transfer'],
      ['cam on', 'cám ơn', 'thank', 'thanks'],
    ],
  },
  'checkin-khach-san-da-nang': {
    // Cung cấp tên và mã đặt phòng kèm giấy tờ tùy thân
    'task-1': [
      ['tên', 'toi la', 'minh la', 'em la', 'name', 'my name', 'i am'],
      ['ma dat', 'dat phong', 'dat truoc', 'booking', 'reservation', 'confirmation'],
      ['ho chieu', 'giay to', 'cmnd', 'cccd', 'can cuoc', 'passport', 'id'],
    ],
    // Yêu cầu phòng tầng cao có ban công hướng biển
    'task-2': [
      ['tang cao', 'tang tren', 'high floor', 'upper floor', 'higher floor'],
      ['ban cong', 'huong bien', 'nhin ra bien', 'view bien', 'sea view', 'ocean view', 'balcony'],
    ],
    // Hỏi giờ phục vụ ăn sáng và mật khẩu WiFi
    'task-3': [
      ['an sang', 'bua sang', 'buffet sang', 'breakfast'],
      ['wifi', 'wi fi', 'mat khau', 'password'],
    ],
    // Hỏi thủ tục thuê xe máy vi vu bán đảo Sơn Trà
    'task-4': [
      ['thue', 'muon xe', 'rent', 'hire'],
      ['xe may', 'xe', 'motorbike', 'scooter', 'bike'],
    ],
  },
  'ra-mat-gia-dinh-ban': {
    // Chào hỏi bằng kính ngữ "Dạ con chào hai bác ạ": a bare "Chào bác" is not enough
    'task-1': [
      ['chào', 'chao hai bac', 'chao bac'],
      ['bác', 'hai bac', 'cô chú', 'hai cụ'],
      ['dạ', 'ạ', 'thưa', 'da con', 'da chau', 'bac a'],
    ],
    // Tặng quà lưu niệm và giải thích ý nghĩa lịch sự
    'task-2': [
      ['quà', 'biếu', 'tặng', 'đặc sản', 'trái cây', 'hoa quả', 'gift', 'present', 'souvenir'],
      ['y nghia', 'tuong trung', 'mang y', 'chuc', 'mong', 'may man', 'suc khoe', 'binh an', 'dac san que', 'tu que', 'means', 'symbol', 'symbolizes', 'wish', 'luck', 'health'],
    ],
    // Mời cơm người lớn trước khi cầm đũa
    'task-3': [
      ['mời', 'moi hai bac', 'moi bac', 'moi ca nha', 'please enjoy', 'please eat', 'invite'],
      ['cơm', 'ăn', 'xơi', 'dùng bữa', 'bữa', 'meal', 'eat'],
    ],
    // Cảm ơn lòng hiếu khách trước khi xin phép ra về ("xin phép vào" does not count)
    'task-4': [
      ['cam on', 'cám ơn', 'thank', 'thanks'],
      ['xin phép về', 'xin phép ra về', 'ra về', 'con về', 'cháu về', 'về trước', 'về ạ', 'về nhé', 'về nha', 'phải về', 'xin phep ve', 'xin phep ra ve',
        'take my leave', 'head home', 'go home', 'get going'],
    ],
  },
  'phong-van-xin-viec-cong-so': {
    // Tự giới thiệu bản thân và kinh nghiệm chuyên môn lưu loát
    'task-1': [
      ['toi la', 'em la', 'ten toi', 'ten em', 'toi ten', 'em ten', 'gioi thieu', 'my name', 'i am', 'i m'],
      ['kinh nghiem', 'tung lam', 'da lam', 'chuyen mon', 'nam lam', 'lam viec tai', 'lam o', 'experience', 'worked', 'background'],
    ],
    // Trình bày động lực làm việc và tình cảm với môi trường Việt Nam
    'task-2': [
      ['dong luc', 'muon lam viec', 'mong muon', 'yeu thich', 'thich', 'dam me', 'gan bo', 'ly do', 'yeu', 'motivation', 'want to work', 'passion', 'love'],
      ['viet nam', 'vietnam', 'nguoi viet', 'van hoa viet'],
    ],
    // Trả lời câu hỏi xử lý bất đồng văn hóa trong làm việc nhóm
    'task-3': [
      ['bat dong', 'khac biet', 'xung dot', 'trai chieu', 'mau thuan', 'khong dong y', 'conflict', 'disagree', 'disagreement', 'difference', 'differences'],
      ['van hoa', 'nhom', 'dong nghiep', 'da quoc gia', 'culture', 'cultural', 'team', 'colleague', 'colleagues'],
      ['lang nghe', 'trao doi', 'thao luan', 'thong nhat', 'ton trong', 'giai quyet', 'tim hieu', 'listen', 'discuss', 'resolve', 'respect', 'compromise'],
    ],
    // Đặt câu hỏi thông minh về định hướng phát triển của công ty
    'task-4': [
      ['cho em hoi', 'em muon hoi', 'toi muon hoi', 'cho toi hoi', 'xin hoi', 'hoi them', 'nhu the nao', 'ra sao', 'the nao', '?', 'could you', 'may i ask', 'what', 'how'],
      ['dinh huong', 'chien luoc', 'mo rong', 'phat trien', 'ke hoach', 'tam nhin', 'lo trinh', 'muc tieu', 'direction', 'strategy', 'growth', 'expansion', 'plan', 'plans', 'vision'],
    ],
  },
};

/*
 * Hints per objective: each phrase fully completes its objective (all parts), so following a
 * hint always moves the session forward. `done` is shown once every objective is complete.
 */
const OBJECTIVE_SUGGESTIONS = {
  'goi-mon-pho-ha-noi': {
    'task-1': [
      { text: 'Dạ cháu chào cô ạ! Bàn trong góc kia còn trống không cô, cháu ngồi đó được không ạ?', meaning: 'Hello auntie! Is the table in the corner free? May I sit there?' },
      { text: 'Chào cô ạ, quán mình còn chỗ ngồi cho một người không cô?', meaning: 'Hello auntie, do you still have a seat for one person?' },
    ],
    'task-2': [
      { text: 'Cô cho cháu một bát phở bò tái chín, ít hành ít ớt nhé cô!', meaning: 'Please give me a bowl of rare & well-done beef pho, less scallions and less chili!' },
      { text: 'Dạ cháu lấy một bát phở bò chín, không hành cô nhé!', meaning: 'I will have a bowl of well-done beef pho, no scallions please!' },
    ],
    'task-3': [
      { text: 'Cô cho cháu thêm một đĩa quẩy giòn và một cốc trà đá với ạ!', meaning: 'Please also give me a plate of crispy dough sticks and an iced tea!' },
      { text: 'Cháu gọi thêm một cốc sữa đậu nành và ít quẩy giòn nữa cô nhé!', meaning: 'I would also like a glass of soy milk and some crispy dough sticks!' },
    ],
    'task-4': [
      { text: 'Cô ơi, của cháu hết bao nhiêu tiền ạ? Cháu cảm ơn cô, phở ngon lắm ạ!', meaning: 'Auntie, how much is my bill? Thank you, the pho was delicious!' },
      { text: 'Cháu gửi tiền cô ạ, cảm ơn cô nhiều nhé!', meaning: 'Here is the money, auntie. Thank you very much!' },
    ],
    done: [
      { text: 'Cháu chào cô ạ, hôm khác cháu lại ghé quán cô nhé!', meaning: 'Goodbye auntie, I will come back another day!' },
      { text: 'Nước dùng của cô thơm quá, cháu sẽ giới thiệu bạn bè đến ăn ạ!', meaning: 'Your broth is so fragrant, I will bring my friends here!' },
    ],
  },
  'tra-gia-cho-ben-thanh': {
    'task-1': [
      { text: 'Dạ em chào chị! Cái nón lá thêu hoa sen này chị bán bao nhiêu tiền vậy chị?', meaning: 'Hello! How much is this lotus-embroidered conical hat?' },
      { text: 'Chị ơi, gói cà phê hạt này giá thế nào vậy chị?', meaning: 'Excuse me, what is the price of this pack of coffee beans?' },
    ],
    'task-2': [
      { text: 'Nón đẹp quá chị ơi, mà giá hơi cao, chị bớt cho em chút nha?', meaning: 'The hat is so beautiful, but the price is a bit high, could you give me a little discount?' },
      { text: 'Hàng thêu tinh xảo thật đó chị, chị giảm còn hai trăm nghìn được không ạ?', meaning: 'The embroidery is really fine, could you lower it to 200,000 VND?' },
    ],
    'task-3': [
      { text: 'Nếu em mua 2 cái nón thì chị bớt thêm cho em chút nha chị?', meaning: 'If I buy 2 hats, could you give me a little extra discount?' },
      { text: 'Em lấy hai cái luôn, chị tính giá hữu nghị cho em nhé!', meaning: 'I will take two, please give me a friendly price!' },
    ],
    'task-4': [
      { text: 'Dạ vậy mình chốt giá đó nha chị, em gửi tiền mặt cho chị luôn ạ!', meaning: 'Okay, let us settle on that price—I will pay you in cash right away!' },
      { text: 'Được rồi chị, em lấy luôn, em chuyển khoản cho chị nhé!', meaning: 'Alright, I will take them—let me pay by bank transfer!' },
    ],
    done: [
      { text: 'Em cảm ơn chị nhiều nha, chúc chị buôn may bán đắt!', meaning: 'Thank you so much, wishing you good business!' },
      { text: 'Lần sau em dẫn bạn bè ghé sạp chị nữa nha!', meaning: 'Next time I will bring my friends to your stall!' },
    ],
  },
  'bat-xe-om-cong-nghe': {
    'task-1': [
      { text: 'Đúng rồi chú ơi! Cháu mặc áo phông trắng, đang đứng ngay trạm xe buýt trước cổng ạ.', meaning: 'Yes uncle! I am wearing a white t-shirt, standing right at the bus stop in front of the gate.' },
      { text: 'Cháu mặc áo trắng đứng cạnh cổng chính nha chú, chú tới thì nháy đèn cho cháu thấy nhé!', meaning: 'I am in a white shirt by the main gate uncle, flash your headlight when you pull up!' },
    ],
    'task-2': [
      { text: 'Biển số 29-B1 khớp trên app rồi chú ơi, chú đưa cháu mũ bảo hiểm để cháu đội nhé!', meaning: 'The 29-B1 plate matches the app uncle, please hand me the helmet so I can put it on!' },
      { text: 'Cháu xem biển số xe khớp với app rồi ạ, cháu đội mũ bảo hiểm rồi mình đi nhé chú!', meaning: 'I checked that the license plate matches the app, I have the helmet on, let us go!' },
    ],
    'task-3': [
      { text: 'Giờ này đường lên Bảo tàng có hay bị kẹt xe không chú nhỉ?', meaning: 'Does the road to the Museum usually get congested around this hour, uncle?' },
      { text: 'Hôm nay trời mát đi xe máy thích thật chú nhỉ!', meaning: 'The weather is nice and cool for a motorbike ride today, isn\'t it?' },
    ],
    'task-4': [
      { text: 'Tới nơi rồi, chú cho cháu quét mã QR chuyển khoản nhé. Cảm ơn chú nhiều ạ!', meaning: 'We have arrived—let me scan your QR code to pay. Thank you so much, uncle!' },
      { text: 'Cháu thanh toán qua mã QR được không chú? Cảm ơn chú đã chở cháu ạ!', meaning: 'Can I pay by QR code, uncle? Thank you for the ride!' },
    ],
    done: [
      { text: 'Cháu quét mã rồi đó chú, chú kiểm tra giúp cháu nhé!', meaning: 'I have scanned the code, uncle—please check it for me!' },
      { text: 'Chúc chú hôm nay chạy thêm được nhiều cuốc xe nha!', meaning: 'Wishing you lots of good rides today, uncle!' },
    ],
  },
  'checkin-khach-san-da-nang': {
    'task-1': [
      { text: 'Chào bạn, mình tên Minh, mã đặt phòng là DN2408. Đây là hộ chiếu của mình nhé!', meaning: 'Hello, my name is Minh, my booking code is DN2408. Here is my passport!' },
      { text: 'Mình là Lan, mình đã đặt phòng trực tuyến, mã đặt phòng là HB5521, gửi bạn căn cước nhé.', meaning: 'I am Lan, I booked online with booking code HB5521, here is my ID card.' },
    ],
    'task-2': [
      { text: 'Bạn xếp giúp mình phòng tầng cao có ban công hướng biển được không ạ?', meaning: 'Could you give me a high-floor room with a sea-view balcony?' },
      { text: 'Nếu còn phòng tầng cao nhìn ra biển, có ban công thì mình muốn đổi sang phòng đó ạ.', meaning: 'If a high-floor room with a balcony facing the sea is available, I would like that one.' },
    ],
    'task-3': [
      { text: 'Cho mình hỏi bữa sáng phục vụ từ mấy giờ và mật khẩu WiFi là gì vậy ạ?', meaning: 'What time is breakfast served, and what is the WiFi password?' },
      { text: 'Buffet sáng mở cửa lúc mấy giờ bạn nhỉ? À, cho mình xin mật khẩu WiFi luôn nhé.', meaning: 'What time does the breakfast buffet open? Also, may I have the WiFi password?' },
    ],
    'task-4': [
      { text: 'Khách sạn có cho thuê xe máy không bạn? Mình muốn chạy lên bán đảo Sơn Trà, thủ tục thế nào ạ?', meaning: 'Does the hotel rent motorbikes? I want to ride up to Son Tra Peninsula—what is the procedure?' },
      { text: 'Thuê xe máy ở đây cần giấy tờ gì vậy bạn? Mình định đi Sơn Trà chiều nay.', meaning: 'What documents do I need to rent a motorbike here? I plan to go to Son Tra this afternoon.' },
    ],
    done: [
      { text: 'Cảm ơn bạn đã hỗ trợ nhiệt tình nhé!', meaning: 'Thank you for your kind help!' },
      { text: 'Mình lên phòng nghỉ trước, có gì mình gọi xuống lễ tân nhé.', meaning: 'I will go up to rest now, I will call the front desk if I need anything.' },
    ],
  },
  'ra-mat-gia-dinh-ban': {
    'task-1': [
      { text: 'Dạ con chào hai bác ạ!', meaning: 'Hello Uncle and Auntie! (polite)' },
      { text: 'Dạ cháu chào hai bác ạ, cháu là bạn của Nam ạ.', meaning: 'Hello Uncle and Auntie, I am Nam\'s friend.' },
    ],
    'task-2': [
      { text: 'Dạ con có chút quà biếu hai bác ạ. Đây là trà quê con, con mong hai bác luôn mạnh khỏe ạ.', meaning: 'I have a small gift for you. This is tea from my hometown—I wish you both good health.' },
      { text: 'Con tặng hai bác hộp bánh này ạ, ở quê con bánh này tượng trưng cho sự may mắn ạ.', meaning: 'This box of cakes is for you—in my hometown it symbolizes good luck.' },
    ],
    'task-3': [
      { text: 'Dạ con mời hai bác dùng cơm ạ!', meaning: 'Please, Uncle and Auntie, enjoy the meal!' },
      { text: 'Con mời hai bác, mời cả nhà ăn cơm ạ!', meaning: 'Please, Uncle, Auntie and everyone, let us eat!' },
    ],
    'task-4': [
      { text: 'Dạ con cảm ơn hai bác đã tiếp đón con chu đáo ạ, giờ con xin phép về ạ!', meaning: 'Thank you for your warm hospitality—please allow me to take my leave now!' },
      { text: 'Bữa cơm ngon quá ạ, con cảm ơn hai bác nhiều. Muộn rồi, con xin phép ra về ạ.', meaning: 'The meal was delicious, thank you so much. It is late, please allow me to leave.' },
    ],
    done: [
      { text: 'Dạ con chào hai bác, hôm khác con lại sang thăm ạ!', meaning: 'Goodbye Uncle and Auntie, I will visit again another day!' },
      { text: 'Hai bác giữ gìn sức khỏe ạ!', meaning: 'Please take care of your health!' },
    ],
  },
  'phong-van-xin-viec-cong-so': {
    'task-1': [
      { text: 'Dạ em chào chị, em là Minh. Em có 3 năm kinh nghiệm làm marketing tại một công ty đa quốc gia ạ.', meaning: 'Hello, I am Minh. I have 3 years of marketing experience at a multinational company.' },
      { text: 'Tôi tên là Anna, tôi từng làm chuyên viên phân tích dữ liệu 4 năm ở Singapore.', meaning: 'My name is Anna, I worked as a data analyst for 4 years in Singapore.' },
    ],
    'task-2': [
      { text: 'Em muốn làm việc tại Việt Nam vì em yêu thích sự năng động và con người ở đây ạ.', meaning: 'I want to work in Vietnam because I love the dynamism and the people here.' },
      { text: 'Động lực lớn nhất của tôi là được gắn bó lâu dài với môi trường làm việc ở Việt Nam.', meaning: 'My biggest motivation is to build a long-term career in Vietnam\'s work environment.' },
    ],
    'task-3': [
      { text: 'Khi có khác biệt văn hóa trong nhóm, em luôn lắng nghe để hiểu góc nhìn của đồng nghiệp rồi cùng thống nhất giải pháp ạ.', meaning: 'When cultural differences arise in the team, I listen to understand my colleagues\' views and then agree on a solution together.' },
      { text: 'Nếu có bất đồng với đồng nghiệp vì văn hóa, tôi sẽ trao đổi riêng và tôn trọng cách làm của mỗi người.', meaning: 'If I disagree with a colleague because of cultural differences, I talk with them privately and respect each person\'s approach.' },
    ],
    'task-4': [
      { text: 'Cho em hỏi định hướng phát triển của công ty trong 3 năm tới là gì ạ?', meaning: 'May I ask what the company\'s development direction is for the next 3 years?' },
      { text: 'Em muốn hỏi thêm về kế hoạch mở rộng thị trường quốc tế của công ty ạ?', meaning: 'Could you tell me more about the company\'s plans to expand into international markets?' },
    ],
    done: [
      { text: 'Em cảm ơn chị đã dành thời gian cho buổi phỏng vấn hôm nay ạ.', meaning: 'Thank you for your time in today\'s interview.' },
      { text: 'Em rất mong sớm nhận được phản hồi từ công ty ạ.', meaning: 'I look forward to hearing from the company soon.' },
    ],
  },
};

/*
 * Offline replies (backend AI unavailable). The character reacts to the objective the learner just
 * completed (`reply`), nudges toward the next unfinished one when nothing new was done (`nudge`),
 * and wraps up once everything is done (`closing`). Each entry: { vi, en, note }.
 */
const FALLBACK_SCRIPT = {
  'goi-mon-pho-ha-noi': {
    reply: {
      'task-1': { vi: 'Ừ, bàn trong góc còn trống đấy, cháu ngồi đi! Cháu ăn phở bò tái, chín hay nạm gầu? Có dặn ít hành, ít ớt gì không?', en: 'Sure, the corner table is free, have a seat! Rare, well-done or brisket beef pho? Any requests like less scallions or chili?', note: 'Cô Mai mời ngồi và hỏi món. Hãy gọi phở bò kèm yêu cầu riêng (ít hành/ít ớt).' },
      'task-2': { vi: 'Được rồi cháu ơi! Một bát phở bò như cháu dặn nhé. Cháu dùng thêm quẩy giòn với trà đá hay sữa đậu nành không? Quẩy nhà cô vừa rán xong!', en: 'Alright! One beef pho just the way you like it. Would you like crispy dough sticks and an iced tea or soy milk? Our dough sticks are freshly fried!', note: 'Cô Mai ghi món và gợi ý đồ ăn kèm. Hãy gọi thêm đồ uống và quẩy giòn.' },
      'task-3': { vi: 'Có ngay đây cháu! Quẩy vàng giòn với đồ uống của cháu đây. Ăn thử xem vừa miệng chưa, dấm tỏi với tương ớt ở cạnh đấy nhé!', en: 'Here you go! Golden crispy dough sticks and your drink. Taste it—garlic vinegar and chili sauce are right beside you!', note: 'Đồ ăn đã lên. Khi ăn xong, hãy hỏi giá và cảm ơn khi thanh toán.' },
      'task-4': { vi: 'Của cháu bát phở bốn mươi lăm nghìn, quẩy mười nghìn, đồ uống năm nghìn, tất cả sáu mươi nghìn nhé! Cô cảm ơn cháu, chúc cháu chơi Hà Nội vui vẻ!', en: 'Pho is 45,000, dough sticks 10,000, the drink 5,000—60,000 VND in total! Thank you, enjoy Hanoi!', note: 'Cô Mai báo giá từng món và tổng tiền. Bạn đã hoàn thành các nhiệm vụ!' },
    },
    nudge: {
      'task-1': { vi: 'Cháu vào đây, chào cô một tiếng rồi xem muốn ngồi bàn nào nhé!', en: 'Come in, say hello and tell me which table you would like!', note: 'Hãy chào cô Mai và hỏi/xác nhận chỗ ngồi.' },
      'task-2': { vi: 'Thế cháu ăn phở gì nào? Bò tái, chín hay nạm gầu? Có cần ít hành, ít ớt không?', en: 'So which pho would you like? Rare, well-done or brisket? Less scallions or chili?', note: 'Hãy gọi một bát phở bò và nói yêu cầu đặc biệt (ít hành/ít ớt).' },
      'task-3': { vi: 'Cháu uống gì không? Trà đá hay sữa đậu nành? Ăn phở phải có quẩy giòn mới ngon đấy!', en: 'Anything to drink? Iced tea or soy milk? Pho is best with crispy dough sticks!', note: 'Hãy gọi thêm đồ uống và quẩy giòn.' },
      'task-4': { vi: 'Cháu ăn có vừa miệng không? Xong rồi thì gọi cô tính tiền nhé!', en: 'Is it to your taste? When you are done, call me for the bill!', note: 'Hãy hỏi giá tiền và cảm ơn khi thanh toán.' },
    },
    closing: { vi: 'Cô cảm ơn cháu nhé! Lần sau ra Hà Nội lại ghé quán cô!', en: 'Thank you! Come back to my shop next time you are in Hanoi!', note: 'Bạn đã hoàn thành tất cả nhiệm vụ của kịch bản.' },
  },
  'tra-gia-cho-ben-thanh': {
    reply: {
      'task-1': { vi: 'Nón lá thêu tay này ba trăm nghìn đó em, hàng loại một, thêu kỹ lắm nha!', en: 'This hand-embroidered hat is 300,000 VND, top quality, very fine embroidery!', note: 'Chị Ba báo giá. Hãy khen món đồ và đề nghị bớt giá lịch sự.' },
      'task-2': { vi: 'Em khen khéo ghê! Thôi chị bớt cho em còn hai trăm sáu mươi nghìn, lấy hên nha!', en: 'You are so sweet! Fine, 260,000 VND for you, for good luck!', note: 'Chị Ba đã bớt một chút. Thử đề nghị mua 2 món để được bớt thêm.' },
      'task-3': { vi: 'Mua hai cái hả? Vậy chị tính hai cái bốn trăm tám mươi nghìn thôi, giá hữu nghị đó cưng!', en: 'Two of them? Then 480,000 VND for both—friendly price, dear!', note: 'Chị Ba đồng ý bớt thêm khi mua số lượng. Hãy chốt giá và thanh toán.' },
      'task-4': { vi: 'Chốt nha em! Chị gói kỹ cho em liền, cảm ơn em mở hàng cho chị nha!', en: 'Deal! I will wrap them up nicely—thanks for being my first customer!', note: 'Bạn đã chốt giá và thanh toán thành công!' },
    },
    nudge: {
      'task-1': { vi: 'Em coi món nào ưng thì hỏi giá chị nha, nón lá hay cà phê đều có hết!', en: 'Pick whatever you like and ask me the price—hats and coffee, I have it all!', note: 'Hãy hỏi giá một món đồ lưu niệm bằng tiếng Việt.' },
      'task-2': { vi: 'Giá vậy là mềm lắm rồi đó em! Em thấy món này sao, đẹp hông?', en: 'That price is already soft! What do you think of it, pretty?', note: 'Hãy khen món đồ rồi đề nghị giảm giá một cách lịch sự.' },
      'task-3': { vi: 'Bớt nữa là chị lỗ đó em! Trừ khi em lấy nhiều nhiều chút...', en: 'Any lower and I lose money! Unless you buy a few more...', note: 'Hãy đề nghị mua 2 món để được bớt thêm.' },
      'task-4': { vi: 'Vậy em chốt chưa nè? Chị gói liền cho em!', en: 'So, do we have a deal? I will wrap it up right away!', note: 'Hãy chốt giá thân thiện và thanh toán.' },
    },
    closing: { vi: 'Cảm ơn em nha, có dịp ghé sạp chị Ba nữa nghen!', en: 'Thank you, come by my stall again!', note: 'Bạn đã hoàn thành tất cả nhiệm vụ của kịch bản.' },
  },
  'bat-xe-om-cong-nghe': {
    reply: {
      'task-1': { vi: 'Oke cháu, chú thấy chỗ đó rồi! Đợi chú tấp xe vô liền nha, xe chú biển số 29-B1 456.78 đó, cháu nhìn thử khớp trên app chưa nhé!', en: 'Okay kiddo, I see that spot! Pulling over now—my plate is 29-B1 456.78, check if it matches your app!', note: 'Tài xế gọi khách là "cháu" và xác nhận nhanh bằng "Oke cháu". Hãy kiểm tra biển số và đội mũ bảo hiểm.' },
      'task-2': { vi: 'Ờ oke, biển số chuẩn rồi đó cháu! Mũ đội cài quai cho chắc nha, chú chở đi liền đây.', en: 'Okay, the plate is right! Buckle the helmet properly, off we go.', note: 'Tài xế nhắc cài quai mũ bảo hiểm. Trên đường đi, hãy trò chuyện về đường xá hoặc thời tiết.' },
      'task-3': { vi: 'Ừ, giờ này khúc ngã tư hơi đông xe một tí, mà chú rành đường tắt bên hông nên tầm mười phút là tới nơi thôi, cháu cứ yên tâm nha!', en: 'Yeah, it is a bit crowded at the intersection right now, but I know a shortcut—about ten minutes and we are there!', note: 'Người Việt thường đáp gọn "Ừ," khi đồng tình hoặc bắt chuyện trên xe.' },
      'task-4': { vi: 'Oke cháu, mã QR chú dán ngay sau yên xe (STK xxxxxxxxx1234), của cháu 35.000đ nha. Cháu quét xong báo chú kiểm tra nhé!', en: 'Okay kiddo, my QR code is right behind the seat (account xxxxxxxxx1234)—35,000 VND please. Let me know once you scan it!', note: 'Tài xế chỉ chỗ dán mã QR kèm số tài khoản dạng số che (không bao giờ có chữ cái như biển số xe).' },
    },
    nudge: {
      'task-1': { vi: 'Cháu mặc áo màu gì, đứng chỗ nào để chú tấp vào đón?', en: 'What are you wearing and where are you standing so I can pick you up?', note: 'Hãy mô tả trang phục và vị trí đang đứng.' },
      'task-2': { vi: 'Cháu nhìn biển số xe chú coi khớp trên app chưa, rồi đội mũ bảo hiểm vô nha!', en: 'Check that my plate matches the app, then put the helmet on!', note: 'Hãy xác nhận biển số xe và đội mũ bảo hiểm.' },
      'task-3': { vi: 'Ngồi chắc nha cháu! Hôm nay cháu thấy trời với đường xá thế nào?', en: 'Hold on tight! How do you find the weather and the traffic today?', note: 'Hãy trò chuyện ngắn về đường xá hoặc thời tiết.' },
      'task-4': { vi: 'Sắp tới nơi rồi cháu, cháu tính trả tiền mặt hay quét mã?', en: 'Almost there—will you pay cash or scan a QR code?', note: 'Hãy hỏi quét mã QR thanh toán và cảm ơn tài xế.' },
    },
    closing: { vi: 'Oke cháu, chú nhận được tiền chuyển khoản rồi nhé! Cảm ơn cháu nhiều, chúc cháu vào tham quan vui vẻ nha, khi nào về cần xe thì gọi chú!', en: 'Okay kiddo, I got your transfer! Thanks a lot—enjoy the museum, and call me whenever you need a ride back!', note: 'Tài xế xác nhận "chú nhận được tiền rồi nhé" và chúc khách đi tham quan vui vẻ.' },
  },
  'checkin-khach-san-da-nang': {
    reply: {
      'task-1': { vi: 'Dạ em đã tìm thấy đặt phòng của anh/chị rồi ạ, cảm ơn anh/chị đã cung cấp giấy tờ. Anh/chị có yêu cầu gì về phòng không ạ?', en: 'I have found your booking, thank you for your ID. Do you have any room preferences?', note: 'Lễ tân xác nhận đặt phòng. Hãy yêu cầu phòng tầng cao có ban công hướng biển.' },
      'task-2': { vi: 'Dạ may quá, tầng 12 còn một phòng có ban công nhìn thẳng ra biển Mỹ Khê, em đổi cho anh/chị ngay ạ!', en: 'Lucky you—there is a room on the 12th floor with a balcony facing My Khe beach, I will switch it for you!', note: 'Lễ tân đáp ứng yêu cầu. Hãy hỏi giờ ăn sáng và mật khẩu WiFi.' },
      'task-3': { vi: 'Dạ buffet sáng phục vụ từ 6 giờ đến 10 giờ ở tầng 2 ạ. Mật khẩu WiFi là "sunbeach2024", em ghi trên thẻ phòng luôn ạ.', en: 'Breakfast buffet is from 6 to 10 a.m. on the 2nd floor. The WiFi password is "sunbeach2024", written on your key card.', note: 'Lễ tân cung cấp thông tin dịch vụ. Hãy hỏi thủ tục thuê xe máy đi Sơn Trà.' },
      'task-4': { vi: 'Dạ khách sạn có cho thuê xe máy 150 nghìn một ngày ạ, anh/chị chỉ cần để lại bằng lái và đặt cọc. Đường lên Sơn Trà đẹp lắm, nhớ đi chậm ở đoạn đèo nha!', en: 'We rent motorbikes for 150,000 VND a day—just leave your driving licence and a deposit. The road up Son Tra is beautiful, ride slowly on the pass!', note: 'Lễ tân hướng dẫn thủ tục thuê xe. Bạn đã hoàn thành các nhiệm vụ!' },
    },
    nudge: {
      'task-1': { vi: 'Dạ anh/chị cho em xin tên, mã đặt phòng và giấy tờ tùy thân để làm thủ tục nhận phòng ạ.', en: 'May I have your name, booking code and ID to check you in?', note: 'Hãy cung cấp tên, mã đặt phòng và giấy tờ tùy thân.' },
      'task-2': { vi: 'Dạ anh/chị có muốn chọn tầng hay hướng phòng không ạ?', en: 'Would you like a particular floor or view?', note: 'Hãy yêu cầu phòng tầng cao có ban công hướng biển.' },
      'task-3': { vi: 'Dạ anh/chị cần em thông tin thêm về dịch vụ của khách sạn không ạ?', en: 'Would you like more information about our hotel services?', note: 'Hãy hỏi giờ phục vụ ăn sáng và mật khẩu WiFi.' },
      'task-4': { vi: 'Dạ anh/chị có dự định đi chơi đâu ở Đà Nẵng không ạ? Em có thể hỗ trợ thêm ạ.', en: 'Do you have any plans to explore Da Nang? I can help with that.', note: 'Hãy hỏi thủ tục thuê xe máy đi bán đảo Sơn Trà.' },
    },
    closing: { vi: 'Dạ chúc anh/chị nghỉ ngơi thật thoải mái ạ, cần gì cứ gọi lễ tân nhé!', en: 'Have a pleasant stay, call the front desk anytime!', note: 'Bạn đã hoàn thành tất cả nhiệm vụ của kịch bản.' },
  },
  'ra-mat-gia-dinh-ban': {
    reply: {
      'task-1': { vi: 'Ừ, ngoan quá! Cháu vào nhà ngồi đi, đi đường có mệt không cháu?', en: 'Oh, how polite! Come in and sit down—was the trip tiring?', note: 'Bác Hai vui vì bạn chào lễ phép. Hãy tặng quà và giải thích ý nghĩa món quà.' },
      'task-2': { vi: 'Ôi cháu chu đáo quá, lần sau đến chơi không cần quà cáp gì đâu! Bác cảm ơn cháu nhé. Thôi cả nhà ngồi vào mâm đi, cơm dọn rồi!', en: 'How thoughtful! Next time no need to bring gifts. Thank you, dear. Now let us sit down, dinner is served!', note: 'Bác Hai nhận quà và mời vào mâm. Trước khi cầm đũa, hãy mời người lớn dùng cơm.' },
      'task-3': { vi: 'Ừ, mời cháu ăn đi! Cháu ăn tự nhiên như ở nhà nhé, món nào cũng phải thử đấy.', en: 'Yes, please eat! Make yourself at home and try every dish.', note: 'Mời cơm người lớn là phép lịch sự quan trọng. Khi ra về, nhớ cảm ơn trước rồi mới xin phép.' },
      'task-4': { vi: 'Ừ, cháu về cẩn thận nhé! Lúc nào rảnh lại sang chơi với Nam, hai bác lúc nào cũng quý cháu.', en: 'Alright, get home safely! Come over and visit Nam anytime, we are always happy to see you.', note: 'Bạn đã cảm ơn và xin phép ra về đúng phép lịch sự. Hoàn thành các nhiệm vụ!' },
    },
    nudge: {
      'task-1': { vi: 'Cháu cứ tự nhiên nhé, vào nhà chào hai bác một tiếng đã nào!', en: 'Make yourself at home—come in and greet us first!', note: 'Hãy chào bằng kính ngữ: "Dạ con chào hai bác ạ".' },
      'task-2': { vi: 'Cháu xách gì mà nhiều thế kia?', en: 'What are you carrying there?', note: 'Hãy tặng quà và giải thích ý nghĩa món quà một cách lịch sự.' },
      'task-3': { vi: 'Cơm canh dọn ra rồi đấy, cả nhà ngồi vào mâm thôi!', en: 'Dinner is on the table, let us all sit down!', note: 'Trước khi cầm đũa, hãy mời hai bác dùng cơm.' },
      'task-4': { vi: 'Cháu ăn thêm đi, ở chơi lâu lâu nhé!', en: 'Have some more, stay a while!', note: 'Khi muốn về, hãy cảm ơn sự tiếp đón rồi xin phép ra về.' },
    },
    closing: { vi: 'Ừ, cháu về nhé, đi đường cẩn thận!', en: 'Alright, take care on your way home!', note: 'Bạn đã hoàn thành tất cả nhiệm vụ của kịch bản.' },
  },
  'phong-van-xin-viec-cong-so': {
    reply: {
      'task-1': { vi: 'Cảm ơn bạn, kinh nghiệm của bạn khá phù hợp. Vậy động lực nào khiến bạn muốn làm việc tại Việt Nam?', en: 'Thank you, your experience is quite relevant. What motivates you to work in Vietnam?', note: 'Nhà tuyển dụng hỏi tiếp về động lực. Hãy trình bày lý do và tình cảm với môi trường Việt Nam.' },
      'task-2': { vi: 'Rất thú vị. Công ty chúng tôi có đội ngũ đa văn hóa. Nếu có bất đồng văn hóa trong nhóm, bạn sẽ xử lý thế nào?', en: 'Very interesting. Our team is multicultural. How would you handle a cultural disagreement in the team?', note: 'Câu hỏi tình huống: hãy nêu cách bạn xử lý bất đồng văn hóa khi làm việc nhóm.' },
      'task-3': { vi: 'Cách tiếp cận rất cầu thị. Bạn có câu hỏi nào dành cho chúng tôi không?', en: 'A very open-minded approach. Do you have any questions for us?', note: 'Hãy đặt một câu hỏi thông minh về định hướng phát triển của công ty.' },
      'task-4': { vi: 'Câu hỏi hay. Trong 3 năm tới, công ty tập trung mở rộng sang thị trường Đông Nam Á và đầu tư mạnh vào chuyển đổi số. Vị trí này sẽ đóng vai trò quan trọng trong kế hoạch đó.', en: 'Good question. Over the next 3 years we will expand into Southeast Asia and invest heavily in digital transformation. This role will be key to that plan.', note: 'Nhà tuyển dụng đánh giá cao câu hỏi của bạn. Hoàn thành các nhiệm vụ!' },
    },
    nudge: {
      'task-1': { vi: 'Bạn có thể giới thiệu thêm về bản thân và kinh nghiệm chuyên môn của mình không?', en: 'Could you tell me more about yourself and your professional experience?', note: 'Hãy tự giới thiệu và nêu kinh nghiệm chuyên môn.' },
      'task-2': { vi: 'Điều gì thôi thúc bạn muốn làm việc lâu dài tại Việt Nam?', en: 'What drives you to build a long-term career in Vietnam?', note: 'Hãy trình bày động lực làm việc và tình cảm với Việt Nam.' },
      'task-3': { vi: 'Giả sử đồng nghiệp có cách làm việc khác bạn do khác biệt văn hóa, bạn sẽ làm gì?', en: 'Suppose a colleague works differently because of cultural differences—what would you do?', note: 'Hãy nêu cách xử lý bất đồng văn hóa trong làm việc nhóm.' },
      'task-4': { vi: 'Buổi phỏng vấn sắp kết thúc. Bạn có muốn hỏi gì về công ty không?', en: 'We are nearly done. Is there anything you would like to ask about the company?', note: 'Hãy hỏi về định hướng phát triển của công ty.' },
    },
    closing: { vi: 'Cảm ơn bạn đã tham gia buổi phỏng vấn. Chúng tôi sẽ liên hệ lại trong tuần tới.', en: 'Thank you for the interview. We will get back to you next week.', note: 'Bạn đã hoàn thành tất cả nhiệm vụ của kịch bản.' },
  },
};

const STOPWORDS = new Set([
  'va', 'cua', 'cho', 'voi', 'mot', 'cac', 'nhung', 'tai', 'den', 'trong', 'hoac', 'kem', 'de', 'la', 've',
  'khi', 'sau', 'truoc', 'nay', 'hom', 'bang', 'tieng', 'viet', 'hoi', 'noi', 'tra', 'loi', 'ngan', 'nguoi',
]);

const includesPhrase = (haystack, phrase) => (` ${haystack} `).includes(` ${phrase} `);

// Fallback for scenarios without their own keyword list (e.g. created by content staff).
// Ordered from specific to general: the first group whose `label` matches the objective
// decides which learner phrases count. The backend AI judge is the primary evaluator.
const INTENT_LEXICON = [
  { label: ['cho ngoi', 'ban trong', 'xep ban', 'chon ban'], phrases: ['cho ngoi', 'con cho', 'ban trong', 'con ban', 'ban nay', 'ban kia', 'ngoi day', 'ngoi o', 'ngoi ban', 'ngoi goc', 'ngoi duoc', 'seat', 'table'] },
  { label: ['khau vi', 'yeu cau dac biet', 'yeu cau rieng', 'gia vi', 'it hanh', 'it ot'], phrases: ['it hanh', 'khong hanh', 'them hanh', 'bot hanh', 'it ot', 'khong ot', 'them ot', 'khong cay', 'it cay', 'them cay', 'it ngot', 'khong ngot', 'it da', 'khong da', 'it muoi', 'khong rau', 'them rau', 'less', 'no onion', 'not spicy', 'scallion', 'scallions', 'chili'] },
  { label: ['thuong luong', 'tra gia', 'mac ca', 'giam gia', 'bot gia'], phrases: ['bot', 'giam', 're hon', 'dat qua', 'mac qua', 'hoi dat', 'gia mem', 'duoc khong', 'discount', 'cheaper', 'too expensive'] },
  { label: ['thanh toan', 'tra tien', 'tinh tien'], phrases: ['thanh toan', 'tra tien', 'tinh tien', 'gui tien', 'chuyen khoan', 'tien mat', 'quet ma', 'pay', 'cash', 'transfer'] },
  { label: ['chot', 'dong y mua', 'quyet dinh mua'], phrases: ['chot', 'lay', 'mua', 'dong y', 'lay luon', 'take it', 'deal', 'buy'] },
  { label: ['gia', 'tien', 'chi phi'], phrases: ['bao nhieu', 'gia', 'may tien', 'nhieu tien', 'how much', 'price', 'cost'] },
  { label: ['cam on'], phrases: ['cam on', 'thank'] },
  { label: ['tam biet', 'chao tam biet'], phrases: ['tam biet', 'hen gap lai', 'bye', 'see you'] },
  { label: ['chao', 'gioi thieu ban than'], phrases: ['xin chao', 'chao', 'hello', 'hi', 'toi la', 'em la', 'ten toi', 'ten em'] },
  { label: ['goi mon', 'dat mon', 'order'], phrases: ['cho toi', 'cho em', 'cho minh', 'cho chau', 'cho con', 'lay', 'mot bat', 'mot to', 'muon an', 'muon uong', 'order', 'i would like', 'i ll have'] },
  { label: ['hoi duong', 'chi duong', 'dia chi'], phrases: ['o dau', 'duong nao', 'di the nao', 'di sao', 'where', 'how do i get'] },
];

const intentMatched = (normalizedLabel, normalizedText) => {
  const group = INTENT_LEXICON.find(g => g.label.some(k => includesPhrase(normalizedLabel, k)));
  return Boolean(group && group.phrases.some(k => includesPhrase(normalizedText, k)));
};

/** Lowercase text that keeps Vietnamese accents (for honorifics such as "dạ", "ạ"). */
const accentedWords = (text = '') => String(text)
  .toLowerCase()
  .normalize('NFC')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const HAS_ACCENT = /[\u0080-￿]/;

const phraseHit = (phrase, texts) => {
  if (phrase === '?') return texts.original.includes('?');
  if (HAS_ACCENT.test(phrase)) return includesPhrase(texts.accented, phrase.normalize('NFC'));
  return includesPhrase(texts.normalized, phrase);
};

/** True when the message hits every group of the objective's rule. */
const ruleMatched = (groups, texts) => groups.every(group => group.some(phrase => phraseHit(phrase, texts)));

// Kiểm tra người học đã hoàn thành một mục tiêu hội thoại chưa.
const objectiveMatched = (scenarioId, objective, normalizedText, originalText = normalizedText) => {
  const groups = OBJECTIVE_RULES[scenarioId]?.[objective.id];
  if (groups) {
    return ruleMatched(groups, { normalized: normalizedText, accented: accentedWords(originalText), original: String(originalText) });
  }
  // Admin-created scenario. A label with several parts ("Chào hỏi và xác nhận chỗ ngồi") needs
  // every part done in the message: a greeting alone does not confirm a seat.
  const parts = objectiveParts(objective.label);
  return parts.length > 0 && parts.every(part => labelPartMatched(part, normalizedText));
};

/** Splits an objective label into the actions it asks for (on "và", "kèm", "trước khi", commas...). */
const objectiveParts = (label = '') => String(label)
  .replace(/\([^)]*\)/g, ' ')
  .split(/[,;]/)
  .flatMap(chunk => normalizeVi(chunk).split(/ (?:va|kem theo|kem|roi|truoc khi|sau khi|sau do|dong thoi|cung nhu) /))
  .map(part => part.trim())
  .filter(Boolean);

/** One part of an objective: its intent, or most of its meaningful words. */
const labelPartMatched = (part, normalizedText) => {
  if (intentMatched(part, normalizedText)) return true;
  const words = part.split(' ').filter(w => w.length >= 2 && !STOPWORDS.has(w));
  if (words.length === 0) return true;
  const hits = words.filter(w => includesPhrase(normalizedText, w)).length;
  // Offline fallback only: most of the words must appear, so a shared word or two
  // ("xin phép vào" vs "xin phép ra về") is not enough.
  return hits >= Math.max(Math.min(2, words.length), Math.ceil(words.length * 0.6));
};

/** Returns the merged list of completed objective ids strictly from keyword/intent matches. */
export const evaluateObjectives = (scenario, previousCompleted = [], userText = '') => {
  const objectives = scenario?.objectives || [];
  const completed = new Set(previousCompleted || []);
  const text = normalizeVi(userText);
  if (!text) return objectives.map(o => o.id).filter(objId => completed.has(objId));

  objectives.forEach(objective => {
    if (!completed.has(objective.id) && objectiveMatched(scenario.id, objective, text, userText)) {
      completed.add(objective.id);
    }
  });

  // Keep the original objective order.
  return objectives.map(o => o.id).filter(objId => completed.has(objId));
};

/**
 * Objectives done in a session. When the backend AI judged the turns (judgedByServer), its verdicts
 * are the only source: it judges by meaning. Keyword matching is only for the offline fallback.
 */
const completedObjectivesForSession = (scenario, session) => {
  const order = (scenario?.objectives || []).map(o => o.id);
  if (session?.judgedByServer) {
    const judged = new Set(session.aiCompletedTasks || []);
    return order.filter(objId => judged.has(objId));
  }
  return computeCompletedObjectivesFromMessages(scenario, session?.messages || [], session?.aiCompletedTasks);
};

// Tính các mục tiêu đã hoàn thành từ lịch sử tin nhắn.
const computeCompletedObjectivesFromMessages = (scenario, messages = [], extraCompleted = []) => {
  let completed = [...(extraCompleted || [])];
  (messages || []).forEach(msg => {
    if (msg?.sender === 'user') {
      completed = evaluateObjectives(scenario, completed, msg.text);
    }
  });
  return (scenario?.objectives || []).map(o => o.id).filter(objId => completed.includes(objId));
};

const scenarioDetailCache = new Map();

// Gộp kịch bản từ BE với dữ liệu mặc định.
const mergeScenarioItem = (item) => {
  const cached = item?.id ? (scenarioDetailCache.get(String(item.id)) || {}) : {};
  const existing = SCENARIOS.find(s => s.id === item.id) || {};
  const base = { ...existing, ...cached };
  const rawObjectives = Array.isArray(item.objectives) && item.objectives.length > 0 ? item.objectives : (base.objectives || []);
  const normalizedObjectives = rawObjectives.map((obj, idx) => (typeof obj === 'string' ? { id: `task-${idx + 1}`, label: obj, completed: false } : { id: obj?.id || `task-${idx + 1}`, label: obj?.label || String(obj || ''), labelVi: obj?.labelVi, labelEn: obj?.labelEn, completed: Boolean(obj?.completed) }));
  const rawHints = Array.isArray(item.vocabularyHints) && item.vocabularyHints.length > 0 ? item.vocabularyHints : (base.vocabularyHints || []);
  const normalizedHints = rawHints.map(h => (typeof h === 'string' ? { word: h, meaning: '' } : { word: h?.word || '', meaning: h?.meaning || '' }));
  const topicObj = SCENARIO_TOPICS.find(t => t.id === (item.topic || base.topic));
  const levelObj = SCENARIO_LEVELS.find(l => l.id === (item.level || base.level));
  const resolvedCover = item.coverImage || base.coverImage || item.thumbnail || base.thumbnail || '';
  const resolvedThumb = item.thumbnail || base.thumbnail || item.coverImage || base.coverImage || '';
  return {
    ...base,
    ...item,
    title: item.title || item.titleVi || base.title || 'Kịch bản giao tiếp',
    overview: item.overview || item.overviewVi || base.overview || '',
    destination: item.destination || item.destinationVi || base.destination || 'Việt Nam',
    difficulty: item.difficulty || item.difficultyVi || base.difficulty || 'Trung bình',
    duration: item.duration || item.durationVi || base.duration || '5-10 phút',
    thumbnail: resolvedThumb,
    coverImage: resolvedCover,
    topicLabel: item.topicLabel || base.topicLabel || (topicObj ? topicObj.label.replace(/^[^\s]+\s/, '') : (item.topic || '')),
    levelLabel: item.levelLabel || base.levelLabel || (levelObj ? levelObj.label.replace(' - ', ' • ') : (item.level || '')),
    aiRole: item.aiRole?.name ? { ...(base.aiRole || {}), ...item.aiRole } : (base.aiRole || { name: 'Nhân vật AI', role: 'Người bản xứ', avatar: '🎭', tone: 'Thân thiện', initialGreeting: 'Xin chào bạn!' }),
    learnerRole: item.learnerRole?.role ? { ...(base.learnerRole || {}), ...item.learnerRole } : (base.learnerRole || { role: 'Người học tiếng Việt', context: '' }),
    objectives: normalizedObjectives,
    vocabularyHints: normalizedHints,
    culturalTip: item.culturalTip || item.culturalTipVi || base.culturalTip || '',
  };
};

if (typeof window !== 'undefined') {
  axiosClient.get('/api/ai/scenarios')
    .then(res => {
      const list = res?.result ?? res;
      if (Array.isArray(list)) {
        const map = new Map();
        list.forEach(item => {
          if (!item?.id) return;
          const merged = mergeScenarioItem(item);
          map.set(item.id, merged);
        });
        dynamicScenarios = Array.from(map.values()).filter(s => s.status === 'ACTIVE');
      }
    })
    .catch(() => {});
}

const SCENARIO_LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** Position of a scenario level in A1 → C2 (uses the first CEFR code, e.g. "A2-B1" → A2); unknown levels go last. */
function scenarioLevelRank(level) {
  const code = String(level || '').toUpperCase().match(/[ABC][12]/)?.[0];
  const rank = SCENARIO_LEVEL_ORDER.indexOf(code);
  return rank === -1 ? SCENARIO_LEVEL_ORDER.length : rank;
}

// Dịch vụ hội thoại nhập vai với AI.
export const aiRoleplayService = {
  getLevels() {
    return SCENARIO_LEVELS;
  },

  getTopics() {
    return SCENARIO_TOPICS;
  },

  // Danh sách kịch bản theo bộ lọc, sắp xếp A1 → C2.
  listScenarios({ search = '', level = 'all', topic = 'all' } = {}) {
    let result = [...dynamicScenarios];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        s =>
          s.title.toLowerCase().includes(q) ||
          (s.overview || '').toLowerCase().includes(q) ||
          (s.destination || '').toLowerCase().includes(q)
      );
    }

    if (level && level !== 'all') {
      result = result.filter(s => s.level === level);
    }

    if (topic && topic !== 'all') {
      result = result.filter(s => s.topic === topic);
    }

    // Easiest first: A1 → C2 (stable, so scenarios of one level keep their server order).
    return result.sort((left, right) => scenarioLevelRank(left.level) - scenarioLevelRank(right.level));
  },

  resolveScenarioId(id) {
    if (!id || typeof id !== 'string') return '';
    const trimmed = id.trim();
    if (!trimmed) return '';
    if (scenarioDetailCache.has(trimmed)) return trimmed;
    const direct = dynamicScenarios.find(s => s.id === trimmed) || SCENARIOS.find(s => s.id === trimmed);
    if (direct) return direct.id;
    // Keep compatibility with legacy roleplay-<scenarioId>-<hash> session identifiers only
    if (trimmed.startsWith('roleplay-')) {
      const stripped = trimmed.replace(/^roleplay-/, '');
      const candidate1 = stripped.replace(/-[a-f0-9]{8}$/i, '');
      const match1 = scenarioDetailCache.get(candidate1) || dynamicScenarios.find(s => s.id === candidate1) || SCENARIOS.find(s => s.id === candidate1);
      if (match1) return match1.id;
      const candidate2 = stripped.replace(/-[^-]+$/, '');
      const match2 = scenarioDetailCache.get(candidate2) || dynamicScenarios.find(s => s.id === candidate2) || SCENARIOS.find(s => s.id === candidate2);
      if (match2) return match2.id;
    }
    return trimmed;
  },

  getScenarioExact(id) {
    if (!id || typeof id !== 'string') return null;
    const key = id.trim();
    if (!key) return null;
    if (scenarioDetailCache.has(key)) return scenarioDetailCache.get(key);
    return dynamicScenarios.find(s => s.id === key) || SCENARIOS.find(s => s.id === key) || null;
  },

  getScenario(id) {
    const resolvedId = this.resolveScenarioId(id);
    if (!resolvedId) return null;
    return this.getScenarioExact(resolvedId);
  },

  async fetchScenarioDetail(id, options = {}) {
    const trimmedId = typeof id === 'string' ? id.trim() : '';
    if (!trimmedId) {
      const err = new Error('Scenario ID is required');
      err.status = 400;
      throw err;
    }
    const res = await axiosClient.get(
      `/api/ai/scenarios/${encodeURIComponent(trimmedId)}`,
      options,
    );
    const data = res?.result ?? res;
    if (!data || String(data.id) !== String(trimmedId)) {
      const err = new Error('Scenario not found');
      err.status = 404;
      throw err;
    }
    const normalized = mergeScenarioItem(data);
    scenarioDetailCache.set(String(normalized.id), normalized);
    if (normalized.status === 'ACTIVE') {
      const idx = dynamicScenarios.findIndex(s => s.id === normalized.id);
      if (idx >= 0) {
        dynamicScenarios = dynamicScenarios.map((item, i) => (i === idx ? normalized : item));
      } else {
        dynamicScenarios = [...dynamicScenarios, normalized];
      }
    }
    return normalized;
  },

  async fetchScenarios() {
    return this.fetchActiveScenarios();
  },

  async fetchActiveScenarios() {
    try {
      const res = await axiosClient.get('/api/ai/scenarios');
      const list = res?.result ?? res;
      if (Array.isArray(list)) {
        const map = new Map();
        list.forEach(item => {
          if (!item?.id) return;
          map.set(item.id, mergeScenarioItem(item));
        });
        dynamicScenarios = Array.from(map.values()).filter(s => s.status === 'ACTIVE');
      }
    } catch {
      // fallback
    }
    return dynamicScenarios;
  },

  // Đọc / lưu phiên hội thoại trên máy.
  getRoleplaySession(scenarioId) {
    const resolvedId = this.resolveScenarioId(scenarioId);
    const scenario = this.getScenario(resolvedId);
    try {
      const stored = localStorage.getItem(getRoleplaySessionKey(resolvedId)) || (resolvedId !== scenarioId ? localStorage.getItem(getRoleplaySessionKey(scenarioId)) : null);
      if (stored) {
        const parsed = JSON.parse(stored);
        const userTurns = (parsed.messages || []).filter(m => m?.sender === 'user').length;
        const isCorruptedUntouchedGreeting = Boolean(
          scenario &&
          userTurns === 0 &&
          parsed.messages?.length === 1 &&
          parsed.messages[0]?.sender === 'ai' &&
          (parsed.scenarioId !== resolvedId || (resolvedId !== 'goi-mon-pho-ha-noi' && parsed.scenarioTitle && scenario.title && parsed.scenarioTitle !== scenario.title)),
        );
        if (!isCorruptedUntouchedGreeting) {
          const completed = completedObjectivesForSession(scenario, parsed);
          const prevCompleted = parsed.completedTasks || [];
          const totalObjectives = (scenario?.objectives || []).length;
          const changed = completed.length !== prevCompleted.length
            || completed.some((objId, idx) => objId !== prevCompleted[idx]);
          if (changed || (parsed.completionReported && totalObjectives > 0 && completed.length < totalObjectives)) {
            parsed.completedTasks = completed;
            if (totalObjectives > 0 && completed.length < totalObjectives) {
              parsed.completionReported = false;
            }
            this.saveRoleplaySession(resolvedId, parsed);
          }
          return parsed;
        }
      }
    } catch {
      // fallback
    }

    const aiRole = scenario?.aiRole || { name: 'Nhân vật AI', avatar: '🎭', initialGreeting: 'Xin chào bạn!' };
    const title = scenario?.title || resolvedId || 'Kịch bản giao tiếp';

    // Default new session
    const defaultGreetingTranslation = resolvedId === 'goi-mon-pho-ha-noi'
      ? 'Hello! Our stall has an empty table in the corner, please take a seat! Would you like rare, cooked, or brisket beef pho today?'
      : (aiRole.initialGreetingTranslation || '');
    const defaultGreetingExplanation = resolvedId === 'goi-mon-pho-ha-noi'
      ? 'Cô Mai chào đón niềm nở và hỏi bạn muốn ăn loại phở bò nào. Bạn có thể chọn loại phở mình thích và yêu cầu lượng hành/ớt.'
      : (aiRole.initialGreetingExplanation || `${aiRole.name} mở đầu cuộc trò chuyện theo đúng ngữ cảnh "${title}".`);

    const session = {
      scenarioId: resolvedId,
      scenarioTitle: title,
      startTime: new Date().toISOString(),
      messages: [
        {
          id: `rp-${Date.now()}-ai-0`,
          sender: 'ai',
          name: aiRole.name,
          avatar: aiRole.avatar,
          text: aiRole.initialGreeting || 'Xin chào bạn!',
          translation: defaultGreetingTranslation,
          explanation: defaultGreetingExplanation,
          timestamp: new Date().toISOString(),
        },
      ],
      completedTasks: [],
    };
    if (scenario) {
      this.saveRoleplaySession(resolvedId, session);
    }
    return session;
  },

  saveRoleplaySession(scenarioId, session) {
    try {
      localStorage.setItem(getRoleplaySessionKey(scenarioId), JSON.stringify(session));
    } catch (e) {
      console.error('Failed to save roleplay session', e);
    }
  },

  // Bắt đầu phiên hội thoại mới.
  async initRoleplaySession(scenarioId) {
    const owner = getCurrentUserStorageKey();
    const id = this.resolveScenarioId(scenarioId);
    if (!localStorage.getItem('token')) return this.getRoleplaySession(id);
    const key = getRoleplaySessionKey(id);
    if (starts.has(key)) return starts.get(key);

    const request = (async () => {
      let session = this.getRoleplaySession(id);
      if (session.backendSessionId) {
        const valid = await ownsSession(session, owner);
        if (valid) return session;
        if (session.completionReported) return session;
      }
      checkOwner(owner);
      localStorage.removeItem(key);
      session = this.getRoleplaySession(id);
      const res = await axiosClient.post(`/api/ai/roleplay/start/${id}`, undefined, rpConfig);
      checkOwner(owner);
      const newId = res?.result?.id || res?.id;
      if (!newId) throw staleError();
      session.backendSessionId = newId;
      this.saveRoleplaySession(id, session);
      return session;
    })();

    starts.set(key, request);
    try {
      return await request;
    } finally {
      starts.delete(key);
    }
  },

  resetRoleplaySession(scenarioId) {
    localStorage.removeItem(getRoleplayResultKey(scenarioId));
    localStorage.removeItem(getRoleplaySessionKey(scenarioId));
    return this.getRoleplaySession(scenarioId);
  },

  /**
   * Hints for the first objective not done yet; every hint fully completes that objective.
   * `completedTasks` is the session's list; `_messagesCount` is kept for older callers.
   */
  getSuggestions(scenarioId, _messagesCount, completedTasks) {
    const resolvedId = this.resolveScenarioId(scenarioId);
    const scenario = this.getScenario(resolvedId);
    const byTask = OBJECTIVE_SUGGESTIONS[resolvedId];
    if (byTask) {
      const done = new Set(Array.isArray(completedTasks) ? completedTasks : []);
      const next = (scenario?.objectives || []).find(o => !done.has(o.id) && byTask[o.id]);
      return next ? byTask[next.id] : byTask.done;
    }

    // Scenario made by content staff: the backend AI writes hints for its next unfinished objective.
    const serverHints = this.getRoleplaySession(resolvedId)?.serverSuggestions;
    if (Array.isArray(serverHints) && serverHints.length > 0) return serverHints;

    // Default suggestions derived from scenario vocabulary hints if present
    if (Array.isArray(scenario?.vocabularyHints) && scenario.vocabularyHints.length >= 2) {
      return scenario.vocabularyHints.slice(0, 2).map(h => ({
        text: h.word,
        meaning: h.meaning || 'Suggested expression for this scenario',
      }));
    }

    return [
      { text: 'Dạ đúng rồi ạ, nhờ anh/chị hướng dẫn tiếp giúp nhé!', meaning: 'Yes, that is right—please guide me on the next step!' },
      { text: 'Cảm ơn nhiều nhé, vậy bước tiếp theo cần làm gì ạ?', meaning: 'Thank you very much—what should we do next?' },
    ];
  },

  // Gửi tin nhắn của người học và nhận phản hồi AI.
  // userMsgId: id của tin nhắn đã hiện sẵn trên màn hình, để khi có trả lời tin đó không bị vẽ lại.
  async sendRoleplayMessage(scenarioId, userText, userMsgId = null) {
    const session = this.getRoleplaySession(scenarioId);
    const scenario = this.getScenario(scenarioId);

    const userMsg = {
      id: userMsgId || `rp-${Date.now()}-u`,
      sender: 'user',
      text: userText.trim(),
      timestamp: new Date().toISOString(),
    };

    // Roleplay pages can be opened by guests. Avoid sending an unauthenticated
    // request to the protected backend; logged-in learners still get the real
    // AI response and the axios client can refresh an expired token.
    if (localStorage.getItem('token')) {
      const owner = getCurrentUserStorageKey();
      const resolvedId = this.resolveScenarioId(scenarioId);

      const postMessage = async (targetSession) => {
        const apiRes = await axiosClient.post(
          `/api/ai/roleplay/sessions/${targetSession.backendSessionId}/messages`,
          {
            text: userMsg.text,
            mode: 'roleplay',
            provider: AI_PROVIDER,
            model: AI_MODEL,
            scenarioId: resolvedId,
            language: detectInputLanguage(userMsg.text),
            scenarioContext: buildRoleplayContext(scenario, targetSession, detectInputLanguage(userMsg.text)),
          },
          { ...rpConfig, timeout: AI_REQUEST_TIMEOUT_MS },
        );
        checkOwner(owner);
        const response = normalizeAiPayload(unwrapAiPayload(apiRes));
        const responseText = getAiText(response);
        if (!responseText) {
          throw new Error(bilingualLabel('AI chưa phản hồi. Vui lòng thử lại.', 'AI did not respond. Please try again.'));
        }

        const nextMessages = [...(targetSession.messages || []), userMsg, {
          id: response.id || `rp-${Date.now()}-ai`,
          sender: 'ai',
          name: scenario.aiRole.name,
          avatar: scenario.aiRole.avatar,
          text: responseText,
          translation: response.translation || '',
          explanation: response.explanation || '',
          timestamp: response.timestamp || new Date().toISOString(),
        }];
        const objectiveIds = new Set((scenario.objectives || []).map(o => o.id));
        const aiCompletedTasks = [...new Set([
          ...(targetSession.judgedByServer ? (targetSession.aiCompletedTasks || []) : []),
          ...(Array.isArray(response.completedTasks) ? response.completedTasks : []),
        ])].filter(taskId => objectiveIds.has(taskId));
        const judgedSession = { ...targetSession, judgedByServer: true, aiCompletedTasks };
        const updatedSession = {
          ...targetSession,
          backendSessionId: targetSession.backendSessionId,
          messages: nextMessages,
          judgedByServer: true,
          aiCompletedTasks,
          completedTasks: completedObjectivesForSession(scenario, judgedSession),
          serverSuggestions: (Array.isArray(response.suggestions) ? response.suggestions : [])
            .filter(item => item && typeof item.text === 'string' && item.text.trim())
            .slice(0, 2)
            .map(item => ({ text: item.text.trim(), meaning: item.meaning || '' })),
        };
        this.saveRoleplaySession(resolvedId, updatedSession);
        return {
          userMsg,
          aiMsg: updatedSession.messages[updatedSession.messages.length - 1],
          session: updatedSession,
        };
      };

      let activeSession = session;
      if (!activeSession.backendSessionId) {
        activeSession = await this.initRoleplaySession(resolvedId);
      }

      try {
        return await postMessage(activeSession);
      } catch (error) {
        const status = error?.status ?? error?.response?.status;
        if (status === 403 || status === 404) {
          let stillOwned;
          try {
            stillOwned = await ownsSession(activeSession, owner);
          } catch {
            throw error;
          }
          if (!stillOwned) {
            checkOwner(owner);
            localStorage.removeItem(getRoleplaySessionKey(resolvedId));
            const recoveredSession = await this.initRoleplaySession(resolvedId);
            return await postMessage(recoveredSession);
          }
        }
        throw error;
      }
    }

    // Simulate smart roleplay response
    await new Promise(r => setTimeout(r, 400));

    const isEn = detectInputLanguage(userMsg.text) === 'en';
    let aiText;
    let translation;
    let explanation;

    // Offline: judge this message with the strict rules, then let the character react to it.
    const completedBefore = completedObjectivesForSession(scenario, session);
    const completedAfter = evaluateObjectives(scenario, completedBefore, userMsg.text);
    const newlyDone = completedAfter.filter(taskId => !completedBefore.includes(taskId));
    if (session.judgedByServer && newlyDone.length) {
      session.aiCompletedTasks = [...new Set([...(session.aiCompletedTasks || []), ...newlyDone])];
    }
    const script = FALLBACK_SCRIPT[scenario.id];
    if (script) {
      const pending = (scenario.objectives || []).find(o => !completedAfter.includes(o.id));
      const line = newlyDone.length
        ? script.reply[newlyDone[newlyDone.length - 1]]
        : (pending ? script.nudge[pending.id] : script.closing);
      const chosen = line || script.closing;
      aiText = isEn ? chosen.en : chosen.vi;
      translation = chosen.en;
      explanation = chosen.note;
    } else {
      // Scenario without a script (created by content staff): short, pronoun-free lines that work
      // for any character, and the explanation tells the learner what to do next.
      const pending = (scenario.objectives || []).find(o => !completedAfter.includes(o.id));
      if (!pending) {
        aiText = isEn ? 'Great, that is everything. Thank you!' : 'Vậy là xong hết rồi nhé, cảm ơn nha!';
        translation = 'Great, that is everything. Thank you!';
        explanation = 'Bạn đã hoàn thành tất cả mục tiêu. Bấm "Hoàn tất & Nhận đánh giá" để nhận đánh giá.';
      } else if (newlyDone.length) {
        aiText = isEn ? 'Alright, got it! What else?' : 'Được rồi nhé! Còn gì nữa không?';
        translation = 'Alright, got it! What else?';
        explanation = `Tốt lắm! Mục tiêu tiếp theo: ${pending.label}.`;
      } else {
        aiText = isEn ? 'Hmm, could you say that a bit more clearly?' : 'Ơ, nói rõ hơn một chút được không?';
        translation = 'Hmm, could you say that a bit more clearly?';
        explanation = `Câu vừa rồi chưa hoàn thành mục tiêu nào. Hãy thử: ${pending.label}.`;
      }
    }

    const aiMsg = {
      id: `rp-${Date.now()}-ai`,
      sender: 'ai',
      name: scenario.aiRole.name,
      avatar: scenario.aiRole.avatar,
      text: aiText,
      translation,
      explanation,
      timestamp: new Date().toISOString(),
    };

    session.messages.push(userMsg, aiMsg);
    session.completedTasks = completedObjectivesForSession(scenario, session);
    this.saveRoleplaySession(scenarioId, session);

    return { userMsg, aiMsg, session };
  },

  // Kết thúc hội thoại và lưu điểm. Phần AI nhận xét từng câu mất nhiều giây nên không chờ ở đây:
  // trang kết quả sẽ tự gọi reviewRoleplay sau khi mở.
  async finishRoleplayAndGetResult(scenarioId) {
    const resolvedId = this.resolveScenarioId(scenarioId);
    const key = getRoleplaySessionKey(resolvedId);
    if (finishes.has(key)) return finishes.get(key);
    const task = (async () => {
      await this.reportCompletion(resolvedId);
      const result = this.withOfficialScore(resolvedId, this.buildRoleplayResult(resolvedId));

      // getResult đọc theo id đã chuẩn hóa, nên phải lưu đúng khóa đó để không hiện kết quả của lần trước.
      localStorage.setItem(getRoleplayResultKey(resolvedId), JSON.stringify(result));
      return result;
    })();
    finishes.set(key, task);
    try {
      return await task;
    } finally {
      finishes.delete(key);
    }
  },

  /**
   * Ask the backend to review the learner's actual messages and merge the corrections
   * (each one quotes a sentence the learner really sent) into the result.
   */
  async reviewRoleplay(scenarioId, baseResult) {
    const resolvedId = this.resolveScenarioId(scenarioId);
    const result = baseResult || this.getResult(scenarioId);
    const session = this.getRoleplaySession(resolvedId);
    const userTurns = (session.messages || []).filter(m => m.sender === 'user').length;
    if (!session.backendSessionId || userTurns === 0) {
      return { ...result, reviewed: true, reviewUnavailable: userTurns > 0 };
    }
    const reviewKey = `${session.backendSessionId}:${userTurns}`;
    try {
      if (!pendingReviews.has(reviewKey)) {
        pendingReviews.set(reviewKey, axiosClient
          .post(`/api/ai/roleplay/sessions/${session.backendSessionId}/review`)
          .finally(() => pendingReviews.delete(reviewKey)));
      }
      const res = await pendingReviews.get(reviewKey);
      const review = res?.result ?? res;
      if (!review || review.reviewed !== true) {
        return { ...result, reviewed: false, reviewUnavailable: true };
      }
      const merged = {
        ...result,
        corrections: Array.isArray(review.corrections) ? review.corrections : [],
        aiFeedback: review.aiFeedback || result.aiFeedback,
        aiFeedbackVi: undefined,
        aiFeedbackEn: undefined,
        reviewed: true,
        reviewUnavailable: false,
      };
      localStorage.setItem(getRoleplayResultKey(resolvedId), JSON.stringify(merged));
      return merged;
    } catch (err) {
      console.warn('[AI Roleplay] Could not review session:', err?.message);
      return { ...result, reviewed: false, reviewUnavailable: true };
    }
  },

  buildRoleplayResult(scenarioId) {
    const resolvedId = this.resolveScenarioId(scenarioId);
    const session = this.getRoleplaySession(resolvedId);
    const scenario = this.getScenario(resolvedId);

    const userMessages = (session?.messages || []).filter(m => m.sender === 'user');
    const taskCount = (scenario?.objectives || []).length;
    const completedCount = Math.min(taskCount, (session?.completedTasks || []).length);
    const objectiveRatio = taskCount > 0 ? completedCount / taskCount : 0;
    const allTexts = userMessages.map(m => String(m.text || '').trim()).filter(Boolean);
    const joinedNormalized = normalizeVi(allTexts.join(' '));
    const words = joinedNormalized ? joinedNormalized.split(' ').filter(Boolean) : [];
    const uniqueWords = new Set(words);
    const avgWordsPerTurn = userMessages.length > 0 ? words.length / userMessages.length : 0;

    const fluencyScore = userMessages.length === 0 ? 0 : Math.min(98, Math.max(35, Math.min(35, userMessages.length * 8) + Math.min(30, Math.round(avgWordsPerTurn * 3)) + Math.round(objectiveRatio * 35)));
    const hints = scenario?.vocabularyHints || [];
    const matchedHints = hints.filter(h => normalizeVi(h.word).split(' ').filter(w => w.length >= 2 && !STOPWORDS.has(w)).some(hw => includesPhrase(joinedNormalized, hw))).length;
    const hintRatio = hints.length > 0 ? matchedHints / hints.length : objectiveRatio;
    const vocabScore = userMessages.length === 0 ? 0 : Math.min(98, Math.max(35, 30 + Math.round(hintRatio * 30) + Math.min(40, uniqueWords.size * 2)));
    const hasDiacritics = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i.test(allTexts.join(' '));
    const fullSentenceRatio = userMessages.length > 0 ? allTexts.filter(t => t.split(/\s+/).length >= 4).length / userMessages.length : 0;
    const grammarScore = userMessages.length === 0 ? 0 : Math.min(97, Math.max(35, 35 + Math.round(fullSentenceRatio * 30) + (hasDiacritics ? 15 : 4) + Math.round(objectiveRatio * 17)));
    const politeTokens = ['da', 'a', 'vang', 'cam on', 'xin', 'nhe', 'nha', 'co', 'chu', 'bac', 'chi', 'anh', 'em', 'chau', 'con'];
    const usedPoliteCount = politeTokens.filter(tok => includesPhrase(joinedNormalized, tok)).length;
    const cultureScore = userMessages.length === 0 ? 0 : Math.min(99, Math.max(40, 42 + Math.min(35, usedPoliteCount * 7) + Math.round(objectiveRatio * 22)));
    const totalScore = Math.round((fluencyScore + vocabScore + grammarScore + cultureScore) / 4);
    const scenarioTitle = scenario?.title || session?.scenarioTitle || resolvedId || 'Kịch bản Roleplay';

    const result = {
      sessionId: `session-${scenarioId}-${Date.now()}`,
      scenarioId: resolvedId || scenarioId,
      scenarioTitle,
      level: scenario?.levelLabel || '',
      completedDate: new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      totalScore,
      rating: totalScore >= 90 ? 'Xuất sắc' : totalScore >= 80 ? 'Rất tốt' : totalScore >= 65 ? 'Khá tốt' : totalScore >= 50 ? 'Đạt yêu cầu' : 'Cần cố gắng thêm',
      stats: {
        fluency: fluencyScore,
        vocabulary: vocabScore,
        grammar: grammarScore,
        culture: cultureScore,
      },
      completedTasksRatio: `${completedCount}/${taskCount}`,
      aiFeedback: userMessages.length === 0
        ? `Bạn chưa gửi câu nào trong kịch bản "${scenarioTitle}".`
        : `Trong kịch bản "${scenarioTitle}", bạn đã nói ${userMessages.length} lượt và hoàn thành ${completedCount}/${taskCount} mục tiêu.`,
      // Corrections only ever come from the backend review of the learner's real messages
      // (see reviewRoleplay). Never fill this with sample sentences.
      corrections: [],
      reviewed: false,
      practicedExpressions: hints
        .filter(h => normalizeVi(h.word).split(' ').filter(w => w.length >= 2 && !STOPWORDS.has(w)).some(hw => includesPhrase(joinedNormalized, hw)))
        .map(vh => ({ phrase: vh.word, meaning: vh.meaning })),
      nextScenario: dynamicScenarios.find(s => s.id !== resolvedId) || SCENARIOS.find(s => s.id !== resolvedId) || null,
    };

    return result;
  },

  getResult(scenarioId) {
    const resolvedId = this.resolveScenarioId(scenarioId);
    try {
      const stored = localStorage.getItem(getRoleplayResultKey(resolvedId)) || (resolvedId !== scenarioId ? localStorage.getItem(getRoleplayResultKey(scenarioId)) : null);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed) {
          // Results saved before reviews existed carried hardcoded sample corrections: drop them.
          if (parsed.reviewed === undefined) {
            parsed.corrections = [];
            parsed.reviewed = false;
          }
          if (scenarioId && String(scenarioId).startsWith('roleplay-')) {
            parsed.sessionId = scenarioId;
          }
          return parsed;
        }
      }
    } catch {
      // fallback
    }
    const result = this.buildRoleplayResult(scenarioId);
    localStorage.setItem(getRoleplayResultKey(resolvedId), JSON.stringify(result));
    return result;
  },

  isProgressComplete(scenarioId, session = this.getRoleplaySession(scenarioId)) {
    const scenario = this.getScenario(scenarioId);
    const total = scenario?.objectives?.length || 0;
    return total > 0 && (session?.completedTasks?.length || 0) >= total;
  },

  /**
   * Report a finished roleplay to the backend exactly once per local session,
   * so Admin "Lượt hoàn thành" increases by 1 per real completion.
   */
  /**
   * Ask the backend to record the completion. The backend checks the practice (real turns, every
   * objective done), computes the score and rewards once; the client sends no score.
   * Guests are not recorded.
   */
  async reportCompletion(scenarioId) {
    const session = this.getRoleplaySession(scenarioId);
    if (session.completionReported) return { alreadyReported: true };
    if (!localStorage.getItem('token') || !session.backendSessionId) return null;

    // Mark first to avoid double posts from concurrent triggers (auto 100% + button).
    this.saveRoleplaySession(scenarioId, { ...session, completionReported: true, completionReportedAt: new Date().toISOString() });
    try {
      const res = await axiosClient.post(`/api/ai/roleplay/sessions/${session.backendSessionId}/finish`);
      const official = res?.result ?? res;
      const latest = this.getRoleplaySession(scenarioId);
      this.saveRoleplaySession(scenarioId, { ...latest, officialResult: official });
      return official;
    } catch (err) {
      // Not complete yet on the backend, or unreachable: allow a later try.
      const latest = this.getRoleplaySession(scenarioId);
      this.saveRoleplaySession(scenarioId, { ...latest, completionReported: false });
      console.warn('[AI Roleplay] Completion not recorded:', err?.message);
      return null;
    }
  },

  /** Replace the local estimate with the score the backend recorded, when there is one. */
  withOfficialScore(scenarioId, result) {
    const official = this.getRoleplaySession(scenarioId)?.officialResult;
    if (!official || typeof official.totalScore !== 'number') return { ...result, officialScore: false };
    const totalScore = official.totalScore;
    return {
      ...result,
      totalScore,
      stats: official.stats ? { ...result.stats, ...official.stats } : result.stats,
      rating: totalScore >= 90 ? 'Xuất sắc' : totalScore >= 80 ? 'Rất tốt' : totalScore >= 65 ? 'Khá tốt' : totalScore >= 50 ? 'Đạt yêu cầu' : 'Cần cố gắng thêm',
      officialScore: true,
    };
  },

  // Dịch một tin nhắn.
  async translateMessage(scenarioId, msgId, text) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return null;
    const res = await axiosClient.post('/api/ai/roleplay/translate', { text: cleanText });
    const translation = (res?.result?.translation || res?.translation || '').trim();
    if (!translation) return null;
    const resolvedId = this.resolveScenarioId(scenarioId);
    const session = this.getRoleplaySession(resolvedId);
    const updatedSession = {
      ...session,
      messages: (session.messages || []).map((m) => (m.id === msgId ? { ...m, translation } : m)),
    };
    this.saveRoleplaySession(resolvedId, updatedSession);
    return { translation, session: updatedSession };
  },

  // Đồng bộ trạng thái hoàn thành lên BE.
  async syncCompletion(scenarioId) {
    return this.reportCompletion(scenarioId);
  },
};

