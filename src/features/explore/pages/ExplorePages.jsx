import { useTranslation } from 'react-i18next';
import { BilingualText } from '@/shared/components/common/BilingualText';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useCallback, useState } from 'react';
import { generatePath, Link, useLocation, useParams } from 'react-router-dom';
import { Breadcrumb, EmptyState, Artwork } from '@/shared/components/common/Ui';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { ResourceState } from '@/shared/components/common/ResourceState';
import { DestinationRegion } from '@/features/explore/components/DestinationMetadata';
import { DestinationExploreContent } from '@/features/explore/components/DestinationExploreContent';
import { VietnamDiscoveryMap } from '@/features/explore/components/VietnamDiscoveryMap';
import { useAsyncResource } from '@/shared/hooks/useAsyncResource';
import { DESTINATION_REGIONS } from '@/features/explore/models/Destination';
import { destinationService } from '@/features/explore/api/destinationService';
import { ROUTES } from '@/constants/routes';
import '@/features/explore/components/destinations.css';
import { Search, X, ArrowLeft } from 'lucide-react';

const emptyFilters = { keyword: '', region: '' };

export function ExploreVietnamPage() {
  const { i18n } = useTranslation();
  const isVi = (i18n.resolvedLanguage || i18n.language).startsWith('vi');
  const { isAuthenticated, user } = useAuth();
  const viewerId = user?.id ?? user?.userId;
  const [query, setQuery] = useState(emptyFilters);
  const [keyword, setKeyword] = useState('');
  const [activeDestinationId, setActiveDestinationId] = useState(null);
  const location = useLocation();
  const detailRoute = location.pathname === ROUTES.EXPLORE ? ROUTES.DESTINATION_DETAIL : ROUTES.LEARNER_DESTINATION_DETAIL;

  // Luon tai tat ca diem den da xuat ban va loc doc lap theo vung mien / tu khoa, khong loc theo CEFR.
  const resource = useAsyncResource(useCallback(async signal => {
    if (!isAuthenticated) throw Object.assign(new Error(isVi ? 'Đăng nhập để khám phá điểm đến.' : 'Sign in to explore destinations.'), { status: 401 });
    return destinationService.list(query, { signal });
  }, [query, viewerId, isAuthenticated, isVi]));

  const handleRegionClick = (val) => {
    setActiveDestinationId(null);
    setQuery(current => ({ ...current, region: val }));
  };

  return (
    <section className="explore-page w-full max-w-full px-0 py-6 space-y-8">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFF7E8] via-[#F7F0E3] to-[#EEE3D1] border border-[#E8E5DF] p-8 sm:p-12 shadow-sm">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 pointer-events-none overflow-hidden hidden md:block">
          <Artwork kind="dong-son" className="w-full h-full object-contain object-right" />
        </div>

        <div className="relative z-10 max-w-4xl space-y-4">
          <div className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#FFF0DC] border border-[#E7B59D] text-[#EA580C] text-xs font-bold uppercase tracking-wider shadow-xs">
            <BilingualText vi="Ngôn ngữ chỉ là điểm bắt đầu" en="Language is only the beginning" />
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-[#253044] tracking-tight leading-tight">
            <BilingualText vi="Khám phá Việt Nam" en="Explore Vietnam" />
          </h1>

          <p className="text-base sm:text-lg text-[#64748B] leading-relaxed max-w-3xl">
            <BilingualText vi="Khám phá từng vùng đất, tìm hiểu văn hóa địa phương và luyện tiếng Việt qua những tình huống thực tế." en="Explore Vietnam’s destinations, discover local culture, and practice Vietnamese through real-life situations." />
          </p>
        </div>
      </div>

      {/* Modern Filter Toolbar: Vung mien -> O tim kiem -> Nut Tim kiem -> Nut Dat lai */}
      <form
        className="explore-toolbar bg-white rounded-2xl border border-[#E8E5DF] p-4 sm:p-5 shadow-xs"
        onSubmit={event => {
          event.preventDefault();
          setActiveDestinationId(null);
          setQuery(current => ({ ...current, keyword: keyword.trim() }));
        }}
      >
        <div className="explore-region-buttons" role="group" aria-label={isVi ? 'Lọc theo vùng miền' : 'Filter by region'}>
          <span className="explore-region-label"><BilingualText vi="Vùng miền:" en="Region:" /></span>
          <button
            type="button"
            aria-pressed={!query.region}
            onClick={() => handleRegionClick('')}
            className={`explore-region-btn ${!query.region ? 'is-active' : 'secondary'}`}
          >
            <BilingualText vi="Tất cả" en="All" />
          </button>
          {DESTINATION_REGIONS.map(reg => (
            <button
              key={reg.value}
              type="button"
              aria-pressed={query.region === reg.value}
              onClick={() => handleRegionClick(reg.value)}
              className={`explore-region-btn ${query.region === reg.value ? 'is-active' : 'secondary'}`}
            >
              <BilingualText vi={reg.vi} en={reg.en} />
            </button>
          ))}
        </div>

        <label className="explore-keyword-filter">
          <span className="sr-only"><BilingualText vi="Tìm kiếm điểm đến" en="Search destinations" /></span>
          <div className="explore-keyword-box">
            <Search size={16} className="explore-keyword-icon" aria-hidden="true" />
            <input
              value={keyword}
              onChange={event => setKeyword(event.target.value)}
              placeholder={isVi ? 'Tìm theo tên tiếng Việt hoặc tiếng Anh…' : 'Search Vietnamese or English name…'}
              className="explore-keyword-input"
            />
            {keyword && (
              <button
                type="button"
                aria-label={isVi ? 'Xóa từ khóa' : 'Clear keyword'}
                onClick={() => setKeyword('')}
                className="explore-keyword-clear hola-close-btn hola-close-btn--sm"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </label>

        <div className="actions explore-toolbar-actions">
          <button type="submit" className="explore-search-btn">
            <BilingualText vi="Tìm kiếm" en="Search" />
          </button>
          <button
            type="button"
            className="secondary explore-reset-btn"
            onClick={() => {
              setKeyword('');
              setActiveDestinationId(null);
              setQuery(emptyFilters);
            }}
          >
            <BilingualText vi="Đặt lại" en="Reset" />
          </button>
        </div>
      </form>

      {/* Destinations Board */}
      {!isAuthenticated ? <EmptyState title={<BilingualText vi="Đăng nhập để khám phá" en="Sign in to explore" />}><Link className="button" to={ROUTES.LOGIN}><BilingualText vi="Đăng nhập" en="Sign in" /></Link></EmptyState> : <ResourceState resource={resource}>
        {items => {
          const destinations = items.filter(item => item.status === 'PUBLISHED');
          const syncedActiveId = destinations.some(item => item.id === activeDestinationId) ? activeDestinationId : null;
          return destinations.length === 0
            ? (
              <EmptyState
                title={<BilingualText vi="Chưa có điểm đến phù hợp" en="No matching destinations" />}
                description={<BilingualText vi="Thử từ khóa hoặc vùng miền khác. Các điểm đến sẽ xuất hiện khi được xuất bản." en="Try another keyword or region. Destinations appear once published." />}
              />
            )
            : (
              <div className="journey-board card bg-white rounded-3xl border border-[#E8E5DF] p-6 sm:p-8 shadow-sm">
                <aside className="journey-map">
                  <p className="eyebrow text-xs font-bold text-[#EA580C] tracking-widest uppercase mb-2">
                    <BilingualText vi={`VIỆT NAM · ${destinations.length} điểm đến`} en={`VIETNAM · ${destinations.length} destinations`} />
                  </p>
                  <VietnamDiscoveryMap destinations={destinations} activeId={syncedActiveId}
                    onActivate={setActiveDestinationId} detailRoute={detailRoute} />
                </aside>

                <div className="journey-stops space-y-4">
                  {destinations.map(destination => {
                    return <Link
                      className={`journey-stop group relative block p-4 sm:p-5 rounded-2xl bg-[#FFFDF9] hover:bg-white border border-[#E8E5DF] hover:border-[#EA580C] shadow-xs hover:shadow-md transition-all text-decoration-none${syncedActiveId === destination.id ? ' is-map-active' : ''}`}
                      key={destination.id}
                      to={generatePath(detailRoute, { id: String(destination.id) })}
                      onPointerEnter={event => { if (event.pointerType !== 'touch') setActiveDestinationId(destination.id); }}
                      onFocus={() => setActiveDestinationId(destination.id)}
                    >
                      <span className="journey-dot" aria-hidden="true" />
                      <div className="journey-thumbnail rounded-xl overflow-hidden shadow-xs">
                        <ContentImage
                          src={destination.imageUrl}
                          alt={isVi ? destination.nameVi : (destination.nameEn || destination.nameVi)}
                          className="figma-art w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div>
                        <p className="eyebrow text-[11px] font-bold text-[#EA580C] uppercase tracking-wider mb-1">
                          <DestinationRegion value={destination.region} />
                        </p>
                        <h2 className="text-lg sm:text-xl font-black text-[#253044] group-hover:text-[#EA580C] transition-colors leading-snug">
                          <BilingualText vi={destination.nameVi} en={destination.nameEn} />
                        </h2>
                        {(destination.shortDescriptionVi || destination.shortDescriptionEn) && (
                          <p className="text-xs sm:text-sm text-[#64748B] line-clamp-2 mt-1 leading-relaxed">
                            <BilingualText vi={destination.shortDescriptionVi || destination.shortDescriptionEn} en={destination.shortDescriptionEn || destination.shortDescriptionVi} />
                          </p>
                        )}
                        <small className="inline-flex items-center gap-1 text-xs font-bold text-[#EA580C] mt-2 group-hover:underline">
                          <BilingualText vi="Chi tiết" en="Details" /> →
                        </small>
                      </div>
                      <span className="journey-number text-[#64748B] group-hover:text-[#EA580C] group-hover:translate-x-1 transition-all" aria-hidden="true">
                        →
                      </span>
                    </Link>;
                  })}
                </div>
              </div>
            );
        }}
      </ResourceState>}
    </section>
  );
}

export function DestinationDetailPage() {
  const { i18n } = useTranslation();
  const isVi = (i18n.resolvedLanguage || i18n.language).startsWith('vi');
  const { id } = useParams();
  const location = useLocation();
  const backRoute = location.pathname.startsWith(ROUTES.EXPLORE + '/') ? ROUTES.EXPLORE : ROUTES.EXPLORE_VIETNAM;
  const legacySlug = backRoute === ROUTES.EXPLORE && !/^\d+$/.test(id);
  const resource = useAsyncResource(useCallback(signal => legacySlug
    ? destinationService.getBySlug(id, { signal })
    : destinationService.get(id, { signal }), [id, legacySlug]));
  const missing = (
    <EmptyState title={<BilingualText vi="Không tìm thấy điểm đến" en="Destination not found" />}>
      <Link className="button secondary" to={backRoute}>
        <BilingualText vi="Về Khám phá Việt Nam" en="Back to Explore Vietnam" />
      </Link>
    </EmptyState>
  );

  if (resource.error?.status === 404) return missing;
  return (
    <ResourceState resource={resource}>
      {destination => {
        if (!destination || destination.status !== 'PUBLISHED') return missing;
        return (
          <section className="destination-detail-page w-full max-w-full px-0 py-4 space-y-7">
            {/* 1. Breadcrumb */}
            <Breadcrumb items={[{ label: <BilingualText vi="Khám phá Việt Nam" en="Explore Vietnam" />, to: backRoute }, { label: <BilingualText vi={destination.nameVi} en={destination.nameEn} /> }]} />

            {/* 2-5. Destination Hero (Landscape banner on top → Title + Region → Short description & Overview) */}
            <header className="destination-editorial-hero rounded-2xl bg-white border border-[#E8E5DF] overflow-hidden shadow-2xs">
              <div className="destination-editorial-hero__media">
                <ContentImage
                  src={destination.imageUrl}
                  alt={isVi ? destination.nameVi : (destination.nameEn || destination.nameVi)}
                  className="w-full h-full object-cover"
                  loading="eager"
                />
              </div>
              <div className="destination-editorial-hero__body">
                <div className="destination-editorial-hero__title-row">
                  <h1>
                    <BilingualText vi={destination.nameVi} en={destination.nameEn} />
                  </h1>
                  <span className="destination-editorial-hero__region">
                    <DestinationRegion value={destination.region} />
                  </span>
                </div>
                {(destination.shortDescriptionVi || destination.shortDescriptionEn) && (
                  <p className="destination-editorial-hero__lead">
                    <BilingualText
                      vi={destination.shortDescriptionVi || destination.shortDescriptionEn}
                      en={destination.shortDescriptionEn || destination.shortDescriptionVi}
                    />
                  </p>
                )}
                {(destination.descriptionVi || destination.descriptionEn) && (
                  <div className="destination-editorial-hero__overview">
                    <BilingualText
                      vi={destination.descriptionVi || destination.descriptionEn}
                      en={destination.descriptionEn || destination.descriptionVi}
                    />
                  </div>
                )}
              </div>
            </header>

            {/* 6. Notable Landmarks */}
            {Array.isArray(destination.landmarks) && destination.landmarks.length > 0 && (
              <section className="destination-landmarks space-y-3.5">
                <h2 className="destination-section-title">
                  <BilingualText vi="Địa danh nổi bật" en="Notable landmarks" />
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[...destination.landmarks]
                    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
                    .map((landmark, idx) => (
                      <article
                        key={landmark.id ?? landmark.slug ?? idx}
                        className="destination-landmark-card rounded-2xl border border-[#E8E5DF] bg-white overflow-hidden flex flex-col"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                          <ContentImage
                            src={landmark.imageUrl}
                            alt={isVi ? (landmark.nameVi || landmark.nameEn) : (landmark.nameEn || landmark.nameVi)}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-3.5 space-y-1 flex-1">
                          <h3 className="text-[15px] font-bold text-[#253044] m-0 leading-snug">
                            <BilingualText vi={landmark.nameVi || landmark.nameEn} en={landmark.nameEn || landmark.nameVi} />
                          </h3>
                          {(landmark.descriptionVi || landmark.descriptionEn) && (
                            <p className="text-[13px] text-[#64748B] m-0 leading-relaxed line-clamp-2">
                              <BilingualText
                                vi={landmark.descriptionVi || landmark.descriptionEn}
                                en={landmark.descriptionEn || landmark.descriptionVi}
                              />
                            </p>
                          )}
                        </div>
                      </article>
                    ))}
                </div>
              </section>
            )}

            <DestinationExploreContent key={destination.id} destinationId={destination.id} destinationRegion={destination.region} />
            <div className="actions pt-2">
              <Link
                className="button secondary inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-[#FFF7E8] text-[#253044] border border-[#E8E5DF] font-semibold text-xs transition-all"
                to={backRoute}
              >
                <ArrowLeft size={14} />
                <BilingualText vi="Khám phá Việt Nam" en="Explore Vietnam" />
              </Link>
            </div>
          </section>
        );
      }}
    </ResourceState>
  );
}
