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
  sanitizeIconUrl,
} from './config/links';
import {
  type ButtonStyle,
  DEFAULT_SITE_SETTINGS,
  type LinkPosition,
  type SiteSettings,
} from './config/settings';
import {
  getInitialCachedLinks,
  getInitialCachedSettings,
  subscribeSmartSync,
} from './services/linksService';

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
  taglineAlign: string;
} {
  switch (position) {
    case 'center-left':
      return {
        mainClass: 'justify-center items-start',
        innerClass: 'w-[86%] max-w-[19.5rem] sm:w-full sm:max-w-[26rem] lg:max-w-[28rem]',
        taglineAlign: 'text-left',
      };
    case 'bottom-left':
      return {
        mainClass: 'justify-end items-start',
        innerClass: 'w-[86%] max-w-[19.5rem] sm:w-full sm:max-w-[26rem] lg:max-w-[28rem]',
        taglineAlign: 'text-left',
      };
    case 'center':
      return {
        mainClass: 'justify-center items-center',
        innerClass: 'w-[88%] max-w-[21rem] sm:w-full sm:max-w-[28rem]',
        taglineAlign: 'text-center',
      };
    case 'top-left':
    default:
      return {
        mainClass: 'justify-start items-start',
        innerClass: 'w-[86%] max-w-[19.5rem] sm:w-full sm:max-w-[26rem] lg:max-w-[28rem]',
        taglineAlign: 'text-left',
      };
  }
}

function getButtonStyleClasses(style: ButtonStyle): {
  anchor: string;
  iconBox: string;
  title: string;
  desc: string;
  arrow: string;
} {
  switch (style) {
    case 'glass-light':
      return {
        anchor:
          'rounded-xl sm:rounded-2xl bg-white/66 hover:bg-white/84 backdrop-blur-md border border-white/80 hover:border-white shadow-[0_6px_22px_rgba(0,0,0,0.14)] hover:-translate-y-0.5 focus-visible:ring-white/80',
        iconBox: 'bg-white border border-black/8 shadow-xs',
        title: 'text-[#0a1628]',
        desc: 'text-[#1c3252]/85 group-hover:text-[#0a1628]',
        arrow: 'text-[#0a1628]/70 group-hover:text-[#0a1628]',
      };
    case 'minimal':
      return {
        anchor:
          'rounded-lg sm:rounded-xl bg-[#091220]/22 hover:bg-[#091220]/42 backdrop-blur-sm border-b border-white/35 hover:border-white/75 focus-visible:ring-white/60',
        iconBox: 'bg-white/90 border border-white/60',
        title: 'text-white drop-shadow-[0_1px_5px_rgba(0,0,0,0.4)]',
        desc: 'text-white/85 group-hover:text-white',
        arrow: 'text-white/75 group-hover:text-white',
      };
    case 'glass-dark':
    default:
      return {
        anchor:
          'rounded-xl sm:rounded-2xl bg-[#091220]/38 hover:bg-[#091220]/54 backdrop-blur-md border border-white/25 hover:border-white/52 shadow-[0_6px_22px_rgba(0,0,0,0.16)] hover:-translate-y-0.5 focus-visible:bg-[#091220]/58 focus-visible:ring-white/65',
        iconBox: 'bg-white/90 group-hover:bg-white border border-white/60 shadow-sm',
        title: 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.3)]',
        desc: 'text-white/82 group-hover:text-white',
        arrow: 'text-white/75 group-hover:text-white',
      };
  }
}

const ButtonLogo: React.FC<{ iconUrl?: string }> = ({ iconUrl }) => {
  const [failed, setFailed] = useState(false);
  const safeIcon = sanitizeIconUrl(iconUrl);

  useEffect(() => {
    setFailed(false);
  }, [safeIcon]);

  if (!safeIcon || failed) {
    return (
      <>
        <DoorIcon size={20} className="sm:hidden" />
        <DoorIcon size={24} className="hidden sm:block" />
      </>
    );
  }

  return (
    <img
      src={safeIcon}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-contain p-0.5 sm:p-1 transition-transform duration-200 group-hover:scale-105"
    />
  );
};

export default function App() {
  const [showingAdmin, setShowingAdmin] = useState<boolean>(isAdminLocation);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  const [initialLinksCache] = useState(() => getInitialCachedLinks());
  const [initialSettingsCache] = useState(() => getInitialCachedSettings());

  const [remoteLinks, setRemoteLinks] = useState<LinkItem[]>(
    initialLinksCache?.links ?? []
  );
  const [hasRemoteData, setHasRemoteData] = useState<boolean>(
    initialLinksCache?.hasRemoteData ?? false
  );
  const [isLoadingLinks, setIsLoadingLinks] = useState<boolean>(!initialLinksCache);
  const [linksError, setLinksError] = useState<string | null>(null);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(
    initialSettingsCache?.settings ?? DEFAULT_SITE_SETTINGS
  );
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
    return subscribeSmartSync({
      onLinks: (state) => {
        setRemoteLinks(state.links);
        setHasRemoteData(state.hasRemoteData);
        setLinksError(state.error);
        setIsLoadingLinks(false);
      },
      onSettings: (state) => {
        setSiteSettings(state.settings);
        setSettingsError(state.error);
      },
    });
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
          {/* Header Atas dengan Logo Resmi di Dalamnya */}
          <header className="relative z-20 w-full bg-[#091220]/30 backdrop-blur-md border-b border-white/18 px-4 sm:px-10 lg:px-14 py-3 sm:py-4">
            <div className="w-full flex items-center justify-between gap-4">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/');
                }}
                className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-lg"
                aria-label="Satupintu.Klik"
              >
                <BrandLogo
                  size={siteSettings.logoSize}
                  variant="dark-bg"
                  className="drop-shadow-[0_2px_10px_rgba(0,0,0,0.42)]"
                />
              </a>

              {siteSettings.showMusicButton && <BackgroundAudioButton />}
            </div>
          </header>

          {/* Konten Utama */}
          <main
            id="top"
            className={`relative z-10 flex-1 w-full flex flex-col ${layout.mainClass} px-4 sm:px-10 lg:px-14 pt-5 sm:pt-9 lg:pt-11 pb-8 sm:pb-10`}
          >
            <div className={layout.innerClass}>
              <h1 className="sr-only">Satupintu.Klik</h1>

              {siteSettings.tagline && (
                <p
                  className={`mb-4 sm:mb-5 text-xs sm:text-base font-medium text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)] leading-relaxed ${layout.taglineAlign}`}
                >
                  {siteSettings.tagline}
                </p>
              )}

              {/* Daftar Tombol Tautan: Logo + Nama Tombol + Deskripsi Singkat */}
              <nav aria-label="Daftar tautan">
                {isLoadingLinks ? (
                  <div className="space-y-2 sm:space-y-3">
                    {[0, 1, 2].map((skeleton) => (
                      <div
                        key={skeleton}
                        className="p-2.5 sm:p-4 rounded-xl sm:rounded-2xl bg-[#091220]/38 backdrop-blur-md border border-white/20 flex items-center gap-2.5 sm:gap-3.5 animate-pulse"
                      >
                        <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-white/15 shrink-0" />
                        <div className="flex-1 space-y-1.5 sm:space-y-2">
                          <div className="h-3.5 sm:h-4 w-28 sm:w-32 rounded bg-white/20" />
                          <div className="h-2.5 sm:h-3 w-40 sm:w-48 rounded bg-white/12" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : publicLinks.length === 0 ? (
                  <div className="rounded-xl sm:rounded-2xl bg-[#091220]/38 backdrop-blur-md border border-white/25 px-4 py-5 sm:px-5 sm:py-6 text-left shadow-[0_8px_28px_rgba(0,0,0,0.16)]">
                    <p className="text-xs sm:text-sm font-medium text-white">
                      Belum ada tautan yang dipublikasikan.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2 sm:space-y-3">
                    {publicLinks.map((link) => {
                      const hostLabel = getDisplayHost(link.url);
                      const subtitleText =
                        siteSettings.showDescription && link.description
                          ? link.description
                          : siteSettings.showUrlPreview
                            ? hostLabel
                            : '';

                      return (
                        <li key={link.id} className="group">
                          <a
                            href={link.url}
                            target={link.openInNewTab ? '_blank' : undefined}
                            rel={link.openInNewTab ? 'noopener noreferrer' : undefined}
                            className={`flex items-center justify-between gap-2.5 sm:gap-3.5 py-2.5 px-3 sm:py-3.5 sm:px-4 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 ${btnStyle.anchor}`}
                          >
                            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                              {siteSettings.showDoorIcon && (
                                <div
                                  className={`w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl flex items-center justify-center overflow-hidden shrink-0 transition-transform duration-200 group-hover:scale-105 ${btnStyle.iconBox}`}
                                >
                                  <ButtonLogo iconUrl={link.iconUrl} />
                                </div>
                              )}
                              <div className="min-w-0 text-left">
                                <div
                                  className={`font-display text-sm sm:text-lg font-semibold leading-snug tracking-tight truncate ${btnStyle.title}`}
                                >
                                  {link.title}
                                </div>
                                {subtitleText && (
                                  <p
                                    className={`mt-0.5 text-[11px] sm:text-[13px] leading-snug line-clamp-2 transition-colors ${btnStyle.desc}`}
                                  >
                                    {subtitleText}
                                  </p>
                                )}
                              </div>
                            </div>

                            <ArrowUpRight
                              className={`w-3.5 h-3.5 sm:w-5 sm:h-5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200 shrink-0 ${btnStyle.arrow}`}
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

          {/* Footer Copyright Selalu di Tengah (HP & Windows) */}
          <footer className="relative z-10 w-full px-5 pb-5 sm:pb-6 pt-3 flex items-center justify-center text-center text-[11px] sm:text-xs text-white/85">
            <span className="drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)]">
              {siteSettings.footerText}
            </span>
          </footer>
        </>
      )}
    </div>
  );
}
