import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, onSnapshot, query, doc, deleteDoc, setDoc, updateDoc, Timestamp } from 'firebase/firestore';
import { UserProfile } from '../types';
import { 
  Users, 
  UserPlus, 
  Trash2, 
  Shield, 
  User as UserIcon, 
  AlertCircle, 
  Loader2, 
  X, 
  Mail, 
  Phone, 
  Briefcase, 
  CheckCircle2,
  Edit3,
  Save,
  Camera,
  Calendar,
  Award,
  Contact
} from 'lucide-react';
import { cn } from '../lib/utils';
import { logAuditAction } from '../lib/notifications';
import { format } from 'date-fns';

interface UserManagementProps {
  t: any;
  currentUser: UserProfile | null;
}

export default function UserManagement({ t, currentUser }: UserManagementProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [newUser, setNewUser] = useState({ email: '', role: 'staff' as 'admin' | 'staff' });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'users'), 
      (snapshot) => {
        setUsers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
        setLoading(false);
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'users')
    );
    return () => unsub();
  }, []);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const userRef = doc(collection(db, 'users'));
      await setDoc(userRef, {
        email: newUser.email.toLowerCase(),
        role: newUser.role,
        uid: userRef.id,
        joinedDate: Timestamp.now(),
        responsibilities: []
      });
      await logAuditAction('ADD_USER', { email: newUser.email, role: newUser.role });
      setIsAdding(false);
      setNewUser({ email: '', role: 'staff' });
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      await updateDoc(doc(db, 'users', editingUser.uid), {
        displayName: editingUser.displayName || '',
        phone: editingUser.phone || '',
        position: editingUser.position || '',
        responsibilities: editingUser.responsibilities || [],
        role: editingUser.role
      });
      await logAuditAction('UPDATE_USER_PROFILE', { uid: editingUser.uid, email: editingUser.email });
      setEditingUser(null);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleKickUser = async (uid: string) => {
    if (!window.confirm('Are you sure you want to remove this user?')) return;
    try {
      const userToKick = users.find(u => u.uid === uid);
      await deleteDoc(doc(db, 'users', uid));
      await logAuditAction('KICK_USER', { email: userToKick?.email, uid });
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-8 h-8 text-orange-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-900 flex items-center gap-3 tracking-tight">
            <Users className="w-8 h-8 text-orange-600" />
            {t.users}
          </h1>
          <p className="text-gray-500 font-medium">Manage your kitchen team and their responsibilities.</p>
        </div>
        {currentUser?.role === 'admin' && (
          <button
            onClick={() => setIsAdding(true)}
            className="bg-orange-600 text-white px-6 py-3 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-orange-700 transition-all shadow-lg shadow-orange-100 active:scale-95"
          >
            <UserPlus className="w-5 h-5" />
            {t.addUser}
          </button>
        )}
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-2xl text-sm flex items-start gap-3 border border-red-100 animate-in fade-in slide-in-from-top-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {users.map((user) => (
          <div key={user.uid} className="bg-white rounded-3xl border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 group overflow-hidden">
            <div className="h-24 bg-gradient-to-r from-orange-100 to-orange-50 relative">
              <div className="absolute -bottom-10 left-6">
                <div className="w-20 h-20 rounded-2xl bg-white p-1 shadow-lg">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt={user.displayName} className="w-full h-full rounded-xl object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full rounded-xl bg-gray-50 flex items-center justify-center text-gray-300">
                      <UserIcon className="w-8 h-8" />
                    </div>
                  )}
                </div>
              </div>
              {currentUser?.role === 'admin' && (
                <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button 
                    onClick={() => setEditingUser(user)}
                    className="p-2 bg-white/80 backdrop-blur-sm text-gray-600 hover:text-orange-600 rounded-xl shadow-sm transition-all"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => handleKickUser(user.uid)}
                    className="p-2 bg-white/80 backdrop-blur-sm text-gray-600 hover:text-red-600 rounded-xl shadow-sm transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="pt-12 p-6 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-bold text-gray-900 text-lg truncate">{user.displayName || 'Unnamed Staff'}</h3>
                  <span className={cn(
                    "px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider",
                    user.role === 'admin' ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"
                  )}>
                    {user.role}
                  </span>
                </div>
                <p className="text-sm text-gray-500 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" />
                  {user.position || 'No position set'}
                </p>
                <p className="text-[10px] text-gray-400 flex items-center gap-1.5 mt-1">
                  <Calendar className="w-3 h-3" />
                  Joined: {user.joinedDate ? format(user.joinedDate.toDate(), 'MMM yyyy') : 'N/A'}
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-gray-50">
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Mail className="w-3.5 h-3.5 text-gray-400" />
                  {user.email}
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Phone className="w-3.5 h-3.5 text-gray-400" />
                  {user.phone || 'No phone set'}
                </div>
              </div>

              <div>
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1">
                  <Award className="w-3 h-3" />
                  Responsibilities
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {user.responsibilities && user.responsibilities.length > 0 ? (
                    user.responsibilities.map((resp, i) => (
                      <span key={i} className="px-2 py-1 bg-gray-50 text-gray-600 rounded-lg text-[10px] font-medium border border-gray-100">
                        {resp}
                      </span>
                    ))
                  ) : (
                    <span className="text-[10px] text-gray-400 italic">No responsibilities assigned</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-lg rounded-[2rem] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-8 border-b flex items-center justify-between bg-gray-50/50">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Edit Staff Profile</h2>
                <p className="text-sm text-gray-500">Update details for {editingUser.email}</p>
              </div>
              <button onClick={() => setEditingUser(null)} className="p-2 text-gray-400 hover:text-gray-600 bg-white rounded-xl shadow-sm">
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleUpdateUser} className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Full Name</label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium"
                    value={editingUser.displayName || ''}
                    onChange={e => setEditingUser({...editingUser, displayName: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Position</label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium"
                    value={editingUser.position || ''}
                    onChange={e => setEditingUser({...editingUser, position: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Phone</label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium"
                    value={editingUser.phone || ''}
                    onChange={e => setEditingUser({...editingUser, phone: e.target.value})}
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Role</label>
                  <select
                    className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium"
                    value={editingUser.role}
                    onChange={e => setEditingUser({...editingUser, role: e.target.value as 'admin' | 'staff'})}
                  >
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Responsibilities (comma separated)</label>
                  <textarea
                    className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium h-24 resize-none"
                    value={editingUser.responsibilities?.join(', ') || ''}
                    onChange={e => setEditingUser({...editingUser, responsibilities: e.target.value.split(',').map(s => s.trim()).filter(Boolean)})}
                  />
                </div>
              </div>
              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="flex-1 px-4 py-4 border border-gray-200 text-gray-600 font-bold rounded-2xl hover:bg-gray-50 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-4 bg-orange-600 text-white font-bold rounded-2xl hover:bg-orange-700 transition-colors shadow-lg shadow-orange-100 flex items-center justify-center gap-2"
                >
                  <Save className="w-5 h-5" />
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {isAdding && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-[2rem] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-8 border-b flex items-center justify-between bg-gray-50/50">
              <h2 className="text-2xl font-bold text-gray-900">{t.addUser}</h2>
              <button onClick={() => setIsAdding(false)} className="p-2 text-gray-400 hover:text-gray-600 bg-white rounded-xl shadow-sm">
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleAddUser} className="p-8 space-y-6">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">{t.email}</label>
                <input
                  required
                  type="email"
                  className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium"
                  value={newUser.email}
                  onChange={e => setNewUser({...newUser, email: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">{t.role}</label>
                <select
                  className="w-full px-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium"
                  value={newUser.role}
                  onChange={e => setNewUser({...newUser, role: e.target.value as 'admin' | 'staff'})}
                >
                  <option value="staff">{t.staff}</option>
                  <option value="admin">{t.admin}</option>
                </select>
              </div>
              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="flex-1 px-4 py-4 border border-gray-200 text-gray-600 font-bold rounded-2xl hover:bg-gray-50 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-4 bg-orange-600 text-white font-bold rounded-2xl hover:bg-orange-700 transition-colors shadow-lg shadow-orange-100"
                >
                  {t.addUser}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
