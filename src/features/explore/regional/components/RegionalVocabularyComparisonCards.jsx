import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { EmptyState, Notice, Pagination } from '@/shared/components/common/Ui';
import { ROUTES } from '@/constants/routes';
import { RegionalVocabularyComparisonCard } from '@/features/explore/regional/components/RegionalVocabularyComparisonCard';
import '@/features/explore/regional/components/regional.css';

function normalizeWord(value) {
  return String(value || '').trim().toLocaleLowerCase('vi');
}

function isGenericStandardNote(note) {
  const text = String(note || '').trim();
  if (!text) return true;
  return /^(Từ phổ thông|Lời chào phổ thông|Standard\s+(Vietnamese\s+)?(word|greeting))/i.test(text);
}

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
 * Group regional variants by numeric master vocabularyId and prioritize the current destination's region.
 * Never merges distinct vocabularyIds by string word and filters out non-informative identical entries.
 */
export function groupRegionalVocabularyCards(regionalVariants = [], vocabulary = [], destinationRegion = null) {
  const vocabById = new Map();
  for (const item of vocabulary || []) {
    if (item?.id != null) {
      vocabById.set(String(item.id), item);
    }
  }

  const buckets = new Map();
  for (const variant of regionalVariants || []) {
    if (!variant?.word?.trim()) continue;
    const hasMaster = variant.vocabularyId != null && /^\d+$/.test(String(variant.vocabularyId));
    const key = hasMaster ? `master-${variant.vocabularyId}` : `variant-${variant.id ?? variant.word}`;
    const masterId = hasMaster ? Number(variant.vocabularyId) : null;
    const masterInfo = masterId != null ? vocabById.get(String(masterId)) : null;

    if (!buckets.has(key)) {
      buckets.set(key, {
        key,
        vocabularyId: masterId,
        standardWord: (variant.masterWord || masterInfo?.word || '').trim(),
        standardPronunciation: (masterInfo?.pronunciation || '').trim(),
        standardAudioUrl: masterInfo?.audioUrl || '',
        meaningVi: (variant.meaning || '').trim(),
        meaningEn: (variant.meaningEn || '').trim(),
        allVariants: [],
      });
    }

    const bucket = buckets.get(key);
    if (!bucket.standardWord && variant.masterWord) {
      bucket.standardWord = variant.masterWord.trim();
    }
    if (!bucket.meaningVi && variant.meaning) {
      bucket.meaningVi = variant.meaning.trim();
    }
    if (!bucket.meaningEn && variant.meaningEn) {
      bucket.meaningEn = variant.meaningEn.trim();
    }
    if (!bucket.allVariants.some((existing) => existing.id != null && existing.id === variant.id)) {
      bucket.allVariants.push(variant);
    }
  }

  const cards = [];
  for (const bucket of buckets.values()) {
    const standardWord = bucket.standardWord || bucket.allVariants[0]?.word || '';
    const regionMatches = destinationRegion
      ? bucket.allVariants.filter((item) => item.region === destinationRegion)
      : bucket.allVariants;
    const preferredPool = regionMatches.length > 0 ? regionMatches : bucket.allVariants;
    const primaryRegion = regionMatches.length > 0
      ? destinationRegion
      : (preferredPool[0]?.region || destinationRegion || 'NORTH');

    const meaningfulLocal = preferredPool.filter((variant) =>
      hasComparisonValue(standardWord, bucket.standardPronunciation, variant),
    );
    if (meaningfulLocal.length === 0) {
      continue;
    }

    // Deduplicate variants with the same word inside the same region bucket
    const seenWords = new Set();
    const localVariants = [];
    for (const variant of meaningfulLocal) {
      const wKey = normalizeWord(variant.word);
      if (seenWords.has(wKey)) continue;
      seenWords.add(wKey);
      localVariants.push(variant);
    }

    cards.push({
      key: bucket.key,
      vocabularyId: bucket.vocabularyId,
      standardWord,
      standardPronunciation: bucket.standardPronunciation,
      standardAudioUrl: bucket.standardAudioUrl,
      meaningVi: bucket.meaningVi,
      meaningEn: bucket.meaningEn,
      primaryRegion,
      localVariants,
    });
  }

  return cards;
}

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
