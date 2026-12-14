/**
 * Thẻ so sánh từ vựng giữa từ chuẩn và biến thể vùng miền.
 */
import { ArrowLeftRight, ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { SpeakButton } from '@/shared/components/common/Ui';
import { SaveVocabularyButton } from '@/features/vocabulary/components/SaveVocabularyButton';

const REGION_LABELS = {
  NORTH: { vi: 'Miền Bắc', en: 'Northern Vietnam' },
  CENTRAL: { vi: 'Miền Trung', en: 'Central Vietnam' },
  SOUTH: { vi: 'Miền Nam', en: 'Southern Vietnam' },
};

// Nhãn vùng miền theo ngôn ngữ.
export function regionLabelFor(region) {
  return REGION_LABELS[region] || { vi: 'Địa phương', en: 'Local' };
}

// Thẻ so sánh.
export function RegionalVocabularyComparisonCard({
  group,
  savedEntry = null,
  checkingSaved = false,
  onSaved,
  onDeleted,
  onOpenDetail,
}) {
  const { i18n } = useTranslation();
  const isVi = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('vi');

  const isCulturalOnly = group.kind === 'cultural' || (group.localVariants || []).length === 0;
  const primaryRegionMeta = regionLabelFor(group.primaryRegion);
  const meaningText = isVi
    ? (group.meaningVi || group.meaningEn || '')
    : (group.meaningEn || group.meaningVi || '');

  const primaryVariant = (group.localVariants || [])[0] || null;
  const rawNote = primaryVariant
    ? (isVi
        ? (primaryVariant.usageNote || primaryVariant.usageNoteEn || '')
        : (primaryVariant.usageNoteEn || primaryVariant.usageNote || ''))
    : (group.usageNote || '');
  const usageNoteText = rawNote && rawNote.trim().toLowerCase() !== meaningText.trim().toLowerCase()
    ? rawNote.trim()
    : '';

  const localWordsSummary = (group.localVariants || []).map((v) => v.word).filter(Boolean).join(', ');
  const regionalNote = localWordsSummary
    ? `${primaryRegionMeta.vi}: ${localWordsSummary}`
    : (group.usageNote || '');

  const saveEntryPayload = {
    id: group.vocabularyId ?? `reg-${group.key}`,
    ...(group.vocabularyId != null ? { masterVocabularyId: group.vocabularyId } : {}),
    word: group.standardWord,
    meaning: group.meaningVi || group.meaningEn || group.standardWord,
    pronunciation: group.standardPronunciation || '',
    note: regionalNote,
  };

  // Dedicated audio row items: standard word + each local variant (deduped by word)
  const audioItems = [];
  const seenAudio = new Set();
  const pushAudio = (word, audioUrl) => {
    const clean = String(word || '').trim();
    if (!clean) return;
    const key = clean.toLocaleLowerCase('vi');
    if (seenAudio.has(key)) return;
    seenAudio.add(key);
    audioItems.push({ key, word: clean, audioUrl: audioUrl || undefined });
  };
  pushAudio(group.standardWord, group.standardAudioUrl);
  for (const variant of group.localVariants) {
    pushAudio(variant.word, variant.audioUrl);
  }

  return (
    <article className="regional-vocabulary-card">
      {/* Row 1: Header badge + Bookmark */}
      <header className="regional-vocabulary-card__header">
        <span className="regional-vocabulary-card__badge">
          {isCulturalOnly ? (
            <BilingualText vi="Văn hóa địa phương" en="Local culture" />
          ) : (
            <BilingualText vi="Từ vựng vùng miền" en="Regional vocabulary" />
          )}
        </span>
        <div className="regional-vocabulary-card__bookmark">
          <SaveVocabularyButton
            compact
            entry={saveEntryPayload}
            initialSavedEntry={savedEntry}
            checking={checkingSaved}
            onSaved={onSaved}
            onDeleted={onDeleted}
          />
        </div>
      </header>

      {/* Row 2: Two-column comparison for regional variants OR single-term header for local culture */}
      {isCulturalOnly ? (
        <div className="regional-vocabulary-card__single">
          <span className="regional-vocabulary-card__region-label regional-vocabulary-card__region-label--local">
            <BilingualText vi={primaryRegionMeta.vi} en={primaryRegionMeta.en} />
          </span>
          {group.vocabularyId != null ? (
            <button
              type="button"
              className="regional-vocabulary-card__word-btn vocab-action-btn"
              lang="vi"
              onClick={() => onOpenDetail?.(group.vocabularyId)}
            >
              {group.standardWord}
            </button>
          ) : (
            <h3 className="regional-vocabulary-card__word-text" lang="vi">
              {group.standardWord}
            </h3>
          )}
          {group.standardPronunciation && (
            <span className="regional-vocabulary-card__ipa">{group.standardPronunciation}</span>
          )}
        </div>
      ) : (
        <div className="regional-vocabulary-card__comparison">
          <div className="regional-vocabulary-card__side regional-vocabulary-card__standard">
            <span className="regional-vocabulary-card__region-label">
              <BilingualText vi="Phổ thông" en="Standard" />
            </span>
            {group.vocabularyId != null ? (
              <button
                type="button"
                className="regional-vocabulary-card__word-btn vocab-action-btn"
                lang="vi"
                onClick={() => onOpenDetail?.(group.vocabularyId)}
              >
                {group.standardWord}
              </button>
            ) : (
              <h3 className="regional-vocabulary-card__word-text" lang="vi">
                {group.standardWord}
              </h3>
            )}
            {group.standardPronunciation && (
              <span className="regional-vocabulary-card__ipa">{group.standardPronunciation}</span>
            )}
          </div>

          <span className="regional-vocabulary-card__arrow" aria-hidden="true">
            <ArrowLeftRight size={15} />
          </span>

          <div className="regional-vocabulary-card__side regional-vocabulary-card__local">
            <span className="regional-vocabulary-card__region-label regional-vocabulary-card__region-label--local">
              <BilingualText vi={primaryRegionMeta.vi} en={primaryRegionMeta.en} />
            </span>
            <div className="regional-vocabulary-card__local-list">
              {group.localVariants.map((variant) => (
                <div key={variant.id ?? variant.word} className="regional-vocabulary-card__local-item">
                  <span className="regional-vocabulary-card__local-word" lang="vi">
                    {variant.word}
                  </span>
                  {variant.pronunciation && (
                    <span className="regional-vocabulary-card__ipa">{variant.pronunciation}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Row 3: Meaning & concise usage note */}
      {(meaningText || usageNoteText) && (
        <div className="regional-vocabulary-card__meaning-block">
          {meaningText && (
            <p className="regional-vocabulary-card__meaning" title={meaningText}>
              {meaningText}
            </p>
          )}
          {usageNoteText && (
            <p className="regional-vocabulary-card__note" title={usageNoteText}>
              {usageNoteText}
            </p>
          )}
        </div>
      )}

      {/* Row 4: Dedicated pronunciation row (matching Vocabulary Catalog & Notebook) */}
      {audioItems.length > 0 && (
        <div className="regional-vocabulary-card__audio-row">
          {audioItems.map((item) => (
            <span key={item.key} className="regional-vocabulary-card__audio-chip">
              <SpeakButton
                text={item.word}
                audioUrl={item.audioUrl}
                fallbackToSpeech
                className="regional-vocabulary-card__audio vocab-action-btn vocab-action-audio"
              />
              <span className="regional-vocabulary-card__audio-label" lang="vi">{item.word}</span>
            </span>
          ))}
        </div>
      )}

      {/* Row 5: Footer with subtle divider & text link */}
      {group.vocabularyId != null && (
        <footer className="regional-vocabulary-card__footer">
          <button
            type="button"
            className="regional-vocabulary-card__detail-btn vocab-action-btn vocab-action-details"
            onClick={() => onOpenDetail?.(group.vocabularyId)}
          >
            <BilingualText vi="Xem chi tiết" en="View details" />
            <ArrowUpRight size={13} aria-hidden="true" />
          </button>
        </footer>
      )}
    </article>
  );
}
