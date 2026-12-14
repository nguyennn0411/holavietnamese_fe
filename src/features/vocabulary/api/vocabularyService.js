/**
 * Gọi API sổ tay từ vựng của học viên: thêm, sửa, xóa, luyện tập, lưu từ từ bài học/từ điển.
 */
import { VocabularyEntry } from '@/features/vocabulary/models/VocabularyEntry'
import axiosClient from '@/shared/api/axiosClient'
import { vocabularyCatalogService } from '@/features/vocabulary/api/vocabularyCatalogService'

export const VOCABULARY_NOTEBOOK_CHANGED_EVENT = 'hola:vocabulary-notebook-changed'

const masterVocabularyCache = new Map()

/**
 * Match Backend VocabularyText.notebookMeaning(meaning) exactly:
 * 1. translationEn (non-blank)
 * 2. definitionVi (non-blank)
 * 3. definitionEn (non-blank)
 * Trimmed and capped at 1000 chars.
 */
export function notebookMeaningOf(meaning) {
  if (!meaning) return ''
  const raw =
    (typeof meaning.translationEn === 'string' && meaning.translationEn.trim()) ||
    (typeof meaning.definitionVi === 'string' && meaning.definitionVi.trim()) ||
    (typeof meaning.definitionEn === 'string' && meaning.definitionEn.trim()) ||
    ''
  return raw.trim().slice(0, 1000)
}

// Tìm từ gốc trong kho từ vựng để gắn vào mục sổ tay.
async function resolveMasterVocabulary(masterVocabularyId, source) {
  if (
    source &&
    typeof source.word === 'string' &&
    source.word.trim() &&
    Array.isArray(source.meanings) &&
    source.meanings.some(m => notebookMeaningOf(m))
  ) {
    return source
  }
  const key = String(masterVocabularyId)
  if (masterVocabularyCache.has(key)) {
    return masterVocabularyCache.get(key)
  }
  const master = await vocabularyCatalogService.get(masterVocabularyId)
  if (master?.id != null) {
    masterVocabularyCache.set(key, master)
  }
  return master
}

// Phat su kien dong bo khi so tay thay doi de cac man hinh dang mo cap nhat kip thoi.
function notifyNotebookChanged(detail) {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent(VOCABULARY_NOTEBOOK_CHANGED_EVENT, { detail }))
  }
}

// Dịch vụ sổ tay.
export const vocabularyService = {
  async summary(options = {}) {
    const response = await axiosClient.get('/api/me/vocabulary/summary', options)
    return response?.result ?? response
  },
  async list(filters = {}, options = {}) {
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '' && value != null))
    return (await axiosClient.get('/api/me/vocabulary', { ...options, params })).map(v => new VocabularyEntry(v))
  },
  async page(filters = {}, options = {}) {
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '' && value != null))
    const result = await axiosClient.get('/api/me/vocabulary/page', { ...options, params })
    return { ...result, content: (result.content ?? []).map(value => new VocabularyEntry(value)) }
  },
  async practice(limit = 20, options = {}) {
    return (await axiosClient.get('/api/me/vocabulary/practice', { ...options, params: { limit } }))
      .map(value => new VocabularyEntry(value))
  },
  async findByMaster(masterVocabularyId, options = {}) {
    try {
      return new VocabularyEntry(await axiosClient.get(`/api/me/vocabulary/by-master/${encodeURIComponent(String(masterVocabularyId))}`, options))
    } catch (error) {
      if (error.status === 404) return null
      throw error
    }
  },
  async get(id, options = {}) { return new VocabularyEntry(await axiosClient.get(`/api/me/vocabulary/${id}`, options)) },
  async add(entry) {
    const saved = new VocabularyEntry(await axiosClient.post('/api/me/vocabulary', validate(entry)))
    notifyNotebookChanged({ action: 'add', entry: saved })
    return saved
  },
  async update(id, entry) {
    const updated = new VocabularyEntry(await axiosClient.put(`/api/me/vocabulary/${id}`, validate(entry)))
    notifyNotebookChanged({ action: 'update', entry: updated })
    return updated
  },
  async delete(id) {
    await axiosClient.delete(`/api/me/vocabulary/${id}`)
    notifyNotebookChanged({ action: 'delete', id })
    return null
  },
  async enrichWord({ word, context = '', lessonTitle = '' }) {
    const response = await axiosClient.post('/api/ai/vocabulary/enrich', { word, context, lessonTitle })
    return response?.result ?? response
  },
  // Lưu một từ vào sổ tay (báo sự kiện để các nơi khác cập nhật).
  async saveWord(source, lessonId = null) {
    const rawMasterId =
      source.masterVocabularyId ??
      (lessonId == null && source.wordVi == null && Array.isArray(source.meanings) ? source.id : null)
    const isMaster = rawMasterId != null && /^\d+$/.test(String(rawMasterId)) && Number(rawMasterId) > 0

    if (isMaster) {
      const masterVocabularyId = Number(rawMasterId)
      const master = await resolveMasterVocabulary(masterVocabularyId, source)
      const firstValidMeaning = (master?.meanings || []).find(m => notebookMeaningOf(m))
      const canonicalWord = String(master?.word || '').trim()
      const canonicalMeaning = notebookMeaningOf(firstValidMeaning)
      if (!canonicalWord || !canonicalMeaning) {
        const isVi = typeof localStorage !== 'undefined' && (localStorage.getItem('hola:ui-language') || 'en').startsWith('vi')
        throw new Error(
          isVi
            ? 'Không thể lưu vì từ vựng chuẩn chưa có nghĩa hợp lệ.'
            : 'Cannot save because the master vocabulary entry has no valid meaning.',
        )
      }
      const exampleSentence = String(
        source.exampleVi ?? firstValidMeaning?.examples?.[0]?.exampleVi ?? source.exampleSentence ?? '',
      ).trim().slice(0, 2000)
      const note = String(source.note || firstValidMeaning?.usageNote || '').trim().slice(0, 2000)
      return vocabularyService.add({
        lessonId,
        masterVocabularyId,
        word: canonicalWord,
        meaning: canonicalMeaning,
        pronunciation: master?.pronunciation ?? source.pronunciation ?? '',
        exampleSentence,
        note,
      })
    }

    const meaning = source.meanings?.[0]
    const exampleSentence = source.exampleVi ?? meaning?.examples?.[0]?.exampleVi ?? source.exampleSentence ?? ''
    const note = meaning?.usageNote ?? source.note ?? ''
    return vocabularyService.add({
      lessonId,
      word: source.wordVi ?? source.word,
      meaning: source.meaningEn ?? (meaning ? notebookMeaningOf(meaning) : source.meaning),
      pronunciation: source.pronunciation ?? '',
      exampleSentence,
      note,
    })
  }
}

// Kiểm tra dữ liệu bắt buộc.
function validate(data) {
  if (!data.word?.trim() || !data.meaning?.trim()) {
    const isVi = typeof localStorage !== 'undefined' && (localStorage.getItem('hola:ui-language') || 'en').startsWith('vi')
    throw new Error(isVi ? 'Từ và nghĩa không được để trống.' : 'Word and meaning are required.')
  }
  return { ...data, word: data.word.trim(), meaning: data.meaning.trim() }
}
