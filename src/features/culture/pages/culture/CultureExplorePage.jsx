/**
 * Trang khám phá văn hóa: tìm kiếm, lọc theo danh mục và điểm đến.
 */
import { BilingualText } from '@/shared/components/common/BilingualText';
import { ContentImage } from '@/shared/components/common/ContentImage';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { RotateCcw, Loader2, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cultureService } from '@/features/culture/api/cultureService';
import { EmptyState } from '@/shared/components/common/Ui';
import SearchFilterToolbar from '@/shared/components/common/SearchFilterToolbar';

// Tên điểm đến theo ngôn ngữ.
const DESTINATION_LOCALES = {
  all: { vi: 'Toàn quốc', en: 'Nationwide' },
  hanoi: { vi: 'Hà Nội', en: 'Hanoi' },
  hue: { vi: 'Huế', en: 'Hue' },
  hoian: { vi: 'Hội An', en: 'Hoi An' },
  hcmc: { vi: 'TP. Hồ Chí Minh', en: 'Ho Chi Minh City' },
  mientay: { vi: 'Miền Tây', en: 'Mekong Delta' },
  sapa: { vi: 'Sa Pa', en: 'Sa Pa' },
  danang: { vi: 'Đà Nẵng', en: 'Da Nang' },
};

const getDestName = (dest, lang) => {
  if (!dest) return lang === 'vi' ? 'Toàn quốc' : 'Nationwide';
  const id = (dest.id || '').toLowerCase();
  const known = DESTINATION_LOCALES[id];
  if (lang === 'vi') {
    return known?.vi || dest.labelVi || dest.nameVi || dest.label || dest.name || 'Toàn quốc';
  }
  return known?.en || dest.labelEn || dest.nameEn || dest.label || dest.name || 'Nationwide';
};

// Trang khám phá.
export function CultureExplorePage() {
  const { i18n } = useTranslation();
  const [currentLang, setCurrentLang] = useState(
    () => (i18n?.resolvedLanguage || i18n?.language || 'en').startsWith('vi') ? 'vi' : 'en'
  );

  useEffect(() => {
    const handleLangChange = (lng) => {
      setCurrentLang(lng?.startsWith('vi') ? 'vi' : 'en');
    };
    i18n.on('languageChanged', handleLangChange);
    return () => {
      i18n.off('languageChanged', handleLangChange);
    };
  }, [i18n]);

  const isVi = currentLang === 'vi';

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedDestination, setSelectedDestination] = useState('all');

  const [categories, setCategories] = useState(() => cultureService.getCategoriesSync());
  const [destinations, setDestinations] = useState(() => cultureService.getDestinationsSync());
  const [articles, setArticles] = useState([]);
  const [featured, setFeatured] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // Fetch categories, destinations, and featured article on mount
  useEffect(() => {
    let mounted = true;
    Promise.all([
      cultureService.getCategories(),
      cultureService.getDestinations(),
      cultureService.getFeaturedArticles(),
    ])
      .then(([cats, dests, feats]) => {
        if (!mounted) return;
        if (cats?.length) setCategories(cats);
        if (dests?.length) setDestinations(dests);
        if (feats?.length) setFeatured(feats[0]);
      })
      .catch((err) => {
        console.warn('Error loading culture meta:', err);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Fetch articles whenever search, category, or destination changes
  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    setLoadError(false);
    const filters = {
        search,
        category: selectedCategory,
        destination: selectedDestination,
      };
    cultureService
      .listArticles(filters)
      .then((res) => {
        if (!mounted) return;
        setArticles(res || []);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!mounted) return;
        console.warn('Error listing articles:', err);
        setArticles([]);
        setLoadError(true);
        setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [search, selectedCategory, selectedDestination]);

  const handleClearFilters = () => {
    setSearch('');
    setSelectedCategory('all');
    setSelectedDestination('all');
  };

  const isFiltered = Boolean(search.trim()) || selectedCategory !== 'all' || selectedDestination !== 'all';

  return (
    <div className="culture-page w-full max-w-full px-0 py-6 space-y-8">
      {/* Hero Header */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFFDF9] via-[#FFF7E8] to-[#FFF0DC] border border-[#E8E5DF] p-8 sm:p-12 shadow-xs">
        <div
          className="absolute -right-8 -bottom-8 w-64 h-64 opacity-10 pointer-events-none"
          style={{ backgroundImage: "url('/design/dong-son.svg')", backgroundSize: 'contain', backgroundRepeat: 'no-repeat' }}
        />
        <div className="relative z-10 max-w-4xl space-y-3">
          <div className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white/90 border border-[#FDBA74] text-[#EA580C] text-xs font-bold uppercase tracking-wider shadow-2xs">
            <BilingualText>{"Văn hóa & Đời sống • Culture & Stories"}</BilingualText>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-[#253044] tracking-tight leading-tight">
            <BilingualText vi="Văn hóa Việt Nam" en="Vietnamese Culture" />
          </h1>

          <p className="text-base sm:text-lg text-[#64748B] leading-relaxed max-w-3xl">
            <BilingualText
              vi="Hiểu người Việt qua phong tục, ẩm thực, đời sống và những câu chuyện văn hóa từ khắp các vùng miền."
              en="Understand Vietnamese people through traditions, cuisine, daily life, and cultural stories from across the country."
            />
          </p>
        </div>
      </section>

      {/* Featured Article Banner (when not filtered) */}
      {!isFiltered && featured && (
        <motion.div whileHover={{ y: -3 }} transition={{ duration: 0.25 }} className="w-full">
          <Link
            className="culture-feature group relative block overflow-hidden rounded-3xl bg-white border border-[#E8E5DF] shadow-md hover:shadow-xl hover:border-[#FDBA74] transition-all"
            to={`/culture/${featured.id}`}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[360px] w-full">
              {/* Image side - spans 7 cols on desktop */}
              <div className="lg:col-span-7 relative overflow-hidden aspect-[16/10] lg:aspect-auto min-h-[260px] lg:min-h-[380px] bg-[#FFF7E8]">
                <ContentImage
                  src={featured.coverImage}
                  alt={featured.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  loading="eager"
                />
                <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#DA251D] text-white text-xs font-bold uppercase tracking-wider shadow-sm">
                    <BilingualText>{"Nổi bật"}</BilingualText>
                  </span>
                </div>
              </div>

              {/* Content side - spans 5 cols on desktop */}
              <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 bg-white">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FFF0DC] text-[#F97316] border border-[#F97316]/30 text-xs font-bold uppercase tracking-wider">
                      <BilingualText vi={featured.categoryNameVi || featured.categoryName} en={featured.categoryNameEn || featured.categoryName} />
                    </span>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#F8FAFC] text-[#64748B] border border-[#E8E5DF] text-xs font-semibold ml-auto">
                      <BilingualText vi={featured.readTimeVi || featured.readTime} en={featured.readTimeEn || featured.readTime} />
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#253044] group-hover:text-[#F97316] transition-colors leading-snug">
                    <BilingualText vi={featured.titleVi || featured.title} en={featured.titleEn || featured.title} />
                  </h2>

                  <p className="text-sm text-[#64748B] line-clamp-3 leading-relaxed">
                    <BilingualText vi={featured.summaryVi || featured.summary} en={featured.summaryEn || featured.summary} />
                  </p>
                </div>

                <div className="pt-4 flex items-center justify-between border-t border-[#E8E5DF]">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-[#F97316] group-hover:translate-x-1 transition-transform">
                    <BilingualText vi="Khám phá câu chuyện →" en="Explore story →" />
                  </span>
                  <span className="text-xs font-semibold text-[#64748B] bg-[#F8FAFC] px-3 py-1 rounded-full border border-[#E8E5DF]">
                    <BilingualText vi={featured.destinationNameVi || featured.destinationName} en={featured.destinationNameEn || featured.destinationName} />
                  </span>
                </div>
              </div>
            </div>
          </Link>
        </motion.div>
      )}

      {/* Standardized Search & Filter Toolbar */}
      <SearchFilterToolbar
        heading={
          <BilingualText
            vi="Bạn muốn tìm hiểu văn hóa nào?"
            en="What would you like to discover about Vietnamese culture?"
          />
        }
        placeholder={
          isVi
            ? 'Tìm câu chuyện theo chủ đề hoặc từ khóa...'
            : 'Search stories by topic or keyword...'
        }
        searchValue={search}
        onSearchChange={setSearch}
        searchAriaLabel={isVi ? 'Tìm câu chuyện văn hóa' : 'Search cultural stories'}
        clearAriaLabel={isVi ? 'Xóa tìm kiếm' : 'Clear search'}
        fields={[
          {
            id: 'category',
            label: <BilingualText vi="Danh mục" en="Category" />,
            ariaLabel: isVi ? 'Danh mục văn hóa' : 'Culture category',
            value: selectedCategory,
            onChange: setSelectedCategory,
            options: categories.map((category) => ({
              value: category.id,
              label:
                category.id === 'all'
                  ? isVi
                    ? 'Tất cả danh mục'
                    : 'All categories'
                  : isVi
                    ? category.labelVi || category.nameVi || category.name || category.label
                    : category.labelEn || category.nameEn || category.name || category.label,
            })),
          },
          {
            id: 'destination',
            label: <BilingualText vi="Điểm đến" en="Destination" />,
            ariaLabel: isVi ? 'Điểm đến' : 'Destination',
            value: selectedDestination,
            onChange: setSelectedDestination,
            options: destinations.map((destination) => ({
              value: destination.id,
              label: getDestName(destination, isVi ? 'vi' : 'en'),
            })),
          },
        ]}
        meta={
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#475569]">
            <span className="w-2 h-2 rounded-full bg-[#10B981]" />
            <span>{articles.length}</span>
            <BilingualText vi="bài viết" en="articles" />
          </span>
        }
        showReset={isFiltered}
        resetLabel={<BilingualText vi="Đặt lại bộ lọc" en="Reset filters" />}
        onReset={handleClearFilters}
      />

      {/* Stories Grid */}
      {loadError ? <EmptyState title={<BilingualText vi="Không thể tải thư viện văn hóa" en="Unable to load the culture library" />} description={<BilingualText vi="Vui lòng tải lại trang để thử lại." en="Please reload the page to try again." />} /> : isLoading ? (
        <div className="flex items-center justify-center py-20 text-[#EA580C]">
          <Loader2 className="animate-spin w-8 h-8" />
        </div>
      ) : articles.length ? (
        <div className="culture-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6 xl:gap-8">
          {articles.map((article) => (
            <motion.div whileHover={{ y: -4 }} transition={{ duration: 0.25 }} key={article.id}>
              <Link
                className="culture-story-card group relative flex flex-col bg-white border border-[#E8E5DF] rounded-3xl overflow-hidden shadow-xs hover:shadow-xl hover:border-[#FDBA74] transition-all duration-300 h-full"
                to={`/culture/${article.id}`}
              >
                <div className="relative overflow-hidden aspect-[16/9.5] bg-[#FFF7E8]">
                  <ContentImage
                    src={article.coverImage}
                    alt={article.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 z-10">
                    <span className="px-2.5 py-1 text-xs font-bold rounded-lg bg-[#FFF0DC] text-[#F97316] border border-[#F97316]/30 shadow-xs tracking-wide">
                      <BilingualText vi={article.categoryNameVi || article.categoryName} en={article.categoryNameEn || article.categoryName} />
                    </span>
                  </div>
                  <div className="absolute bottom-3 right-3 z-10">
                    <span className="px-2.5 py-1 text-[11px] font-bold rounded-md bg-white/95 backdrop-blur-xs text-[#253044] border border-[#E8E5DF] shadow-xs">
                      <BilingualText vi={article.readTimeVi || article.readTime} en={article.readTimeEn || article.readTime} />
                    </span>
                  </div>
                </div>

                <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between gap-4 bg-white">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-[#253044] group-hover:text-[#F97316] transition-colors leading-snug line-clamp-2 mb-2">
                      <BilingualText vi={article.titleVi || article.title} en={article.titleEn || article.title} />
                    </h3>
                    <p className="text-xs sm:text-sm text-[#64748B] line-clamp-2 leading-relaxed">
                      <BilingualText vi={article.summaryVi || article.summary} en={article.summaryEn || article.summary} />
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E8E5DF] flex items-center justify-between text-xs">
                    <span className="font-bold text-[#F97316] group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
                      <BilingualText vi="Khám phá câu chuyện →" en="Explore story →" />
                    </span>
                    <small className="text-[11px] font-medium text-[#64748B]">
                      <BilingualText vi={article.destinationNameVi || article.destinationName} en={article.destinationNameEn || article.destinationName} />
                    </small>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      ) : (
        <EmptyState
          title={isVi ? "Không tìm thấy câu chuyện phù hợp" : "No matching stories found"}
          description={isVi ? "Thử một từ khóa, chủ đề hoặc điểm đến khác để khám phá nét đẹp văn hóa Việt Nam." : "Try another keyword, topic, or destination to explore the beauty of Vietnamese culture."}
        />
      )}
    </div>
  );
}
