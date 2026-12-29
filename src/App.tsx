import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AdminPage } from './components/AdminPage';
import { BackgroundAudioButton } from './components/BackgroundAudio';
import {
  type BackgroundOverride,
  DynamicBackground,
} from './components/DynamicBackground';
import { BrandLogo, DoorIcon } from './components/LogoMark';
import {
  DEFAULT_LINKS,
  type LinkItem,
  getDisplayHost,
} from './config/links';
import {
  type ButtonStyle,
  DEFAULT_SITE_SETTINGS,
  type LinkPosition,
  type SiteSettings,
} from './config/settings';
import { subscribeLinks, subscribeSiteSettings } from './services/linksService';

function isAdminLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const normalizedPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const normalizedHash = window.location.hash.replace(/\/+$/, '').toLowerCase();
  return (
    normalizedPath === '/adminlog' ||
    normalizedPath.endsWith('/adminlog') ||
    normalizedHash === '#/adminlog' ||
    normalizedHash === '#adminlog'
  );
}

function getMainLayoutClasses(position: LinkPosition): {
  mainClass: string;
  innerClass: string;
  textAlignClass: string;
  taglineClass: string;
} {
  switch (position) {
    case 'center-left':
      return {
        mainClass: 'justify-center items-start',
        innerClass: 'w-[84%] max-w-[21.5rem] sm:w-full sm:max-w-[24.5rem] lg:max-w-[26.5rem]',
        textAlignClass: 'text-left items-start',
        taglineClass: 'max-w-xs',
      };
    case 'bottom-left':
      return {
        mainClass: 'justify-end items-start',
        innerClass: 'w-[84%] max-w-[21.5rem] sm:w-full sm:max-w-[24.5rem] lg:max-w-[26.5rem]',
        textAlignClass: 'text-left items-start',
        taglineClass: 'max-w-xs',
      };
    case 'center':
      return {
        mainClass: 'justify-center items-center',
        innerClass: 'w-full max-w-[24rem] sm:max-w-[27rem]',
        textAlignClass: 'text-center items-center',
        taglineClass: 'max-w-sm mx-auto',
      };
    case 'top-left':
    default:
      return {
        mainClass: 'justify-start items-start',
        innerClass: 'w-[84%] max-w-[21.5rem] sm:w-full sm:max-w-[24.5rem] lg:max-w-[26.5rem]',
        textAlignClass: 'text-left items-start',
        taglineClass: 'max-w-xs',
      };
  }
}

function getButtonStyleClasses(style: ButtonStyle): {
  anchor: string;
  iconBox: string;
  title: string;
  host: string;
  arrow: string;
} {
  switch (style) {
    case 'glass-light':
      return {
        anchor:
          'rounded-2xl bg-white/62 hover:bg-white/80 backdrop-blur-md border border-white/75 hover:border-white shadow-[0_8px_28px_rgba(0,0,0,0.14)] hover:-translate-y-0.5 focus-visible:ring-white/80',
        iconBox:
          'bg-white border border-black/8 shadow-xs',
        title: 'text-[#0a1628]',
        host: 'text-[#1c3252]/80 group-hover:text-[#0a1628]',
        arrow: 'text-[#0a1628]/70 group-hover:text-[#0a1628]',
      };
    case 'minimal':
      return {
        anchor:
          'rounded-xl bg-[#091220]/18 hover:bg-[#091220]/38 backdrop-blur-sm border-b border-white/35 hover:border-white/70 focus-visible:ring-white/60',
        iconBox:
          'bg-white/88 border border-white/60',
        title: 'text-white drop-shadow-[0_1px_5px_rgba(0,0,0,0.4)]',
        host: 'text-white/85 group-hover:text-white',
        arrow: 'text-white/75 group-hover:text-white',
      };
    case 'glass-dark':
    default:
      return {
        anchor:
          'rounded-2xl bg-[#091220]/34 hover:bg-[#091220]/50 backdrop-blur-md border border-white/25 hover:border-white/50 shadow-[0_8px_28px_rgba(0,0,0,0.16)] hover:-translate-y-0.5 focus-visible:bg-[#091220]/55 focus-visible:ring-white/65',
        iconBox:
          'bg-white/85 group-hover:bg-white border border-white/60 shadow-sm',
        title: 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.3)]',
        host: 'text-white/80 group-hover:text-white',
        arrow: 'text-white/75 group-hover:text-white',
      };
  }
}

export default function App() {
  const [showingAdmin, setShowingAdmin] = useState<boolean>(isAdminLocation);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  const [remoteLinks, setRemoteLinks] = useState<LinkItem[]>([]);
  const [hasRemoteData, setHasRemoteData] = useState(false);
  const [isLoadingLinks, setIsLoadingLinks] = useState(true);
  const [linksError, setLinksError] = useState<string | null>(null);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  useEffect(() => {
    const syncRoute = () => setShowingAdmin(isAdminLocation());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    const unsubLinks = subscribeLinks((state) => {
      setRemoteLinks(state.links);
      setHasRemoteData(state.hasRemoteData);
      setLinksError(state.error);
      setIsLoadingLinks(false);
    });
    const unsubSettings = subscribeSiteSettings((state) => {
      setSiteSettings(state.settings);
      setSettingsError(state.error);
    });
    return () => {
      unsubLinks();
      unsubSettings();
    };
  }, []);

  const navigate = (to: string) => {
    if (window.location.pathname !== to || window.location.hash) {
      window.history.pushState({}, '', to);
      setShowingAdmin(isAdminLocation());
      window.scrollTo({ top: 0 });
    }
  };

  const bgOverride: BackgroundOverride = {
    desktop: siteSettings.desktopBgUrl
      ? { src: siteSettings.desktopBgUrl, type: siteSettings.desktopBgType }
      : null,
    mobile: siteSettings.mobileBgUrl
      ? { src: siteSettings.mobileBgUrl, type: siteSettings.mobileBgType }
      : null,
  };

  const publicLinks = hasRemoteData ? remoteLinks : DEFAULT_LINKS;
  const layout = getMainLayoutClasses(siteSettings.linkPosition);
  const btnStyle = getButtonStyleClasses(siteSettings.buttonStyle);
  const syncError = linksError || settingsError;

  return (
    <div className="relative min-h-dvh w-full text-white flex flex-col">
      {/* Latar Belakang 4K Terpisah: Otomatis Windows (16:9) vs HP (9:16) */}
      <DynamicBackground
        override={bgOverride}
        brightness={siteSettings.bgBrightness}
        overlayOpacity={siteSettings.bgOverlayOpacity}
        onViewportModeChange={setIsMobileViewport}
      />

      {showingAdmin ? (
        <AdminPage
          links={remoteLinks}
          hasRemoteData={hasRemoteData}
          isLoadingLinks={isLoadingLinks}
          syncError={syncError}
          siteSettings={siteSettings}
          isMobileViewport={isMobileViewport}
          onNavigateHome={() => navigate('/')}
        />
      ) : (
        <>
          {/* Header Bersih untuk Pengunjung */}
          <header className="relative z-20 w-full px-5 sm:px-10 lg:px-16 h-16 sm:h-20 flex items-center justify-between gap-6">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="inline-flex items-center whitespace-nowrap shrink-0 px-3 py-1.5 -ml-3 rounded-xl bg-[#091220]/26 hover:bg-[#091220]/38 backdrop-blur-md border border-white/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              aria-label="Satupintu.Klik"
            >
              <BrandLogo
                size="sm"
                variant="dark-bg"
                className="drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
              />
            </a>

            {siteSettings.showMusicButton && <BackgroundAudioButton />}
          </header>

          {/* Konten Utama: Posisi & gaya diatur langsung dari panel /adminlog */}
          <main
            id="top"
            className={`relative z-10 flex-1 w-full flex flex-col ${layout.mainClass} px-5 sm:px-10 lg:px-14 pt-6 sm:pt-10 lg:pt-12 pb-10`}
          >
            <div className={layout.innerClass}>
              {/* Identitas Utama dengan Logo Resmi Satupintu.Klik */}
              <div className={`mb-5 sm:mb-7 flex flex-col ${layout.textAlignClass}`}>
                <h1 className="sr-only">Satupintu.Klik</h1>
                <BrandLogo
                  size={siteSettings.logoSize}
                  variant="dark-bg"
                  className="drop-shadow-[0_4px_18px_rgba(0,0,0,0.48)]"
                />
                {siteSettings.tagline && (
                  <p
                    className={`mt-3 text-xs sm:text-sm font-medium text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] leading-relaxed ${layout.taglineClass}`}
                  >
                    {siteSettings.tagline}
                  </p>
                )}
              </div>

              {/* Daftar Menu Tautan */}
              <nav aria-label="Daftar tautan">
                {isLoadingLinks ? (
                  <div className="space-y-2.5">
                    {[0, 1, 2].map((skeleton) => (
                      <div
                        key={skeleton}
                        className="p-3.5 rounded-2xl bg-[#091220]/34 backdrop-blur-md border border-white/20 flex items-center gap-3 animate-pulse"
                      >
                        <div className="w-9 h-9 rounded-xl bg-white/15 shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-4 w-28 rounded bg-white/20" />
                          <div className="h-3 w-36 rounded bg-white/12" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : publicLinks.length === 0 ? (
                  <div className="rounded-2xl bg-[#091220]/36 backdrop-blur-md border border-white/25 px-5 py-6 text-left shadow-[0_8px_28px_rgba(0,0,0,0.16)]">
                    <p className="text-sm font-medium text-white">
                      Belum ada tautan yang dipublikasikan.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {publicLinks.map((link) => {
                      const hostLabel = getDisplayHost(link.url);

                      return (
                        <li key={link.id} className="group">
                          <a
                            href={link.url}
                            target={link.openInNewTab ? '_blank' : undefined}
                            rel={link.openInNewTab ? 'noopener noreferrer' : undefined}
                            className={`flex items-center justify-between gap-3 py-3 sm:py-3.5 px-3.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 ${btnStyle.anchor}`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {siteSettings.showDoorIcon && (
                                <div
                                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${btnStyle.iconBox}`}
                                >
                                  <DoorIcon size={23} />
                                </div>
                              )}
                              <div className="min-w-0 text-left">
                                <div
                                  className={`font-display text-base sm:text-lg font-semibold tracking-tight truncate ${btnStyle.title}`}
                                >
                                  {link.title}
                                </div>
                                {siteSettings.showUrlPreview && (
                                  <div
                                    className={`mt-0.5 flex items-center gap-1.5 text-xs transition-colors min-w-0 ${btnStyle.host}`}
                                  >
                                    <span className="font-mono-code truncate">
                                      {hostLabel}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <ArrowUpRight
                              className={`w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200 shrink-0 ${btnStyle.arrow}`}
                            />
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </nav>
            </div>
          </main>

          {/* Footer Bersih */}
          <footer className="relative z-10 w-full px-5 sm:px-10 lg:px-16 pb-6 pt-2 flex items-center justify-between gap-4 text-xs text-white/80">
            <span className="drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
              {siteSettings.footerText}
            </span>
          </footer>
        </>
      )}
    </div>
  );
}
