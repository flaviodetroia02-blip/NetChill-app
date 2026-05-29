import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, BackHandler, Dimensions, Image, Platform, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View, Modal, Linking } from 'react-native';
import { WebView } from 'react-native-webview';

const TMDB_API_KEY = "d3667aaae610489566261eb4cff9f348";
const BASE_IMAGE_URL = "https://image.tmdb.org/t/p/w500";
const BACKDROP_URL = "https://image.tmdb.org/t/p/original";
const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// VERSIONE 51 - FIX BLOCCO PUBBLICITÀ GOOGLE + SCHERMATA SERIE TV
const APP_VERSION_CODE = 51;

const GITHUB_RAW_LINK = "https://raw.githubusercontent.com/flaviodetroia02-blip/NetChill-app/main/link.txt";
const GITHUB_UPDATE_LINK = "https://raw.githubusercontent.com/flaviodetroia02-blip/NetChill-app/main/update.json";

// Domini CONSENTITI - tutto il resto viene bloccato se è una navigazione principale
const ALLOWED_DOMAINS = [
  'cineblog', 'cb01', 'guardoserie', 'supervideo', 'streamingcommunity',
  'streamtape', 'doodstream', 'mixdrop', 'vixcloud', 'maxstream',
  'voesx', 'upstream', 'filemoon', 'vido', 'embedsb', 'sbplay',
  'okru', 'ok.ru', 'vk.com', 'youtube.com', 'youtu.be',
  'dailymotion', 'streamable', 'streamwo', 'netu.ac', 'waaw.to',
  'cloudvideo', 'wolfstream', 'kwik.cx', 'fembed', 'jetload',
  'uqload', 'vidlox', 'mp4upload', 'vidoza', 'send.cm',
  'odysee', 'archive.org', 'pixeldrain', 'gofile', 'mediafire',
];

// Domini SEMPRE BLOCCATI anche se sembrano leciti
const BLOCKED_DOMAINS = [
  'google.com', 'google.it', 'google.',
  'doubleclick', 'googlesyndication', 'googletagmanager',
  'cm77.com', 'adserver', 'adnxs.com', 'adsystem',
  'amazon-adsystem', 'popads', 'popcash', 'exoclick',
  'trafficjunky', 'plugrush', 'juicyads', 'propellerads',
  'clickadu', 'hilltopads', 'adsterra', 'revenueads',
  'mgid.com', 'taboola', 'outbrain', 'rubiconproject',
  'openx.net', 'pubmatic', 'smartadserver',
  'adf.ly', 'shorte.st', 'ouo.io', 'bc.vc', 'za.gl', 'sh.st',
  'linkvertise', 'exe.io', 'fc.lc', 'clk.sh',
];

const GENRES = [
  { id: null, name: 'Tutti' },
  { id: 28, name: 'Azione' },
  { id: 35, name: 'Commedia' },
  { id: 27, name: 'Horror' },
  { id: 10749, name: 'Romantico' },
  { id: 878, name: 'Fantascienza' },
  { id: 16, name: 'Animazione' },
];

const AVATARS = ['😎', '👽', '👾', '👻', '🤖', '🤠', '🦊', '🐱'];

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [sections, setSections] = useState({ trending: [], pop: [], top: [], searchResults: [] });
  const [continueWatching, setContinueWatching] = useState([]);
  const [myList, setMyList] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [heroItems, setHeroItems] = useState([]);
  const [activeHeroIndex, setActiveHeroIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('home');
  const [mediaType, setMediaType] = useState('movie');
  const [selectedGenre, setSelectedGenre] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [currentMovie, setCurrentMovie] = useState(null);

  // Stati schermata dettaglio serie
  const [activeSerie, setActiveSerie] = useState(null);
  const [serieDetails, setSerieDetails] = useState(null);
  const [activeSeason, setActiveSeason] = useState(1);
  const [episodesLoading, setEpisodesLoading] = useState(false);

  const [showTrailer, setShowTrailer] = useState(false);
  const [isTrailerMuted, setIsTrailerMuted] = useState(true);
  const scrollY = useRef(0);
  const trailerTimeout = useRef(null);
  const [streamingDomain, setStreamingDomain] = useState('https://cineblog001.bar');
  const [profiles, setProfiles] = useState([]);
  const [activeProfile, setActiveProfile] = useState(null);
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [updateData, setUpdateData] = useState(null);
  const [trailerKey, setTrailerKey] = useState(null);

  const webViewRef = useRef(null);
  const trailerWebViewRef = useRef(null);
  const currentMovieRef = useRef(null);
  const historyRef = useRef([]);
  const playProgressRef = useRef(0);

  const splashOpacity = useRef(new Animated.Value(1)).current;
  const globalZoom = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const LETTERS = "NETCHILL".split("");
  const letterAnims = useRef(LETTERS.map(() => new Animated.Value(0))).current;

  useEffect(() => { historyRef.current = continueWatching; }, [continueWatching]);
  useEffect(() => { currentMovieRef.current = currentMovie; }, [currentMovie]);

  const historyIds = continueWatching.map(x => x.id).join(',');
  const listIds = myList.map(x => x.id).join(',');

  const startTrailerTimer = () => {
    clearTimeout(trailerTimeout.current);
    trailerTimeout.current = setTimeout(() => {
      if (scrollY.current < 250) { setShowTrailer(true); }
    }, 3000);
  };

  useEffect(() => {
    if (heroItems.length > 0 && trailerKey) {
      setShowTrailer(false);
      setIsTrailerMuted(true);
      startTrailerTimer();
    }
    return () => clearTimeout(trailerTimeout.current);
  }, [activeHeroIndex, trailerKey]);

  const handleScroll = (event) => {
    const y = event.nativeEvent.contentOffset.y;
    scrollY.current = y;
    if (y > 250 && showTrailer) {
      setShowTrailer(false); setIsTrailerMuted(true);
    } else if (y <= 250 && !showTrailer && trailerKey) {
      startTrailerTimer();
    }
  };

  const handleHeroScroll = (event) => {
    const slideSize = event.nativeEvent.layoutMeasurement.width;
    const index = Math.round(event.nativeEvent.contentOffset.x / slideSize);
    if (index !== activeHeroIndex) {
      setActiveHeroIndex(index);
      setShowTrailer(false);
      setTrailerKey(null);
      if (heroItems[index]) fetchTrailer(heroItems[index].id, mediaType);
    }
  };

  const toggleTrailerAudio = () => {
    const newMutedState = !isTrailerMuted;
    setIsTrailerMuted(newMutedState);
    if (trailerWebViewRef.current) {
      trailerWebViewRef.current.injectJavaScript(`
        window.isAppMuted = ${newMutedState};
        var v = document.querySelector('video');
        if(v) { v.muted = ${newMutedState}; }
        true;
      `);
    }
  };

  useEffect(() => {
    const buildAdvancedRecommendations = async () => {
      if (!activeProfile) return;
      try {
        const historyItems = continueWatching.filter(i => i.media_type === mediaType || (!i.media_type && mediaType === 'movie'));
        const listItems = myList.filter(i => i.media_type === mediaType || (!i.media_type && mediaType === 'movie'));
        const seedItems = [...historyItems.slice(0, 2), ...listItems.slice(0, 1)];
        if (seedItems.length === 0) {
          const fallback = await fetch(`https://api.themoviedb.org/3/discover/${mediaType}?api_key=${TMDB_API_KEY}&language=it-IT&sort_by=popularity.desc`).then(r => r.json());
          setRecommendations(fallback.results ? fallback.results.slice(0, 10) : []);
          return;
        }
        const allRecs = [];
        for (const item of seedItems) {
          const res = await fetch(`https://api.themoviedb.org/3/${mediaType}/${item.id}/recommendations?api_key=${TMDB_API_KEY}&language=it-IT`).then(r => r.json());
          if (res.results) allRecs.push(...res.results);
        }
        const recScores = {}; const recData = {};
        allRecs.forEach(rec => {
          if (!recScores[rec.id]) { recScores[rec.id] = 0; recData[rec.id] = rec; }
          recScores[rec.id] += 1 + (rec.vote_average / 10);
        });
        const knownIds = new Set([...continueWatching.map(i => i.id), ...myList.map(i => i.id)]);
        const finalRecs = Object.values(recData)
          .filter(rec => !knownIds.has(rec.id))
          .sort((a, b) => recScores[b.id] - recScores[a.id])
          .slice(0, 12);
        if (finalRecs.length < 3) {
          const topGenre = seedItems[0].genre_ids?.[0];
          const fallback = await fetch(`https://api.themoviedb.org/3/discover/${mediaType}?api_key=${TMDB_API_KEY}&language=it-IT&with_genres=${topGenre}`).then(r => r.json());
          setRecommendations(fallback.results ? fallback.results.filter(m => !knownIds.has(m.id)).slice(0, 10) : []);
        } else {
          setRecommendations(finalRecs);
        }
      } catch(e) { setRecommendations([]); }
    };
    buildAdvancedRecommendations();
  }, [historyIds, listIds, activeProfile, mediaType]);

  useEffect(() => {
    const backAction = () => {
      if (targetUrl) { if (webViewRef.current) webViewRef.current.goBack(); return true; }
      if (view === 'serie-detail') { setView('home'); return true; }
      return false;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [targetUrl, view]);

  useEffect(() => {
    startCinematicSplash();
    fetchHomeData();
    loadInitialConfig();
    fetchDomainFromGitHub();
    checkForUpdates();
  }, []);

  useEffect(() => { fetchHomeData(selectedGenre); }, [mediaType]);

  const checkForUpdates = async () => {
    try {
      const response = await fetch(GITHUB_UPDATE_LINK + '?t=' + new Date().getTime());
      if (response.ok) {
        const data = await response.json();
        if (data.versionCode > APP_VERSION_CODE) { setUpdateData(data); }
      }
    } catch (e) {}
  };

  const fetchTrailer = async (id, type) => {
    try {
      const fetchType = type === 'tv' ? 'tv' : 'movie';
      let res = await fetch(`https://api.themoviedb.org/3/${fetchType}/${id}/videos?api_key=${TMDB_API_KEY}&language=it-IT`).then(r => r.json());
      if (!res.results || res.results.length === 0) {
        res = await fetch(`https://api.themoviedb.org/3/${fetchType}/${id}/videos?api_key=${TMDB_API_KEY}&language=en-US`).then(r => r.json());
      }
      const trailer = res.results?.find(v => v.type === 'Trailer' && v.site === 'YouTube') || res.results?.find(v => v.site === 'YouTube') || res.results?.[0];
      if (trailer) { setTrailerKey(trailer.key); } else { setTrailerKey(null); }
    } catch (e) { setTrailerKey(null); }
  };

  const fetchDomainFromGitHub = async () => {
    try {
      const response = await fetch(GITHUB_RAW_LINK + '?t=' + new Date().getTime());
      if (response.ok) {
        let text = await response.text();
        let newDomain = text.trim().split('\n')[0].replace(/\/+$/, "");
        if (newDomain.startsWith('http')) {
          setStreamingDomain(newDomain);
          await AsyncStorage.setItem('@saved_domain', newDomain);
        }
      }
    } catch (e) {
      const savedDomain = await AsyncStorage.getItem('@saved_domain');
      if (savedDomain) { setStreamingDomain(savedDomain); }
      else { setStreamingDomain('https://cineblog001.bar'); }
    }
  };

  const loadInitialConfig = async () => {
    try {
      const savedProfiles = await AsyncStorage.getItem('@profiles');
      if (savedProfiles) { setProfiles(JSON.parse(savedProfiles)); } else {
        const defaultProfile = [{ id: '1', name: 'Ospite', avatar: '😎' }];
        setProfiles(defaultProfile);
        await AsyncStorage.setItem('@profiles', JSON.stringify(defaultProfile));
      }
    } catch (e) {}
  };

  useEffect(() => { if (activeProfile) loadUserData(activeProfile.id); }, [activeProfile]);

  const loadUserData = async (profileId) => {
    try {
      const savedHistory = await AsyncStorage.getItem(`@continue_watching_${profileId}`);
      if (savedHistory) setContinueWatching(JSON.parse(savedHistory)); else setContinueWatching([]);
      const savedList = await AsyncStorage.getItem(`@my_list_${profileId}`);
      if (savedList) setMyList(JSON.parse(savedList)); else setMyList([]);
    } catch (e) {}
  };

  const createProfile = async () => {
    if (newProfileName.trim() === '' || profiles.length >= 4) return;
    const newProfile = { id: Date.now().toString(), name: newProfileName.trim(), avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)] };
    const updatedProfiles = [...profiles, newProfile];
    setProfiles(updatedProfiles);
    await AsyncStorage.setItem('@profiles', JSON.stringify(updatedProfiles));
    setNewProfileName(''); setIsCreatingProfile(false);
  };

  const deleteProfile = async (id) => {
    if (profiles.length <= 1) return;
    const updatedProfiles = profiles.filter(p => p.id !== id);
    setProfiles(updatedProfiles);
    await AsyncStorage.setItem('@profiles', JSON.stringify(updatedProfiles));
  };

  const toggleMyList = async (item) => {
    if (!activeProfile) return;
    try {
      let currentList = [...myList];
      const exists = currentList.find(x => x.id === item.id);
      if (exists) { currentList = currentList.filter(x => x.id !== item.id); } else {
        currentList.unshift({ id: item.id, title: item.title || item.name, poster_path: item.poster_path, genre_ids: item.genre_ids, media_type: mediaType });
      }
      setMyList(currentList);
      await AsyncStorage.setItem(`@my_list_${activeProfile.id}`, JSON.stringify(currentList));
    } catch (e) {}
  };

  const fetchHomeData = async (genreId = null) => {
    setLoading(true);
    try {
      const gParam = genreId ? `&with_genres=${genreId}` : '';
      const trendingUrl = genreId
        ? `https://api.themoviedb.org/3/discover/${mediaType}?api_key=${TMDB_API_KEY}&language=it-IT&sort_by=popularity.desc${gParam}`
        : `https://api.themoviedb.org/3/trending/${mediaType}/week?api_key=${TMDB_API_KEY}&language=it-IT`;
      const popUrl = `https://api.themoviedb.org/3/discover/${mediaType}?api_key=${TMDB_API_KEY}&language=it-IT&sort_by=popularity.desc${gParam}&page=2`;
      const topUrl = `https://api.themoviedb.org/3/discover/${mediaType}?api_key=${TMDB_API_KEY}&language=it-IT&sort_by=vote_count.desc${gParam}`;
      const [trending, pop, top] = await Promise.all([
        fetch(trendingUrl).then(res => res.json()),
        fetch(popUrl).then(res => res.json()),
        fetch(topUrl).then(res => res.json()),
      ]);
      if (trending.results && trending.results.length > 0) {
        const top7 = trending.results.slice(0, 7);
        setHeroItems(top7);
        setActiveHeroIndex(0);
        if (top7[0]) fetchTrailer(top7[0].id, mediaType);
        setSections({ trending: trending.results.slice(7, 20), pop: pop.results || [], top: top.results || [], searchResults: [] });
      } else {
        setHeroItems([]);
        setSections({ trending: [], pop: [], top: [], searchResults: [] });
      }
      setLoading(false);
    } catch (e) { setLoading(false); }
  };

  const handleSearch = async () => {
    if (!searchQuery) return;
    setLoading(true); setView('search');
    try {
      const res = await fetch(`https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&language=it-IT&query=${encodeURIComponent(searchQuery)}`).then(r => r.json());
      setSections(prev => ({ ...prev, searchResults: res.results }));
    } catch (e) {}
    setLoading(false);
  };

  const startCinematicSplash = async () => {
    try {
      const { sound } = await Audio.Sound.createAsync(require('../assets/images/tudum.mp3'));
      await sound.playAsync();
    } catch (e) {}
    const letterAnimations = letterAnims.map(anim => Animated.spring(anim, { toValue: 1, friction: 5, tension: 60, useNativeDriver: false }));
    Animated.sequence([
      Animated.stagger(120, letterAnimations),
      Animated.timing(glowAnim, { toValue: 1, duration: 500, useNativeDriver: false }),
      Animated.delay(500),
      Animated.parallel([
        Animated.timing(globalZoom, { toValue: 15, duration: 700, useNativeDriver: false }),
        Animated.timing(splashOpacity, { toValue: 0, duration: 600, useNativeDriver: false })
      ])
    ]).start(() => setShowSplash(false));
  };

  // Clicca su una card: film → player diretto, serie → schermata dettaglio
  const handleMediaSelection = async (item, isResume = false) => {
    if (mediaType === 'tv' && !isResume) {
      await fetchSerieDetails(item.id);
      setActiveSerie(item);
      setView('serie-detail');
    } else {
      startPlaying(item, isResume);
    }
  };

  // Carica dettagli serie (stagioni + episodi prima stagione)
  const fetchSerieDetails = async (id) => {
    setEpisodesLoading(true);
    try {
      const detailsRes = await fetch(`https://api.themoviedb.org/3/tv/${id}?api_key=${TMDB_API_KEY}&language=it-IT`);
      const detailsData = await detailsRes.json();
      let primaStagione = 1;
      if (detailsData.seasons && detailsData.seasons.length > 0) {
        primaStagione = detailsData.seasons.find(s => s.season_number === 1) ? 1 : detailsData.seasons[0].season_number;
      }
      const episodesRes = await fetch(`https://api.themoviedb.org/3/tv/${id}/season/${primaStagione}?api_key=${TMDB_API_KEY}&language=it-IT`);
      const episodesData = await episodesRes.json();
      setSerieDetails({ ...detailsData, currentEpisodes: episodesData.episodes || [] });
      setActiveSeason(primaStagione);
    } catch (error) {}
    setEpisodesLoading(false);
  };

  // Cambia stagione nella schermata dettaglio
  const changeSeason = async (seasonNum) => {
    setActiveSeason(seasonNum);
    setEpisodesLoading(true);
    try {
      const episodesRes = await fetch(`https://api.themoviedb.org/3/tv/${activeSerie.id}/season/${seasonNum}?api_key=${TMDB_API_KEY}&language=it-IT`);
      const episodesData = await episodesRes.json();
      setSerieDetails(prev => ({ ...prev, currentEpisodes: episodesData.episodes || [] }));
    } catch (error) {}
    setEpisodesLoading(false);
  };

  const startPlaying = async (item, isResume = false, epSeason = null, epNum = null) => {
    if (!activeProfile) return;
    try {
      let currentHistory = [...continueWatching];
      const existing = currentHistory.find(x => x.id === item.id);
      const progressToSave = existing ? existing.progress : 0;
      const durationToSave = existing ? existing.duration : 0;
      const lastUrlToSave = (existing && isResume) ? existing.lastUrl : null;
      const episodeInfoToSave = (epSeason && epNum) ? `S${epSeason} E${epNum}` : (existing ? existing.episodeInfo : null);

      currentHistory = currentHistory.filter(x => x.id !== item.id);
      const titleToUse = item.title || item.name || (activeSerie && (activeSerie.title || activeSerie.name));
      const newItem = {
        id: item.id,
        title: titleToUse,
        poster_path: item.poster_path || (activeSerie && activeSerie.poster_path),
        progress: progressToSave, duration: durationToSave, lastUrl: lastUrlToSave, episodeInfo: episodeInfoToSave,
        genre_ids: item.genre_ids || existing?.genre_ids, media_type: mediaType
      };

      const updatedList = [newItem, ...currentHistory].slice(0, 15);
      setContinueWatching(updatedList);
      await AsyncStorage.setItem(`@continue_watching_${activeProfile.id}`, JSON.stringify(updatedList));
      setCurrentMovie(newItem);
      playProgressRef.current = progressToSave;

      const cleanTitle = titleToUse.replace(/[^a-zA-Z0-9 ]/g, " ").trim();
      let currentDomain = '';
      let searchUrl = '';

      if (mediaType === 'movie') {
        currentDomain = 'https://cineblog001.bar';
        searchUrl = `${currentDomain}/index.php?do=search&subaction=search&story=${encodeURIComponent(cleanTitle)}`;
      } else {
        currentDomain = 'https://guardoserie.run';
        searchUrl = `${currentDomain}/?s=${encodeURIComponent(cleanTitle)}`;
      }

      setStreamingDomain(currentDomain);
      const finalUrl = lastUrlToSave ? lastUrlToSave : searchUrl;
      setTargetUrl(finalUrl);
    } catch (e) {}
  };

  // ----------------------------------------------------------------
  // FIX PRINCIPALE: onShouldStartLoadWithRequest
  // Blocca Google e tutti i domini pubblicitari PRIMA che la pagina cambi
  // Il bug della versione 50 era: google.com era nella lista PERMESSI!
  // ----------------------------------------------------------------
  const handleShouldStartLoad = (request) => {
    const url = (request.url || '').toLowerCase();

    // Blocca sempre intent:// e market:// (apertura app esterne)
    if (url.startsWith('intent://') || url.startsWith('market://') || url.startsWith('android-app://')) {
      return false;
    }

    // Blocca domini pubblicitari noti (incluso Google che reindirizza agli annunci)
    const isBlocked = BLOCKED_DOMAINS.some(domain => url.includes(domain));
    if (isBlocked) {
      return false;
    }

    // Blocca pattern tipici di redirect pubblicitari
    if (
      url.includes('/click?') ||
      url.includes('/track?') ||
      url.includes('/redirect?') ||
      url.includes('utm_source=') ||
      url.includes('clk.php') ||
      url.includes('/go.php') ||
      url.includes('/out.php') ||
      (url.includes('url=http') && !url.includes('cineblog') && !url.includes('guardoserie'))
    ) {
      return false;
    }

    // Tutto il resto è consentito (player video, cdn, ecc.)
    return true;
  };

  const ytInject = `
    (function() {
      window.isAppMuted = true;
      const css = document.createElement('style');
      css.id = 'netchill-yt-css';
      css.innerHTML = 'body { background-color: #000 !important; } ytm-header-bar, ytm-mobile-topbar-renderer, .ytp-chrome-top, .ytp-chrome-bottom, ytm-player-overlay-renderer, ytm-consent-bump-v2-renderer, .page-container, ytm-item-section-renderer, ytm-single-column-watch-next-results-renderer, #page-manager, .ytp-gradient-top, .ytp-gradient-bottom, ytm-bottom-sheet-renderer, .ytp-watermark { display: none !important; opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; } video { position: fixed !important; top: 0 !important; left: 0 !important; width: 100vw !important; height: 100vh !important; object-fit: cover !important; z-index: 2147483647 !important; background: #000 !important; pointer-events: none !important; }';
      setInterval(() => {
        if (!document.getElementById('netchill-yt-css')) document.head.appendChild(css);
        const trashElements = document.querySelectorAll('ytm-single-column-watch-next-results-renderer, ytm-mobile-topbar-renderer, ytm-header-bar, .ytp-chrome-top, .ytp-chrome-bottom, ytm-custom-control, .ytp-unmute');
        trashElements.forEach(el => el.remove());
        document.querySelectorAll('button').forEach(btn => {
          if ((btn.textContent||'').toLowerCase().includes('accetta')) btn.click();
        });
        var v = document.querySelector('video');
        if (v) { v.muted = window.isAppMuted; if (v.paused) v.play().catch(e=>{}); }
      }, 100);
    })();
    true;
  `;

  const dynamicJS = `
    (function() {
      // Blocca window.open (pubblicità che apre nuove finestre)
      window.open = function() { return null; };
      window.alert = function() {};
      window.confirm = function() { return false; };

      // Maschera WebView come Chrome normale
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
      Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
      Object.defineProperty(navigator, 'languages', { get: () => ['it-IT', 'it', 'en-US', 'en'] });
      window.chrome = { runtime: {} };

      const host = window.location.hostname;
      const style = document.createElement('style');

      if (host.includes('cineblog') || host.includes('cb01')) {
        style.innerHTML = \`
          html, body { background-color: #000 !important; color: #fff !important; }
          header, footer, .sidebar, .ads, .top-header, .head, nav, aside { display: none !important; }
          iframe { width: 100% !important; min-height: 250px !important; border: none !important; }
        \`;
        // Rimuove overlay invisibili che rubano il click (il bug principale)
        setInterval(() => {
          document.querySelectorAll('div, a, span').forEach(el => {
            const st = window.getComputedStyle(el);
            const z = parseInt(st.zIndex) || 0;
            const pos = st.position;
            const op = parseFloat(st.opacity);
            const hasContent = el.querySelector('video, iframe');
            if ((pos === 'fixed' || pos === 'absolute') && z > 50 && op < 0.1 && !hasContent && el.tagName !== 'VIDEO') {
              el.style.pointerEvents = 'none';
              el.style.display = 'none';
            }
          });
          document.querySelectorAll('img').forEach(img => {
            let src = (img.src || '').toLowerCase();
            if (src.includes('download') || src.includes('4k') || src.includes('banner')) img.style.display = 'none';
          });
        }, 500);

      } else if (host.includes('guardoserie')) {
        style.innerHTML = \`
          html, body { background-color: #000 !important; color: #fff !important; }
          header, footer, #sidebar, .widget, .ads, .social-share, nav { display: none !important; }
          .container { padding: 0 !important; }
          iframe { width: 100% !important; min-height: 250px !important; border: none !important; }
        \`;
        // Stessa pulizia overlay per guardoserie
        setInterval(() => {
          document.querySelectorAll('div, a, span').forEach(el => {
            const st = window.getComputedStyle(el);
            const z = parseInt(st.zIndex) || 0;
            const pos = st.position;
            const op = parseFloat(st.opacity);
            const hasContent = el.querySelector('video, iframe');
            if ((pos === 'fixed' || pos === 'absolute') && z > 50 && op < 0.1 && !hasContent && el.tagName !== 'VIDEO') {
              el.style.pointerEvents = 'none';
              el.style.display = 'none';
            }
          });
        }, 500);
      }

      document.documentElement.appendChild(style);

      // Converte tutti i link _blank in _self
      document.addEventListener('click', function(e) {
        let target = e.target.closest('a');
        if (target && target.target === '_blank') target.target = '_self';
      }, true);

      // Ponte messaggi video
      window.addEventListener('message', function(e) {
        if (e.data && e.data.type === 'TIME_UPDATE') {
          try { window.ReactNativeWebView.postMessage(JSON.stringify(e.data)); } catch(err) {}
        }
      });

      let initialSavedTime = parseFloat("${playProgressRef.current || 0}");
      let hasSeeked = (initialSavedTime < 5);
      let lastSaved = 0;

      function attachToVideo(v) {
        if (!v || v.dataset.hooked) return;
        v.dataset.hooked = "true";
        const trySeek = () => {
          if (!hasSeeked && v.readyState >= 1) {
            if (Math.abs(v.currentTime - initialSavedTime) > 5) { v.currentTime = initialSavedTime; } else { hasSeeked = true; }
          }
        };
        v.addEventListener('loadedmetadata', trySeek);
        v.addEventListener('canplay', () => { trySeek(); v.play().catch(e => {}); });
        v.addEventListener('playing', trySeek);
        setInterval(() => {
          if (!hasSeeked) trySeek();
          if (hasSeeked && v.currentTime > 0 && !v.paused) {
            if (Math.abs(v.currentTime - lastSaved) > 5) {
              lastSaved = v.currentTime;
              let payload = { type: 'TIME_UPDATE', time: v.currentTime, duration: v.duration || 0, url: location.href, pageTitle: document.title };
              if (window !== window.parent) { window.parent.postMessage(payload, '*'); } else { try { window.ReactNativeWebView.postMessage(JSON.stringify(payload)); } catch(e) {} }
            }
          }
        }, 1000);
      }

      setInterval(() => {
        document.querySelectorAll('video').forEach(attachToVideo);
        document.querySelectorAll('iframe').forEach(frame => {
          try {
            if (frame.contentDocument) {
              frame.contentDocument.querySelectorAll('video').forEach(attachToVideo);
              frame.contentDocument.querySelectorAll('iframe').forEach(inner => {
                try { if (inner.contentDocument) inner.contentDocument.querySelectorAll('video').forEach(attachToVideo); } catch(e) {}
              });
            }
          } catch(e) {}
        });
      }, 500);

    })();
    true;
  `;

  const filteredHistory = continueWatching.filter(x => (mediaType === 'movie' ? (!x.media_type || x.media_type === 'movie') : x.media_type === 'tv'));
  const filteredMyList = myList.filter(x => (mediaType === 'movie' ? (!x.media_type || x.media_type === 'movie') : x.media_type === 'tv'));

  if (showSplash) {
    const glowColor = glowAnim.interpolate({ inputRange: [0, 1], outputRange: ['rgba(229, 9, 20, 0)', 'rgba(229, 9, 20, 0.9)'] });
    return (
      <Animated.View style={[styles.splash, { opacity: splashOpacity }]}>
        <StatusBar hidden />
        <Animated.View style={{ flexDirection: 'row', transform: [{ scale: globalZoom }] }}>
          {LETTERS.map((letter, index) => (
            <Animated.Text key={index} style={[styles.splashLetter, { opacity: letterAnims[index], transform: [{ scale: letterAnims[index] }], textShadowColor: glowColor, textShadowRadius: 15 }]}>
              {letter}
            </Animated.Text>
          ))}
        </Animated.View>
      </Animated.View>
    );
  }

  if (!activeProfile) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <StatusBar barStyle="light-content" />
        <Text style={[styles.logo, { fontSize: 30, position: 'absolute', top: 50 }]}>NETCHILL</Text>
        {isCreatingProfile ? (
          <View style={{ width: '80%', alignItems: 'center' }}>
            <Text style={{ color: 'white', fontSize: 24, marginBottom: 20 }}>Nuovo Profilo</Text>
            <TextInput style={[styles.searchBar, { width: '100%', marginBottom: 20, padding: 15, fontSize: 16 }]} placeholder="Nome Profilo..." placeholderTextColor="#666" value={newProfileName} onChangeText={setNewProfileName} autoFocus />
            <View style={{ flexDirection: 'row' }}>
              <TouchableOpacity style={[styles.playBtn, { backgroundColor: '#333', marginRight: 10 }]} onPress={() => setIsCreatingProfile(false)}><Text style={{ color: 'white', fontWeight: 'bold' }}>ANNULLA</Text></TouchableOpacity>
              <TouchableOpacity style={styles.playBtn} onPress={createProfile}><Text style={styles.playBtnText}>SALVA</Text></TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={{ alignItems: 'center' }}>
            <Text style={{ color: 'white', fontSize: 24, marginBottom: 30 }}>Chi sta guardando?</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', maxWidth: 400 }}>
              {profiles.map(p => (
                <TouchableOpacity key={p.id} style={{ alignItems: 'center', margin: 15 }} onPress={() => setActiveProfile(p)} onLongPress={() => deleteProfile(p.id)} hasTVPreferredFocus={true}>
                  <View style={{ width: 80, height: 80, borderRadius: 10, backgroundColor: '#333', justifyContent: 'center', alignItems: 'center', marginBottom: 10 }}>
                    <Text style={{ fontSize: 40 }}>{p.avatar}</Text>
                  </View>
                  <Text style={{ color: 'gray', fontSize: 16, fontWeight: 'bold' }}>{p.name}</Text>
                </TouchableOpacity>
              ))}
              {profiles.length < 4 && (
                <TouchableOpacity style={{ alignItems: 'center', margin: 15 }} onPress={() => setIsCreatingProfile(true)}>
                  <View style={{ width: 80, height: 80, borderRadius: 10, borderWidth: 2, borderColor: '#333', borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', marginBottom: 10 }}>
                    <Text style={{ fontSize: 40, color: '#666' }}>+</Text>
                  </View>
                  <Text style={{ color: '#666', fontSize: 16, fontWeight: 'bold' }}>Aggiungi</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />

      {updateData && (
        <Modal transparent={true} animationType="fade" visible={!!updateData}>
          <View style={styles.updateModalContainer}>
            <View style={styles.updateBox}>
              <Text style={[styles.logo, { fontSize: 32, marginBottom: 10 }]}>NETCHILL</Text>
              <Text style={styles.updateTitle}>Nuovo Aggiornamento</Text>
              <Text style={styles.updateDesc}>{updateData.message || "È disponibile una nuova versione."}</Text>
              <TouchableOpacity style={styles.updateBtn} onPress={() => Linking.openURL(updateData.url)} hasTVPreferredFocus={true}>
                <Text style={styles.updateBtnText}>SCARICA ORA</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ marginTop: 20 }} onPress={() => setUpdateData(null)}>
                <Text style={{ color: '#666', fontWeight: 'bold' }}>Più tardi</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {!targetUrl && view !== 'serie-detail' && (
        <View style={styles.floatingHeader}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', paddingHorizontal: 15 }}>
            <TouchableOpacity onPress={() => { setView('home'); setSelectedGenre(null); fetchHomeData(); }}>
              <Text style={styles.logo}>NETCHILL</Text>
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TextInput style={[styles.searchBar, { width: 130, marginRight: 15 }]} placeholder="Cerca..." placeholderTextColor="#ccc" value={searchQuery} onChangeText={setSearchQuery} onSubmitEditing={handleSearch} />
              <TouchableOpacity onPress={() => setActiveProfile(null)} style={{ width: 35, height: 35, borderRadius: 5, backgroundColor: '#333', justifyContent: 'center', alignItems: 'center' }}>
                <Text style={{ fontSize: 20 }}>{activeProfile.avatar}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* ── PLAYER WEBVIEW ── */}
      {targetUrl ? (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
          <View style={styles.browserBar}>
            <TouchableOpacity onPress={() => { if (webViewRef.current) webViewRef.current.goBack(); }} hasTVPreferredFocus={true}>
              <Text style={styles.barLink}>← INDIETRO</Text>
            </TouchableOpacity>
            <Text style={styles.barTitle}>SHIELD ATTIVO 🛡️</Text>
            <TouchableOpacity onPress={() => { setTargetUrl(''); setCurrentMovie(null); }}>
              <Text style={styles.barLink}>CHIUDI</Text>
            </TouchableOpacity>
          </View>
          <View style={{ flex: 1, backgroundColor: '#000' }}>
            <WebView
              ref={webViewRef}
              originWhitelist={['*']}
              setSupportMultipleWindows={false}
              // FIX PRINCIPALE: blocca Google e tutte le pub prima del caricamento
              onShouldStartLoadWithRequest={handleShouldStartLoad}
              startInLoadingState={true}
              renderLoading={() => (
                <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center', zIndex: 10 }}>
                  <ActivityIndicator size="large" color="#E50914" />
                  <Text style={{ color: '#E50914', marginTop: 15, fontWeight: 'bold', fontSize: 16 }}>Ricerca Sorgente...</Text>
                </View>
              )}
              mixedContentMode="always"
              source={{
                uri: targetUrl,
                headers: {
                  'Referer': streamingDomain,
                  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
                  'Accept-Language': 'it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7',
                  'Cache-Control': 'no-cache',
                  'Upgrade-Insecure-Requests': '1',
                }
              }}
              userAgent="Mozilla/5.0 (Linux; Android 13; SM-S918B Build/TP1A.220624.014) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Mobile Safari/537.36"
              sharedCookiesEnabled={true}
              thirdPartyCookiesEnabled={true}
              injectedJavaScript={dynamicJS}
              injectedJavaScriptForMainFrameOnly={false}
              style={{ flex: 1, backgroundColor: '#000' }}
              allowsInlineMediaPlayback={true}
              allowsFullscreenVideo={true}
              mediaPlaybackRequiresUserAction={false}
              onMessage={async (e) => {
                try {
                  const msg = JSON.parse(e.nativeEvent.data);
                  if (msg.type === 'TIME_UPDATE' && currentMovieRef.current && activeProfile) {
                    let currentList = [...historyRef.current];
                    const idx = currentList.findIndex(x => x.id === currentMovieRef.current.id);
                    if (idx > -1) {
                      currentList[idx].progress = msg.time;
                      currentList[idx].duration = msg.duration;
                      if (msg.pageTitle) {
                        const matchStagione = msg.pageTitle.match(/Stagione\s*(\d+)/i);
                        const matchEpisodio = msg.pageTitle.match(/Episodio\s*(\d+)/i);
                        if (matchStagione && matchEpisodio) { currentList[idx].episodeInfo = `S${matchStagione[1]} E${matchEpisodio[1]}`; }
                      }
                      if (streamingDomain && msg.url && msg.url.includes(streamingDomain.split('//')[1])) { currentList[idx].lastUrl = msg.url; }
                      setContinueWatching(currentList);
                      await AsyncStorage.setItem(`@continue_watching_${activeProfile.id}`, JSON.stringify(currentList));
                    }
                  }
                } catch(err) {}
              }}
            />
          </View>
        </SafeAreaView>

      /* ── SCHERMATA DETTAGLIO SERIE TV ── */
      ) : view === 'serie-detail' ? (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#141414' }}>
          {/* Pulsante indietro */}
          <View style={{ position: 'absolute', top: 40, left: 15, zIndex: 100 }}>
            <TouchableOpacity style={{ backgroundColor: 'rgba(0,0,0,0.7)', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20 }} onPress={() => setView('home')}>
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>← INDIETRO</Text>
            </TouchableOpacity>
          </View>

          {activeSerie && (
            <ScrollView>
              {/* Backdrop + overlay + titolo + trama */}
              <View style={{ width: '100%', height: 320 }}>
                <Image
                  source={{ uri: activeSerie.backdrop_path ? BACKDROP_URL + activeSerie.backdrop_path : BASE_IMAGE_URL + activeSerie.poster_path }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
                <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)' }} />
                <View style={{ position: 'absolute', bottom: 20, left: 20, right: 20 }}>
                  <Text style={{ color: 'white', fontSize: 30, fontWeight: '900' }}>{activeSerie.name || activeSerie.title}</Text>
                  <Text style={{ color: '#bbb', marginTop: 8, fontSize: 13, lineHeight: 18 }} numberOfLines={3}>
                    {serieDetails ? serieDetails.overview : ''}
                  </Text>
                </View>
              </View>

              {/* Selettore stagioni */}
              {serieDetails && serieDetails.seasons && (
                <View style={{ paddingHorizontal: 15, paddingTop: 20, paddingBottom: 5 }}>
                  <Text style={styles.sectionLabel}>Stagioni</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                    {serieDetails.seasons.filter(s => s.season_number > 0).map(s => (
                      <TouchableOpacity
                        key={s.id}
                        style={[styles.seasonBtn, activeSeason === s.season_number && styles.seasonBtnActive]}
                        onPress={() => changeSeason(s.season_number)}
                      >
                        <Text style={[styles.seasonBtnText, activeSeason === s.season_number && { color: 'white' }]}>
                          Stagione {s.season_number}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* Lista episodi */}
              <View style={{ paddingHorizontal: 15, paddingTop: 15, paddingBottom: 60 }}>
                <Text style={styles.sectionLabel}>Episodi</Text>
                {episodesLoading ? (
                  <ActivityIndicator color="#E50914" style={{ marginTop: 30 }} />
                ) : (
                  serieDetails && serieDetails.currentEpisodes && serieDetails.currentEpisodes.map(ep => (
                    <TouchableOpacity
                      key={ep.id}
                      style={styles.episodeRow}
                      onPress={() => startPlaying(activeSerie, false, activeSeason, ep.episode_number)}
                    >
                      {/* Thumbnail episodio */}
                      <Image
                        source={{ uri: ep.still_path ? BASE_IMAGE_URL + ep.still_path : (activeSerie.poster_path ? BASE_IMAGE_URL + activeSerie.poster_path : 'https://via.placeholder.com/90x60') }}
                        style={styles.episodeThumb}
                      />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={{ color: 'white', fontSize: 15, fontWeight: 'bold' }}>
                          {ep.episode_number}. {ep.name}
                        </Text>
                        <Text style={{ color: '#666', fontSize: 11, marginTop: 3 }} numberOfLines={2}>
                          {ep.overview || 'Clicca per guardare'}
                        </Text>
                      </View>
                      <Text style={{ color: '#E50914', fontSize: 22, paddingLeft: 10 }}>▶</Text>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </ScrollView>
          )}
        </SafeAreaView>

      /* ── HOME / RICERCA ── */
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 90 }} showsVerticalScrollIndicator={false} onScroll={handleScroll} scrollEventThrottle={16}>
          <View style={{ backgroundColor: '#000', paddingBottom: 10 }}>
            <View style={styles.mediaToggleContainer}>
              <TouchableOpacity style={[styles.mediaToggleBtn, mediaType === 'movie' && styles.mediaToggleBtnActive]} onPress={() => { setMediaType('movie'); setSelectedGenre(null); }}>
                <Text style={[styles.mediaToggleText, mediaType === 'movie' && styles.mediaToggleTextActive]}>🎬 FILM</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.mediaToggleBtn, mediaType === 'tv' && styles.mediaToggleBtnActive]} onPress={() => { setMediaType('tv'); setSelectedGenre(null); }}>
                <Text style={[styles.mediaToggleText, mediaType === 'tv' && styles.mediaToggleTextActive]}>📺 SERIE</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.catBar}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {GENRES.map(g => (
                  <TouchableOpacity key={g.id} style={[styles.catTab, selectedGenre === g.id && styles.catActive]} onPress={() => { setSelectedGenre(g.id); fetchHomeData(g.id); }}>
                    <Text style={[styles.catText, selectedGenre === g.id && { color: 'white' }]}>{g.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>

          {view === 'home' ? (
            <>
              {heroItems.length > 0 && !loading && (
                <View style={styles.heroContainer}>
                  <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={handleHeroScroll}>
                    {heroItems.map((item, index) => (
                      <View key={item.id} style={{ width: screenWidth, height: screenHeight * 0.65, backgroundColor: '#000' }}>
                        <Image source={{ uri: BACKDROP_URL + item.backdrop_path }} style={[StyleSheet.absoluteFill, { opacity: showTrailer && activeHeroIndex === index ? 0 : 1 }]} />
                        {trailerKey && showTrailer && activeHeroIndex === index && (
                          <View style={StyleSheet.absoluteFill} pointerEvents="none">
                            <WebView ref={trailerWebViewRef} style={{ flex: 1, backgroundColor: 'black' }} javaScriptEnabled={true} domStorageEnabled={true} allowsInlineMediaPlayback={true} mediaPlaybackRequiresUserAction={false} source={{ uri: `https://m.youtube.com/watch?v=${trailerKey}` }} injectedJavaScript={ytInject} injectedJavaScriptForMainFrameOnly={false} />
                          </View>
                        )}
                        <View style={styles.heroGradient}>
                          <Text style={styles.heroTitle}>{item.title || item.name}</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <TouchableOpacity style={styles.playBtn} onPress={() => handleMediaSelection(item)}>
                              <Text style={styles.playBtnText}>▶ INFO</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.heroAddBtn} onPress={() => toggleMyList(item)}>
                              <Text style={styles.heroAddBtnText}>{myList.find(x => x.id === item.id) ? '✓' : '+'}</Text>
                            </TouchableOpacity>
                          </View>
                          {showTrailer && activeHeroIndex === index && (
                            <TouchableOpacity style={styles.muteBtn} onPress={toggleTrailerAudio}>
                              <Text style={{ fontSize: 16 }}>{isTrailerMuted ? '🔇' : '🔊'}</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    ))}
                  </ScrollView>
                  <View style={styles.dotsContainer}>
                    {heroItems.map((_, i) => (<View key={i} style={[styles.dot, activeHeroIndex === i && styles.activeDot]} />))}
                  </View>
                </View>
              )}
              {loading ? <ActivityIndicator color="#E50914" style={{ marginTop: 150 }} /> : (
                <View style={styles.content}>
                  {filteredHistory.length > 0 && !selectedGenre && (<Row title={`Continua a guardare, ${activeProfile.name}`} data={filteredHistory} onPlay={handleMediaSelection} isHistory myList={myList} onToggleList={toggleMyList} />)}
                  {recommendations.length > 0 && !selectedGenre && (<Row title={`Scelti per te, ${activeProfile.name}`} data={recommendations} onPlay={handleMediaSelection} myList={myList} onToggleList={toggleMyList} />)}
                  {filteredMyList.length > 0 && !selectedGenre && (<Row title="La mia Lista" data={filteredMyList} onPlay={handleMediaSelection} myList={myList} onToggleList={toggleMyList} />)}
                  {sections.trending && sections.trending.length > 0 && (<Row title={selectedGenre ? "I migliori della categoria" : "Tendenze della settimana"} data={sections.trending} onPlay={handleMediaSelection} myList={myList} onToggleList={toggleMyList} />)}
                  {sections.pop && sections.pop.length > 0 && (<Row title={mediaType === 'movie' ? "Film Consigliati" : "Serie TV Consigliate"} data={sections.pop} onPlay={handleMediaSelection} myList={myList} onToggleList={toggleMyList} />)}
                  {sections.top && sections.top.length > 0 && (<Row title="I Più Votati" data={sections.top} onPlay={handleMediaSelection} myList={myList} onToggleList={toggleMyList} />)}
                </View>
              )}
            </>
          ) : (
            <View style={styles.searchGrid}>
              <View style={{ height: 150 }} />
              <Text style={styles.rowTitle}>Risultati per: {searchQuery}</Text>
              <View style={styles.grid}>
                {sections.searchResults.map(m => (<MovieCard key={m.id} item={m} onPlay={handleMediaSelection} myList={myList} onToggleList={toggleMyList} />))}
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const MovieCard = ({ item, onPlay, isHistory, myList = [], onToggleList }) => {
  const [isFocused, setIsFocused] = useState(false);
  const progressPercent = item.duration > 0 ? (item.progress / item.duration) * 100 : 0;
  const inList = myList.find(x => x.id === item.id);
  return (
    <TouchableOpacity activeOpacity={0.8} onFocus={() => setIsFocused(true)} onBlur={() => setIsFocused(false)} style={[styles.card, isFocused && { transform: [{ scale: Platform.isTV ? 1.05 : 1 }], borderColor: 'white', borderWidth: Platform.isTV ? 2 : 0, borderRadius: 12 }]} onPress={() => onPlay(item)}>
      <View>
        <Image source={{ uri: item.poster_path ? BASE_IMAGE_URL + item.poster_path : 'https://via.placeholder.com/150x225' }} style={[styles.cardImg, isHistory && { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }]} />
        <TouchableOpacity style={styles.overlayAddBtn} onPress={() => onToggleList(item)}>
          <Text style={{ color: 'white', fontWeight: 'bold' }}>{inList ? '✓' : '+'}</Text>
        </TouchableOpacity>
        {item.episodeInfo && (<View style={styles.episodeBadge}><Text style={styles.episodeBadgeText}>{item.episodeInfo}</Text></View>)}
        {isHistory && (<View style={styles.progressContainer}><View style={[styles.progressBar, { width: `${progressPercent}%` }]} /></View>)}
      </View>
      <Text style={styles.cardTitle} numberOfLines={1}>{item.title || item.name}</Text>
    </TouchableOpacity>
  );
};

const Row = ({ title, data, onPlay, isHistory, myList = [], onToggleList }) => (
  <View style={{ marginBottom: 25 }}>
    <Text style={styles.rowTitle}>{title}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {data.map(item => (<MovieCard key={item.id} item={item} onPlay={onPlay} isHistory={isHistory} myList={myList} onToggleList={onToggleList} />))}
    </ScrollView>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  splash: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  splashLetter: { color: '#E50914', fontSize: 50, fontWeight: '900', marginHorizontal: -1 },
  floatingHeader: { position: 'absolute', top: 0, width: '100%', zIndex: 100, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight + 10 : 40, backgroundColor: 'rgba(0,0,0,0.6)' },
  logo: { color: '#E50914', fontSize: 28, fontWeight: '900', letterSpacing: -1, textShadowColor: 'black', textShadowRadius: 10 },
  searchBar: { backgroundColor: 'rgba(255,255,255,0.2)', color: 'white', padding: 8, borderRadius: 20, paddingHorizontal: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  mediaToggleContainer: { flexDirection: 'row', paddingHorizontal: 15, marginBottom: 15 },
  mediaToggleBtn: { marginRight: 20, paddingBottom: 5 },
  mediaToggleBtnActive: { borderBottomWidth: 2, borderBottomColor: '#E50914' },
  mediaToggleText: { color: '#aaa', fontWeight: 'bold', fontSize: 16 },
  mediaToggleTextActive: { color: 'white' },
  catBar: { paddingLeft: 10, paddingBottom: 15 },
  catTab: { paddingHorizontal: 15, paddingVertical: 6, borderRadius: 20, marginRight: 10, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  catActive: { backgroundColor: '#E50914', borderColor: '#E50914' },
  catText: { color: '#ddd', fontWeight: 'bold', fontSize: 13 },
  heroContainer: { width: '100%', backgroundColor: '#000' },
  heroGradient: { height: '100%', justifyContent: 'flex-end', padding: 30, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)', borderBottomWidth: 50, borderBottomColor: 'rgba(0,0,0,0.8)' },
  heroTitle: { color: 'white', fontSize: 36, fontWeight: '900', textAlign: 'center', marginBottom: 20, textShadowColor: 'black', textShadowRadius: 15 },
  dotsContainer: { flexDirection: 'row', position: 'absolute', bottom: 15, alignSelf: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.3)', marginHorizontal: 4 },
  activeDot: { backgroundColor: 'white', width: 8, height: 8, borderRadius: 4, transform: [{ translateY: -1 }] },
  playBtn: { backgroundColor: 'white', paddingVertical: 12, paddingHorizontal: 40, borderRadius: 5, marginRight: 10 },
  playBtnText: { color: 'black', fontWeight: 'bold', fontSize: 16 },
  heroAddBtn: { backgroundColor: 'rgba(50,50,50,0.8)', paddingVertical: 10, paddingHorizontal: 20, borderRadius: 5, justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  heroAddBtnText: { color: 'white', fontWeight: 'bold', fontSize: 18 },
  muteBtn: { position: 'absolute', bottom: 30, right: 20, backgroundColor: 'rgba(0,0,0,0.6)', width: 45, height: 45, borderRadius: 25, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  content: { paddingTop: 20 },
  rowTitle: { color: 'white', fontSize: 20, fontWeight: 'bold', marginLeft: 15, marginBottom: 15, letterSpacing: -0.5 },
  card: { marginLeft: 15, width: 130 },
  cardImg: { width: 130, height: 195, borderRadius: 8, backgroundColor: '#111' },
  overlayAddBtn: { position: 'absolute', top: 5, right: 5, backgroundColor: 'rgba(0,0,0,0.7)', width: 25, height: 25, borderRadius: 15, justifyContent: 'center', alignItems: 'center', zIndex: 10 },
  progressContainer: { height: 4, width: '100%', backgroundColor: '#333', borderBottomLeftRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden' },
  progressBar: { height: '100%', backgroundColor: '#E50914' },
  cardTitle: { color: '#888', fontSize: 12, marginTop: 8, textAlign: 'center', fontWeight: '500' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  searchGrid: { padding: 10 },
  browserBar: { backgroundColor: '#111', padding: 15, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barLink: { color: '#E50914', fontWeight: 'bold', fontSize: 12 },
  barTitle: { color: '#444', fontSize: 10, fontWeight: 'bold' },
  updateModalContainer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  updateBox: { backgroundColor: '#141414', padding: 40, borderRadius: 15, alignItems: 'center', width: '100%', maxWidth: 450, borderWidth: 1, borderColor: '#333' },
  updateTitle: { color: 'white', fontSize: 24, fontWeight: 'bold', marginBottom: 15, textAlign: 'center' },
  updateDesc: { color: '#999', fontSize: 16, textAlign: 'center', marginBottom: 30, lineHeight: 22 },
  updateBtn: { backgroundColor: '#E50914', paddingVertical: 15, paddingHorizontal: 30, borderRadius: 5, width: '100%', alignItems: 'center' },
  updateBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16, letterSpacing: 1 },
  episodeBadge: { position: 'absolute', top: 5, left: 5, backgroundColor: '#E50914', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, zIndex: 10 },
  episodeBadgeText: { color: 'white', fontSize: 9, fontWeight: 'bold' },
  sectionLabel: { color: '#E50914', fontSize: 16, fontWeight: 'bold', marginBottom: 5, letterSpacing: 0.5 },
  seasonBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, backgroundColor: '#2a2a2a', marginRight: 10, borderWidth: 1, borderColor: '#444' },
  seasonBtnActive: { backgroundColor: '#E50914', borderColor: '#E50914' },
  seasonBtnText: { color: '#aaa', fontWeight: 'bold', fontSize: 13 },
  episodeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#222' },
  episodeThumb: { width: 100, height: 60, borderRadius: 6, backgroundColor: '#222' },
});
