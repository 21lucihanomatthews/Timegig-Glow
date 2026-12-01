import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Search, Plus, Minus, Layers, MapPin, Menu, PlusCircle, ShoppingBag, Ban, Navigation, ArrowLeft, Star, CheckCircle2, LogIn, LogOut, User, MessageCircle, Tag, Briefcase, Edit3, Trash2, Coins, Compass, CornerUpRight, CornerUpLeft, ArrowUp, ChevronDown, ChevronUp, ChevronRight, ChevronLeft, Clock, Milestone, Car, Globe, UserCheck, UserX, Bell, AlertTriangle, Camera, Lock, Settings, Home, Copy, UserPlus, Info, HelpCircle, Sparkles, CreditCard, ShieldCheck, FileCheck2, Maximize2, XCircle, X, Send, Crown, Users, Volume2, VolumeX } from 'lucide-react';
import { signInWithPopup, signInWithRedirect, getRedirectResult, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, onAuthStateChanged, signOut, GoogleAuthProvider, User as FirebaseUser } from 'firebase/auth';
import { collection, addDoc, updateDoc, deleteDoc, doc, getDoc, setDoc, onSnapshot, query, orderBy, where, serverTimestamp, increment } from 'firebase/firestore';
import { db, auth, googleProvider, OperationType, handleFirestoreError } from './firebase';
import { CurrencyInfo, SUPPORTED_CURRENCIES, getDefaultCurrency, detectCurrencyFromCoords, formatWithCurrency } from './currency';
import { generateProfileMarkerHTML, generateSeekerMarkerHTML } from './coinMarker';
import { FaceSelfieModal } from './FaceSelfieModal';
import { FloatingToolsWallpaper } from './FloatingToolsWallpaper';
import { IdDocumentCapture } from './IdDocumentCapture';

interface Suggestion {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

export interface RouteStep {
  instruction: string;
  distance: number;
  modifier?: string;
  type?: string;
}

interface GigCancellation {
  reason: string;
  cancelledBy: 'worker' | 'owner';
  cancelledByUid?: string;
  cancelledByName: string;
  timestamp?: number;
}

interface GigApplicant {
  uid: string;
  displayName: string;
  photoURL?: string;
  email?: string;
  appliedAt: number;
}

interface GigPost {
  id: string;
  title: string;
  workTrade: string;
  description: string;
  experienceNeeded: string;
  locationName: string;
  lat: number;
  lon: number;
  budget: string;
  currency?: string;
  status: 'open' | 'pending' | 'active' | 'completed';
  userId?: string;
  ownerName?: string;
  ownerPhoto?: string;
  rating?: number;
  applicant?: GigApplicant | null;
  acceptedApplicant?: GigApplicant | null;
  acceptedAt?: number;
  declinedApplicantUid?: string | null;
  declinedAt?: number;
  cancellation?: GigCancellation;
  createdAtMs?: number;
}

interface MarketplaceItem {
  id: string;
  title: string;
  price: string;
  currency?: string;
  category: string;
  location: string;
  image: string;
  description: string;
  seller: string;
  sellerPhoto?: string;
  userId?: string;
  createdAtMs?: number;
}

interface SeekerExperience {
  role: string;
  duration: string;
  details: string;
}

interface SeekerReference {
  name: string;
  relationship: string;
  contact: string;
  note: string;
}

interface SeekerProfile {
  uid: string;
  displayName: string;
  faceSelfie?: string;
  photoURL?: string;
  isSeekingWork: boolean;
  seekerTrade: string;
  seekerRate: string;
  seekerBio: string;
  seekerLocationName: string;
  seekerLat: number;
  seekerLon: number;
  seekerUpdatedAt?: number;
  seekerExperiences?: SeekerExperience[];
  seekerReferences?: SeekerReference[];
}

const normalizeSeekerExperiences = (raw: unknown): SeekerExperience[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      role: typeof item.role === 'string' ? item.role.trim().slice(0, 100) : '',
      duration: typeof item.duration === 'string' ? item.duration.trim().slice(0, 60) : '',
      details: typeof item.details === 'string' ? item.details.trim().slice(0, 300) : '',
    }))
    .filter((item) => item.role.length > 0 && item.details.length > 0);
};

const normalizeSeekerReferences = (raw: unknown): SeekerReference[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      name: typeof item.name === 'string' ? item.name.trim().slice(0, 80) : '',
      relationship: typeof item.relationship === 'string' ? item.relationship.trim().slice(0, 80) : '',
      contact: typeof item.contact === 'string' ? item.contact.trim().slice(0, 100) : '',
      note: typeof item.note === 'string' ? item.note.trim().slice(0, 300) : '',
    }))
    .filter((item) => item.name.length > 0 && item.contact.length > 0 && item.note.length > 0);
};

const MARKETPLACE_ITEM_CATEGORIES = [
  'Electronics',
  'Vehicles',
  'Home Goods',
  'Tools',
  'Clothing & Accessories',
  'Sports & Outdoors',
  'Other',
];

const WORK_TRADES = [
  'Construction',
  'Cleaning',
  'Nanny / Babysitting',
  'Truck Rentals & Moving',
  'Handyman',
  'Pet Sitting',
  'Catering & Food Service',
  'Painting & Decorating',
  'Dog Walking',
  'Plant Watering',
  'Grocery Pickup',
  'Package Pickup',
  'Leaf Raking',
  'Coffee Run',
  'Bicycle Tune-up',
  'Furniture Assembly',
  'Snow Shoveling',
  'Carpentry',
  'Plumbing',
  'Electrical',
  'Photography',
  'Tutoring',
];

const TRADE_IMAGES: Record<string, string> = {
  'Cleaning': 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=500&auto=format&fit=crop&q=60',
  'Construction': 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=500&auto=format&fit=crop&q=60',
  'Nanny / Babysitting': 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=500&auto=format&fit=crop&q=60',
  'Truck Rentals & Moving': 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=500&auto=format&fit=crop&q=60',
  'Handyman': 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?w=500&auto=format&fit=crop&q=60',
  'Pet Sitting': 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=500&auto=format&fit=crop&q=60',
  'Dog Walking': 'https://images.unsplash.com/photo-1534361960057-19889db9621e?w=500&auto=format&fit=crop&q=60',
  'Painting & Decorating': 'https://images.unsplash.com/photo-1589939705384-5185137a7f0f?w=500&auto=format&fit=crop&q=60',
  'Catering & Food Service': 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=500&auto=format&fit=crop&q=60',
  'Plant Watering': 'https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?w=500&auto=format&fit=crop&q=60',
  'Grocery Pickup': 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&auto=format&fit=crop&q=60',
  'Furniture Assembly': 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?w=500&auto=format&fit=crop&q=60',
  'Plumbing': 'https://images.unsplash.com/photo-1585704032915-c3400ca199e7?w=500&auto=format&fit=crop&q=60',
  'Electrical': 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=500&auto=format&fit=crop&q=60',
  'Photography': 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=500&auto=format&fit=crop&q=60',
  'Carpentry': 'https://images.unsplash.com/photo-1502005229762-ee1b2b8100f9?w=500&auto=format&fit=crop&q=60',
  'Tutoring': 'https://images.unsplash.com/photo-1577896851231-70ef18881754?w=500&auto=format&fit=crop&q=60',
  'Snow Shoveling': 'https://images.unsplash.com/photo-1517824806704-9040b037703b?w=500&auto=format&fit=crop&q=60',
  'Leaf Raking': 'https://images.unsplash.com/photo-1508873696983-2df5293cb32f?w=500&auto=format&fit=crop&q=60',
  'Coffee Run': 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=500&auto=format&fit=crop&q=60',
  'Bicycle Tune-up': 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=500&auto=format&fit=crop&q=60',
  'Package Pickup': 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=500&auto=format&fit=crop&q=60',
};
const DEFAULT_GIG_IMAGE = 'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=500&auto=format&fit=crop&q=60';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistanceAway(km: number): string {
  if (km < 1) {
    return `${Math.max(10, Math.round(km * 1000))} m`;
  }
  if (km < 10) {
    return `${km.toFixed(1)} km`;
  }
  return `${Math.round(km)} km`;
}

function formatTimeAgo(ts?: number): string {
  if (!ts || ts <= 0) return 'Recent';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

const MAIN_ADMIN_EMAIL = 'timegig2026@gmail.com';
const REFERRAL_TENANT_MAX_TENANTS = 10;
const REFERRAL_TENANT_MAX_USER_SUBS = 100;

const parseReferralCode = (rawCode: string) => {
  const code = (rawCode || '').trim();
  const isMainTenantLink = code === 'main_tenant';
  const isTenantLink = code.startsWith('tenant_') && code.length > 'tenant_'.length;
  const isUserSubLink = code.startsWith('user_') && code.length > 'user_'.length;
  const parentUid = isTenantLink
    ? code.slice('tenant_'.length)
    : isUserSubLink
      ? code.slice('user_'.length)
      : '';
  return {
    code,
    isMainTenantLink,
    isTenantLink,
    isUserSubLink,
    parentUid,
  };
};

const speakVoice = (text: string) => {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.1;
      const voices = window.speechSynthesis.getVoices();
      const femaleVoice = voices.find(v => v.name.includes('Female') || v.name.includes('Zira') || v.name.includes('Google US English') || v.name.includes('Samantha') || v.name.includes('Victoria'));
      if (femaleVoice) {
        utterance.voice = femaleVoice;
      }
      window.speechSynthesis.speak(utterance);
    }
  } catch {
    // Ignore speech synthesis errors in restricted environments
  }
};

let sharedAudioCtx: AudioContext | null = null;
const getSharedAudioContext = (): AudioContext | null => {
  try {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
};

const synthesizeFeatureClickTone = () => {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(940, now + 0.065);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  } catch {
    // Ignore audio synthesis errors
  }
};

const synthesizeNotificationTone = () => {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      const start = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.13, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  } catch {
    // Ignore audio synthesis errors
  }
};

export default function App() {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const searchMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const gigMarkersRef = useRef<{ [id: string]: L.Marker }>({});
  const seekerMarkersRef = useRef<{ [uid: string]: L.Marker }>({});
  const routeLineRef = useRef<L.Polyline | null>(null);
  const routeCasingRef = useRef<L.Polyline | null>(null);
  const hasAnnouncedArrivedRef = useRef<boolean>(false);
  const hasCenteredRef = useRef<boolean>(false);

  const [locationState, setLocationState] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
    loading: boolean;
    error: string | null;
  }>({
    lat: 40.7128,
    lng: -74.006,
    accuracy: 0,
    loading: true,
    error: null,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searching, setSearching] = useState(false);
  const [isSatellite, setIsSatellite] = useState(true);
  const [showSplashScreen, setShowSplashScreen] = useState<boolean>(true);
  const showSplashScreenRef = useRef<boolean>(true);
  const [splashSeconds, setSplashSeconds] = useState<number>(0);
  const [showAppGuide, setShowAppGuide] = useState<boolean>(false);
  const [guideStep, setGuideStep] = useState<number>(0);
  const [guideGreetingMode, setGuideGreetingMode] = useState<'new' | 'help'>('new');
  const [welcomeBackBanner, setWelcomeBackBanner] = useState<{ displayName: string; photoURL?: string | null } | null>(null);
  const [settingsDetailTab, setSettingsDetailTab] = useState<'none' | 'about' | 'help'>('about');
  const pendingWelcomeTypeRef = useRef<'new' | 'returning' | null>(null);
  const pendingWelcomeUserRef = useRef<{ displayName: string; photoURL?: string | null } | null>(null);
  const welcomedSessionUidRef = useRef<string | null>(null);
  const [activeModal, setActiveModal] = useState<string>('none');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('timegig_sound_enabled') !== '0';
    } catch {
      return true;
    }
  });
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const playFeatureClickSound = () => {
    if (soundEnabledRef.current) {
      synthesizeFeatureClickTone();
    }
  };

  const playNotificationSound = () => {
    if (soundEnabledRef.current) {
      synthesizeNotificationTone();
    }
  };

  const gigsInitializedRef = useRef<boolean>(false);
  const knownGigIdsRef = useRef<Set<string>>(new Set());
  const itemsInitializedRef = useRef<boolean>(false);
  const knownItemIdsRef = useRef<Set<string>>(new Set());
  const seekersInitializedRef = useRef<boolean>(false);
  const knownSeekerIdsRef = useRef<Set<string>>(new Set());

  const [tenantReferrals, setTenantReferrals] = useState<Array<{
    id: string;
    name: string;
    email: string;
    phone: string;
    date: string;
    status: 'pending' | 'approved' | 'rejected';
    photoURL?: string;
    isFrozen?: boolean;
    networkTier: string;
    commissionEarned: string;
    location: string;
    tenantId?: string;
    parentTenantUid?: string;
    parentUserSubUid?: string;
    referredViaMainTenant?: boolean;
    isUserSub?: boolean;
    invitedViaUserSub?: boolean;
    countedForParentUid?: string;
    countedPlan?: string;
    chosenPlan?: string;
    idLayoutMode?: string;
    tenantSubExpiresAt?: number;
    userSubExpiresAt?: number;
    createdAtMs?: number;
    applicantUid?: string;
    requestType?: string;
    idFrontImage?: string;
    idBackImage?: string;
  }>>([]);
  const [referralsSearchQuery, setReferralsSearchQuery] = useState<string>('');
  const [referralsTypeFilter, setReferralsTypeFilter] = useState<'all' | 'user_sub' | 'tenants' | 'pending'>('all');
  const [selectedReferralDetail, setSelectedReferralDetail] = useState<{
    id: string;
    name: string;
    email: string;
    phone: string;
    date: string;
    status: 'pending' | 'approved' | 'rejected';
    photoURL?: string;
    isFrozen?: boolean;
    networkTier: string;
    commissionEarned: string;
    location: string;
    tenantId?: string;
    parentTenantUid?: string;
    parentUserSubUid?: string;
    referredViaMainTenant?: boolean;
    isUserSub?: boolean;
    invitedViaUserSub?: boolean;
    countedForParentUid?: string;
    countedPlan?: string;
    chosenPlan?: string;
    idLayoutMode?: string;
    tenantSubExpiresAt?: number;
    userSubExpiresAt?: number;
    createdAtMs?: number;
    applicantUid?: string;
    requestType?: string;
    idFrontImage?: string;
    idBackImage?: string;
  } | null>(null);
  const [myReferredViaMainTenant, setMyReferredViaMainTenant] = useState<boolean>(false);
  const [myParentTenantUid, setMyParentTenantUid] = useState<string>('');
  const [myReferralSourceCode, setMyReferralSourceCode] = useState<string>('');
  const [myInvitedViaUserSub, setMyInvitedViaUserSub] = useState<boolean>(false);
  const [usersReferralMetaById, setUsersReferralMetaById] = useState<Record<string, {
    referredViaMainTenant: boolean;
    referralTenantCount: number;
    referralUserSubCount: number;
    userSubInviteCount: number;
    tenantVerificationStatus: string;
    userSubVerificationStatus: string;
  }>>({});
  const [fullScreenDocViewer, setFullScreenDocViewer] = useState<{ label: string; src: string } | null>(null);
  const [pendingReferralCode, setPendingReferralCode] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const refParam = (params.get('ref') || '').trim();
      const pathMatch = window.location.pathname.match(/\/ref\/([^/]+)/);
      const urlRef = refParam || (pathMatch ? pathMatch[1].trim() : '');
      if (urlRef) {
        localStorage.setItem('timegig_pending_ref_code', urlRef);
        return urlRef;
      }
      return localStorage.getItem('timegig_pending_ref_code') || '';
    } catch {
      return '';
    }
  });

  // Plan Selection, Referral Approval & ID Document Verification State (Single plan: Tenant Sub OR User Sub)
  const [tenantVerificationStatus, setTenantVerificationStatus] = useState<'none' | 'pending' | 'approved' | 'rejected'>('none');
  const [userSubVerificationStatus, setUserSubVerificationStatus] = useState<'none' | 'pending' | 'approved' | 'rejected'>('none');
  const [selectedSubscriptionPlan, setSelectedSubscriptionPlan] = useState<'none' | 'tenant_sub' | 'user_sub'>(() => {
    try {
      const saved = localStorage.getItem('timegig_selected_plan');
      return saved === 'tenant_sub' || saved === 'user_sub' ? saved : 'none';
    } catch {
      return 'none';
    }
  });
  const [referralApprovalStatus, setReferralApprovalStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [tenantIdFrontImage, setTenantIdFrontImage] = useState<string | null>(null);
  const [tenantIdBackImage, setTenantIdBackImage] = useState<string | null>(null);
  const [tenantIdSingleSided, setTenantIdSingleSided] = useState<boolean>(false);
  const [tenantVerifyPhone, setTenantVerifyPhone] = useState<string>('');
  const [tenantVerifyLocation, setTenantVerifyLocation] = useState<string>('');
  const [isSubmittingTenantVerify, setIsSubmittingTenantVerify] = useState<boolean>(false);

  const [userSubIdFrontImage, setUserSubIdFrontImage] = useState<string | null>(null);
  const [userSubIdBackImage, setUserSubIdBackImage] = useState<string | null>(null);
  const [userSubIdSingleSided, setUserSubIdSingleSided] = useState<boolean>(false);
  const [userSubVerifyPhone, setUserSubVerifyPhone] = useState<string>('');
  const [userSubVerifyLocation, setUserSubVerifyLocation] = useState<string>('');
  const [isSubmittingUserSubVerify, setIsSubmittingUserSubVerify] = useState<boolean>(false);

  // Post-Selfie Single-Plan Selection Pop-up (Tenant Sub vs User Sub)
  const [showPlanSelectionModal, setShowPlanSelectionModal] = useState<boolean>(false);
  const [planChoiceStep, setPlanChoiceStep] = useState<'choose' | 'upload_id'>('choose');
  const [planChoiceDraft, setPlanChoiceDraft] = useState<'tenant_sub' | 'user_sub' | null>(null);

  // Manual Email/Password Auth State
  const [manualEmailInput, setManualEmailInput] = useState<string>('');
  const [manualPasswordInput, setManualPasswordInput] = useState<string>('');
  const [manualNameInput, setManualNameInput] = useState<string>('');
  const [isSignUpMode, setIsSignUpMode] = useState<boolean>(false);
  const [isManualSigningIn, setIsManualSigningIn] = useState<boolean>(false);
  const [termsAccepted, setTermsAccepted] = useState<boolean>(false);

  const [planIdSingleSided, setPlanIdSingleSided] = useState<boolean>(false);
  const [planIdFrontImage, setPlanIdFrontImage] = useState<string | null>(null);
  const [planIdBackImage, setPlanIdBackImage] = useState<string | null>(null);
  const [planVerifyPhone, setPlanVerifyPhone] = useState<string>('');
  const [planVerifyLocation, setPlanVerifyLocation] = useState<string>('');
  const [isSubmittingPlanVerify, setIsSubmittingPlanVerify] = useState<boolean>(false);

  // Map Notification Bell State
  const [showMapNotifications, setShowMapNotifications] = useState<boolean>(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'gig' | 'seeker' | 'item'>('all');
  const [lastSeenNotifsAt, setLastSeenNotifsAt] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('timegig_last_seen_notifs_at'));
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  });

  // 30-Day Countdown State for Approved Plans (Tenant Sub & User Sub)
  const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
  const [isUserSubActive, setIsUserSubActive] = useState<boolean>(() => {
    try {
      const exp = Number(localStorage.getItem('timegig_user_sub_expires_at'));
      return localStorage.getItem('timegig_user_sub_active') === '1' && Number.isFinite(exp) && exp > Date.now();
    } catch {
      return false;
    }
  });
  const [userSubExpiresAt, setUserSubExpiresAt] = useState<number | null>(() => {
    try {
      const exp = Number(localStorage.getItem('timegig_user_sub_expires_at'));
      return Number.isFinite(exp) && exp > 0 ? exp : null;
    } catch {
      return null;
    }
  });
  const [tenantSubExpiresAt, setTenantSubExpiresAt] = useState<number | null>(() => {
    try {
      const exp = Number(localStorage.getItem('timegig_tenant_sub_expires_at'));
      return Number.isFinite(exp) && exp > 0 ? exp : null;
    } catch {
      return null;
    }
  });
  const [countdownNow, setCountdownNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const hasUserTimer = Boolean(isUserSubActive && userSubExpiresAt);
    const hasTenantTimer = Boolean(tenantVerificationStatus === 'approved' && tenantSubExpiresAt);
    if (!hasUserTimer && !hasTenantTimer) return;
    setCountdownNow(Date.now());
    const timer = window.setInterval(() => {
      const now = Date.now();
      setCountdownNow(now);
      if (userSubExpiresAt && now >= userSubExpiresAt) {
        setIsUserSubActive(false);
        setUserSubExpiresAt(null);
        try {
          localStorage.removeItem('timegig_user_sub_active');
          localStorage.removeItem('timegig_user_sub_expires_at');
        } catch {}
      }
      if (tenantSubExpiresAt && now >= tenantSubExpiresAt) {
        setTenantSubExpiresAt(null);
        try {
          localStorage.removeItem('timegig_tenant_sub_expires_at');
        } catch {}
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isUserSubActive, userSubExpiresAt, tenantVerificationStatus, tenantSubExpiresAt]);
  const [latestCreatedGig, setLatestCreatedGig] = useState<GigPost | null>(null);
  const [activeGig, setActiveGig] = useState<GigPost | null>(() => {
    try {
      const saved = localStorage.getItem('active_gig_nav');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Keep navigation active and persisted even when user logs out so it plays in the background
  useEffect(() => {
    try {
      if (activeGig) {
        localStorage.setItem('active_gig_nav', JSON.stringify(activeGig));
      } else {
        localStorage.removeItem('active_gig_nav');
      }
    } catch {
      // Ignore storage restriction errors
    }
  }, [activeGig]);

  const [routeSteps, setRouteSteps] = useState<RouteStep[]>([]);
  const [routeDistance, setRouteDistance] = useState<string>('');
  const [routeDuration, setRouteDuration] = useState<string>('');
  const [showRoadDirectionsList, setShowRoadDirectionsList] = useState<boolean>(false);
  const [isArrived, setIsArrived] = useState<boolean>(false);
  const [ratingGigTarget, setRatingGigTarget] = useState<GigPost | null>(null);
  const [editingGigTarget, setEditingGigTarget] = useState<GigPost | null>(null);
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [applyingGigId, setApplyingGigId] = useState<string | null>(null);
  const [gigCategoryFilter, setGigCategoryFilter] = useState<string>('All');
  const [itemCategoryFilter, setItemCategoryFilter] = useState<string>('All');
  const [marketplacePriceFilter, setMarketplacePriceFilter] = useState<string>('All');
  const [allPostsSearchQuery, setAllPostsSearchQuery] = useState<string>('');
  const [marketplaceSearchQuery, setMarketplaceSearchQuery] = useState<string>('');
  const [tenantSearchQuery, setTenantSearchQuery] = useState<string>('');
  const [marketplaceItems, setMarketplaceItems] = useState<MarketplaceItem[]>([]);
  const [selectedMarketItem, setSelectedMarketItem] = useState<MarketplaceItem | null>(null);
  const [selectedMarketGig, setSelectedMarketGig] = useState<GigPost | null>(null);

  // Seekers State (Ready to be Hired)
  const [seekers, setSeekers] = useState<SeekerProfile[]>([]);
  const [seekersSearchQuery, setSeekersSearchQuery] = useState<string>('');
  const [seekerTradeFilter, setSeekerTradeFilter] = useState<string>('All');
  const [seekerMaxDistanceKm, setSeekerMaxDistanceKm] = useState<number | null>(10);
  const [isSeekingWork, setIsSeekingWork] = useState<boolean>(false);
  const isSeekingWorkRef = useRef<boolean>(false);
  const [seekerTrade, setSeekerTrade] = useState<string>('Handyman');
  const [seekerRate, setSeekerRate] = useState<string>('');
  const [seekerBio, setSeekerBio] = useState<string>('');
  const [seekerLocationName, setSeekerLocationName] = useState<string>('');
  const [seekerExperiences, setSeekerExperiences] = useState<SeekerExperience[]>([
    { role: '', duration: '', details: '' },
  ]);
  const [seekerReferences, setSeekerReferences] = useState<SeekerReference[]>([
    { name: '', relationship: '', contact: '', note: '' },
  ]);
  const [seekerFormError, setSeekerFormError] = useState<string | null>(null);
  const [isUpdatingSeekerStatus, setIsUpdatingSeekerStatus] = useState<boolean>(false);
  const [showSeekerEditor, setShowSeekerEditor] = useState<boolean>(false);
  const showSeekerEditorRef = useRef<boolean>(false);
  const [hideSeekerBoard, setHideSeekerBoard] = useState<boolean>(false);
  const [seekerLocationSuggestions, setSeekerLocationSuggestions] = useState<Suggestion[]>([]);
  const [showSeekerLocationSuggestions, setShowSeekerLocationSuggestions] = useState<boolean>(false);
  const [seekerCustomCoords, setSeekerCustomCoords] = useState<{ lat: number; lon: number } | null>(null);
  const seekerCustomCoordsRef = useRef<{ lat: number; lon: number } | null>(null);
  const [hiringSeekerTarget, setHiringSeekerTarget] = useState<SeekerProfile | null>(null);
  const [selectedMapSeeker, setSelectedMapSeeker] = useState<(SeekerProfile & { distKm: number }) | null>(null);
  const [seekerBoardHireMsg, setSeekerBoardHireMsg] = useState<string>('');
  const [isSendingBoardHire, setIsSendingBoardHire] = useState<boolean>(false);
  const [hireMessage, setHireMessage] = useState<string>('');
  const [isSendingHire, setIsSendingHire] = useState<boolean>(false);
  const [receivedHireNotice, setReceivedHireNotice] = useState<{
    fromName: string;
    fromPhoto?: string;
    message: string;
    requestedAt: number;
  } | null>(null);
  const lastAcknowledgedHireRef = useRef<number>(Date.now());
  const lastSeekerCoordsPushRef = useRef<{ lat: number; lng: number; at: number } | null>(null);

  // User Country Currency State
  const [userCurrency, setUserCurrency] = useState<CurrencyInfo>(() => getDefaultCurrency());
  const hasDetectedCountryCurrencyRef = useRef<boolean>(false);

  const handleSelectCurrency = (code: string) => {
    const found = SUPPORTED_CURRENCIES.find(c => c.code === code);
    if (found) {
      setUserCurrency(found);
      try {
        localStorage.setItem('user_preferred_currency', found.code);
      } catch {}
    }
  };

  // In-app Toast Notification (replaces browser alert/confirm which are blocked in iframes)
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'info') => {
    setToastMessage({ text, type });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // 5-second TimeGiG splash screen with blurred map background,
  // then direct user to capture face selfie (if needed) or welcome them / start guide
  useEffect(() => {
    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);
      if (elapsedSeconds >= 5) {
        clearInterval(interval);
        setSplashSeconds(5);
        setShowSplashScreen(false);
        showSplashScreenRef.current = false;

        if (!userFaceSelfieRef.current) {
          setShowSelfieModal(true);
          setIsNewUserSelfiePrompt(true);
          showToast('Welcome to TimeGiG! Please capture your face selfie.', 'info');
        } else if (pendingWelcomeTypeRef.current === 'new') {
          pendingWelcomeTypeRef.current = null;
          setGuideGreetingMode('new');
          setGuideStep(0);
          setShowAppGuide(true);
        } else if (pendingWelcomeTypeRef.current === 'returning' && pendingWelcomeUserRef.current) {
          const welcomeUser = pendingWelcomeUserRef.current;
          pendingWelcomeTypeRef.current = null;
          setWelcomeBackBanner(welcomeUser);
          showToast(`Welcome back to TimeGiG, ${welcomeUser.displayName}!`, 'success');
        }
      } else {
        setSplashSeconds(elapsedSeconds);
      }
    }, 150);

    return () => clearInterval(interval);
  }, []);

  // Centered Applicant Pop-up (shown to gig owner when someone applies)
  const [pendingApplicantModalGig, setPendingApplicantModalGig] = useState<GigPost | null>(null);
  const dismissedApplicantTimestampsRef = useRef<{ [gigId: string]: number }>({});
  const startedAcceptedNavRef = useRef<{ [gigId: string]: number }>({});
  const notifiedDeclinedAtRef = useRef<number>(Date.now());

  // Pending Application tracking for Applicant waiting for Owner to accept
  const [pendingAppliedGigId, setPendingAppliedGigId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('pending_applied_gig_id');
    } catch {
      return null;
    }
  });
  useEffect(() => {
    try {
      if (pendingAppliedGigId) {
        localStorage.setItem('pending_applied_gig_id', pendingAppliedGigId);
      } else {
        localStorage.removeItem('pending_applied_gig_id');
      }
    } catch {
      // Ignore storage restriction errors
    }
  }, [pendingAppliedGigId]);

  // Delete Gig Confirmation Modal State
  const [deletingGigTarget, setDeletingGigTarget] = useState<GigPost | null>(null);
  const [isDeletingGig, setIsDeletingGig] = useState<boolean>(false);

  // Cancellation State (Worker & Owner mutual cancellation with reason)
  const [cancellingGigTarget, setCancellingGigTarget] = useState<{
    gig: GigPost;
    role: 'worker' | 'owner';
  } | null>(null);
  const [cancelReasonText, setCancelReasonText] = useState<string>('');
  const [isSubmittingCancel, setIsSubmittingCancel] = useState<boolean>(false);
  const [receivedCancellationNotice, setReceivedCancellationNotice] = useState<{
    gigTitle: string;
    reason: string;
    from: string;
    role: 'worker' | 'owner';
  } | null>(null);
  const lastAcknowledgedCancelTimestampRef = useRef<number>(Date.now());

  // Auth State & Role / Referral Status Derivation
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const isMainAdmin = Boolean(
    currentUser &&
      currentUser.email?.toLowerCase() === MAIN_ADMIN_EMAIL
  );
  const isTenantSubApproved = Boolean(
    currentUser && !isMainAdmin && tenantVerificationStatus === 'approved'
  );
  const isUserSubApproved = Boolean(
    currentUser &&
      !isMainAdmin &&
      userSubVerificationStatus === 'approved' &&
      (!userSubExpiresAt || userSubExpiresAt > countdownNow)
  );
  const shouldHideTenantSubIcon = Boolean(!isMainAdmin && isUserSubApproved);
  const shouldHideUserSubIcon = Boolean(!isMainAdmin && isTenantSubApproved);
  const isTenantUser = Boolean(
    currentUser &&
      (isMainAdmin || tenantVerificationStatus === 'approved')
  );
  const myReferralRecords = currentUser
    ? tenantReferrals.filter(
        (r) =>
          r.applicantUid === currentUser.uid ||
          (currentUser.email && r.email.toLowerCase() === currentUser.email.toLowerCase())
      )
    : [];
  const isAccountFrozen = !isMainAdmin && myReferralRecords.some((r) => r.isFrozen);
  const isUserApprovedToApply =
    isMainAdmin ||
    isTenantUser ||
    isUserSubApproved ||
    (!isAccountFrozen &&
      (referralApprovalStatus === 'approved' || myReferralRecords.some((r) => r.status === 'approved')));
  const isReferralInactive = Boolean(currentUser && !isUserApprovedToApply);
  const isCurrentUserViaMainTenant = Boolean(
    !isMainAdmin && (myReferredViaMainTenant || myReferralRecords.some((r) => r.referredViaMainTenant))
  );

  const effectiveSourceRefCode = (
    pendingReferralCode ||
    myReferralSourceCode ||
    myReferralRecords[0]?.tenantId ||
    ''
  ).trim();
  const parsedEffectiveSource = parseReferralCode(effectiveSourceRefCode);
  const effectiveParentUid = (
    (parsedEffectiveSource.parentUid && parsedEffectiveSource.parentUid !== currentUser?.uid
      ? parsedEffectiveSource.parentUid
      : '') ||
    (myParentTenantUid && myParentTenantUid !== currentUser?.uid ? myParentTenantUid : '') ||
    (myReferralRecords[0]?.parentTenantUid && myReferralRecords[0]?.parentTenantUid !== currentUser?.uid
      ? myReferralRecords[0]?.parentTenantUid
      : '')
  );
  const isEffectiveInvitedViaUserSub = Boolean(
    parsedEffectiveSource.isUserSubLink ||
    myInvitedViaUserSub ||
    myReferralRecords.some((r) => r.invitedViaUserSub)
  );
  const parentUserMeta = effectiveParentUid ? usersReferralMetaById[effectiveParentUid] : undefined;
  const isParentCappedReferralTenant = Boolean(
    !isMainAdmin &&
    effectiveParentUid &&
    !isEffectiveInvitedViaUserSub &&
    parentUserMeta?.referredViaMainTenant &&
    parentUserMeta?.tenantVerificationStatus === 'approved'
  );
  const parentTenantSignupsUsed = parentUserMeta?.referralTenantCount || 0;
  const parentUserSubSignupsUsed = parentUserMeta?.referralUserSubCount || 0;
  const alreadyHoldsTenantSlotForParent = Boolean(
    effectiveParentUid &&
    myReferralRecords.some(
      (r) =>
        r.countedForParentUid === effectiveParentUid &&
        r.countedPlan === 'tenant_sub' &&
        r.status !== 'rejected'
    )
  );
  const alreadyHoldsUserSubSlotForParent = Boolean(
    effectiveParentUid &&
    myReferralRecords.some(
      (r) =>
        r.countedForParentUid === effectiveParentUid &&
        r.countedPlan === 'user_sub' &&
        r.status !== 'rejected'
    )
  );
  const isParentTenantCapReached = Boolean(
    isParentCappedReferralTenant &&
    !alreadyHoldsTenantSlotForParent &&
    parentTenantSignupsUsed >= REFERRAL_TENANT_MAX_TENANTS
  );
  const isParentUserSubCapReached = Boolean(
    isParentCappedReferralTenant &&
    !alreadyHoldsUserSubSlotForParent &&
    parentUserSubSignupsUsed >= REFERRAL_TENANT_MAX_USER_SUBS
  );

  // Keep referral tenant's non-rejected Tenant Sub & User Sub counts synced on users/{uid}
  useEffect(() => {
    if (!currentUser || !isTenantSubApproved || isMainAdmin) return;
    const directChildren = tenantReferrals.filter(
      (r) =>
        r.id !== `referral_${currentUser.uid}` &&
        r.applicantUid !== currentUser.uid &&
        (r.parentTenantUid === currentUser.uid || r.tenantId === `tenant_${currentUser.uid}`)
    );
    const liveTenantCount = directChildren.filter(
      (r) => r.status !== 'rejected' && isReferralTenantSub(r)
    ).length;
    const liveUserSubCount = directChildren.filter(
      (r) => r.status !== 'rejected' && isReferralUserSub(r)
    ).length;
    const existingMeta = usersReferralMetaById[currentUser.uid];
    if (
      existingMeta &&
      existingMeta.referralTenantCount === liveTenantCount &&
      existingMeta.referralUserSubCount === liveUserSubCount
    ) {
      return;
    }
    const cappedTenant = isCurrentUserViaMainTenant
      ? Math.min(REFERRAL_TENANT_MAX_TENANTS, liveTenantCount)
      : liveTenantCount;
    const cappedUserSub = isCurrentUserViaMainTenant
      ? Math.min(REFERRAL_TENANT_MAX_USER_SUBS, liveUserSubCount)
      : liveUserSubCount;
    updateDoc(doc(db, 'users', currentUser.uid), {
      referralTenantCount: cappedTenant,
      referralUserSubCount: cappedUserSub,
    }).catch(() => {});
  }, [currentUser?.uid, isTenantSubApproved, isMainAdmin, tenantReferrals, usersReferralMetaById, isCurrentUserViaMainTenant]);

  // Face Selfie State (used as user's live location marker on the map, updatable once per month)
  const SELFIE_UPDATE_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
  const [userFaceSelfie, setUserFaceSelfie] = useState<string | null>(() => {
    try {
      return localStorage.getItem('user_face_selfie');
    } catch {
      return null;
    }
  });
  const [selfieCapturedAt, setSelfieCapturedAt] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem('user_face_selfie_captured_at');
      const parsed = raw ? Number(raw) : NaN;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    } catch {
      return null;
    }
  });
  const userFaceSelfieRef = useRef<string | null>(userFaceSelfie);
  const [showSelfieModal, setShowSelfieModal] = useState<boolean>(false);
  const [isNewUserSelfiePrompt, setIsNewUserSelfiePrompt] = useState<boolean>(false);
  const selfiePromptDismissedRef = useRef<boolean>(false);

  const nextSelfieUpdateAt = userFaceSelfie && selfieCapturedAt ? selfieCapturedAt + SELFIE_UPDATE_COOLDOWN_MS : null;
  const isSelfieUpdateLocked = Boolean(nextSelfieUpdateAt && Date.now() < nextSelfieUpdateAt);

  const buildUserLocationIcon = (faceSelfie: string | null, seeking: boolean = false) => {
    if (faceSelfie && seeking) {
      const safeSrc = escapeHtml(faceSelfie);
      return L.divIcon({
        className: 'custom-user-location-marker',
        html: `
          <div class="relative flex items-center justify-center w-16 h-16">
            <span class="absolute -inset-2 rounded-full bg-cyan-400/50 blur-md animate-pulse pointer-events-none"></span>
            <span class="absolute inline-flex h-16 w-16 rounded-full bg-cyan-300/45 animate-ping pointer-events-none"></span>
            <div class="relative w-13 h-13 rounded-full p-[3px] bg-gradient-to-tr from-cyan-400 via-sky-300 to-teal-400 shadow-[0_0_24px_rgba(34,211,238,0.95),0_0_44px_rgba(14,165,233,0.75)] ring-2 ring-white">
              <div class="w-full h-full rounded-full overflow-hidden bg-slate-900 border border-white">
                <img src="${safeSrc}" alt="Your Location" class="w-full h-full object-cover" />
              </div>
            </div>
            <span class="absolute -bottom-1.5 px-2 py-[1px] rounded-full bg-cyan-500 text-white text-[8px] font-black tracking-wider uppercase border border-white shadow-[0_0_10px_rgba(34,211,238,0.9)] whitespace-nowrap">READY TO HIRE</span>
          </div>
        `,
        iconSize: [64, 64],
        iconAnchor: [32, 32],
      });
    }

    if (faceSelfie) {
      const safeSrc = escapeHtml(faceSelfie);
      return L.divIcon({
        className: 'custom-user-location-marker',
        html: `
          <div class="relative flex items-center justify-center w-14 h-14">
            <span class="absolute inline-flex h-14 w-14 rounded-full bg-blue-400/50 animate-ping pointer-events-none"></span>
            <div class="relative w-12 h-12 rounded-full p-[2.5px] bg-gradient-to-tr from-blue-600 via-cyan-400 to-blue-600 shadow-[0_0_18px_rgba(37,99,235,0.85)] ring-2 ring-white">
              <div class="w-full h-full rounded-full overflow-hidden bg-slate-200">
                <img src="${safeSrc}" alt="Your Location" class="w-full h-full object-cover" />
              </div>
            </div>
            <span class="absolute -bottom-1 px-1.5 py-[1px] rounded-full bg-blue-600 text-white text-[8px] font-black tracking-wider uppercase border border-white shadow-sm">YOU</span>
          </div>
        `,
        iconSize: [56, 56],
        iconAnchor: [28, 28],
      });
    }

    if (seeking) {
      return L.divIcon({
        className: 'custom-user-location-marker',
        html: `
          <div class="relative flex items-center justify-center w-10 h-10">
            <span class="absolute -inset-2 rounded-full bg-cyan-400/50 blur-sm animate-pulse pointer-events-none"></span>
            <span class="absolute inline-flex h-9 w-9 rounded-full bg-cyan-300 opacity-75 animate-ping"></span>
            <span class="relative inline-flex rounded-full h-4.5 w-4.5 bg-cyan-500 border-2 border-white shadow-[0_0_16px_rgba(34,211,238,0.95)]"></span>
            <span class="absolute -bottom-2 px-1.5 py-[1px] rounded-full bg-cyan-600 text-white text-[7px] font-black tracking-wider uppercase border border-white whitespace-nowrap">HIRE ME</span>
          </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      });
    }

    return L.divIcon({
      className: 'custom-user-location-marker',
      html: `
        <div class="relative flex items-center justify-center w-6 h-6">
          <span class="absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75 animate-ping"></span>
          <span class="relative inline-flex rounded-full h-3.5 w-3.5 bg-blue-600 border-2 border-white shadow-md"></span>
        </div>
      `,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
  };

  // Gig Form State
  const [gigTitle, setGigTitle] = useState('');
  const [gigTrade, setGigTrade] = useState('Construction');
  const [gigDesc, setGigDesc] = useState('');
  const [gigExp, setGigExp] = useState('Intermediate');
  const [gigLocationText, setGigLocationText] = useState('');
  const [gigLat, setGigLat] = useState<number>(40.715);
  const [gigLon, setGigLon] = useState<number>(-74.002);
  const [gigBudget, setGigBudget] = useState('');
  const [gigLocationSuggestions, setGigLocationSuggestions] = useState<Suggestion[]>([]);
  const [showGigSuggestions, setShowGigSuggestions] = useState(false);

  // Sell Item Form State
  const [sellTitle, setSellTitle] = useState('');
  const [sellCategory, setSellCategory] = useState('Electronics');
  const [sellPrice, setSellPrice] = useState('');
  const [sellLocation, setSellLocation] = useState('');
  const [sellDesc, setSellDesc] = useState('');
  const [sellImage, setSellImage] = useState('');
  const [isSellingItem, setIsSellingItem] = useState(false);
  const [isDeletingMarketItem, setIsDeletingMarketItem] = useState(false);

  // Gigs State & Owner Profiles Lookup from Firestore
  const [gigs, setGigs] = useState<GigPost[]>([]);
  const [usersById, setUsersById] = useState<Record<string, { displayName?: string; photoURL?: string }>>({});

  useEffect(() => {
    showSeekerEditorRef.current = showSeekerEditor;
  }, [showSeekerEditor]);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        const map: Record<string, { displayName?: string; photoURL?: string }> = {};
        const referralMetaMap: Record<string, {
          referredViaMainTenant: boolean;
          referralTenantCount: number;
          referralUserSubCount: number;
          userSubInviteCount: number;
          tenantVerificationStatus: string;
          userSubVerificationStatus: string;
        }> = {};
        const seekerList: SeekerProfile[] = [];
        const activeUid = auth.currentUser?.uid;

        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          map[docSnap.id] = {
            displayName: data.displayName || undefined,
            photoURL: data.faceSelfie || data.photoURL || undefined,
          };
          referralMetaMap[docSnap.id] = {
            referredViaMainTenant: Boolean(data.referredViaMainTenant),
            referralTenantCount: typeof data.referralTenantCount === 'number' ? data.referralTenantCount : 0,
            referralUserSubCount: typeof data.referralUserSubCount === 'number' ? data.referralUserSubCount : 0,
            userSubInviteCount: typeof data.userSubInviteCount === 'number' ? data.userSubInviteCount : 0,
            tenantVerificationStatus: typeof data.tenantVerificationStatus === 'string' ? data.tenantVerificationStatus : 'none',
            userSubVerificationStatus: typeof data.userSubVerificationStatus === 'string' ? data.userSubVerificationStatus : 'none',
          };

          if (
            data.isSeekingWork === true &&
            typeof data.seekerLat === 'number' &&
            typeof data.seekerLon === 'number'
          ) {
            seekerList.push({
              uid: docSnap.id,
              displayName: data.displayName || 'Seeker',
              faceSelfie: data.faceSelfie || undefined,
              photoURL: data.photoURL || undefined,
              isSeekingWork: true,
              seekerTrade: data.seekerTrade || 'General Help',
              seekerRate: data.seekerRate || '',
              seekerBio: data.seekerBio || '',
              seekerLocationName: data.seekerLocationName || 'Local Area',
              seekerLat: data.seekerLat,
              seekerLon: data.seekerLon,
              seekerUpdatedAt: typeof data.seekerUpdatedAt === 'number' ? data.seekerUpdatedAt : undefined,
              seekerExperiences: normalizeSeekerExperiences(data.seekerExperiences),
              seekerReferences: normalizeSeekerReferences(data.seekerReferences),
            });
          }

          if (activeUid && docSnap.id === activeUid) {
            if (typeof data.referredViaMainTenant === 'boolean') {
              setMyReferredViaMainTenant(data.referredViaMainTenant);
            }
            if (typeof data.parentTenantUid === 'string') {
              setMyParentTenantUid(data.parentTenantUid);
            }
            if (typeof data.referralSourceCode === 'string') {
              setMyReferralSourceCode(data.referralSourceCode);
            }
            if (typeof data.invitedViaUserSub === 'boolean') {
              setMyInvitedViaUserSub(data.invitedViaUserSub);
            }
            setIsSeekingWork(Boolean(data.isSeekingWork));
            if (
              data.tenantVerificationStatus === 'pending' ||
              data.tenantVerificationStatus === 'approved' ||
              data.tenantVerificationStatus === 'rejected' ||
              data.tenantVerificationStatus === 'none'
            ) {
              setTenantVerificationStatus(data.tenantVerificationStatus);
            }
            if (
              data.userSubVerificationStatus === 'pending' ||
              data.userSubVerificationStatus === 'approved' ||
              data.userSubVerificationStatus === 'rejected' ||
              data.userSubVerificationStatus === 'none'
            ) {
              setUserSubVerificationStatus(data.userSubVerificationStatus);
            }
            if (
              data.selectedSubscriptionPlan === 'tenant_sub' ||
              data.selectedSubscriptionPlan === 'user_sub' ||
              data.selectedSubscriptionPlan === 'none'
            ) {
              setSelectedSubscriptionPlan(data.selectedSubscriptionPlan);
              try {
                if (data.selectedSubscriptionPlan === 'none') {
                  localStorage.removeItem('timegig_selected_plan');
                } else {
                  localStorage.setItem('timegig_selected_plan', data.selectedSubscriptionPlan);
                }
              } catch {}
            }
            if (
              data.referralApprovalStatus === 'approved' ||
              data.referralApprovalStatus === 'rejected' ||
              data.referralApprovalStatus === 'pending'
            ) {
              setReferralApprovalStatus(data.referralApprovalStatus);
            }
            if (typeof data.tenantSubExpiresAt === 'number' && data.tenantSubExpiresAt > Date.now()) {
              setTenantSubExpiresAt(data.tenantSubExpiresAt);
              try {
                localStorage.setItem('timegig_tenant_sub_expires_at', String(data.tenantSubExpiresAt));
              } catch {}
            } else if (data.tenantSubExpiresAt === null) {
              setTenantSubExpiresAt(null);
              try {
                localStorage.removeItem('timegig_tenant_sub_expires_at');
              } catch {}
            }
            if (
              data.userSubVerificationStatus === 'approved' &&
              typeof data.userSubExpiresAt === 'number' &&
              data.userSubExpiresAt > Date.now()
            ) {
              setIsUserSubActive(true);
              setUserSubExpiresAt(data.userSubExpiresAt);
              try {
                localStorage.setItem('timegig_user_sub_active', '1');
                localStorage.setItem('timegig_user_sub_expires_at', String(data.userSubExpiresAt));
              } catch {}
            } else if (data.accountMode === 'standard' || data.userSubVerificationStatus !== 'approved') {
              setIsUserSubActive(false);
              setUserSubExpiresAt(null);
              try {
                localStorage.removeItem('timegig_user_sub_active');
                localStorage.removeItem('timegig_user_sub_expires_at');
              } catch {}
            }
            if (!showSeekerEditorRef.current) {
              if (typeof data.seekerTrade === 'string' && data.seekerTrade) setSeekerTrade(data.seekerTrade);
              if (typeof data.seekerRate === 'string') setSeekerRate(data.seekerRate);
              if (typeof data.seekerBio === 'string') setSeekerBio(data.seekerBio);
              if (typeof data.seekerLocationName === 'string') setSeekerLocationName(data.seekerLocationName);
              const loadedExperiences = normalizeSeekerExperiences(data.seekerExperiences);
              setSeekerExperiences(
                loadedExperiences.length > 0 ? loadedExperiences : [{ role: '', duration: '', details: '' }]
              );
              const loadedReferences = normalizeSeekerReferences(data.seekerReferences);
              setSeekerReferences(
                loadedReferences.length > 0 ? loadedReferences : [{ name: '', relationship: '', contact: '', note: '' }]
              );
            }

            if (
              data.hireRequest &&
              typeof data.hireRequest.requestedAt === 'number' &&
              data.hireRequest.requestedAt > lastAcknowledgedHireRef.current
            ) {
              lastAcknowledgedHireRef.current = data.hireRequest.requestedAt;
              setReceivedHireNotice({
                fromName: data.hireRequest.fromName || 'Someone nearby',
                fromPhoto: data.hireRequest.fromPhoto || undefined,
                message: data.hireRequest.message || 'I would like to hire you for a job!',
                requestedAt: data.hireRequest.requestedAt,
              });
              speakVoice('You have a new hire request');
              playNotificationSound();
            }
          }
        });

        seekerList.sort((a, b) => (b.seekerUpdatedAt || 0) - (a.seekerUpdatedAt || 0));
        if (!seekersInitializedRef.current) {
          knownSeekerIdsRef.current = new Set(seekerList.map((s) => s.uid));
          seekersInitializedRef.current = true;
        } else {
          let hasNewSeeker = false;
          seekerList.forEach((s) => {
            if (!knownSeekerIdsRef.current.has(s.uid)) {
              hasNewSeeker = true;
            }
          });
          knownSeekerIdsRef.current = new Set(seekerList.map((s) => s.uid));
          if (hasNewSeeker) {
            playNotificationSound();
          }
        }
        setUsersById(map);
        setUsersReferralMetaById(referralMetaMap);
        setSeekers(seekerList);
      },
      () => {
        // Ignore non-critical user profile listener errors
      }
    );
    return () => unsubscribe();
  }, []);

  // Initialize Auth Listener & sync user profile, welcome back / new registration guide, & face selfie
  useEffect(() => {
    let isRedirectMounted = true;
    getRedirectResult(auth)
      .then((cred) => {
        if (!isRedirectMounted) return;
        if (cred?.user) {
          setAuthError(null);
          setActiveModal('none');
          showToast('Signed in with Google successfully!', 'success');
        }
      })
      .catch((err: any) => {
        if (!isRedirectMounted) return;
        console.error('Firebase Google redirect error:', err);
        const code = err?.code ? `[${err.code}] ` : '';
        const msg = `${code}${err?.message || 'Authentication redirect failed.'}`;
        setAuthError(msg);
        showToast(msg, 'error');
      });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        setAuthError(null);
        const userRef = doc(db, 'users', user.uid);
        let isNewRegistration = false;
        let resolvedSelfie: string | null = null;
        let needsSelfiePrompt = false;
        let hasCompletedGuide = true;

        try {
          const snap = await getDoc(userRef);
          const remoteData = snap.exists() ? snap.data() : undefined;
          isNewRegistration =
            !snap.exists() ||
            (!remoteData?.registeredAt && !remoteData?.uid && !remoteData?.faceSelfie);
          hasCompletedGuide = Boolean(remoteData?.hasCompletedGuide);

          const isMainAdminAccount =
            user.email?.toLowerCase() === MAIN_ADMIN_EMAIL;

          if (isMainAdminAccount) {
            setTenantVerificationStatus('approved');
            setUserSubVerificationStatus('none');
            setSelectedSubscriptionPlan('tenant_sub');
            setReferralApprovalStatus('approved');
          } else {
            if (
              remoteData?.tenantVerificationStatus === 'pending' ||
              remoteData?.tenantVerificationStatus === 'approved' ||
              remoteData?.tenantVerificationStatus === 'rejected'
            ) {
              setTenantVerificationStatus(remoteData.tenantVerificationStatus);
            } else {
              setTenantVerificationStatus('none');
            }

            if (
              remoteData?.userSubVerificationStatus === 'pending' ||
              remoteData?.userSubVerificationStatus === 'approved' ||
              remoteData?.userSubVerificationStatus === 'rejected'
            ) {
              setUserSubVerificationStatus(remoteData.userSubVerificationStatus);
            } else {
              setUserSubVerificationStatus('none');
            }

            if (
              remoteData?.selectedSubscriptionPlan === 'tenant_sub' ||
              remoteData?.selectedSubscriptionPlan === 'user_sub'
            ) {
              setSelectedSubscriptionPlan(remoteData.selectedSubscriptionPlan);
              try {
                localStorage.setItem('timegig_selected_plan', remoteData.selectedSubscriptionPlan);
              } catch {}
            } else if (remoteData?.tenantVerificationStatus === 'approved' || remoteData?.tenantVerificationStatus === 'pending') {
              setSelectedSubscriptionPlan('tenant_sub');
            } else {
              setSelectedSubscriptionPlan('none');
            }

            if (
              remoteData?.referralApprovalStatus === 'approved' ||
              remoteData?.referralApprovalStatus === 'rejected' ||
              remoteData?.referralApprovalStatus === 'pending'
            ) {
              setReferralApprovalStatus(remoteData.referralApprovalStatus);
            } else if (
              remoteData?.tenantVerificationStatus === 'approved' ||
              remoteData?.userSubVerificationStatus === 'approved'
            ) {
              setReferralApprovalStatus('approved');
            } else {
              setReferralApprovalStatus('pending');
            }
          }

          if (typeof remoteData?.tenantSubExpiresAt === 'number' && remoteData.tenantSubExpiresAt > Date.now()) {
            setTenantSubExpiresAt(remoteData.tenantSubExpiresAt);
            try {
              localStorage.setItem('timegig_tenant_sub_expires_at', String(remoteData.tenantSubExpiresAt));
            } catch {}
          } else {
            setTenantSubExpiresAt(null);
          }

          if (
            remoteData?.userSubVerificationStatus === 'approved' &&
            typeof remoteData?.userSubExpiresAt === 'number' &&
            remoteData.userSubExpiresAt > Date.now()
          ) {
            setIsUserSubActive(true);
            setUserSubExpiresAt(remoteData.userSubExpiresAt);
            try {
              localStorage.setItem('timegig_user_sub_active', '1');
              localStorage.setItem('timegig_user_sub_expires_at', String(remoteData.userSubExpiresAt));
            } catch {}
          } else {
            setIsUserSubActive(false);
            setUserSubExpiresAt(null);
            try {
              localStorage.removeItem('timegig_user_sub_active');
              localStorage.removeItem('timegig_user_sub_expires_at');
            } catch {}
          }

          // Sync profile while preserving registration vs returning status
          setDoc(
            userRef,
            {
              uid: user.uid,
              email: user.email || '',
              displayName: user.displayName || 'User',
              photoURL: user.photoURL || '',
              lastSeenAt: Date.now(),
              ...(!isMainAdminAccount && !remoteData?.referralApprovalStatus
                ? { referralApprovalStatus: 'pending' }
                : {}),
              ...(isNewRegistration ? { registeredAt: Date.now(), hasCompletedGuide: false } : {}),
            },
            { merge: true }
          ).catch(() => {
            // Non-blocking user profile sync
          });

          // Track referral attribution (?ref=main_tenant, ?ref=tenant_<uid>, or ?ref=user_<uid>) for non-admin users
          if (!isMainAdminAccount) {
            let capturedRefCode = pendingReferralCode || '';
            try {
              const params = new URLSearchParams(window.location.search);
              const refParam = (params.get('ref') || '').trim();
              const pathMatch = window.location.pathname.match(/\/ref\/([^/]+)/);
              const urlRef = refParam || (pathMatch ? pathMatch[1].trim() : '');
              capturedRefCode = urlRef || capturedRefCode || localStorage.getItem('timegig_pending_ref_code') || '';
            } catch {}

            const parsedRef = parseReferralCode(capturedRefCode);
            const normalizedRef = parsedRef.code;
            const safeParsedParentUid =
              parsedRef.parentUid && parsedRef.parentUid !== user.uid ? parsedRef.parentUid : '';

            const existingRemoteMain = Boolean(remoteData?.referredViaMainTenant);
            const existingRemoteParent =
              typeof remoteData?.parentTenantUid === 'string' && remoteData.parentTenantUid !== user.uid
                ? remoteData.parentTenantUid
                : '';
            const existingRemoteSourceCode =
              typeof remoteData?.referralSourceCode === 'string' ? remoteData.referralSourceCode : '';
            const existingRemoteViaUserSub = Boolean(remoteData?.invitedViaUserSub);

            const isMainTenantLink = parsedRef.isMainTenantLink || (!normalizedRef && existingRemoteMain);
            const isUserSubLink = parsedRef.isUserSubLink || (!normalizedRef && existingRemoteViaUserSub);
            const safeParentTenantUid = safeParsedParentUid || existingRemoteParent;
            const effectiveSourceCode = normalizedRef || existingRemoteSourceCode;

            setMyReferredViaMainTenant(isMainTenantLink || existingRemoteMain);
            setMyParentTenantUid(safeParentTenantUid);
            setMyReferralSourceCode(effectiveSourceCode);
            setMyInvitedViaUserSub(isUserSubLink || existingRemoteViaUserSub);

            if (normalizedRef) {
              setDoc(
                userRef,
                {
                  ...(parsedRef.isMainTenantLink && !existingRemoteMain ? { referredViaMainTenant: true } : {}),
                  ...(safeParsedParentUid && !existingRemoteParent ? { parentTenantUid: safeParsedParentUid } : {}),
                  ...(normalizedRef && !existingRemoteSourceCode ? { referralSourceCode: normalizedRef } : {}),
                  ...(parsedRef.isUserSubLink && !existingRemoteViaUserSub ? { invitedViaUserSub: true } : {}),
                },
                { merge: true }
              ).catch(() => {});
            }

            const referralEntryRef = doc(db, 'tenantReferrals', `referral_${user.uid}`);
            const isUserSubMode =
              remoteData?.accountMode === 'user_sub' &&
              typeof remoteData?.userSubExpiresAt === 'number' &&
              remoteData.userSubExpiresAt > Date.now();

            getDoc(referralEntryRef)
              .then((refSnap) => {
                if (!refSnap.exists()) {
                  if (
                    remoteData?.referralApprovalStatus !== 'approved' &&
                    remoteData?.tenantVerificationStatus !== 'approved'
                  ) {
                    setDoc(referralEntryRef, {
                      applicantUid: user.uid,
                      requestType: isUserSubMode
                        ? 'user_sub'
                        : parsedRef.isMainTenantLink
                          ? 'main_tenant_join'
                          : 'app_referral',
                      referredViaMainTenant: Boolean(parsedRef.isMainTenantLink || existingRemoteMain),
                      parentTenantUid: safeParentTenantUid,
                      ...(isUserSubLink && safeParentTenantUid ? { parentUserSubUid: safeParentTenantUid } : {}),
                      invitedViaUserSub: Boolean(isUserSubLink),
                      isUserSub: isUserSubMode,
                      ...(isUserSubMode && remoteData?.userSubExpiresAt
                        ? { userSubExpiresAt: remoteData.userSubExpiresAt }
                        : {}),
                      name: user.displayName || 'New Referral',
                      email: user.email || '',
                      phone: '',
                      location: remoteData?.seekerLocationName || 'Local Area',
                      photoURL: remoteData?.faceSelfie || user.photoURL || '',
                      networkTier: parsedRef.isMainTenantLink || existingRemoteMain
                        ? 'Tenant (via Main Tenant Link)'
                        : parsedRef.isUserSubLink && safeParentTenantUid
                          ? 'Member (via User Sub Link)'
                          : safeParentTenantUid
                            ? 'Member (via Tenant Link)'
                            : isUserSubMode
                              ? 'User Sub Referral'
                              : 'App Referral (Awaiting Main Admin)',
                      commissionEarned: '0.00',
                      tenantId: effectiveSourceCode,
                      status: 'pending',
                      isFrozen: false,
                      date: new Date().toISOString().split('T')[0],
                      createdAtMs: Date.now(),
                      createdAt: serverTimestamp(),
                    }).catch(() => {});
                  }
                } else {
                  const existingData = refSnap.data();
                  const updates: Record<string, any> = {};
                  if (existingData.referredViaMainTenant) {
                    setMyReferredViaMainTenant(true);
                    if (!existingRemoteMain) {
                      setDoc(userRef, { referredViaMainTenant: true }, { merge: true }).catch(() => {});
                    }
                  }
                  if (existingData.parentTenantUid && !safeParentTenantUid) {
                    setMyParentTenantUid(existingData.parentTenantUid);
                  }
                  if (parsedRef.isMainTenantLink && !existingData.referredViaMainTenant && existingData.status === 'pending') {
                    updates.referredViaMainTenant = true;
                    updates.requestType = 'main_tenant_join';
                    updates.tenantId = 'main_tenant';
                    updates.networkTier = 'Tenant (via Main Tenant Link)';
                  } else if (safeParsedParentUid && !existingData.parentTenantUid && !existingData.referredViaMainTenant) {
                    updates.parentTenantUid = safeParsedParentUid;
                    updates.tenantId = normalizedRef;
                    if (parsedRef.isUserSubLink) {
                      updates.invitedViaUserSub = true;
                      updates.parentUserSubUid = safeParsedParentUid;
                      updates.networkTier = 'Member (via User Sub Link)';
                    }
                  }
                  if (isUserSubMode && !existingData.isUserSub) {
                    updates.isUserSub = true;
                    updates.userSubExpiresAt = remoteData?.userSubExpiresAt;
                    if (existingData.requestType !== 'tenant_unlock' && existingData.requestType !== 'main_tenant_join') {
                      updates.requestType = 'user_sub';
                    }
                  }
                  if (Object.keys(updates).length > 0) {
                    updateDoc(referralEntryRef, updates).catch(() => {});
                  }
                }
                if (normalizedRef) {
                  setPendingReferralCode('');
                  try {
                    localStorage.removeItem('timegig_pending_ref_code');
                  } catch {}
                }
              })
              .catch(() => {});
          } else {
            setMyReferredViaMainTenant(false);
            setMyParentTenantUid('');
            setMyReferralSourceCode('');
            setMyInvitedViaUserSub(false);
          }

          const remoteSelfie = remoteData?.faceSelfie as string | undefined;
          const remoteCapturedAt =
            typeof remoteData?.selfieCapturedAt === 'number' && remoteData.selfieCapturedAt > 0
              ? (remoteData.selfieCapturedAt as number)
              : null;

          if (remoteSelfie) {
            resolvedSelfie = remoteSelfie;
            setUserFaceSelfie(remoteSelfie);
            setSelfieCapturedAt(remoteCapturedAt);
            try {
              localStorage.setItem('user_face_selfie', remoteSelfie);
              localStorage.setItem(`user_face_selfie_${user.uid}`, remoteSelfie);
              if (remoteCapturedAt) {
                localStorage.setItem('user_face_selfie_captured_at', String(remoteCapturedAt));
                localStorage.setItem(`user_face_selfie_captured_at_${user.uid}`, String(remoteCapturedAt));
              }
            } catch {}
          } else {
            let localGuestSelfie: string | null = null;
            let wasGuestCaptured = false;
            let uidCachedSelfie: string | null = null;
            let cachedCapturedAt: number | null = null;
            try {
              uidCachedSelfie = localStorage.getItem(`user_face_selfie_${user.uid}`);
              wasGuestCaptured = localStorage.getItem('user_face_selfie_guest_captured') === '1';
              localGuestSelfie = localStorage.getItem('user_face_selfie');
              const rawAt =
                localStorage.getItem(`user_face_selfie_captured_at_${user.uid}`) ||
                localStorage.getItem('user_face_selfie_captured_at');
              const parsedAt = rawAt ? Number(rawAt) : NaN;
              if (Number.isFinite(parsedAt) && parsedAt > 0) cachedCapturedAt = parsedAt;
            } catch {}

            const fallbackSelfie = uidCachedSelfie || (wasGuestCaptured ? localGuestSelfie : null);
            if (fallbackSelfie) {
              resolvedSelfie = fallbackSelfie;
              const capturedTimestamp = cachedCapturedAt || Date.now();
              setUserFaceSelfie(fallbackSelfie);
              setSelfieCapturedAt(capturedTimestamp);
              try {
                localStorage.setItem('user_face_selfie', fallbackSelfie);
                localStorage.setItem(`user_face_selfie_${user.uid}`, fallbackSelfie);
                localStorage.setItem('user_face_selfie_captured_at', String(capturedTimestamp));
                localStorage.setItem(`user_face_selfie_captured_at_${user.uid}`, String(capturedTimestamp));
                localStorage.removeItem('user_face_selfie_guest_captured');
              } catch {}
              setDoc(
                userRef,
                {
                  uid: user.uid,
                  faceSelfie: fallbackSelfie,
                  selfieCapturedAt: capturedTimestamp,
                },
                { merge: true }
              ).catch(() => {});
            } else {
              // Every new user without a saved face selfie must capture one
              needsSelfiePrompt = true;
              setUserFaceSelfie(null);
              setSelfieCapturedAt(null);
              try {
                localStorage.removeItem('user_face_selfie');
                localStorage.removeItem('user_face_selfie_captured_at');
              } catch {}
              setIsNewUserSelfiePrompt(true);
              setShowSelfieModal(true);
            }
          }
        } catch {
          let uidCachedSelfie: string | null = null;
          let uidCachedAt: number | null = null;
          try {
            uidCachedSelfie = localStorage.getItem(`user_face_selfie_${user.uid}`);
            const rawAt = localStorage.getItem(`user_face_selfie_captured_at_${user.uid}`);
            const parsedAt = rawAt ? Number(rawAt) : NaN;
            if (Number.isFinite(parsedAt) && parsedAt > 0) uidCachedAt = parsedAt;
          } catch {}
          if (uidCachedSelfie) {
            resolvedSelfie = uidCachedSelfie;
            setUserFaceSelfie(uidCachedSelfie);
            if (uidCachedAt) setSelfieCapturedAt(uidCachedAt);
          } else {
            needsSelfiePrompt = true;
            setIsNewUserSelfiePrompt(true);
            setShowSelfieModal(true);
          }
        }

        // Trigger Welcome for new registrations (with full app icon guide) or Welcome Back for registered users
        const welcomeProfile = {
          displayName: user.displayName || 'User',
          photoURL: resolvedSelfie || user.photoURL || null,
        };
        const shouldShowNewGuide =
          isNewRegistration || (Boolean(user.metadata?.creationTime && user.metadata?.lastSignInTime && user.metadata.creationTime === user.metadata.lastSignInTime) && !hasCompletedGuide);

        if (shouldShowNewGuide) {
          welcomedSessionUidRef.current = user.uid;
          if (showSplashScreenRef.current || needsSelfiePrompt) {
            pendingWelcomeTypeRef.current = 'new';
            pendingWelcomeUserRef.current = welcomeProfile;
          } else {
            pendingWelcomeTypeRef.current = null;
            setGuideGreetingMode('new');
            setGuideStep(0);
            setShowAppGuide(true);
            showToast(`Welcome to TimeGiG, ${welcomeProfile.displayName}! Let's explore the icons.`, 'success');
          }
        } else if (welcomedSessionUidRef.current !== user.uid) {
          welcomedSessionUidRef.current = user.uid;
          pendingWelcomeUserRef.current = welcomeProfile;
          if (showSplashScreenRef.current || needsSelfiePrompt) {
            pendingWelcomeTypeRef.current = 'returning';
          } else {
            pendingWelcomeTypeRef.current = null;
            setWelcomeBackBanner(welcomeProfile);
            showToast(`Welcome back to TimeGiG, ${welcomeProfile.displayName}!`, 'success');
          }
        }
      } else {
        welcomedSessionUidRef.current = null;
        pendingWelcomeTypeRef.current = null;
        pendingWelcomeUserRef.current = null;
        setWelcomeBackBanner(null);
        setIsSeekingWork(false);
        setSeekerExperiences([{ role: '', duration: '', details: '' }]);
        setSeekerReferences([{ name: '', relationship: '', contact: '', note: '' }]);
        setSeekerFormError(null);
        setTenantVerificationStatus('none');
        setReferralApprovalStatus('pending');
        setMyReferredViaMainTenant(false);
        setMyParentTenantUid('');
        setMyReferralSourceCode('');
        setMyInvitedViaUserSub(false);

        let localSelfie: string | null = null;
        try {
          localSelfie = localStorage.getItem('user_face_selfie');
        } catch {}
        if (!localSelfie && !selfiePromptDismissedRef.current) {
          setIsNewUserSelfiePrompt(true);
          setShowSelfieModal(true);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // Ensure unactivated referral users must choose Tenant Sub or User Sub before using the app
  useEffect(() => {
    if (!currentUser || showSplashScreen || showSelfieModal) return;
    const isAdminUser = currentUser.email?.toLowerCase() === MAIN_ADMIN_EMAIL;
    if (isAdminUser) return;

    const hasChosenPlan =
      selectedSubscriptionPlan !== 'none' ||
      tenantVerificationStatus !== 'none' ||
      userSubVerificationStatus !== 'none' ||
      referralApprovalStatus === 'approved';

    if (!hasChosenPlan && userFaceSelfie && !showPlanSelectionModal) {
      setPlanChoiceDraft(null);
      setPlanChoiceStep('choose');
      setShowPlanSelectionModal(true);
    }
  }, [currentUser, userFaceSelfie, selectedSubscriptionPlan, tenantVerificationStatus, userSubVerificationStatus, referralApprovalStatus, showSplashScreen, showSelfieModal, showPlanSelectionModal]);

  // Show regular user location marker ONLY when user is NOT a seeker;
  // when user becomes a seeker, remove it so ONLY the Seeker marker is shown at user location.
  useEffect(() => {
    userFaceSelfieRef.current = userFaceSelfie;
    isSeekingWorkRef.current = isSeekingWork;

    if (isSeekingWork) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
    } else if (mapInstanceRef.current && !locationState.loading && locationState.lat && locationState.lng) {
      const latLng = new L.LatLng(locationState.lat, locationState.lng);
      const normalIcon = buildUserLocationIcon(userFaceSelfie, false);
      if (!markerRef.current) {
        markerRef.current = L.marker(latLng, { icon: normalIcon }).addTo(mapInstanceRef.current);
      } else {
        markerRef.current.setLatLng(latLng);
        markerRef.current.setIcon(normalIcon);
        markerRef.current.unbindPopup();
      }
    }

    if (accuracyCircleRef.current) {
      accuracyCircleRef.current.setStyle({
        color: isSeekingWork ? '#06b6d4' : '#3b82f6',
        fillColor: isSeekingWork ? '#06b6d4' : '#3b82f6',
      });
    }
  }, [userFaceSelfie, isSeekingWork, locationState.lat, locationState.lng, locationState.loading]);

  useEffect(() => {
    seekerCustomCoordsRef.current = seekerCustomCoords;
  }, [seekerCustomCoords]);

  // Keep Seeker's live GPS location synced to Firestore while Ready to be Hired (unless pinned to a chosen area)
  useEffect(() => {
    if (!currentUser || !isSeekingWork || locationState.loading || seekerCustomCoords) return;
    const now = Date.now();
    const prev = lastSeekerCoordsPushRef.current;
    const movedMeters = prev
      ? getDistanceMeters(prev.lat, prev.lng, locationState.lat, locationState.lng)
      : Infinity;
    const elapsed = prev ? now - prev.at : Infinity;

    if (movedMeters >= 40 || elapsed >= 30000) {
      lastSeekerCoordsPushRef.current = { lat: locationState.lat, lng: locationState.lng, at: now };
      setDoc(
        doc(db, 'users', currentUser.uid),
        {
          seekerLat: locationState.lat,
          seekerLon: locationState.lng,
          seekerUpdatedAt: now,
        },
        { merge: true }
      ).catch(() => {});
    }
  }, [currentUser, isSeekingWork, locationState.lat, locationState.lng, locationState.loading, seekerCustomCoords]);

  // Initialize Firestore Gigs Listener
  useEffect(() => {
    const q = query(collection(db, 'gigs'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const gigList: GigPost[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        gigList.push({
          id: docSnap.id,
          title: data.title || '',
          workTrade: data.workTrade || 'General',
          description: data.description || '',
          experienceNeeded: data.experienceNeeded || 'Beginner',
          locationName: data.locationName || 'Location',
          lat: data.lat || 40.7128,
          lon: data.lon || -74.006,
          budget: data.budget || '0',
          currency: data.currency || undefined,
          status: data.status || 'open',
          userId: data.userId || '',
          ownerName: data.ownerName || undefined,
          ownerPhoto: data.ownerPhoto || undefined,
          rating: data.rating || 5,
          applicant: data.applicant || null,
          acceptedApplicant: data.acceptedApplicant || null,
          acceptedAt: data.acceptedAt || undefined,
          declinedApplicantUid: data.declinedApplicantUid || null,
          declinedAt: data.declinedAt || undefined,
          cancellation: data.cancellation || undefined,
          createdAtMs: data.createdAt?.toMillis
            ? data.createdAt.toMillis()
            : typeof data.createdAt === 'number'
              ? data.createdAt
              : 0,
        });
      });
      if (!gigsInitializedRef.current) {
        knownGigIdsRef.current = new Set(gigList.map((g) => g.id));
        gigsInitializedRef.current = true;
      } else {
        const hasNewGig = gigList.some(
          (g) => g.status !== 'completed' && !knownGigIdsRef.current.has(g.id)
        );
        knownGigIdsRef.current = new Set(gigList.map((g) => g.id));
        if (hasNewGig) {
          playNotificationSound();
        }
      }
      setGigs(gigList);
    }, (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'gigs');
      } catch {
        showToast('Unable to sync gigs right now. Check connection.', 'error');
      }
    });

    return () => unsubscribe();
  }, []);

  // Initialize Firestore Marketplace Items Listener (real user-listed items only)
  useEffect(() => {
    const q = query(collection(db, 'marketplaceItems'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: MarketplaceItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        items.push({
          id: docSnap.id,
          title: data.title || '',
          price: data.price || '0',
          currency: data.currency || undefined,
          category: data.category || 'Other',
          location: data.location || 'Local Area',
          image: data.image || '',
          description: data.description || '',
          seller: data.seller || 'Seller',
          sellerPhoto: data.sellerPhoto || undefined,
          userId: data.userId || undefined,
          createdAtMs: data.createdAt?.toMillis
            ? data.createdAt.toMillis()
            : typeof data.createdAt === 'number'
              ? data.createdAt
              : 0,
        });
      });
      if (!itemsInitializedRef.current) {
        knownItemIdsRef.current = new Set(items.map((item) => item.id));
        itemsInitializedRef.current = true;
      } else {
        const hasNewItem = items.some((item) => !knownItemIdsRef.current.has(item.id));
        knownItemIdsRef.current = new Set(items.map((item) => item.id));
        if (hasNewItem) {
          playNotificationSound();
        }
      }
      setMarketplaceItems(items);
    }, (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'marketplaceItems');
      } catch {
        showToast('Unable to sync items right now.', 'error');
      }
    });

    return () => unsubscribe();
  }, []);

  // Initialize Scoped Firestore Tenant Referrals Listener (real user referrals only)
  // - Main Admin (timegig2026@gmail.com) receives ALL referrals including every User Sub referral & Main Tenant link join
  // - Secondary approved Tenants receive their own referral records + members who joined via their tenant link
  // - Standard users receive their own referral status records
  useEffect(() => {
    if (!currentUser) {
      setTenantReferrals([]);
      return;
    }

    type ReferralRecord = {
      id: string;
      name: string;
      email: string;
      phone: string;
      date: string;
      status: 'pending' | 'approved' | 'rejected';
      photoURL?: string;
      isFrozen?: boolean;
      networkTier: string;
      commissionEarned: string;
      location: string;
      tenantId?: string;
      parentTenantUid?: string;
      parentUserSubUid?: string;
      referredViaMainTenant?: boolean;
      isUserSub?: boolean;
      invitedViaUserSub?: boolean;
      countedForParentUid?: string;
      countedPlan?: string;
      chosenPlan?: string;
      idLayoutMode?: string;
      tenantSubExpiresAt?: number;
      userSubExpiresAt?: number;
      createdAtMs?: number;
      applicantUid?: string;
      requestType?: string;
      idFrontImage?: string;
      idBackImage?: string;
    };

    const mapDocToReferral = (docSnap: any): ReferralRecord => {
      const data = docSnap.data();
      const statusVal = (data.status as 'pending' | 'approved' | 'rejected') || 'pending';
      const createdAtMs =
        typeof data.createdAtMs === 'number'
          ? data.createdAtMs
          : data.createdAt?.toMillis
            ? data.createdAt.toMillis()
            : typeof data.userSubStartedAt === 'number'
              ? data.userSubStartedAt
              : 0;
      return {
        id: docSnap.id,
        name: data.name || 'Applicant',
        email: data.email || '',
        phone: data.phone || '',
        date: data.date || (data.createdAt?.toDate ? data.createdAt.toDate().toISOString().split('T')[0] : 'Recent'),
        status: statusVal,
        photoURL: data.photoURL || undefined,
        isFrozen: Boolean(data.isFrozen),
        networkTier: data.networkTier || 'Tier 1 (Direct)',
        commissionEarned: data.commissionEarned || '0.00',
        location: data.location || 'Local Area',
        tenantId: data.tenantId || undefined,
        parentTenantUid: data.parentTenantUid || undefined,
        parentUserSubUid: data.parentUserSubUid || undefined,
        referredViaMainTenant: Boolean(data.referredViaMainTenant || data.tenantId === 'main_tenant'),
        isUserSub: Boolean(data.isUserSub || data.requestType === 'user_sub' || data.chosenPlan === 'user_sub'),
        invitedViaUserSub: Boolean(data.invitedViaUserSub || (typeof data.tenantId === 'string' && data.tenantId.startsWith('user_'))),
        countedForParentUid: data.countedForParentUid || undefined,
        countedPlan: data.countedPlan || undefined,
        chosenPlan: data.chosenPlan || (data.requestType === 'user_sub' ? 'user_sub' : (data.requestType === 'tenant_sub' || data.requestType === 'tenant_unlock' || data.requestType === 'main_tenant_join' ? 'tenant_sub' : undefined)),
        idLayoutMode: data.idLayoutMode || undefined,
        tenantSubExpiresAt: typeof data.tenantSubExpiresAt === 'number' ? data.tenantSubExpiresAt : undefined,
        userSubExpiresAt: typeof data.userSubExpiresAt === 'number' ? data.userSubExpiresAt : undefined,
        createdAtMs,
        applicantUid: data.applicantUid || undefined,
        requestType: data.requestType || undefined,
        idFrontImage: data.idFrontImage || undefined,
        idBackImage: data.idBackImage || undefined,
      };
    };

    const applyMergedRecords = (records: ReferralRecord[]) => {
      records.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      const activeUid = currentUser.uid;
      const activeEmail = currentUser.email?.toLowerCase();
      let matchedTenantUnlockStatus: 'pending' | 'approved' | 'rejected' | null = null;
      let matchedUserSubStatus: 'pending' | 'approved' | 'rejected' | null = null;
      let matchedAppApprovalStatus: 'pending' | 'approved' | 'rejected' | null = null;
      let matchedChosenPlan: 'tenant_sub' | 'user_sub' | null = null;
      let matchedTenantExp: number | null = null;
      let matchedUserExp: number | null = null;

      records.forEach((item) => {
        const isCurrentUserMatch = Boolean(
          item.applicantUid === activeUid ||
            (activeEmail && item.email.toLowerCase() === activeEmail)
        );
        if (isCurrentUserMatch && !isMainAdmin) {
          const itemIsUserSub = Boolean(item.chosenPlan === 'user_sub' || item.requestType === 'user_sub' || item.isUserSub);
          const itemIsTenant = !itemIsUserSub && Boolean(
            item.chosenPlan === 'tenant_sub' ||
            item.requestType === 'tenant_sub' ||
            item.requestType === 'tenant_unlock' ||
            item.requestType === 'main_tenant_join' ||
            item.referredViaMainTenant
          );
          if (itemIsTenant) {
            if (!matchedChosenPlan) matchedChosenPlan = 'tenant_sub';
            if (item.status === 'approved') {
              matchedTenantUnlockStatus = 'approved';
              if (item.tenantSubExpiresAt && item.tenantSubExpiresAt > Date.now()) {
                matchedTenantExp = item.tenantSubExpiresAt;
              }
            } else if (!matchedTenantUnlockStatus) {
              matchedTenantUnlockStatus = item.status;
            }
          } else if (itemIsUserSub) {
            if (!matchedChosenPlan) matchedChosenPlan = 'user_sub';
            if (item.status === 'approved') {
              matchedUserSubStatus = 'approved';
              if (item.userSubExpiresAt && item.userSubExpiresAt > Date.now()) {
                matchedUserExp = item.userSubExpiresAt;
              }
            } else if (!matchedUserSubStatus) {
              matchedUserSubStatus = item.status;
            }
          }
          if (item.status === 'approved' && !item.isFrozen) {
            matchedAppApprovalStatus = 'approved';
          } else if (item.status === 'rejected' && matchedAppApprovalStatus !== 'approved') {
            matchedAppApprovalStatus = 'rejected';
          } else if (!matchedAppApprovalStatus) {
            matchedAppApprovalStatus = item.status;
          }
        }
      });

      setTenantReferrals(records);
      if (!isMainAdmin) {
        if (matchedChosenPlan) {
          setSelectedSubscriptionPlan(matchedChosenPlan);
        }
        if (matchedTenantUnlockStatus) {
          setTenantVerificationStatus(matchedTenantUnlockStatus);
        }
        if (matchedUserSubStatus) {
          setUserSubVerificationStatus(matchedUserSubStatus);
        }
        if (matchedTenantExp) {
          setTenantSubExpiresAt(matchedTenantExp);
        }
        if (matchedUserExp && matchedUserSubStatus === 'approved') {
          setIsUserSubActive(true);
          setUserSubExpiresAt(matchedUserExp);
        }
        if (matchedAppApprovalStatus) {
          setReferralApprovalStatus(matchedAppApprovalStatus);
        }
      }
    };

    if (isMainAdmin) {
      const q = query(collection(db, 'tenantReferrals'), orderBy('createdAt', 'desc'));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const refs: ReferralRecord[] = [];
        snapshot.forEach((docSnap) => refs.push(mapDocToReferral(docSnap)));
        applyMergedRecords(refs);
      }, (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'tenantReferrals');
        } catch {}
      });
      return () => unsubscribe();
    }

    if (isTenantUser) {
      const ownMap = new Map<string, ReferralRecord>();
      const networkMap = new Map<string, ReferralRecord>();
      const emitCombined = () => {
        const combined = new Map<string, ReferralRecord>();
        networkMap.forEach((v, k) => combined.set(k, v));
        ownMap.forEach((v, k) => combined.set(k, v));
        applyMergedRecords(Array.from(combined.values()));
      };

      const unsubOwn = onSnapshot(
        query(collection(db, 'tenantReferrals'), where('applicantUid', '==', currentUser.uid)),
        (snap) => {
          ownMap.clear();
          snap.forEach((d) => ownMap.set(d.id, mapDocToReferral(d)));
          emitCombined();
        },
        () => {}
      );
      const unsubNetwork = onSnapshot(
        query(collection(db, 'tenantReferrals'), where('parentTenantUid', '==', currentUser.uid)),
        (snap) => {
          networkMap.clear();
          snap.forEach((d) => networkMap.set(d.id, mapDocToReferral(d)));
          emitCombined();
        },
        () => {}
      );
      return () => {
        unsubOwn();
        unsubNetwork();
      };
    }

    const qOwn = query(collection(db, 'tenantReferrals'), where('applicantUid', '==', currentUser.uid));
    const unsubscribe = onSnapshot(qOwn, (snapshot) => {
      const refs: ReferralRecord[] = [];
      snapshot.forEach((docSnap) => refs.push(mapDocToReferral(docSnap)));
      applyMergedRecords(refs);
    }, () => {});
    return () => unsubscribe();
  }, [currentUser?.uid, currentUser?.email, isMainAdmin, isTenantUser]);

  // Real-time Lifecycle Sync:
  // 1) Pop up centered applicant modal for gig owner when someone applies
  // 2) Start navigation ONLY when gig owner accepts the applicant
  // 3) Notify applicant if declined
  // 4) Handle mutual cancellations cleanly with fresh currentUser state
  useEffect(() => {
    if (gigs.length === 0) return;

    // A) Owner: Check for pending applicants on owner's gigs -> Pop-up in center of screen
    if (currentUser) {
      const gigWithApplicant = gigs.find(
        (g) =>
          g.userId === currentUser.uid &&
          g.status === 'pending' &&
          g.applicant &&
          dismissedApplicantTimestampsRef.current[g.id] !== g.applicant.appliedAt
      );
      if (gigWithApplicant && (!pendingApplicantModalGig || pendingApplicantModalGig.id !== gigWithApplicant.id)) {
        setPendingApplicantModalGig(gigWithApplicant);
      } else if (pendingApplicantModalGig) {
        const refreshed = gigs.find((g) => g.id === pendingApplicantModalGig.id);
        if (!refreshed || refreshed.status !== 'pending' || !refreshed.applicant) {
          setPendingApplicantModalGig(null);
        }
      }
    }

    // B) Applicant: Check if owner accepted their application -> START NAVIGATION!
    const acceptedGig = gigs.find(
      (g) =>
        g.status === 'active' &&
        ((currentUser && g.acceptedApplicant?.uid === currentUser.uid) ||
          (pendingAppliedGigId && g.id === pendingAppliedGigId))
    );

    if (acceptedGig) {
      const acceptTime = acceptedGig.acceptedAt || 1;
      if (
        activeGig?.id !== acceptedGig.id &&
        startedAcceptedNavRef.current[acceptedGig.id] !== acceptTime
      ) {
        startedAcceptedNavRef.current[acceptedGig.id] = acceptTime;
        setPendingAppliedGigId(null);
        hasAnnouncedArrivedRef.current = false;
        setIsArrived(false);
        setActiveGig(acceptedGig);
        speakVoice('Start navigation');
        showToast(`Owner accepted your application for "${acceptedGig.title}"! Starting navigation.`, 'success');
      }
    }

    // C) Applicant: Check if owner declined their pending application
    if (pendingAppliedGigId) {
      const appliedGig = gigs.find((g) => g.id === pendingAppliedGigId);
      if (
        appliedGig &&
        appliedGig.status === 'open' &&
        (!currentUser || appliedGig.declinedApplicantUid === currentUser.uid) &&
        appliedGig.declinedAt &&
        appliedGig.declinedAt > notifiedDeclinedAtRef.current
      ) {
        notifiedDeclinedAtRef.current = appliedGig.declinedAt;
        setPendingAppliedGigId(null);
        showToast(`Your application for "${appliedGig.title}" was declined by the gig owner.`, 'info');
      } else if (!appliedGig || appliedGig.status === 'completed') {
        setPendingAppliedGigId(null);
      }
    }

    // D) Worker: Check if active navigation was cancelled by the owner (or gig deleted)
    if (activeGig) {
      const liveActive = gigs.find((g) => g.id === activeGig.id);
      if (!liveActive || liveActive.status === 'completed') {
        handleEndNavigation();
      } else if (liveActive.status !== 'active' && liveActive.cancellation?.cancelledBy === 'owner') {
        handleEndNavigation();
        setReceivedCancellationNotice({
          gigTitle: liveActive.title,
          reason: liveActive.cancellation.reason,
          from: liveActive.cancellation.cancelledByName || 'Gig Owner',
          role: 'owner',
        });
        speakVoice('Navigation cancelled by owner');
      }
    }

    // E) Owner: Check if worker cancelled navigation on one of owner's gigs
    if (currentUser) {
      const workerCancelled = gigs.find(
        (g) =>
          g.userId === currentUser.uid &&
          g.cancellation?.cancelledBy === 'worker' &&
          g.cancellation.timestamp &&
          g.cancellation.timestamp > lastAcknowledgedCancelTimestampRef.current
      );
      if (workerCancelled && workerCancelled.cancellation?.timestamp) {
        lastAcknowledgedCancelTimestampRef.current = workerCancelled.cancellation.timestamp;
        setReceivedCancellationNotice({
          gigTitle: workerCancelled.title,
          reason: workerCancelled.cancellation.reason,
          from: workerCancelled.cancellation.cancelledByName || 'Worker',
          role: 'worker',
        });
      }
    }
  }, [gigs, currentUser, activeGig, pendingAppliedGigId]);

  // Initialize map
  useEffect(() => {
    if (!mapRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapRef.current, {
        zoomControl: false,
      }).setView([locationState.lat, locationState.lng], 15);

      const initialUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      const defaultLayer = L.tileLayer(initialUrl, {
        maxZoom: 19,
        attribution: '',
      });
      defaultLayer.addTo(map);
      tileLayerRef.current = defaultLayer;

      mapInstanceRef.current = map;
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Toggle Satellite View
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (tileLayerRef.current) {
      mapInstanceRef.current.removeLayer(tileLayerRef.current);
    }

    const url = isSatellite
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    const newLayer = L.tileLayer(url, {
      maxZoom: 19,
      attribution: '',
    });
    newLayer.addTo(mapInstanceRef.current);
    tileLayerRef.current = newLayer;
  }, [isSatellite]);

  // Geolocation tracking - Center only once when app starts, then let user move freely
  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationState(prev => ({
        ...prev,
        loading: false,
        error: 'Geolocation not supported',
      }));
      return;
    }

    const updatePosition = (position: GeolocationPosition) => {
      const { latitude, longitude, accuracy } = position.coords;
      setLocationState({
        lat: latitude,
        lng: longitude,
        accuracy,
        loading: false,
        error: null,
      });

      // Auto-detect user country's currency from GPS coordinates (unless user manually picked one)
      if (!hasDetectedCountryCurrencyRef.current) {
        hasDetectedCountryCurrencyRef.current = true;
        let manualPref: string | null = null;
        try {
          manualPref = localStorage.getItem('user_preferred_currency');
        } catch {}
        if (!manualPref) {
          detectCurrencyFromCoords(latitude, longitude).then((detected) => {
            if (detected) {
              setUserCurrency(detected);
            }
          });
        }
      }

      if (mapInstanceRef.current) {
        const latLng = new L.LatLng(latitude, longitude);

        if (isSeekingWorkRef.current) {
          if (markerRef.current) {
            markerRef.current.remove();
            markerRef.current = null;
          }
        } else {
          const customIcon = buildUserLocationIcon(userFaceSelfieRef.current, false);
          if (!markerRef.current) {
            markerRef.current = L.marker(latLng, { icon: customIcon }).addTo(mapInstanceRef.current);
          } else {
            markerRef.current.setLatLng(latLng);
            markerRef.current.setIcon(customIcon);
          }
        }

        // Center on user ONLY on first load
        if (!hasCenteredRef.current) {
          mapInstanceRef.current.setView(latLng, 16);
          hasCenteredRef.current = true;
        }

        if (!accuracyCircleRef.current) {
          accuracyCircleRef.current = L.circle(latLng, {
            radius: accuracy,
            color: isSeekingWorkRef.current ? '#06b6d4' : '#3b82f6',
            fillColor: isSeekingWorkRef.current ? '#06b6d4' : '#3b82f6',
            fillOpacity: 0.15,
            weight: 1,
          }).addTo(mapInstanceRef.current);
        } else {
          accuracyCircleRef.current.setLatLng(latLng);
          accuracyCircleRef.current.setRadius(accuracy);
        }
      }
    };

    const handleError = (error: GeolocationPositionError) => {
      setLocationState(prev => ({
        ...prev,
        loading: false,
        error: error.message || 'Location unavailable',
      }));
    };

    const watchId = navigator.geolocation.watchPosition(updatePosition, handleError, {
      enableHighAccuracy: true,
      maximumAge: 10000,
      timeout: 15000,
    });

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  // Render / Update Gig Markers on Map (Filter out completed gigs so they disappear)
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    Object.values(gigMarkersRef.current).forEach(marker => marker.remove());
    gigMarkersRef.current = {};

    gigs.filter(gig => gig.status !== 'completed').forEach(gig => {
      const isSelectedActive = activeGig?.id === gig.id;
      const isOwnPost = Boolean(currentUser && gig.userId === currentUser.uid);
      const formattedBudget = formatWithCurrency(gig.budget, userCurrency);
      const userProfile = gig.userId ? usersById[gig.userId] : undefined;
      const resolvedOwnerName = gig.ownerName || userProfile?.displayName || (isOwnPost ? currentUser?.displayName || 'You' : 'Gig Owner');
      const resolvedOwnerPhoto = gig.ownerPhoto || userProfile?.photoURL || (isOwnPost ? currentUser?.photoURL || undefined : undefined);

      const gigIcon = L.divIcon({
        className: 'custom-gig-marker',
        html: generateProfileMarkerHTML({
          id: gig.id.replace(/[^a-zA-Z0-9_-]/g, ''),
          budget: gig.budget,
          currency: userCurrency,
          ownerName: resolvedOwnerName,
          ownerPhoto: resolvedOwnerPhoto,
          status: gig.status,
          isOwner: isOwnPost,
          isActiveNav: isSelectedActive,
          hasApplicant: Boolean(gig.applicant),
        }),
        iconSize: [58, 66],
        iconAnchor: [29, 33],
      });

      const marker = L.marker([gig.lat, gig.lon], { icon: gigIcon }).addTo(mapInstanceRef.current!);
      
      const popupContent = document.createElement('div');
      popupContent.className = 'p-2.5 max-w-xs font-sans';
      popupContent.innerHTML = `
        <div class="flex flex-col gap-1.5">
          <div class="flex items-center gap-2 pb-1 border-b border-slate-100">
            <div class="w-7 h-7 rounded-full p-[2px] bg-emerald-500 ring-2 ring-emerald-300/70 shrink-0 overflow-hidden">
              ${
                resolvedOwnerPhoto
                  ? `<img src="${resolvedOwnerPhoto}" alt="${resolvedOwnerName}" referrerpolicy="no-referrer" class="w-full h-full rounded-full object-cover bg-white" />`
                  : `<div class="w-full h-full rounded-full bg-emerald-800 text-white text-[10px] font-bold flex items-center justify-center">${resolvedOwnerName.slice(0, 2).toUpperCase()}</div>`
              }
            </div>
            <span class="text-xs font-bold text-slate-800 truncate flex-1">${resolvedOwnerName}</span>
            <span class="text-xs font-extrabold text-emerald-700 shrink-0">${formattedBudget}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700">${gig.workTrade}</span>
          </div>
          <h4 class="text-sm font-bold text-slate-900">${gig.title}</h4>
          <p class="text-xs text-slate-600">${gig.description}</p>
          <div class="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
            <span>Exp: <strong>${gig.experienceNeeded}</strong></span>
          </div>
          ${gig.cancellation ? `
            <div class="p-2 rounded-xl bg-amber-50 border border-amber-200 text-[10px] text-amber-900 flex flex-col gap-0.5 mt-1">
              <span class="font-bold">Previous Cancellation (${gig.cancellation.cancelledBy === 'owner' ? 'Owner' : 'Worker'}):</span>
              <span class="italic">"${gig.cancellation.reason}"</span>
            </div>
          ` : ''}
          ${!currentUser ? `
            <button id="apply-btn-${gig.id}" class="mt-2 w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5">
              Sign In to Apply
            </button>
          ` : isOwnPost ? `
            <div class="flex flex-col gap-2 mt-2">
              ${gig.status === 'pending' && gig.applicant ? `
                <div class="p-2 rounded-xl bg-amber-50 border border-amber-300 text-xs flex flex-col gap-1.5">
                  <span class="font-bold text-amber-900">Applicant: ${gig.applicant.displayName}</span>
                  <button id="review-applicant-btn-${gig.id}" class="w-full py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg shadow-xs cursor-pointer">
                    View Applicant Pop-up
                  </button>
                </div>
              ` : gig.status === 'active' ? `
                <button id="owner-complete-btn-${gig.id}" class="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5">
                  Mark Completed & Rate
                </button>
                <button id="owner-cancel-nav-btn-${gig.id}" class="w-full py-2 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5">
                  Cancel Gig Navigation
                </button>
              ` : `
                <div class="text-center text-xs font-semibold text-slate-500 bg-slate-100 py-1.5 rounded-xl">
                  Your Gig Post
                </div>
              `}
              <div class="grid grid-cols-2 gap-2">
                <button id="edit-btn-${gig.id}" class="py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1">
                  Edit
                </button>
                <button id="delete-btn-${gig.id}" class="py-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-semibold text-xs rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1">
                  Delete Post
                </button>
              </div>
            </div>
          ` : gig.status === 'open' ? `
            <button id="apply-btn-${gig.id}" class="mt-2 w-full py-2 ${isReferralInactive ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'} text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5">
              ${isReferralInactive ? 'Inactive — Approval Needed' : 'Apply to Gig'}
            </button>
          ` : gig.status === 'pending' ? `
            <div class="text-center text-xs font-semibold text-amber-800 bg-amber-50 py-2 rounded-xl border border-amber-200 mt-2">
              ${gig.applicant?.uid === currentUser.uid ? 'Waiting for Owner to Accept...' : 'Application Pending Owner Review'}
            </div>
          ` : gig.status === 'active' ? `
            <div class="flex flex-col gap-2 mt-2">
              <div class="text-center text-xs font-semibold text-emerald-700 bg-emerald-50 py-2 rounded-xl border border-emerald-200">
                In Progress (Waiting for Owner to Complete)
              </div>
              ${isSelectedActive ? `
                <button id="worker-cancel-nav-btn-${gig.id}" class="w-full py-2 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5">
                  Cancel Navigation (Give Reason)
                </button>
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;

      marker.bindPopup(popupContent);

      marker.on('popupopen', () => {
        const applyBtn = document.getElementById(`apply-btn-${gig.id}`);
        if (applyBtn) {
          applyBtn.onclick = () => handleApplyGig(gig);
        }

        const reviewApplicantBtn = document.getElementById(`review-applicant-btn-${gig.id}`);
        if (reviewApplicantBtn) {
          reviewApplicantBtn.onclick = () => {
            mapInstanceRef.current?.closePopup();
            setPendingApplicantModalGig(gig);
          };
        }

        const ownerCompleteBtn = document.getElementById(`owner-complete-btn-${gig.id}`);
        if (ownerCompleteBtn) {
          ownerCompleteBtn.onclick = () => {
            mapInstanceRef.current?.closePopup();
            setRatingGigTarget(gig);
            setActiveModal('rateGig');
          };
        }

        const ownerCancelNavBtn = document.getElementById(`owner-cancel-nav-btn-${gig.id}`);
        if (ownerCancelNavBtn) {
          ownerCancelNavBtn.onclick = () => {
            mapInstanceRef.current?.closePopup();
            setCancellingGigTarget({ gig, role: 'owner' });
            setCancelReasonText('');
          };
        }

        const workerCancelNavBtn = document.getElementById(`worker-cancel-nav-btn-${gig.id}`);
        if (workerCancelNavBtn) {
          workerCancelNavBtn.onclick = () => {
            mapInstanceRef.current?.closePopup();
            setCancellingGigTarget({ gig, role: 'worker' });
            setCancelReasonText('');
          };
        }

        const editBtn = document.getElementById(`edit-btn-${gig.id}`);
        if (editBtn) {
          editBtn.onclick = () => {
            mapInstanceRef.current?.closePopup();
            setEditingGigTarget(gig);
            setGigTitle(gig.title);
            setGigTrade(gig.workTrade);
            setGigDesc(gig.description);
            setGigExp(gig.experienceNeeded);
            setGigBudget(gig.budget);
            setGigLocationText(gig.locationName);
            setGigLat(gig.lat);
            setGigLon(gig.lon);
            setActiveModal('editGig');
          };
        }

        const deleteBtn = document.getElementById(`delete-btn-${gig.id}`);
        if (deleteBtn) {
          deleteBtn.onclick = () => {
            mapInstanceRef.current?.closePopup();
            setDeletingGigTarget(gig);
          };
        }
      });

      gigMarkersRef.current[gig.id] = marker;
    });
  }, [gigs, activeGig, currentUser, userCurrency, usersById, isReferralInactive]);

  // Render Glowing Face Selfie Markers for All Active Seekers on the Map
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    Object.values(seekerMarkersRef.current).forEach((m) => m.remove());
    seekerMarkersRef.current = {};

    const effectiveSeekers: SeekerProfile[] = seekers.filter(
      (s) => !(currentUser && s.uid === currentUser.uid && !isSeekingWork)
    );

    if (currentUser && isSeekingWork) {
      const myLat = seekerCustomCoords ? seekerCustomCoords.lat : locationState.lat;
      const myLon = seekerCustomCoords ? seekerCustomCoords.lon : locationState.lng;
      const existingIdx = effectiveSeekers.findIndex((s) => s.uid === currentUser.uid);
      const mySeekerEntry: SeekerProfile = {
        uid: currentUser.uid,
        displayName: currentUser.displayName || 'Seeker',
        faceSelfie: userFaceSelfie || undefined,
        photoURL: currentUser.photoURL || undefined,
        isSeekingWork: true,
        seekerTrade: seekerTrade || 'Handyman',
        seekerRate: seekerRate || '',
        seekerBio: seekerBio || '',
        seekerLocationName: seekerLocationName || 'Current Location',
        seekerLat: myLat,
        seekerLon: myLon,
        seekerExperiences: normalizeSeekerExperiences(seekerExperiences),
        seekerReferences: normalizeSeekerReferences(seekerReferences),
      };
      if (existingIdx >= 0) {
        effectiveSeekers[existingIdx] = mySeekerEntry;
      } else {
        effectiveSeekers.push(mySeekerEntry);
      }
    }

    effectiveSeekers
      .map((seeker) => ({
        seeker,
        distKm: getDistanceMeters(locationState.lat, locationState.lng, seeker.seekerLat, seeker.seekerLon) / 1000,
      }))
      .filter(({ seeker, distKm }) => {
        const isMe = Boolean(currentUser && seeker.uid === currentUser.uid);
        if (isMe) return true;
        if (seekerMaxDistanceKm !== null && distKm > seekerMaxDistanceKm) {
          return false;
        }
        return true;
      })
      .forEach(({ seeker, distKm }) => {
        const avatarPhoto = seeker.faceSelfie || seeker.photoURL;

        const seekerIcon = L.divIcon({
          className: 'custom-seeker-marker',
          html: generateSeekerMarkerHTML({
            uid: seeker.uid,
            displayName: seeker.displayName,
            faceSelfie: avatarPhoto,
            trade: seeker.seekerTrade,
            rate: seeker.seekerRate,
            currency: userCurrency,
          }),
          iconSize: [64, 72],
          iconAnchor: [32, 36],
        });

        const marker = L.marker([seeker.seekerLat, seeker.seekerLon], {
          icon: seekerIcon,
          zIndexOffset: 250,
        }).addTo(mapInstanceRef.current!);

        marker.on('click', () => {
          setShowMapNotifications(false);
          setSelectedMapSeeker({ ...seeker, distKm });
          setSeekerBoardHireMsg('');
        });

        seekerMarkersRef.current[seeker.uid] = marker;
      });
  }, [seekers, currentUser, isSeekingWork, userFaceSelfie, seekerTrade, seekerRate, seekerBio, seekerLocationName, seekerExperiences, seekerReferences, seekerCustomCoords, userCurrency, locationState.lat, locationState.lng, seekerMaxDistanceKm]);

  // Road Directions Driving Route between User Location and Active Gig
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }
    if (routeCasingRef.current) {
      routeCasingRef.current.remove();
      routeCasingRef.current = null;
    }

    if (activeGig && activeGig.status === 'active') {
      const userLat = locationState.lat;
      const userLng = locationState.lng;
      const gigLat = activeGig.lat;
      const gigLng = activeGig.lon;

      let isCancelled = false;

      const fetchRoute = async () => {
        try {
          const res = await fetch(
            `https://router.project-osrm.org/route/v1/driving/${userLng},${userLat};${gigLng},${gigLat}?overview=full&geometries=geojson&steps=true`
          );
          const data = await res.json();
          if (isCancelled || !mapInstanceRef.current) return;

          if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
            const primaryRoute = data.routes[0];
            const coords: [number, number][] = primaryRoute.geometry.coordinates.map(
              (c: [number, number]) => [c[1], c[0]]
            );

            // Turn-by-turn road direction steps
            const parsedSteps: RouteStep[] = [];
            if (primaryRoute.legs?.[0]?.steps) {
              primaryRoute.legs[0].steps.forEach((step: any) => {
                const maneuver = step.maneuver || {};
                const type = maneuver.type || '';
                const modifier = maneuver.modifier || '';
                const street = step.name ? `onto ${step.name}` : '';
                let text = '';

                if (type === 'depart') {
                  text = step.name ? `Head out on ${step.name}` : 'Head towards destination';
                } else if (type === 'arrive') {
                  text = 'Arrive at destination';
                } else if (type === 'turn') {
                  text = `Turn ${modifier || ''} ${street}`.trim();
                } else if (type === 'roundabout') {
                  text = `Take roundabout exit ${street}`.trim();
                } else if (modifier) {
                  text = `${modifier.charAt(0).toUpperCase() + modifier.slice(1)} ${street}`.trim();
                } else {
                  text = step.name ? `Continue on ${step.name}` : 'Continue on route';
                }

                if (text) {
                  parsedSteps.push({
                    instruction: text,
                    distance: Math.round(step.distance || 0),
                    modifier: modifier,
                    type: type,
                  });
                }
              });
            }

            setRouteSteps(parsedSteps);
            const distKm = (primaryRoute.distance / 1000).toFixed(1);
            const durMin = Math.max(1, Math.ceil(primaryRoute.duration / 60));
            setRouteDistance(`${distKm} km`);
            setRouteDuration(`${durMin} min`);

            // Outer dark casing line for high contrast over satellite and streets
            const casing = L.polyline(coords, {
              color: '#1e3a8a',
              weight: 8,
              opacity: 0.7,
              lineJoin: 'round',
              lineCap: 'round',
            }).addTo(mapInstanceRef.current);
            routeCasingRef.current = casing;

            // Inner vibrant highway route polyline
            const polyline = L.polyline(coords, {
              color: '#3b82f6',
              weight: 5,
              opacity: 0.95,
              lineJoin: 'round',
              lineCap: 'round',
            }).addTo(mapInstanceRef.current);
            routeLineRef.current = polyline;

            mapInstanceRef.current.fitBounds(polyline.getBounds(), { padding: [100, 100] });
            return;
          }
        } catch (err) {
          console.error('OSRM road directions route fetch failed, falling back:', err);
        }

        if (isCancelled || !mapInstanceRef.current) return;

        // Fallback straight line
        const fallbackLatLngs: [number, number][] = [
          [userLat, userLng],
          [gigLat, gigLng],
        ];
        const polyline = L.polyline(fallbackLatLngs, {
          color: '#10b981',
          weight: 5,
          dashArray: '8, 8',
        }).addTo(mapInstanceRef.current);
        routeLineRef.current = polyline;
        mapInstanceRef.current.fitBounds(polyline.getBounds(), { padding: [80, 80] });
      };

      fetchRoute();

      return () => {
        isCancelled = true;
      };
    }
  }, [activeGig?.id, activeGig?.status]);

  // Automatic arrival detection at destination (no buttons required)
  useEffect(() => {
    if (!activeGig || activeGig.status !== 'active') return;
    const dist = getDistanceMeters(locationState.lat, locationState.lng, activeGig.lat, activeGig.lon);
    if (dist <= 65 && !hasAnnouncedArrivedRef.current) {
      hasAnnouncedArrivedRef.current = true;
      setIsArrived(true);
      speakVoice('Arrived');
    }
  }, [locationState.lat, locationState.lng, activeGig]);

  const handleEndNavigation = () => {
    setActiveGig(null);
    setIsArrived(false);
    hasAnnouncedArrivedRef.current = false;
    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }
    if (routeCasingRef.current) {
      routeCasingRef.current.remove();
      routeCasingRef.current = null;
    }
    setRouteSteps([]);
    setRouteDistance('');
    setRouteDuration('');
  };

  const handleConfirmCancelNavigation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingGigTarget || !cancelReasonText.trim()) {
      showToast('Please provide a reason for cancelling navigation.', 'error');
      return;
    }

    setIsSubmittingCancel(true);
    const targetGig = cancellingGigTarget.gig;
    const role = cancellingGigTarget.role;

    try {
      const gigRef = doc(db, 'gigs', targetGig.id);
      await updateDoc(gigRef, {
        status: 'open',
        acceptedApplicant: null,
        applicant: null,
        cancellation: {
          reason: cancelReasonText.trim(),
          cancelledBy: role,
          cancelledByUid: currentUser?.uid || (role === 'owner' ? 'owner' : 'worker'),
          cancelledByName: currentUser?.displayName || (role === 'owner' ? 'Gig Owner' : 'Worker'),
          timestamp: Date.now(),
        }
      });

      if (activeGig?.id === targetGig.id) {
        handleEndNavigation();
        speakVoice('Navigation cancelled');
      }

      setCancellingGigTarget(null);
      setCancelReasonText('');
      showToast(`Navigation cancelled. Reason sent to the ${role === 'owner' ? 'worker' : 'gig owner'}.`, 'info');
    } catch (err) {
      console.error('Error cancelling navigation:', err);
      showToast('Failed to cancel navigation. Please try again.', 'error');
    } finally {
      setIsSubmittingCancel(false);
    }
  };

  const handleConfirmDeleteGig = async () => {
    if (!deletingGigTarget) return;
    setIsDeletingGig(true);
    const target = deletingGigTarget;
    try {
      await deleteDoc(doc(db, 'gigs', target.id));
      if (activeGig?.id === target.id) {
        handleEndNavigation();
      }
      if (selectedMarketGig?.id === target.id) {
        setSelectedMarketGig(null);
      }
      setDeletingGigTarget(null);
      showToast('Gig post deleted from the map.', 'success');
    } catch (err) {
      console.error('Error deleting gig:', err);
      showToast('Failed to delete gig post. Please try again.', 'error');
    } finally {
      setIsDeletingGig(false);
    }
  };

  const handleViewGigOnMap = (gig: GigPost) => {
    setActiveModal('none');
    setSelectedMarketGig(null);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([gig.lat, gig.lon], 16, { animate: true, duration: 1.2 });
      setTimeout(() => {
        const marker = gigMarkersRef.current[gig.id];
        if (marker) {
          marker.openPopup();
        }
      }, 1300);
    }
  };

  const handleViewSeekerOnMap = (seeker: SeekerProfile) => {
    setActiveModal('none');
    setShowMapNotifications(false);
    const distKm = getDistanceMeters(locationState.lat, locationState.lng, seeker.seekerLat, seeker.seekerLon) / 1000;
    if (seekerMaxDistanceKm !== null && distKm > seekerMaxDistanceKm) {
      setSeekerMaxDistanceKm(null);
    }
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([seeker.seekerLat, seeker.seekerLon], 16, { animate: true, duration: 1.0 });
      setTimeout(() => {
        setSelectedMapSeeker({ ...seeker, distKm });
        setSeekerBoardHireMsg('');
      }, 900);
    } else {
      setSelectedMapSeeker({ ...seeker, distKm });
      setSeekerBoardHireMsg('');
    }
  };

  const handleSaveSeekerStatus = async (enable: boolean) => {
    if (!currentUser) {
      setActiveModal('auth');
      return;
    }
    if (enable && isReferralInactive) {
      showToast('Your account is inactive until Main Admin approves your referral. You can browse freely, but cannot apply.', 'error');
      return;
    }

    const validExperiences = normalizeSeekerExperiences(seekerExperiences).slice(0, 5);
    const validReferences = normalizeSeekerReferences(seekerReferences).slice(0, 5);

    if (enable) {
      if (validExperiences.length < 1 && validReferences.length < 1) {
        const msg = 'Add at least 1 work experience (role & details) and 1 supporting reference (name, contact & endorsement note) to become a Seeker.';
        setSeekerFormError(msg);
        showToast(msg, 'error');
        return;
      }
      if (validExperiences.length < 1) {
        const msg = 'Please add at least 1 work experience (both Role / Job Title and Work Details) before becoming a Seeker.';
        setSeekerFormError(msg);
        showToast(msg, 'error');
        return;
      }
      if (validReferences.length < 1) {
        const msg = 'Please add at least 1 supporting reference (Name, Contact, and Supporting Note) before becoming a Seeker.';
        setSeekerFormError(msg);
        showToast(msg, 'error');
        return;
      }
    }

    setSeekerFormError(null);
    setIsUpdatingSeekerStatus(true);
    const now = Date.now();
    const targetLat = seekerCustomCoords?.lat ?? locationState.lat;
    const targetLon = seekerCustomCoords?.lon ?? locationState.lng;

    try {
      await setDoc(
        doc(db, 'users', currentUser.uid),
        {
          uid: currentUser.uid,
          displayName: currentUser.displayName || 'Seeker',
          photoURL: currentUser.photoURL || '',
          ...(userFaceSelfie ? { faceSelfie: userFaceSelfie } : {}),
          isSeekingWork: enable,
          seekerTrade: seekerTrade || 'Handyman',
          seekerRate: seekerRate.trim().slice(0, 40),
          seekerBio: seekerBio.trim().slice(0, 300),
          seekerLocationName: (seekerLocationName.trim() || 'Current Location').slice(0, 120),
          seekerLat: targetLat,
          seekerLon: targetLon,
          seekerUpdatedAt: now,
          ...(enable
            ? {
                seekerExperiences: validExperiences,
                seekerReferences: validReferences,
              }
            : {}),
        },
        { merge: true }
      );
      lastSeekerCoordsPushRef.current = { lat: targetLat, lng: targetLon, at: now };
      if (enable) {
        setSeekerExperiences(validExperiences);
        setSeekerReferences(validReferences);
      }
      setIsSeekingWork(enable);
      setShowSeekerEditor(false);
      setShowSeekerLocationSuggestions(false);

      if (enable) {
        setActiveModal('none');
        const distKm = getDistanceMeters(locationState.lat, locationState.lng, targetLat, targetLon) / 1000;
        const mySeekerObj: SeekerProfile & { distKm: number } = {
          uid: currentUser.uid,
          displayName: currentUser.displayName || 'Seeker',
          faceSelfie: userFaceSelfie || undefined,
          photoURL: currentUser.photoURL || undefined,
          isSeekingWork: true,
          seekerTrade: seekerTrade || 'Handyman',
          seekerRate: seekerRate.trim().slice(0, 40),
          seekerBio: seekerBio.trim().slice(0, 300),
          seekerLocationName: (seekerLocationName.trim() || 'Current Location').slice(0, 120),
          seekerLat: targetLat,
          seekerLon: targetLon,
          seekerUpdatedAt: now,
          seekerExperiences: validExperiences,
          seekerReferences: validReferences,
          distKm,
        };
        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([targetLat, targetLon], 16, { animate: true, duration: 1.0 });
          setTimeout(() => {
            setSelectedMapSeeker(mySeekerObj);
          }, 950);
        }
      }

      showToast(
        enable
          ? 'You are now Ready to be Hired! Your glowing face selfie is live on the map.'
          : 'Seeker status paused. Your marker returned to normal.',
        enable ? 'success' : 'info'
      );
    } catch (err) {
      console.error('Error updating seeker status:', err);
      showToast('Failed to update seeker status. Please try again.', 'error');
    } finally {
      setIsUpdatingSeekerStatus(false);
    }
  };

  const handleSendHireRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setActiveModal('auth');
      return;
    }
    if (isReferralInactive) {
      showToast('Account Inactive: Only Tenant-approved referrals can hire or apply. You can still browse.', 'error');
      return;
    }
    if (!hiringSeekerTarget || !hireMessage.trim()) return;
    setIsSendingHire(true);
    try {
      await updateDoc(doc(db, 'users', hiringSeekerTarget.uid), {
        hireRequest: {
          fromUid: currentUser.uid,
          fromName: currentUser.displayName || 'Employer',
          fromPhoto: userFaceSelfie || currentUser.photoURL || '',
          message: hireMessage.trim().slice(0, 500),
          requestedAt: Date.now(),
        },
      });
      const targetName = hiringSeekerTarget.displayName;
      setHiringSeekerTarget(null);
      setHireMessage('');
      showToast(`Hire request sent to ${targetName}!`, 'success');
    } catch (err) {
      console.error('Error sending hire request:', err);
      showToast('Failed to send hire request. Please try again.', 'error');
    } finally {
      setIsSendingHire(false);
    }
  };

  const handleApplyGig = async (gig: GigPost) => {
    if (!currentUser) {
      setActiveModal('auth');
      return;
    }
    if (isReferralInactive) {
      showToast('Account Inactive: Only Tenant-approved referrals can apply. You can scroll and browse freely.', 'error');
      return;
    }
    if (gig.userId === currentUser.uid) {
      showToast('You cannot apply to your own gig post.', 'error');
      return;
    }
    if (gig.status !== 'open') {
      showToast('This gig already has a pending application or is in progress.', 'info');
      return;
    }

    setSelectedMarketGig(null);
    setActiveModal('none');
    setApplyingGigId(gig.id);
    mapInstanceRef.current?.closePopup();

    try {
      const gigRef = doc(db, 'gigs', gig.id);
      const applicantInfo: GigApplicant = {
        uid: currentUser.uid,
        displayName: currentUser.displayName || 'Registered User',
        photoURL: userFaceSelfie || currentUser.photoURL || '',
        email: currentUser.email || '',
        appliedAt: Date.now(),
      };
      await updateDoc(gigRef, {
        status: 'pending',
        applicant: applicantInfo,
        declinedApplicantUid: null,
      });

      setPendingAppliedGigId(gig.id);
      setApplyingGigId(null);
      showToast(`Applied to "${gig.title}"! Navigation will start when the owner accepts.`, 'success');
    } catch (err) {
      console.error('Error applying to gig:', err);
      setApplyingGigId(null);
      showToast('Failed to submit application. Please try again.', 'error');
    }
  };

  const handleWithdrawApplication = async (gigId: string) => {
    try {
      const gigRef = doc(db, 'gigs', gigId);
      await updateDoc(gigRef, {
        status: 'open',
        applicant: null,
      });
      setPendingAppliedGigId(null);
      showToast('Application withdrawn.', 'info');
    } catch (err) {
      console.error('Error withdrawing application:', err);
      showToast('Failed to withdraw application.', 'error');
    }
  };

  const handleAcceptApplicant = async (gig: GigPost) => {
    if (!gig.applicant) return;
    try {
      const gigRef = doc(db, 'gigs', gig.id);
      await updateDoc(gigRef, {
        status: 'active',
        acceptedApplicant: gig.applicant,
        applicant: null,
        acceptedAt: Date.now(),
      });
      setPendingApplicantModalGig(null);
      showToast(`Accepted ${gig.applicant.displayName}! Navigation has started for the applicant.`, 'success');
    } catch (err) {
      console.error('Error accepting applicant:', err);
      showToast('Failed to accept applicant. Please try again.', 'error');
    }
  };

  const handleDeclineApplicant = async (gig: GigPost) => {
    const applicantUid = gig.applicant?.uid || '';
    try {
      const gigRef = doc(db, 'gigs', gig.id);
      await updateDoc(gigRef, {
        status: 'open',
        applicant: null,
        declinedApplicantUid: applicantUid,
        declinedAt: Date.now(),
      });
      setPendingApplicantModalGig(null);
      showToast('Applicant declined. Gig is open again.', 'info');
    } catch (err) {
      console.error('Error declining applicant:', err);
      showToast('Failed to decline applicant.', 'error');
    }
  };

  const handleRatingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingGigTarget) return;

    try {
      const gigRef = doc(db, 'gigs', ratingGigTarget.id);
      await updateDoc(gigRef, { 
        status: 'completed',
        rating: selectedRating 
      });
    } catch (err) {
      console.error('Error completing gig:', err);
    }

    if (activeGig?.id === ratingGigTarget.id) {
      handleEndNavigation();
    }

    setActiveModal('thankOwner');
  };

  const handleApproveReferral = async (targetId: string) => {
    if (!isMainAdmin) {
      showToast('Only Main Admin (timegig2026@gmail.com) can approve referrals.', 'error');
      return;
    }
    const targetRefItem = tenantReferrals.find(r => r.id === targetId) || (selectedReferralDetail?.id === targetId ? selectedReferralDetail : null);
    const isUserSubPlan = Boolean(
      targetRefItem?.chosenPlan === 'user_sub' ||
      targetRefItem?.requestType === 'user_sub' ||
      targetRefItem?.isUserSub
    );
    const grantsTenantAccess = !isUserSubPlan && Boolean(
      targetRefItem?.chosenPlan === 'tenant_sub' ||
      targetRefItem?.requestType === 'tenant_sub' ||
      targetRefItem?.requestType === 'tenant_unlock' ||
      targetRefItem?.requestType === 'main_tenant_join' ||
      targetRefItem?.referredViaMainTenant
    );
    const now = Date.now();
    const expiresAt = now + THIRTY_DAYS_MS;

    setTenantReferrals(prev =>
      prev.map(r =>
        r.id === targetId
          ? {
              ...r,
              status: 'approved',
              isFrozen: false,
              ...(grantsTenantAccess ? { tenantSubExpiresAt: expiresAt } : {}),
              ...(isUserSubPlan ? { isUserSub: true, userSubExpiresAt: expiresAt } : {}),
            }
          : r
      )
    );
    if (selectedReferralDetail?.id === targetId) {
      setSelectedReferralDetail(prev =>
        prev
          ? {
              ...prev,
              status: 'approved',
              isFrozen: false,
              ...(grantsTenantAccess ? { tenantSubExpiresAt: expiresAt } : {}),
              ...(isUserSubPlan ? { isUserSub: true, userSubExpiresAt: expiresAt } : {}),
            }
          : null
      );
    }
    if (currentUser && targetRefItem?.applicantUid === currentUser.uid) {
      setReferralApprovalStatus('approved');
      if (grantsTenantAccess) {
        setTenantVerificationStatus('approved');
        setTenantSubExpiresAt(expiresAt);
        setSelectedSubscriptionPlan('tenant_sub');
      } else if (isUserSubPlan) {
        setUserSubVerificationStatus('approved');
        setUserSubExpiresAt(expiresAt);
        setIsUserSubActive(true);
        setSelectedSubscriptionPlan('user_sub');
      }
    }
    showToast(
      grantsTenantAccess
        ? 'Approved! Tenant Sub unlocked with a 30-day countdown timer and User Sub hidden.'
        : isUserSubPlan
          ? 'Approved! User Sub activated with a 30-day countdown timer and Tenant Sub hidden.'
          : 'Referral approved! User is now active and can apply in the app.',
      'success'
    );
    try {
      await updateDoc(doc(db, 'tenantReferrals', targetId), {
        status: 'approved',
        isFrozen: false,
        ...(grantsTenantAccess ? { tenantSubStartedAt: now, tenantSubExpiresAt: expiresAt } : {}),
        ...(isUserSubPlan ? { isUserSub: true, userSubStartedAt: now, userSubExpiresAt: expiresAt } : {}),
      });
      if (targetRefItem?.applicantUid) {
        await setDoc(
          doc(db, 'users', targetRefItem.applicantUid),
          {
            referralApprovalStatus: 'approved',
            ...(targetRefItem.referredViaMainTenant ? { referredViaMainTenant: true } : {}),
            ...(targetRefItem.parentTenantUid ? { parentTenantUid: targetRefItem.parentTenantUid } : {}),
            ...(grantsTenantAccess
              ? {
                  tenantVerificationStatus: 'approved',
                  userSubVerificationStatus: 'none',
                  selectedSubscriptionPlan: 'tenant_sub',
                  accountMode: 'tenant_sub',
                  tenantSubStartedAt: now,
                  tenantSubExpiresAt: expiresAt,
                  userSubExpiresAt: null,
                }
              : isUserSubPlan
                ? {
                    userSubVerificationStatus: 'approved',
                    tenantVerificationStatus: 'none',
                    selectedSubscriptionPlan: 'user_sub',
                    accountMode: 'user_sub',
                    userSubStartedAt: now,
                    userSubExpiresAt: expiresAt,
                    tenantSubExpiresAt: null,
                  }
                : {}),
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.warn('Firestore update for referral:', err);
      showToast('Permission error: Only Main Admin can approve referrals in Firestore.', 'error');
    }
  };

  const handleRejectReferral = async (targetId: string) => {
    if (!isMainAdmin) {
      showToast('Only Main Admin (timegig2026@gmail.com) can reject referrals.', 'error');
      return;
    }
    const targetRefItem = tenantReferrals.find(r => r.id === targetId) || (selectedReferralDetail?.id === targetId ? selectedReferralDetail : null);
    const isUserSubPlan = Boolean(
      targetRefItem?.chosenPlan === 'user_sub' ||
      targetRefItem?.requestType === 'user_sub' ||
      targetRefItem?.isUserSub
    );
    const isTenantUnlock = !isUserSubPlan && Boolean(
      targetRefItem?.chosenPlan === 'tenant_sub' ||
      targetRefItem?.requestType === 'tenant_sub' ||
      targetRefItem?.requestType === 'tenant_unlock' ||
      targetRefItem?.requestType === 'main_tenant_join' ||
      targetRefItem?.referredViaMainTenant
    );
    setTenantReferrals(prev => prev.map(r => r.id === targetId ? { ...r, status: 'rejected' } : r));
    if (selectedReferralDetail?.id === targetId) {
      setSelectedReferralDetail(prev => prev ? { ...prev, status: 'rejected' } : null);
    }
    if (currentUser && targetRefItem?.applicantUid === currentUser.uid) {
      if (isTenantUnlock) setTenantVerificationStatus('rejected');
      else if (isUserSubPlan) setUserSubVerificationStatus('rejected');
      else setReferralApprovalStatus('rejected');
    }
    showToast('Submission rejected. Referral remains inactive and can resubmit clear ID photos.', 'info');
    try {
      await updateDoc(doc(db, 'tenantReferrals', targetId), { status: 'rejected' });
      if (targetRefItem?.applicantUid) {
        await setDoc(
          doc(db, 'users', targetRefItem.applicantUid),
          isTenantUnlock
            ? { tenantVerificationStatus: 'rejected', referralApprovalStatus: 'rejected' }
            : isUserSubPlan
              ? { userSubVerificationStatus: 'rejected', referralApprovalStatus: 'rejected' }
              : { referralApprovalStatus: 'rejected' },
          { merge: true }
        );
      }
      if (targetRefItem?.parentTenantUid && !targetRefItem?.invitedViaUserSub) {
        const parentUid = targetRefItem.parentTenantUid;
        const siblings = tenantReferrals.filter(
          (r) =>
            r.id !== targetId &&
            r.status !== 'rejected' &&
            r.applicantUid !== parentUid &&
            (r.parentTenantUid === parentUid || r.tenantId === `tenant_${parentUid}`)
        );
        const nextTenantCount = siblings.filter(isReferralTenantSub).length;
        const nextUserSubCount = siblings.filter(isReferralUserSub).length;
        await updateDoc(doc(db, 'users', parentUid), {
          referralTenantCount: nextTenantCount,
          referralUserSubCount: nextUserSubCount,
        }).catch(() => {});
      }
    } catch (err) {
      console.warn('Firestore update for referral:', err);
    }
  };

  const handleToggleFreezeReferral = async (targetId: string, currentFrozenState?: boolean) => {
    if (!isMainAdmin) {
      showToast('Only Main Admin (timegig2026@gmail.com) can freeze or unfreeze referrals.', 'error');
      return;
    }
    const newFrozenState = !currentFrozenState;
    setTenantReferrals(prev => prev.map(r => r.id === targetId ? { ...r, isFrozen: newFrozenState } : r));
    if (selectedReferralDetail?.id === targetId) {
      setSelectedReferralDetail(prev => prev ? { ...prev, isFrozen: newFrozenState } : null);
    }
    showToast(newFrozenState ? 'Referral account has been frozen.' : 'Referral account has been unfrozen.', newFrozenState ? 'info' : 'success');
    try {
      await updateDoc(doc(db, 'tenantReferrals', targetId), { isFrozen: newFrozenState });
    } catch (err) {
      console.warn('Firestore update for referral freeze state:', err);
    }
  };

  const submitPlanVerification = async ({
    targetPlan,
    frontImage,
    backImage,
    singleSided,
    phoneText,
    locationText,
    setBusy,
    onSuccess,
  }: {
    targetPlan: 'tenant_sub' | 'user_sub';
    frontImage: string | null;
    backImage: string | null;
    singleSided: boolean;
    phoneText: string;
    locationText: string;
    setBusy: (val: boolean) => void;
    onSuccess?: () => void;
  }) => {
    if (!currentUser) {
      showToast('Please sign in first to submit your ID verification.', 'info');
      setActiveModal('auth');
      return;
    }

    const otherPlanLocked =
      !isMainAdmin &&
      selectedSubscriptionPlan !== 'none' &&
      selectedSubscriptionPlan !== targetPlan &&
      (selectedSubscriptionPlan === 'tenant_sub'
        ? tenantVerificationStatus === 'pending' || tenantVerificationStatus === 'approved'
        : userSubVerificationStatus === 'pending' || userSubVerificationStatus === 'approved');

    if (otherPlanLocked) {
      showToast(
        `You can only choose one plan. ${selectedSubscriptionPlan === 'tenant_sub' ? 'Tenant Sub' : 'User Sub'} is already active or pending.`,
        'error'
      );
      return;
    }

    if (!frontImage || (!singleSided && !backImage)) {
      showToast(
        singleSided
          ? 'Please capture or upload the front photo of your ID document.'
          : 'Please capture or upload both the Front and Back of your ID document.',
        'error'
      );
      return;
    }

    setBusy(true);
    const referralDocId = `referral_${currentUser.uid}`;
    const todayStr = new Date().toISOString().split('T')[0];
    const now = Date.now();
    const isTenantChoice = targetPlan === 'tenant_sub';

    try {
      let capturedRefCode = pendingReferralCode.trim();
      try {
        capturedRefCode = capturedRefCode || localStorage.getItem('timegig_pending_ref_code') || '';
      } catch {}

      const [existingRefSnap, existingUserSnap] = await Promise.all([
        getDoc(doc(db, 'tenantReferrals', referralDocId)).catch(() => null),
        getDoc(doc(db, 'users', currentUser.uid)).catch(() => null),
      ]);
      const existingRefData = existingRefSnap?.exists() ? existingRefSnap.data() : undefined;
      const existingUserData = existingUserSnap?.exists() ? existingUserSnap.data() : undefined;

      const fallbackSourceCode =
        capturedRefCode ||
        myReferralSourceCode ||
        (typeof existingRefData?.tenantId === 'string' ? existingRefData.tenantId : '') ||
        (typeof existingUserData?.referralSourceCode === 'string' ? existingUserData.referralSourceCode : '');

      const parsedRef = parseReferralCode(fallbackSourceCode);
      const isViaMain = Boolean(
        parsedRef.isMainTenantLink ||
        myReferredViaMainTenant ||
        existingRefData?.referredViaMainTenant ||
        existingUserData?.referredViaMainTenant
      );
      const rawParentUid =
        (parsedRef.parentUid && parsedRef.parentUid !== currentUser.uid ? parsedRef.parentUid : '') ||
        (myParentTenantUid && myParentTenantUid !== currentUser.uid ? myParentTenantUid : '') ||
        (typeof existingRefData?.parentTenantUid === 'string' && existingRefData.parentTenantUid !== currentUser.uid
          ? existingRefData.parentTenantUid
          : '') ||
        (typeof existingUserData?.parentTenantUid === 'string' && existingUserData.parentTenantUid !== currentUser.uid
          ? existingUserData.parentTenantUid
          : '');
      const safeParentUid = rawParentUid;
      const isViaUserSubLink = Boolean(
        parsedRef.isUserSubLink ||
        myInvitedViaUserSub ||
        existingRefData?.invitedViaUserSub ||
        existingUserData?.invitedViaUserSub
      );

      let shouldIncrementTenantCount = false;
      let shouldIncrementUserSubCount = false;
      let shouldIncrementUserSubInviter = false;

      if (safeParentUid && !isMainAdmin) {
        const alreadyCountedSamePlan = Boolean(
          existingRefData?.countedForParentUid === safeParentUid &&
          existingRefData?.countedPlan === targetPlan &&
          existingRefData?.status !== 'rejected'
        );

        if (!alreadyCountedSamePlan) {
          if (isViaUserSubLink) {
            shouldIncrementUserSubInviter = true;
          } else {
            const parentSnap = await getDoc(doc(db, 'users', safeParentUid)).catch(() => null);
            const parentData = parentSnap?.exists() ? parentSnap.data() : undefined;
            const parentIsCappedTenant = Boolean(
              parentData?.referredViaMainTenant &&
              parentData?.tenantVerificationStatus === 'approved'
            );
            if (parentIsCappedTenant) {
              const usedTenantCount = typeof parentData?.referralTenantCount === 'number' ? parentData.referralTenantCount : 0;
              const usedUserSubCount = typeof parentData?.referralUserSubCount === 'number' ? parentData.referralUserSubCount : 0;
              if (isTenantChoice && usedTenantCount >= REFERRAL_TENANT_MAX_TENANTS) {
                showToast(
                  `Referral limit reached: This Tenant already has ${REFERRAL_TENANT_MAX_TENANTS}/${REFERRAL_TENANT_MAX_TENANTS} Tenant Sub signups.`,
                  'error'
                );
                setBusy(false);
                return;
              }
              if (!isTenantChoice && usedUserSubCount >= REFERRAL_TENANT_MAX_USER_SUBS) {
                showToast(
                  `Referral limit reached: This Tenant already has ${REFERRAL_TENANT_MAX_USER_SUBS}/${REFERRAL_TENANT_MAX_USER_SUBS} User Sub signups.`,
                  'error'
                );
                setBusy(false);
                return;
              }
            }
            if (isTenantChoice) {
              shouldIncrementTenantCount = true;
            } else {
              shouldIncrementUserSubCount = true;
            }
          }
        }
      }

      const resolvedTenantId =
        fallbackSourceCode ||
        (isViaMain ? 'main_tenant' : safeParentUid ? `${isViaUserSubLink ? 'user' : 'tenant'}_${safeParentUid}` : '');

      await setDoc(
        doc(db, 'tenantReferrals', referralDocId),
        {
          applicantUid: currentUser.uid,
          requestType: targetPlan,
          chosenPlan: targetPlan,
          idLayoutMode: singleSided ? 'front_only' : 'front_and_back',
          isUserSub: !isTenantChoice,
          referredViaMainTenant: isViaMain,
          ...(safeParentUid ? { parentTenantUid: safeParentUid } : {}),
          ...(isViaUserSubLink && safeParentUid ? { parentUserSubUid: safeParentUid, invitedViaUserSub: true } : {}),
          ...(resolvedTenantId ? { tenantId: resolvedTenantId } : {}),
          ...(safeParentUid ? { countedForParentUid: safeParentUid, countedPlan: targetPlan } : {}),
          name: currentUser.displayName || 'Applicant',
          email: currentUser.email || '',
          phone: phoneText.trim() || 'Not provided',
          location: locationText.trim() || seekerLocationName || 'Local Area',
          photoURL: userFaceSelfie || currentUser.photoURL || '',
          idFrontImage: frontImage,
          idBackImage: singleSided ? '' : (backImage || ''),
          networkTier: isTenantChoice
            ? (isViaMain ? 'Tenant Sub (via Main Tenant Link)' : 'Tenant Sub (ID Verification)')
            : (isViaMain ? 'User Sub (via Main Tenant Link)' : isViaUserSubLink ? 'User Sub (via User Sub Link)' : 'User Sub (ID Verification)'),
          commissionEarned: '0.00',
          status: 'pending',
          isFrozen: false,
          date: todayStr,
          createdAtMs: now,
          createdAt: serverTimestamp(),
        },
        { merge: true }
      );

      await setDoc(
        doc(db, 'users', currentUser.uid),
        {
          selectedSubscriptionPlan: targetPlan,
          tenantReferralId: referralDocId,
          ...(isViaMain ? { referredViaMainTenant: true } : {}),
          ...(safeParentUid ? { parentTenantUid: safeParentUid } : {}),
          ...(resolvedTenantId ? { referralSourceCode: resolvedTenantId } : {}),
          ...(isViaUserSubLink ? { invitedViaUserSub: true } : {}),
          ...(isTenantChoice
            ? { tenantVerificationStatus: 'pending' }
            : { userSubVerificationStatus: 'pending' }),
        },
        { merge: true }
      );

      if (safeParentUid) {
        if (shouldIncrementTenantCount) {
          await updateDoc(doc(db, 'users', safeParentUid), {
            referralTenantCount: increment(1),
          }).catch(() => {});
        } else if (shouldIncrementUserSubCount) {
          await updateDoc(doc(db, 'users', safeParentUid), {
            referralUserSubCount: increment(1),
          }).catch(() => {});
        } else if (shouldIncrementUserSubInviter) {
          await updateDoc(doc(db, 'users', safeParentUid), {
            userSubInviteCount: increment(1),
          }).catch(() => {});
        }
      }

      if (isViaMain) setMyReferredViaMainTenant(true);
      if (safeParentUid) setMyParentTenantUid(safeParentUid);
      if (resolvedTenantId) setMyReferralSourceCode(resolvedTenantId);
      if (isViaUserSubLink) setMyInvitedViaUserSub(true);

      setSelectedSubscriptionPlan(targetPlan);
      try {
        localStorage.setItem('timegig_selected_plan', targetPlan);
      } catch {}

      if (isTenantChoice) {
        setTenantVerificationStatus('pending');
      } else {
        setUserSubVerificationStatus('pending');
      }

      showToast(
        isTenantChoice
          ? 'ID submitted for Tenant Sub! Waiting for approval in Referrals.'
          : 'ID submitted for User Sub! Waiting for approval in Referrals.',
        'success'
      );
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Error submitting plan ID verification:', err);
      showToast('Failed to submit ID documents. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitTenantVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitPlanVerification({
      targetPlan: 'tenant_sub',
      frontImage: tenantIdFrontImage,
      backImage: tenantIdBackImage,
      singleSided: tenantIdSingleSided,
      phoneText: tenantVerifyPhone,
      locationText: tenantVerifyLocation,
      setBusy: setIsSubmittingTenantVerify,
    });
  };

  const handleSubmitUserSubVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitPlanVerification({
      targetPlan: 'user_sub',
      frontImage: userSubIdFrontImage,
      backImage: userSubIdBackImage,
      singleSided: userSubIdSingleSided,
      phoneText: userSubVerifyPhone,
      locationText: userSubVerifyLocation,
      setBusy: setIsSubmittingUserSubVerify,
    });
  };

  const handleSubmitPlanModalVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planChoiceDraft) return;
    await submitPlanVerification({
      targetPlan: planChoiceDraft,
      frontImage: planIdFrontImage,
      backImage: planIdBackImage,
      singleSided: planIdSingleSided,
      phoneText: planVerifyPhone,
      locationText: planVerifyLocation,
      setBusy: setIsSubmittingPlanVerify,
      onSuccess: () => {
        setShowPlanSelectionModal(false);
        handleContinueAfterSelfie();
      },
    });
  };

  const handleDeactivateUserSub = async () => {
    setIsUserSubActive(false);
    setUserSubExpiresAt(null);
    setUserSubVerificationStatus('none');
    setSelectedSubscriptionPlan('none');
    try {
      localStorage.removeItem('timegig_user_sub_active');
      localStorage.removeItem('timegig_user_sub_expires_at');
      localStorage.removeItem('timegig_selected_plan');
    } catch {}

    if (currentUser) {
      setDoc(
        doc(db, 'users', currentUser.uid),
        {
          accountMode: 'standard',
          selectedSubscriptionPlan: 'none',
          userSubVerificationStatus: 'none',
          userSubExpiresAt: null,
        },
        { merge: true }
      ).catch(() => {});

      if (!isMainAdmin) {
        updateDoc(doc(db, 'tenantReferrals', `referral_${currentUser.uid}`), {
          isUserSub: false,
        }).catch(() => {});
      }
    }
    showToast('Exited User Sub mode.', 'info');
  };

  const handleGoogleSignIn = async () => {
    if (!termsAccepted) {
      setTermsAccepted(true);
    }
    if (isSigningIn) return;
    setAuthError(null);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const msg = 'You appear to be offline. Please reconnect to the internet and try again.';
      setAuthError(msg);
      showToast(msg, 'error');
      return;
    }

    setIsSigningIn(true);
    welcomedSessionUidRef.current = null;
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('email');
      provider.addScope('profile');
      provider.setCustomParameters({
        prompt: 'select_account',
        ...(manualEmailInput.trim() ? { login_hint: manualEmailInput.trim() } : {}),
      });

      try {
        await signInWithPopup(auth, provider);
      } catch (firstErr: any) {
        // Fall back to signInWithRedirect when popup is blocked, unsupported in environment, or interrupted
        const fallbackCodes = [
          'auth/popup-blocked',
          'auth/operation-not-supported-in-this-environment',
          'auth/cancelled-popup-request',
          'auth/popup-closed-by-user',
        ];
        if (fallbackCodes.includes(firstErr?.code)) {
          console.warn(`signInWithPopup not completed (${firstErr?.code}), attempting signInWithRedirect fallback...`);
          try {
            await signInWithRedirect(auth, provider);
            return;
          } catch (redirectErr: any) {
            throw redirectErr;
          }
        }
        if (firstErr?.code === 'auth/network-request-failed' && !auth.currentUser) {
          await new Promise((resolve) => setTimeout(resolve, 750));
          await signInWithPopup(auth, provider);
        } else {
          throw firstErr;
        }
      }

      setAuthError(null);
      setActiveModal('none');
    } catch (err: any) {
      if (auth.currentUser) {
        setAuthError(null);
        setActiveModal('none');
        return;
      }

      // Display the actual Firebase error code and message
      const errorCode = err?.code ? `[${err.code}] ` : '';
      const rawMessage = err?.message || 'Unable to sign in with Google. Please try again.';
      const formattedError = `${errorCode}${rawMessage}`;

      console.error('Firebase Google Sign-In error:', err);
      setAuthError(formattedError);
      showToast(formattedError, 'error');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignInWithRedirect = async () => {
    if (!termsAccepted) {
      setTermsAccepted(true);
    }
    if (isSigningIn) return;
    setAuthError(null);
    setIsSigningIn(true);
    welcomedSessionUidRef.current = null;
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('email');
      provider.addScope('profile');
      provider.setCustomParameters({
        prompt: 'select_account',
        ...(manualEmailInput.trim() ? { login_hint: manualEmailInput.trim() } : {}),
      });
      await signInWithRedirect(auth, provider);
    } catch (err: any) {
      const errorCode = err?.code ? `[${err.code}] ` : '';
      const rawMessage = err?.message || 'Unable to sign in with Google redirect. Please try again.';
      const formattedError = `${errorCode}${rawMessage}`;
      console.error('Firebase Google Sign-In redirect error:', err);
      setAuthError(formattedError);
      showToast(formattedError, 'error');
      setIsSigningIn(false);
    }
  };

  const handleManualAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!termsAccepted) {
      const msg = 'Please accept the Terms and Conditions to continue.';
      setAuthError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!manualEmailInput.trim() || !manualPasswordInput.trim()) return;
    setIsManualSigningIn(true);
    setAuthError(null);
    try {
      if (isSignUpMode) {
        const cred = await createUserWithEmailAndPassword(auth, manualEmailInput.trim(), manualPasswordInput);
        if (manualNameInput.trim()) {
          await updateProfile(cred.user, { displayName: manualNameInput.trim() });
        }
        showToast('Account created successfully!', 'success');
      } else {
        await signInWithEmailAndPassword(auth, manualEmailInput.trim(), manualPasswordInput);
        showToast('Signed in successfully!', 'success');
      }
      setActiveModal('none');
      setManualEmailInput('');
      setManualPasswordInput('');
      setManualNameInput('');
    } catch (err: any) {
      const errorCode = err?.code ? `[${err.code}] ` : '';
      const msg = `${errorCode}${err?.message || 'Authentication failed. Please check your details.'}`;
      setAuthError(msg);
      showToast(msg, 'error');
    } finally {
      setIsManualSigningIn(false);
    }
  };



  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setActiveModal('menu');
      showToast('Successfully signed out.', 'info');
    } catch (err) {
      console.warn('Sign Out error:', err);
    }
  };

  const handleContinueAfterSelfie = () => {
    if (pendingWelcomeTypeRef.current === 'new') {
      pendingWelcomeTypeRef.current = null;
      setGuideGreetingMode('new');
      setGuideStep(0);
      setShowAppGuide(true);
      return;
    }
    if (pendingWelcomeTypeRef.current === 'returning' && pendingWelcomeUserRef.current) {
      const welcomeUser = pendingWelcomeUserRef.current;
      pendingWelcomeTypeRef.current = null;
      setWelcomeBackBanner(welcomeUser);
      showToast(`Welcome back to TimeGiG, ${welcomeUser.displayName}!`, 'success');
      return;
    }
    if (!currentUser) {
      let alreadyGuided = false;
      try {
        alreadyGuided = localStorage.getItem('timegig_guide_completed') === '1';
      } catch {}
      if (!alreadyGuided) {
        setGuideGreetingMode('new');
        setGuideStep(0);
        setShowAppGuide(true);
      }
    }
  };

  const handleCompleteAppGuide = () => {
    setShowAppGuide(false);
    try {
      localStorage.setItem('timegig_guide_completed', '1');
    } catch {}
    if (currentUser) {
      setDoc(
        doc(db, 'users', currentUser.uid),
        { hasCompletedGuide: true },
        { merge: true }
      ).catch(() => {});
    }
  };

  const handleSaveFaceSelfie = async (dataUrl: string) => {
    if (userFaceSelfie && selfieCapturedAt && Date.now() - selfieCapturedAt < SELFIE_UPDATE_COOLDOWN_MS) {
      const unlockDate = new Date(selfieCapturedAt + SELFIE_UPDATE_COOLDOWN_MS).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      showToast(`Face selfie can only be updated once a month. Next update: ${unlockDate}.`, 'error');
      return;
    }

    const capturedNow = Date.now();
    if (currentUser) {
      try {
        await setDoc(
          doc(db, 'users', currentUser.uid),
          {
            uid: currentUser.uid,
            faceSelfie: dataUrl,
            selfieCapturedAt: capturedNow,
          },
          { merge: true }
        );
        updateDoc(doc(db, 'tenantReferrals', `referral_${currentUser.uid}`), {
          photoURL: dataUrl,
        }).catch(() => {});
      } catch (err: any) {
        if (err?.code === 'permission-denied') {
          showToast('Face selfie can only be updated once a month.', 'error');
          setShowSelfieModal(false);
          return;
        }
        handleFirestoreError(err, OperationType.WRITE, `users/${currentUser.uid}`);
      }
    }

    setUserFaceSelfie(dataUrl);
    setSelfieCapturedAt(capturedNow);
    userFaceSelfieRef.current = dataUrl;
    try {
      localStorage.setItem('user_face_selfie', dataUrl);
      localStorage.setItem('user_face_selfie_captured_at', String(capturedNow));
      if (currentUser) {
        localStorage.setItem(`user_face_selfie_${currentUser.uid}`, dataUrl);
        localStorage.setItem(`user_face_selfie_captured_at_${currentUser.uid}`, String(capturedNow));
        localStorage.removeItem('user_face_selfie_guest_captured');
      } else {
        localStorage.setItem('user_face_selfie_guest_captured', '1');
      }
    } catch {}

    setShowSelfieModal(false);
    setIsNewUserSelfiePrompt(false);
    showToast('Face selfie saved! It is now your live location (next update in 30 days).', 'success');

    const isAdminUser = Boolean(
      currentUser && currentUser.email?.toLowerCase() === MAIN_ADMIN_EMAIL
    );
    const hasLockedPlan =
      selectedSubscriptionPlan !== 'none' ||
      tenantVerificationStatus !== 'none' ||
      userSubVerificationStatus !== 'none';

    if (!isAdminUser && !hasLockedPlan) {
      setPlanChoiceDraft(null);
      setPlanChoiceStep('choose');
      setShowPlanSelectionModal(true);
      return;
    }

    handleContinueAfterSelfie();
  };

  // Fetch search suggestions when typing in main search
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(searchQuery)}`);
        const data = await res.json();
        setSuggestions(data || []);
        setShowSuggestions(true);
      } catch (err) {
        console.error('Autocomplete error:', err);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch suggestions when typing in gig location input
  useEffect(() => {
    if (!gigLocationText.trim() || gigLocationText.length < 2) {
      setGigLocationSuggestions([]);
      setShowGigSuggestions(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(gigLocationText)}`);
        const data = await res.json();
        setGigLocationSuggestions(data || []);
        setShowGigSuggestions(true);
      } catch (err) {
        console.error('Gig location autocomplete error:', err);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [gigLocationText]);

  // Fetch suggestions when typing in Neighborhood / Area in Seeker form
  useEffect(() => {
    if (!showSeekerLocationSuggestions || !seekerLocationName.trim() || seekerLocationName.length < 2) {
      setSeekerLocationSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(seekerLocationName)}`);
        const data = await res.json();
        setSeekerLocationSuggestions(data || []);
      } catch (err) {
        console.error('Seeker location autocomplete error:', err);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [seekerLocationName, showSeekerLocationSuggestions]);

  const handleSelectSuggestion = (item: Suggestion) => {
    const latNum = parseFloat(item.lat);
    const lonNum = parseFloat(item.lon);

    setSearchQuery(item.display_name);
    setShowSuggestions(false);

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([latNum, lonNum], 16, { animate: true, duration: 1.5 });

      if (searchMarkerRef.current) {
        searchMarkerRef.current.setLatLng([latNum, lonNum]);
      } else {
        searchMarkerRef.current = L.marker([latNum, lonNum]).addTo(mapInstanceRef.current);
      }
      searchMarkerRef.current.bindPopup(item.display_name).openPopup();
    }
  };

  const handleRecenter = () => {
    if (mapInstanceRef.current && locationState.lat && locationState.lng) {
      mapInstanceRef.current.flyTo([locationState.lat, locationState.lng], 16, { animate: true, duration: 1.5 });
    }
  };

  const handleZoomIn = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.zoomIn();
    }
  };

  const handleZoomOut = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.zoomOut();
    }
  };

  const handleCreateGigSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setActiveModal('auth');
      return;
    }
    if (!gigTitle.trim() || !gigDesc.trim() || !gigBudget.trim()) {
      showToast('Please fill in all required fields.', 'error');
      return;
    }

    try {
      const newGigData = {
        title: gigTitle,
        workTrade: gigTrade,
        description: gigDesc,
        experienceNeeded: gigExp,
        locationName: gigLocationText || 'Current Area',
        lat: gigLat,
        lon: gigLon,
        budget: gigBudget,
        currency: userCurrency.code,
        status: 'open',
        userId: currentUser.uid,
        ownerName: currentUser.displayName || 'Gig Owner',
        ownerPhoto: userFaceSelfie || currentUser.photoURL || '',
        createdAt: serverTimestamp(),
      };

      const docRef = await addDoc(collection(db, 'gigs'), newGigData);
      const createdGig: GigPost = {
        id: docRef.id,
        ...newGigData,
        status: 'open',
      };

      setLatestCreatedGig(createdGig);
      setActiveModal('congratsGig');
      setGigTitle('');
      setGigDesc('');
      setGigBudget('');
      setGigLocationText('');

      if (mapInstanceRef.current) {
        mapInstanceRef.current.flyTo([gigLat, gigLon], 16, { animate: true, duration: 1.5 });
      }
    } catch (err) {
      console.error('Error creating gig:', err);
      showToast('Failed to publish gig. Please try again.', 'error');
    }
  };

  const handleEditGigSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGigTarget) return;

    try {
      const gigRef = doc(db, 'gigs', editingGigTarget.id);
      await updateDoc(gigRef, {
        title: gigTitle,
        workTrade: gigTrade,
        description: gigDesc,
        experienceNeeded: gigExp,
        budget: gigBudget,
        currency: userCurrency.code,
        locationName: gigLocationText,
        lat: gigLat,
        lon: gigLon,
        ...(currentUser ? {
          ownerName: currentUser.displayName || editingGigTarget.ownerName || 'Gig Owner',
          ownerPhoto: userFaceSelfie || currentUser.photoURL || editingGigTarget.ownerPhoto || '',
        } : {}),
      });

      setActiveModal('none');
      setEditingGigTarget(null);
      showToast('Gig post updated successfully!', 'success');
    } catch (err) {
      console.error('Error updating gig:', err);
      showToast('Failed to update gig post.', 'error');
    }
  };

  const handleSellImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 480;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);
        setSellImage(compressed);
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSellItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setActiveModal('auth');
      return;
    }
    if (!sellTitle.trim() || !sellPrice.trim() || !sellDesc.trim()) {
      showToast('Please fill in title, price, and description.', 'error');
      return;
    }

    setIsSellingItem(true);
    try {
      await addDoc(collection(db, 'marketplaceItems'), {
        title: sellTitle.trim().slice(0, 140),
        category: sellCategory,
        price: sellPrice.trim().slice(0, 40),
        currency: userCurrency.code,
        location: (sellLocation.trim() || 'Local Area').slice(0, 120),
        description: sellDesc.trim().slice(0, 2000),
        image: sellImage || '',
        seller: currentUser.displayName || 'Seller',
        sellerPhoto: userFaceSelfie || currentUser.photoURL || '',
        userId: currentUser.uid,
        createdAt: serverTimestamp(),
      });

      setSellTitle('');
      setSellCategory('Electronics');
      setSellPrice('');
      setSellLocation('');
      setSellDesc('');
      setSellImage('');
      setItemCategoryFilter('All');
      setMarketplaceSearchQuery('');
      setActiveModal('marketplace');
      showToast('Your item is now listed in the Marketplace!', 'success');
    } catch (err) {
      console.error('Error listing item:', err);
      showToast('Failed to publish item. Please try again.', 'error');
    } finally {
      setIsSellingItem(false);
    }
  };

  const handleDeleteMarketItem = async (item: MarketplaceItem) => {
    if (!currentUser || item.userId !== currentUser.uid) return;
    setIsDeletingMarketItem(true);
    try {
      await deleteDoc(doc(db, 'marketplaceItems', item.id));
      setSelectedMarketItem(null);
      showToast('Item removed from listings.', 'success');
    } catch (err) {
      console.error('Error deleting marketplace item:', err);
      showToast('Failed to remove item. Please try again.', 'error');
    } finally {
      setIsDeletingMarketItem(false);
    }
  };

  const isReferralUserSub = (r: (typeof tenantReferrals)[number]) =>
    Boolean(r.isUserSub || r.chosenPlan === 'user_sub' || r.requestType === 'user_sub');

  const isReferralTenantSub = (r: (typeof tenantReferrals)[number]) =>
    !isReferralUserSub(r) &&
    Boolean(
      r.chosenPlan === 'tenant_sub' ||
      r.requestType === 'tenant_sub' ||
      r.requestType === 'tenant_unlock' ||
      r.requestType === 'main_tenant_join' ||
      r.referredViaMainTenant
    );

  const getReferralMetrics = (refItem: (typeof tenantReferrals)[number]) => {
    const uid = refItem.applicantUid || '';
    const isMainAdminCard = Boolean(
      refItem.email && refItem.email.toLowerCase() === MAIN_ADMIN_EMAIL.toLowerCase()
    );
    const childReferrals = tenantReferrals.filter((child) => {
      if (child.id === refItem.id) return false;
      if (uid && child.applicantUid === uid) return false;
      if (
        uid &&
        (child.parentTenantUid === uid ||
          child.parentUserSubUid === uid ||
          child.tenantId === `tenant_${uid}` ||
          child.tenantId === `user_${uid}`)
      ) {
        return true;
      }
      if (isMainAdminCard && (child.referredViaMainTenant || child.tenantId === 'main_tenant')) {
        return true;
      }
      return false;
    });

    const tenantSubChildren = childReferrals.filter(isReferralTenantSub);
    const userSubChildren = childReferrals.filter(isReferralUserSub);
    const activeOrPendingTenantSubSignups = tenantSubChildren.filter(
      (c) => c.status !== 'rejected'
    ).length;
    const activeOrPendingUserSubSignups = userSubChildren.filter(
      (c) => c.status !== 'rejected'
    ).length;
    const totalDirectInvites = childReferrals.filter((c) => c.status !== 'rejected').length;
    const approvedTenantSubSignups = tenantSubChildren.filter(
      (c) => c.status === 'approved' && !c.isFrozen
    ).length;
    const approvedUserSubSignups = userSubChildren.filter(
      (c) => c.status === 'approved' && !c.isFrozen
    ).length;

    const isTenantApproved = refItem.status === 'approved' && !refItem.isFrozen;
    const nowDate = new Date();
    const monthStartMs = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1).getTime();

    const approvedChildUids = new Set(
      childReferrals
        .filter((c) => c.status === 'approved' && !c.isFrozen && Boolean(c.applicantUid))
        .map((c) => c.applicantUid!)
    );

    let monthlyTotalProfit = 0;
    if (isTenantApproved) {
      const storedCommission =
        Number(String(refItem.commissionEarned || '0').replace(/[^0-9.-]/g, '')) || 0;

      const networkGigShare = gigs.reduce((sum, g) => {
        if (g.status !== 'completed') return sum;
        const completedAt = g.acceptedAt || g.createdAtMs || 0;
        if (completedAt < monthStartMs) return sum;
        const workerUid = g.acceptedApplicant?.uid || '';
        const ownerUid = g.userId || '';
        const inNetwork =
          (workerUid && approvedChildUids.has(workerUid)) ||
          (ownerUid && approvedChildUids.has(ownerUid));
        if (!inNetwork) return sum;
        const budgetVal = Number(String(g.budget || '0').replace(/[^0-9.-]/g, '')) || 0;
        return sum + budgetVal * 0.05;
      }, 0);

      monthlyTotalProfit = storedCommission + networkGigShare;
    }

    return {
      tenantSubSignups: tenantSubChildren.length,
      activeOrPendingTenantSubSignups,
      approvedTenantSubSignups,
      userSubSignups: userSubChildren.length,
      activeOrPendingUserSubSignups,
      approvedUserSubSignups,
      totalDirectInvites,
      isTenantApproved,
      monthlyTotalProfit,
    };
  };

  return (
    <div className="fixed inset-0 w-full h-dvh overflow-hidden font-sans">
      {/* Map Container */}
      <div ref={mapRef} className="w-full h-full z-0 isolate" />

      {/* 5-Second TimeGiG Splash Screen with Blurred Map Background Wallpaper */}
      {showSplashScreen && (
        <div className="fixed inset-0 z-[1400] flex flex-col items-center justify-center overflow-hidden select-none animate-in fade-in duration-300">
          {/* Blurred Map Background Wallpaper Layer */}
          <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-2xl z-0" />

          {/* Aerial Map Wallpaper Imagery with Blur */}
          <img
            src="https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=1600&q=80"
            alt="Map Wallpaper"
            className="absolute inset-0 w-full h-full object-cover opacity-25 filter blur-sm scale-110 pointer-events-none mix-blend-luminosity z-0"
          />

          {/* Cartographic grid texture & subtle radial atmosphere */}
          <div className="absolute inset-0 bg-radial from-blue-600/20 via-transparent to-slate-950/90 z-0 pointer-events-none" />

          {/* Central content: App Name TimeGiG alone */}
          <div className="relative z-10 flex flex-col items-center justify-center text-center px-6">
            {/* Ambient luminous glow behind TimeGiG */}
            <div className="absolute -inset-12 bg-blue-500/25 rounded-full blur-3xl pointer-events-none animate-pulse" />

            {/* TimeGiG Display Alone */}
            <h1 className="text-6xl sm:text-8xl md:text-9xl font-black tracking-tight drop-shadow-[0_20px_40px_rgba(0,0,0,0.95)] flex items-center justify-center">
              <span className="text-white drop-shadow-md">Time</span>
              <span className="bg-gradient-to-r from-blue-400 via-indigo-300 to-cyan-300 bg-clip-text text-transparent">
                GiG
              </span>
            </h1>

            {/* Minimalist 5s progress line */}
            <div className="w-32 sm:w-48 h-1 bg-white/15 rounded-full overflow-hidden mt-8 shadow-inner">
              <div 
                className={`h-full bg-gradient-to-r from-blue-400 via-cyan-300 to-indigo-400 rounded-full transition-all duration-700 ease-out ${
                  splashSeconds >= 5 ? 'w-full' :
                  splashSeconds === 4 ? 'w-4/5' :
                  splashSeconds === 3 ? 'w-3/5' :
                  splashSeconds === 2 ? 'w-2/5' :
                  splashSeconds === 1 ? 'w-1/5' : 'w-0'
                }`}
              />
            </div>
          </div>
        </div>
      )}

      {/* Top Search Bar & Suggestions (Hidden while actively navigating so road HUD takes full focus) */}
      {!showSplashScreen && (!activeGig || activeGig.status !== 'active') && (
        <div className="fixed top-4 left-4 right-4 md:left-1/2 md:-translate-x-1/2 md:w-[420px] z-[1100]">
          <div className="relative">
            <div className="relative flex items-center shadow-xl rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 overflow-hidden">
              <div className="pl-4 text-slate-400">
                <Search className="w-5 h-5" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => {
                  if (suggestions.length > 0) setShowSuggestions(true);
                }}
                placeholder="Search location or address..."
                className="w-full py-3 px-3 text-sm text-slate-800 placeholder-slate-400 bg-transparent focus:outline-hidden"
              />
              {searching && (
                <div className="pr-4">
                  <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </div>

            {/* Suggestions Dropdown */}
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute top-full mt-2 left-0 right-0 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200/80 overflow-hidden z-[1110] max-h-64 overflow-y-auto">
                {suggestions.map((item) => (
                  <button
                    key={item.place_id}
                    onClick={() => handleSelectSuggestion(item)}
                    className="w-full text-left px-4 py-3 text-xs text-slate-700 hover:bg-blue-50 hover:text-blue-900 border-b border-slate-100 last:border-b-0 flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{item.display_name}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Inactive Referral Status Indicator (Allows scrolling/browsing, notifies user applying is locked until Tenant approves) */}
            {isReferralInactive && (
              <div className="mt-2 px-3 py-1.5 rounded-xl bg-amber-950/90 backdrop-blur-md border border-amber-400/50 text-amber-100 text-[11px] font-semibold shadow-lg flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate">
                    Account Inactive • Pending Tenant Approval (Browse only)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal('referrals')}
                  className="text-[10px] font-extrabold text-amber-300 hover:text-white underline shrink-0 cursor-pointer"
                >
                  Status
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {!showSplashScreen && locationState.loading && (
        <div className="fixed inset-0 bg-white/80 backdrop-blur-xs z-[1050] flex flex-col items-center justify-center gap-3 pointer-events-none">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-700">Locating position...</p>
        </div>
      )}

      {/* Applying Loader Overlay */}
      {applyingGigId && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[1300] flex flex-col items-center justify-center gap-4">
          <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin" />
          <div className="bg-white px-6 py-3 rounded-2xl shadow-2xl text-center">
            <h4 className="text-sm font-bold text-slate-800">Sending Application...</h4>
            <p className="text-xs text-slate-500 mt-1">Notifying gig owner now.</p>
          </div>
        </div>
      )}

      {/* Waiting for Owner Acceptance Banner (for Applicant) */}
      {pendingAppliedGigId && (!activeGig || activeGig.id !== pendingAppliedGigId) && (() => {
        const waitingGig = gigs.find(g => g.id === pendingAppliedGigId);
        if (!waitingGig) return null;
        return (
          <div className="fixed top-20 left-4 right-4 md:left-1/2 md:-translate-x-1/2 md:w-[440px] z-[1120] bg-amber-950/95 backdrop-blur-md text-white px-4 py-3 rounded-2xl shadow-2xl border border-amber-500/60 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-3 duration-200">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-amber-300 animate-spin" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Application Pending</span>
                <span className="text-xs font-semibold truncate">Waiting for owner to accept "{waitingGig.title}"</span>
              </div>
            </div>
            <button
              onClick={() => handleWithdrawApplication(waitingGig.id)}
              className="px-2.5 py-1.5 bg-red-600/90 hover:bg-red-600 text-white text-[11px] font-bold rounded-xl shrink-0 cursor-pointer transition-colors"
            >
              Withdraw
            </button>
          </div>
        );
      })()}

      {/* Active Gig Navigation & Road Directions HUD */}
      {activeGig && activeGig.status === 'active' && (
        <div className="fixed top-4 left-4 right-4 md:left-1/2 md:-translate-x-1/2 md:w-[480px] z-[1130] flex flex-col gap-2 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="bg-slate-900/95 backdrop-blur-md text-white p-4 rounded-3xl shadow-2xl border border-slate-700 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-2xl ${isArrived ? 'bg-emerald-600' : 'bg-blue-600'} text-white flex items-center justify-center shrink-0 shadow-lg`}>
                  {isArrived ? (
                    <CheckCircle2 className="w-6 h-6 animate-pulse" />
                  ) : routeSteps[0]?.instruction.toLowerCase().includes('left') ? (
                    <CornerUpLeft className="w-6 h-6" />
                  ) : routeSteps[0]?.instruction.toLowerCase().includes('right') ? (
                    <CornerUpRight className="w-6 h-6" />
                  ) : (
                    <Navigation className="w-6 h-6 rotate-45" />
                  )}
                </div>
                <div className="flex flex-col">
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${isArrived ? 'text-emerald-400' : 'text-blue-400'} flex items-center gap-1.5`}>
                    <Milestone className="w-3.5 h-3.5" />
                    {isArrived ? 'Destination Reached' : 'Road Directions'}
                  </span>
                  <h4 className="text-sm md:text-base font-bold leading-tight line-clamp-2">
                    {isArrived ? `Arrived at ${activeGig.locationName}` : (routeSteps[0]?.instruction || `Follow road to ${activeGig.locationName}`)}
                  </h4>
                  {!isArrived && routeSteps[0]?.distance ? (
                    <span className="text-xs text-slate-300 mt-0.5">
                      In {routeSteps[0].distance >= 1000 ? `${(routeSteps[0].distance / 1000).toFixed(1)} km` : `${routeSteps[0].distance} m`}
                    </span>
                  ) : isArrived ? (
                    <span className="text-xs text-emerald-300 mt-0.5 font-medium">
                      You have arrived at the gig destination
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Trip ETA & Distance Badge */}
              <div className="flex flex-col items-end shrink-0">
                <div className={`${isArrived ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300' : 'bg-blue-950/80 border-blue-500/40 text-blue-300'} border px-3 py-1.5 rounded-xl text-right`}>
                  <div className="text-xs font-bold flex items-center gap-1 justify-end">
                    {isArrived ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Arrived</span>
                      </>
                    ) : (
                      <>
                        <Car className="w-3.5 h-3.5" />
                        <span>{routeDistance || 'En Route'}</span>
                      </>
                    )}
                  </div>
                  {!isArrived && routeDuration && (
                    <span className="text-[10px] text-slate-300 block">{routeDuration}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Gig Info and Control Buttons */}
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 text-slate-300 truncate mr-2">
                <span className="font-semibold text-white truncate">{activeGig.title}</span>
                <span className="text-slate-500">•</span>
                <span className="text-amber-400 font-bold shrink-0">{formatWithCurrency(activeGig.budget, userCurrency)}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {routeSteps.length > 0 && (
                  <button
                    onClick={() => setShowRoadDirectionsList(!showRoadDirectionsList)}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1 font-medium text-xs"
                    title="Toggle step-by-step road instructions"
                  >
                    <span>{showRoadDirectionsList ? 'Hide Steps' : `Steps (${routeSteps.length})`}</span>
                    {showRoadDirectionsList ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                )}
                <button
                  onClick={() => {
                    setCancellingGigTarget({ gig: activeGig, role: 'worker' });
                    setCancelReasonText('');
                  }}
                  className="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-xl transition-colors cursor-pointer font-bold text-xs flex items-center gap-1 shadow-sm"
                  title="Cancel Gig Navigation (Must Give Reason)"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Cancel Navigation</span>
                </button>
              </div>
            </div>

            {/* Expandable Turn-by-Turn Road Directions List */}
            {showRoadDirectionsList && routeSteps.length > 0 && (
              <div className="mt-2 pt-2 border-t border-slate-800 max-h-56 overflow-y-auto space-y-2 pr-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Turn-by-turn road instructions</span>
                {routeSteps.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-300 py-1 border-b border-slate-800/60 last:border-b-0">
                    <span className="w-5 h-5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="flex-1">
                      <p className="font-medium text-slate-100">{step.instruction}</p>
                      {step.distance > 0 && (
                        <span className="text-[10px] text-slate-400">
                          {step.distance >= 1000 ? `${(step.distance / 1000).toFixed(1)} km` : `${step.distance} m`}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Error Badge */}
      {locationState.error && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[1130] bg-red-50 border border-red-200 text-red-800 px-3 py-1.5 rounded-lg shadow-md text-xs">
          {locationState.error}
        </div>
      )}

      {/* Bottom Floating Bubbles: Notification Bell on top of My Location & Zoom */}
      {!showSplashScreen && (() => {
        const latestGigNotifs = gigs
          .filter((g) => g.status !== 'completed')
          .map((gig) => ({
            id: `gig_${gig.id}`,
            kind: 'gig' as const,
            title: gig.title || gig.workTrade,
            subtitle: `${gig.workTrade} • ${formatWithCurrency(gig.budget, userCurrency)} • ${gig.locationName}`,
            avatar: gig.ownerPhoto || (gig.userId ? usersById[gig.userId]?.photoURL : undefined),
            timestamp: gig.createdAtMs || 0,
            gig,
          }));
        const latestSeekerNotifs = seekers.map((seeker) => ({
          id: `seeker_${seeker.uid}`,
          kind: 'seeker' as const,
          title: `${seeker.displayName} is Ready to Hire`,
          subtitle: `${seeker.seekerTrade}${seeker.seekerRate ? ` • ${formatWithCurrency(seeker.seekerRate, userCurrency)}` : ''} • ${seeker.seekerLocationName}`,
          avatar: seeker.faceSelfie || seeker.photoURL,
          timestamp: seeker.seekerUpdatedAt || 0,
          seeker,
        }));
        const latestItemNotifs = marketplaceItems.map((item) => ({
          id: `item_${item.id}`,
          kind: 'item' as const,
          title: item.title,
          subtitle: `${item.category} • ${formatWithCurrency(item.price, userCurrency)} • ${item.location}`,
          avatar: item.image || item.sellerPhoto,
          timestamp: item.createdAtMs || 0,
          item,
        }));

        const allNotifications = [
          ...latestGigNotifs,
          ...latestSeekerNotifs,
          ...latestItemNotifs,
        ].sort((a, b) => b.timestamp - a.timestamp);

        const filteredNotifications =
          notifFilter === 'all'
            ? allNotifications
            : allNotifications.filter((n) => n.kind === notifFilter);

        const unreadCount = allNotifications.filter(
          (n) => n.timestamp > lastSeenNotifsAt
        ).length;

        const markNotificationsSeen = () => {
          const now = Date.now();
          setLastSeenNotifsAt(now);
          try {
            localStorage.setItem('timegig_last_seen_notifs_at', String(now));
          } catch {}
        };

        return (
          <>
            <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 sm:right-6 z-[1100] flex flex-col items-center gap-2.5">
              {/* Notification Bell Bubble directly on top of My Location */}
              <div className="relative w-11 h-11">
                <button
                  type="button"
                  onClick={() => {
                    playFeatureClickSound();
                    const next = !showMapNotifications;
                    setShowMapNotifications(next);
                    if (next) markNotificationsSeen();
                  }}
                  aria-label="Notifications"
                  className={`w-full h-full rounded-full shadow-xl border border-slate-200/80 flex items-center justify-center transition-all active:scale-95 cursor-pointer group ${
                    showMapNotifications
                      ? 'bg-amber-500 text-white'
                      : 'bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                  title="Latest Gig Posts, Seekers & Items"
                >
                  <Bell className={`w-5 h-5 ${showMapNotifications ? 'text-white' : 'text-amber-500'} group-hover:scale-110 transition-transform`} />
                </button>
                {unreadCount > 0 && (
                  <span className="pointer-events-none absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black border-2 border-white flex items-center justify-center shadow-md">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </div>

              {/* Recenter / My Location Bubble */}
              <button
                onClick={() => {
                  playFeatureClickSound();
                  handleRecenter();
                }}
                className="w-11 h-11 rounded-full bg-white hover:bg-slate-50 text-slate-700 shadow-xl border border-slate-200/80 flex items-center justify-center transition-all active:scale-95 cursor-pointer group"
                title="Smoothly return to my location"
              >
                <Navigation className="w-5 h-5 text-blue-600 fill-blue-100 group-hover:scale-110 transition-transform" />
              </button>

              {/* Satellite Toggle Bubble */}
              <button
                onClick={() => {
                  playFeatureClickSound();
                  setIsSatellite(!isSatellite);
                }}
                className={`w-11 h-11 rounded-full shadow-xl border border-slate-200/80 flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                  isSatellite ? 'bg-blue-600 text-white' : 'bg-white hover:bg-slate-50 text-slate-700'
                }`}
                title={isSatellite ? 'Switch to Standard Map' : 'Switch to Satellite View'}
              >
                <Layers className="w-5 h-5" />
              </button>

              {/* Separate Zoom In Bubble */}
              <button
                onClick={() => {
                  playFeatureClickSound();
                  handleZoomIn();
                }}
                className="w-11 h-11 rounded-full bg-white hover:bg-slate-50 text-slate-700 shadow-xl border border-slate-200/80 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                title="Zoom In"
              >
                <Plus className="w-5 h-5" />
              </button>

              {/* Separate Zoom Out Bubble */}
              <button
                onClick={() => {
                  playFeatureClickSound();
                  handleZoomOut();
                }}
                className="w-11 h-11 rounded-full bg-white hover:bg-slate-50 text-slate-700 shadow-xl border border-slate-200/80 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                title="Zoom Out"
              >
                <Minus className="w-5 h-5" />
              </button>
            </div>

            {/* Notification Drawer / Popover Panel */}
            {showMapNotifications && (
              <div
                onClick={() => setShowMapNotifications(false)}
                className="fixed inset-0 bg-black/30 backdrop-blur-[1px] z-[1240] flex items-end sm:items-center justify-center sm:justify-end p-3 sm:p-6"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[390px] max-h-[75vh] bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
                >
                  <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div className="flex flex-col">
                        <h3 className="text-sm font-extrabold leading-tight">Notifications</h3>
                        <span className="text-[10px] text-slate-300">
                          Latest Gigs, Seekers &amp; Marketplace Items
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowMapNotifications(false)}
                      className="px-2.5 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      Close
                    </button>
                  </div>

                  {/* Filter Tabs */}
                  <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
                    {([
                      { key: 'all', label: `All (${allNotifications.length})` },
                      { key: 'gig', label: `Gigs (${latestGigNotifs.length})` },
                      { key: 'seeker', label: `Seekers (${latestSeekerNotifs.length})` },
                      { key: 'item', label: `Items (${latestItemNotifs.length})` },
                    ] as const).map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => {
                          playFeatureClickSound();
                          setNotifFilter(tab.key);
                        }}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                          notifFilter === tab.key
                            ? 'bg-slate-900 text-white shadow-xs'
                            : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Notification Messages List */}
                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                    {filteredNotifications.length === 0 ? (
                      <div className="py-12 px-6 text-center flex flex-col items-center gap-2 text-slate-400">
                        <Bell className="w-8 h-8 text-slate-300" />
                        <span className="text-xs font-bold text-slate-600">No notifications yet</span>
                        <span className="text-[11px]">
                          New gig posts, active seekers, and marketplace items will appear here live.
                        </span>
                      </div>
                    ) : (
                      filteredNotifications.slice(0, 30).map((notif) => (
                        <button
                          key={notif.id}
                          type="button"
                          onClick={() => {
                            playFeatureClickSound();
                            markNotificationsSeen();
                            setShowMapNotifications(false);
                            if (notif.kind === 'gig') {
                              handleViewGigOnMap(notif.gig);
                            } else if (notif.kind === 'seeker') {
                              handleViewSeekerOnMap(notif.seeker);
                            } else {
                              setActiveModal('marketplace');
                              setSelectedMarketItem(notif.item);
                            }
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-blue-50/70 transition-colors flex items-center gap-3 cursor-pointer group"
                        >
                          <div className="relative shrink-0">
                            {notif.avatar ? (
                              <img
                                src={notif.avatar}
                                alt={notif.title}
                                referrerPolicy="no-referrer"
                                className={`w-10 h-10 rounded-full object-cover border-2 ${
                                  notif.kind === 'gig'
                                    ? 'border-emerald-500'
                                    : notif.kind === 'seeker'
                                      ? 'border-cyan-400'
                                      : 'border-indigo-500'
                                }`}
                              />
                            ) : (
                              <div
                                className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold ${
                                  notif.kind === 'gig'
                                    ? 'bg-emerald-600'
                                    : notif.kind === 'seeker'
                                      ? 'bg-cyan-600'
                                      : 'bg-indigo-600'
                                }`}
                              >
                                {notif.kind === 'gig' ? (
                                  <Briefcase className="w-4 h-4" />
                                ) : notif.kind === 'seeker' ? (
                                  <UserCheck className="w-4 h-4" />
                                ) : (
                                  <ShoppingBag className="w-4 h-4" />
                                )}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md ${
                                  notif.kind === 'gig'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : notif.kind === 'seeker'
                                      ? 'bg-cyan-50 text-cyan-700'
                                      : 'bg-indigo-50 text-indigo-700'
                                }`}
                              >
                                {notif.kind === 'gig' ? 'New Gig' : notif.kind === 'seeker' ? 'Seeker Live' : 'New Item'}
                              </span>
                              <span className="text-[10px] text-slate-400 font-medium shrink-0">
                                {formatTimeAgo(notif.timestamp)}
                              </span>
                            </div>
                            <span className="text-xs font-extrabold text-slate-900 truncate mt-0.5 group-hover:text-blue-700">
                              {notif.title}
                            </span>
                            <span className="text-[11px] text-slate-500 truncate">
                              {notif.subtitle}
                            </span>
                          </div>

                          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 shrink-0" />
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        );
      })()}

      {/* Bottom Menu Bar with Compact Menu Icon */}
      {!showSplashScreen && (
        <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[1150]">
          <button
            type="button"
            onClick={() => {
              playFeatureClickSound();
              setActiveModal('menu');
            }}
            aria-label="Open Menu"
            className="w-11 h-11 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-xl ring-2 ring-white/85 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            title="Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Full-Screen All Posts View (Available Gig Posts Only) */}
      {activeModal === 'allPosts' && (() => {
        const openGigs = gigs.filter(gig => gig.status !== 'completed');
        const filteredGigs = openGigs.filter(gig => {
          if (gigCategoryFilter === 'All') return true;
          return gig.workTrade.toLowerCase().includes(gigCategoryFilter.toLowerCase());
        }).filter(gig => {
          if (!allPostsSearchQuery.trim()) return true;
          const q = allPostsSearchQuery.toLowerCase();
          return (
            gig.title.toLowerCase().includes(q) ||
            gig.description.toLowerCase().includes(q) ||
            gig.workTrade.toLowerCase().includes(q) ||
            gig.locationName.toLowerCase().includes(q) ||
            gig.budget.toLowerCase().includes(q)
          );
        });

        return (
          <div className="fixed inset-0 bg-slate-50 z-[1200] flex flex-col overflow-y-auto animate-in fade-in duration-200">
            <FloatingToolsWallpaper seedKey="allPosts" count={28} fixed />
            {/* Sticky Top Bar with Search Bar at the Very Top */}
            <div className="sticky top-0 bg-white/90 backdrop-blur-md px-4 sm:px-6 py-3.5 border-b border-slate-100 flex flex-col gap-3 z-10 shadow-xs shrink-0">
              <div className="w-full max-w-3xl mx-auto relative flex items-center">
                <Search className="absolute left-3.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={allPostsSearchQuery}
                  onChange={(e) => setAllPostsSearchQuery(e.target.value)}
                  placeholder="Search available gig posts..."
                  className="w-full py-2.5 pl-10 pr-4 text-sm bg-slate-100 rounded-2xl border border-slate-200 focus:outline-blue-600"
                />
              </div>

              <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 shrink-0">
                  <button 
                    onClick={() => setActiveModal('menu')}
                    className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-xs"
                    title="Back to Menu"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                    <Briefcase className="w-6 h-6 text-emerald-600" />
                    <span>All Posts</span>
                  </h2>
                </div>

                <button 
                  onClick={() => setActiveModal('none')}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs shrink-0"
                >
                  Back to Map
                </button>
              </div>
            </div>

            <div className="relative z-[1] max-w-7xl mx-auto w-full p-6 flex flex-col gap-5">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {[
                  'All',
                  'Cleaning',
                  'Construction',
                  'Nanny / Babysitting',
                  'Truck Rentals & Moving',
                  'Handyman',
                  'Painting & Decorating',
                  'Plumbing',
                  'Electrical',
                ].map((trade) => (
                  <button
                    key={trade}
                    onClick={() => setGigCategoryFilter(trade)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      gigCategoryFilter === trade
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {trade === 'All' ? 'All Trades' : trade}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
                <span>Showing {filteredGigs.length} available {filteredGigs.length === 1 ? 'post' : 'posts'}</span>
                {gigCategoryFilter !== 'All' && (
                  <button
                    onClick={() => setGigCategoryFilter('All')}
                    className="text-emerald-600 hover:underline cursor-pointer font-semibold"
                  >
                    Show All Trades
                  </button>
                )}
              </div>

              {filteredGigs.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center text-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-500">
                    <Briefcase className="w-8 h-8" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="text-base font-bold text-slate-700">No available posts found</h4>
                    <p className="text-xs text-slate-400 max-w-sm">
                      {allPostsSearchQuery.trim() || gigCategoryFilter !== 'All'
                        ? 'Try clearing your search or choosing a different trade filter.'
                        : 'Be the first to publish a gig post on the map.'}
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveModal('createGig')}
                    className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Create Gig</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pb-12">
                  {filteredGigs.map((gig) => {
                    const isOwnPost = currentUser && gig.userId === currentUser.uid;
                    const gigImage = TRADE_IMAGES[gig.workTrade] || DEFAULT_GIG_IMAGE;
                    const profileRef = gig.userId ? usersById[gig.userId] : undefined;
                    const ownerName = gig.ownerName || profileRef?.displayName || (isOwnPost ? currentUser?.displayName || 'You' : 'Gig Owner');
                    const ownerPhoto = gig.ownerPhoto || profileRef?.photoURL || (isOwnPost ? currentUser?.photoURL || '' : '');
                    return (
                      <div 
                        key={`gig-${gig.id}`}
                        onClick={() => setSelectedMarketGig(gig)}
                        className="flex flex-col bg-white rounded-2xl border-2 border-emerald-500 ring-2 ring-emerald-400/40 shadow-[0_0_16px_rgba(16,185,129,0.22)] hover:shadow-[0_0_24px_rgba(16,185,129,0.42)] hover:border-emerald-400 transition-all overflow-hidden cursor-pointer group"
                      >
                        <div className="relative aspect-square w-full bg-emerald-50 overflow-hidden">
                          <img 
                            src={gigImage} 
                            alt={gig.title} 
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                          />
                          <div className="absolute top-2 left-2 pr-2.5 pl-1 py-1 rounded-full bg-slate-950/90 text-white text-[10px] font-bold shadow-md flex items-center gap-1.5 border border-emerald-400">
                            <div className="w-5 h-5 rounded-full p-[1.5px] bg-emerald-400 shrink-0 overflow-hidden">
                              {ownerPhoto ? (
                                <img src={ownerPhoto} alt={ownerName} referrerPolicy="no-referrer" className="w-full h-full rounded-full object-cover" />
                              ) : (
                                <div className="w-full h-full rounded-full bg-emerald-700 text-white text-[8px] font-black flex items-center justify-center">
                                  {ownerName.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                            </div>
                            <span className="max-w-[75px] truncate">{ownerName}</span>
                          </div>
                          <div className={`absolute top-2 right-2 px-2 py-0.5 rounded-lg text-[10px] font-bold shadow-xs ${
                            gig.status === 'active' ? 'bg-emerald-600 text-white' : gig.status === 'pending' ? 'bg-amber-600 text-white' : 'bg-blue-600 text-white'
                          }`}>
                            {gig.status === 'active' ? 'In Progress' : gig.status === 'pending' ? 'Pending Review' : 'Open'}
                          </div>
                          <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-xs text-emerald-300 text-xs font-extrabold shadow-sm flex items-center gap-1 border border-emerald-500/40">
                            <span>{formatWithCurrency(gig.budget, userCurrency)}</span>
                          </div>
                        </div>
                        <div className="p-3.5 flex flex-col gap-1.5 flex-1 justify-between">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 truncate">
                                {gig.workTrade}
                              </span>
                              <span className="text-[10px] font-medium text-slate-500 shrink-0">
                                {gig.experienceNeeded}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-slate-800 line-clamp-1 group-hover:text-blue-600 transition-colors">
                              {gig.title}
                            </h4>
                            <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                              {gig.description}
                            </p>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-100 mt-1">
                            <span className="flex items-center gap-1 truncate mr-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{gig.locationName}</span>
                            </span>
                            {isOwnPost && (
                              <span className="text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-sm shrink-0">
                                Your Post
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Full-Screen All Seekers View (Seekers Nearby Ready to be Hired) */}
      {activeModal === 'allSeekers' && (() => {
        const seekersWithDistance = seekers
          .map((seeker) => ({
            ...seeker,
            distKm: getDistanceMeters(locationState.lat, locationState.lng, seeker.seekerLat, seeker.seekerLon) / 1000,
          }))
          .sort((a, b) => a.distKm - b.distKm);

        const filteredSeekers = seekersWithDistance
          .filter((seeker) => {
            if (seekerMaxDistanceKm !== null && seeker.distKm > seekerMaxDistanceKm) {
              return false;
            }
            if (seekerTradeFilter !== 'All' && !seeker.seekerTrade.toLowerCase().includes(seekerTradeFilter.toLowerCase())) {
              return false;
            }
            if (!seekersSearchQuery.trim()) return true;
            const q = seekersSearchQuery.toLowerCase();
            return (
              seeker.displayName.toLowerCase().includes(q) ||
              seeker.seekerTrade.toLowerCase().includes(q) ||
              seeker.seekerBio.toLowerCase().includes(q) ||
              seeker.seekerLocationName.toLowerCase().includes(q) ||
              (seeker.seekerExperiences || []).some(
                (exp) => exp.role.toLowerCase().includes(q) || exp.details.toLowerCase().includes(q)
              ) ||
              (seeker.seekerReferences || []).some(
                (ref) => ref.name.toLowerCase().includes(q) || ref.note.toLowerCase().includes(q)
              )
            );
          });

        return (
          <div className="fixed inset-0 bg-slate-50 z-[1200] flex flex-col overflow-y-auto animate-in fade-in duration-200">
            <FloatingToolsWallpaper seedKey="allSeekers" count={28} fixed />
            {/* Sticky Top Bar with Search Bar at the Very Top */}
            <div className="sticky top-0 bg-white/90 backdrop-blur-md px-4 sm:px-6 py-3.5 border-b border-slate-100 flex flex-col gap-3 z-10 shadow-xs shrink-0">
              <div className="w-full max-w-3xl mx-auto relative flex items-center">
                <Search className="absolute left-3.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={seekersSearchQuery}
                  onChange={(e) => setSeekersSearchQuery(e.target.value)}
                  placeholder="Search nearby seekers by name, trade, or area..."
                  className="w-full py-2.5 pl-10 pr-4 text-sm bg-slate-100 rounded-2xl border border-slate-200 focus:outline-cyan-600"
                />
              </div>

              <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={() => setActiveModal('menu')}
                    className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-xs"
                    title="Back to Menu"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                    <UserCheck className="w-6 h-6 text-cyan-600" />
                    <span>All Seekers</span>
                  </h2>
                </div>

                <button
                  onClick={() => setActiveModal('none')}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs shrink-0"
                >
                  Back to Map
                </button>
              </div>
            </div>

            <div className="relative z-[1] max-w-7xl mx-auto w-full p-6 flex flex-col gap-4">
              {/* Compact Hideable Want to Get Hired? Board */}
              {hideSeekerBoard ? (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-cyan-50/90 border border-cyan-200">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-4 h-4 text-cyan-600 shrink-0" />
                    <span className="text-xs font-bold text-slate-800 truncate">
                      {isSeekingWork ? 'Ready to be Hired (Active on Map)' : 'Want to Get Hired?'}
                    </span>
                  </div>
                  <button
                    onClick={() => setHideSeekerBoard(false)}
                    className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1 shrink-0"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Show</span>
                  </button>
                </div>
              ) : (
                <div className={`rounded-2xl p-3 border transition-all ${
                  isSeekingWork
                    ? 'bg-gradient-to-r from-cyan-950 via-slate-900 to-teal-950 text-white border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.22)]'
                    : 'bg-cyan-50/70 border-cyan-200 text-slate-900'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        {isSeekingWork && (
                          <span className="absolute -inset-1 rounded-full bg-cyan-400/50 blur-xs animate-pulse pointer-events-none" />
                        )}
                        {userFaceSelfie || currentUser?.photoURL ? (
                          <img
                            src={userFaceSelfie || currentUser?.photoURL || ''}
                            alt="Your Face Selfie"
                            referrerPolicy="no-referrer"
                            className={`relative w-10 h-10 rounded-full object-cover border-2 ${
                              isSeekingWork
                                ? 'border-white ring-2 ring-cyan-300'
                                : 'border-cyan-400'
                            }`}
                          />
                        ) : (
                          <div className="relative w-10 h-10 rounded-full bg-cyan-100 text-cyan-700 border border-cyan-300 flex items-center justify-center">
                            <Camera className="w-4 h-4" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <h3 className="text-xs sm:text-sm font-extrabold truncate">
                          {isSeekingWork ? 'Ready to be Hired • Live on Map' : 'Want to Get Hired?'}
                        </h3>
                        <p className={`text-[11px] truncate ${isSeekingWork ? 'text-cyan-200' : 'text-slate-600'}`}>
                          {isSeekingWork
                            ? `${seekerTrade}${seekerRate ? ` • ${formatWithCurrency(seekerRate, userCurrency)}` : ''}`
                            : 'Glow your face selfie on the map so people can hire you.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {!userFaceSelfie && (
                        <button
                          onClick={() => {
                            setIsNewUserSelfiePrompt(false);
                            setShowSelfieModal(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Selfie</span>
                        </button>
                      )}
                      <button
                        onClick={() => {
                          if (!currentUser) {
                            setActiveModal('auth');
                            return;
                          }
                          setSeekerFormError(null);
                          setShowSeekerEditor(!showSeekerEditor);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                          isSeekingWork
                            ? 'bg-white/15 hover:bg-white/25 text-white border border-white/25'
                            : 'bg-cyan-600 hover:bg-cyan-700 text-white'
                        }`}
                      >
                        {showSeekerEditor ? 'Close Form' : isSeekingWork ? 'Edit' : 'Become a Seeker'}
                      </button>
                      {isSeekingWork && (
                        <button
                          onClick={() => handleSaveSeekerStatus(false)}
                          disabled={isUpdatingSeekerStatus}
                          className="px-2.5 py-1.5 rounded-lg bg-red-500/90 hover:bg-red-600 disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          Pause
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setHideSeekerBoard(true);
                          setShowSeekerLocationSuggestions(false);
                        }}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors flex items-center gap-0.5 ${
                          isSeekingWork
                            ? 'bg-white/10 hover:bg-white/20 text-slate-200'
                            : 'bg-white hover:bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                        title="Hide board"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Hide</span>
                      </button>
                    </div>
                  </div>

                  {showSeekerEditor && (
                    <div className="mt-3 pt-3 border-t border-cyan-500/25 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1">
                        <label className={`text-[11px] font-bold ${isSeekingWork ? 'text-cyan-200' : 'text-slate-700'}`}>
                          Your Skill / Trade *
                        </label>
                        <select
                          value={seekerTrade}
                          onChange={(e) => setSeekerTrade(e.target.value)}
                          className="px-3 py-1.5 text-xs rounded-xl bg-white text-slate-900 border border-slate-200 focus:outline-cyan-600"
                        >
                          {WORK_TRADES.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className={`text-[11px] font-bold ${isSeekingWork ? 'text-cyan-200' : 'text-slate-700'}`}>
                          Rate ({userCurrency.symbol} / job or hr)
                        </label>
                        <input
                          type="text"
                          value={seekerRate}
                          onChange={(e) => setSeekerRate(e.target.value)}
                          placeholder={`e.g. ${userCurrency.symbol}45`}
                          className="px-3 py-1.5 text-xs rounded-xl bg-white text-slate-900 border border-slate-200 focus:outline-cyan-600"
                        />
                      </div>
                      <div className="flex flex-col gap-1 relative">
                        <div className="flex items-center justify-between">
                          <label className={`text-[11px] font-bold ${isSeekingWork ? 'text-cyan-200' : 'text-slate-700'}`}>
                            Neighborhood / Area
                          </label>
                          {seekerCustomCoords && (
                            <button
                              type="button"
                              onClick={() => {
                                setSeekerCustomCoords(null);
                                setShowSeekerLocationSuggestions(false);
                              }}
                              className={`text-[10px] font-bold underline cursor-pointer ${
                                isSeekingWork ? 'text-cyan-300' : 'text-cyan-700'
                              }`}
                            >
                              Use Live GPS
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={seekerLocationName}
                          onChange={(e) => {
                            setSeekerLocationName(e.target.value);
                            setSeekerCustomCoords(null);
                            setShowSeekerLocationSuggestions(true);
                          }}
                          onFocus={() => {
                            if (seekerLocationName.trim().length >= 2) {
                              setShowSeekerLocationSuggestions(true);
                            }
                          }}
                          placeholder="Type neighborhood, street, or city..."
                          className="px-3 py-1.5 text-xs rounded-xl bg-white text-slate-900 border border-slate-200 focus:outline-cyan-600"
                        />
                        {showSeekerLocationSuggestions && seekerLocationSuggestions.length > 0 && (
                          <div className="absolute top-full mt-1 left-0 right-0 bg-white rounded-xl shadow-xl border border-slate-200 z-40 max-h-44 overflow-y-auto">
                            {seekerLocationSuggestions.map((item) => (
                              <button
                                key={item.place_id}
                                type="button"
                                onClick={() => {
                                  setSeekerLocationName(item.display_name);
                                  setSeekerCustomCoords({
                                    lat: parseFloat(item.lat),
                                    lon: parseFloat(item.lon),
                                  });
                                  setShowSeekerLocationSuggestions(false);
                                }}
                                className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-cyan-50 border-b border-slate-100 last:border-b-0 flex items-start gap-2 cursor-pointer"
                              >
                                <MapPin className="w-3.5 h-3.5 text-cyan-600 shrink-0 mt-0.5" />
                                <span className="line-clamp-2">{item.display_name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
                        <label className={`text-[11px] font-bold ${isSeekingWork ? 'text-cyan-200' : 'text-slate-700'}`}>
                          Short Bio / Availability
                        </label>
                        <input
                          type="text"
                          value={seekerBio}
                          onChange={(e) => setSeekerBio(e.target.value)}
                          placeholder="e.g. Tools ready, available today"
                          className="px-3 py-1.5 text-xs rounded-xl bg-white text-slate-900 border border-slate-200 focus:outline-cyan-600"
                        />
                      </div>

                      {/* Required Work Experience (at least 1) */}
                      <div className="sm:col-span-2 flex flex-col gap-2 pt-2 border-t border-cyan-500/20">
                        <div className="flex items-center justify-between gap-2">
                          <label className={`text-[11px] font-extrabold flex items-center gap-1.5 ${isSeekingWork ? 'text-cyan-200' : 'text-slate-800'}`}>
                            <Briefcase className="w-3.5 h-3.5 text-cyan-500" />
                            <span>Work Experience * (at least 1 required)</span>
                          </label>
                          {seekerExperiences.length < 5 && (
                            <button
                              type="button"
                              onClick={() =>
                                setSeekerExperiences((prev) => [...prev, { role: '', duration: '', details: '' }])
                              }
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors ${
                                isSeekingWork
                                  ? 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200'
                                  : 'bg-cyan-100 hover:bg-cyan-200 text-cyan-800'
                              }`}
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Experience</span>
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col gap-2">
                          {seekerExperiences.map((exp, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-900 flex flex-col gap-2 shadow-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-700">
                                  Experience #{idx + 1} {idx === 0 ? '(Required)' : ''}
                                </span>
                                {seekerExperiences.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSeekerExperiences((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="text-red-500 hover:text-red-700 p-1 rounded-md cursor-pointer"
                                    title="Remove experience"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <input
                                  type="text"
                                  value={exp.role}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setSeekerFormError(null);
                                    setSeekerExperiences((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, role: val } : item))
                                    );
                                  }}
                                  placeholder="Role / Job Title * (e.g. Residential Painter)"
                                  className="sm:col-span-2 px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white focus:outline-cyan-600"
                                />
                                <input
                                  type="text"
                                  value={exp.duration}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setSeekerExperiences((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, duration: val } : item))
                                    );
                                  }}
                                  placeholder="Duration (e.g. 3 yrs)"
                                  className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white focus:outline-cyan-600"
                                />
                              </div>
                              <textarea
                                value={exp.details}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setSeekerFormError(null);
                                  setSeekerExperiences((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, details: val } : item))
                                  );
                                }}
                                placeholder="Describe projects completed, tools used, or results *"
                                rows={2}
                                className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white focus:outline-cyan-600 resize-none"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Required Supporting Reference (at least 1) */}
                      <div className="sm:col-span-2 flex flex-col gap-2 pt-2 border-t border-cyan-500/20">
                        <div className="flex items-center justify-between gap-2">
                          <label className={`text-[11px] font-extrabold flex items-center gap-1.5 ${isSeekingWork ? 'text-cyan-200' : 'text-slate-800'}`}>
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Supporting Reference * (at least 1 required)</span>
                          </label>
                          {seekerReferences.length < 5 && (
                            <button
                              type="button"
                              onClick={() =>
                                setSeekerReferences((prev) => [
                                  ...prev,
                                  { name: '', relationship: '', contact: '', note: '' },
                                ])
                              }
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors ${
                                isSeekingWork
                                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200'
                                  : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800'
                              }`}
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Reference</span>
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col gap-2">
                          {seekerReferences.map((ref, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 rounded-xl bg-white border border-emerald-200 text-slate-900 flex flex-col gap-2 shadow-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                                  Reference #{idx + 1} {idx === 0 ? '(Required)' : ''}
                                </span>
                                {seekerReferences.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSeekerReferences((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="text-red-500 hover:text-red-700 p-1 rounded-md cursor-pointer"
                                    title="Remove reference"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={ref.name}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setSeekerFormError(null);
                                    setSeekerReferences((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                                    );
                                  }}
                                  placeholder="Reference Full Name *"
                                  className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white focus:outline-emerald-600"
                                />
                                <input
                                  type="text"
                                  value={ref.relationship}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setSeekerReferences((prev) =>
                                      prev.map((item, i) => (i === idx ? { ...item, relationship: val } : item))
                                    );
                                  }}
                                  placeholder="Role / Relation (e.g. Former Client)"
                                  className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white focus:outline-emerald-600"
                                />
                              </div>
                              <input
                                type="text"
                                value={ref.contact}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setSeekerFormError(null);
                                  setSeekerReferences((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, contact: val } : item))
                                  );
                                }}
                                placeholder="Phone or Email to Verify Reference *"
                                className="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white focus:outline-emerald-600"
                              />
                              <textarea
                                value={ref.note}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setSeekerFormError(null);
                                  setSeekerReferences((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, note: val } : item))
                                  );
                                }}
                                placeholder="Supporting statement / how they vouch for your work *"
                                rows={2}
                                className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white focus:outline-emerald-600 resize-none"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {seekerFormError && (
                        <div className="sm:col-span-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <span>{seekerFormError}</span>
                        </div>
                      )}

                      <div className="sm:col-span-2 flex justify-end pt-1">
                        <button
                          onClick={() => handleSaveSeekerStatus(true)}
                          disabled={isUpdatingSeekerStatus}
                          className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-black text-xs shadow-md cursor-pointer transition-colors flex items-center gap-1.5"
                        >
                          {isUpdatingSeekerStatus ? (
                            <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <>
                              <UserCheck className="w-4 h-4" />
                              <span>Save &amp; Show on Map</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Distance Selector Around User Location */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white/90 px-3.5 py-2.5 rounded-2xl border border-cyan-200/80 shadow-xs">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Navigation className="w-3.5 h-3.5 text-cyan-600" />
                  <span>Nearby Distance:</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {([
                    { label: '1 km', value: 1 },
                    { label: '5 km', value: 5 },
                    { label: '10 km', value: 10 },
                    { label: '25 km', value: 25 },
                    { label: '50 km', value: 50 },
                    { label: 'All', value: null },
                  ] as const).map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => setSeekerMaxDistanceKm(opt.value)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        seekerMaxDistanceKm === opt.value
                          ? 'bg-cyan-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Trade Filter Chips */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {[
                  'All',
                  'Handyman',
                  'Cleaning',
                  'Construction',
                  'Truck Rentals & Moving',
                  'Nanny / Babysitting',
                  'Plumbing',
                  'Electrical',
                  'Painting & Decorating',
                ].map((trade) => (
                  <button
                    key={trade}
                    onClick={() => setSeekerTradeFilter(trade)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      seekerTradeFilter === trade
                        ? 'bg-cyan-600 text-white shadow-md'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    {trade === 'All' ? 'All Skills' : trade}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
                <span>
                  Showing {filteredSeekers.length} {filteredSeekers.length === 1 ? 'seeker' : 'seekers'}
                  {seekerMaxDistanceKm !== null ? ` within ${seekerMaxDistanceKm} km` : ' across all distances'}
                </span>
                <div className="flex items-center gap-3">
                  {seekerMaxDistanceKm !== null && (
                    <button
                      onClick={() => setSeekerMaxDistanceKm(null)}
                      className="text-cyan-600 hover:underline cursor-pointer font-semibold"
                    >
                      All Distances
                    </button>
                  )}
                  {seekerTradeFilter !== 'All' && (
                    <button
                      onClick={() => setSeekerTradeFilter('All')}
                      className="text-cyan-600 hover:underline cursor-pointer font-semibold"
                    >
                      Show All Skills
                    </button>
                  )}
                </div>
              </div>

              {filteredSeekers.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center text-center gap-4 bg-white/85 rounded-3xl border border-slate-200/80 p-6">
                  <div className="w-16 h-16 rounded-full bg-cyan-50 flex items-center justify-center text-cyan-500">
                    <UserCheck className="w-8 h-8" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="text-base font-bold text-slate-700">
                      {seekers.length > 0 && seekerMaxDistanceKm !== null
                        ? `No seekers found within ${seekerMaxDistanceKm} km`
                        : 'No seekers available right now'}
                    </h4>
                    <p className="text-xs text-slate-400 max-w-sm">
                      {seekersSearchQuery.trim() || seekerTradeFilter !== 'All'
                        ? 'Try clearing your search, choosing another skill filter, or expanding distance.'
                        : seekers.length > 0 && seekerMaxDistanceKm !== null
                          ? 'Increase the distance radius above or show all distances.'
                          : 'Turn on Seeker Mode above so your glowing face selfie appears here and on the map.'}
                    </p>
                  </div>
                  {seekers.length > 0 && seekerMaxDistanceKm !== null && (
                    <button
                      onClick={() => setSeekerMaxDistanceKm(null)}
                      className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold shadow-md cursor-pointer transition-colors"
                    >
                      Show All Distances ({seekers.length})
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col divide-y divide-slate-100 rounded-2xl border border-cyan-200/90 bg-white shadow-xs overflow-hidden mb-12">
                  {filteredSeekers.map((seeker) => {
                    const isMe = Boolean(currentUser && seeker.uid === currentUser.uid);
                    const avatar = seeker.faceSelfie || seeker.photoURL || '';
                    return (
                      <div
                        key={seeker.uid}
                        onClick={() => handleViewSeekerOnMap(seeker)}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-cyan-50/60 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="relative shrink-0">
                            <span className="absolute -inset-1 rounded-full bg-cyan-400/45 blur-xs animate-pulse pointer-events-none" />
                            <div className="relative w-10 h-10 rounded-full p-[2px] bg-gradient-to-tr from-cyan-400 via-sky-300 to-teal-400 shadow-[0_0_12px_rgba(34,211,238,0.8)] ring-1 ring-white overflow-hidden">
                              {avatar ? (
                                <img
                                  src={avatar}
                                  alt={seeker.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full rounded-full object-cover bg-slate-900"
                                />
                              ) : (
                                <div className="w-full h-full rounded-full bg-gradient-to-br from-cyan-600 to-blue-800 text-white font-black text-xs flex items-center justify-center">
                                  {seeker.displayName.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <h4 className="text-sm font-bold text-slate-900 truncate">
                                {seeker.displayName}
                              </h4>
                              {isMe && (
                                <span className="px-1.5 py-[1px] rounded-md bg-cyan-100 text-cyan-800 text-[9px] font-black uppercase tracking-wider shrink-0">
                                  You
                                </span>
                              )}
                              <span className="text-[10px] font-bold text-cyan-700 bg-cyan-50 px-1.5 py-[1px] rounded-md shrink-0">
                                {formatDistanceAway(seeker.distKm)}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">
                              <span className="font-semibold text-cyan-700">{seeker.seekerTrade}</span>
                              {seeker.seekerRate ? ` • ${formatWithCurrency(seeker.seekerRate, userCurrency)}` : ''}
                              {seeker.seekerLocationName ? ` • ${seeker.seekerLocationName}` : ''}
                            </p>
                            <p className="text-[11px] text-slate-600 truncate mt-0.5">
                              {seeker.seekerExperiences && seeker.seekerExperiences.length > 0
                                ? `Exp: ${seeker.seekerExperiences[0].role}${seeker.seekerExperiences.length > 1 ? ` (+${seeker.seekerExperiences.length - 1})` : ''}`
                                : 'Experience listed'}
                              {' · '}
                              <span className="text-emerald-700 font-semibold">
                                {seeker.seekerReferences && seeker.seekerReferences.length > 0
                                  ? `${seeker.seekerReferences.length} ${seeker.seekerReferences.length === 1 ? 'Reference' : 'References'} (${seeker.seekerReferences[0].name})`
                                  : 'Reference pending'}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleViewSeekerOnMap(seeker)}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-cyan-700 transition-colors cursor-pointer"
                            title="View on Map"
                          >
                            <MapPin className="w-4 h-4" />
                          </button>
                          {isMe ? (
                            <button
                              onClick={() => {
                                setHideSeekerBoard(false);
                                setShowSeekerEditor(true);
                              }}
                              className="px-3 py-1.5 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 font-bold text-xs rounded-xl border border-cyan-200 transition-colors cursor-pointer"
                            >
                              Edit
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                if (!currentUser) {
                                  setActiveModal('auth');
                                  return;
                                }
                                if (isReferralInactive) {
                                  showToast('Account Inactive: Only Tenant-approved referrals can hire or apply. You can still scroll.', 'error');
                                  return;
                                }
                                setHiringSeekerTarget(seeker);
                                setHireMessage('');
                              }}
                              className={`px-3 py-1.5 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer ${
                                isReferralInactive
                                  ? 'bg-amber-600 hover:bg-amber-700'
                                  : 'bg-cyan-600 hover:bg-cyan-700'
                              }`}
                            >
                              {isReferralInactive ? 'Inactive' : 'Hire'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Full-Screen Marketplace View (Items Only) */}
      {activeModal === 'marketplace' && (() => {
        const filteredItems = marketplaceItems.filter(item => {
          if (itemCategoryFilter === 'All') return true;
          return item.category === itemCategoryFilter;
        }).filter(item => {
          if (marketplacePriceFilter === 'All') return true;
          const numPrice = Number(item.price.replace(/[^0-9.]/g, '')) || 0;
          if (marketplacePriceFilter === 'under50') return numPrice < 50;
          if (marketplacePriceFilter === '50to200') return numPrice >= 50 && numPrice <= 200;
          if (marketplacePriceFilter === 'over200') return numPrice > 200;
          return true;
        }).filter(item => {
          if (!marketplaceSearchQuery.trim()) return true;
          const q = marketplaceSearchQuery.toLowerCase();
          return (
            item.title.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            item.location.toLowerCase().includes(q) ||
            item.seller.toLowerCase().includes(q)
          );
        });

        return (
          <div className="fixed inset-0 bg-slate-50 z-[1200] flex flex-col overflow-y-auto animate-in fade-in duration-200">
            <FloatingToolsWallpaper seedKey="marketplace" count={28} fixed />
            {/* Sticky Top Bar with Search Bar at the Very Top */}
            <div className="sticky top-0 bg-white/90 backdrop-blur-md px-4 sm:px-6 py-3.5 border-b border-slate-100 flex flex-col gap-3 z-10 shadow-xs shrink-0">
              <div className="w-full max-w-3xl mx-auto relative flex items-center">
                <Search className="absolute left-3.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={marketplaceSearchQuery}
                  onChange={(e) => setMarketplaceSearchQuery(e.target.value)}
                  placeholder="Search marketplace items..."
                  className="w-full py-2.5 pl-10 pr-4 text-sm bg-slate-100 rounded-2xl border border-slate-200 focus:outline-blue-600"
                />
              </div>

              <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 shrink-0">
                  <button 
                    onClick={() => setActiveModal('menu')}
                    className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-xs"
                    title="Back to Menu"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                    <ShoppingBag className="w-6 h-6 text-blue-600" />
                    <span>Marketplace</span>
                  </h2>
                </div>

                <button 
                  onClick={() => setActiveModal('none')}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs shrink-0"
                >
                  Back to Map
                </button>
              </div>
            </div>

            <div className="relative z-[1] max-w-7xl mx-auto w-full p-6 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none flex-1">
                  {['All', ...MARKETPLACE_ITEM_CATEGORIES].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setItemCategoryFilter(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        itemCategoryFilter === cat
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat === 'All' ? 'All Items' : cat}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-2xl border border-slate-200 shadow-xs shrink-0">
                  <span className="text-xs font-bold text-slate-500">Price:</span>
                  <select
                    value={marketplacePriceFilter}
                    onChange={(e) => setMarketplacePriceFilter(e.target.value)}
                    className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                  >
                    <option value="All">All Prices</option>
                    <option value="under50">Under {userCurrency.symbol}50</option>
                    <option value="50to200">{userCurrency.symbol}50 - {userCurrency.symbol}200</option>
                    <option value="over200">Over {userCurrency.symbol}200</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
                <span>Showing {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}</span>
                {itemCategoryFilter !== 'All' && (
                  <button
                    onClick={() => setItemCategoryFilter('All')}
                    className="text-blue-600 hover:underline cursor-pointer font-semibold"
                  >
                    Show All Items
                  </button>
                )}
              </div>

              {filteredItems.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center text-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center text-blue-500">
                    <ShoppingBag className="w-8 h-8" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="text-base font-bold text-slate-700">No items listed yet</h4>
                    <p className="text-xs text-slate-400 max-w-sm">
                      {marketplaceSearchQuery.trim() || itemCategoryFilter !== 'All'
                        ? 'Try clearing your search or choosing a different category filter.'
                        : 'Be the first to sell an item in the Marketplace.'}
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveModal('sellItem')}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Tag className="w-4 h-4" />
                    <span>Sell an Item</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pb-12">
                  {filteredItems.map((item) => {
                    const isOwnItem = currentUser && item.userId === currentUser.uid;
                    return (
                      <div 
                        key={item.id}
                        onClick={() => setSelectedMarketItem(item)}
                        className="flex flex-col bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-lg transition-all overflow-hidden cursor-pointer group"
                      >
                        <div className="relative aspect-square w-full bg-slate-100 overflow-hidden flex items-center justify-center">
                          {item.image ? (
                            <img src={item.image} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                          ) : (
                            <Tag className="w-10 h-10 text-slate-300" />
                          )}
                          <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-xs text-white text-xs font-extrabold shadow-sm">
                            {formatWithCurrency(item.price, userCurrency)}
                          </div>
                          {isOwnItem && (
                            <div className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-bold shadow-xs">
                              Your Listing
                            </div>
                          )}
                        </div>
                        <div className="p-3.5 flex flex-col gap-1 flex-1 justify-between">
                          <div className="flex flex-col gap-1">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 w-fit">
                              {item.category}
                            </span>
                            <h4 className="text-sm font-bold text-slate-800 line-clamp-1">{item.title}</h4>
                          </div>
                          <span className="text-[11px] text-slate-400 flex items-center gap-1 pt-2 border-t border-slate-100 mt-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{item.location}</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Full-Screen Profile View (opened when clicking Face Selfie at top of Main Menu) */}
      {activeModal === 'profile' && (() => {
        const myGigs = currentUser ? gigs.filter(g => g.userId === currentUser.uid) : [];
        const completedCount = myGigs.filter(g => g.status === 'completed').length;
        const activeOrOpenCount = myGigs.filter(g => g.status !== 'completed').length;
        const profilePhoto = userFaceSelfie || currentUser?.photoURL || '';
        const profileName = currentUser?.displayName || 'Explorer Profile';

        return (
          <div className="fixed inset-0 bg-slate-50 z-[1200] flex flex-col overflow-y-auto animate-in fade-in duration-200">
            <FloatingToolsWallpaper seedKey="profile" count={28} fixed />
            {/* Sticky Header */}
            <div className="sticky top-0 bg-white/90 backdrop-blur-md px-6 py-4 border-b border-slate-100 flex items-center justify-between z-10 shadow-xs shrink-0">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setActiveModal('menu')}
                  className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-xs"
                  title="Back to Menu"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <User className="w-5 h-5 text-blue-600" />
                  <span>My Profile</span>
                </h2>
              </div>
              <button
                onClick={() => setActiveModal('none')}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs"
              >
                Back to Map
              </button>
            </div>

            {/* Full-Screen Profile Content */}
            <div className="relative z-[1] max-w-2xl mx-auto w-full p-6 flex flex-col gap-6 flex-1">
              {/* Hero Face Selfie Showcase */}
              <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 rounded-3xl p-8 text-white shadow-xl flex flex-col items-center text-center gap-4 relative overflow-hidden">
                <div className="relative">
                  <div className="w-36 h-36 rounded-full p-1 bg-gradient-to-tr from-emerald-400 via-cyan-400 to-blue-500 shadow-[0_0_28px_rgba(16,185,129,0.55)]">
                    <div className="w-full h-full rounded-full overflow-hidden bg-slate-800 border-4 border-white flex items-center justify-center">
                      {profilePhoto ? (
                        <img
                          src={profilePhoto}
                          alt={profileName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-16 h-16 text-slate-400" />
                      )}
                    </div>
                  </div>
                  {userFaceSelfie && (
                    <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black tracking-wider uppercase border-2 border-white shadow-md whitespace-nowrap">
                      Live Map Pin
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1 mt-1">
                  <h3 className="text-2xl font-extrabold tracking-tight">{profileName}</h3>
                  {currentUser?.email ? (
                    <p className="text-xs text-blue-200">{currentUser.email}</p>
                  ) : (
                    <p className="text-xs text-slate-300">Browsing in Guest Mode</p>
                  )}
                  {currentUser && (
                    <span className={`mx-auto mt-1 px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                      isTenantUser
                        ? 'bg-teal-500/20 text-teal-200 border-teal-400/50'
                        : isReferralInactive
                          ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                          : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                    }`}>
                      {isTenantUser
                        ? 'Active Tenant'
                        : isReferralInactive
                          ? 'Inactive — Pending Tenant Approval'
                          : 'Active Referral'}
                    </span>
                  )}
                </div>

                {/* Face Selfie Update / Monthly Lock Action */}
                <button
                  onClick={() => {
                    setIsNewUserSelfiePrompt(false);
                    setShowSelfieModal(true);
                  }}
                  className={`mt-1 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md ${
                    isSelfieUpdateLocked
                      ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50'
                      : 'bg-white text-slate-900 hover:bg-blue-50'
                  }`}
                >
                  {isSelfieUpdateLocked ? <Lock className="w-4 h-4" /> : <Camera className="w-4 h-4 text-blue-600" />}
                  <span>
                    {isSelfieUpdateLocked && nextSelfieUpdateAt
                      ? `Selfie Locked Until ${new Date(nextSelfieUpdateAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
                      : userFaceSelfie
                        ? 'Update Location Face Selfie'
                        : 'Capture Face Selfie'}
                  </span>
                </button>
              </div>

              {/* 30-Day Active Plan Countdown Timer Card (User Sub OR Tenant Sub) */}
              {((isUserSubApproved && userSubExpiresAt) || (isTenantSubApproved && tenantSubExpiresAt)) && (() => {
                const isTenantPlanTimer = Boolean(isTenantSubApproved && tenantSubExpiresAt && !isUserSubApproved);
                const activeExpAt = isTenantPlanTimer ? tenantSubExpiresAt! : userSubExpiresAt!;
                const remainingMs = Math.max(0, activeExpAt - countdownNow);
                const days = Math.floor(remainingMs / (1000 * 60 * 60 * 24));
                const hours = Math.floor((remainingMs / (1000 * 60 * 60)) % 24);
                const minutes = Math.floor((remainingMs / (1000 * 60)) % 60);
                const seconds = Math.floor((remainingMs / 1000) % 60);
                const progressPct = Math.max(0, Math.min(100, (remainingMs / THIRTY_DAYS_MS) * 100));
                const progressWidthClass =
                  progressPct >= 95 ? 'w-full' :
                  progressPct >= 88 ? 'w-11/12' :
                  progressPct >= 80 ? 'w-10/12' :
                  progressPct >= 70 ? 'w-9/12' :
                  progressPct >= 62 ? 'w-8/12' :
                  progressPct >= 54 ? 'w-7/12' :
                  progressPct >= 45 ? 'w-6/12' :
                  progressPct >= 37 ? 'w-5/12' :
                  progressPct >= 29 ? 'w-4/12' :
                  progressPct >= 20 ? 'w-3/12' :
                  progressPct >= 12 ? 'w-2/12' :
                  progressPct > 0 ? 'w-1/12' : 'w-0';

                return (
                  <div className={`p-5 rounded-3xl text-white shadow-xl border flex flex-col gap-4 ${
                    isTenantPlanTimer
                      ? 'bg-gradient-to-br from-teal-950 via-slate-900 to-cyan-950 border-teal-500/40'
                      : 'bg-gradient-to-br from-violet-950 via-indigo-950 to-slate-900 border-violet-500/40'
                  }`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                          isTenantPlanTimer
                            ? 'bg-teal-500/25 border-teal-400/40 text-teal-300'
                            : 'bg-violet-500/25 border-violet-400/40 text-violet-300'
                        }`}>
                          <Clock className="w-5 h-5" />
                        </div>
                        <div className="flex flex-col">
                          <span className={`text-[10px] font-black uppercase tracking-wider ${
                            isTenantPlanTimer ? 'text-teal-300' : 'text-violet-300'
                          }`}>
                            {isTenantPlanTimer ? 'Tenant Sub Active' : 'User Sub Active'}
                          </span>
                          <h4 className="text-sm font-extrabold text-white">30-Day Countdown Timer</h4>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-[10px] font-black uppercase tracking-wider">
                        Active
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="p-2.5 rounded-2xl bg-white/10 border border-white/15 flex flex-col items-center">
                        <span className="text-xl sm:text-2xl font-black text-white tabular-nums">{String(days).padStart(2, '0')}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Days</span>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-white/10 border border-white/15 flex flex-col items-center">
                        <span className="text-xl sm:text-2xl font-black text-white tabular-nums">{String(hours).padStart(2, '0')}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Hours</span>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-white/10 border border-white/15 flex flex-col items-center">
                        <span className="text-xl sm:text-2xl font-black text-white tabular-nums">{String(minutes).padStart(2, '0')}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Mins</span>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-white/10 border border-white/15 flex flex-col items-center">
                        <span className="text-xl sm:text-2xl font-black text-cyan-300 tabular-nums">{String(seconds).padStart(2, '0')}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Secs</span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${progressWidthClass} ${
                            isTenantPlanTimer
                              ? 'bg-gradient-to-r from-teal-400 via-emerald-400 to-cyan-300'
                              : 'bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-300'
                          }`}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <span>
                          Expires {new Date(activeExpAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-400">
                          {isTenantPlanTimer ? 'Single Plan: Tenant Sub' : 'Single Plan: User Sub'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Profile Stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center text-center gap-1">
                  <span className="text-xl font-black text-slate-900">{activeOrOpenCount}</span>
                  <span className="text-[11px] font-semibold text-slate-500">Active Gigs</span>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center text-center gap-1">
                  <span className="text-xl font-black text-emerald-600">{completedCount}</span>
                  <span className="text-[11px] font-semibold text-slate-500">Completed</span>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center text-center gap-1">
                  <span className="text-xl font-black text-blue-600">{userCurrency.flag} {userCurrency.code}</span>
                  <span className="text-[11px] font-semibold text-slate-500">Currency</span>
                </div>
              </div>

              {/* Seeker Status Banner in Profile */}
              <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                isSeekingWork
                  ? 'bg-cyan-50 border-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.2)]'
                  : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    isSeekingWork ? 'bg-cyan-600 text-white shadow-[0_0_12px_rgba(34,211,238,0.8)]' : 'bg-slate-200 text-slate-600'
                  }`}>
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-extrabold text-slate-900">
                      {isSeekingWork ? 'Ready to be Hired (Glowing on Map)' : 'Not Listed as Seeker'}
                    </span>
                    <span className="text-[11px] text-slate-500 truncate">
                      {isSeekingWork ? `${seekerTrade}${seekerRate ? ` • ${formatWithCurrency(seekerRate, userCurrency)}` : ''}` : 'Turn on Seeker Mode so employers can hire you.'}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setShowSeekerEditor(true);
                    setActiveModal('allSeekers');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
                >
                  {isSeekingWork ? 'Manage' : 'Go Live'}
                </button>
              </div>

              {/* Account / Posted Gigs Section */}
              {!currentUser ? (
                <div className="p-5 rounded-3xl bg-blue-50 border border-blue-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex flex-col gap-1 text-center sm:text-left">
                    <h4 className="text-sm font-bold text-slate-900">Sign in to sync your profile</h4>
                    <p className="text-xs text-slate-600">Post gigs, review applicants, and keep your face selfie synced across devices.</p>
                  </div>
                  <button
                    onClick={() => setActiveModal('auth')}
                    className="px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Sign In</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-extrabold text-slate-900">Your Posted Gigs ({myGigs.length})</h4>
                    <button
                      onClick={() => setActiveModal('createGig')}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>New Gig</span>
                    </button>
                  </div>
                  {myGigs.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                      You haven&apos;t posted any gigs yet. Tap &quot;New Gig&quot; to publish one on the map.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {myGigs.map((gig) => (
                        <div
                          key={gig.id}
                          onClick={() => handleViewGigOnMap(gig)}
                          className="p-4 rounded-2xl bg-white border-2 border-emerald-500/80 shadow-xs hover:shadow-md transition-all flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm font-bold text-slate-900 truncate">{gig.title}</span>
                            <span className="text-xs text-slate-500 truncate">{gig.locationName} • {gig.workTrade}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-extrabold border border-emerald-200">
                              {formatWithCurrency(gig.budget, userCurrency)}
                            </span>
                            <Navigation className="w-4 h-4 text-blue-600" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Full-Screen Referrals Feature View */}
      {activeModal === 'referrals' && (() => {
        const typeFilteredReferrals = tenantReferrals.filter((ref) => {
          if (referralsTypeFilter === 'user_sub') {
            return isReferralUserSub(ref);
          }
          if (referralsTypeFilter === 'tenants') {
            return isReferralTenantSub(ref);
          }
          if (referralsTypeFilter === 'pending') {
            return ref.status === 'pending';
          }
          return true;
        });

        const filteredReferrals = typeFilteredReferrals.filter((ref) => {
          if (!referralsSearchQuery.trim()) return true;
          const q = referralsSearchQuery.toLowerCase();
          return (
            ref.name.toLowerCase().includes(q) ||
            ref.email.toLowerCase().includes(q) ||
            ref.location.toLowerCase().includes(q) ||
            ref.networkTier.toLowerCase().includes(q) ||
            ref.status.toLowerCase().includes(q) ||
            ref.date.toLowerCase().includes(q)
          );
        });

        const userSubCount = tenantReferrals.filter(isReferralUserSub).length;
        const tenantJoinCount = tenantReferrals.filter(isReferralTenantSub).length;
        const pendingCount = tenantReferrals.filter((r) => r.status === 'pending').length;
        const currentMonthLabel = new Date().toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
        const referralsSummary = filteredReferrals.reduce(
          (acc, item) => {
            const metrics = getReferralMetrics(item);
            return {
              tenantSignups: acc.tenantSignups + metrics.tenantSubSignups,
              userSubSignups: acc.userSubSignups + metrics.userSubSignups,
              monthlyProfit: acc.monthlyProfit + (metrics.isTenantApproved ? metrics.monthlyTotalProfit : 0),
            };
          },
          { tenantSignups: 0, userSubSignups: 0, monthlyProfit: 0 }
        );

        return (
          <div className="fixed inset-0 bg-slate-50 z-[1200] flex flex-col overflow-y-auto animate-in fade-in duration-200">
            <FloatingToolsWallpaper seedKey="referrals" count={28} fixed />
            {/* Sticky Top Bar with Search Bar at the Very Top */}
            <div className="sticky top-0 bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3.5 border-b border-slate-200 flex flex-col gap-3 z-10 shadow-xs shrink-0">
              <div className="w-full max-w-3xl mx-auto relative flex items-center">
                <Search className="absolute left-3.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={referralsSearchQuery}
                  onChange={(e) => setReferralsSearchQuery(e.target.value)}
                  placeholder="Search referrals by name, email, location, or status..."
                  className="w-full py-2.5 pl-10 pr-4 text-sm bg-slate-100 rounded-2xl border border-slate-200 focus:outline-purple-600"
                />
              </div>

              <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={() => setActiveModal('menu')}
                    className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-xs"
                    title="Back to Menu"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div className="flex flex-col">
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                      <UserPlus className="w-5 h-5 text-purple-600" />
                      <span>Referrals</span>
                      <span className="text-xs font-extrabold text-purple-700 tabular-nums">
                        ({filteredReferrals.length})
                      </span>
                    </h2>
                    {isMainAdmin && (
                      <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                        <Crown className="w-3 h-3" />
                        <span>Main Admin Approval Controls ({MAIN_ADMIN_EMAIL})</span>
                      </span>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => setActiveModal('none')}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs shrink-0"
                >
                  Back to Map
                </button>
              </div>

              {/* Filter Tabs */}
              <div className="max-w-4xl mx-auto w-full flex items-center gap-2 overflow-x-auto pb-0.5">
                {[
                  { key: 'all', label: `All (${tenantReferrals.length})` },
                  { key: 'user_sub', label: `User Sub (${userSubCount})` },
                  { key: 'tenants', label: `Tenants (${tenantJoinCount})` },
                  { key: 'pending', label: `Pending (${pendingCount})` },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setReferralsTypeFilter(tab.key as 'all' | 'user_sub' | 'tenants' | 'pending')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer min-h-[36px] ${
                      referralsTypeFilter === tab.key
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative z-[1] max-w-4xl mx-auto w-full p-4 sm:p-6 flex flex-col gap-4">
              {!isMainAdmin && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3 text-xs text-amber-900 shadow-xs">
                  <Lock className="w-5 h-5 text-amber-600 shrink-0" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-extrabold">Main Admin Approval Controls</span>
                    <span className="text-[11px] text-amber-800">
                      Only Main Admin ({MAIN_ADMIN_EMAIL}) can approve, reject, or freeze referrals.
                      {isReferralInactive ? ' Your referral is currently inactive until Main Admin approves you — you can browse freely, but cannot apply yet.' : ''}
                    </span>
                  </div>
                </div>
              )}

              {/* Referrals Network & Monthly Profit Summary */}
              {filteredReferrals.length > 0 && (
                <div className="grid grid-cols-3 divide-x divide-slate-200 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="p-3 sm:p-4 flex flex-col gap-0.5">
                    <span className="text-[11px] font-bold text-slate-500">Tenant Signups</span>
                    <span className="text-base sm:text-lg font-black text-teal-700 tabular-nums">
                      {referralsSummary.tenantSignups}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">Referred Tenant Subs</span>
                  </div>
                  <div className="p-3 sm:p-4 flex flex-col gap-0.5">
                    <span className="text-[11px] font-bold text-slate-500">User Sub Signups</span>
                    <span className="text-base sm:text-lg font-black text-violet-700 tabular-nums">
                      {referralsSummary.userSubSignups}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">Referred User Subs</span>
                  </div>
                  <div className="p-3 sm:p-4 flex flex-col gap-0.5">
                    <span className="text-[11px] font-bold text-slate-500 truncate">{currentMonthLabel} Profit</span>
                    <span className="text-base sm:text-lg font-black text-emerald-700 tabular-nums truncate">
                      {formatWithCurrency(referralsSummary.monthlyProfit.toFixed(2), userCurrency)}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">Approved referrals</span>
                  </div>
                </div>
              )}

              {/* Referrals List */}
              {filteredReferrals.length === 0 ? (
                <div className="py-20 text-center flex flex-col items-center gap-3 bg-white rounded-3xl border border-slate-200 p-8 shadow-xs">
                  <div className="w-16 h-16 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shadow-inner">
                    <UserPlus className="w-8 h-8" />
                  </div>
                  <h4 className="text-base font-bold text-slate-700">No referrals found</h4>
                  <p className="text-xs text-slate-400 max-w-sm">
                    {referralsSearchQuery.trim() || referralsTypeFilter !== 'all'
                      ? 'Try clearing your search or switching filter tabs to see all referrals.'
                      : 'No referral accounts registered yet. Real applicants, Tenant link signups, and User Sub members will appear here.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-12">
                  {filteredReferrals.map((refItem) => {
                    const isTenantCandidate = isReferralTenantSub(refItem);
                    const isUserSubMember = isReferralUserSub(refItem);
                    const isMainAdminRow = Boolean(
                      refItem.email && refItem.email.toLowerCase() === MAIN_ADMIN_EMAIL.toLowerCase()
                    );
                    const isCappedTenantCard = Boolean(
                      !isMainAdminRow && refItem.referredViaMainTenant && isTenantCandidate
                    );
                    const refMetrics = getReferralMetrics(refItem);
                    const storedInviteCount = refItem.applicantUid
                      ? usersReferralMetaById[refItem.applicantUid]?.userSubInviteCount || 0
                      : 0;
                    const effectiveUserSubInvites = Math.max(refMetrics.totalDirectInvites, storedInviteCount);

                    return (
                      <div
                        key={refItem.id}
                        onClick={() => setSelectedReferralDetail(refItem)}
                        className={`p-4 rounded-2xl bg-white border shadow-sm hover:shadow-md transition-all flex flex-col gap-3 cursor-pointer ${
                          refItem.isFrozen ? 'border-red-300 bg-red-50/30' : 'border-slate-200 hover:border-purple-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {refItem.photoURL ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setFullScreenDocViewer({
                                    label: `${refItem.name} — Face Selfie`,
                                    src: refItem.photoURL!,
                                  });
                                }}
                                title="View face selfie full screen"
                                className="relative group shrink-0 cursor-pointer rounded-full focus:outline-none"
                              >
                                <img
                                  src={refItem.photoURL}
                                  alt={refItem.name}
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-12 rounded-full object-cover border-2 border-purple-500 group-hover:border-cyan-500 shadow-sm transition-colors"
                                />
                                <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-slate-900/85 text-white flex items-center justify-center border border-white shadow-xs">
                                  <Maximize2 className="w-2.5 h-2.5" />
                                </span>
                              </button>
                            ) : (
                              <div className="w-12 h-12 rounded-full bg-purple-100 text-purple-600 border-2 border-purple-300 flex items-center justify-center font-bold text-sm shrink-0">
                                {refItem.name.charAt(0)}
                              </div>
                            )}
                            <div className="flex flex-col min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-extrabold text-slate-900 truncate">{refItem.name}</span>
                                {refItem.isFrozen && (
                                  <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[9px] font-black uppercase tracking-wider">
                                    Frozen
                                  </span>
                                )}
                              </div>
                              <span className="text-xs text-slate-500 truncate">{refItem.email}</span>
                              <span className="text-[11px] text-slate-400 truncate flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                <span>{refItem.location}</span>
                              </span>
                            </div>
                          </div>

                          <span className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                            refItem.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : refItem.status === 'rejected'
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {refItem.status === 'approved' ? 'active' : refItem.status === 'rejected' ? 'rejected' : 'inactive'}
                          </span>
                        </div>

                        {/* Referral Sub Signups & Monthly Total Profit (if Tenant Approved) */}
                        <div className="grid grid-cols-3 divide-x divide-slate-200/80 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                          <div className="px-2 py-2 flex flex-col gap-0.5">
                            <span className="text-[10px] font-semibold text-slate-500">Tenant Signups</span>
                            <span className="text-sm font-black text-teal-700 tabular-nums">
                              {isCappedTenantCard
                                ? `${refMetrics.activeOrPendingTenantSubSignups} / ${REFERRAL_TENANT_MAX_TENANTS}`
                                : refMetrics.tenantSubSignups}
                            </span>
                            {refMetrics.approvedTenantSubSignups > 0 && (
                              <span className="text-[9px] font-semibold text-emerald-700 tabular-nums">
                                {refMetrics.approvedTenantSubSignups} approved
                              </span>
                            )}
                          </div>
                          <div className="px-2 py-2 flex flex-col gap-0.5">
                            <span className="text-[10px] font-semibold text-slate-500">
                              {isUserSubMember ? 'User Invites' : 'User Signups'}
                            </span>
                            <span className="text-sm font-black text-violet-700 tabular-nums">
                              {isCappedTenantCard
                                ? `${refMetrics.activeOrPendingUserSubSignups} / ${REFERRAL_TENANT_MAX_USER_SUBS}`
                                : isUserSubMember
                                  ? effectiveUserSubInvites
                                  : refMetrics.userSubSignups}
                            </span>
                            {isUserSubMember && refItem.referredViaMainTenant ? (
                              <span className="text-[9px] font-semibold text-violet-700">
                                Unlimited
                              </span>
                            ) : refMetrics.approvedUserSubSignups > 0 ? (
                              <span className="text-[9px] font-semibold text-emerald-700 tabular-nums">
                                {refMetrics.approvedUserSubSignups} approved
                              </span>
                            ) : null}
                          </div>
                          <div className="px-2 py-2 flex flex-col gap-0.5">
                            <span className="text-[10px] font-semibold text-slate-500">Monthly Profit</span>
                            {refMetrics.isTenantApproved ? (
                              <>
                                <span className="text-sm font-black text-emerald-700 tabular-nums truncate">
                                  {formatWithCurrency(refMetrics.monthlyTotalProfit.toFixed(2), userCurrency)}
                                </span>
                                <span className="text-[9px] font-semibold text-slate-500 truncate">
                                  {currentMonthLabel}
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="text-xs font-extrabold text-amber-700 tabular-nums">
                                  {refItem.isFrozen ? 'Frozen' : 'Locked'}
                                </span>
                                <span className="text-[9px] font-semibold text-slate-400 truncate">
                                  {refItem.isFrozen ? 'Account paused' : 'Needs approval'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100 gap-2">
                          <span className="truncate font-semibold text-slate-600">
                            {isUserSubMember && refItem.referredViaMainTenant
                              ? 'User Sub (Main Tenant Link · Unlimited)'
                              : isUserSubMember
                                ? 'User Sub'
                                : refItem.networkTier}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            {isUserSubMember && (
                              <span className="text-[10px] font-extrabold text-violet-700 flex items-center gap-1">
                                <ShieldCheck className="w-3 h-3" />
                                <span>User Sub</span>
                              </span>
                            )}
                            {(refItem.idFrontImage || refItem.idBackImage) && (
                              <span className="text-[10px] font-bold text-teal-700 flex items-center gap-1">
                                <FileCheck2 className="w-3 h-3" />
                                <span>ID Docs</span>
                              </span>
                            )}
                            <span className="tabular-nums">{refItem.date}</span>
                          </div>
                        </div>

                        {/* Action buttons on card (Main Admin Only for Approve/Reject/Freeze) */}
                        <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                          {isMainAdmin ? (
                            <>
                              {refItem.status !== 'approved' && (
                                <button
                                  onClick={() => handleApproveReferral(refItem.id)}
                                  className="flex-1 min-h-[38px] py-1.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
                                >
                                  {isTenantCandidate ? 'Approve Tenant' : 'Approve'}
                                </button>
                              )}
                              {refItem.status === 'pending' && (
                                <button
                                  onClick={() => handleRejectReferral(refItem.id)}
                                  className="flex-1 min-h-[38px] py-1.5 px-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
                                >
                                  Reject
                                </button>
                              )}
                              <button
                                onClick={() => handleToggleFreezeReferral(refItem.id, refItem.isFrozen)}
                                className={`flex-1 min-h-[38px] py-1.5 px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs ${
                                  refItem.isFrozen
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                    : 'bg-slate-800 hover:bg-slate-900 text-white'
                                }`}
                                title={refItem.isFrozen ? 'Unfreeze referral account' : 'Freeze referral account'}
                              >
                                {refItem.isFrozen ? 'Unfreeze' : 'Freeze'}
                              </button>
                            </>
                          ) : (
                            <span className="flex-1 min-h-[38px] py-1.5 px-2.5 rounded-xl bg-slate-100 text-slate-500 text-[11px] font-bold text-center flex items-center justify-center gap-1">
                              <Lock className="w-3 h-3" />
                              <span>Main Admin Only</span>
                            </span>
                          )}

                          <button
                            onClick={() => setSelectedReferralDetail(refItem)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-bold transition-colors cursor-pointer"
                          >
                            {refItem.idFrontImage || refItem.idBackImage ? 'Inspect ID' : 'Details'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Full-Screen Referral & ID Document Review View */}
            {selectedReferralDetail && (
              <div className="fixed inset-0 bg-slate-50 z-[1300] flex flex-col overflow-y-auto animate-in fade-in duration-200">
                <FloatingToolsWallpaper seedKey={`ref_detail_${selectedReferralDetail.id}`} count={24} fixed />

                {/* Sticky Full-Screen Header */}
                <div className="sticky top-0 bg-white/95 backdrop-blur-md px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 z-10 shadow-xs shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setFullScreenDocViewer(null);
                        setSelectedReferralDetail(null);
                      }}
                      className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
                      title="Back to Referrals"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div className="flex flex-col min-w-0">
                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                        {selectedReferralDetail.name}
                      </h3>
                      <span className="text-[11px] text-slate-500 truncate">
                        {selectedReferralDetail.networkTier} • Applied {selectedReferralDetail.date}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${
                      selectedReferralDetail.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : selectedReferralDetail.status === 'rejected'
                        ? 'bg-red-100 text-red-800 border border-red-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}>
                      {selectedReferralDetail.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFullScreenDocViewer(null);
                        setSelectedReferralDetail(null);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>

                {/* Full-Screen Body */}
                <div className="relative z-[1] max-w-4xl mx-auto w-full p-4 sm:p-6 flex flex-col gap-5 pb-16">
                  {/* Applicant Identity Card (Click Selfie to View Full Screen) */}
                  <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center sm:items-start gap-4">
                    {selectedReferralDetail.photoURL ? (
                      <button
                        type="button"
                        onClick={() =>
                          setFullScreenDocViewer({
                            label: `${selectedReferralDetail.name} — Face Selfie`,
                            src: selectedReferralDetail.photoURL!,
                          })
                        }
                        title="Tap to view face selfie full screen"
                        className="group relative flex flex-col items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <div className="relative">
                          <img
                            src={selectedReferralDetail.photoURL}
                            alt={selectedReferralDetail.name}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 rounded-full object-cover border-4 border-purple-500 group-hover:border-cyan-500 shadow-md transition-colors"
                          />
                          <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-slate-900 text-white border-2 border-white flex items-center justify-center shadow-md">
                            <Maximize2 className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-purple-700 group-hover:text-cyan-700">
                          Tap for Full Screen
                        </span>
                      </button>
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-purple-100 text-purple-600 border-4 border-purple-300 flex items-center justify-center font-bold text-2xl shrink-0">
                        {selectedReferralDetail.name.charAt(0)}
                      </div>
                    )}

                    <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-xs">
                      <div className="flex flex-col">
                        <span className="text-slate-400 font-semibold text-[11px]">Full Name</span>
                        <span className="font-extrabold text-slate-900 text-sm truncate">{selectedReferralDetail.name}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-slate-400 font-semibold text-[11px]">Email Address</span>
                        <span className="font-bold text-slate-800 truncate">{selectedReferralDetail.email || 'Not provided'}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-slate-400 font-semibold text-[11px]">Chosen Plan</span>
                        <span className="font-bold text-slate-800 truncate">
                          {selectedReferralDetail.chosenPlan === 'user_sub' || selectedReferralDetail.requestType === 'user_sub' || selectedReferralDetail.isUserSub
                            ? 'User Sub (30-Day Plan)'
                            : selectedReferralDetail.chosenPlan === 'tenant_sub' ||
                                selectedReferralDetail.requestType === 'tenant_sub' ||
                                selectedReferralDetail.requestType === 'tenant_unlock' ||
                                selectedReferralDetail.requestType === 'main_tenant_join' ||
                                selectedReferralDetail.referredViaMainTenant
                              ? 'Tenant Sub (30-Day Plan)'
                              : 'Standard App Referral'}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-slate-400 font-semibold text-[11px]">Location &amp; Standing</span>
                        <span className="font-bold text-slate-800 truncate">
                          {selectedReferralDetail.location} ·{' '}
                          <span className={selectedReferralDetail.isFrozen ? 'text-red-600' : 'text-emerald-600'}>
                            {selectedReferralDetail.isFrozen ? 'Frozen' : 'Good Standing'}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Referral Signups & Monthly Total Profit Breakdown */}
                  {(() => {
                    const detailMetrics = getReferralMetrics(selectedReferralDetail);
                    const detailIsMainAdminRow = Boolean(
                      selectedReferralDetail.email &&
                      selectedReferralDetail.email.toLowerCase() === MAIN_ADMIN_EMAIL.toLowerCase()
                    );
                    const detailIsUserSub = isReferralUserSub(selectedReferralDetail);
                    const detailIsCappedTenant = Boolean(
                      !detailIsMainAdminRow &&
                      selectedReferralDetail.referredViaMainTenant &&
                      isReferralTenantSub(selectedReferralDetail)
                    );
                    const detailStoredInvites = selectedReferralDetail.applicantUid
                      ? usersReferralMetaById[selectedReferralDetail.applicantUid]?.userSubInviteCount || 0
                      : 0;
                    const detailUserSubInvites = Math.max(detailMetrics.totalDirectInvites, detailStoredInvites);

                    return (
                      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Coins className="w-5 h-5 text-emerald-600" />
                            <h4 className="text-base font-extrabold text-slate-900">
                              Referral Signups &amp; Monthly Profit
                            </h4>
                          </div>
                          <span className="text-[11px] font-bold text-slate-500">
                            {currentMonthLabel}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col gap-0.5">
                            <span className="text-[11px] font-bold text-slate-500">Total Tenant Sub Signups</span>
                            <span className="text-xl font-black text-teal-700 tabular-nums">
                              {detailIsCappedTenant
                                ? `${detailMetrics.activeOrPendingTenantSubSignups} / ${REFERRAL_TENANT_MAX_TENANTS}`
                                : detailMetrics.tenantSubSignups}
                            </span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              {detailIsCappedTenant
                                ? `${Math.max(0, REFERRAL_TENANT_MAX_TENANTS - detailMetrics.activeOrPendingTenantSubSignups)} slots remaining`
                                : `${detailMetrics.approvedTenantSubSignups} approved active`}
                            </span>
                          </div>
                          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col gap-0.5">
                            <span className="text-[11px] font-bold text-slate-500">
                              {detailIsUserSub ? 'Total User Sub Invites' : 'Total User Sub Signups'}
                            </span>
                            <span className="text-xl font-black text-violet-700 tabular-nums">
                              {detailIsCappedTenant
                                ? `${detailMetrics.activeOrPendingUserSubSignups} / ${REFERRAL_TENANT_MAX_USER_SUBS}`
                                : detailIsUserSub
                                  ? detailUserSubInvites
                                  : detailMetrics.userSubSignups}
                            </span>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              {detailIsCappedTenant
                                ? `${Math.max(0, REFERRAL_TENANT_MAX_USER_SUBS - detailMetrics.activeOrPendingUserSubSignups)} slots remaining`
                                : detailIsUserSub && selectedReferralDetail.referredViaMainTenant
                                  ? 'Unlimited invites (Main Tenant Link)'
                                  : `${detailMetrics.approvedUserSubSignups} approved active`}
                            </span>
                          </div>
                          <div className={`p-3.5 rounded-2xl border flex flex-col gap-0.5 ${
                            detailMetrics.isTenantApproved
                              ? 'bg-emerald-50/70 border-emerald-200'
                              : 'bg-amber-50/70 border-amber-200'
                          }`}>
                            <span className="text-[11px] font-bold text-slate-600">Monthly Total Profit</span>
                            {detailMetrics.isTenantApproved ? (
                              <>
                                <span className="text-xl font-black text-emerald-700 tabular-nums">
                                  {formatWithCurrency(detailMetrics.monthlyTotalProfit.toFixed(2), userCurrency)}
                                </span>
                                <span className="text-[11px] text-emerald-700 font-semibold">
                                  Tenant Approved · 5% Network Share
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="text-base font-black text-amber-800 tabular-nums">
                                  {formatWithCurrency('0.00', userCurrency)}
                                </span>
                                <span className="text-[11px] text-amber-800 font-semibold">
                                  {selectedReferralDetail.isFrozen
                                    ? 'Paused while account is frozen'
                                    : 'Unlocks when referral is approved'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Full-Screen ID Document Inspection Section */}
                  <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CreditCard className="w-5 h-5 text-teal-600" />
                        <h4 className="text-base font-extrabold text-slate-900">
                          Submitted ID Documents ({selectedReferralDetail.idLayoutMode === 'front_only' && !selectedReferralDetail.idBackImage ? 'Front Only' : 'Front & Back'})
                        </h4>
                      </div>
                      {(selectedReferralDetail.idFrontImage || selectedReferralDetail.idBackImage) && (
                        <span className="text-[11px] font-semibold text-slate-500">
                          Tap any ID photo to zoom full screen
                        </span>
                      )}
                    </div>

                    {selectedReferralDetail.idFrontImage || selectedReferralDetail.idBackImage ? (
                      <div className={`grid grid-cols-1 ${selectedReferralDetail.idLayoutMode === 'front_only' && !selectedReferralDetail.idBackImage ? '' : 'md:grid-cols-2'} gap-4`}>
                        <div className="flex flex-col gap-2">
                          <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                            {selectedReferralDetail.idLayoutMode === 'front_only' ? 'Photo Page / Front of ID' : 'Front of ID'}
                          </span>
                          {selectedReferralDetail.idFrontImage ? (
                            <button
                              type="button"
                              onClick={() => setFullScreenDocViewer({ label: `${selectedReferralDetail.name} — Front of ID`, src: selectedReferralDetail.idFrontImage! })}
                              className="group relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-slate-950 border-2 border-slate-200 hover:border-teal-500 transition-all cursor-pointer shadow-sm"
                            >
                              <img
                                src={selectedReferralDetail.idFrontImage}
                                alt="ID Front"
                                className="w-full h-full object-contain"
                              />
                              <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-bold flex items-center gap-1 opacity-90 group-hover:opacity-100">
                                <Maximize2 className="w-3.5 h-3.5" />
                                <span>Full Screen</span>
                              </span>
                            </button>
                          ) : (
                            <div className="aspect-[16/10] w-full rounded-2xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400 font-semibold">
                              Front ID not provided
                            </div>
                          )}
                        </div>

                        {(selectedReferralDetail.idLayoutMode !== 'front_only' || selectedReferralDetail.idBackImage) && (
                          <div className="flex flex-col gap-2">
                            <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                              Back of ID
                            </span>
                            {selectedReferralDetail.idBackImage ? (
                              <button
                                type="button"
                                onClick={() => setFullScreenDocViewer({ label: `${selectedReferralDetail.name} — Back of ID`, src: selectedReferralDetail.idBackImage! })}
                                className="group relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-slate-950 border-2 border-slate-200 hover:border-teal-500 transition-all cursor-pointer shadow-sm"
                              >
                                <img
                                  src={selectedReferralDetail.idBackImage}
                                  alt="ID Back"
                                  className="w-full h-full object-contain"
                                />
                                <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-bold flex items-center gap-1 opacity-90 group-hover:opacity-100">
                                  <Maximize2 className="w-3.5 h-3.5" />
                                  <span>Full Screen</span>
                                </span>
                              </button>
                            ) : (
                              <div className="aspect-[16/10] w-full rounded-2xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400 font-semibold">
                                Back ID not provided
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                        No Front/Back ID documents attached to this referral record.
                      </div>
                    )}
                  </div>

                  {/* Main Admin Decision Actions */}
                  {isMainAdmin ? (
                    <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleApproveReferral(selectedReferralDetail.id)}
                        disabled={selectedReferralDetail.status === 'approved'}
                        className="flex-1 min-h-[46px] py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm transition-colors cursor-pointer shadow-md flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                        <span>
                          {selectedReferralDetail.status === 'approved'
                            ? 'Approved (Active)'
                            : selectedReferralDetail.chosenPlan === 'user_sub' ||
                                selectedReferralDetail.requestType === 'user_sub' ||
                                selectedReferralDetail.isUserSub
                              ? 'Approve User Sub (30-Day)'
                              : selectedReferralDetail.chosenPlan === 'tenant_sub' ||
                                  selectedReferralDetail.requestType === 'tenant_sub' ||
                                  selectedReferralDetail.requestType === 'tenant_unlock' ||
                                  selectedReferralDetail.requestType === 'main_tenant_join' ||
                                  selectedReferralDetail.referredViaMainTenant
                                ? 'Approve Tenant Sub (30-Day)'
                                : 'Approve Referral'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRejectReferral(selectedReferralDetail.id)}
                        disabled={selectedReferralDetail.status === 'rejected'}
                        className="flex-1 min-h-[46px] py-3.5 px-4 rounded-2xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-extrabold text-sm transition-colors cursor-pointer shadow-md flex items-center justify-center gap-2"
                      >
                        <XCircle className="w-5 h-5" />
                        <span>{selectedReferralDetail.status === 'rejected' ? 'Rejected' : 'Reject Application'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleFreezeReferral(selectedReferralDetail.id, selectedReferralDetail.isFrozen)}
                        className={`min-h-[46px] py-3.5 px-5 rounded-2xl font-bold text-xs transition-colors cursor-pointer text-white shadow-xs ${
                          selectedReferralDetail.isFrozen ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-800 hover:bg-slate-900'
                        }`}
                      >
                        {selectedReferralDetail.isFrozen ? 'Unfreeze Account' : 'Freeze Account'}
                      </button>
                    </div>
                  ) : (
                    <div className="bg-amber-50 rounded-3xl p-4 border border-amber-200 flex items-center justify-center gap-2 text-xs font-bold text-amber-900">
                      <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Only Main Admin ({MAIN_ADMIN_EMAIL}) can approve, reject, or freeze this referral.</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Full-Viewport Lightbox for Face Selfie & ID Documents */}
            {fullScreenDocViewer && (
              <div
                onClick={() => setFullScreenDocViewer(null)}
                className="fixed inset-0 bg-black/95 z-[1450] flex flex-col p-4 animate-in fade-in duration-150"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/15">
                  <span className="text-sm font-bold text-white truncate">{fullScreenDocViewer.label}</span>
                  <button
                    type="button"
                    onClick={() => setFullScreenDocViewer(null)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                  >
                    Close Full Screen
                  </button>
                </div>
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex-1 flex items-center justify-center overflow-hidden pt-3"
                >
                  <img
                    src={fullScreenDocViewer.src}
                    alt={fullScreenDocViewer.label}
                    className="max-w-full max-h-full object-contain rounded-xl"
                  />
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Centered Main Menu & Action Modals */}
      {activeModal !== 'none' && activeModal !== 'allPosts' && activeModal !== 'allSeekers' && activeModal !== 'marketplace' && activeModal !== 'profile' && activeModal !== 'referrals' && (
        <div
          onClick={() => setActiveModal('none')}
          className="fixed inset-0 bg-black/45 backdrop-blur-xs z-[1250] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative overflow-hidden w-full max-w-[420px] bg-slate-50 rounded-3xl shadow-2xl p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto"
          >
            <FloatingToolsWallpaper seedKey={activeModal} count={14} />
            <div className="relative z-10">
            <div className="flex items-center justify-between gap-2 mb-4">
              {activeModal === 'menu' ? (
                /* Face Selfie at the top of the Main Menu bar */
                <button
                  type="button"
                  onClick={() => {
                    playFeatureClickSound();
                    setActiveModal('profile');
                  }}
                  className="flex items-center gap-3 flex-1 min-w-0 p-2 -ml-1 rounded-2xl hover:bg-blue-50/80 transition-colors text-left cursor-pointer group"
                  title="Open Full Profile"
                >
                  <div className="w-12 h-12 rounded-full shrink-0">
                    {userFaceSelfie || currentUser?.photoURL ? (
                      <img
                        src={userFaceSelfie || currentUser?.photoURL || ''}
                        alt={currentUser?.displayName || 'Your Profile'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full rounded-full object-cover border-2 border-emerald-500 ring-2 ring-blue-500/30 shadow-sm group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-blue-100 text-blue-600 border-2 border-blue-300 flex items-center justify-center group-hover:scale-105 transition-transform">
                        <Camera className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-sm font-extrabold text-slate-900 truncate">
                      {currentUser?.displayName || 'Main Menu'}
                    </span>
                    <span className={`text-[11px] font-semibold truncate ${isReferralInactive ? 'text-amber-600' : 'text-blue-600'}`}>
                      {isReferralInactive ? 'Inactive • Pending Tenant Approval' : 'Tap face selfie to view profile'}
                    </span>
                  </div>
                </button>
              ) : (
                <div className="flex items-center gap-3 min-w-0">
                  {activeModal !== 'congratsGig' && activeModal !== 'congratsComplete' && activeModal !== 'thankOwner' && activeModal !== 'rateGig' && (
                    <button 
                      onClick={() => {
                        playFeatureClickSound();
                        setActiveModal('menu');
                      }}
                      className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-xs shrink-0"
                      title="Back to Menu"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                  )}
                  <h3 className="text-lg font-bold text-slate-800 capitalize truncate">
                    {activeModal === 'createGig' && 'Create Gig Post'}
                    {activeModal === 'editGig' && 'Edit Gig Post'}
                    {activeModal === 'sellItem' && 'Sell Item'}
                    {activeModal === 'tenant' && 'Tenant Sub'}
                    {activeModal === 'userSub' && 'User Sub'}
                    {activeModal === 'settings' && 'Settings'}
                    {activeModal === 'auth' && 'Account'}
                    {activeModal === 'congratsGig' && 'Congratulations! 🎉'}
                    {activeModal === 'rateGig' && 'Rate Worker 🌟'}
                    {activeModal === 'thankOwner' && 'Thank You! 🙏'}
                    {activeModal === 'congratsComplete' && 'Gig Completed! 🌟'}
                  </h3>
                </div>
              )}
              <button 
                onClick={() => setActiveModal('none')}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-all active:scale-95 cursor-pointer shrink-0"
              >
                Close
              </button>
            </div>

            {activeModal === 'menu' && (
              <div className="flex flex-col gap-4 py-2">
                <div className="grid grid-cols-3 gap-2.5">
                  <button 
                    type="button"
                    onClick={() => {
                      playFeatureClickSound();
                      setActiveModal('createGig');
                    }}
                    className="flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-slate-100/80 transition-all cursor-pointer group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-400 via-blue-600 to-indigo-700 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(37,99,235,0.4),inset_0_2px_4px_rgba(255,255,255,0.4),inset_0_-2px_4px_rgba(0,0,0,0.2)] group-hover:scale-105 group-hover:shadow-[0_12px_28px_rgba(37,99,235,0.6)] transition-all">
                      <PlusCircle className="w-7 h-7 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 text-center leading-tight">
                      Create Gig
                    </span>
                  </button>

                  <button 
                    type="button"
                    onClick={() => {
                      playFeatureClickSound();
                      setGigCategoryFilter('All');
                      setAllPostsSearchQuery('');
                      setActiveModal('allPosts');
                    }}
                    className="flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-slate-100/80 transition-all cursor-pointer group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 via-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(5,150,105,0.4),inset_0_2px_4px_rgba(255,255,255,0.4),inset_0_-2px_4px_rgba(0,0,0,0.2)] group-hover:scale-105 group-hover:shadow-[0_12px_28px_rgba(5,150,105,0.6)] transition-all">
                      <Briefcase className="w-7 h-7 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 text-center leading-tight">
                      All Posts
                    </span>
                  </button>

                  <button 
                    type="button"
                    onClick={() => {
                      playFeatureClickSound();
                      setSeekerTradeFilter('All');
                      setSeekersSearchQuery('');
                      setActiveModal('allSeekers');
                    }}
                    className="flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-slate-100/80 transition-all cursor-pointer group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-400 via-cyan-600 to-blue-700 text-white flex items-center justify-center shadow-[0_8px_22px_rgba(6,182,212,0.5),inset_0_2px_4px_rgba(255,255,255,0.45),inset_0_-2px_4px_rgba(0,0,0,0.2)] group-hover:scale-105 group-hover:shadow-[0_12px_30px_rgba(6,182,212,0.7)] transition-all">
                      <UserCheck className="w-7 h-7 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 text-center leading-tight">
                      All Seekers
                    </span>
                  </button>

                  <button 
                    type="button"
                    onClick={() => {
                      playFeatureClickSound();
                      setActiveModal('sellItem');
                    }}
                    className="flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-slate-100/80 transition-all cursor-pointer group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-600 to-orange-700 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(217,119,6,0.4),inset_0_2px_4px_rgba(255,255,255,0.4),inset_0_-2px_4px_rgba(0,0,0,0.2)] group-hover:scale-105 group-hover:shadow-[0_12px_28px_rgba(217,119,6,0.6)] transition-all">
                      <Tag className="w-7 h-7 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 text-center leading-tight">
                      Sell Item
                    </span>
                  </button>

                  <button 
                    type="button"
                    onClick={() => {
                      playFeatureClickSound();
                      setItemCategoryFilter('All');
                      setMarketplaceSearchQuery('');
                      setActiveModal('marketplace');
                    }}
                    className="flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-slate-100/80 transition-all cursor-pointer group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-400 via-indigo-600 to-purple-700 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(79,70,229,0.4),inset_0_2px_4px_rgba(255,255,255,0.4),inset_0_-2px_4px_rgba(0,0,0,0.2)] group-hover:scale-105 group-hover:shadow-[0_12px_28px_rgba(79,70,229,0.6)] transition-all">
                      <ShoppingBag className="w-7 h-7 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 text-center leading-tight">
                      Marketplace
                    </span>
                  </button>

                  {!shouldHideTenantSubIcon && (
                    <button
                      type="button"
                      onClick={() => {
                        playFeatureClickSound();
                        setActiveModal('tenant');
                      }}
                      className="flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-slate-100/80 transition-all cursor-pointer group"
                    >
                      <div className="relative w-14 h-14">
                        <div className="w-full h-full rounded-2xl bg-gradient-to-br from-teal-400 via-teal-600 to-cyan-800 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(13,148,136,0.4),inset_0_2px_4px_rgba(255,255,255,0.4),inset_0_-2px_4px_rgba(0,0,0,0.2)] group-hover:scale-105 group-hover:shadow-[0_12px_28px_rgba(13,148,136,0.6)] transition-all">
                          <Home className="w-7 h-7 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]" />
                        </div>
                        {!isTenantUser ? (
                          <span className="pointer-events-none absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-amber-500 text-white border-2 border-white flex items-center justify-center shadow-md">
                            <Lock className="w-3 h-3" />
                          </span>
                        ) : (!isMainAdmin && tenantSubExpiresAt && tenantSubExpiresAt > countdownNow) ? (
                          <span className="pointer-events-none absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] font-black border-2 border-white shadow-md tabular-nums">
                            {Math.max(0, Math.ceil((tenantSubExpiresAt - countdownNow) / (1000 * 60 * 60 * 24)))}d
                          </span>
                        ) : null}
                      </div>
                      <span className="text-xs font-bold text-slate-800 text-center leading-tight">
                        {isTenantUser ? 'Tenant Sub' : 'Tenant Sub 🔒'}
                      </span>
                    </button>
                  )}

                  {!shouldHideUserSubIcon && (
                    <button
                      type="button"
                      onClick={() => {
                        playFeatureClickSound();
                        setActiveModal('userSub');
                      }}
                      className="flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-slate-100/80 transition-all cursor-pointer group"
                    >
                      <div className="relative w-14 h-14">
                        <div className="w-full h-full rounded-2xl bg-gradient-to-br from-violet-400 via-purple-600 to-fuchsia-700 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(139,92,246,0.4),inset_0_2px_4px_rgba(255,255,255,0.4),inset_0_-2px_4px_rgba(0,0,0,0.2)] group-hover:scale-105 group-hover:shadow-[0_12px_28px_rgba(139,92,246,0.6)] transition-all">
                          <ShieldCheck className="w-7 h-7 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]" />
                        </div>
                        {isUserSubApproved && userSubExpiresAt ? (
                          <span className="pointer-events-none absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] font-black border-2 border-white shadow-md tabular-nums">
                            {Math.max(0, Math.ceil((userSubExpiresAt - countdownNow) / (1000 * 60 * 60 * 24)))}d
                          </span>
                        ) : !isMainAdmin ? (
                          <span className="pointer-events-none absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-amber-500 text-white border-2 border-white flex items-center justify-center shadow-md">
                            <Lock className="w-3 h-3" />
                          </span>
                        ) : null}
                      </div>
                      <span className="text-xs font-bold text-slate-800 text-center leading-tight">
                        {isUserSubApproved || isMainAdmin ? 'User Sub' : 'User Sub 🔒'}
                      </span>
                    </button>
                  )}

                  <button 
                    type="button"
                    onClick={() => {
                      playFeatureClickSound();
                      setActiveModal('referrals');
                    }}
                    className="flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-slate-100/80 transition-all cursor-pointer group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-400 via-purple-600 to-indigo-800 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(147,51,234,0.4),inset_0_2px_4px_rgba(255,255,255,0.4),inset_0_-2px_4px_rgba(0,0,0,0.2)] group-hover:scale-105 group-hover:shadow-[0_12px_28px_rgba(147,51,234,0.6)] transition-all">
                      <UserPlus className="w-7 h-7 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 text-center leading-tight">
                      Referrals
                    </span>
                  </button>

                  <button 
                    type="button"
                    onClick={() => {
                      playFeatureClickSound();
                      setActiveModal('settings');
                    }}
                    className="flex flex-col items-center gap-2 p-2.5 rounded-2xl hover:bg-slate-100/80 transition-all cursor-pointer group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-600 via-slate-700 to-slate-900 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(51,65,85,0.4),inset_0_2px_4px_rgba(255,255,255,0.35),inset_0_-2px_4px_rgba(0,0,0,0.25)] group-hover:scale-105 group-hover:shadow-[0_12px_28px_rgba(51,65,85,0.6)] transition-all">
                      <Settings className="w-7 h-7 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 text-center leading-tight">
                      Settings
                    </span>
                  </button>
                </div>

                {!currentUser && (
                  <button 
                    type="button"
                    onClick={() => {
                      playFeatureClickSound();
                      setActiveModal('auth');
                    }}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors cursor-pointer shadow-md"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Sign In / Sign Up</span>
                  </button>
                )}
              </div>
            )}

            {activeModal === 'tenant' && (
              (!isMainAdmin && (selectedSubscriptionPlan === 'user_sub' || isUserSubApproved)) ? (
                <div className="flex flex-col items-center text-center gap-4 py-4">
                  <div className="w-14 h-14 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center">
                    <ShieldCheck className="w-7 h-7" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="text-sm font-extrabold text-slate-900">User Sub Plan Selected</h4>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      You can only choose one plan. Since User Sub is selected or active, Tenant Sub is unavailable.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModal('userSub')}
                    className="w-full min-h-[44px] py-3 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer shadow-md"
                  >
                    Open User Sub
                  </button>
                </div>
              ) : !isTenantUser ? (
                <div className="flex flex-col gap-4 py-2">
                  <div className="p-4 rounded-3xl bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white shadow-xl border border-amber-400/40 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                      <Lock className="w-6 h-6" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <h4 className="text-sm font-extrabold text-white">Tenant Sub Verification</h4>
                      <p className="text-[11px] text-slate-300 leading-snug">
                        Upload or capture your ID document to submit Tenant Sub for approval and start your 30-day timer.
                      </p>
                    </div>
                  </div>

                  {!currentUser ? (
                    <div className="p-5 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col items-center text-center gap-3">
                      <p className="text-xs font-semibold text-slate-700">
                        Please sign in first so your Tenant Sub ID submission is linked to your account.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveModal('auth')}
                        className="w-full min-h-[44px] py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Sign In to Verify Tenant Sub</span>
                      </button>
                    </div>
                  ) : tenantVerificationStatus === 'pending' ? (
                    <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col items-center text-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                        <Clock className="w-6 h-6 animate-pulse" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <h4 className="text-sm font-extrabold text-amber-900">ID Documents Submitted</h4>
                        <p className="text-xs text-amber-800 leading-relaxed">
                          Your ID documents are waiting in Referrals for approval. Once approved, User Sub hides and your 30-day Tenant Sub countdown begins.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTenantVerificationStatus('none')}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold cursor-pointer transition-colors"
                      >
                        Update / Resubmit ID Photos
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitTenantVerification} className="flex flex-col gap-3">
                      {isParentTenantCapReached && (
                        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 font-semibold flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <span>
                            This referral tenant has reached the maximum limit of {REFERRAL_TENANT_MAX_TENANTS} Tenant Sub signups. You may choose User Sub if slots remain, or sign up directly.
                          </span>
                        </div>
                      )}

                      {tenantVerificationStatus === 'rejected' && (
                        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 font-semibold flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <span>Your previous ID submission was rejected. Upload or capture clear ID documents and submit again.</span>
                        </div>
                      )}

                      <IdDocumentCapture
                        frontImage={tenantIdFrontImage}
                        backImage={tenantIdBackImage}
                        onFrontChange={setTenantIdFrontImage}
                        onBackChange={setTenantIdBackImage}
                        singleSided={tenantIdSingleSided}
                        onSingleSidedChange={setTenantIdSingleSided}
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="tel"
                          value={tenantVerifyPhone}
                          onChange={(e) => setTenantVerifyPhone(e.target.value)}
                          placeholder="Phone number (optional)"
                          className="px-3 py-2 text-xs bg-white rounded-xl border border-slate-200 focus:outline-teal-600"
                        />
                        <input
                          type="text"
                          value={tenantVerifyLocation}
                          onChange={(e) => setTenantVerifyLocation(e.target.value)}
                          placeholder="City / Area (optional)"
                          className="px-3 py-2 text-xs bg-white rounded-xl border border-slate-200 focus:outline-teal-600"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={!tenantIdFrontImage || (!tenantIdSingleSided && !tenantIdBackImage) || isSubmittingTenantVerify || isParentTenantCapReached}
                        className="w-full min-h-[44px] py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-extrabold text-xs shadow-md transition-colors cursor-pointer flex items-center justify-center gap-2"
                      >
                        {isSubmittingTenantVerify ? (
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <FileCheck2 className="w-4 h-4" />
                            <span>Submit ID for Tenant Sub</span>
                          </>
                        )}
                      </button>
                    </form>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveModal('menu')}
                    className="w-full min-h-[40px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                  >
                    Back to Main Menu
                  </button>
                </div>
              ) : (() => {
                const originUrl =
                  typeof window !== 'undefined' ? window.location.origin : 'https://app.mapwithuserlocat.app';
                const referralParam = isMainAdmin ? 'main_tenant' : `tenant_${currentUser?.uid || 'user'}`;
                const tenantInviteLink = `${originUrl}/?ref=${referralParam}`;
                const scopedMembers = isMainAdmin
                  ? tenantReferrals.filter((r) => r.applicantUid !== currentUser?.uid)
                  : tenantReferrals.filter((r) => r.parentTenantUid === currentUser?.uid);
                const activeTenantSubCount = scopedMembers.filter(
                  (r) => r.status === 'approved' && !r.isFrozen && isReferralTenantSub(r)
                ).length;
                const activeUserSubCount = scopedMembers.filter(
                  (r) => isReferralUserSub(r)
                ).length;

                const nowDate = new Date();
                const dashboardMonthStartMs = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1).getTime();
                const calcMemberDashboardProfit = (member: (typeof tenantReferrals)[number]) => {
                  if (member.status !== 'approved' || member.isFrozen) return 0;
                  const memberMetrics = getReferralMetrics(member);
                  const memberDirectGigsShare = member.applicantUid
                    ? gigs.reduce((sum, g) => {
                        if (g.status !== 'completed') return sum;
                        const completedAt = g.acceptedAt || g.createdAtMs || 0;
                        if (completedAt < dashboardMonthStartMs) return sum;
                        const isDirect =
                          g.acceptedApplicant?.uid === member.applicantUid ||
                          g.userId === member.applicantUid;
                        if (!isDirect) return sum;
                        const budgetVal = Number(String(g.budget || '0').replace(/[^0-9.-]/g, '')) || 0;
                        return sum + budgetVal * 0.05;
                      }, 0)
                    : 0;
                  return memberMetrics.monthlyTotalProfit + memberDirectGigsShare;
                };
                const tenantSubMonthlyProfit = scopedMembers
                  .filter((r) => isReferralTenantSub(r))
                  .reduce((sum, r) => sum + calcMemberDashboardProfit(r), 0);
                const userSubMonthlyProfit = scopedMembers
                  .filter((r) => isReferralUserSub(r))
                  .reduce((sum, r) => sum + calcMemberDashboardProfit(r), 0);
                const totalDashboardMonthlyProfit = tenantSubMonthlyProfit + userSubMonthlyProfit;

                const hasTenantCountdown = Boolean(tenantSubExpiresAt && tenantSubExpiresAt > countdownNow);
                const tRemMs = hasTenantCountdown ? Math.max(0, tenantSubExpiresAt! - countdownNow) : 0;
                const tDays = Math.floor(tRemMs / (1000 * 60 * 60 * 24));
                const tHours = Math.floor((tRemMs / (1000 * 60 * 60)) % 24);
                const tMins = Math.floor((tRemMs / (1000 * 60)) % 60);
                const tSecs = Math.floor((tRemMs / 1000) % 60);

                const quotaTenantCount = Math.max(
                  scopedMembers.filter((r) => r.status !== 'rejected' && isReferralTenantSub(r)).length,
                  (!isMainAdmin && currentUser?.uid ? usersReferralMetaById[currentUser.uid]?.referralTenantCount || 0 : 0)
                );
                const quotaUserSubCount = Math.max(
                  scopedMembers.filter((r) => r.status !== 'rejected' && isReferralUserSub(r)).length,
                  (!isMainAdmin && currentUser?.uid ? usersReferralMetaById[currentUser.uid]?.referralUserSubCount || 0 : 0)
                );
                const tenantCapPct = Math.min(100, Math.round((quotaTenantCount / REFERRAL_TENANT_MAX_TENANTS) * 100));
                const userSubCapPct = Math.min(100, Math.round((quotaUserSubCount / REFERRAL_TENANT_MAX_USER_SUBS) * 100));

                return (
                  <div className="flex flex-col gap-4 py-2">
                    {/* Dashboard Header Banner */}
                    <div className="p-4 rounded-3xl bg-gradient-to-r from-teal-900 via-slate-900 to-cyan-950 text-white shadow-xl border border-teal-500/30 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-teal-500/20 border border-teal-400/40 text-teal-300 flex items-center justify-center shrink-0 shadow-inner">
                          {isMainAdmin ? <Crown className="w-6 h-6" /> : <Home className="w-6 h-6" />}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <h4 className="text-sm font-extrabold tracking-wide text-white truncate">
                            {isMainAdmin ? 'Main Tenant Dashboard' : 'Tenant Sub Dashboard'}
                          </h4>
                          <p className="text-[11px] text-teal-200 truncate">
                            Active Lease &amp; Network Overview
                          </p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase tracking-wider border border-emerald-500/40 shrink-0">
                        {isMainAdmin ? 'Main Admin' : 'Verified'}
                      </span>
                    </div>

                    {/* 30-Day Tenant Sub Countdown Timer */}
                    {hasTenantCountdown && tenantSubExpiresAt && (
                      <div className="p-4 rounded-2xl bg-slate-900 text-white border border-teal-500/40 flex flex-col gap-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-teal-300 flex items-center gap-1.5">
                            <Clock className="w-4 h-4" />
                            <span>Tenant Sub 30-Day Timer</span>
                          </span>
                          <span className="text-[11px] text-slate-300 tabular-nums">
                            Ends {new Date(tenantSubExpiresAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2 text-center">
                          <div className="p-2 rounded-xl bg-white/10">
                            <div className="text-base font-black tabular-nums">{String(tDays).padStart(2, '0')}</div>
                            <div className="text-[9px] font-bold uppercase text-slate-300">Days</div>
                          </div>
                          <div className="p-2 rounded-xl bg-white/10">
                            <div className="text-base font-black tabular-nums">{String(tHours).padStart(2, '0')}</div>
                            <div className="text-[9px] font-bold uppercase text-slate-300">Hours</div>
                          </div>
                          <div className="p-2 rounded-xl bg-white/10">
                            <div className="text-base font-black tabular-nums">{String(tMins).padStart(2, '0')}</div>
                            <div className="text-[9px] font-bold uppercase text-slate-300">Mins</div>
                          </div>
                          <div className="p-2 rounded-xl bg-white/10">
                            <div className="text-base font-black text-cyan-300 tabular-nums">{String(tSecs).padStart(2, '0')}</div>
                            <div className="text-[9px] font-bold uppercase text-slate-300">Secs</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Dashboard Metric Cards */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col gap-1">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tenant Sub Profit</span>
                        <span className="text-base font-black text-slate-900 tabular-nums">
                          {formatWithCurrency(tenantSubMonthlyProfit.toFixed(2), userCurrency)}
                        </span>
                        <span className="text-[10px] text-slate-500 font-semibold tabular-nums">
                          {activeTenantSubCount} {activeTenantSubCount === 1 ? 'active member' : 'active members'}
                        </span>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col gap-1">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">User Sub Profit</span>
                        <span className="text-base font-black text-slate-900 tabular-nums">
                          {formatWithCurrency(userSubMonthlyProfit.toFixed(2), userCurrency)}
                        </span>
                        <span className="text-[10px] text-slate-500 font-semibold tabular-nums">
                          {activeUserSubCount} {activeUserSubCount === 1 ? 'User Sub' : 'User Subs'}
                        </span>
                      </div>
                    </div>

                    {/* Referral Cap Limits for Referral Tenants Referred via Main Tenant Link */}
                    {!isMainAdmin && isCurrentUserViaMainTenant && (
                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-slate-900">Referral Signup Limits</span>
                          <span className="text-[10px] font-bold text-teal-700">Main Tenant Link Tier</span>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-slate-600">Tenant Subs</span>
                              <span className={`font-black tabular-nums ${quotaTenantCount >= REFERRAL_TENANT_MAX_TENANTS ? 'text-red-600' : 'text-teal-700'}`}>
                                {quotaTenantCount} / {REFERRAL_TENANT_MAX_TENANTS}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full transition-all ${quotaTenantCount >= REFERRAL_TENANT_MAX_TENANTS ? 'bg-red-500' : 'bg-teal-600'}`}
                                style={{ width: `${tenantCapPct}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-slate-500 tabular-nums">
                              {quotaTenantCount >= REFERRAL_TENANT_MAX_TENANTS
                                ? 'Limit reached'
                                : `${REFERRAL_TENANT_MAX_TENANTS - quotaTenantCount} slots remaining`}
                            </span>
                          </div>

                          <div className="flex flex-col gap-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-slate-600">User Subs</span>
                              <span className={`font-black tabular-nums ${quotaUserSubCount >= REFERRAL_TENANT_MAX_USER_SUBS ? 'text-red-600' : 'text-violet-700'}`}>
                                {quotaUserSubCount} / {REFERRAL_TENANT_MAX_USER_SUBS}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full transition-all ${quotaUserSubCount >= REFERRAL_TENANT_MAX_USER_SUBS ? 'bg-red-500' : 'bg-violet-600'}`}
                                style={{ width: `${userSubCapPct}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-slate-500 tabular-nums">
                              {quotaUserSubCount >= REFERRAL_TENANT_MAX_USER_SUBS
                                ? 'Limit reached'
                                : `${REFERRAL_TENANT_MAX_USER_SUBS - quotaUserSubCount} slots remaining`}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Total Profit Balance Card */}
                    <div className="p-4 rounded-2xl bg-slate-900 text-white shadow-md border border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                          <Coins className="w-5 h-5" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-slate-300">Monthly Profit Balance</span>
                          <span className="text-[10px] text-slate-400 tabular-nums">
                            {scopedMembers.length} total network referrals
                          </span>
                        </div>
                      </div>
                      <span className="text-xl font-black text-emerald-400 tabular-nums">
                        {formatWithCurrency(totalDashboardMonthlyProfit.toFixed(2), userCurrency)}
                      </span>
                    </div>

                    {/* Referral Link Dashboard Box */}
                    <div className="flex flex-col gap-2 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          {isMainAdmin ? 'Main Tenant Onboarding Link' : 'Tenant Referral Network Link'}
                        </span>
                        <span className="text-[10px] font-bold text-blue-700">Earn 5%</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={tenantInviteLink}
                          className="w-full py-2 px-3 text-xs bg-white rounded-xl border border-slate-200 text-slate-600 font-mono focus:outline-none"
                        />
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(tenantInviteLink);
                            showToast(
                              isMainAdmin
                                ? 'Main Tenant invite link copied!'
                                : 'Tenant referral link copied!',
                              'success'
                            );
                          }}
                          className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0 shadow-sm min-h-[38px]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        {isMainAdmin
                          ? 'Anyone joining through this link is flagged as a Tenant applicant in Referrals and unlocks their own Tenant Dashboard upon your approval.'
                          : isCurrentUserViaMainTenant
                            ? `Joined via Main Tenant link: you can refer and sign up up to ${REFERRAL_TENANT_MAX_TENANTS} Tenant Subs and ${REFERRAL_TENANT_MAX_USER_SUBS} User Subs.`
                            : 'Share this link to onboard members under your Tenant Dashboard. User Sub signups are synced globally to Main Admin Referrals.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 mt-1">
                      <button
                        onClick={() => setActiveModal('referrals')}
                        className="min-h-[44px] py-3 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <Users className="w-4 h-4" />
                        <span>View Referrals</span>
                      </button>
                      <button
                        onClick={() => setActiveModal('menu')}
                        className="min-h-[44px] py-3 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                      >
                        Back to Menu
                      </button>
                    </div>
                  </div>
                );
              })()
            )}

            {activeModal === 'userSub' && (
              isMainAdmin ? (() => {
                const originUrl =
                  typeof window !== 'undefined' ? window.location.origin : 'https://app.mapwithuserlocat.app';
                const mainTenantInviteLink = `${originUrl}/?ref=main_tenant`;
                return (
                  <div className="flex flex-col gap-4 py-2">
                    <div className="p-4 rounded-3xl bg-gradient-to-r from-violet-900 via-indigo-950 to-slate-900 text-white shadow-xl border border-violet-500/30 flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-violet-500/20 border border-violet-400/40 text-violet-300 flex items-center justify-center shrink-0">
                        <Crown className="w-6 h-6" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <h4 className="text-sm font-extrabold text-white truncate">Main Admin · User Sub Overview</h4>
                        <p className="text-[11px] text-violet-200 leading-snug">
                          User Subs joining via your Main Tenant link get unlimited invites and their own Referral Link inside User Sub.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800">Main Tenant Onboarding Link</span>
                        <span className="text-[10px] font-bold text-violet-700">Unlimited</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={mainTenantInviteLink}
                          className="w-full py-2 px-3 text-xs bg-white rounded-xl border border-slate-200 text-slate-600 font-mono focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(mainTenantInviteLink);
                            showToast('Main Tenant onboarding link copied!', 'success');
                          }}
                          className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0 shadow-sm min-h-[38px]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setActiveModal('referrals')}
                        className="min-h-[44px] py-3 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-colors cursor-pointer"
                      >
                        Open Referrals
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveModal('tenant')}
                        className="min-h-[44px] py-3 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition-colors cursor-pointer"
                      >
                        Open Tenant Sub
                      </button>
                    </div>
                  </div>
                );
              })() : (!isMainAdmin && (selectedSubscriptionPlan === 'tenant_sub' || isTenantSubApproved)) ? (
                <div className="flex flex-col items-center text-center gap-4 py-4">
                  <div className="w-14 h-14 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center">
                    <Home className="w-7 h-7" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h4 className="text-sm font-extrabold text-slate-900">Tenant Sub Plan Selected</h4>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      You can only choose one plan. Since Tenant Sub is already selected or active, User Sub is unavailable.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModal('tenant')}
                    className="w-full min-h-[44px] py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer shadow-md"
                  >
                    Open Tenant Sub
                  </button>
                </div>
              ) : (isUserSubApproved && userSubExpiresAt && userSubExpiresAt > countdownNow) ? (() => {
                const remainingMs = Math.max(0, userSubExpiresAt - countdownNow);
                const days = Math.floor(remainingMs / (1000 * 60 * 60 * 24));
                const hours = Math.floor((remainingMs / (1000 * 60 * 60)) % 24);
                const minutes = Math.floor((remainingMs / (1000 * 60)) % 60);
                const seconds = Math.floor((remainingMs / 1000) % 60);
                const originUrl =
                  typeof window !== 'undefined' ? window.location.origin : 'https://app.mapwithuserlocat.app';
                const userSubInviteLink = `${originUrl}/?ref=user_${currentUser?.uid || 'member'}`;
                const userSubInviteCount = currentUser?.uid
                  ? usersReferralMetaById[currentUser.uid]?.userSubInviteCount || 0
                  : 0;

                return (
                  <div className="flex flex-col gap-4 py-2">
                    <div className="p-4 rounded-3xl bg-gradient-to-r from-violet-900 via-indigo-950 to-slate-900 text-white shadow-xl border border-violet-500/30 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-violet-500/20 border border-violet-400/40 text-violet-300 flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-6 h-6" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <h4 className="text-sm font-extrabold text-white truncate">User Sub Active</h4>
                          <p className="text-[11px] text-violet-200 truncate">Approved 30-Day Subscription</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase tracking-wider border border-emerald-500/40 shrink-0">
                        Verified
                      </span>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-900 text-white border border-violet-500/40 flex flex-col gap-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-violet-300 flex items-center gap-1.5">
                          <Clock className="w-4 h-4" />
                          <span>User Sub 30-Day Timer</span>
                        </span>
                        <span className="text-[11px] text-slate-300 tabular-nums">
                          Ends {new Date(userSubExpiresAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 text-center">
                        <div className="p-2.5 rounded-xl bg-white/10">
                          <div className="text-lg font-black tabular-nums">{String(days).padStart(2, '0')}</div>
                          <div className="text-[9px] font-bold uppercase text-violet-200">Days</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white/10">
                          <div className="text-lg font-black tabular-nums">{String(hours).padStart(2, '0')}</div>
                          <div className="text-[9px] font-bold uppercase text-violet-200">Hours</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white/10">
                          <div className="text-lg font-black tabular-nums">{String(minutes).padStart(2, '0')}</div>
                          <div className="text-[9px] font-bold uppercase text-violet-200">Mins</div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-white/10">
                          <div className="text-lg font-black text-cyan-300 tabular-nums">{String(seconds).padStart(2, '0')}</div>
                          <div className="text-[9px] font-bold uppercase text-violet-200">Secs</div>
                        </div>
                      </div>
                    </div>

                    {/* User Sub Referral Link Box */}
                    <div className="flex flex-col gap-2.5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900">User Sub Referral Link</span>
                        <span className="text-[10px] font-extrabold text-violet-700">
                          Unlimited Invites
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={userSubInviteLink}
                          className="w-full py-2 px-3 text-xs bg-white rounded-xl border border-slate-200 text-slate-600 font-mono focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(userSubInviteLink);
                            showToast('User Sub referral link copied!', 'success');
                          }}
                          className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0 shadow-sm min-h-[38px]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-2 divide-x divide-slate-200 rounded-xl bg-white border border-slate-200 text-center">
                        <div className="px-3 py-2 flex flex-col gap-0.5">
                          <span className="text-[10px] font-semibold text-slate-500">Invited Signups</span>
                          <span className="text-sm font-black text-violet-700 tabular-nums">{userSubInviteCount}</span>
                        </div>
                        <div className="px-3 py-2 flex flex-col gap-0.5">
                          <span className="text-[10px] font-semibold text-slate-500">Invite Allowance</span>
                          <span className="text-sm font-black text-emerald-700">Unlimited</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        {isCurrentUserViaMainTenant
                          ? 'Joined via Main Tenant link: invite as many members as you want with no cap. Every referral appears in Main Admin Referrals.'
                          : 'Share your User Sub referral link to invite members anytime. All referrals appear in Main Admin Referrals.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setActiveModal('profile')}
                        className="min-h-[44px] py-3 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs transition-colors cursor-pointer"
                      >
                        Open Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveModal('menu')}
                        className="min-h-[44px] py-3 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                      >
                        Back to Menu
                      </button>
                    </div>
                  </div>
                );
              })() : (
                <div className="flex flex-col gap-4 py-2">
                  <div className="p-4 rounded-3xl bg-gradient-to-r from-slate-900 via-violet-950 to-slate-900 text-white shadow-xl border border-violet-400/40 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-violet-500/20 border border-violet-400/40 text-violet-300 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <h4 className="text-sm font-extrabold text-white">User Sub Verification</h4>
                      <p className="text-[11px] text-slate-300 leading-snug">
                        Upload or capture your ID document to submit User Sub for approval, start your 30-day timer, and unlock your User Sub Referral Link.
                      </p>
                    </div>
                  </div>

                  {!currentUser ? (
                    <div className="p-5 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col items-center text-center gap-3">
                      <p className="text-xs font-semibold text-slate-700">
                        Please sign in first so your User Sub ID submission is linked to your account.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveModal('auth')}
                        className="w-full min-h-[44px] py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Sign In to Verify User Sub</span>
                      </button>
                    </div>
                  ) : userSubVerificationStatus === 'pending' ? (
                    <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col items-center text-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                        <Clock className="w-6 h-6 animate-pulse" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <h4 className="text-sm font-extrabold text-amber-900">ID Documents Submitted</h4>
                        <p className="text-xs text-amber-800 leading-relaxed">
                          Your ID documents are waiting in Referrals for approval. Once approved, Tenant Sub hides and your 30-day User Sub countdown starts automatically.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setUserSubVerificationStatus('none')}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold cursor-pointer transition-colors"
                      >
                        Update / Resubmit ID Photos
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitUserSubVerification} className="flex flex-col gap-3">
                      {isParentUserSubCapReached && (
                        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 font-semibold flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <span>
                            This referral tenant has reached the maximum limit of {REFERRAL_TENANT_MAX_USER_SUBS} User Sub signups. You may choose Tenant Sub if slots remain, or sign up directly.
                          </span>
                        </div>
                      )}

                      {userSubVerificationStatus === 'rejected' && (
                        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 font-semibold flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                          <span>Your previous ID submission was rejected. Upload or capture clear ID documents and submit again.</span>
                        </div>
                      )}

                      <IdDocumentCapture
                        frontImage={userSubIdFrontImage}
                        backImage={userSubIdBackImage}
                        onFrontChange={setUserSubIdFrontImage}
                        onBackChange={setUserSubIdBackImage}
                        singleSided={userSubIdSingleSided}
                        onSingleSidedChange={setUserSubIdSingleSided}
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="tel"
                          value={userSubVerifyPhone}
                          onChange={(e) => setUserSubVerifyPhone(e.target.value)}
                          placeholder="Phone number (optional)"
                          className="px-3 py-2 text-xs bg-white rounded-xl border border-slate-200 focus:outline-violet-600"
                        />
                        <input
                          type="text"
                          value={userSubVerifyLocation}
                          onChange={(e) => setUserSubVerifyLocation(e.target.value)}
                          placeholder="City / Area (optional)"
                          className="px-3 py-2 text-xs bg-white rounded-xl border border-slate-200 focus:outline-violet-600"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={!userSubIdFrontImage || (!userSubIdSingleSided && !userSubIdBackImage) || isSubmittingUserSubVerify || isParentUserSubCapReached}
                        className="w-full min-h-[44px] py-3 rounded-2xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-extrabold text-xs shadow-md transition-colors cursor-pointer flex items-center justify-center gap-2"
                      >
                        {isSubmittingUserSubVerify ? (
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <FileCheck2 className="w-4 h-4" />
                            <span>Submit ID for User Sub</span>
                          </>
                        )}
                      </button>
                    </form>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveModal('menu')}
                    className="w-full min-h-[40px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                  >
                    Back to Main Menu
                  </button>
                </div>
              )
            )}


            {activeModal === 'settings' && (
              <div className="flex flex-col gap-3.5 py-2">
                {/* Sound Effects Toggle (Icon clicks & Notification messages) */}
                <div className="flex items-center justify-between gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 min-w-0">
                    {soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-slate-800">Sound Effects</span>
                      <span className="text-[11px] text-slate-500 truncate">
                        Icon clicks &amp; notification chimes
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={soundEnabled}
                    onClick={() => {
                      setSoundEnabled((prev) => {
                        const next = !prev;
                        soundEnabledRef.current = next;
                        try {
                          localStorage.setItem('timegig_sound_enabled', next ? '1' : '0');
                        } catch {}
                        if (next) {
                          synthesizeFeatureClickTone();
                        }
                        showToast(next ? 'App sounds turned ON.' : 'App sounds turned OFF.', 'info');
                        return next;
                      });
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer shrink-0 ${
                      soundEnabled
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                    }`}
                  >
                    {soundEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Currency Selector (User Country's Currency) */}
                <div className="flex items-center justify-between gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-700">
                    <Globe className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Currency</span>
                  </div>
                  <select
                    value={userCurrency.code}
                    onChange={(e) => handleSelectCurrency(e.target.value)}
                    className="px-2.5 py-1.5 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-blue-600 cursor-pointer max-w-[190px]"
                  >
                    {SUPPORTED_CURRENCIES.map(c => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.code} ({c.symbol}) - {c.country}
                      </option>
                    ))}
                  </select>
                </div>

                {/* About & Help Feature Selector */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSettingsDetailTab(prev => prev === 'about' ? 'none' : 'about')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
                      settingsDetailTab === 'about'
                        ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <Info className="w-4 h-4 shrink-0" />
                    <span>About</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsDetailTab(prev => prev === 'help' ? 'none' : 'help')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
                      settingsDetailTab === 'help'
                        ? 'bg-amber-500 text-white border-amber-500 shadow-md'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <HelpCircle className="w-4 h-4 shrink-0" />
                    <span>Help</span>
                  </button>
                </div>

                {/* About Feature Panel */}
                {settingsDetailTab === 'about' && (
                  <div className="flex flex-col gap-2.5 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 text-xs animate-in fade-in duration-150">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                      <div className="flex items-center gap-2 font-extrabold text-slate-900">
                        <Info className="w-4 h-4 text-blue-600" />
                        <span>About TimeGiG</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-extrabold uppercase tracking-wider">
                        Independent App
                      </span>
                    </div>
                    <p className="leading-relaxed text-slate-600">
                      <strong className="text-slate-800">TimeGiG</strong> is an independent real-time gig platform and interactive location map. It connects local gig creators, job seekers, marketplace sellers, and tenants directly using live GPS face selfie pins, turn-by-turn road navigation, and transparent referrals.
                    </p>
                    <div className="p-2.5 rounded-xl bg-blue-50/80 border border-blue-200/80 text-[11px] text-blue-900 leading-relaxed font-medium">
                      TimeGiG operates as a <strong>100% independent app</strong>—built and run autonomously without affiliation to any third-party gig company or external platform.
                    </div>
                  </div>
                )}

                {/* Help Feature Panel */}
                {settingsDetailTab === 'help' && (
                  <div className="flex flex-col gap-2.5 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-700 text-xs animate-in fade-in duration-150">
                    <div className="flex items-center gap-2 font-extrabold text-slate-900 border-b border-slate-200 pb-2">
                      <HelpCircle className="w-4 h-4 text-amber-600" />
                      <span>Help &amp; App Support</span>
                    </div>
                    <ul className="flex flex-col gap-1.5 text-[11px] text-slate-600 leading-relaxed">
                      <li><strong className="text-slate-800">• Live Face Selfie:</strong> Capture your selfie to show your live pin on the map (updatable every 30 days).</li>
                      <li><strong className="text-slate-800">• Gigs &amp; Seekers:</strong> Post work via Create Gig, browse All Posts, or hire available workers in All Seekers.</li>
                      <li><strong className="text-slate-800">• Marketplace &amp; Tenants:</strong> Sell or buy items locally, track tenant profits, and manage referrals.</li>
                      <li><strong className="text-slate-800">• Independent App:</strong> Manage your currency, account, and privacy directly inside TimeGiG.</li>
                    </ul>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModal('none');
                        setGuideGreetingMode('help');
                        setGuideStep(0);
                        setShowAppGuide(true);
                      }}
                      className="mt-1 w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Start All Icon Features Guide</span>
                    </button>
                  </div>
                )}

                {/* Account & Logout Section */}
                {currentUser ? (
                  <div className="flex flex-col gap-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">Signed in as</span>
                      <span className="font-bold text-slate-800 truncate max-w-[200px]">{currentUser.email || currentUser.displayName}</span>
                    </div>
                    <button 
                      onClick={handleSignOut}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Log Out</span>
                    </button>
                  </div>
                ) : (
                  <button 
                    onClick={() => setActiveModal('auth')}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors cursor-pointer shadow-md"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Sign In / Sign Up</span>
                  </button>
                )}
              </div>
            )}

            {activeModal === 'auth' && (
              <div className="flex flex-col items-center text-center gap-5 py-4">
                <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shadow-inner">
                  <User className="w-8 h-8" />
                </div>
                <div className="flex flex-col gap-1">
                  <h4 className="text-base font-bold text-slate-800">Welcome to TimeGiG</h4>
                  <p className="text-xs text-slate-500">Sign in or register with any Google account or email address to get started.</p>
                </div>
                {authError && (
                  <div className="w-full p-3 rounded-2xl bg-red-50 border border-red-200 text-left flex items-start gap-2.5 text-xs text-red-800">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{authError}</span>
                  </div>
                )}
                <form onSubmit={handleManualAuthSubmit} className="w-full flex flex-col gap-3 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">
                      {isSignUpMode ? 'Create Account' : 'Sign In'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSignUpMode(!isSignUpMode);
                        setAuthError(null);
                      }}
                      className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      {isSignUpMode ? 'Existing user? Sign In' : 'New user? Sign Up'}
                    </button>
                  </div>

                  {isSignUpMode && (
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-bold text-slate-600">Full Name</label>
                      <input
                        type="text"
                        value={manualNameInput}
                        onChange={(e) => setManualNameInput(e.target.value)}
                        placeholder="e.g. John Doe"
                        required={isSignUpMode}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-blue-600 text-slate-800"
                      />
                    </div>
                  )}

                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-600">Email Address</label>
                    <input
                      type="email"
                      value={manualEmailInput}
                      onChange={(e) => setManualEmailInput(e.target.value)}
                      placeholder="name@example.com"
                      required
                      className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-blue-600 text-slate-800"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-600">Password</label>
                    <input
                      type="password"
                      value={manualPasswordInput}
                      onChange={(e) => setManualPasswordInput(e.target.value)}
                      placeholder="At least 6 characters"
                      required
                      minLength={6}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-blue-600 text-slate-800"
                    />
                  </div>

                  <div className="flex items-start gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="terms-checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <label htmlFor="terms-checkbox" className="text-[11px] text-slate-600 leading-snug cursor-pointer">
                      I accept the <span className="font-bold text-slate-800">Terms and Conditions</span> and <span className="font-bold text-slate-800">Privacy Policy</span>.
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={isManualSigningIn || !manualEmailInput.trim() || !manualPasswordInput.trim() || !termsAccepted}
                    className="w-full mt-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {isManualSigningIn ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <span>{isSignUpMode ? 'Sign Up' : 'Sign In'}</span>
                    )}
                  </button>

                  <div className="w-full flex items-center gap-3 my-1">
                    <div className="h-[1px] bg-slate-200 flex-1" />
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Or continue with</span>
                    <div className="h-[1px] bg-slate-200 flex-1" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isSigningIn}
                    className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 font-semibold text-xs rounded-xl shadow-sm border border-slate-200 transition-all cursor-pointer"
                  >
                    {isSigningIn ? (
                      <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                        </svg>
                        <span>Continue with Google (Any Email Account)</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleGoogleSignInWithRedirect}
                    disabled={isSigningIn}
                    className="w-full text-center text-[11px] text-slate-500 hover:text-blue-600 transition-colors cursor-pointer py-1"
                  >
                    Having popup issues? <span className="underline">Sign in with Redirect</span>
                  </button>
                </form>
              </div>
            )}

            {activeModal === 'createGig' && (
              <form onSubmit={handleCreateGigSubmit} className="flex flex-col gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Gig Title *</label>
                  <input 
                    type="text" 
                    value={gigTitle}
                    onChange={(e) => setGigTitle(e.target.value)}
                    placeholder="e.g. House Construction Assistance" 
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-blue-600" 
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Work Trade</label>
                    <select 
                      value={gigTrade}
                      onChange={(e) => setGigTrade(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-blue-600"
                    >
                      {WORK_TRADES.map(trade => (
                        <option key={trade} value={trade}>{trade}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Experience Needed</label>
                    <select 
                      value={gigExp}
                      onChange={(e) => setGigExp(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-blue-600"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Expert">Expert</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Description *</label>
                  <textarea 
                    rows={3} 
                    value={gigDesc}
                    onChange={(e) => setGigDesc(e.target.value)}
                    placeholder="Describe the work requirements..." 
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-blue-600" 
                  />
                </div>

                <div className="relative">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Location (Search & Select)</label>
                  <input 
                    type="text" 
                    value={gigLocationText}
                    onChange={(e) => {
                      setGigLocationText(e.target.value);
                      setShowGigSuggestions(true);
                    }}
                    placeholder="Type address or city..." 
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-blue-600" 
                  />
                  {showGigSuggestions && gigLocationSuggestions.length > 0 && (
                    <div className="absolute top-full mt-1 left-0 right-0 bg-white rounded-xl shadow-lg border border-slate-200 z-40 max-h-40 overflow-y-auto">
                      {gigLocationSuggestions.map((item) => (
                        <button
                          key={item.place_id}
                          type="button"
                          onClick={() => {
                            setGigLocationText(item.display_name);
                            setGigLat(parseFloat(item.lat));
                            setGigLon(parseFloat(item.lon));
                            setShowGigSuggestions(false);
                          }}
                          className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-blue-50 border-b border-slate-100 last:border-b-0"
                        >
                          {item.display_name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Budget ({userCurrency.code} {userCurrency.symbol}) *</label>
                  <input 
                    type="text" 
                    value={gigBudget}
                    onChange={(e) => setGigBudget(e.target.value)}
                    placeholder={`e.g. ${userCurrency.symbol}150 or ${userCurrency.symbol}40/hr`} 
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-blue-600" 
                  />
                </div>

                <button type="submit" className="mt-2 w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-xl shadow-md transition-colors cursor-pointer">
                  Publish Gig Post
                </button>
              </form>
            )}

            {activeModal === 'editGig' && (
              <form onSubmit={handleEditGigSubmit} className="flex flex-col gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Gig Title *</label>
                  <input 
                    type="text" 
                    value={gigTitle}
                    onChange={(e) => setGigTitle(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-blue-600" 
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Work Trade</label>
                    <select 
                      value={gigTrade}
                      onChange={(e) => setGigTrade(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-blue-600"
                    >
                      {WORK_TRADES.map(trade => (
                        <option key={trade} value={trade}>{trade}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Experience Needed</label>
                    <select 
                      value={gigExp}
                      onChange={(e) => setGigExp(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-blue-600"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Expert">Expert</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Description *</label>
                  <textarea 
                    rows={3} 
                    value={gigDesc}
                    onChange={(e) => setGigDesc(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-blue-600" 
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Budget ({userCurrency.code} {userCurrency.symbol}) *</label>
                  <input 
                    type="text" 
                    value={gigBudget}
                    onChange={(e) => setGigBudget(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-blue-600" 
                  />
                </div>

                <button type="submit" className="mt-2 w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-xl shadow-md transition-colors cursor-pointer">
                  Update Gig Post
                </button>
              </form>
            )}

            {activeModal === 'sellItem' && (
              <form onSubmit={handleSellItemSubmit} className="flex flex-col gap-3.5">
                {!currentUser && (
                  <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2 text-xs text-blue-900">
                    <span>Sign in to publish items for sale.</span>
                    <button
                      type="button"
                      onClick={() => setActiveModal('auth')}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold text-xs cursor-pointer shrink-0"
                    >
                      Sign In
                    </button>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Item Title *</label>
                  <input
                    type="text"
                    value={sellTitle}
                    onChange={(e) => setSellTitle(e.target.value)}
                    placeholder="e.g. Mountain Bike or Cordless Drill"
                    maxLength={140}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-blue-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                    <select
                      value={sellCategory}
                      onChange={(e) => setSellCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-blue-600"
                    >
                      {MARKETPLACE_ITEM_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Price ({userCurrency.code} {userCurrency.symbol}) *</label>
                    <input
                      type="text"
                      value={sellPrice}
                      onChange={(e) => setSellPrice(e.target.value)}
                      placeholder={`e.g. ${userCurrency.symbol}120`}
                      maxLength={40}
                      required
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pickup / Item Location</label>
                  <input
                    type="text"
                    value={sellLocation}
                    onChange={(e) => setSellLocation(e.target.value)}
                    placeholder="City or neighborhood"
                    maxLength={120}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Item Photo (Optional)</label>
                  {sellImage ? (
                    <div className="flex flex-col gap-2">
                      <div className="aspect-video w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                        <img src={sellImage} alt="Item preview" className="w-full h-full object-cover" />
                      </div>
                      <button
                        type="button"
                        onClick={() => setSellImage('')}
                        className="self-start px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        Remove Photo
                      </button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600 cursor-pointer transition-colors">
                      <Camera className="w-4 h-4 text-emerald-600" />
                      <span>Upload Item Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleSellImageChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Description *</label>
                  <textarea
                    rows={3}
                    value={sellDesc}
                    onChange={(e) => setSellDesc(e.target.value)}
                    placeholder="Condition, details, and pickup notes..."
                    maxLength={2000}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-blue-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSellingItem}
                  className="mt-2 w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  {isSellingItem ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Tag className="w-4 h-4" />
                      <span>Publish Item for Sale</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {activeModal === 'rateGig' && ratingGigTarget && (
              <form onSubmit={handleRatingSubmit} className="flex flex-col items-center gap-4 py-2">
                <p className="text-xs text-slate-600 text-center">
                  Rate the worker who completed <strong className="text-slate-800">"{ratingGigTarget.title}"</strong>:
                </p>
                <div className="flex items-center gap-2 my-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setSelectedRating(star)}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                    >
                      <Star className={`w-8 h-8 ${star <= selectedRating ? 'text-amber-500 fill-amber-500' : 'text-slate-300'}`} />
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-md transition-colors cursor-pointer"
                >
                  Submit Rating & Complete
                </button>
              </form>
            )}

            {activeModal === 'thankOwner' && (
              <div className="flex flex-col items-center text-center gap-4 py-3">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="flex flex-col gap-1">
                  <h4 className="text-base font-bold text-slate-800">Thank You! 🙏</h4>
                  <p className="text-xs text-slate-600">
                    Thank you for rating the user and marking this gig as completed!
                  </p>
                </div>
                <button
                  onClick={() => setActiveModal('none')}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-md transition-colors cursor-pointer mt-2"
                >
                  Done
                </button>
              </div>
            )}

            {activeModal === 'congratsGig' && latestCreatedGig && (
              <div className="flex flex-col items-center text-center gap-4 py-3">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="flex flex-col gap-1">
                  <h4 className="text-base font-bold text-slate-800">Gig Published Successfully!</h4>
                  <p className="text-xs text-slate-600">
                    Your gig post <strong className="text-slate-800">"{latestCreatedGig.title}"</strong> is now live on the map for all users to see and apply.
                  </p>
                </div>
                <button
                  onClick={() => setActiveModal('none')}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-md transition-colors cursor-pointer mt-2"
                >
                  View on Map
                </button>
              </div>
            )}

            {activeModal === 'congratsComplete' && (
              <div className="flex flex-col items-center text-center gap-4 py-3">
                <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-500 flex items-center justify-center animate-bounce">
                  <Star className="w-8 h-8 fill-current" />
                </div>
                <div className="flex flex-col gap-1">
                  <h4 className="text-base font-bold text-slate-800">Congratulations! 🎉</h4>
                  <p className="text-xs text-slate-600">
                    You successfully completed the gig and received a <strong>5-Star Rating</strong> from the client!
                  </p>
                </div>
                <button
                  onClick={() => setActiveModal('none')}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-md transition-colors cursor-pointer mt-2"
                >
                  Continue Exploring
                </button>
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* Marketplace Item Detail Modal */}
      {selectedMarketItem && (
        <div
          onClick={() => setSelectedMarketItem(null)}
          className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[1300] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:w-[460px] bg-white rounded-3xl shadow-2xl p-6 border border-slate-100 animate-in fade-in duration-200 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700">{selectedMarketItem.category}</span>
              <button 
                onClick={() => setSelectedMarketItem(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="aspect-video w-full rounded-2xl overflow-hidden bg-slate-100 flex items-center justify-center">
              {selectedMarketItem.image ? (
                <img src={selectedMarketItem.image} alt={selectedMarketItem.title} className="w-full h-full object-cover" />
              ) : (
                <Tag className="w-12 h-12 text-slate-300" />
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-slate-900">{selectedMarketItem.title}</h3>
                <span className="text-lg font-extrabold text-blue-600 shrink-0">{formatWithCurrency(selectedMarketItem.price, userCurrency)}</span>
              </div>
              <span className="text-xs text-slate-500 flex items-center gap-1.5">
                {selectedMarketItem.sellerPhoto && (
                  <img src={selectedMarketItem.sellerPhoto} alt={selectedMarketItem.seller} referrerPolicy="no-referrer" className="w-5 h-5 rounded-full object-cover border border-slate-200" />
                )}
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>{selectedMarketItem.location} • Listed by {selectedMarketItem.seller}</span>
              </span>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{selectedMarketItem.description}</p>
            </div>
            {currentUser && selectedMarketItem.userId === currentUser.uid ? (
              <button
                onClick={() => handleDeleteMarketItem(selectedMarketItem)}
                disabled={isDeletingMarketItem}
                className="mt-2 w-full py-3 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-semibold text-sm rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeletingMarketItem ? 'Removing...' : 'Delete Listing'}</span>
              </button>
            ) : (
              <button 
                onClick={() => {
                  if (!currentUser) {
                    setSelectedMarketItem(null);
                    setActiveModal('auth');
                    return;
                  }
                  if (isReferralInactive) {
                    showToast('Account Inactive: Only Tenant-approved referrals can message or apply. You can still browse.', 'error');
                    return;
                  }
                  showToast(`Message sent to ${selectedMarketItem.seller}!`, 'success');
                  setSelectedMarketItem(null);
                }}
                className={`mt-2 w-full py-3 text-white font-semibold text-sm rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                  isReferralInactive ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {isReferralInactive ? <Lock className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
                <span>{isReferralInactive ? 'Inactive — Approval Needed' : 'Message Seller'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Selected Market Gig Detail Modal */}
      {selectedMarketGig && (() => {
        const profileRef = selectedMarketGig.userId ? usersById[selectedMarketGig.userId] : undefined;
        const ownerName = selectedMarketGig.ownerName || profileRef?.displayName || 'Gig Owner';
        const ownerPhoto = selectedMarketGig.ownerPhoto || profileRef?.photoURL || '';
        return (
        <div
          onClick={() => setSelectedMarketGig(null)}
          className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[1300] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:w-[480px] bg-white rounded-3xl shadow-[0_0_30px_rgba(16,185,129,0.28)] p-6 border-2 border-emerald-500 ring-2 ring-emerald-400/40 animate-in fade-in duration-200 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full p-[2px] bg-emerald-500 ring-2 ring-emerald-300/80 shadow-sm shrink-0 overflow-hidden">
                  {ownerPhoto ? (
                    <img src={ownerPhoto} alt={ownerName} referrerPolicy="no-referrer" className="w-full h-full rounded-full object-cover" />
                  ) : (
                    <div className="w-full h-full rounded-full bg-emerald-700 text-white text-xs font-black flex items-center justify-center">
                      {ownerName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-slate-900">{ownerName}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 w-fit">
                    {selectedMarketGig.workTrade}
                  </span>
                </div>
              </div>
              <button 
                onClick={() => setSelectedMarketGig(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
              <img
                src={TRADE_IMAGES[selectedMarketGig.workTrade] || DEFAULT_GIG_IMAGE}
                alt={selectedMarketGig.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-xl bg-black/85 backdrop-blur-xs text-emerald-300 text-sm font-extrabold shadow-md flex items-center gap-1.5 border border-emerald-500/40">
                <span>Budget:</span>
                <span className="text-white">{formatWithCurrency(selectedMarketGig.budget, userCurrency)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="text-lg font-bold text-slate-900 leading-snug">
                {selectedMarketGig.title}
              </h3>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-blue-500" />
                  {selectedMarketGig.locationName}
                </span>
                <span>•</span>
                <span>Experience: <strong className="text-slate-700">{selectedMarketGig.experienceNeeded}</strong></span>
                <span>•</span>
                <span className={`font-semibold ${selectedMarketGig.status === 'active' ? 'text-emerald-600' : selectedMarketGig.status === 'pending' ? 'text-amber-600' : 'text-blue-600'}`}>
                  {selectedMarketGig.status === 'active' ? 'In Progress' : selectedMarketGig.status === 'pending' ? 'Applicant Pending' : 'Open'}
                </span>
              </div>
              {selectedMarketGig.cancellation && (
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 flex flex-col gap-1 text-xs text-amber-900 mt-1">
                  <span className="font-bold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    Previous Cancellation Reason ({selectedMarketGig.cancellation.cancelledBy === 'owner' ? 'Owner' : 'Worker'}):
                  </span>
                  <p className="italic">"{selectedMarketGig.cancellation.reason}"</p>
                  <span className="text-[10px] text-amber-700">Sent by {selectedMarketGig.cancellation.cancelledByName}</span>
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex flex-col gap-2 mt-2">
              <button
                onClick={() => handleViewGigOnMap(selectedMarketGig)}
                className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Navigation className="w-4 h-4 text-emerald-600" />
                <span>View Profile Marker on Map</span>
              </button>

              {!currentUser ? (
                <button
                  onClick={() => {
                    setSelectedMarketGig(null);
                    setActiveModal('auth');
                  }}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Sign In with Google to Apply</span>
                </button>
              ) : currentUser.uid === selectedMarketGig.userId ? (
                <div className="flex flex-col gap-2">
                  <div className="text-center text-xs font-semibold text-slate-500 bg-slate-100 py-2 rounded-xl">
                    Your Gig Post
                  </div>
                  {selectedMarketGig.status === 'pending' && selectedMarketGig.applicant && (
                    <button
                      onClick={() => {
                        const target = selectedMarketGig;
                        setSelectedMarketGig(null);
                        setPendingApplicantModalGig(target);
                      }}
                      className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Bell className="w-4 h-4" />
                      <span>Review Applicant: {selectedMarketGig.applicant.displayName}</span>
                    </button>
                  )}
                  {selectedMarketGig.status === 'active' && (
                    <>
                      <button
                        onClick={() => {
                          const target = selectedMarketGig;
                          setSelectedMarketGig(null);
                          setActiveModal('rateGig');
                          setRatingGigTarget(target);
                        }}
                        className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Star className="w-4 h-4 fill-current" />
                        <span>Mark Completed & Rate Worker</span>
                      </button>
                      <button
                        onClick={() => {
                          const target = selectedMarketGig;
                          setSelectedMarketGig(null);
                          setCancellingGigTarget({ gig: target, role: 'owner' });
                          setCancelReasonText('');
                        }}
                        className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Ban className="w-4 h-4" />
                        <span>Cancel Gig Navigation (Give Reason)</span>
                      </button>
                    </>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        const target = selectedMarketGig;
                        setSelectedMarketGig(null);
                        setEditingGigTarget(target);
                        setGigTitle(target.title);
                        setGigTrade(target.workTrade);
                        setGigDesc(target.description);
                        setGigExp(target.experienceNeeded);
                        setGigBudget(target.budget);
                        setGigLocationText(target.locationName);
                        setGigLat(target.lat);
                        setGigLon(target.lon);
                        setActiveModal('editGig');
                      }}
                      className="py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => {
                        const target = selectedMarketGig;
                        setSelectedMarketGig(null);
                        setDeletingGigTarget(target);
                      }}
                      className="py-2 bg-red-50 hover:bg-red-100 text-red-600 font-semibold text-xs rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ) : selectedMarketGig.status === 'open' ? (
                <button
                  onClick={() => handleApplyGig(selectedMarketGig)}
                  className={`w-full py-3 text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                    isReferralInactive ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {isReferralInactive ? <Lock className="w-4 h-4" /> : <Briefcase className="w-4 h-4" />}
                  <span>{isReferralInactive ? 'Inactive — Tenant Approval Needed' : 'Apply for Gig'}</span>
                </button>
              ) : selectedMarketGig.status === 'pending' ? (
                <div className="text-center text-xs font-semibold text-amber-800 bg-amber-50 py-2.5 rounded-xl border border-amber-200">
                  {selectedMarketGig.applicant?.uid === currentUser.uid
                    ? 'Application Sent — Waiting for Owner to Accept'
                    : 'Another user has applied — Pending owner review'}
                </div>
              ) : selectedMarketGig.status === 'active' ? (
                <div className="flex flex-col gap-2">
                  <div className="text-center text-xs font-semibold text-emerald-700 bg-emerald-50 py-2.5 rounded-xl border border-emerald-200">
                    {activeGig?.id === selectedMarketGig.id ? 'You are currently navigating to this gig' : 'Gig in progress (Worker currently navigating)'}
                  </div>
                  {activeGig?.id === selectedMarketGig.id && (
                    <button
                      onClick={() => {
                        const target = selectedMarketGig;
                        setSelectedMarketGig(null);
                        setCancellingGigTarget({ gig: target, role: 'worker' });
                        setCancelReasonText('');
                      }}
                      className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Ban className="w-4 h-4" />
                      <span>Cancel Navigation (Give Reason)</span>
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
        ); })()}

      {/* Cancel Navigation Modal (Worker & Owner mutual cancellation with required reason) */}
      {cancellingGigTarget && (
        <div
          onClick={() => setCancellingGigTarget(null)}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[1300] flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:w-[460px] bg-white rounded-3xl shadow-2xl p-6 border border-slate-100 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
                  <Ban className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Cancel Gig Navigation
                </h3>
              </div>
              <button
                onClick={() => setCancellingGigTarget(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="bg-amber-50 border border-amber-200 p-3 rounded-2xl flex flex-col gap-1">
              <span className="text-xs font-bold text-amber-900">
                Notice to {cancellingGigTarget.role === 'owner' ? 'Worker' : 'Gig Owner'}:
              </span>
              <p className="text-xs text-amber-800 leading-relaxed">
                You must provide a cancellation reason to the {cancellingGigTarget.role === 'owner' ? 'worker' : 'gig owner'} before cancelling navigation for <strong>"{cancellingGigTarget.gig.title}"</strong>.
              </p>
            </div>

            <form onSubmit={handleConfirmCancelNavigation} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700">Select Quick Reason or Type Below *</label>
                <div className="flex flex-wrap gap-1.5">
                  {(cancellingGigTarget.role === 'owner' ? [
                    'Found alternative help',
                    'No longer need service',
                    'Worker delayed / unreachable',
                    'Project postponed or cancelled',
                    'Mistake in gig details',
                  ] : [
                    'Vehicle / transit breakdown',
                    'Unexpected emergency',
                    'Schedule conflict',
                    'Safety concerns',
                    'Incorrect location / scope',
                  ]).map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setCancelReasonText(chip)}
                      className={`text-[11px] px-2.5 py-1 rounded-xl transition-colors cursor-pointer border ${
                        cancelReasonText === chip 
                          ? 'bg-blue-600 text-white border-blue-600' 
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700">Detailed Reason *</label>
                <textarea
                  value={cancelReasonText}
                  onChange={(e) => setCancelReasonText(e.target.value)}
                  placeholder="Explain why you are cancelling this navigation..."
                  rows={3}
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-blue-600 resize-none text-slate-800"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancellingGigTarget(null)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Keep Navigating
                </button>
                <button
                  type="submit"
                  disabled={!cancelReasonText.trim() || isSubmittingCancel}
                  className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSubmittingCancel ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Ban className="w-3.5 h-3.5" />
                      <span>Confirm & Send Reason</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Received Cancellation Notice Modal */}
      {receivedCancellationNotice && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[1300] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full md:w-[440px] bg-white rounded-3xl shadow-2xl p-6 border border-slate-100 flex flex-col gap-4 text-center items-center">
            <div className="w-14 h-14 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
              <Ban className="w-7 h-7" />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-red-600">
                Navigation Cancelled
              </span>
              <h3 className="text-base font-bold text-slate-900">
                {receivedCancellationNotice.role === 'owner' ? 'Gig Owner' : 'Worker'} Cancelled Navigation
              </h3>
              <p className="text-xs text-slate-500">
                For gig: <strong className="text-slate-700">"{receivedCancellationNotice.gigTitle}"</strong>
              </p>
            </div>

            <div className="w-full bg-red-50/80 border border-red-200 p-3.5 rounded-2xl flex flex-col gap-1 text-left">
              <span className="text-[11px] font-bold text-red-900">
                Reason given by {receivedCancellationNotice.from}:
              </span>
              <p className="text-xs text-red-800 italic leading-relaxed">
                "{receivedCancellationNotice.reason}"
              </p>
            </div>

            <button
              onClick={() => setReceivedCancellationNotice(null)}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-md transition-colors cursor-pointer mt-1"
            >
              Understood
            </button>
          </div>
        </div>
      )}

      {/* Centered Applicant Pop-up Modal (Center of Screen for Gig Owner) */}
      {pendingApplicantModalGig && pendingApplicantModalGig.applicant && (
        <div
          onClick={() => {
            if (pendingApplicantModalGig.applicant?.appliedAt) {
              dismissedApplicantTimestampsRef.current[pendingApplicantModalGig.id] = pendingApplicantModalGig.applicant.appliedAt;
            }
            setPendingApplicantModalGig(null);
          }}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1300] flex items-center justify-center p-4 animate-in fade-in zoom-in-95 duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 border-2 border-amber-300 flex flex-col gap-4 relative"
          >
            <div className="flex justify-end">
              <button
                onClick={() => {
                  if (pendingApplicantModalGig.applicant?.appliedAt) {
                    dismissedApplicantTimestampsRef.current[pendingApplicantModalGig.id] = pendingApplicantModalGig.applicant.appliedAt;
                  }
                  setPendingApplicantModalGig(null);
                }}
                className="px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
              >
                Later
              </button>
            </div>

            <div className="flex flex-col items-center text-center gap-2 pt-1">
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 animate-bounce" />
                <span>New Gig Applicant</span>
              </span>
              <h3 className="text-lg font-extrabold text-slate-900">
                {pendingApplicantModalGig.title}
              </h3>
              <span className="text-sm font-black text-emerald-700 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200">
                Budget: {formatWithCurrency(pendingApplicantModalGig.budget, userCurrency)}
              </span>
            </div>

            <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              {pendingApplicantModalGig.applicant.photoURL ? (
                <img
                  src={pendingApplicantModalGig.applicant.photoURL}
                  alt={pendingApplicantModalGig.applicant.displayName}
                  className="w-14 h-14 rounded-full object-cover border-2 border-amber-400 shadow-md shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-800 border-2 border-amber-400 shadow-md shrink-0 flex items-center justify-center text-base font-black">
                  {pendingApplicantModalGig.applicant.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-slate-900 truncate">
                  {pendingApplicantModalGig.applicant.displayName}
                </span>
                {pendingApplicantModalGig.applicant.email && (
                  <span className="text-xs text-slate-500 truncate">
                    {pendingApplicantModalGig.applicant.email}
                  </span>
                )}
                <span className="text-[11px] text-blue-600 font-semibold mt-0.5">
                  Wants to start navigating to your gig
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-500 text-center leading-relaxed">
              Accepting this applicant will immediately start road navigation from their location to your gig destination.
            </p>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                onClick={() => handleDeclineApplicant(pendingApplicantModalGig)}
                className="py-3 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs rounded-2xl border border-red-200 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <UserX className="w-4 h-4" />
                <span>Decline</span>
              </button>
              <button
                onClick={() => handleAcceptApplicant(pendingApplicantModalGig)}
                className="py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-2xl shadow-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <UserCheck className="w-4 h-4" />
                <span>Accept & Start Nav</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Gig Post Confirmation Modal */}
      {deletingGigTarget && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1300] flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 border border-slate-100 flex flex-col gap-4 text-center items-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-base font-bold text-slate-900">Delete Gig Post?</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Are you sure you want to permanently remove <strong>"{deletingGigTarget.title}"</strong> from the map and gig posts?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 w-full pt-1">
              <button
                onClick={() => setDeletingGigTarget(null)}
                disabled={isDeletingGig}
                className="py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Keep Post
              </button>
              <button
                onClick={handleConfirmDeleteGig}
                disabled={isDeletingGig}
                className="py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                {isDeletingGig ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Post</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Professional Seeker Board Overlay on Map Click */}
      {selectedMapSeeker && (() => {
        const isMe = Boolean(currentUser && selectedMapSeeker.uid === currentUser.uid);
        const avatarSrc = selectedMapSeeker.faceSelfie || selectedMapSeeker.photoURL;
        const formattedRate = selectedMapSeeker.seekerRate
          ? formatWithCurrency(selectedMapSeeker.seekerRate, userCurrency)
          : 'Negotiable';

        const handleBoardHireSubmit = async (e: React.FormEvent) => {
          e.preventDefault();
          if (!currentUser) {
            setSelectedMapSeeker(null);
            setActiveModal('auth');
            return;
          }
          if (isReferralInactive) {
            showToast('Account Inactive: Only Main Admin-approved referrals can hire or apply. You can browse freely.', 'error');
            return;
          }
          if (!seekerBoardHireMsg.trim()) return;
          setIsSendingBoardHire(true);
          try {
            await updateDoc(doc(db, 'users', selectedMapSeeker.uid), {
              hireRequest: {
                fromUid: currentUser.uid,
                fromName: currentUser.displayName || 'Employer',
                fromPhoto: userFaceSelfie || currentUser.photoURL || '',
                message: seekerBoardHireMsg.trim().slice(0, 500),
                requestedAt: Date.now(),
              },
            });
            const targetName = selectedMapSeeker.displayName;
            setSeekerBoardHireMsg('');
            setSelectedMapSeeker(null);
            showToast(`Hire request sent to ${targetName}!`, 'success');
          } catch (err) {
            console.error('Error sending hire request from board:', err);
            showToast('Failed to send hire request. Please try again.', 'error');
          } finally {
            setIsSendingBoardHire(false);
          }
        };

        return (
          <div
            onClick={() => setSelectedMapSeeker(null)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] z-[1280] flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-150"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-[440px] bg-white rounded-t-3xl sm:rounded-3xl shadow-[0_24px_60px_rgba(15,23,42,0.35)] border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Executive Dark Header Band */}
              <div className="bg-slate-900 text-white px-5 pt-3 pb-5 flex flex-col gap-4">
                <div className="sm:hidden w-10 h-1 rounded-full bg-slate-600 mx-auto" />

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                      {isMe ? 'Your Seeker Profile' : 'Available For Hire'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedMapSeeker(null)}
                    aria-label="Close Seeker Board"
                    className="w-11 h-11 -mr-2 -my-2 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-slate-800 ring-2 ring-cyan-400/70 overflow-hidden shrink-0 shadow-lg flex items-center justify-center">
                    {avatarSrc ? (
                      <img
                        src={avatarSrc}
                        alt={selectedMapSeeker.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-lg font-black text-cyan-300">
                        {selectedMapSeeker.displayName.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                    <h3 className="text-lg font-extrabold tracking-tight text-white truncate">
                      {selectedMapSeeker.displayName}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-slate-300 truncate">
                      <span className="font-bold text-cyan-300 truncate">{selectedMapSeeker.seekerTrade}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-300 shrink-0 tabular-nums">
                        {formatDistanceAway(selectedMapSeeker.distKm)} away
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Hairline Tabular Metrics Strip */}
              <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 divide-x divide-slate-200 shrink-0">
                <div className="px-4 py-3 flex flex-col gap-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Rate</span>
                  <span className="text-sm font-extrabold text-slate-900 tabular-nums truncate">
                    {formattedRate}
                  </span>
                </div>
                <div className="px-4 py-3 flex flex-col gap-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Distance</span>
                  <span className="text-sm font-extrabold text-slate-900 tabular-nums truncate">
                    {formatDistanceAway(selectedMapSeeker.distKm)}
                  </span>
                </div>
                <div className="px-4 py-3 flex flex-col gap-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Updated</span>
                  <span className="text-sm font-extrabold text-slate-900 tabular-nums truncate">
                    {formatTimeAgo(selectedMapSeeker.seekerUpdatedAt)}
                  </span>
                </div>
              </div>

              {/* Scrollable Body Content */}
              <div className="p-5 flex flex-col gap-4 overflow-y-auto bg-white">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                    Overview &amp; Availability
                  </span>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {selectedMapSeeker.seekerBio || 'Verified local worker ready to start on short notice.'}
                  </p>
                </div>

                {/* Work Experience Section */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-cyan-600" />
                      <span>Work Experience ({selectedMapSeeker.seekerExperiences?.length || 0})</span>
                    </span>
                  </div>
                  {selectedMapSeeker.seekerExperiences && selectedMapSeeker.seekerExperiences.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      {selectedMapSeeker.seekerExperiences.map((exp, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl border border-slate-200 bg-slate-50/75 flex flex-col gap-1"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-900">{exp.role}</span>
                            {exp.duration && (
                              <span className="text-[11px] font-semibold text-cyan-700 shrink-0 tabular-nums">
                                {exp.duration}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">{exp.details}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No detailed work experience added yet.</p>
                  )}
                </div>

                {/* Supporting References Section */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Supporting References ({selectedMapSeeker.seekerReferences?.length || 0})</span>
                    </span>
                  </div>
                  {selectedMapSeeker.seekerReferences && selectedMapSeeker.seekerReferences.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      {selectedMapSeeker.seekerReferences.map((ref, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/45 flex flex-col gap-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-col min-w-0">
                              <span className="text-xs font-extrabold text-slate-900 truncate">{ref.name}</span>
                              {ref.relationship && (
                                <span className="text-[11px] font-semibold text-emerald-700 truncate">
                                  {ref.relationship}
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed italic">
                            &ldquo;{ref.note}&rdquo;
                          </p>
                          <div className="pt-1 border-t border-emerald-200/60 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                            <span className="font-semibold text-slate-700 truncate">Contact: {ref.contact}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No supporting references added yet.</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 py-2.5 border-y border-slate-100 text-xs text-slate-600">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="font-semibold text-slate-700 truncate">
                      {selectedMapSeeker.seekerLocationName || 'Local Area'}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-400 shrink-0">Live GPS Pin</span>
                </div>

                {isMe ? (
                  <div className="flex flex-col gap-3 pt-1">
                    <p className="text-xs text-slate-500">
                      Your glowing Seeker pin is visible on the map so nearby clients can hire you directly.
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMapSeeker(null);
                          setHideSeekerBoard(false);
                          setShowSeekerEditor(true);
                          setActiveModal('allSeekers');
                        }}
                        className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <Edit3 className="w-4 h-4" />
                        <span>Edit Profile</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMapSeeker(null);
                          handleSaveSeekerStatus(false);
                        }}
                        className="min-h-[44px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                      >
                        Pause Status
                      </button>
                    </div>
                  </div>
                ) : !currentUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMapSeeker(null);
                      setActiveModal('auth');
                    }}
                    className="w-full min-h-[46px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Sign In to Send Hire Request</span>
                  </button>
                ) : isReferralInactive ? (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                    <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="flex flex-col gap-0.5">
                      <span className="font-bold">Account Approval Pending</span>
                      <span className="text-[11px] text-amber-800 leading-relaxed">
                        You can view Seeker profiles freely, and hiring unlocks once Main Admin approves your referral.
                      </span>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleBoardHireSubmit} className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                        Direct Hire Offer *
                      </label>
                      <textarea
                        value={seekerBoardHireMsg}
                        onChange={(e) => setSeekerBoardHireMsg(e.target.value)}
                        placeholder={`Describe the ${selectedMapSeeker.seekerTrade} job, schedule, and location...`}
                        rows={3}
                        required
                        className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-slate-900 resize-none text-slate-800"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSendingBoardHire || !seekerBoardHireMsg.trim()}
                      className="w-full min-h-[46px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                    >
                      {isSendingBoardHire ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Send Hire Request</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Hire Seeker Modal */}
      {hiringSeekerTarget && (
        <div
          onClick={() => setHiringSeekerTarget(null)}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1300] flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 border-2 border-cyan-300 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-full bg-cyan-100 text-cyan-700 flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">Hire Seeker</h3>
              </div>
              <button
                onClick={() => setHiringSeekerTarget(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-cyan-50/70 border border-cyan-200">
              <div className="w-12 h-12 rounded-full p-[2px] bg-gradient-to-tr from-cyan-400 to-teal-400 shadow-[0_0_12px_rgba(34,211,238,0.65)] shrink-0 overflow-hidden">
                {hiringSeekerTarget.faceSelfie || hiringSeekerTarget.photoURL ? (
                  <img
                    src={hiringSeekerTarget.faceSelfie || hiringSeekerTarget.photoURL}
                    alt={hiringSeekerTarget.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-cyan-700 text-white text-xs font-black flex items-center justify-center">
                    {hiringSeekerTarget.displayName.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-sm font-extrabold text-slate-900 truncate">{hiringSeekerTarget.displayName}</span>
                <span className="text-xs font-bold text-cyan-700 truncate">
                  {hiringSeekerTarget.seekerTrade}
                  {hiringSeekerTarget.seekerRate ? ` • ${formatWithCurrency(hiringSeekerTarget.seekerRate, userCurrency)}` : ''}
                </span>
              </div>
            </div>

            {((hiringSeekerTarget.seekerExperiences && hiringSeekerTarget.seekerExperiences.length > 0) ||
              (hiringSeekerTarget.seekerReferences && hiringSeekerTarget.seekerReferences.length > 0)) && (
              <div className="max-h-44 overflow-y-auto flex flex-col gap-2 pr-0.5">
                {hiringSeekerTarget.seekerExperiences && hiringSeekerTarget.seekerExperiences.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Briefcase className="w-3 h-3 text-cyan-600" />
                      <span>Experience ({hiringSeekerTarget.seekerExperiences.length})</span>
                    </span>
                    {hiringSeekerTarget.seekerExperiences.map((exp, idx) => (
                      <div key={idx} className="text-xs text-slate-700">
                        <span className="font-bold text-slate-900">{exp.role}</span>
                        {exp.duration ? <span className="text-cyan-700 font-semibold"> ({exp.duration})</span> : null}
                        <p className="text-[11px] text-slate-600">{exp.details}</p>
                      </div>
                    ))}
                  </div>
                )}
                {hiringSeekerTarget.seekerReferences && hiringSeekerTarget.seekerReferences.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200 flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      <span>Supporting References ({hiringSeekerTarget.seekerReferences.length})</span>
                    </span>
                    {hiringSeekerTarget.seekerReferences.map((ref, idx) => (
                      <div key={idx} className="text-xs text-slate-700">
                        <span className="font-bold text-slate-900">{ref.name}</span>
                        {ref.relationship ? <span className="text-emerald-700"> · {ref.relationship}</span> : null}
                        <p className="text-[11px] text-slate-600 italic">&ldquo;{ref.note}&rdquo;</p>
                        <p className="text-[11px] font-semibold text-slate-700">Contact: {ref.contact}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSendHireRequest} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700">Job Details &amp; Offer *</label>
                <textarea
                  value={hireMessage}
                  onChange={(e) => setHireMessage(e.target.value)}
                  placeholder="Describe the job, time, and address..."
                  rows={3}
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-cyan-600 resize-none text-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setHiringSeekerTarget(null)}
                  className="py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!hireMessage.trim() || isSendingHire}
                  className="py-2.5 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSendingHire ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Send Hire Request</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Incoming Hire Request Notice Modal */}
      {receivedHireNotice && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1300] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 border-2 border-cyan-400 flex flex-col gap-4 text-center items-center">
            <div className="w-14 h-14 rounded-full bg-cyan-100 text-cyan-700 flex items-center justify-center shadow-[0_0_18px_rgba(34,211,238,0.5)]">
              <Bell className="w-7 h-7 animate-bounce" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-black uppercase tracking-wider text-cyan-700">
                New Hire Request!
              </span>
              <h3 className="text-base font-extrabold text-slate-900">
                {receivedHireNotice.fromName} wants to hire you
              </h3>
            </div>
            <div className="w-full bg-cyan-50 border border-cyan-200 p-3.5 rounded-2xl text-left">
              <p className="text-xs text-slate-800 leading-relaxed">
                &ldquo;{receivedHireNotice.message}&rdquo;
              </p>
            </div>
            <button
              onClick={() => setReceivedHireNotice(null)}
              className="w-full py-3 bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs rounded-xl shadow-md transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}

      {/* Face Selfie Capture Modal for New Users & Location Pin Updates */}
      <FaceSelfieModal
        isOpen={showSelfieModal && !showSplashScreen}
        isMandatoryForNewUser={isNewUserSelfiePrompt}
        existingSelfie={userFaceSelfie}
        nextAllowedUpdateAt={nextSelfieUpdateAt}
        onSave={handleSaveFaceSelfie}
        onClose={() => {
          selfiePromptDismissedRef.current = true;
          setShowSelfieModal(false);
          setIsNewUserSelfiePrompt(false);
          handleContinueAfterSelfie();
        }}
      />

      {/* Post-Selfie Single Plan Selection & ID Verification Pop-up (Tenant Sub OR User Sub) */}
      {showPlanSelectionModal && !showSplashScreen && !showSelfieModal && (
        <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs z-[1355] flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-150">
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-[480px] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
          >
            {/* Dark Header */}
            <div className="bg-slate-900 text-white px-5 pt-3 pb-4 flex flex-col gap-2.5 shrink-0">
              <div className="sm:hidden w-10 h-1 rounded-full bg-slate-600 mx-auto" />
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    {planChoiceStep === 'choose' ? 'Step 1 of 2 · Single Plan Selection' : 'Step 2 of 2 · ID Verification'}
                  </span>
                  <h3 className="text-lg font-extrabold tracking-tight text-white">
                    {planChoiceStep === 'choose'
                      ? 'Choose Your Plan'
                      : planChoiceDraft === 'tenant_sub'
                        ? 'Verify ID for Tenant Sub'
                        : 'Verify ID for User Sub'}
                  </h3>
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {planChoiceStep === 'choose'
                  ? 'Select one plan below. Referrals can only choose one plan, followed by ID document submission for approval.'
                  : 'Capture or upload your ID document depending on how your ID looks. Once approved, your 30-day countdown timer begins.'}
              </p>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto flex flex-col gap-4 bg-white">
              {planChoiceStep === 'choose' ? (
                <>
                  {(isParentTenantCapReached || isParentUserSubCapReached) && (
                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        {isParentTenantCapReached && isParentUserSubCapReached
                          ? `This referral tenant has reached both limits (${REFERRAL_TENANT_MAX_TENANTS} Tenants and ${REFERRAL_TENANT_MAX_USER_SUBS} User Subs).`
                          : isParentTenantCapReached
                            ? `This referral tenant has reached the ${REFERRAL_TENANT_MAX_TENANTS}/${REFERRAL_TENANT_MAX_TENANTS} Tenant Sub signup limit. You can still select User Sub.`
                            : `This referral tenant has reached the ${REFERRAL_TENANT_MAX_USER_SUBS}/${REFERRAL_TENANT_MAX_USER_SUBS} User Sub signup limit. You can still select Tenant Sub.`}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={isParentTenantCapReached}
                      onClick={() => {
                        if (!isParentTenantCapReached) setPlanChoiceDraft('tenant_sub');
                      }}
                      className={`p-4 rounded-2xl border-2 text-left flex flex-col gap-2.5 transition-all ${
                        isParentTenantCapReached
                          ? 'border-slate-200 bg-slate-100 opacity-60 cursor-not-allowed'
                          : planChoiceDraft === 'tenant_sub'
                            ? 'border-teal-600 bg-teal-50/70 shadow-sm cursor-pointer'
                            : 'border-slate-200 bg-white hover:border-teal-300 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-11 h-11 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                          <Home className="w-6 h-6" />
                        </div>
                        {planChoiceDraft === 'tenant_sub' && !isParentTenantCapReached && (
                          <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0" />
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-extrabold text-slate-900">
                          {isParentTenantCapReached ? `Tenant Sub (${REFERRAL_TENANT_MAX_TENANTS}/${REFERRAL_TENANT_MAX_TENANTS} Full)` : 'Tenant Sub'}
                        </span>
                        <span className="text-xs text-slate-600 leading-relaxed">
                          Manage a Tenant Dashboard, network referrals, and sub-profits. Hides User Sub &amp; includes a 30-day countdown timer after approval.
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={isParentUserSubCapReached}
                      onClick={() => {
                        if (!isParentUserSubCapReached) setPlanChoiceDraft('user_sub');
                      }}
                      className={`p-4 rounded-2xl border-2 text-left flex flex-col gap-2.5 transition-all ${
                        isParentUserSubCapReached
                          ? 'border-slate-200 bg-slate-100 opacity-60 cursor-not-allowed'
                          : planChoiceDraft === 'user_sub'
                            ? 'border-violet-600 bg-violet-50/70 shadow-sm cursor-pointer'
                            : 'border-slate-200 bg-white hover:border-violet-300 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-11 h-11 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-6 h-6" />
                        </div>
                        {planChoiceDraft === 'user_sub' && !isParentUserSubCapReached && (
                          <CheckCircle2 className="w-5 h-5 text-violet-600 shrink-0" />
                        )}
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-extrabold text-slate-900">
                          {isParentUserSubCapReached ? `User Sub (${REFERRAL_TENANT_MAX_USER_SUBS}/${REFERRAL_TENANT_MAX_USER_SUBS} Full)` : 'User Sub'}
                        </span>
                        <span className="text-xs text-slate-600 leading-relaxed">
                          Full member access to gigs, seekers, and marketplace. Hides Tenant Sub &amp; includes a 30-day countdown timer after approval.
                        </span>
                      </div>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={
                      !planChoiceDraft ||
                      (planChoiceDraft === 'tenant_sub' && isParentTenantCapReached) ||
                      (planChoiceDraft === 'user_sub' && isParentUserSubCapReached)
                    }
                    onClick={() => {
                      if (planChoiceDraft) setPlanChoiceStep('upload_id');
                    }}
                    className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-bold text-xs transition-colors cursor-pointer"
                  >
                    {planChoiceDraft
                      ? `Continue with ${planChoiceDraft === 'tenant_sub' ? 'Tenant Sub' : 'User Sub'}`
                      : 'Select One Plan to Continue'}
                  </button>
                </>
              ) : (
                <form onSubmit={handleSubmitPlanModalVerification} className="flex flex-col gap-3.5">
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                      {planChoiceDraft === 'tenant_sub' ? (
                        <Home className="w-4 h-4 text-teal-600" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-violet-600" />
                      )}
                      <span>
                        Selected: {planChoiceDraft === 'tenant_sub' ? 'Tenant Sub' : 'User Sub'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPlanChoiceStep('choose')}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      Change Plan
                    </button>
                  </div>

                  <IdDocumentCapture
                    frontImage={planIdFrontImage}
                    backImage={planIdBackImage}
                    onFrontChange={setPlanIdFrontImage}
                    onBackChange={setPlanIdBackImage}
                    singleSided={planIdSingleSided}
                    onSingleSidedChange={setPlanIdSingleSided}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="tel"
                      value={planVerifyPhone}
                      onChange={(e) => setPlanVerifyPhone(e.target.value)}
                      placeholder="Phone number (optional)"
                      className="px-3 py-2 text-xs bg-white rounded-xl border border-slate-200 focus:outline-slate-900"
                    />
                    <input
                      type="text"
                      value={planVerifyLocation}
                      onChange={(e) => setPlanVerifyLocation(e.target.value)}
                      placeholder="City / Area (optional)"
                      className="px-3 py-2 text-xs bg-white rounded-xl border border-slate-200 focus:outline-slate-900"
                    />
                  </div>

                  {!currentUser && (
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 font-semibold">
                      Sign in with Google is required to submit your ID documents for approval.
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setPlanChoiceStep('choose')}
                      className="min-h-[44px] py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                    >
                      Back
                    </button>
                    {!currentUser ? (
                      <button
                        type="button"
                        onClick={() => setActiveModal('auth')}
                        className="min-h-[44px] py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Sign In to Submit</span>
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={!planIdFrontImage || (!planIdSingleSided && !planIdBackImage) || isSubmittingPlanVerify}
                        className="min-h-[44px] py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        {isSubmittingPlanVerify ? (
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <FileCheck2 className="w-4 h-4" />
                            <span>Submit ID Documents</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Welcome Back Modal for Registered Users */}
      {!showSplashScreen && !showSelfieModal && !showAppGuide && welcomeBackBanner && (
        <div
          onClick={() => setWelcomeBackBanner(null)}
          className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[1360] flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 flex flex-col items-center text-center gap-4 animate-in zoom-in-95 duration-200"
          >
            <div className="relative">
              {welcomeBackBanner.photoURL ? (
                <img
                  src={welcomeBackBanner.photoURL}
                  alt={welcomeBackBanner.displayName}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-full object-cover border-4 border-emerald-500 shadow-lg"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-blue-100 text-blue-700 border-4 border-blue-300 flex items-center justify-center font-black text-2xl shadow-lg">
                  {welcomeBackBanner.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-black uppercase tracking-wider border-2 border-white shadow-sm whitespace-nowrap">
                TimeGiG Member
              </span>
            </div>

            <div className="flex flex-col gap-1 pt-1">
              <h3 className="text-xl font-black text-slate-900">
                Welcome back, {welcomeBackBanner.displayName}!
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Great to see you again on TimeGiG. Your live map location and account are ready.
              </p>
            </div>

            <div className="w-full flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setWelcomeBackBanner(null);
                  setActiveModal('menu');
                }}
                className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
              >
                Open Main Menu
              </button>
              <button
                type="button"
                onClick={() => setWelcomeBackBanner(null)}
                className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
              >
                Explore Map
              </button>
              <button
                type="button"
                onClick={() => {
                  setWelcomeBackBanner(null);
                  setGuideGreetingMode('help');
                  setGuideStep(0);
                  setShowAppGuide(true);
                }}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 pt-1 cursor-pointer"
              >
                Tour All Icon Features
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Registration Welcome & All Icon Features Interactive Guide */}
      {!showSplashScreen && !showSelfieModal && showAppGuide && (() => {
        const iconGuideSteps = [
          {
            title: guideGreetingMode === 'new' ? `Welcome to TimeGiG${currentUser?.displayName ? `, ${currentUser.displayName}` : ''}!` : 'TimeGiG Icon Features Guide',
            subtitle: guideGreetingMode === 'new' ? 'Registration Welcome & App Tour' : 'Complete Walkthrough of Every Icon',
            description: 'TimeGiG is an independent real-time gig & local marketplace map. Follow this quick guide to learn what every icon feature on the app does.',
            badge: 'Getting Started',
            gradient: 'from-blue-600 via-indigo-600 to-cyan-600',
            icon: <Sparkles className="w-8 h-8 text-white" />,
            actionLabel: null as string | null,
            actionTarget: null as string | null,
          },
          {
            title: 'Profile & Face Selfie Pin',
            subtitle: 'Top of Main Menu',
            description: 'Your live GPS marker shows your face selfie on the map. Tap your profile bar at the top of the Main Menu to open your Profile, update your selfie, or toggle Available for Hire.',
            badge: 'Identity & Hire Me',
            gradient: 'from-emerald-500 via-teal-600 to-cyan-700',
            icon: <Camera className="w-8 h-8 text-white" />,
            actionLabel: 'Open Profile',
            actionTarget: 'profile',
          },
          {
            title: 'Create Gig',
            subtitle: 'Main Menu Icon 1',
            description: 'Tap Create Gig to post a job or task anywhere on the map. Set the trade, required experience, location coordinates, and budget in your local currency.',
            badge: 'Post Work',
            gradient: 'from-blue-400 via-blue-600 to-indigo-700',
            icon: <PlusCircle className="w-8 h-8 text-white" />,
            actionLabel: 'Try Create Gig',
            actionTarget: 'createGig',
          },
          {
            title: 'All Posts',
            subtitle: 'Main Menu Icon 2',
            description: 'Tap All Posts to search and filter open gigs by trade, view gig details, apply for work, and start live turn-by-turn road navigation when accepted.',
            badge: 'Browse & Apply',
            gradient: 'from-emerald-400 via-emerald-600 to-teal-700',
            icon: <Briefcase className="w-8 h-8 text-white" />,
            actionLabel: 'View All Posts',
            actionTarget: 'allPosts',
          },
          {
            title: 'All Seekers',
            subtitle: 'Main Menu Icon 3',
            description: 'Tap All Seekers to discover nearby workers marked as Available for Hire, filter by trade, check their hourly rates, and send direct hire requests.',
            badge: 'Hire Workers',
            gradient: 'from-cyan-400 via-cyan-600 to-blue-700',
            icon: <UserCheck className="w-8 h-8 text-white" />,
            actionLabel: 'View All Seekers',
            actionTarget: 'allSeekers',
          },
          {
            title: 'Sell Item',
            subtitle: 'Main Menu Icon 4',
            description: 'Tap Sell Item to list tools, gear, or everyday items for sale with a photo, category, location, and price so nearby users can find them.',
            badge: 'List For Sale',
            gradient: 'from-amber-400 via-amber-600 to-orange-700',
            icon: <Tag className="w-8 h-8 text-white" />,
            actionLabel: 'Open Sell Item',
            actionTarget: 'sellItem',
          },
          {
            title: 'Marketplace',
            subtitle: 'Main Menu Icon 5',
            description: 'Tap Marketplace to search and browse local items listed by community members, filter by category, and view seller details.',
            badge: 'Local Market',
            gradient: 'from-indigo-400 via-indigo-600 to-purple-700',
            icon: <ShoppingBag className="w-8 h-8 text-white" />,
            actionLabel: 'Open Marketplace',
            actionTarget: 'marketplace',
          },
          {
            title: 'Tenant (ID Locked)',
            subtitle: 'Main Menu Icon 6',
            description: 'Tenant is locked until you capture or upload Front & Back ID documents and submit them for Tenant approval in Referrals.',
            badge: 'ID Verification',
            gradient: 'from-teal-400 via-teal-600 to-cyan-800',
            icon: <Home className="w-8 h-8 text-white" />,
            actionLabel: 'Open Tenant',
            actionTarget: 'tenant',
          },
          {
            title: 'User Sub',
            subtitle: 'Main Menu Icon 7',
            description: 'Choose User Sub to hide the Tenant feature and open your Profile with a live 30-day countdown timer.',
            badge: '30-Day Profile Mode',
            gradient: 'from-violet-400 via-purple-600 to-fuchsia-700',
            icon: <ShieldCheck className="w-8 h-8 text-white" />,
            actionLabel: 'Open Profile',
            actionTarget: 'profile',
          },
          {
            title: 'Referrals',
            subtitle: 'Main Menu Icon 8',
            description: 'Tap Referrals to search applicants, click to inspect submitted Front & Back ID documents in full screen, and approve or reject them.',
            badge: 'Manage Referrals',
            gradient: 'from-purple-400 via-purple-600 to-indigo-800',
            icon: <UserPlus className="w-8 h-8 text-white" />,
            actionLabel: 'Open Referrals',
            actionTarget: 'referrals',
          },
          {
            title: 'Settings (Currency, About & Help)',
            subtitle: 'Main Menu Icon 8',
            description: 'Tap Settings to choose your country currency, sign in or out, read About TimeGiG (confirming it is an independent app), or reopen Help and this guide anytime.',
            badge: 'Preferences & Info',
            gradient: 'from-slate-600 via-slate-700 to-slate-900',
            icon: <Settings className="w-8 h-8 text-white" />,
            actionLabel: 'Open Settings',
            actionTarget: 'settings',
          },
          {
            title: 'Map Controls & Menu Button',
            subtitle: 'On-Screen Map Icons',
            description: 'Use the side map bubbles to recenter your live GPS pin, switch Satellite & Street Map views, or zoom. Tap the blue bottom Menu icon anytime to access all features.',
            badge: 'Live Map Navigation',
            gradient: 'from-blue-500 via-blue-600 to-indigo-700',
            icon: <Navigation className="w-8 h-8 text-white" />,
            actionLabel: null as string | null,
            actionTarget: null as string | null,
          },
        ];

        const activeGuide = iconGuideSteps[guideStep] || iconGuideSteps[0];
        const isLastStep = guideStep >= iconGuideSteps.length - 1;

        return (
          <div className="fixed inset-0 bg-black/65 backdrop-blur-sm z-[1380] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 flex flex-col gap-4 animate-in zoom-in-95 duration-200">
              {/* Top Step Counter & Skip */}
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[10px] font-black uppercase tracking-wider border border-blue-200">
                  Step {guideStep + 1} of {iconGuideSteps.length}
                </span>
                <button
                  type="button"
                  onClick={handleCompleteAppGuide}
                  className="px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
                >
                  Skip Guide
                </button>
              </div>

              {/* Icon Feature Showcase */}
              <div className="flex flex-col items-center text-center gap-3 pt-1">
                <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${activeGuide.gradient} flex items-center justify-center shadow-lg`}>
                  {activeGuide.icon}
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600">
                    {activeGuide.subtitle} • {activeGuide.badge}
                  </span>
                  <h3 className="text-lg font-black text-slate-900 leading-snug">
                    {activeGuide.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-sm">
                    {activeGuide.description}
                  </p>
                </div>
              </div>

              {/* Quick Step Progress Dots */}
              <div className="flex items-center justify-center gap-1.5 py-1 flex-wrap">
                {iconGuideSteps.map((step, idx) => (
                  <button
                    key={step.title}
                    type="button"
                    onClick={() => setGuideStep(idx)}
                    title={step.title}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === guideStep
                        ? 'w-6 bg-blue-600'
                        : 'w-2 bg-slate-200 hover:bg-slate-300'
                    }`}
                  />
                ))}
              </div>

              {/* Optional Direct Jump to Feature */}
              {activeGuide.actionLabel && activeGuide.actionTarget && (
                <button
                  type="button"
                  onClick={() => {
                    const target = activeGuide.actionTarget as string;
                    handleCompleteAppGuide();
                    setActiveModal(target);
                  }}
                  className="w-full py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-blue-700 border border-blue-200 text-xs font-bold transition-colors cursor-pointer"
                >
                  {activeGuide.actionLabel}
                </button>
              )}

              {/* Prev / Next Navigation */}
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={guideStep === 0}
                  onClick={() => setGuideStep(prev => Math.max(0, prev - 1))}
                  className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                {!isLastStep ? (
                  <button
                    type="button"
                    onClick={() => setGuideStep(prev => Math.min(iconGuideSteps.length - 1, prev + 1))}
                    className="flex-1 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1"
                  >
                    <span>Next Icon</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      handleCompleteAppGuide();
                      setActiveModal('menu');
                    }}
                    className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Finish &amp; Open Menu</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}



      {/* In-App Toast Notification Banner */}
      {!showSplashScreen && toastMessage && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[1500] px-4 py-2.5 rounded-2xl shadow-2xl border text-xs font-semibold flex items-center gap-2 max-w-[90vw] animate-in fade-in slide-in-from-bottom-4 duration-200 bg-slate-900 text-white border-slate-700">
          {toastMessage.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {toastMessage.type === 'error' && <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />}
          {toastMessage.type === 'info' && <Bell className="w-4 h-4 text-amber-400 shrink-0" />}
          <span>{toastMessage.text}</span>
        </div>
      )}
    </div>
  );
}
