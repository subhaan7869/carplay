/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from 'react';
import { useState, useEffect, useRef } from 'react';
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  updateDoc, 
  query, 
  where, 
  orderBy, 
  limit,
  User,
  handleFirestoreError,
  OperationType
} from './firebase';
import { 
  Car, 
  Navigation, 
  User as UserIcon, 
  MapPin, 
  DollarSign, 
  Power, 
  Clock, 
  ChevronRight,
  AlertCircle,
  LogOut,
  LayoutGrid,
  Signal,
  Battery,
  Music,
  Phone,
  MessageCircle,
  Play,
  SkipForward,
  SkipBack,
  Volume2,
  VolumeX,
  MessageSquare,
  X,
  Settings
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
interface Trip {
  id: string;
  passengerName: string;
  pickupLocation: string;
  dropoffLocation: string;
  status: 'requested' | 'accepted' | 'pickup' | 'ongoing' | 'completed' | 'cancelled';
  fare?: number;
  estimatedArrival?: string;
  driverId: string;
  createdAt: any;
}

interface DriverStatus {
  uid: string;
  isOnline: boolean;
  currentTripId?: string;
  totalEarningsToday?: number;
}

// --- Components ---

const ALERT_SOUNDS = [
  { id: 'classic', name: 'Classic Chime', url: 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3' },
  { id: 'modern', name: 'Modern Ping', url: 'https://assets.mixkit.co/active_storage/sfx/2358/2358-preview.mp3' },
  { id: 'urgent', name: 'Urgent Alert', url: 'https://assets.mixkit.co/active_storage/sfx/951/951-preview.mp3' },
];

const CarPlayDock = ({ currentTime, onOpenSettings }: { currentTime: string, onOpenSettings: () => void }) => (
  <div className="w-[72px] h-full bg-black/80 backdrop-blur-2xl flex flex-col items-center py-4 justify-between border-r border-white/5 z-50">
    <div className="flex flex-col items-center gap-4">
      <div className="text-white font-medium text-sm mb-1">
        {currentTime}
      </div>
      
      <div className="flex flex-col items-center gap-1">
        <Signal className="w-3.5 h-3.5 text-white" />
        <span className="text-[9px] font-bold text-white uppercase tracking-tighter">LTE</span>
        <Battery className="w-4 h-4 text-white rotate-90" />
      </div>
    </div>

    <div className="flex flex-col items-center gap-4">
      {/* App Icons from Image */}
      <div className="w-12 h-12 bg-[#1DB954] rounded-xl flex items-center justify-center shadow-lg">
        <Music className="w-7 h-7 text-white" />
      </div>
      <div className="w-12 h-12 bg-[#34C759] rounded-xl flex items-center justify-center shadow-lg">
        <Phone className="w-7 h-7 text-white" />
      </div>
      <button 
        onClick={onOpenSettings}
        className="w-12 h-12 bg-zinc-800/50 rounded-xl flex items-center justify-center hover:bg-zinc-700 transition-colors"
      >
        <Settings className="w-6 h-6 text-zinc-400" />
      </button>
    </div>

    <button className="w-10 h-10 rounded-lg flex flex-wrap gap-1 p-1.5 hover:bg-white/10 transition-colors">
      {[...Array(9)].map((_, i) => (
        <div key={i} className="w-1.5 h-1.5 bg-zinc-500 rounded-sm" />
      ))}
    </button>
  </div>
);

const RoutePreview = () => (
  <div className="w-full h-32 bg-zinc-100 rounded-2xl mb-4 overflow-hidden relative border border-black/5">
    <svg viewBox="0 0 200 100" className="w-full h-full">
      {/* Grid lines */}
      <line x1="0" y1="20" x2="200" y2="20" stroke="rgba(0,0,0,0.05)" strokeWidth="1" />
      <line x1="0" y1="40" x2="200" y2="40" stroke="rgba(0,0,0,0.05)" strokeWidth="1" />
      <line x1="0" y1="60" x2="200" y2="60" stroke="rgba(0,0,0,0.05)" strokeWidth="1" />
      <line x1="0" y1="80" x2="200" y2="80" stroke="rgba(0,0,0,0.05)" strokeWidth="1" />
      <line x1="40" y1="0" x2="40" y2="100" stroke="rgba(0,0,0,0.05)" strokeWidth="1" />
      <line x1="80" y1="0" x2="80" y2="100" stroke="rgba(0,0,0,0.05)" strokeWidth="1" />
      <line x1="120" y1="0" x2="120" y2="100" stroke="rgba(0,0,0,0.05)" strokeWidth="1" />
      <line x1="160" y1="0" x2="160" y2="100" stroke="rgba(0,0,0,0.05)" strokeWidth="1" />
      
      {/* Route path */}
      <motion.path 
        d="M 40 80 Q 80 80 80 40 T 160 20" 
        fill="none" 
        stroke="#2563EB" 
        strokeWidth="4" 
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 2, ease: "easeInOut" }}
      />
      
      {/* Pickup point */}
      <circle cx="40" cy="80" r="4" fill="#2563EB" />
      
      {/* Destination point */}
      <circle cx="160" cy="20" r="4" fill="#34C759" />
    </svg>
  </div>
);

const TripRequestPopup = ({ trip, onAccept, onDecline }: { trip: Trip, onAccept: () => void, onDecline: () => void }) => {
  const [progress, setProgress] = useState(100);
  
  useEffect(() => {
    const duration = 15000; // 15 seconds to accept
    const interval = 100;
    const step = (interval / duration) * 100;
    
    const timer = setInterval(() => {
      setProgress(prev => {
        if (prev <= 0) {
          clearInterval(timer);
          onDecline();
          return 0;
        }
        return prev - step;
      });
    }, interval);
    
    return () => clearInterval(timer);
  }, [onDecline]);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.8, x: -50 }}
      animate={{ opacity: 1, scale: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.8, x: -50 }}
      className="absolute top-24 left-8 z-[70] w-[320px] bg-white rounded-[2rem] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.3)] border border-black/5"
    >
      <div className="mb-6">
        <h2 className="text-3xl font-black text-black mb-1">${trip.fare?.toFixed(2) || '15.65'}</h2>
        <p className="text-zinc-500 font-bold text-lg mb-4">4 min (1.6 mi) away</p>
        <RoutePreview />
      </div>

      <div className="space-y-3">
        <button 
          onClick={onAccept}
          className="w-full h-16 bg-[#2563EB] rounded-2xl relative overflow-hidden group active:scale-95 transition-transform"
        >
          <div 
            className="absolute inset-0 bg-white/20 transition-all duration-100 ease-linear" 
            style={{ width: `${progress}%` }}
          />
          <span className="relative z-10 text-white text-2xl font-bold">Accept</span>
        </button>
        
        <button 
          onClick={onDecline}
          className="w-full h-16 bg-[#FF3B30]/10 rounded-2xl text-[#FF3B30] text-2xl font-bold active:scale-95 transition-transform"
        >
          Decline
        </button>
      </div>
    </motion.div>
  );
};

const SettingsOverlay = ({ 
  onClose, 
  selectedSound, 
  onSelectSound 
}: { 
  onClose: () => void, 
  selectedSound: string, 
  onSelectSound: (url: string) => void 
}) => {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="absolute inset-0 z-[80] bg-black/95 backdrop-blur-3xl p-12 flex flex-col"
    >
      <div className="flex items-center justify-between mb-12">
        <h2 className="text-4xl font-bold text-white">Settings</h2>
        <button onClick={onClose} className="p-4 bg-zinc-800 rounded-full">
          <X className="w-8 h-8 text-white" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <section className="mb-12">
          <h3 className="text-xl font-bold text-zinc-500 uppercase tracking-widest mb-6">Device Connection</h3>
          <button 
            onClick={() => window.location.href = 'uberdriver://'}
            className="w-full p-8 bg-zinc-900 border-2 border-white/5 rounded-[2rem] flex items-center justify-between hover:bg-zinc-800 transition-all"
          >
            <div className="flex items-center gap-6">
              <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center">
                <Phone className="w-8 h-8 text-black" />
              </div>
              <div className="text-left">
                <span className="text-2xl font-bold text-white block">Connect Uber Driver App</span>
                <p className="text-zinc-500">Open the official app on your phone to sync</p>
              </div>
            </div>
            <ChevronRight className="w-8 h-8 text-zinc-600" />
          </button>
        </section>

        <section className="mb-12">
          <h3 className="text-xl font-bold text-zinc-500 uppercase tracking-widest mb-6">Alert Sound</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {ALERT_SOUNDS.map((sound) => (
              <button
                key={sound.id}
                onClick={() => {
                  onSelectSound(sound.url);
                  const audio = new Audio(sound.url);
                  audio.play().catch(() => {});
                }}
                className={`p-8 rounded-[2rem] border-2 transition-all text-left ${
                  selectedSound === sound.url 
                  ? 'bg-blue-600 border-blue-400 text-white shadow-xl shadow-blue-600/20' 
                  : 'bg-zinc-900 border-white/5 text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-2xl font-bold">{sound.name}</span>
                  {selectedSound === sound.url && <Play className="w-6 h-6 fill-white" />}
                </div>
                <p className="text-sm opacity-60">Tap to preview and select</p>
              </button>
            ))}
          </div>
        </section>
      </div>
    </motion.div>
  );
};

const StartScreen = ({ onStart }: { onStart: () => void }) => (
  <motion.div 
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    onClick={onStart}
    className="absolute inset-0 z-[100] bg-black flex flex-col items-center justify-center cursor-pointer overflow-hidden"
  >
    <div className="absolute inset-0 opacity-40">
      <div className="absolute inset-0 bg-gradient-to-br from-blue-900/20 via-black to-pink-900/20" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-blue-600/10 blur-[120px] rounded-full animate-pulse" />
    </div>
    
    <motion.div 
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.5 }}
      className="relative z-10 text-center"
    >
      <div className="w-32 h-32 bg-white rounded-[2.5rem] flex items-center justify-center mx-auto mb-12 shadow-2xl shadow-white/10">
        <Car className="w-16 h-16 text-black" />
      </div>
      <h1 className="text-5xl font-bold text-white mb-4 tracking-tight">Uber CarPlay</h1>
      <p className="text-zinc-400 text-xl mb-16">Tap anywhere to start your session</p>
      
      <div className="flex items-center justify-center gap-2 text-zinc-600 animate-bounce">
        <ChevronRight className="w-6 h-6 rotate-90" />
      </div>
    </motion.div>
  </motion.div>
);

const CommunicationOverlay = ({ onClose, onSendMessage }: { onClose: () => void, onSendMessage: (msg: string) => void }) => {
  const messages = [
    "I'm arriving in 2 minutes",
    "I'm waiting outside",
    "I've arrived at the pickup point",
    "Traffic is heavy, I'll be there soon",
    "Please confirm your location"
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 100 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 100 }}
      className="absolute inset-0 z-[60] bg-black/90 backdrop-blur-2xl p-8 flex flex-col"
    >
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-3xl font-bold text-white">Messages</h2>
        <button onClick={onClose} className="p-4 bg-zinc-800 rounded-full">
          <X className="w-8 h-8 text-white" />
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {messages.map((msg, i) => (
          <button 
            key={i}
            onClick={() => {
              onSendMessage(msg);
              onClose();
            }}
            className="p-6 bg-zinc-800 hover:bg-zinc-700 text-white rounded-3xl text-xl font-medium text-left transition-colors"
          >
            {msg}
          </button>
        ))}
      </div>
      <div className="mt-auto pt-8 flex gap-4">
        <a 
          href="tel:5550123"
          className="flex-1 py-6 bg-green-600 hover:bg-green-700 text-white rounded-3xl font-bold text-xl flex items-center justify-center gap-3 transition-colors"
        >
          <Phone className="w-8 h-8" /> Call Rider
        </a>
      </div>
    </motion.div>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [driverStatus, setDriverStatus] = useState<DriverStatus | null>(null);
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [requestedTrip, setRequestedTrip] = useState<Trip | null>(null);
  const [currentTime, setCurrentTime] = useState('');
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(true);
  const [showComm, setShowComm] = useState(false);
  const [eta, setEta] = useState(12);
  const [trafficStatus, setTrafficStatus] = useState<'Light' | 'Moderate' | 'Heavy'>('Moderate');
  const [selectedAlertSound, setSelectedAlertSound] = useState(ALERT_SOUNDS[0].url);
  const [showSettings, setShowSettings] = useState(false);
  const [isFullScreenNav, setIsFullScreenNav] = useState(false);
  const [isAudioUnlocked, setIsAudioUnlocked] = useState(false);
  const [appError, setAppError] = useState<string | null>(null);
  
  const lastInstructionRef = useRef<string>('');

  const unlockAudio = () => {
    // Play a silent sound to unlock audio context
    const audio = new Audio(selectedAlertSound);
    audio.volume = 0;
    audio.play().then(() => {
      setIsAudioUnlocked(true);
    }).catch(e => {
      console.error("Audio unlock failed:", e);
    });
  };

  const handleError = (e: any) => {
    try {
      const parsed = JSON.parse(e.message);
      setAppError(parsed.error);
    } catch {
      setAppError(e.message);
    }
  };

  // Full screen toggle on trip status
  useEffect(() => {
    if (activeTrip) {
      setIsFullScreenNav(true);
    } else {
      setIsFullScreenNav(false);
    }
  }, [activeTrip]);

  // Simulation: Auto-request when online
  useEffect(() => {
    if (driverStatus?.isOnline && !activeTrip && !requestedTrip) {
      const timeout = setTimeout(() => {
        simulateRequest();
      }, 8000); // Auto-request after 8 seconds of being online
      return () => clearTimeout(timeout);
    }
  }, [driverStatus?.isOnline, activeTrip, requestedTrip]);

  // Alert Sound on New Request
  useEffect(() => {
    if (requestedTrip && isAudioUnlocked) {
      const audio = new Audio(selectedAlertSound);
      audio.play().catch(e => console.error("Audio playback failed:", e));
    }
  }, [requestedTrip, selectedAlertSound, isAudioUnlocked]);

  // Clock
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Simulation: Update ETA and Traffic
  useEffect(() => {
    if (!activeTrip) return;
    const interval = setInterval(() => {
      setEta(prev => Math.max(1, prev - (Math.random() > 0.7 ? 1 : 0)));
      const trafficOptions: ('Light' | 'Moderate' | 'Heavy')[] = ['Light', 'Moderate', 'Heavy'];
      setTrafficStatus(trafficOptions[Math.floor(Math.random() * trafficOptions.length)]);
    }, 10000);
    return () => clearInterval(interval);
  }, [activeTrip]);

  // Voice Instructions
  useEffect(() => {
    if (!activeTrip || !isVoiceEnabled) return;

    const speak = (text: string) => {
      if (lastInstructionRef.current === text) return;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
      lastInstructionRef.current = text;
    };

    if (activeTrip.status === 'accepted') {
      speak(`New trip accepted. Proceed to ${activeTrip.pickupLocation} for ${activeTrip.passengerName}.`);
    } else if (activeTrip.status === 'pickup') {
      speak(`Arriving at pickup location. Please wait for ${activeTrip.passengerName}.`);
    } else if (activeTrip.status === 'ongoing') {
      speak(`Heading to ${activeTrip.dropoffLocation}. Estimated arrival in ${eta} minutes.`);
    }
  }, [activeTrip?.status, eta, isVoiceEnabled]);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Real-time Data Sync
  useEffect(() => {
    if (!isAuthReady || !user) return;

    const driverDocRef = doc(db, 'drivers', user.uid);
    const tripsQuery = query(
      collection(db, 'trips'),
      where('driverId', '==', user.uid),
      where('status', 'in', ['requested', 'accepted', 'pickup', 'ongoing']),
      limit(1)
    );

    const unsubDriver = onSnapshot(driverDocRef, (snapshot) => {
      if (snapshot.exists()) {
        setDriverStatus(snapshot.data() as DriverStatus);
      } else {
        const initialStatus: DriverStatus = {
          uid: user.uid,
          isOnline: false,
          totalEarningsToday: 0
        };
        setDoc(driverDocRef, initialStatus).catch(handleError);
      }
    }, (error) => {
      handleError(error);
    });

    const unsubTrips = onSnapshot(tripsQuery, (snapshot) => {
      if (!snapshot.empty) {
        const trip = { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Trip;
        if (trip.status === 'requested') {
          setRequestedTrip(trip);
          setActiveTrip(null);
        } else {
          setActiveTrip(trip);
          setRequestedTrip(null);
        }
      } else {
        setActiveTrip(null);
        setRequestedTrip(null);
      }
    }, (error) => {
      handleError(error);
    });

    return () => {
      unsubDriver();
      unsubTrips();
    };
  }, [isAuthReady, user]);

  const toggleOnline = async () => {
    if (!user) return;
    try {
      const driverDocRef = doc(db, 'drivers', user.uid);
      if (!driverStatus) {
        await setDoc(driverDocRef, {
          uid: user.uid,
          isOnline: true,
          totalEarningsToday: 0
        });
      } else {
        await updateDoc(driverDocRef, {
          isOnline: !driverStatus.isOnline
        });
      }
    } catch (e) {
      handleError(e);
    }
  };

  const acceptTrip = async () => {
    if (!requestedTrip) return;
    try {
      await updateDoc(doc(db, 'trips', requestedTrip.id), {
        status: 'accepted'
      });
    } catch (e) {
      handleError(e);
    }
  };

  const declineTrip = async () => {
    if (!requestedTrip) return;
    try {
      await updateDoc(doc(db, 'trips', requestedTrip.id), {
        status: 'cancelled'
      });
    } catch (e) {
      handleError(e);
    }
  };

  const simulateRequest = async () => {
    if (!user) return;
    try {
      const newTripId = `trip_${Date.now()}`;
      await setDoc(doc(db, 'trips', newTripId), {
        passengerName: "Alex Johnson",
        pickupLocation: "123 Market St, San Francisco",
        dropoffLocation: "Pier 39, San Francisco",
        status: "requested",
        fare: 15.65,
        driverId: user.uid,
        createdAt: new Date()
      });
    } catch (e) {
      handleError(e);
    }
  };

  const handleSendMessage = (msg: string) => {
    console.log("Sending message to rider:", msg);
    // In a real app, this would update a 'messages' collection in Firestore
  };

  if (!isAuthReady) return null;

  if (appError) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-8 text-center">
        <div className="max-w-md bg-zinc-900 rounded-[2.5rem] p-12 border border-red-500/20">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-6" />
          <h2 className="text-2xl font-bold text-white mb-4">Application Error</h2>
          <p className="text-zinc-400 mb-8">{appError}</p>
          <button 
            onClick={() => setAppError(null)}
            className="px-8 py-4 bg-white text-black rounded-2xl font-bold"
          >
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center p-6 font-sans">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-zinc-900/50 backdrop-blur-xl rounded-[3rem] p-12 text-center border border-white/10 shadow-2xl"
        >
          <div className="w-24 h-24 bg-white rounded-[2rem] flex items-center justify-center mx-auto mb-10 shadow-2xl shadow-white/10">
            <Car className="w-12 h-12 text-black" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-4 tracking-tight">CarPlay</h1>
          <p className="text-zinc-400 mb-12 text-lg leading-relaxed">Connect your Uber Driver account to access your dashboard on the road.</p>
          <button 
            onClick={() => signInWithPopup(auth, googleProvider)}
            className="w-full py-5 bg-white text-black rounded-2xl font-bold text-xl hover:bg-zinc-200 transition-all active:scale-95 shadow-xl mb-4"
          >
            Sign in with Google
          </button>
          <button 
            onClick={() => window.location.href = 'uberdriver://'}
            className="w-full py-5 bg-zinc-800 text-white rounded-2xl font-bold text-xl hover:bg-zinc-700 transition-all active:scale-95 border border-white/5"
          >
            Connect to Uber Driver App
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-black overflow-hidden flex font-sans select-none">
      <AnimatePresence>
        {!isAudioUnlocked && user && (
          <StartScreen onStart={unlockAudio} />
        )}
      </AnimatePresence>

      <CarPlayDock currentTime={currentTime} onOpenSettings={() => setShowSettings(true)} />

      <main className="flex-1 relative overflow-hidden bg-[#121212]">
        <AnimatePresence>
          {showSettings && (
            <SettingsOverlay 
              onClose={() => setShowSettings(false)}
              selectedSound={selectedAlertSound}
              onSelectSound={setSelectedAlertSound}
            />
          )}
          {showComm && (
            <CommunicationOverlay 
              onClose={() => setShowComm(false)} 
              onSendMessage={handleSendMessage} 
            />
          )}
          {requestedTrip && (
            <TripRequestPopup 
              trip={requestedTrip} 
              onAccept={acceptTrip} 
              onDecline={declineTrip} 
            />
          )}
        </AnimatePresence>

        {/* Background Map Simulation with Heatmap */}
        <div className="absolute inset-0 z-0 bg-[#1a1a1a]">
          <div className="absolute inset-0 bg-[radial-gradient(#333_1px,transparent_1px)] [background-size:40px_40px] opacity-30" />
          
          {/* Heatmap Overlays */}
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-orange-600/20 blur-[100px] rounded-full" />
          <div className="absolute top-1/2 right-1/4 w-80 h-80 bg-red-600/20 blur-[80px] rounded-full" />
          <div className="absolute bottom-1/4 left-1/2 w-64 h-64 bg-orange-500/10 blur-[60px] rounded-full" />

          {/* Simulated Roads */}
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-1/2 left-0 w-full h-2 bg-zinc-500" />
            <div className="absolute top-0 left-1/2 w-2 h-full bg-zinc-500" />
            <div className="absolute top-1/3 left-0 w-full h-1 bg-zinc-600 rotate-12" />
            <div className="absolute top-0 left-1/4 w-1 h-full bg-zinc-600 -rotate-6" />
          </div>
        </div>

        {/* Dashboard Content */}
        <div className="relative z-10 h-full p-4 flex flex-col lg:flex-row gap-4">
          
          {/* Left Side: Navigation / Map Widget */}
          <motion.div 
            layout
            className={`${isFullScreenNav ? 'flex-1' : 'flex-[1.4]'} bg-zinc-900/40 backdrop-blur-md rounded-[2.5rem] border border-white/5 overflow-hidden relative shadow-2xl transition-all duration-500`}
          >
            <div className="absolute top-6 left-6 z-20 flex flex-col gap-3">
              <div className="bg-black/60 backdrop-blur-xl p-4 rounded-3xl border border-white/10 flex items-center gap-4 shadow-xl">
                <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center">
                  <Navigation className="w-7 h-7 text-white" />
                </div>
                <div>
                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">Next Turn</p>
                  <p className="text-xl font-bold text-white">400 ft • Market St</p>
                </div>
              </div>
              
              {activeTrip && (
                <div className="bg-black/60 backdrop-blur-xl p-3 rounded-2xl border border-white/10 flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${trafficStatus === 'Light' ? 'bg-green-500' : trafficStatus === 'Moderate' ? 'bg-yellow-500' : 'bg-red-500'}`} />
                  <p className="text-xs font-bold text-white uppercase tracking-widest">{trafficStatus} Traffic</p>
                </div>
              )}
            </div>

            <div className="absolute top-6 right-6 z-20">
              <button 
                onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}
                className={`p-4 rounded-2xl backdrop-blur-xl border border-white/10 transition-colors ${isVoiceEnabled ? 'bg-blue-600 text-white' : 'bg-black/60 text-zinc-500'}`}
              >
                {isVoiceEnabled ? <Volume2 className="w-6 h-6" /> : <VolumeX className="w-6 h-6" />}
              </button>
            </div>

            {/* Navigation Arrow */}
            <div className="absolute inset-0 flex items-center justify-center">
              <motion.div 
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="relative"
              >
                <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(37,99,235,0.4)]">
                  <Navigation className="w-8 h-8 text-white" />
                </div>
                <div className="absolute -inset-4 border-2 border-blue-500/20 rounded-full animate-ping" />
              </motion.div>
            </div>

            <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between">
              <div className="bg-black/60 backdrop-blur-xl px-6 py-3 rounded-2xl border border-white/10 flex items-center gap-6">
                <div>
                  <p className="text-2xl font-bold text-white">{eta} <span className="text-sm text-zinc-400 font-medium">min</span></p>
                  <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Arrival {new Date(Date.now() + eta * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</p>
                </div>
                {isFullScreenNav && activeTrip && (
                  <div className="h-10 w-px bg-white/10" />
                )}
                {isFullScreenNav && activeTrip && (
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-lg font-bold text-white">{activeTrip.passengerName}</p>
                      <p className="text-xs font-bold text-green-500 uppercase tracking-widest">${activeTrip.fare?.toFixed(2)}</p>
                    </div>
                    <button 
                      onClick={() => setShowComm(true)}
                      className="p-3 bg-blue-600 rounded-xl"
                    >
                      <MessageSquare className="w-5 h-5 text-white" />
                    </button>
                  </div>
                )}
              </div>

              {/* Offline Card from Image */}
              {!driverStatus?.isOnline && !activeTrip && !requestedTrip && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-80 bg-white rounded-2xl p-4 flex items-center justify-between shadow-2xl"
                >
                  <span className="text-black font-bold text-lg">You're offline</span>
                  <button 
                    onClick={toggleOnline}
                    className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center shadow-lg active:scale-90 transition-transform"
                  >
                    <Play className="w-5 h-5 text-white fill-white ml-1" />
                  </button>
                </motion.div>
              )}

              <div className="flex gap-3">
                {!activeTrip && driverStatus?.isOnline && (
                  <button 
                    onClick={simulateRequest}
                    className="px-6 py-4 bg-zinc-800 text-white rounded-2xl font-bold text-sm active:scale-95 transition-all"
                  >
                    SIMULATE
                  </button>
                )}
                {driverStatus?.isOnline && (
                  <button 
                    onClick={toggleOnline}
                    className={`px-8 py-4 rounded-2xl font-bold text-lg transition-all shadow-xl active:scale-95 ${
                      driverStatus?.isOnline 
                      ? 'bg-green-600 text-white shadow-green-600/20' 
                      : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    ONLINE
                  </button>
                )}
              </div>
            </div>
          </motion.div>

          {/* Right Side: Widgets Stack */}
          <AnimatePresence>
            {!isFullScreenNav && (
              <motion.div 
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 50 }}
                className="flex-1 flex flex-col gap-4"
              >
                {/* Trip Widget */}
                <div className="flex-1 bg-zinc-900/60 backdrop-blur-md rounded-[2.5rem] border border-white/5 p-6 flex flex-col justify-between shadow-2xl">
                  <AnimatePresence mode="wait">
                    {activeTrip ? (
                      <motion.div 
                        key="trip"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="h-full flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="w-14 h-14 bg-zinc-800 rounded-2xl flex items-center justify-center">
                              <UserIcon className="w-7 h-7 text-white" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Passenger</p>
                              <p className="text-xl font-bold text-white">{activeTrip.passengerName}</p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button 
                              onClick={() => setShowComm(true)}
                              className="w-12 h-12 bg-blue-500/20 rounded-full flex items-center justify-center"
                            >
                              <MessageSquare className="w-6 h-6 text-blue-500" />
                            </button>
                            <a 
                              href="tel:5550123"
                              className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center"
                            >
                              <Phone className="w-6 h-6 text-green-500" />
                            </a>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div className="flex items-center gap-4">
                            <div className="w-2 h-2 rounded-full bg-blue-500" />
                            <p className="text-sm font-medium text-zinc-300 truncate">{activeTrip.pickupLocation}</p>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="w-2 h-2 rounded-full bg-green-500" />
                            <p className="text-sm font-medium text-zinc-300 truncate">{activeTrip.dropoffLocation}</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-white/5">
                          <div className="flex items-center gap-2">
                            <DollarSign className="w-5 h-5 text-green-500" />
                            <p className="text-2xl font-bold text-white">
                              {activeTrip.fare?.toFixed(2) || '14.50'}
                            </p>
                          </div>
                          <div className="px-4 py-2 bg-zinc-800 rounded-xl text-xs font-bold text-zinc-400 uppercase tracking-widest">
                            {activeTrip.status}
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div 
                        key="no-trip"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="h-full flex flex-col items-center justify-center text-center space-y-4"
                      >
                        <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center">
                          <Car className="w-8 h-8 text-zinc-600" />
                        </div>
                        <div>
                          <p className="text-lg font-bold text-white">Ready for Trips</p>
                          <p className="text-sm text-zinc-500">Earnings Today: ${driverStatus?.totalEarningsToday?.toFixed(2) || '0.00'}</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Media Widget */}
                <div className="h-[140px] bg-zinc-900/60 backdrop-blur-md rounded-[2.5rem] border border-white/5 p-6 flex items-center gap-6 shadow-2xl">
                  <div className="w-20 h-20 bg-gradient-to-br from-zinc-700 to-zinc-900 rounded-2xl flex items-center justify-center shadow-xl overflow-hidden">
                    <img 
                      src="https://picsum.photos/seed/music/200/200" 
                      alt="Album Art" 
                      className="w-full h-full object-cover opacity-60"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-lg font-bold text-white truncate">Drive Safe Mix</p>
                    <p className="text-sm text-zinc-500 truncate">Spotify • Lo-fi Beats</p>
                    <div className="flex items-center gap-6 mt-3">
                      <SkipBack className="w-5 h-5 text-white/60" />
                      <Play className="w-6 h-6 text-white fill-white" />
                      <SkipForward className="w-5 h-5 text-white/60" />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Home Bar Handle */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-32 h-1.5 bg-white/20 rounded-full z-50" />
      </main>
    </div>
  );
}
