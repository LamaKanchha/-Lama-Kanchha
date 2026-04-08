import React, { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  addDoc, 
  updateDoc, 
  setDoc,
  doc, 
  Timestamp,
  getDoc,
  runTransaction
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User
} from 'firebase/auth';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { 
  Ingredient, 
  Product, 
  ProductionLog, 
  Order, 
  WasteLog, 
  TemperatureLog, 
  Checklist, 
  Supplier,
  Notification,
  UserProfile
} from './types';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Inventory from './components/Inventory';
import Production from './components/Production';
import Orders from './components/Orders';
import Insights from './components/Insights';
import Safety from './components/Safety';
import Suppliers from './components/Suppliers';
import UserManagement from './components/UserManagement';
import TeamFeed from './components/TeamFeed';
import { ChefHat, Loader2 } from 'lucide-react';
import { translations, Language } from './translations';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [language, setLanguage] = useState<Language>('en');
  const [isDarkMode, setIsDarkMode] = useState(false);
  
  const t = translations[language];
  
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productionLogs, setProductionLogs] = useState<ProductionLog[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [wasteLogs, setWasteLogs] = useState<WasteLog[]>([]);
  const [tempLogs, setTempLogs] = useState<TemperatureLog[]>([]);
  const [checklists, setChecklists] = useState<Checklist[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        // Fetch or create user profile
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        
        if (userSnap.exists()) {
          setProfile({ uid: user.uid, ...userSnap.data() } as UserProfile);
        } else {
          // Check if user is the default admin
          const isAdmin = user.email === "lamak893@gmail.com";
          const newProfile: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || '',
            photoURL: user.photoURL || '',
            role: isAdmin ? 'admin' : 'staff',
            joinedDate: Timestamp.now(),
            responsibilities: []
          };
          await setDoc(userRef, newProfile);
          setProfile(newProfile);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (!user) return;

    const unsubIngredients = onSnapshot(
      query(collection(db, 'ingredients'), orderBy('name')),
      (snapshot) => {
        setIngredients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Ingredient)));
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'ingredients')
    );

    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), orderBy('name')),
      (snapshot) => {
        setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'products')
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'production_logs'), orderBy('timestamp', 'desc')),
      (snapshot) => {
        setProductionLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ProductionLog)));
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'production_logs')
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('timestamp', 'desc')),
      (snapshot) => {
        setOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order)));
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'orders')
    );

    const unsubWaste = onSnapshot(
      query(collection(db, 'waste_logs'), orderBy('timestamp', 'desc')),
      (snapshot) => {
        setWasteLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as WasteLog)));
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'waste_logs')
    );

    const unsubTemp = onSnapshot(
      query(collection(db, 'temperature_logs'), orderBy('timestamp', 'desc')),
      (snapshot) => {
        setTempLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TemperatureLog)));
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'temperature_logs')
    );

    const unsubChecklists = onSnapshot(
      query(collection(db, 'checklists'), orderBy('date', 'desc')),
      (snapshot) => {
        setChecklists(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Checklist)));
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'checklists')
    );

    const unsubSuppliers = onSnapshot(
      query(collection(db, 'suppliers'), orderBy('name')),
      (snapshot) => {
        setSuppliers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Supplier)));
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'suppliers')
    );

    const unsubNotifications = onSnapshot(
      query(collection(db, 'notifications'), orderBy('timestamp', 'desc')),
      (snapshot) => {
        setNotifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification)));
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'notifications')
    );

    return () => {
      unsubIngredients();
      unsubProducts();
      unsubLogs();
      unsubOrders();
      unsubWaste();
      unsubTemp();
      unsubChecklists();
      unsubSuppliers();
      unsubNotifications();
    };
  }, [user]);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login Error:", error);
    }
  };

  const handleLogout = () => signOut(auth);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-8 h-8 text-orange-600 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8F9FA] p-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-8 text-center border border-gray-100">
          <div className="w-20 h-20 bg-orange-600 rounded-2xl flex items-center justify-center shadow-lg shadow-orange-200 mx-auto mb-6">
            <ChefHat className="text-white w-10 h-10" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">KitchenFlow</h1>
          <p className="text-gray-500 mb-8">Smart Inventory & Production Management for Professional Kitchens</p>
          
          <button
            onClick={handleLogin}
            className="w-full bg-white border-2 border-gray-200 text-gray-700 font-semibold py-4 px-6 rounded-2xl flex items-center justify-center gap-3 hover:bg-gray-50 transition-all active:scale-[0.98]"
          >
            <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
            Sign in with Google
          </button>
          
          <div className="mt-8 pt-8 border-t border-gray-100">
            <p className="text-xs text-gray-400">
              Securely manage your ingredients, recipes, and production logs in real-time.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard ingredients={ingredients} logs={productionLogs} products={products} notifications={notifications} t={t} />;
      case 'inventory':
        return <Inventory ingredients={ingredients} suppliers={suppliers} t={t} />;
      case 'production':
        return <Production products={products} ingredients={ingredients} t={t} />;
      case 'orders':
        return <Orders orders={orders} ingredients={ingredients} suppliers={suppliers} t={t} />;
      case 'safety':
        return <Safety tempLogs={tempLogs} checklists={checklists} t={t} user={user} />;
      case 'suppliers':
        return <Suppliers suppliers={suppliers} ingredients={ingredients} t={t} />;
      case 'insights':
        return <Insights ingredients={ingredients} products={products} logs={productionLogs} wasteLogs={wasteLogs} t={t} />;
      case 'team_feed':
        return <TeamFeed userProfile={profile} t={t} />;
      case 'users':
        return profile?.role === 'admin' ? <UserManagement t={t} currentUser={profile} /> : <Dashboard ingredients={ingredients} logs={productionLogs} products={products} notifications={notifications} t={t} />;
      default:
        return <Dashboard ingredients={ingredients} logs={productionLogs} products={products} notifications={notifications} t={t} />;
    }
  };

  return (
    <Layout 
      activeTab={activeTab} 
      setActiveTab={setActiveTab} 
      userEmail={user.email}
      userRole={profile?.role}
      onLogout={handleLogout}
      language={language}
      setLanguage={setLanguage}
      isDarkMode={isDarkMode}
      setIsDarkMode={setIsDarkMode}
      t={t}
    >
      {renderContent()}
    </Layout>
  );
}
