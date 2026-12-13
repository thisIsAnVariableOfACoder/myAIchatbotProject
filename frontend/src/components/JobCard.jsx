import { useState } from 'react';
import { useTranslatedTextDetailed } from '../i18n';

function resolveAssetUrl(baseUrl, value) {
  if (!value) return `${baseUrl}career-icons/default.svg`;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/')) {
    return `${baseUrl}${value.replace(/^\/+/, '')}`;
  }
  return `${baseUrl}${value}`;
}

function TranslatedSpan({ text, source = 'auto', className = '' }) {
  const { text: translated, ready } = useTranslatedTextDetailed(text, source);
  return (
    <span className={`${className} ${ready ? '' : 'opacity-40'}`} data-no-translate>
      {translated}
    </span>
  );
}

function TranslatedTag({ tag }) {
  const display = String(tag || '').split('_').join(' ');
  const { text: translated, ready } = useTranslatedTextDetailed(display, 'auto');
  return (
    <span
      className={`rounded-full border border-[#E2D8C8] px-2 py-1 text-[11px] text-[#5B5B57] ${ready ? '' : 'opacity-40'}`}
      data-no-translate
    >
      #{translated}
    </span>
  );
}

export default function JobCard({ job }) {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const [imgSrc, setImgSrc] = useState(resolveAssetUrl(baseUrl, job.image_url));
  const categoryText = job.category || 'Khác';
  const outlookText = typeof job.job_outlook === 'string' && /[A-Za-zÀ-ỹ぀-ヿ가-힯一-龥]/.test(job.job_outlook) && job.job_outlook.trim().length > 3
    ? job.job_outlook
    : '';
  return (
    <div className="card p-4 hover:shadow-md transition">
      <div className="flex items-center gap-3">
        <img
          src={imgSrc}
          alt={job.title}
          className="h-12 w-12 rounded-xl border border-[#E2D8C8] bg-[var(--c-surface)] object-contain p-2"
          loading="lazy"
          onError={() => setImgSrc(`${baseUrl}career-icons/default.svg`)}
        />
        <div className="min-w-0">
          <div className="text-sm font-semibold break-words whitespace-normal">
            <TranslatedSpan text={job.title} source="auto" />
          </div>
          <div className="text-xs text-[#5B5B57]">
            <TranslatedSpan text={categoryText} source="auto" />
          </div>
        </div>
      </div>
      {typeof job.description === 'string' && job.description.trim() && (
        <div className="mt-2 text-xs text-[#5B5B57] break-words whitespace-normal">
          <TranslatedSpan text={job.description} source="auto" />
        </div>
      )}
      {outlookText && (
        <div className="mt-2 text-xs text-[#5B5B57] break-words whitespace-normal">
          <TranslatedSpan text={outlookText} source="auto" />
        </div>
      )}
      {Array.isArray(job.tags) && job.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {job.tags.slice(0, 5).map((tag) => (
            <TranslatedTag key={`${job.id}-${tag}`} tag={tag} />
          ))}
        </div>
      )}
    </div>
  );
}
