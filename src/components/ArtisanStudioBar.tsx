import { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Calculator,
  ChevronDown,
  ClipboardList,
  Heart,
  LayoutDashboard,
  LifeBuoy,
  Package,
  PlayCircle,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { AppView, Language, UserProfile } from '../types/domain';

export type WorkspaceSubTab = 'dashboard' | 'workshop' | 'products' | 'orders' | 'wishlist';

interface ArtisanStudioBarProps {
  lang: Language;
  user: UserProfile | null;
  activeView: AppView;
  workspaceTab: WorkspaceSubTab;
  productCount: number;
  orderCount: number;
  onSelectWorkspaceTab: (tab: WorkspaceSubTab) => void;
  onNavigateView: (view: AppView) => void;
  onOpenTutorial?: () => void;
}

const STUDIO_VIEWS: ReadonlySet<AppView> = new Set([
  'workspace',
  'pricing',
  'market',
  'certifications',
  'schemes',
  'gombesaathi',
]);

const MORE_VIEWS: ReadonlySet<AppView> = new Set([
  'market',
  'certifications',
  'schemes',
  'gombesaathi',
]);

export function ArtisanStudioBar({
  lang,
  user,
  activeView,
  workspaceTab,
  productCount,
  orderCount,
  onSelectWorkspaceTab,
  onNavigateView,
  onOpenTutorial,
}: ArtisanStudioBarProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [moreOpen]);

  if (!user || user.role === 'customer' || !STUDIO_VIEWS.has(activeView)) {
    return null;
  }

  const kn = lang === 'kn';
  const moreActive =
    MORE_VIEWS.has(activeView) ||
    (activeView === 'workspace' && (workspaceTab === 'workshop' || workspaceTab === 'wishlist'));

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[38px] sm:min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134739] ${
      active
        ? 'bg-[#134739] text-[#FFFDF8] shadow-xs'
        : 'text-[#1E1711] hover:bg-[#F0E6D2]'
    }`;

  return (
    <nav
      aria-label={kn ? 'ಕುಶಲಕರ್ಮಿ ಕಾರ್ಯಾಗಾರ ನ್ಯಾವಿಗೇಷನ್' : 'Artisan Studio Navigation'}
      className="bg-[#FFFDF8] border-b border-[#E2D4BA] no-print relative z-30"
    >
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 py-2 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* All 5 studio tabs grouped tightly on the left; dropdown kept outside overflow-x-auto */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1">
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1 sm:flex-initial">
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onSelectWorkspaceTab('dashboard');
              }}
              aria-current={activeView === 'workspace' && workspaceTab === 'dashboard' ? 'page' : undefined}
              className={tabClass(activeView === 'workspace' && workspaceTab === 'dashboard')}
            >
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
              <span>{kn ? 'ಸಾರಾಂಶ' : 'Overview'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onNavigateView('pricing');
              }}
              aria-current={activeView === 'pricing' ? 'page' : undefined}
              className={tabClass(activeView === 'pricing')}
            >
              <Calculator className="w-3.5 h-3.5 shrink-0" />
              <span>{kn ? 'ಬೆಲೆ ಲೆಕ್ಕ' : 'Price My Toy'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onSelectWorkspaceTab('products');
              }}
              aria-current={activeView === 'workspace' && workspaceTab === 'products' ? 'page' : undefined}
              className={tabClass(activeView === 'workspace' && workspaceTab === 'products')}
            >
              <Package className="w-3.5 h-3.5 shrink-0" />
              <span>
                {kn ? 'ನನ್ನ ಗೊಂಬೆಗಳು' : 'My Toys'}
                {productCount > 0 && <span className="ml-1.5 font-mono opacity-80 tabular-nums">{productCount}</span>}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onSelectWorkspaceTab('orders');
              }}
              aria-current={activeView === 'workspace' && workspaceTab === 'orders' ? 'page' : undefined}
              className={tabClass(activeView === 'workspace' && workspaceTab === 'orders')}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>
                {kn ? 'ಆರ್ಡರ್‌ಗಳು' : 'Orders'}
                {orderCount > 0 && <span className="ml-1.5 font-mono opacity-80 tabular-nums">{orderCount}</span>}
              </span>
            </button>
          </div>

          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              className={tabClass(moreActive)}
            >
              <LifeBuoy className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{kn ? 'ಸಹಾಯ & GI' : 'Help & GI'}</span>
              <span className="sm:hidden">{kn ? 'ಇನ್ನಷ್ಟು' : 'More'}</span>
              <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
            </button>

            {moreOpen && (
              <div
                role="menu"
                className="fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto mt-2 sm:w-64 bg-[#FFFDF8] border border-[#E2D4BA] rounded-xl shadow-xl py-1.5 z-50 animate-pop"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    onNavigateView('gombesaathi');
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#1E1711] hover:bg-[#F0E6D2] flex items-center gap-2.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#C27E14] shrink-0" />
                  <span>{kn ? 'ಗೊಂಬೆಸಾಥಿ ಸಹಾಯಕ' : 'GombeSaathi Helper'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    onNavigateView('schemes');
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#1E1711] hover:bg-[#F0E6D2] flex items-center gap-2.5 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#134739] shrink-0" />
                  <span>{kn ? 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು' : 'Artisan Schemes'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    onNavigateView('certifications');
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#1E1711] hover:bg-[#F0E6D2] flex items-center gap-2.5 cursor-pointer"
                >
                  <Award className="w-4 h-4 text-[#134739] shrink-0" />
                  <span>{kn ? 'GI ದಾಖಲೆಗಳು' : 'GI & Authenticity Docs'}</span>
                </button>
                <div className="my-1 border-t border-[#E2D4BA]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    onSelectWorkspaceTab('workshop');
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#1E1711] hover:bg-[#F0E6D2] flex items-center gap-2.5 cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4 text-[#5D5044] shrink-0" />
                  <span>{kn ? 'ಪ್ರೊಫೈಲ್ & ಬ್ಯಾಚ್ ವೆಚ್ಚ' : 'Workshop Profile & Logs'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    onNavigateView('market');
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#1E1711] hover:bg-[#F0E6D2] flex items-center gap-2.5 cursor-pointer"
                >
                  <TrendingUp className="w-4 h-4 text-[#5D5044] shrink-0" />
                  <span>{kn ? 'ಮಾರುಕಟ್ಟೆ ದರ ಹೋಲಿಕೆ' : 'Market Benchmarks'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    onSelectWorkspaceTab('wishlist');
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#1E1711] hover:bg-[#F0E6D2] flex items-center gap-2.5 cursor-pointer"
                >
                  <Heart className="w-4 h-4 text-[#5D5044] shrink-0" />
                  <span>{kn ? 'ಉಳಿಸಿದ ಗೊಂಬೆಗಳು' : 'Saved Favourites'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {onOpenTutorial && (
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              onOpenTutorial();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#FAF4E8] border border-[#E2D4BA] text-[#B33B22] hover:bg-[#F0E6D2] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            title={kn ? '1-ನಿಮಿಷದ ಮಾರ್ಗದರ್ಶಿ ವಿಡಿಯೋ ನೋಡಿ' : 'Watch 1-minute portal walkthrough'}
          >
            <PlayCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">{kn ? 'ಮಾರ್ಗದರ್ಶಿ ನೋಡಿ' : 'Tutorial'}</span>
          </button>
        )}
      </div>
    </nav>
  );
}
