/**
 * Danh sách thẻ so sánh từ vựng vùng miền (bỏ các mục không có khác biệt).
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { EmptyState, Notice, Pagination } from '@/shared/components/common/Ui';
import { ROUTES } from '@/constants/routes';
import { RegionalVocabularyComparisonCard } from '@/features/explore/regional/components/RegionalVocabularyComparisonCard';
import '@/features/explore/regional/components/regional.css';

// Chuẩn hóa từ để so sánh.
function normalizeWord(value) {
  return String(value || '').trim().toLocaleLowerCase('vi');
}

// Ghi chú có phải câu chung chung không.
function isGenericStandardNote(note) {
  const text = String(note || '').trim();
  if (!text) return true;
  return /^(Từ phổ thông|Lời chào phổ thông|Standard\s+(Vietnamese\s+)?(word|greeting))/i.test(text);
}

// Biến thể có thực sự khác từ chuẩn không.
function hasComparisonValue(standardWord, standardPronunciation, variant) {
  const std = normalizeWord(standardWord);
  const local = normalizeWord(variant?.word);
  if (!local) return false;
  if (std !== local) return true;
  const distinctPronunciation = Boolean(
    variant?.pronunciation?.trim() &&
    standardPronunciation &&
    variant.pronunciation.trim() !== standardPronunciation.trim(),
  );
  const hasRealNote = !isGenericStandardNote(variant?.usageNote) || !isGenericStandardNote(variant?.usageNoteEn);
  return distinctPronunciation || hasRealNote;
}

/**
 * Build display cards for destination vocabulary:
 * - Regional comparison cards when a Master Vocabulary has meaningful regional variants.
 * - Local cultural vocabulary cards when a linked Master Vocabulary has no distinct regional variant
 *   (no fake self-comparisons).
 * Preserves destination display_order from `vocabulary` and never merges distinct vocabularyIds.
 */
export function groupRegionalVocabularyCards(regionalVariants = [], vocabulary = [], destinationRegion = null) {
  const variantsByMaster = new Map();
  const orphanBuckets = new Map();

  for (const variant of regionalVariants || []) {
    if (!variant?.word?.trim()) continue;
    const hasMaster = variant.vocabularyId != null && /^\d+$/.test(String(variant.vocabularyId));
    if (hasMaster) {
      const mKey = String(variant.vocabularyId);
      if (!variantsByMaster.has(mKey)) variantsByMaster.set(mKey, []);
      const list = variantsByMaster.get(mKey);
      if (!list.some((existing) => existing.id != null && existing.id === variant.id)) {
        list.push(variant);
      }
    } else {
      const oKey = `variant-${variant.id ?? variant.word}`;
      if (!orphanBuckets.has(oKey)) {
        orphanBuckets.set(oKey, {
          key: oKey,
          vocabularyId: null,
          standardWord: (variant.masterWord || variant.word || '').trim(),
          standardPronunciation: '',
          standardAudioUrl: '',
          meaningVi: (variant.meaning || '').trim(),
          meaningEn: (variant.meaningEn || '').trim(),
          usageNote: '',
          allVariants: [],
        });
      }
      orphanBuckets.get(oKey).allVariants.push(variant);
    }
  }

  const pickLocalVariants = (standardWord, standardPronunciation, allVariants) => {
    const regionMatches = destinationRegion
      ? allVariants.filter((item) => item.region === destinationRegion)
      : allVariants;
    const preferredPool = regionMatches.length > 0 ? regionMatches : allVariants;
    const primaryRegion = regionMatches.length > 0
      ? destinationRegion
      : (preferredPool[0]?.region || destinationRegion || 'NORTH');

    const meaningfulLocal = preferredPool.filter((variant) =>
      hasComparisonValue(standardWord, standardPronunciation, variant),
    );
    const seenWords = new Set();
    const localVariants = [];
    for (const variant of meaningfulLocal) {
      const wKey = normalizeWord(variant.word);
      if (seenWords.has(wKey)) continue;
      seenWords.add(wKey);
      localVariants.push(variant);
    }
    return { primaryRegion, localVariants };
  };

  const cards = [];
  const handledMasterIds = new Set();

  for (const item of vocabulary || []) {
    if (!item?.word?.trim()) continue;
    const masterId = item.id != null && /^\d+$/.test(String(item.id)) ? Number(item.id) : null;
    const mKey = masterId != null ? String(masterId) : null;
    if (mKey) handledMasterIds.add(mKey);

    const standardWord = item.word.trim();
    const standardPronunciation = (item.pronunciation || '').trim();
    const allVariants = mKey ? (variantsByMaster.get(mKey) || []) : [];
    const { primaryRegion, localVariants } = pickLocalVariants(standardWord, standardPronunciation, allVariants);

    const firstVariant = localVariants[0] || allVariants[0] || null;
    const meaningVi = (item.definitionVi || firstVariant?.meaning || '').trim();
    const meaningEn = (item.translationEn || firstVariant?.meaningEn || '').trim();
    const usageNote = (item.usageNote || '').trim();

    if (localVariants.length > 0) {
      cards.push({
        key: mKey ? `master-${mKey}` : `word-${standardWord}`,
        kind: 'regional',
        vocabularyId: masterId,
        standardWord,
        standardPronunciation,
        standardAudioUrl: item.audioUrl || '',
        meaningVi,
        meaningEn,
        usageNote,
        primaryRegion,
        localVariants,
      });
    } else if (meaningVi || meaningEn || usageNote) {
      cards.push({
        key: mKey ? `master-${mKey}` : `word-${standardWord}`,
        kind: 'cultural',
        vocabularyId: masterId,
        standardWord,
        standardPronunciation,
        standardAudioUrl: item.audioUrl || '',
        meaningVi,
        meaningEn,
        usageNote,
        primaryRegion: destinationRegion || 'NORTH',
        localVariants: [],
      });
    }
  }

  // Fallback for regionalVariants whose masterId wasn't in `vocabulary`
  for (const [mKey, allVariants] of variantsByMaster.entries()) {
    if (handledMasterIds.has(mKey)) continue;
    const first = allVariants[0];
    const standardWord = (first?.masterWord || first?.word || '').trim();
    const { primaryRegion, localVariants } = pickLocalVariants(standardWord, '', allVariants);
    if (localVariants.length === 0) continue;
    cards.push({
      key: `master-${mKey}`,
      kind: 'regional',
      vocabularyId: Number(mKey),
      standardWord,
      standardPronunciation: '',
      standardAudioUrl: '',
      meaningVi: (first?.meaning || '').trim(),
      meaningEn: (first?.meaningEn || '').trim(),
      usageNote: '',
      primaryRegion,
      localVariants,
    });
  }

  for (const bucket of orphanBuckets.values()) {
    const { primaryRegion, localVariants } = pickLocalVariants(bucket.standardWord, '', bucket.allVariants);
    if (localVariants.length === 0) continue;
    cards.push({
      key: bucket.key,
      kind: 'regional',
      vocabularyId: null,
      standardWord: bucket.standardWord,
      standardPronunciation: '',
      standardAudioUrl: '',
      meaningVi: bucket.meaningVi,
      meaningEn: bucket.meaningEn,
      usageNote: '',
      primaryRegion,
      localVariants,
    });
  }

  return cards;
}

// Danh sách thẻ.
export function RegionalVocabularyComparisonCards({
  regionalVariants = [],
  vocabulary = [],
  destinationRegion = null,
  page = 0,
  totalPages = 0,
  totalGroups = 0,
  pageSize = 10,
  loading = false,
  error = '',
  onRetry,
  onPageChange,
  onOpenDetail,
  savedByMasterId,
  savedByWord,
  checkingSaved = false,
  onSaved,
  onDeleted,
}) {
  const cards = useMemo(
    () => groupRegionalVocabularyCards(regionalVariants, vocabulary, destinationRegion),
    [regionalVariants, vocabulary, destinationRegion],
  );

  return (
    <section className="card destination-regional-vocabulary">
      <div className="destination-regional-vocabulary__header">
        <div className="destination-regional-vocabulary__heading">
          <h2>
            <BilingualText vi="Từ ngữ đặc trưng địa phương" en="Local expressions" />
          </h2>
          <p>
            <BilingualText
              vi="Khám phá những cách gọi khác nhau trong tiếng Việt."
              en="Discover how Vietnamese words vary across regions."
            />
          </p>
        </div>
        <Link className="destination-regional-vocabulary__compare-link" to={ROUTES.REGIONAL_VIETNAMESE}>
          <BilingualText vi="So sánh vùng miền →" en="Compare regions →" />
        </Link>
      </div>

      {error ? (
        <div className="destination-regional-vocabulary__error">
          <Notice kind="error">
            <BilingualText
              vi="Không thể tải danh sách từ ngữ vùng miền lúc này."
              en="Unable to load regional expressions right now."
            />
          </Notice>
          {onRetry && (
            <button
              type="button"
              className="secondary destination-regional-vocabulary__retry-btn vocab-action-btn"
              onClick={onRetry}
            >
              <BilingualText vi="Thử lại" en="Try again" />
            </button>
          )}
        </div>
      ) : loading ? (
        <div className="destination-regional-vocabulary__grid-wrap">
          <div className="regional-vocabulary-grid" aria-busy="true" aria-label="Loading regional vocabulary">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="regional-vocabulary-skeleton">
                <div className="regional-vocabulary-skeleton__top" />
                <div className="regional-vocabulary-skeleton__body">
                  <div className="regional-vocabulary-skeleton__col" />
                  <div className="regional-vocabulary-skeleton__col" />
                </div>
                <div className="regional-vocabulary-skeleton__footer" />
              </div>
            ))}
          </div>
        </div>
      ) : cards.length > 0 ? (
        <>
          <div className="destination-regional-vocabulary__tip" role="note">
            <Info size={15} aria-hidden="true" />
            <span>
              <BilingualText
                vi="Cách dùng từ có thể thay đổi tùy địa phương và ngữ cảnh. Bạn vẫn có thể sử dụng tiếng Việt phổ thông khi giao tiếp."
                en="Word usage may vary by region and context. Standard Vietnamese is still appropriate for everyday communication."
              />
            </span>
          </div>

          <div className="destination-regional-vocabulary__grid-wrap">
            <div className="regional-vocabulary-grid">
              {cards.map((group) => {
                const savedEntry =
                  (group.vocabularyId != null && savedByMasterId?.get(String(group.vocabularyId))) ||
                  savedByWord?.get(normalizeWord(group.standardWord)) ||
                  null;
                return (
                  <RegionalVocabularyComparisonCard
                    key={group.key}
                    group={group}
                    savedEntry={savedEntry}
                    checkingSaved={checkingSaved}
                    onSaved={onSaved}
                    onDeleted={onDeleted}
                    onOpenDetail={onOpenDetail}
                  />
                );
              })}
            </div>
          </div>

          {totalPages > 1 && (
            <div className="vocab-section-pagination">
              {totalGroups > 0 && (
                <p className="vocab-section-pagination__summary">
                  <BilingualText
                    vi={`Hiển thị ${page * pageSize + 1}–${Math.min((page + 1) * pageSize, totalGroups)} trong ${totalGroups} từ`}
                    en={`Showing ${page * pageSize + 1}–${Math.min((page + 1) * pageSize, totalGroups)} of ${totalGroups} words`}
                  />
                </p>
              )}
              <Pagination
                page={page}
                totalPages={totalPages}
                onChange={onPageChange}
                buttonClassName="vocab-action-btn"
              />
            </div>
          )}
        </>
      ) : (
        <EmptyState
          title={<BilingualText vi="Chưa có từ ngữ vùng miền liên quan đến điểm đến này." en="No regional expressions are available for this destination yet." />}
        >
          <Link className="destination-regional-vocabulary__compare-link" to={ROUTES.REGIONAL_VIETNAMESE}>
            <BilingualText vi="So sánh vùng miền →" en="Compare regions →" />
          </Link>
        </EmptyState>
      )}
    </section>
  );
}
