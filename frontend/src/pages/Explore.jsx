import { useEffect, useState } from 'react';
import JobCard from '../components/JobCard';
import { IS_OFFLINE } from '../config';
import { api } from '../api';
import { useLanguage, useTranslatedTextDetailed } from '../i18n';

function TranslatedOption({ value, label }) {
  const { text } = useTranslatedTextDetailed(label, 'auto');
  return (
    <option value={value} data-no-translate>
      {text}
    </option>
  );
}

export default function Explore() {
  const { t } = useLanguage();
  const [jobs, setJobs] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [tag, setTag] = useState('');
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [error, setError] = useState('');

  const limit = 120;

  useEffect(() => {
    let cancelled = false;
    async function loadFilters() {
      try {
        setError('');
        const json = await api.exploreFilters();
        if (cancelled) return;
        const data = json?.data || {};
        setCategories(data.categories || []);
        setTags(data.tags || []);
      } catch {
        if (!cancelled) {
          setCategories([]);
          setTags([]);
          setError(t('chat.configApi'));
        }
      }
    }
    loadFilters();
    return () => { cancelled = true; };
  }, [t]);

  useEffect(() => {
    setJobs([]);
    setPage(0);
  }, [query, category, tag]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (category) params.set('category', category);
      if (tag) params.set('tag', tag);
      params.set('limit', String(limit));
      params.set('offset', String(page * limit));
      try {
        const json = await api.exploreJobs({
          q: query,
          category,
          tag,
          limit,
          offset: page * limit
        });
        if (!cancelled) {
          const items = json?.data || [];
          setTotal(json?.total || 0);
          setJobs((prev) => (page === 0 ? items : [...prev, ...items]));
        }
      } catch (err) {
        console.error('Explore Load Error:', err);
        if (!cancelled) {
          setError(t('explore.loadError', { message: err.message }));
        }
      } finally {
        setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [query, category, tag, page, t]);

  return (
    <div data-i18n-skip>
      <div className="mb-4">
        <div className="text-2xl font-semibold">{t('explore.title')}</div>
        <div className="text-sm text-[#5B5B57]">{t('explore.subtitle')}</div>
      </div>

      <div className="card p-4 grid grid-cols-1 gap-3 md:grid-cols-[1.5fr_1fr_1fr_auto]">
        <input
          className="input-elevated px-3 py-2 text-sm transition focus:ring-2 focus:ring-[var(--c-accent)] focus:outline-none"
          placeholder={t('explore.searchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="input-elevated px-3 py-2 text-sm transition focus:ring-2 focus:ring-[var(--c-accent)] focus:outline-none"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">{t('explore.allCategories')}</option>
          {categories.map((c) => (
            <TranslatedOption key={c} value={c} label={c} />
          ))}
        </select>
        <select
          className="input-elevated px-3 py-2 text-sm transition focus:ring-2 focus:ring-[var(--c-accent)] focus:outline-none"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
        >
          <option value="">{t('explore.allTags')}</option>
          {tags.map((tagItem) => (
            <TranslatedOption key={tagItem} value={tagItem} label={String(tagItem).split('_').join(' ')} />
          ))}
        </select>
        <div className="flex items-center text-xs text-[#5B5B57]">
          {total > 0 ? `${jobs.length}/${total}` : '0'}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
        {jobs.length === 0 && (
          <div className="text-sm text-[#5B5B57]">
            {t('explore.emptyCategory')}
          </div>
        )}
      </div>

      {error && (
        <div className="mt-4 text-sm text-[#B91C1C]">{error}</div>
      )}

      {!loading && jobs.length === 0 && (
        <div className="mt-4 text-sm text-[#5B5B57]">{t('explore.noData')}</div>
      )}

      <div className="mt-4 flex justify-center">
        {jobs.length < total && (
          <button
            className="btn-outline rounded-lg px-4 py-2 text-sm"
            onClick={() => setPage((p) => p + 1)}
            disabled={loading}
          >
            {loading ? t('explore.loading') : t('explore.loadMore')}
          </button>
        )}
      </div>
    </div>
  );
}
