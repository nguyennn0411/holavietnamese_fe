import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { generatePath, Link } from 'react-router-dom';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { EmptyState, Pagination } from '@/shared/components/common/Ui';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { destinationExploreService } from '@/features/explore/api/destinationExploreService';
import { openableExploreScenarios, resolveExploreCultures } from '@/features/explore/models/DestinationExplore';
import { RegionalVariantCard } from '@/features/explore/regional/components/RegionalComparison';
import { ROUTES } from '@/constants/routes';
import { VocabularyEntryModal } from '@/features/vocabulary/components/VocabularyEntryModal';

export function DestinationExploreContent({ destinationId }) {
  const { i18n } = useTranslation();
  const isVi = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('vi');
  const [regionalPage, setRegionalPage] = useState(0);
  const [selectedVocabularyId, setSelectedVocabularyId] = useState(null);
  useEffect(() => setRegionalPage(0), [destinationId]);
  const resource = useAsyncResource(useCallback(async signal => {
    const data = await destinationExploreService.get(destinationId, { signal, page: regionalPage });
    const cultures = await resolveExploreCultures(data.cultureIds || [], { signal });
    return { ...data, cultures };
  }, [destinationId, regionalPage]));
  return <><section className="card destination-explore-content">
    <ResourceState resource={resource}>{data => {
      const cultures = data.cultures || [], scenarios = openableExploreScenarios(data.scenarios || []);
      return <>
        <h2><BilingualText vi="Khám phá văn hóa địa phương" en="Discover local culture" /></h2>
        {(cultures.length ? <div className="explore-related-grid">{cultures.map(article => <article className="card" key={article.id}>
          {article.coverImage && <ContentImage src={article.coverImage} alt={article.title} className="explore-related-image" />}
          <h3><BilingualText vi={article.titleVi || article.title} en={article.titleEn || article.title} /></h3>
          <p><BilingualText vi={article.summaryVi || article.summary} en={article.summaryEn || article.summary} /></p>
          <Link className="text-link" to={generatePath(ROUTES.CULTURE_DETAIL, { id: article.id })}><BilingualText vi="Đọc bài văn hóa" en="Read article →" /></Link>
        </article>)}</div> : <EmptyState title={<BilingualText vi="Chưa có bài văn hóa liên kết" en="No linked culture articles yet" />} />)}
        <h2><BilingualText vi="Từ vựng vùng miền hữu ích" en="Useful regional vocabulary" /></h2>
        <>
          {data.regionalVariants?.length > 0 && <><p className="muted"><BilingualText vi="Cách dùng có thể thay đổi theo địa phương và ngữ cảnh. Bạn vẫn có thể sử dụng tiếng Việt phổ thông." en="Usage varies by place and context. Standard Vietnamese remains appropriate." /></p>
            <div className="explore-related-grid">{data.regionalVariants.map(variant => <div key={variant.id}><p><BilingualText vi="Từ tương đương:" en="Equivalent word:" /> <button type="button" className="text-link destination-vocabulary-link" onClick={() => setSelectedVocabularyId(variant.vocabularyId)}>{variant.masterWord}</button></p><RegionalVariantCard variant={variant} /></div>)}</div>
            <Pagination page={data.regionalPage} totalPages={data.regionalTotalPages} onChange={setRegionalPage} alwaysVisible /></>}
          {!data.regionalVariants?.length && <EmptyState title={<BilingualText vi="Chưa có nội dung ngôn ngữ liên kết" en="No linked language content yet" />} />}
          <Link className="text-link" to={ROUTES.REGIONAL_VIETNAMESE}><BilingualText vi="So sánh: Bắc – Trung – Nam" en="Compare regional expressions" /></Link>
        </>
        <h2><BilingualText vi="Luyện nói tại địa phương này" en="Practice speaking in this destination" /></h2>
        {(scenarios.length ? <div className="explore-related-grid">{scenarios.map(scenario => <article className="card" key={scenario.id}>
          {(scenario.thumbnail || scenario.coverImage) && <ContentImage src={scenario.thumbnail || scenario.coverImage} alt={scenario.title} className="explore-related-image" />}
          {(scenario.durationVi || scenario.duration) && <p><BilingualText vi={scenario.durationVi || scenario.duration} en={scenario.durationEn || scenario.duration} /></p>}
          <p className="eyebrow"><BilingualText vi="Trình độ gợi ý:" en="Suggested level:" /> {scenario.level}</p>
          <h3><BilingualText vi={scenario.titleVi || scenario.title} en={scenario.titleEn || scenario.title} /></h3>
          <p><BilingualText vi={scenario.overviewVi || scenario.overview} en={scenario.overviewEn || scenario.overview} /></p>
          <Link className="button" to={generatePath(ROUTES.AI_SCENARIO_DETAIL, { id: scenario.id })}><BilingualText vi="Xem tình huống và thực hành" en="View scenario and practise" /></Link>
        </article>)}</div> : <EmptyState title={<BilingualText vi="Chưa có kịch bản thực hành khả dụng" en="No practice scenarios available yet" />} />)}
      </>;
    }}</ResourceState>
  </section>{selectedVocabularyId != null && <VocabularyEntryModal key={selectedVocabularyId} vocabularyId={selectedVocabularyId} onClose={() => setSelectedVocabularyId(null)} />}</>;
}
