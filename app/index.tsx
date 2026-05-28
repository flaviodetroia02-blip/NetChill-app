import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, BackHandler, Dimensions, Image, Platform, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View, Modal, Linking, FlatList } from 'react-native';
import { WebView } from 'react-native-webview';

// --- CONFIGURAZIONE ---
const TMDB_API_KEY = "d3667aaae610489566261eb4cff9f348";
const BASE_IMAGE_URL = "https://image.tmdb.org/t/p/w500";
const BACKDROP_URL = "https://image.tmdb.org/t/p/original";
const { width: screenWidth, height: screenHeight } = Dimensions.get('window'); 

// VERSIONE 50 - DOPPIO MOTORE + UI NATIVA SERIE TV + ANTI POPUP ESTREMO
const APP_VERSION_CODE = 50; 

const GITHUB_UPDATE_LINK = "https://raw.githubusercontent.com/flaviodetroia02-blip/NetChill-app/main/update.json";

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
  const [view, setView] = useState('home'); // home | search | serie-detail
  const [mediaType, setMediaType] = useState('movie'); 
  const [selectedGenre, setSelectedGenre] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [targetUrl, setTargetUrl] = useState('');
  const [currentMovie, setCurrentMovie] = useState(null); 

  // --- STATI PER LA SCHERMATA DETTAGLIO SERIE ---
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
      if (heroItems[index]) {
        fetchTrailer(heroItems[index].id, mediaType); 
      }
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

  // ... (buildAdvancedRecommendations, useEffect vari, backHandler, fetchHomeData, handleSearch, startCinematicSplash, checkForUpdates, fetchTrailer, loadInitialConfig, loadUserData, createProfile, deleteProfile, toggleMyList rimangono INVARIATI rispetto alla tua v49) ...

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
      if (view === 'serie-detail') { setView('home'); return true; } // Torna alla home dal dettaglio serie
      return false; 
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [targetUrl, view]);

  useEffect(() => {
    startCinematicSplash();
    fetchHomeData();
    loadInitialConfig();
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


  // --- NUOVA LOGICA: CLICK SULLA CARD ---
  const handleItemPress = async (item, isResume = false) => {
    if (mediaType === 'tv' && !isResume) {
      // Se è una serie TV e NON stiamo riprendendo una visione specifica (es. da continueWatching), apri i dettagli
      await fetchSerieDetails(item.id);
      setActiveSerie(item);
      setView('serie-detail');
    } else {
      // Se è un film, o se stiamo riprendendo una serie TV dal "Continua a guardare", avvia il player
      startPlaying(item, isResume);
    }
  };

  // --- NUOVA FUNZIONE: FETCH DETTAGLI SERIE (STAGIONI/EPISODI) ---
  const fetchSerieDetails = async (id) => {
    setEpisodesLoading(true);
    try {
      // Ottieni dettagli generali (per avere il numero di stagioni)
      const detailsRes = await fetch(`https://api.themoviedb.org/3/tv/${id}?api_key=${TMDB_API_KEY}&language=it-IT`);
      const detailsData = await detailsRes.json();
      
      // Carica gli episodi della prima stagione per default
      let primaStagione = 1;
      if (detailsData.seasons && detailsData.seasons.length > 0) {
        // Ignora "Specials" (di solito stagione 0)
        const s = detailsData.seasons.find(s => s.season_number === 1) ? 1 : detailsData.seasons[0].season_number;
        primaStagione = s;
      }
      
      const episodesRes = await fetch(`https://api.themoviedb.org/3/tv/${id}/season/${primaStagione}?api_key=${TMDB_API_KEY}&language=it-IT`);
      const episodesData = await episodesRes.json();

      setSerieDetails({
        ...detailsData,
        currentEpisodes: episodesData.episodes || []
      });
      setActiveSeason(primaStagione);

    } catch (error) {
      console.error("Errore fetch serie:", error);
    }
    setEpisodesLoading(false);
  };

  // --- NUOVA FUNZIONE: CAMBIO STAGIONE ---
  const changeSeason = async (seasonNum) => {
    setActiveSeason(seasonNum);
    setEpisodesLoading(true);
    try {
      const episodesRes = await fetch(`https://api.themoviedb.org/3/tv/${activeSerie.id}/season/${seasonNum}?api_key=${TMDB_API_KEY}&language=it-IT`);
      const episodesData = await episodesRes.json();
      setSerieDetails(prev => ({
        ...prev,
        currentEpisodes: episodesData.episodes || []
      }));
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
      
      // Se stiamo avviando un episodio specifico dalla schermata dettagli, usiamo quelle info. Altrimenti usiamo quelle salvate.
      const episodeInfoToSave = (epSeason && epNum) ? `S${epSeason} E${epNum}` : (existing ? existing.episodeInfo : null);

      currentHistory = currentHistory.filter(x => x.id !== item.id);
      const newItem = {
        id: item.id, title: item.title || item.name || (activeSerie && (activeSerie.title || activeSerie.name)), poster_path: item.poster_path || (activeSerie && activeSerie.poster_path),
        progress: progressToSave, duration: durationToSave, lastUrl: lastUrlToSave, episodeInfo: episodeInfoToSave,
        genre_ids: item.genre_ids || existing?.genre_ids, media_type: mediaType 
      };
      
      const updatedList = [newItem, ...currentHistory].slice(0, 15); 
      setContinueWatching(updatedList);
      await AsyncStorage.setItem(`@continue_watching_${activeProfile.id}`, JSON.stringify(updatedList));
      setCurrentMovie(newItem);

      playProgressRef.current = progressToSave;

      const titleToSearch = item.title || item.name || (activeSerie && (activeSerie.title || activeSerie.name));
      const cleanTitle = titleToSearch.replace(/[^a-zA-Z0-9 ]/g, " ").trim();
      let searchUrl = '';
      let currentDomain = '';

      if (mediaType === 'movie') {
        currentDomain = 'https://cineblog001.bar';
        searchUrl = `${currentDomain}/index.php?do=search&subaction=search&story=${encodeURIComponent(cleanTitle)}`;
      } else {
        currentDomain = 'https://guardoserie.run';
        // Se abbiamo stagione ed episodio, proviamo a costruire un URL più diretto (opzionale, Guardoserie a volte ha url del tipo /serie-nome-episodio-s01e01)
        // Per ora facciamo la ricerca base per sicurezza, ma puoi affinare questa stringa
        searchUrl = `${currentDomain}/?s=${encodeURIComponent(cleanTitle)}`;
      }
      
      setStreamingDomain(currentDomain);
      const finalUrl = lastUrlToSave ? lastUrlToSave : searchUrl;
      setTargetUrl(finalUrl);

    } catch (e) {}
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
        if (v) {
          v.muted = window.isAppMuted;
          if (v.paused) v.play().catch(e=>{});
        }
      }, 100); 
    })();
    true;
  `;

  // SCRIPT INIETTATO ESTREMO: BLOCCA NUOVE FINESTRE
  const dynamicJS = `
    (function() {
      // 1. NEUTRALIZZA WINDOW.OPEN NATIVAMENTE (Il colpevole principale dei loop)
      window.open = function(url, windowName, windowFeatures) {
         console.log("Tentativo di apertura popup bloccato:", url);
         return null; 
      };

      // 2. SOVRASCRIVI LA CREAZIONE DI ELEMENTI <A> PER EVITARE TARGET="_BLANK"
      const originalCreateElement = document.createElement;
      document.createElement = function(tagName) {
        const el = originalCreateElement.call(document, tagName);
        if (tagName.toLowerCase() === 'a') {
          // Monitoriamo l'aggiunta dell'attributo target
          Object.defineProperty(el, 'target', {
            set: function(val) { if(val !== '_blank') this.setAttribute('target', val); },
            get: function() { return this.getAttribute('target'); }
          });
        }
        return el;
      };

      const host = window.location.hostname;
      const style = document.createElement('style');

      if (host.includes('cineblog') || host.includes('cb01')) {
        style.innerHTML = \`
          header, footer, .sidebar, .ads, .top-header, .head { display: none !important; }
        \`;
        setInterval(() => {
          document.querySelectorAll('img').forEach(img => {
            let src = (img.src || '').toLowerCase();
            if (src.includes('download') || src.includes('4k') || src.includes('banner')) img.style.display = 'none';
          });
        }, 500);

      } else if (host.includes('guardoserie')) {
        style.innerHTML = \`
          header, footer, #sidebar, .widget, .footer, .ads, .social-share { display: none !important; }
          body { background-color: #000 !important; color: #fff !important; }
          .container { padding: 0 !important; margin: 0 auto !important; }
          iframe { width: 100% !important; min-height: 250px !important; }
        \`;
      }
      
      document.documentElement.appendChild(style);

      // 3. EVENT LISTENER GLOBALE PER BLOCCARE TARGET="_BLANK"
      document.addEventListener('click', function(e) {
        let target = e.target.closest('a');
        if (target && target.target === '_blank') {
            e.preventDefault(); // Ferma l'evento originale
            // Se proprio serve, aprilo nella stessa pagina, altrimenti ignora.
            // window.location.href = target.href; 
        }
      }, true);

      // TRACKING DEI MINUTI DEL VIDEO (Invariato)
      window.addEventListener('message', function(e) {
        if (e.data && e.data.type === 'TIME_UPDATE') {
          try { window.ReactNativeWebView.postMessage(JSON.stringify(e.data)); } catch(err){}
        }
      });

      let initialSavedTime = parseFloat("${playProgressRef.current || 0}");
      let hasSeeked = (initialSavedTime < 5); let lastSaved = 0;

      function attachToVideo(v) {
        if (!v || v.dataset.hooked) return;
        v.dataset.hooked = "true"; 
        
        const trySeek = () => {
          if (!hasSeeked && v.readyState >= 1) {
            if (Math.abs(v.currentTime - initialSavedTime) > 5) { v.currentTime = initialSavedTime; } else { hasSeeked = true; }
          }
        };
        v.addEventListener('loadedmetadata', trySeek);
        v.addEventListener('canplay', () => { trySeek(); v.play().catch(e=>{}); });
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
          try { if (frame.contentDocument) frame.contentDocument.querySelectorAll('video').forEach(attachToVideo); } catch(e) {}
        });
      }, 500);
    })();
    true;
  `;

  // --- FILTRAGGIO HISTORY E MYLIST ---
  const filteredHistory = continueWatching.filter(x => (mediaType === 'movie' ? (!x.media_type || x.media_type === 'movie') : x.media_type === 'tv'));
  const filteredMyList = myList.filter(x => (mediaType === 'movie' ? (!x.media_type || x.media_type === 'movie') : x.media_type === 'tv'));

  // --- RENDER SCREEN ---
  
  if (showSplash) { ... } // (Lasciato compatto, usa il tuo codice splash se vuoi o ricopialo sopra)
  if (!activeProfile) { ... } // (Lasciato compatto, usa il tuo codice profilo se vuoi o ricopialo sopra)

  // Ometto per brevità lo splash e la selezione profili qui, SOSTITUISCILI COL TUO CODICE SOPRA. 
  // Inizio direttamente dal render principale dell'app.

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent={true} />
      
      {/* ... (Modal update invariato) ... */}

      {!targetUrl && view !== 'serie-detail' && (
        <View style={styles.floatingHeader}>
          {/* ... (Header invariato) ... */}
        </View>
      )}

      {targetUrl ? (
         // --- PLAYER WEBVIEW ---
        <SafeAreaView style={{flex: 1, backgroundColor: '#000'}}>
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
              setSupportMultipleWindows={false} // CRUCIALE
              
              // --- CONTROLLO RICHIESTE ESTREME ---
              onShouldStartLoadWithRequest={(request) => {
                 // Controlla se l'url che la webview cerca di aprire è lecito
                 const url = request.url;
                 if (url.startsWith('intent://') || url.startsWith('market://')) {
                    // Blocca richieste di apertura di altre app (es. Play Store per scaricare Aliexpress)
                    console.log("Intent bloccato:", url);
                    return false; 
                 }
                 
                 // Permetti i domini di base
                 if (url.includes('cineblog') || url.includes('cb01') || url.includes('guardoserie') || url.includes('google')) {
                     return true;
                 }
                 
                 // Se non è nei domini sicuri, e non è un iframe di player video (potresti dover affinare questa lista), blocca.
                 // console.log("Navigazione sospetta bloccata:", url);
                 // return false; 
                 
                 return true; // <-- Impostato su true per ora per non rompere i player iframe. Se i popup continuano, sblocca le righe sopra.
              }}

              startInLoadingState={true}
              renderLoading={() => (
                <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center', zIndex: 10 }}>
                  <ActivityIndicator size="large" color="#E50914" />
                </View>
              )}
              mixedContentMode="always"
              source={{ uri: targetUrl, headers: { 'Referer': streamingDomain } }}
              userAgent="Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
              sharedCookiesEnabled={true} thirdPartyCookiesEnabled={true} 
              injectedJavaScript={dynamicJS} injectedJavaScriptForMainFrameOnly={false} 
              style={{ flex: 1, backgroundColor: '#000' }} allowsInlineMediaPlayback={true} allowsFullscreenVideo={true} mediaPlaybackRequiresUserAction={false}
              onMessage={async (e) => {
                 // ... (Ricezione eventi tempo invariata) ...
              }}
            />
          </View>
        </SafeAreaView>

      ) : view === 'serie-detail' ? (

        // --- NUOVA VIEW: DETTAGLIO SERIE TV ---
        <SafeAreaView style={{flex: 1, backgroundColor: '#141414'}}>
          <View style={[styles.browserBar, {backgroundColor: 'transparent', position: 'absolute', top: 40, zIndex: 100}]}>
             <TouchableOpacity style={{backgroundColor: 'rgba(0,0,0,0.6)', padding: 10, borderRadius: 20}} onPress={() => setView('home')}>
                <Text style={styles.barLink}>← INDIETRO</Text>
             </TouchableOpacity>
          </View>

          {activeSerie && (
            <ScrollView>
              {/* Header Immagine */}
              <View style={{width: '100%', height: 300}}>
                 <Image source={{ uri: activeSerie.backdrop_path ? BACKDROP_URL + activeSerie.backdrop_path : BASE_IMAGE_URL + activeSerie.poster_path }} style={StyleSheet.absoluteFill} />
                 <View style={{...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)'}} />
                 <View style={{position: 'absolute', bottom: 20, left: 20, paddingRight: 20}}>
                    <Text style={{color: 'white', fontSize: 32, fontWeight: 'bold'}}>{activeSerie.name}</Text>
                    <Text style={{color: '#aaa', marginTop: 10}} numberOfLines={3}>{serieDetails ? serieDetails.overview : ''}</Text>
                 </View>
              </View>

              {/* Selettore Stagioni */}
              {serieDetails && serieDetails.seasons && (
                <View style={{padding: 15}}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {serieDetails.seasons.filter(s => s.season_number > 0).map(s => (
                      <TouchableOpacity 
                        key={s.id} 
                        style={[styles.seasonBtn, activeSeason === s.season_number && styles.seasonBtnActive]}
                        onPress={() => changeSeason(s.season_number)}
                      >
                        <Text style={[styles.seasonBtnText, activeSeason === s.season_number && {color: 'white'}]}>Stagione {s.season_number}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* Lista Episodi */}
              {episodesLoading ? (
                 <ActivityIndicator color="#E50914" style={{marginTop: 50}} />
              ) : (
                 <View style={{paddingHorizontal: 15, paddingBottom: 50}}>
                    {serieDetails && serieDetails.currentEpisodes && serieDetails.currentEpisodes.map(ep => (
                       <TouchableOpacity 
                          key={ep.id} 
                          style={styles.episodeRow}
                          onPress={() => startPlaying(activeSerie, false, activeSeason, ep.episode_number)}
                       >
                          <View style={{width: 40}}><Text style={{color: '#666', fontSize: 18, fontWeight: 'bold'}}>{ep.episode_number}</Text></View>
                          <View style={{flex: 1}}>
                             <Text style={{color: 'white', fontSize: 16}}>{ep.name}</Text>
                             <Text style={{color: '#666', fontSize: 12}}>Voto: {ep.vote_average}</Text>
                          </View>
                          <Text style={{color: '#E50914', fontSize: 24}}>▶</Text>
                       </TouchableOpacity>
                    ))}
                 </View>
              )}
            </ScrollView>
          )}
        </SafeAreaView>

      ) : (

        // --- MAIN BROWSER (Home o Search) ---
        <ScrollView style={{flex: 1}} contentContainerStyle={{ paddingTop: 90 }} showsVerticalScrollIndicator={false} onScroll={handleScroll} scrollEventThrottle={16}>
          {/* ... (TUTTO IL RESTO DELLA HOME/SEARCH RIMANE IDENTICO, MA NEI MOVIECARD PASSA handleItemPress INVECE DI startPlaying) ... */}
           
           {/* Esempio di utilizzo nella Row: */}
           {/* <Row title="..." data={...} onPlay={handleItemPress} isHistory={...} myList={myList} onToggleList={toggleMyList} /> */}
           
           {/* (Ometto il JSX della home per brevità in chat, ricopialo dalla tua v49 ma sostituisci startPlaying con handleItemPress nelle props onPlay dei vari componenti Row/MovieCard) */}

        </ScrollView>
      )}
    </View>
  );
}

// ... (MovieCard, Row rimangono invariati, usa handleItemPress che gli viene passato) ...

const styles = StyleSheet.create({
  // ... (Incolla tutti i tuoi stili attuali qui) ...

  // --- NUOVI STILI PER I DETTAGLI SERIE ---
  seasonBtn: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, backgroundColor: '#333', marginRight: 10 },
  seasonBtnActive: { backgroundColor: '#E50914' },
  seasonBtnText: { color: '#aaa', fontWeight: 'bold' },
  episodeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#222' }
});
