import { useEffect, useState } from 'react';
import { Search, Volume2, VolumeX } from 'lucide-react';
import type { KnowledgeArticle, Language } from '../types/domain';
import { localizeText, useT } from '../lib/i18n';
import { speakText, stopSpeaking } from '../lib/accessibility';
import { SafeImage } from './SafeImage';

interface KnowledgeViewProps {
  lang: Language;
  articles: KnowledgeArticle[];
}

export function KnowledgeView({ lang, articles }: KnowledgeViewProps) {
  const t = useT(lang);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  useEffect(() => () => stopSpeaking(), []);

  const categories = ['All', ...Array.from(new Set(articles.map((a) => a.category)))];

  const filtered = articles.filter((a) => {
    if (category !== 'All' && a.category !== category) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.titleKn.toLowerCase().includes(q) ||
      a.content.toLowerCase().includes(q) ||
      a.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  });

  const handleToggleRead = (id: string, text: string) => {
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    speakText(text, lang, () => setSpeakingId(null));
    setSpeakingId(id);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-10">
      <div className="border-b border-[#E4E0D8] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#1E1B18]">{t('knowledgeTitle')}</h1>
          <p className="text-sm text-[#635B53] mt-1.5 max-w-2xl">{t('knowledgeSub')}</p>
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#635B53] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'kn' ? 'ಲೇಖನಗಳನ್ನು ಹುಡುಕಿ...' : 'Search craft encyclopedia...'}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E4E0D8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/25"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
              category === cat ? 'bg-[#134739] text-white' : 'bg-[#FFFDF9] border border-[#DFD5C5] text-[#5A4E42]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
        {filtered.map((article) => {
          const title = localizeText(lang, article.title, article.titleKn);
          const body = localizeText(lang, article.content, article.contentKn);
          const isReading = speakingId === article.id;
          return (
            <article key={article.id} className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl overflow-hidden flex flex-col">
              {article.imageUrl && (
                <div className="aspect-[16/9] bg-[#EEE7D9] overflow-hidden">
                  <SafeImage src={article.imageUrl} alt={title} className="w-full h-full object-cover" />
                </div>
              )}
              <div className="p-6 flex flex-col flex-1 space-y-3">
                <p className="text-xs text-[#5A4E42]">
                  {article.category} · {article.tags.join(' · ')}
                </p>
                <h2 className="font-display text-2xl text-[#1B1612] leading-snug">{title}</h2>
                <p className="text-sm text-[#5A4E42] leading-relaxed">{body}</p>
                <div className="mt-auto pt-4 border-t border-[#EEE7D9] flex items-center justify-between gap-4">
                  <p className="text-[11px] text-[#5A4E42] truncate">{article.sourceAttribution}</p>
                  <button
                    type="button"
                    onClick={() => handleToggleRead(article.id, `${title}. ${body}`)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#134739] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isReading ? <VolumeX className="w-3.5 h-3.5 text-[#A93F28]" /> : <Volume2 className="w-3.5 h-3.5" />}
                    {isReading ? t('stopAudio') : t('readAloud')}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
