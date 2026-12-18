/**
 * Trang hội thoại nhập vai với AI: chat, gợi ý, dịch, theo dõi mục tiêu.
 */
import { stopVietnameseSpeech, speakWithVietnameseVoice } from '@/utils/speech';
import { BilingualText, bilingualLabel, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { useTranslation } from 'react-i18next';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { aiRoleplayService } from '@/features/ai/api/aiRoleplayService';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { ROUTES } from '@/constants/routes';
import { useConfirmDialog } from '@/shared/components/common/ConfirmDialog';
import { motion, AnimatePresence } from 'motion/react';
import {
  Volume2,
  VolumeX,
  Mic,
  Send,
  RotateCcw,
  Sparkles,
  Languages,
  HelpCircle,
  CheckCircle2,
  ArrowLeft,
  ChevronRight,
  Flag,
  Award,
  Lightbulb,
  MapPin,
  Smile,
  Loader2,
  MessageCircle,
  AlertTriangle
} from 'lucide-react';

export function RoleplaySessionPage() {
  const { i18n } = useTranslation();
  const isVi = (i18n?.resolvedLanguage || i18n?.language || 'vi').startsWith('vi');
  const bLabel = useBilingualLabel();
  const { confirm, confirmationDialog } = useConfirmDialog();
  const { id } = useParams();
  const navigate = useNavigate();

  const scenarioResource = useAsyncResource(
    useCallback(
      (signal) => aiRoleplayService.fetchScenarioDetail(id, { signal }),
      [id],
    ),
  );
  const scenario =
    scenarioResource.data && String(scenarioResource.data.id) === String(id)
      ? scenarioResource.data
      : null;

  const [session, setSession] = useState(null);
  const [inputText, setInputText] = useState('');
  const inputRef = useRef(null);

  // Ô nhập cao theo nội dung (tối đa ~5 dòng) nên không hiện thanh cuộn khi chỉ có một hai dòng.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxHeight = 128;
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [inputText]);
  const [isSending, setIsSending] = useState(false);
  // Đang kết thúc phiên: khóa nút để bấm nhiều lần không gửi trùng.
  const [isFinishing, setIsFinishing] = useState(false);
  const finishingRef = useRef(false);
  // Tin nhắn vừa gửi, hiện ngay trong khung chat trong lúc chờ AI trả lời.
  const [pendingUserMsg, setPendingUserMsg] = useState(null);
  const [showHints, setShowHints] = useState(true);
  const [showTranslations, setShowTranslations] = useState({});
  const [translatingMsgIds, setTranslatingMsgIds] = useState({});
  const [showExplanations, setShowExplanations] = useState({});
  const [isListening, setIsListening] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);
  const [playingMsgId, setPlayingMsgId] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  const messagesContainerRef = useRef(null);
  const speechRecognitionRef = useRef(null);

  useEffect(() => {
    setSession(null);
    setPendingUserMsg(null);
    if (!id || !scenario || String(scenario.id) !== String(id)) return undefined;
    let active = true;
    const currentSession = aiRoleplayService.getRoleplaySession(scenario.id);
    setSession(currentSession);
    aiRoleplayService.initRoleplaySession(scenario.id).then(updated => {
      if (active && updated) setSession(updated);
    }).catch(error => { if (active) showToast(error.message); });
    return () => { active = false; };
  }, [id, scenario?.id]);

  // Khi learner hoàn thành 100% mục tiêu → tự báo hoàn thành lên backend
  // để Admin cập nhật "Lượt hoàn thành" (chỉ báo 1 lần mỗi phiên).
  useEffect(() => {
    if (!id || !session || session.completionReported) return;
    if (!aiRoleplayService.isProgressComplete(id, session)) return;

    aiRoleplayService.reportCompletion(id).then(res => {
      setSession(aiRoleplayService.getRoleplaySession(id));
      if (res && !res.alreadyReported) {
        showToast('🎉 Bạn đã hoàn thành 100% mục tiêu! Tiến độ đã được ghi nhận.');
      }
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, session?.completedTasks?.length, session?.completionReported]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    container.scrollTo({
      top: container.scrollHeight,
      behavior: 'smooth',
    });
  }, [session?.messages, isSending]);

  // Speech Recognition Setup
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = 'vi-VN';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setInputText(prev => prev ? `${prev} ${transcript}` : transcript);
        setIsListening(false);
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      speechRecognitionRef.current = recognition;
    }
  }, []);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  const handleSpeak = (text, msgId = null) => {
    if (!('speechSynthesis' in window)) {
      showToast(bLabel('Trình duyệt không hỗ trợ phát âm.', 'Browser does not support text-to-speech.'));
      return;
    }
    if (msgId != null && playingMsgId === msgId) {
      stopVietnameseSpeech();
      setPlayingMsgId(null);
      return;
    }
    stopVietnameseSpeech();
    setPlayingMsgId(msgId);

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'vi-VN';
    utterance.rate = speechRate;
    utterance.onend = () => setPlayingMsgId((prev) => (prev === msgId ? null : prev));
    utterance.onerror = () => setPlayingMsgId((prev) => (prev === msgId ? null : prev));

    speakWithVietnameseVoice(utterance);
    showToast(bLabel('Đang phát âm tiếng Việt...', 'Playing Vietnamese audio...'));
  };

  const handleToggleVoiceInput = () => {
    if (!speechRecognitionRef.current) {
      showToast(bLabel('Trình duyệt của bạn chưa hỗ trợ nhận diện giọng nói tiếng Việt.', 'Your browser does not support Vietnamese voice recognition.'));
      return;
    }
    if (isListening) {
      speechRecognitionRef.current.stop();
      setIsListening(false);
    } else {
      setIsListening(true);
      speechRecognitionRef.current.start();
      showToast(bLabel('Đang lắng nghe giọng nói của bạn...', 'Listening to your voice...'));
    }
  };

  const handleSendMessage = async (textToSend) => {
    const text = (textToSend || inputText).trim();
    if (!text || isSending || !id) return;

    const userMsg = {
      id: `rp-${Date.now()}-u`,
      sender: 'user',
      text,
      timestamp: new Date().toISOString(),
    };
    setPendingUserMsg(userMsg);
    setIsSending(true);


    // Objectives are ticked from the reply (the backend AI judges them by meaning), not guessed here.

    try {
      const { session: updatedSession } = await aiRoleplayService.sendRoleplayMessage(id, text, userMsg.id);
      setSession(updatedSession);
      setInputText(current => current.trim() === text ? '' : current);
    } catch (e) {
      console.error(e);
      // Gửi lỗi: trả nội dung về ô nhập để người học gửi lại.
      setInputText((current) => current || text);
      showToast(e?.message || bLabel('Lỗi khi gửi tin nhắn roleplay.', 'Error sending roleplay message.'));
    } finally {
      setPendingUserMsg(null);
      setIsSending(false);
    }
  };

  const handleFinishSession = async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setIsFinishing(true);
    try {
      await aiRoleplayService.finishRoleplayAndGetResult(id);
    } catch (e) {
      showToast(e.message || bLabel('Không thể hoàn thành hội thoại.', 'Unable to complete conversation.'));
      return;
    }
    navigate(`/ai-sessions/${id}/result`);
  };

  const handleResetSession = async () => {
    if (await confirm({
      title: bilingualLabel('Bắt đầu lại phiên roleplay?', 'Restart roleplay session?'),
      description: bilingualLabel('Toàn bộ hội thoại và tiến độ trong phiên hiện tại sẽ được đặt lại.', 'All conversation history and progress in this session will be reset.'),
      confirmLabel: bilingualLabel('Bắt đầu lại', 'Restart'),
      tone: 'warning'
    })) {
      const fresh = aiRoleplayService.resetRoleplaySession(id);
      setPendingUserMsg(null);
      setSession(fresh);
      showToast(bilingualLabel('Đã đặt lại phiên hội thoại kịch bản!', 'Roleplay session reset!'));
    }
  };

  const toggleTranslation = async (msg) => {
    const msgId = msg.id;
    if (showTranslations[msgId]) {
      setShowTranslations(prev => ({ ...prev, [msgId]: false }));
      return;
    }
    if (msg.translation) {
      setShowTranslations(prev => ({ ...prev, [msgId]: true }));
      return;
    }
    if (translatingMsgIds[msgId]) return;
    setTranslatingMsgIds(prev => ({ ...prev, [msgId]: true }));
    try {
      const result = await aiRoleplayService.translateMessage(id, msgId, msg.text);
      if (result?.session) {
        setSession(result.session);
        setShowTranslations(prev => ({ ...prev, [msgId]: true }));
      } else {
        showToast(bLabel('Không thể dịch tin nhắn lúc này.', 'Unable to translate this message right now.'));
      }
    } catch {
      showToast(bLabel('Không thể dịch tin nhắn lúc này.', 'Unable to translate this message right now.'));
    } finally {
      setTranslatingMsgIds(prev => ({ ...prev, [msgId]: false }));
    }
  };

  const toggleExplanation = (msgId) => {
    setShowExplanations(prev => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const isNotFound = Boolean(
    scenarioResource.error &&
    (scenarioResource.error.status === 404 ||
      scenarioResource.error.response?.status === 404 ||
      scenarioResource.error.status === 400 ||
      /not found/i.test(String(scenarioResource.error.message || ''))),
  );

  if (scenarioResource.loading && !scenario) {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 py-20 text-center space-y-3" aria-busy="true">
        <Loader2 size={32} className="animate-spin text-[#FF7A00] mx-auto" />
        <p className="text-sm font-semibold text-[#64748B]">
          <BilingualText vi="Đang tải kịch bản luyện nói…" en="Loading roleplay scenario…" />
        </p>
      </div>
    );
  }

  if (scenarioResource.error && !scenario && !isNotFound) {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertTriangle size={36} className="text-amber-500 mx-auto" />
        <h2 className="text-xl font-black text-[#253044]">
          <BilingualText vi="Không thể tải phiên luyện nói" en="Unable to load roleplay session" />
        </h2>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => scenarioResource.reload()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#FF7A00] text-white text-xs font-bold shadow-md hover:bg-[#C2410C] transition-all cursor-pointer"
          >
            <RotateCcw size={14} />
            <span><BilingualText vi="Thử lại" en="Retry" /></span>
          </button>
          <Link
            to={ROUTES.AI_SCENARIOS}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl border border-[#E8E5DF] bg-white text-[#253044] text-xs font-bold hover:bg-[#FFF7E8] transition-all"
          >
            <span><BilingualText vi="Quay lại Danh sách kịch bản" en="Back to Scenario List" /></span>
          </Link>
        </div>
      </div>
    );
  }

  if (!scenario) {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <MessageCircle size={36} className="text-amber-500 mx-auto" />
        <h2 className="text-xl font-black text-[#253044]">
          <BilingualText vi="Không tìm thấy kịch bản này" en="Scenario not found" />
        </h2>
        <p className="text-sm text-[#64748B]">
          <BilingualText vi="Kịch bản này không tồn tại hoặc hiện không khả dụng." en="This scenario does not exist or is currently unavailable." />
        </p>
        <Link
          to={ROUTES.AI_SCENARIOS}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#FF7A00] text-white text-xs font-bold shadow-md hover:bg-[#C2410C] transition-all"
        >
          <span><BilingualText vi="Quay lại Danh sách kịch bản" en="Back to Scenario List" /></span>
        </Link>
      </div>
    );
  }

  const suggestions = aiRoleplayService.getSuggestions(id, session?.messages?.length || 0, session?.completedTasks);
  const visibleMessages = pendingUserMsg
    ? [...(session?.messages || []), pendingUserMsg]
    : (session?.messages || []);
  const totalTasks = scenario.objectives?.length || 1;
  const completedCount = session?.completedTasks?.length || 0;
  const progressPercent = Math.round((completedCount / totalTasks) * 100);

  return (
    <div className="relative min-h-screen bg-[#FFF9ED] text-[#202124] w-full max-w-full px-5 md:px-8 py-6 md:py-8 rounded-3xl space-y-6">
      {confirmationDialog}

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-[#202124] text-white text-xs sm:text-sm font-semibold rounded-2xl shadow-xl border border-white/10"
          >
            <Sparkles size={16} className="text-[#FFCD00]" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Screen Header Bar */}
      <header className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#EADCC7]">
        <div>
          <nav className="flex items-center gap-2 text-xs text-[#715A4F] mb-1.5">
            <Link
              to="/ai-scenarios"
              className="inline-flex items-center gap-1 font-semibold text-[#DA251D] hover:underline transition-colors"
            >
              <ArrowLeft size={13} />
              <BilingualText vi="Thoát kịch bản" en="Exit scenario" />
            </Link>
            <span>/</span>
            <span className="font-medium text-[#4A3B32]">
              <BilingualText vi={scenario.titleVi || scenario.title} en={scenario.titleEn || scenario.title} />
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black text-[#202124] tracking-tight">
              <BilingualText
                vi={<>Phiên Roleplay: {scenario.titleVi || scenario.title}</>}
                en={<>Roleplay session: {scenario.titleEn || scenario.title}</>}
              />
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF2D6] text-[#EA580C] border border-[#FDE68A] text-xs font-bold">
              {scenario.level || 'A1 - A2'}
            </span>
          </div>
        </div>

        {/* Speed & Global Actions */}
        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          {/* Audio speed pill */}
          <div className="rp-speed-group shadow-xs">
            <span className="px-2 text-[#64748B] text-[11px] font-semibold"><BilingualText vi="Tốc độ đọc:" en="Audio speed:" /></span>
            <button
              type="button"
              onClick={() => setSpeechRate(0.7)}
              className={`rp-speed-btn ${speechRate === 0.7 ? 'is-active' : ''}`}
            >
              <BilingualText vi="0.7x Chậm" en="0.7x Slow" />
            </button>
            <button
              type="button"
              onClick={() => setSpeechRate(1)}
              className={`rp-speed-btn ${speechRate >= 0.9 ? 'is-active' : ''}`}
            >
              <BilingualText vi="1.0x Chuẩn" en="1.0x Normal" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetSession}
            className="rp-header-btn"
          >
            <RotateCcw size={14} />
            <BilingualText vi="Bắt đầu lại" en="Restart" />
          </button>
        </div>
      </header>

      {/* 2-Column Live Roleplay Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Dialogue Chat Window (Col 8) */}
        <main className="lg:col-span-8 flex flex-col bg-white rounded-3xl border border-[#DECBB4] shadow-md overflow-hidden min-h-[720px]">
          {/* Partner Status Header */}
          <div className="px-6 py-4 bg-white border-b border-[#E8E5DF] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div className="relative w-12 h-12 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-2xl shadow-xs shrink-0">
                {scenario.aiRole.avatar}
                <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white ring-1 ring-emerald-300" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-black text-[#1E293B] leading-tight">
                  {scenario.aiRole.name}
                </h3>
                <p className="text-xs text-[#64748B] leading-snug mt-1">
                  {scenario.aiRole.role}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowHints(!showHints)}
              className={`rp-hints-btn shrink-0 whitespace-nowrap ${showHints ? 'is-active' : ''}`}
            >
              <Lightbulb size={14} className={`shrink-0 ${showHints ? 'text-[#EA580C]' : 'text-[#64748B]'}`} />
              <BilingualText vi={showHints ? 'Ẩn gợi ý' : 'Hiện gợi ý trả lời'} en={showHints ? 'Hide hints' : 'Show response hints'} />
            </button>
          </div>

          {/* Messages Flow Area */}
          <div
            ref={messagesContainerRef}
            className="flex-1 p-6 sm:p-8 overflow-y-auto max-h-[640px] min-h-[460px] space-y-6 bg-gradient-to-b from-[#FAF8F5]/40 via-white to-[#FAF8F5]/40"
          >
            {visibleMessages.map((msg) => {
              const isAi = msg.sender === 'ai';
              const isTranslating = !!showTranslations[msg.id];
              const isExplaining = !!showExplanations[msg.id];
              const isPlayingThis = playingMsgId === msg.id;

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className={`flex items-start gap-3 ${isAi ? 'justify-start' : 'justify-end'}`}
                >
                  {/* AI partner avatar (same footprint as AI Tutor) */}
                  {isAi && (
                    <div className="w-8 h-8 rounded-full shrink-0 bg-[#fff7ed] border-[1.5px] border-[#fed7aa] shadow-xs flex items-center justify-center text-base mt-1">
                      {scenario.aiRole.avatar}
                    </div>
                  )}

                  <div
                    className={`flex flex-col ${
                      isAi
                        ? 'items-start max-w-[85%] sm:max-w-[78%] xl:max-w-[72%]'
                        : 'ai-tutor-user-message-container items-end'
                    }`}
                  >
                    <div
                      className={`ai-tutor-message leading-relaxed ${
                        isAi
                          ? 'ai-tutor-message--ai bg-[#ecfdf5] border border-[rgba(213,221,203,0.85)] text-[#1e293b] rounded-2xl rounded-tl-sm p-3.5 sm:p-4 text-xs sm:text-sm shadow-xs'
                          : 'ai-tutor-message--user bg-[#ea580c] text-white rounded-2xl rounded-tr-sm p-2.5 sm:p-3 px-3.5 sm:px-4 text-xs sm:text-sm font-medium shadow-md'
                      }`}
                    >
                      <p className="m-0 whitespace-pre-wrap">{msg.text}</p>

                      {/* Translation */}
                      {isAi && isTranslating && msg.translation && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          className="mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs flex items-start gap-2"
                        >
                          <Languages size={13} className="text-sky-600 mt-0.5 shrink-0" />
                          <span className="italic leading-relaxed">{msg.translation}</span>
                        </motion.div>
                      )}

                      {/* Context explanation */}
                      {isAi && isExplaining && msg.explanation && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          className="mt-2.5 p-3 rounded-2xl bg-[#FFF9EE] border border-[#DECBB4] text-[#431914] text-xs space-y-1 shadow-2xs"
                        >
                          <div className="flex items-center gap-1.5 font-bold text-[#DA251D]">
                            <HelpCircle size={13} className="shrink-0" />
                            <BilingualText vi="Giải thích ngữ cảnh & cách dùng:" en="Context & usage explanation:" />
                          </div>
                          <p className="text-[#431914]/90 leading-relaxed m-0">{msg.explanation}</p>
                        </motion.div>
                      )}
                    </div>

                    {/* Minimal inline actions under AI messages, like AI Tutor */}
                    {isAi && (
                      <div className="ai-coach-coursera__msg-actions flex items-center gap-3.5 mt-1.5 ml-1">
                        <button
                          type="button"
                          onClick={() => handleSpeak(msg.text, msg.id)}
                          className={`ai-coach-coursera__action-btn ${isPlayingThis ? 'is-active' : ''}`}
                          title={bilingualLabel('Nghe phát âm chuẩn', 'Listen to standard pronunciation')}
                        >
                          {isPlayingThis ? <VolumeX size={12} className="text-orange-600 animate-pulse" /> : <Volume2 size={12} />}
                          <BilingualText vi={isPlayingThis ? 'Đang đọc' : 'Nghe'} en={isPlayingThis ? 'Playing' : 'Listen'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleTranslation(msg)}
                          disabled={!!translatingMsgIds[msg.id]}
                          className={`ai-coach-coursera__action-btn ${isTranslating ? 'is-active' : ''}`}
                          title={bilingualLabel('Dịch câu nói sang tiếng Anh', 'Translate sentence to English')}
                        >
                          {translatingMsgIds[msg.id] ? <Loader2 size={12} className="animate-spin" /> : <Languages size={12} />}
                          <BilingualText
                            vi={translatingMsgIds[msg.id] ? 'Đang dịch…' : (isTranslating ? 'Ẩn dịch' : 'Dịch')}
                            en={translatingMsgIds[msg.id] ? 'Translating…' : (isTranslating ? 'Hide translation' : 'Translate')}
                          />
                        </button>
                        {msg.explanation && (
                          <button
                            type="button"
                            onClick={() => toggleExplanation(msg.id)}
                            className={`ai-coach-coursera__action-btn ${isExplaining ? 'is-active' : ''}`}
                            title={bilingualLabel('Giải thích từ vựng & sắc thái văn hóa', 'Explain vocabulary & cultural nuances')}
                          >
                            <HelpCircle size={12} />
                            <BilingualText vi={isExplaining ? 'Ẩn giải thích' : 'Giải thích'} en={isExplaining ? 'Hide explanation' : 'Explain'} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}

            {/* AI Typing Indicator (AI Tutor style) */}
            {isSending && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-start gap-3"
              >
                <div className="w-8 h-8 rounded-full shrink-0 bg-[#fff7ed] border-[1.5px] border-[#fed7aa] shadow-xs flex items-center justify-center text-base mt-1">
                  {scenario.aiRole.avatar}
                </div>
                <div className="p-3 px-4 rounded-2xl rounded-tl-sm bg-[#ecfdf5] border border-[rgba(213,221,203,0.85)] shadow-xs flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ea580c] animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ea580c] animate-bounce" style={{ animationDelay: '0.15s' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ea580c] animate-bounce" style={{ animationDelay: '0.3s' }} />
                  </div>
                  <span className="text-xs font-semibold text-stone-600">
                    <BilingualText vi={`${scenario.aiRole.name} đang trả lời...`} en={`${scenario.aiRole.name} is replying...`} />
                  </span>
                </div>
              </motion.div>
            )}

          </div>

          {/* Suggested Hints for User */}
          <AnimatePresence>
            {showHints && suggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="px-6 py-4 bg-[#FFFDF9] border-t border-[#E8E5DF] space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#EA580C] uppercase tracking-wider">
                    <Lightbulb size={13} className="text-[#EA580C]" />
                    <BilingualText vi="Gợi ý câu trả lời tự nhiên (Bấm để gửi ngay):" en="Natural response hints (Click to send):" />
                  </div>
                  <span className="text-[10px] text-[#64748B]"><BilingualText vi="Chạm 1 lần để nói" en="Tap once to speak" /></span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {suggestions.map((sug, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSendMessage(sug.text)}
                      disabled={isSending}
                      className="rp-suggestion-btn group"
                    >
                      <span className="text-xs font-bold text-[#1E293B] group-hover:text-[#EA580C] transition-colors leading-tight">
                        "{sug.text}"
                      </span>
                      <span className="text-[11px] text-[#64748B] italic mt-0.5 line-clamp-1">
                        ({sug.meaning})
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* User Input Console */}
          <div className="roleplay-input-console p-4 sm:p-5 bg-white border-t border-[#E8E5DF]">
            <div className="flex items-center gap-3">
              {/* Mic Speech Button */}
              <button
                type="button"
                onClick={handleToggleVoiceInput}
                disabled={isSending}
                className={`rp-mic-btn relative ${isListening ? 'is-active' : ''}`}
                title={isListening ? bilingualLabel('Đang nghe giọng nói... Bấm để dừng', 'Listening... Click to stop') : bilingualLabel('Bấm để nói tiếng Việt (Microphone)', 'Click to speak Vietnamese (Microphone)')}
              >
                <Mic size={18} className={isListening ? 'animate-bounce' : ''} />
                {isListening && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#FFCD00] border-2 border-white" />
                )}
              </button>

              {/* Textarea */}
              <div className="relative flex-1">
                <textarea
                  ref={inputRef}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  rows={1}
                  disabled={isSending}
                  placeholder={bLabel(`Nhập câu thoại tiếng Việt của bạn với ${scenario.aiRole.name}...`, `Type your Vietnamese response to ${scenario.aiRole.name}...`)}
                  className="rp-chat-input w-full resize-none pl-4 pr-4 sm:pr-28 py-2.5 bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/10 rounded-2xl text-xs sm:text-sm text-[#1E293B] placeholder-[#64748B]/60 transition-all outline-hidden leading-relaxed"
                />
                <span className="absolute right-3 bottom-2 text-[10px] text-[#64748B]/70 hidden sm:inline">
                  <BilingualText vi="Enter ↵ để gửi" en="Enter ↵ to send" />
                </span>
              </div>

              {/* Send Button */}
              <button
                type="button"
                onClick={() => handleSendMessage()}
                disabled={!inputText.trim() || isSending}
                className="rp-send-btn"
              >
                <span><BilingualText vi="Gửi" en="Send" /></span>
                <Send size={15} />
              </button>
            </div>
          </div>
        </main>

        {/* Right Mission Sidebar (Col 4) */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Mission Progress Card */}
          <div className="bg-white rounded-3xl border border-[#E8E5DF] p-5 sm:p-6 shadow-xs space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold text-[#EA580C] uppercase tracking-wider">
                  <BilingualText vi="Tiến độ kịch bản" en="Scenario progress" />
                </span>
                <span className="text-xs font-bold text-[#1E293B]">
                  <BilingualText
                    vi={`${completedCount}/${totalTasks} mục tiêu (${progressPercent}%)`}
                    en={`${completedCount}/${totalTasks} goals (${progressPercent}%)`}
                  />
                </span>
              </div>
              <h3 className="text-base font-black text-[#1E293B] tracking-tight">
                <BilingualText vi="Mục tiêu đối thoại" en="Dialogue objectives" />
              </h3>

              {/* Progress bar */}
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden mt-2.5 border border-slate-200/50">
                <div
                  className="h-full bg-gradient-to-r from-[#FF7A00] to-[#10B981] rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              {session?.completionReported && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200/60">
                  <CheckCircle2 size={12} />
                  <BilingualText>{"Đã ghi nhận hoàn thành kịch bản"}</BilingualText>
                </div>
              )}
            </div>

            {/* Checklist */}
            <div className="space-y-2.5 pt-1">
              {scenario.objectives?.map((task, idx) => {
                const isDone = session?.completedTasks?.includes(task.id);
                return (
                  <div
                    key={task.id}
                    className={`flex items-start gap-3 p-3.5 rounded-2xl border transition-all ${
                      isDone
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950 shadow-2xs'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-slate-700'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                        isDone
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-white border border-slate-300 text-slate-500'
                      }`}
                    >
                      {isDone ? '✓' : idx + 1}
                    </span>

                    <div className="flex-1 text-xs leading-snug">
                      <div className={`font-semibold ${isDone ? 'line-through opacity-75' : 'text-slate-800'}`}>
                        {isVi ? (task.labelVi || task.label) : (task.labelEn || task.label)}
                      </div>
                      {isDone && (
                        <span className="inline-block mt-1 text-[10px] font-bold text-emerald-700">
                          ✨ <BilingualText vi="Đã hoàn thành!" en="Completed!" />
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Roleplay Persona Card */}
          <div className="bg-gradient-to-br from-[#FFFDF9] to-[#FFF7ED] rounded-3xl border border-[#FED7AA] p-5 shadow-xs space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#C2410C]">
              <span>🎭</span>
              <BilingualText vi="Nhắc nhở vai diễn của bạn:" en="Your role reminder:" />
            </div>

            <div className="text-xs text-[#78350F] leading-relaxed">
              <BilingualText vi="Bạn đang đóng vai:" en="You are playing:" />{' '}
              <strong className="text-[#EA580C] font-black">
                <BilingualText
                  vi={scenario.learnerRole?.roleVi || scenario.learnerRole?.role || 'Du khách'}
                  en={scenario.learnerRole?.roleEn || scenario.learnerRole?.role || 'Traveler'}
                />
              </strong>.
              <p className="mt-1.5 text-slate-600 font-normal">
                <BilingualText
                  vi={scenario.learnerRole?.pronounGuideVi || 'Hãy giữ nhất quán cặp đại từ xưng hô phù hợp với vai diễn và thêm "dạ", "ạ", "nhé" tự nhiên như giao tiếp đời thường!'}
                  en={scenario.learnerRole?.pronounGuideEn || 'Keep your address terms consistent with the role relationship and use natural spoken particles like "dạ", "ạ", "nhé"!'}
                />
              </p>
            </div>
          </div>

          {/* Finish & View Results CTA */}
          <button
            type="button"
            onClick={handleFinishSession}
            disabled={isFinishing}
            aria-busy={isFinishing}
            className="rp-cta-btn"
          >
            {isFinishing ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <BilingualText vi="Đang lưu kết quả…" en="Saving your result…" />
              </>
            ) : (
              <>
                <Award size={16} />
                <BilingualText vi="Hoàn tất & Nhận đánh giá ➔" en="Complete & View Evaluation ➔" />
              </>
            )}
          </button>
        </aside>
      </div>
    </div>
  );
}
