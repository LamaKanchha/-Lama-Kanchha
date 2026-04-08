import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, onSnapshot, query, orderBy, addDoc, Timestamp, limit } from 'firebase/firestore';
import { TeamMessage, UserProfile } from '../types';
import { Send, MessageSquare, User as UserIcon, Clock, Megaphone } from 'lucide-react';
import { format } from 'date-fns';

interface TeamFeedProps {
  userProfile: UserProfile | null;
  t: any;
}

export default function TeamFeed({ userProfile, t }: TeamFeedProps) {
  const [messages, setMessages] = useState<TeamMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'team_messages'),
      orderBy('timestamp', 'desc'),
      limit(50)
    );

    const unsub = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TeamMessage)));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'team_messages'));

    return () => unsub();
  }, []);

  const handleSendMessage = async (e: React.FormEvent, isAnnouncement = false) => {
    e.preventDefault();
    if (!newMessage.trim() || !userProfile) return;

    try {
      await addDoc(collection(db, 'team_messages'), {
        text: newMessage,
        senderId: userProfile.uid,
        senderName: userProfile.displayName || userProfile.email,
        timestamp: Timestamp.now(),
        type: isAnnouncement ? 'announcement' : 'message'
      });
      setNewMessage('');
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm flex flex-col h-[600px]">
      <div className="p-4 border-b flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-orange-600" />
        <h2 className="font-bold text-gray-900">Kitchen Chat</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 flex flex-col-reverse">
        {messages.map((msg) => {
          const isMe = msg.senderId === userProfile?.uid;
          const isAnnouncement = msg.type === 'announcement';
          
          if (isAnnouncement) {
            return (
              <div key={msg.id} className="w-full bg-orange-50 border border-orange-100 rounded-2xl p-4 my-2">
                <div className="flex items-center gap-2 mb-2">
                  <Megaphone className="w-4 h-4 text-orange-600" />
                  <span className="text-xs font-black text-orange-600 uppercase tracking-widest">Company Announcement</span>
                  <span className="text-[10px] text-gray-400 ml-auto">{format(msg.timestamp.toDate(), 'MMM d, HH:mm')}</span>
                </div>
                <p className="text-sm text-gray-800 font-medium leading-relaxed">{msg.text}</p>
                <p className="text-[10px] text-gray-400 mt-2">— {msg.senderName}</p>
              </div>
            );
          }

          return (
            <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
              <div className="flex items-center gap-2 mb-1">
                {!isMe && <span className="text-[10px] font-bold text-gray-500 uppercase">{msg.senderName}</span>}
                <span className="text-[10px] text-gray-400">
                  {format(msg.timestamp.toDate(), 'HH:mm')}
                </span>
              </div>
              <div className={`max-w-[80%] px-4 py-2 rounded-2xl text-sm ${
                isMe 
                  ? 'bg-orange-600 text-white rounded-tr-none' 
                  : 'bg-gray-100 text-gray-800 rounded-tl-none'
              }`}>
                {msg.text}
              </div>
            </div>
          );
        })}
      </div>

      <form onSubmit={(e) => handleSendMessage(e)} className="p-4 border-t space-y-3">
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Type a message..."
            className="flex-1 px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-orange-500 outline-none text-sm"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
          />
          <button
            type="submit"
            disabled={!newMessage.trim()}
            className="p-2 bg-orange-600 text-white rounded-xl hover:bg-orange-700 disabled:opacity-50 transition-all"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
        {userProfile?.role === 'admin' && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={(e) => handleSendMessage(e as any, true)}
              disabled={!newMessage.trim()}
              className="text-[10px] font-black uppercase tracking-widest text-orange-600 hover:text-orange-700 flex items-center gap-1.5 px-3 py-1 bg-orange-50 rounded-full transition-all"
            >
              <Megaphone className="w-3 h-3" />
              Post as Announcement
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
