import { ExternalLink } from 'lucide-react';
import type { ArtisanScheme, Language } from '../types/domain';
import { localizeText } from '../lib/i18n';

interface SchemesViewProps {
  lang: Language;
  schemes: ArtisanScheme[];
}

export function SchemesView({ lang, schemes }: SchemesViewProps) {
  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      <div className="border-b border-[#DFD5C5] pb-6 space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl text-[#1B1612]">
          {lang === 'kn' ? 'ಕುಶಲಕರ್ಮಿಗಳ ಯೋಜನೆಗಳು ಮತ್ತು ಅವಕಾಶಗಳು' : 'Artisan Schemes & Opportunities'}
        </h1>
        <p className="text-sm text-[#5A4E42] max-w-2xl leading-relaxed">
          {lang === 'kn'
            ? 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳ ಅರ್ಹತೆ, ಗಡುವು ಮತ್ತು ಪ್ರಯೋಜನಗಳನ್ನು ಅರ್ಜಿ ಸಲ್ಲಿಸುವ ಮುನ್ನ ಅಧಿಕೃತ ಜಾಲತಾಣದಲ್ಲಿ ದೃಢೀಕರಿಸಿಕೊಳ್ಳಿ.'
            : 'Curated reference pointers to official public programmes. Always confirm live eligibility criteria, deadlines, and terms directly on the issuing authority’s portal.'}
        </p>
      </div>

      <div className="space-y-6">
        {schemes.map((scheme) => (
          <article key={scheme.id} className="bg-[#FFFDF9] border border-[#DFD5C5] rounded-2xl p-6 sm:p-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#B57612] font-semibold mb-1">{scheme.category}</p>
                <h2 className="font-display text-2xl text-[#1B1612]">
                  {localizeText(lang, scheme.title, scheme.titleKn)}
                </h2>
              </div>
              <a
                href={scheme.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#134739] text-white rounded-xl hover:bg-[#0D352A] transition-colors whitespace-nowrap shrink-0"
              >
                {lang === 'kn' ? 'ಅಧಿಕೃತ ಪೋರ್ಟಲ್' : 'Official Portal'}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <p className="text-sm text-[#635B53] leading-relaxed">
              {localizeText(lang, scheme.description, scheme.descriptionKn)}
            </p>

            <dl className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#E4E0D8] text-xs leading-relaxed">
              <div>
                <dt className="font-semibold text-[#1E1B18] mb-0.5">{lang === 'kn' ? 'ಅರ್ಹತೆ' : 'Eligibility'}</dt>
                <dd className="text-[#635B53]">{scheme.eligibility}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#1E1B18] mb-0.5">{lang === 'kn' ? 'ಪ್ರಯೋಜನಗಳು' : 'Benefits'}</dt>
                <dd className="text-[#635B53]">{scheme.benefits}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#1E1B18] mb-0.5">{lang === 'kn' ? 'ಅರ್ಜಿ ವಿಧಾನ' : 'Application Process'}</dt>
                <dd className="text-[#635B53]">{scheme.applicationProcess}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#1E1B18] mb-0.5">{lang === 'kn' ? 'ಅಧಿಕೃತ ಮೂಲ ಮತ್ತು ಸ್ಥಿತಿ' : 'Source & Status'}</dt>
                <dd className="text-[#635B53]">
                  {scheme.officialSource} · {scheme.deadline} · {scheme.lastVerified}
                </dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </div>
  );
}
