// AI Roleplay & Scenarios Service (Người 4: /ai-scenarios, /ai-scenarios/:id, /ai-roleplay/:id, /ai-sessions/:id/result)

import axiosClient from '../../../shared/api/axiosClient.js';
import { detectInputLanguage, getCurrentUserStorageKey } from './aiTutorService.js';

export const SCENARIO_LEVELS = [
  { id: 'all', label: 'Tất cả trình độ', labelVi: 'Tất cả trình độ', labelEn: 'All Levels' },
  { id: 'A1', label: 'A1 - Sơ cấp 1', labelVi: 'A1 - Sơ cấp 1', labelEn: 'A1 - Beginner 1' },
  { id: 'A2', label: 'A2 - Sơ cấp 2', labelVi: 'A2 - Sơ cấp 2', labelEn: 'A2 - Beginner 2' },
  { id: 'B1', label: 'B1 - Trung cấp 1', labelVi: 'B1 - Trung cấp 1', labelEn: 'B1 - Intermediate 1' },
  { id: 'B2', label: 'B2 - Trung cấp 2', labelVi: 'B2 - Trung cấp 2', labelEn: 'B2 - Intermediate 2' },
  { id: 'C1', label: 'C1 - Nâng cao', labelVi: 'C1 - Nâng cao', labelEn: 'C1 - Advanced' },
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

const OBJECTIVE_KEYWORDS = {
  'goi-mon-pho-ha-noi': {
    'task-1': ['xin chao', 'chao co', 'chao bac', 'ban trong', 'cho ngoi', 'ngoi day', 'ngoi ban', 'ngoi goc', 'empty table', 'seat'],
    'task-2': ['pho bo', 'bat pho', 'pho tai', 'pho chin', 'tai chin', 'nam gau', 'it hanh', 'khong hanh', 'it ot', 'khong cay', 'khong ot', 'beef pho', 'scallion'],
    'task-3': ['tra da', 'quay', 'sua dau', 'do uong', 'coc tra', 'ly tra', 'nuoc ngot', 'trung chan', 'them chanh', 'iced tea', 'dough sticks'],
    'task-4': ['bao nhieu tien', 'het bao nhieu', 'het tat ca', 'thanh toan', 'tinh tien', 'gui tien', 'gui co', 'tien mat', 'chuyen khoan', 'how much', 'bill'],
  },
  'tra-gia-cho-ben-thanh': {
    'task-1': ['bao nhieu', 'gia the nao', 'gia ca', 'ban sao', 'may tram', 'how much', 'price'],
    'task-2': ['bot cho', 'bot em', 'bot chut', 'bot xiu', 'giam gia', 'dat qua', 'mac qua', 'hoi cao', 're hon', 'gia mem', 'mo hang', 'lay hen', 'discount', 'expensive'],
    'task-3': ['hai cai', '2 cai', 'hai mon', '2 mon', 'hai goi', '2 goi', 'lay hai', 'lay 2', 'mua hai', 'mua 2', 'mua them', 'combo', 'gia huu nghi', 'two hats', 'buy 2'],
    'task-4': ['chot gia', 'chot luon', 'dong y', 'lay luon', 'thanh toan', 'tinh tien', 'gui chi', 'tra tien', 'chuyen khoan', 'deal', 'pay'],
  },
  'bat-xe-om-cong-nghe': {
    'task-1': [
      'mac ao', 'ao trang', 'ao den', 'ao xanh', 'ao do', 'ao vang', 'ao khoac', 'ao phong', 'ao so mi',
      'mau trang', 'mau den', 'mau xanh', 'mau do', 'trang phuc', 'deo balo',
      'dung o', 'dung ngay', 'dung canh', 'dung truoc', 'truoc cong', 'cong chinh', 'ngay cong',
      'tram xe', 'xe bus', 'xe buyt', 'ben xe', 'cay atm', 'goc duong', 'via he',
      'white shirt', 'wearing', 'standing', 'bus stop', 'front of the gate',
    ],
    'task-2': [
      'bien so', 'so xe', '29 b1', '59 x1', 'khop tren app', 'khop voi tren app', 'khop voi app',
      'mu bao hiem', 'non bao hiem', 'doi mu', 'doi non', 'muon mu',
      'license plate', 'helmet',
    ],
    'task-3': [
      'ket xe', 'tac duong', 'bi tac', 'hay tac', 'dong xe', 'duong xa', 'duong dong', 'duong len', 'gio cao diem',
      'thoi tiet', 'troi nang', 'troi mua', 'troi mat', 'nong qua', 'lanh qua',
      'traffic', 'weather',
    ],
    'task-4': [
      'ma qr', 'quet ma', 'quet qr', 'qr', 'chuyen khoan', 'thanh toan', 'tra tien', 'gui tien', 'bao nhieu tien', 'het bao nhieu',
      'qr code', 'scan', 'payment', 'transfer',
    ],
  },
  'checkin-khach-san-da-nang': {
    'task-1': ['dat phong', 'dat truoc', 'ma dat', 'ma phong', 'ten la', 'ten minh', 'ho chieu', 'giay to', 'cmnd', 'can cuoc', 'check in', 'nhan phong', 'booking', 'passport'],
    'task-2': ['tang cao', 'ban cong', 'huong bien', 'nhin ra bien', 'view bien', 'phong bien', 'high floor', 'ocean view', 'sea view', 'balcony'],
    'task-3': ['an sang', 'bua sang', 'buffet', 'wifi', 'mat khau', 'pass wifi', 'breakfast', 'password'],
    'task-4': ['thue xe', 'xe may', 'son tra', 'muon xe', 'motorbike', 'scooter', 'rent'],
  },
  'ra-mat-gia-dinh-ban': {
    'task-1': ['chao hai bac', 'chao bac', 'con chao', 'chau chao', 'hello uncle', 'hello auntie'],
    'task-2': ['mon qua', 'chut qua', 'qua nho', 'qua luu niem', 'qua bieu', 'bieu hai bac', 'bieu bac', 'tang hai bac', 'tang bac', 'trai cay', 'hoa qua', 'gift', 'present', 'fruit'],
    'task-3': ['moi hai bac', 'moi bac', 'moi ca nha', 'xoi com', 'dung com', 'an com', 'moi com', 'enjoy the meal'],
    'task-4': ['xin phep', 'ra ve', 'con ve', 'chau ve', 'hen gap lai', 'tiep don', 'hieu khach', 'hospitality', 'take my leave'],
  },
  'phong-van-xin-viec-cong-so': {
    'task-1': ['gioi thieu', 'kinh nghiem', 'chuyen mon', 'ten toi', 'toi la', 'em la', 'tung lam', 'nam kinh nghiem', 'experience', 'background'],
    'task-2': ['dong luc', 'yeu thich', 'muon lam viec', 'gan bo', 'moi truong viet nam', 'tai viet nam', 'o viet nam', 'motivation', 'work in vietnam'],
    'task-3': ['bat dong', 'khac biet van hoa', 'da van hoa', 'lam viec nhom', 'xung dot', 'trai chieu', 'lang nghe', 'dong nghiep', 'cross cultural', 'team conflict'],
    'task-4': ['dinh huong', 'chien luoc', 'mo rong', 'phat trien cua cong ty', 'muc tieu cua cong ty', 'lo trinh phat trien', 'em muon hoi', 'toi muon hoi', 'cho em hoi them', 'strategic direction', 'expansion'],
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
  { label: ['thuong luong', 'tra gia', 'mac ca', 'giam gia', 'bot gia'], phrases: ['bot', 'giam', 're hon', 'dat qua', 'mac qua', 'hoi dat', 'gia mem', 'duoc khong', 'discount', 'cheaper', 'too expensive'] },
  { label: ['thanh toan', 'tra tien', 'tinh tien'], phrases: ['thanh toan', 'tra tien', 'tinh tien', 'gui tien', 'chuyen khoan', 'tien mat', 'quet ma', 'pay', 'cash', 'transfer'] },
  { label: ['chot', 'dong y mua', 'quyet dinh mua'], phrases: ['chot', 'lay', 'mua', 'dong y', 'lay luon', 'take it', 'deal', 'buy'] },
  { label: ['gia', 'tien', 'chi phi'], phrases: ['bao nhieu', 'gia', 'may tien', 'nhieu tien', 'how much', 'price', 'cost'] },
  { label: ['cam on'], phrases: ['cam on', 'thank'] },
  { label: ['tam biet', 'chao tam biet'], phrases: ['tam biet', 'hen gap lai', 'bye', 'see you'] },
  { label: ['chao', 'gioi thieu ban than'], phrases: ['xin chao', 'chao', 'hello', 'hi', 'toi la', 'em la', 'ten toi', 'ten em'] },
  { label: ['goi mon', 'dat mon', 'order'], phrases: ['cho toi', 'cho em', 'cho minh', 'lay', 'muon an', 'muon uong', 'order', 'i would like'] },
  { label: ['hoi duong', 'chi duong', 'dia chi'], phrases: ['o dau', 'duong nao', 'di the nao', 'di sao', 'where', 'how do i get'] },
];

const intentMatched = (normalizedLabel, normalizedText) => {
  const group = INTENT_LEXICON.find(g => g.label.some(k => includesPhrase(normalizedLabel, k)));
  return Boolean(group && group.phrases.some(k => includesPhrase(normalizedText, k)));
};

const objectiveMatched = (scenarioId, objective, normalizedText) => {
  const keywords = OBJECTIVE_KEYWORDS[scenarioId]?.[objective.id];
  if (keywords) return keywords.some(k => includesPhrase(normalizedText, k));
  // Admin-created scenario: match on the objective's intent, then on meaningful words from its label.
  const label = normalizeVi(objective.label);
  if (intentMatched(label, normalizedText)) return true;
  const words = label.split(' ').filter(w => w.length >= 2 && !STOPWORDS.has(w));
  if (words.length === 0) return false;
  const hits = words.filter(w => includesPhrase(normalizedText, w)).length;
  // Offline fallback only: most of the objective's words must appear, so a shared word or two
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
    if (!completed.has(objective.id) && objectiveMatched(scenario.id, objective, text)) {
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

const computeCompletedObjectivesFromMessages = (scenario, messages = [], extraCompleted = []) => {
  let completed = [...(extraCompleted || [])];
  (messages || []).forEach(msg => {
    if (msg?.sender === 'user') {
      completed = evaluateObjectives(scenario, completed, msg.text);
    }
  });
  return (scenario?.objectives || []).map(o => o.id).filter(objId => completed.includes(objId));
};

const mergeScenarioItem = (item) => {
  const existing = SCENARIOS.find(s => s.id === item.id) || {};
  const rawObjectives = Array.isArray(item.objectives) && item.objectives.length > 0 ? item.objectives : (existing.objectives || []);
  const normalizedObjectives = rawObjectives.map((obj, idx) => (typeof obj === 'string' ? { id: `task-${idx + 1}`, label: obj, completed: false } : { id: obj?.id || `task-${idx + 1}`, label: obj?.label || String(obj || ''), completed: Boolean(obj?.completed) }));
  const rawHints = Array.isArray(item.vocabularyHints) && item.vocabularyHints.length > 0 ? item.vocabularyHints : (existing.vocabularyHints || []);
  const normalizedHints = rawHints.map(h => (typeof h === 'string' ? { word: h, meaning: '' } : { word: h?.word || '', meaning: h?.meaning || '' }));
  const topicObj = SCENARIO_TOPICS.find(t => t.id === (item.topic || existing.topic));
  const levelObj = SCENARIO_LEVELS.find(l => l.id === (item.level || existing.level));
  return {
    ...existing,
    ...item,
    title: item.title || existing.title || 'Kịch bản giao tiếp',
    overview: item.overview || existing.overview || '',
    destination: item.destination || existing.destination || 'Việt Nam',
    difficulty: item.difficulty || existing.difficulty || 'Trung bình',
    duration: item.duration || existing.duration || '5-10 phút',
    thumbnail: item.thumbnail || existing.thumbnail || SCENARIOS[0].thumbnail,
    coverImage: item.coverImage || existing.coverImage || item.thumbnail || existing.thumbnail || SCENARIOS[0].coverImage,
    topicLabel: existing.topicLabel || (topicObj ? topicObj.label.replace(/^[^\s]+\s/, '') : (item.topicLabel || item.topic || '')),
    levelLabel: existing.levelLabel || (levelObj ? levelObj.label.replace(' - ', ' • ') : (item.levelLabel || item.level || '')),
    aiRole: item.aiRole?.name ? { ...(existing.aiRole || {}), ...item.aiRole } : (existing.aiRole || { name: 'Nhân vật AI', role: 'Người bản xứ', avatar: '🎭', tone: 'Thân thiện', initialGreeting: 'Xin chào bạn!' }),
    learnerRole: item.learnerRole?.role ? { ...(existing.learnerRole || {}), ...item.learnerRole } : (existing.learnerRole || { role: 'Người học tiếng Việt', context: '' }),
    objectives: normalizedObjectives,
    vocabularyHints: normalizedHints,
    culturalTip: item.culturalTip || existing.culturalTip || '',
  };
};

if (typeof window !== 'undefined') {
  axiosClient.get('/api/ai/scenarios')
    .then(res => {
      const list = res?.result ?? res;
      if (Array.isArray(list)) {
        const map = new Map();
        list.forEach(item => {
          const existing = SCENARIOS.find(s => s.id === item.id) || {};
          // merged via mergeScenarioItem
          map.set(item.id, mergeScenarioItem(item));
          void ({
            ...existing,
            ...item,
            aiRole: item.aiRole || existing.aiRole,
            learnerRole: item.learnerRole || existing.learnerRole,
            objectives: item.objectives || existing.objectives || [],
            vocabularyHints: item.vocabularyHints || existing.vocabularyHints || [],
          });
        });
        dynamicScenarios = Array.from(map.values()).filter(s => s.status === 'ACTIVE');
      }
    })
    .catch(() => {});
}

export const aiRoleplayService = {
  getLevels() {
    return SCENARIO_LEVELS;
  },

  getTopics() {
    return SCENARIO_TOPICS;
  },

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

    return result;
  },

  resolveScenarioId(id) {
    if (!id || typeof id !== 'string') return 'goi-mon-pho-ha-noi';
    const direct = dynamicScenarios.find(s => s.id === id) || SCENARIOS.find(s => s.id === id);
    if (direct) return direct.id;
    if (id.startsWith('roleplay-')) {
      const stripped = id.replace(/^roleplay-/, '');
      const candidate1 = stripped.replace(/-[a-f0-9]{8}$/i, '');
      const match1 = dynamicScenarios.find(s => s.id === candidate1) || SCENARIOS.find(s => s.id === candidate1);
      if (match1) return match1.id;
      const candidate2 = stripped.replace(/-[^-]+$/, '');
      const match2 = dynamicScenarios.find(s => s.id === candidate2) || SCENARIOS.find(s => s.id === candidate2);
      if (match2) return match2.id;
    }
    const anyMatch = [...dynamicScenarios, ...SCENARIOS].find(s => id.includes(s.id));
    if (anyMatch) return anyMatch.id;
    return id;
  },

  getScenario(id) {
    const resolvedId = this.resolveScenarioId(id);
    return dynamicScenarios.find(s => s.id === resolvedId) || SCENARIOS.find(s => s.id === resolvedId) || SCENARIOS.find(s => s.id === id) || SCENARIOS[0];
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
          const existing = SCENARIOS.find(s => s.id === item.id) || {};
          // merged via mergeScenarioItem
          map.set(item.id, mergeScenarioItem(item));
          void ({
            ...existing,
            ...item,
            aiRole: item.aiRole || existing.aiRole,
            learnerRole: item.learnerRole || existing.learnerRole,
            objectives: item.objectives || existing.objectives || [],
            vocabularyHints: item.vocabularyHints || existing.vocabularyHints || [],
          });
        });
        dynamicScenarios = Array.from(map.values()).filter(s => s.status === 'ACTIVE');
      }
    } catch {
      // fallback
    }
    return dynamicScenarios;
  },

  getRoleplaySession(scenarioId) {
    const resolvedId = this.resolveScenarioId(scenarioId);
    const scenario = this.getScenario(resolvedId);
    try {
      const stored = localStorage.getItem(getRoleplaySessionKey(resolvedId)) || (resolvedId !== scenarioId ? localStorage.getItem(getRoleplaySessionKey(scenarioId)) : null);
      if (stored) {
        const parsed = JSON.parse(stored);
        const completed = completedObjectivesForSession(scenario, parsed);
        const prevCompleted = parsed.completedTasks || [];
        const totalObjectives = (scenario?.objectives || []).length;
        const changed = completed.length !== prevCompleted.length
          || completed.some((id, idx) => id !== prevCompleted[idx]);
        if (changed || (parsed.completionReported && totalObjectives > 0 && completed.length < totalObjectives)) {
          parsed.completedTasks = completed;
          if (totalObjectives > 0 && completed.length < totalObjectives) {
            parsed.completionReported = false;
          }
          this.saveRoleplaySession(resolvedId, parsed);
        }
        return parsed;
      }
    } catch {
      // fallback
    }

    // Default new session
    const defaultGreetingTranslation = scenario.id === 'goi-mon-pho-ha-noi'
      ? 'Hello! Our stall has an empty table in the corner, please take a seat! Would you like rare, cooked, or brisket beef pho today?'
      : (scenario.aiRole.initialGreetingTranslation || '');
    const defaultGreetingExplanation = scenario.id === 'goi-mon-pho-ha-noi'
      ? 'Cô Mai chào đón niềm nở và hỏi bạn muốn ăn loại phở bò nào. Bạn có thể chọn loại phở mình thích và yêu cầu lượng hành/ớt.'
      : (scenario.aiRole.initialGreetingExplanation || `${scenario.aiRole.name} mở đầu cuộc trò chuyện theo đúng ngữ cảnh "${scenario.title}".`);

    const session = {
      scenarioId: resolvedId,
      scenarioTitle: scenario.title,
      startTime: new Date().toISOString(),
      messages: [
        {
          id: `rp-${Date.now()}-ai-0`,
          sender: 'ai',
          name: scenario.aiRole.name,
          avatar: scenario.aiRole.avatar,
          text: scenario.aiRole.initialGreeting,
          translation: defaultGreetingTranslation,
          explanation: defaultGreetingExplanation,
          timestamp: new Date().toISOString(),
        },
      ],
      completedTasks: [],
    };
    this.saveRoleplaySession(scenarioId, session);
    return session;
  },

  saveRoleplaySession(scenarioId, session) {
    try {
      localStorage.setItem(getRoleplaySessionKey(scenarioId), JSON.stringify(session));
    } catch (e) {
      console.error('Failed to save roleplay session', e);
    }
  },

  async initRoleplaySession(scenarioId) {
    const session = this.getRoleplaySession(scenarioId);
    if (!session.backendSessionId && localStorage.getItem('token')) {
      try {
        const res = await axiosClient.post(`/api/ai/roleplay/start/${scenarioId}`);
        const newId = res?.result?.id || res?.id;
        if (newId) {
          session.backendSessionId = newId;
          this.saveRoleplaySession(scenarioId, session);
        }
      } catch (err) {
        console.warn('[AI Roleplay] Could not init backend session:', err.message);
      }
    }
    return session;
  },

  resetRoleplaySession(scenarioId) {
    localStorage.removeItem(getRoleplayResultKey(scenarioId));
    localStorage.removeItem(getRoleplaySessionKey(scenarioId));
    return this.getRoleplaySession(scenarioId);
  },

  getSuggestions(scenarioId, messagesCount, completedTasks) {
    const scenario = this.getScenario(scenarioId);
    const hasCompletedList = Array.isArray(completedTasks);
    const done = new Set(hasCompletedList ? completedTasks : []);
    if (scenarioId === 'goi-mon-pho-ha-noi') {
      if (messagesCount <= 2) {
        return [
          { text: 'Dạ, chào cô ạ! Cho cháu một bát phở bò tái chín, ít hành ít ớt nhé cô!', meaning: 'Hello auntie! Please give me a bowl of rare & cooked beef pho, less scallions and less chili!' },
          { text: 'Dạ cháu chào cô, quán mình còn quẩy giòn không ạ? Cho cháu một bát phở bò chín nhé!', meaning: 'Hello auntie, do you still have crispy dough sticks? Please give me a cooked beef pho!' },
        ];
      }
      if (messagesCount <= 4) {
        return [
          { text: 'Cô cho cháu thêm một đĩa quẩy giòn và một cốc trà đá với ạ!', meaning: 'Auntie, please give me a plate of crispy dough sticks and an iced green tea!' },
          { text: 'Dạ cho cháu xin thêm một chén trứng chần và quả chanh nhé cô!', meaning: 'Please give me a poached egg bowl and a lime, auntie!' },
        ];
      }
      return [
        { text: 'Cô ơi, của cháu hết tất cả bao nhiêu tiền ạ? Cháu gửi cô nhé!', meaning: 'Auntie, how much is my bill in total? Here is the money for you!' },
        { text: 'Phở cô nấu ngon lắm ạ! Cho cháu thanh toán bằng tiền mặt nhé cô!', meaning: 'Your pho is so delicious! Let me pay in cash please!' },
      ];
    }

    if (scenarioId === 'tra-gia-cho-ben-thanh') {
      if (messagesCount <= 2) {
        return [
          { text: 'Dạ chào chị Ba! Cái nón lá thêu hoa sen này chị bán bao nhiêu tiền vậy chị?', meaning: 'Hello sister Ba! How much do you sell this lotus-embroidered conical hat for?' },
          { text: 'Dạ em chào chị, cà phê hạt loại này xuất xứ ở đâu và giá cả thế nào chị ha?', meaning: 'Hello sister, where is this coffee bean from and what is its price?' },
        ];
      }
      return [
        { text: 'Giá ba trăm nghìn hơi cao chị ơi! Bớt cho em chút lấy may mắn đi, hai trăm nhé chị?', meaning: '300,000 VND is a bit high sister! Give me a discount for good luck, 200,000 okay?' },
        { text: 'Nếu em mua 2 cái nón luôn thì chị tính giá hữu nghị cho em bao nhiêu nè?', meaning: 'If I buy 2 hats together, what friendly price will you offer me?' },
      ];
    }

    if (scenarioId === 'bat-xe-om-cong-nghe') {
      if (hasCompletedList ? !done.has('task-1') : messagesCount <= 2) {
        return [
          { text: 'Đúng rồi chú ơi! Cháu mặc áo phông trắng, đang đứng ngay trạm xe buýt trước cổng ạ.', meaning: 'Yes uncle! I am wearing a white t-shirt, standing right at the bus stop in front of the gate.' },
          { text: 'Cháu mặc áo trắng đứng cạnh cổng chính nha chú, chú tới thì nháy đèn cho cháu thấy nhé!', meaning: 'I am in a white shirt by the main gate uncle, flash your headlight when you pull up!' },
        ];
      }
      if (hasCompletedList ? !done.has('task-2') : messagesCount <= 4) {
        return [
          { text: 'Chú chờ cháu nhìn lại biển số xe trên app chút nhé, chú có sẵn mũ bảo hiểm cho cháu chưa ạ?', meaning: 'Wait a second while I check the license plate on the app, do you have a helmet for me?' },
          { text: 'Đúng biển số 29-B1 khớp trên app rồi chú ơi, chú cho cháu mượn mũ bảo hiểm rồi mình đi nhé!', meaning: 'The 29-B1 plate matches the app uncle, please hand me the helmet and let us go!' },
        ];
      }
      if (hasCompletedList ? !done.has('task-3') : messagesCount <= 6) {
        return [
          { text: 'Giờ này đường lên Bảo tàng có hay bị kẹt xe không chú nhỉ?', meaning: 'Does the road to the Museum usually get congested around this hour, uncle?' },
          { text: 'Hôm nay trời mát đi xe máy thích thật, đoạn đường này có hay tắc không chú?', meaning: 'The weather is nice and cool for a motorbike ride today—does this stretch get congested often?' },
        ];
      }
      return [
        { text: 'Tới nơi rồi, chú cho cháu quét mã QR chuyển khoản nhé. Cảm ơn chú nhiều ạ!', meaning: 'We have arrived—let me scan your QR code to transfer the fare. Thank you so much, uncle!' },
        { text: 'Cháu gửi tiền qua mã QR nhé chú, chúc chú hôm nay chạy thêm được nhiều cuốc xe nha!', meaning: 'I will pay via QR code uncle, wishing you lots of good rides today!' },
      ];
    }

    if (scenarioId === 'checkin-khach-san-da-nang') {
      if (messagesCount <= 2) {
        return [
          { text: 'Chào bạn, mình đặt phòng trực tuyến tên Minh, gửi bạn căn cước để kiểm tra giúp mình nhé!', meaning: 'Hello, I booked online under the name Minh—here is my ID for check-in!' },
          { text: 'Mình có đặt trước 1 phòng đôi, bạn xem giúp mình còn phòng tầng cao có ban công hướng biển không nhé?', meaning: 'I booked a double room—could you check if a high-floor ocean-view balcony room is available?' },
        ];
      }
      return [
        { text: 'Cho mình hỏi buffet sáng phục vụ từ mấy giờ và mật khẩu WiFi của phòng là gì vậy ạ?', meaning: 'What time is the breakfast buffet served, and what is the room WiFi password?' },
        { text: 'Khách sạn mình có cho thuê xe máy để chạy lên bán đảo Sơn Trà chơi không bạn?', meaning: 'Does the hotel rent out motorbikes to ride around Son Tra Peninsula?' },
      ];
    }

    if (scenarioId === 'ra-mat-gia-dinh-ban') {
      if (messagesCount <= 2) {
        return [
          { text: 'Dạ con chào hai bác ạ! Hôm nay sang thăm gia đình, con có chút trái cây tươi biếu hai bác ạ.', meaning: 'Hello Uncle and Auntie! Visiting your family today, I brought some fresh fruit for you two.' },
          { text: 'Dạ cháu chào bác ạ! Cháu nghe Nam kể về hai bác suốt, nay được đến thăm nhà cháu vui lắm ạ.', meaning: 'Hello Uncle! Nam talks about you two all the time, I am so happy to visit today.' },
        ];
      }
      return [
        { text: 'Dạ trước khi ăn, con xin phép mời hai bác và Nam dùng cơm ạ! Món nào nhìn cũng hấp dẫn quá ạ.', meaning: 'Before eating, please allow me to invite you two and Nam to enjoy the meal! Every dish looks amazing.' },
        { text: 'Dạ con cảm ơn hai bác đã tiếp đón con nồng hậu quá ạ, con xin phép hai bác con về nhé ạ!', meaning: 'Thank you so much for your warm hospitality, please allow me to take my leave!' },
      ];
    }

    if (scenarioId === 'phong-van-xin-viec-cong-so') {
      if (messagesCount <= 2) {
        return [
          { text: 'Chào chị Lan Hương, em có 3 năm kinh nghiệm trong mảng đối ngoại và rất mong được gắn bó lâu dài tại Việt Nam ạ.', meaning: 'Hello Ms. Lan Huong, I have 3 years of experience in international relations and am eager to build a long-term career in Vietnam.' },
          { text: 'Cảm ơn chị đã dành thời gian. Tôi từng làm việc trong các dự án đa quốc gia và rất ấn tượng với nhịp độ năng động tại Việt Nam.', meaning: 'Thank you for your time. I have worked on multinational projects and love Vietnam’s dynamic work environment.' },
        ];
      }
      return [
        { text: 'Khi có khác biệt văn hóa trong nhóm, em luôn ưu tiên lắng nghe trực tiếp để hiểu góc nhìn của đồng nghiệp trước khi thống nhất giải pháp chung ạ.', meaning: 'When cultural differences arise, I prioritize listening directly to understand teammates’ perspectives before aligning on a shared solution.' },
        { text: 'Em muốn hỏi thêm về định hướng mở rộng thị trường quốc tế của công ty trong năm tới cho vị trí này ạ?', meaning: 'Could you share more about the company’s international expansion goals for this role over the next year?' },
      ];
    }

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

  async sendRoleplayMessage(scenarioId, userText) {
    const session = this.getRoleplaySession(scenarioId);
    const scenario = this.getScenario(scenarioId);

    const userMsg = {
      id: `rp-${Date.now()}-u`,
      sender: 'user',
      text: userText.trim(),
      timestamp: new Date().toISOString(),
    };

    // Roleplay pages can be opened by guests. Avoid sending an unauthenticated
    // request to the protected backend; logged-in learners still get the real
    // AI response and the axios client can refresh an expired token.
    if (localStorage.getItem('token')) {
      try {
        let backendSessionId = session.backendSessionId;
        if (!backendSessionId) {
          try {
            const startRes = await axiosClient.post(`/api/ai/roleplay/start/${scenarioId}`);
            backendSessionId = startRes?.result?.id || startRes?.id;
            if (backendSessionId) {
              session.backendSessionId = backendSessionId;
              this.saveRoleplaySession(scenarioId, session);
            }
          } catch (initErr) {
            console.warn('[AI Roleplay] Could not start backend session before message:', initErr.message);
          }
        }

        if (backendSessionId) {
          const apiRes = await axiosClient.post(
            `/api/ai/roleplay/sessions/${backendSessionId}/messages`,
            {
              text: userMsg.text,
              mode: 'roleplay',
              provider: AI_PROVIDER,
              model: AI_MODEL,
              scenarioId,
              language: detectInputLanguage(userMsg.text),
              scenarioContext: buildRoleplayContext(scenario, session, detectInputLanguage(userMsg.text)),
            },
            { timeout: AI_REQUEST_TIMEOUT_MS },
          );
          const response = normalizeAiPayload(unwrapAiPayload(apiRes));
          const responseText = getAiText(response);

          if (responseText) {
            const nextMessages = [...(session.messages || []), userMsg, {
              id: response.id || `rp-${Date.now()}-ai`,
              sender: 'ai',
              name: scenario.aiRole.name,
              avatar: scenario.aiRole.avatar,
              text: responseText,
              translation: response.translation || '',
              explanation: response.explanation || '',
              timestamp: response.timestamp || new Date().toISOString(),
            }];
            // The backend AI judges objectives by meaning; its verdicts are the only source from now on
            // (no keyword guessing: "xin phép vào" must not tick "xin phép ra về").
            const objectiveIds = new Set((scenario.objectives || []).map(o => o.id));
            const aiCompletedTasks = [...new Set([
              ...(session.judgedByServer ? (session.aiCompletedTasks || []) : []),
              ...(Array.isArray(response.completedTasks) ? response.completedTasks : []),
            ])].filter(taskId => objectiveIds.has(taskId));
            const judgedSession = { ...session, judgedByServer: true, aiCompletedTasks };
            const updatedSession = {
              ...session,
              backendSessionId,
              messages: nextMessages,
              judgedByServer: true,
              aiCompletedTasks,
              completedTasks: completedObjectivesForSession(scenario, judgedSession),
            };
            this.saveRoleplaySession(scenarioId, updatedSession);
            return {
              userMsg,
              aiMsg: updatedSession.messages[updatedSession.messages.length - 1],
              session: updatedSession,
            };
          }
        }
      } catch (error) {
        console.warn('[AI Roleplay] Backend AI unavailable; using local scenario fallback:', error.message);
      }
    }

    // Simulate smart roleplay response
    await new Promise(r => setTimeout(r, 400));

    const totalUserMsgs = session.messages.filter(m => m.sender === 'user').length + 1;
    const isEn = detectInputLanguage(userMsg.text) === 'en';
    let aiText = '';
    let translation = '';
    let explanation = '';

    // Generate fallback character reply matching message content & turn
    if (scenarioId === 'goi-mon-pho-ha-noi') {
      if (totalUserMsgs === 1) {
        aiText = isEn
          ? 'Alright! One rare and well-done pho with less scallions coming right up. Would you like crispy dough sticks (quẩy giòn) or cold iced green tea (trà đá)? Our dough sticks are freshly fried!'
          : 'Được rồi cháu ơi! Một bát tái chín ít hành nhé. Cháu có muốn dùng thêm quẩy giòn nhúng nước dùng hay uống trà đá mát lạnh không? Quẩy nhà cô vừa mới rán giòn tan luôn!';
        translation = 'Alright! One rare and well-done pho with less scallions. Would you like crispy dough sticks or cold iced green tea? Our sticks are freshly fried and very crispy!';
        explanation = 'Cô Mai đã ghi nhận món ăn và chủ động gợi ý đồ ăn kèm (quẩy) cùng thức uống (trà đá). Bạn hãy gọi thêm món nhé!';
      } else if (totalUserMsgs === 2) {
        aiText = isEn
          ? 'Here you go! One golden plate of crispy dough sticks and an iced green tea. Try the beef and see if it fits your taste—garlic vinegar and chili sauce are right beside you!'
          : 'Có ngay đây cháu! Một đĩa quẩy vàng ruộm và cốc trà đá bớt ngọt đây. Cháu ăn thử miếng thịt bò xem có vừa miệng không, bên cạnh có dấm tỏi với tương ớt cay đấy nhé!';
        translation = 'Here you go! One golden plate of crispy dough sticks and a green tea. Try the beef and see if it fits your taste, garlic vinegar and chili sauce are right beside you!';
        explanation = 'Cô Mai mang đồ ăn ra và dặn bạn cách nêm nếm gia vị chuẩn Hà Nội (dấm tỏi, tương ớt). Bạn có thể khen ngon và chuẩn bị xin thanh toán.';
      } else {
        aiText = isEn
          ? 'Your bill is 45,000 VND for pho, 10,000 VND for dough sticks, and 5,000 VND for iced tea—60,000 VND in total! Thank you so much, and have a wonderful trip in Hanoi!'
          : 'Của cháu bát phở bốn mươi lăm nghìn, quẩy mười nghìn, trà đá năm nghìn, tất cả tròn sáu mươi nghìn đồng cháu nhé! Cảm ơn cháu nhiều, chúc cháu có chuyến đi chơi Hà Nội vui vẻ nha!';
        translation = 'Your bill is 45k for pho, 10k for dough sticks, 5k for iced tea, total is exactly 60,000 VND! Thank you very much, have a wonderful trip in Hanoi!';
        explanation = 'Cô Mai đã báo chi tiết từng món và tổng tiền rất rõ ràng. Nhiệm vụ thanh toán hoàn tất xuất sắc!';
      }
    } else if (scenarioId === 'bat-xe-om-cong-nghe') {
      const lower = userMsg.text.toLowerCase();
      if (lower.includes('quét mã rồi') || lower.includes('chuyển khoản rồi') || lower.includes('đã quét') || lower.includes('đã chuyển') || lower.includes('kiểm tra giúp')) {
        aiText = isEn
          ? 'Okay kiddo, I just received your transfer! Thanks a lot—have a great museum visit, and call me whenever you need a ride back!'
          : 'Oke cháu, chú nhận được tiền chuyển khoản rồi nhé! Cảm ơn cháu nhiều, chúc cháu vào tham quan vui vẻ nha, khi nào về cần xe thì gọi chú!';
        translation = 'Okay kiddo, I have received your bank transfer! Thanks a lot—enjoy your museum visit, and call me whenever you need a ride back!';
        explanation = 'Khi hành khách báo đã quét QR xong, tài xế xác nhận "chú nhận được tiền rồi nhé" và chúc khách đi tham quan vui vẻ.';
      } else if (lower.includes('qr') || lower.includes('chuyển khoản') || lower.includes('thanh toán')) {
        aiText = isEn
          ? 'Okay kiddo, my QR code is right behind the seat (account xxxxxxxxx1234)—that will be 35,000 VND! Let me know once you scan it.'
          : 'Oke cháu, mã QR chú dán ngay sau yên xe (STK xxxxxxxxx1234), của cháu 35.000đ nha. Cháu quét xong báo chú kiểm tra nhé!';
        translation = 'Okay kiddo, my QR code is right behind the seat (account xxxxxxxxx1234)—35,000 VND please. Let me know once you scan it!';
        explanation = 'Bác Hùng chỉ chỗ dán mã QR kèm số tài khoản dạng số che (STK xxxxxxxxx1234, không bao giờ có chữ cái như biển số xe) và báo giá cước rõ ràng.';
      } else if (lower.includes('kẹt') || lower.includes('tắc') || lower.includes('đường') || lower.includes('thời tiết') || lower.includes('mát') || lower.includes('trời')) {
        aiText = isEn
          ? 'Yeah, the weather is nice for a ride! Traffic is a bit busy near the intersection, but I know a shortcut so we will be there in ten minutes!'
          : 'Ừ, giờ này khúc ngã tư hơi đông xe một tí, mà chú rành đường tắt bên hông nên tầm mười phút là tới nơi thôi, cháu cứ yên tâm nha!';
        translation = 'Yeah, it is a little crowded at the intersection right now, but I know a side shortcut so we will arrive in about ten minutes!';
        explanation = 'Người Việt thường đáp gọn "Ừ," khi đồng tình hoặc bắt chuyện trên xe thay vì lặp lại nguyên câu cảm thán của người đối diện.';
      } else if (lower.includes('biển số') || lower.includes('app') || lower.includes('mũ') || lower.includes('nón')) {
        aiText = isEn
          ? 'Sure thing, check the app carefully—my plate is 29-B1 456.78! Put this helmet on and hop on when you are ready.'
          : 'Ờ oke, cháu cứ coi kỹ trên app đi, xe chú biển số 29-B1 456.78 chuẩn luôn đó! Xong rồi đội mũ bảo hiểm này vô chú chở đi nhé.';
        translation = 'Sure thing, check the app carefully—my plate is 29-B1 456.78! Put this helmet on and hop on when ready.';
        explanation = 'Khi khách kiểm tra biển số, tài xế người Việt thường đáp thoải mái "Ờ oke, cháu cứ coi kỹ..." và đọc biển số xe chuẩn thực tế.';
      } else {
        aiText = isEn
          ? 'Okay, white shirt by the bus stop—I see you! My plate is 29-B1 456.78, check if it matches your app and put this helmet on!'
          : 'Oke cháu, chú thấy chỗ đó rồi! Đợi chú tấp xe vô liền nha, xe chú biển số 29-B1 456.78 đó, cháu nhìn thử khớp trên app chưa nhé!';
        translation = 'Okay kiddo, I see that spot! Pulling over right now—my plate is 29-B1 456.78, check if it matches your app!';
        explanation = 'Người lớn tuổi / tài xế gọi khách là "cháu" ngoài đời thường xác nhận nhanh bằng "Oke cháu" thay vì "Dạ vâng".';
      }
    } else {
      // Generic smart roleplay preserving persona style
      aiText = isEn
        ? `Got it! Let's move on to the next step together—what else would you like to ask or confirm?`
        : `Oke rồi nhé! Mọi thứ rõ ràng cả rồi, tiếp theo cần hỗ trợ thêm gì cứ nói ngay nhé!`;
      translation = `Got it! Everything is clear—just let me know what else you need next!`;
      explanation = `Nhân vật phản hồi ngắn gọn, tự nhiên để đẩy tình huống tiến lên bước tiếp theo.`;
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

  async finishRoleplayAndGetResult(scenarioId) {
    const result = this.buildRoleplayResult(scenarioId);

    // Synchronize completion with backend to update completionsCount and admin stats
    // (deduplicated: skipped if progress already reported 100% for this session)
    await this.reportCompletion(scenarioId, result.totalScore);

    const reviewed = await this.reviewRoleplay(scenarioId, result);
    localStorage.setItem(getRoleplayResultKey(scenarioId), JSON.stringify(reviewed));
    return reviewed;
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
    try {
      const res = await axiosClient.post(`/api/ai/roleplay/sessions/${session.backendSessionId}/review`);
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

    const userMessages = session.messages.filter(m => m.sender === 'user');
    const taskCount = scenario.objectives.length;
    const completedCount = Math.min(taskCount, (session.completedTasks || []).length);
    const objectiveRatio = taskCount > 0 ? completedCount / taskCount : 0;
    const allTexts = userMessages.map(m => String(m.text || '').trim()).filter(Boolean);
    const joinedNormalized = normalizeVi(allTexts.join(' '));
    const words = joinedNormalized ? joinedNormalized.split(' ').filter(Boolean) : [];
    const uniqueWords = new Set(words);
    const avgWordsPerTurn = userMessages.length > 0 ? words.length / userMessages.length : 0;

    const fluencyScore = userMessages.length === 0 ? 0 : Math.min(98, Math.max(35, Math.min(35, userMessages.length * 8) + Math.min(30, Math.round(avgWordsPerTurn * 3)) + Math.round(objectiveRatio * 35)));
    const hints = scenario.vocabularyHints || [];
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

    const result = {
      sessionId: `session-${scenarioId}-${Date.now()}`,
      scenarioId,
      scenarioTitle: scenario.title,
      level: scenario.levelLabel,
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
        ? `Bạn chưa gửi câu nào trong kịch bản "${scenario.title}".`
        : `Trong kịch bản "${scenario.title}", bạn đã nói ${userMessages.length} lượt và hoàn thành ${completedCount}/${taskCount} mục tiêu.`,
      // Corrections only ever come from the backend review of the learner's real messages
      // (see reviewRoleplay). Never fill this with sample sentences.
      corrections: [],
      reviewed: false,
      practicedExpressions: hints
        .filter(h => normalizeVi(h.word).split(' ').filter(w => w.length >= 2 && !STOPWORDS.has(w)).some(hw => includesPhrase(joinedNormalized, hw)))
        .map(vh => ({ phrase: vh.word, meaning: vh.meaning })),
      nextScenario: SCENARIOS.find(s => s.id !== scenarioId) || SCENARIOS[1],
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
  async reportCompletion(scenarioId, score) {
    const session = this.getRoleplaySession(scenarioId);
    if (session.completionReported) return { alreadyReported: true };

    // Mark first to avoid double posts from concurrent triggers (auto 100% + button).
    this.saveRoleplaySession(scenarioId, { ...session, completionReported: true, completionReportedAt: new Date().toISOString() });

    const userMessages = (session.messages || []).filter(m => m.sender === 'user').length;
    const effectiveScore = (score !== undefined && score !== null) ? score : this.buildRoleplayResult(scenarioId).totalScore;
    try {
      let res;
      if (session.backendSessionId) {
        try {
          res = await axiosClient.post(`/api/ai/roleplay/sessions/${session.backendSessionId}/finish`, { score: effectiveScore });
        } catch {
          res = await axiosClient.post(`/api/ai/roleplay/scenarios/${scenarioId}/complete`, { score: effectiveScore });
        }
      } else {
        res = await axiosClient.post(`/api/ai/roleplay/scenarios/${scenarioId}/complete`, { score: effectiveScore });
      }
      return res?.result ?? res;
    } catch (err) {
      // Allow retry later if the backend was unreachable.
      const latest = this.getRoleplaySession(scenarioId);
      this.saveRoleplaySession(scenarioId, { ...latest, completionReported: false });
      console.warn('[AI Roleplay] Could not report completion:', err?.message);
      return null;
    }
  },

  async syncCompletion(scenarioId, score = 85) {
    return this.reportCompletion(scenarioId, score);
  },
};

