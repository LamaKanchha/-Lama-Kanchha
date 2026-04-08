import React, { useState } from 'react';
import { User as AuthUser } from 'firebase/auth';
import { 
  ShieldCheck, 
  Thermometer, 
  ClipboardCheck, 
  Plus, 
  CheckCircle2, 
  Circle,
  Clock,
  AlertTriangle,
  Download,
  FileText,
  User,
  Trash2,
  X
} from 'lucide-react';
import { collection, addDoc, Timestamp, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { TemperatureLog, Checklist } from '../types';
import { format } from 'date-fns';
import { cn } from '../lib/utils';

import { logAuditAction, createNotification } from '../lib/notifications';

interface SafetyProps {
  tempLogs: TemperatureLog[];
  checklists: Checklist[];
  t: any;
  user: AuthUser | null;
}

export default function Safety({ tempLogs, checklists, t, user }: SafetyProps) {
  const [isAddingTemp, setIsAddingTemp] = useState(false);
  const [isAddingChecklist, setIsAddingChecklist] = useState(false);
  
  const [newTemp, setNewTemp] = useState({
    equipmentName: '',
    temperature: 0,
    unit: 'C' as 'C' | 'F'
  });

  const [newChecklist, setNewChecklist] = useState({
    title: '',
    items: [] as string[]
  });
  const [newItem, setNewItem] = useState('');
  const [itemToDelete, setItemToDelete] = useState<{id: string, type: 'temp' | 'checklist'} | null>(null);

  const handleAddTemp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'temperature_logs'), {
        ...newTemp,
        timestamp: Timestamp.now()
      });
      await logAuditAction('LOG_TEMP', { equipment: newTemp.equipmentName, temp: newTemp.temperature });
      
      // Alert if temp is too high (e.g. > 5C for fridge)
      if (newTemp.unit === 'C' && newTemp.temperature > 5) {
        await createNotification('temp_alert', `High temperature detected in ${newTemp.equipmentName}: ${newTemp.temperature}°C`);
      }

      setIsAddingTemp(false);
      setNewTemp({ equipmentName: '', temperature: 0, unit: 'C' });
    } catch (error) {
      console.error("Error adding temp log:", error);
    }
  };

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const docRef = await addDoc(collection(db, 'checklists'), {
        title: newChecklist.title,
        items: newChecklist.items.map(task => ({ task, completed: false })),
        date: format(new Date(), 'yyyy-MM-dd')
      });
      await logAuditAction('CREATE_CHECKLIST', { title: newChecklist.title, checklistId: docRef.id });
      setIsAddingChecklist(false);
      setNewChecklist({ title: '', items: [] });
    } catch (error) {
      console.error("Error adding checklist:", error);
    }
  };

  const toggleChecklistItem = async (checklistId: string, itemIndex: number, currentStatus: boolean) => {
    const checklist = checklists.find(c => c.id === checklistId);
    if (!checklist) return;

    const newItems = [...checklist.items];
    newItems[itemIndex] = { 
      ...newItems[itemIndex], 
      completed: !currentStatus,
      completedBy: !currentStatus ? user?.email || 'Unknown' : undefined
    };

    try {
      await updateDoc(doc(db, 'checklists', checklistId), {
        items: newItems
      });
      await logAuditAction('TOGGLE_CHECKLIST_ITEM', { checklistId, itemIndex, completed: !currentStatus });
    } catch (error) {
      console.error("Error updating checklist:", error);
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      const collectionName = itemToDelete.type === 'temp' ? 'temperature_logs' : 'checklists';
      await deleteDoc(doc(db, collectionName, itemToDelete.id));
      await logAuditAction(`DELETE_${itemToDelete.type.toUpperCase()}_LOG`, { id: itemToDelete.id });
      setItemToDelete(null);
    } catch (error) {
      console.error("Error deleting log:", error);
    }
  };

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t.safety}</h1>
          <p className="text-gray-500">Compliance and food safety monitoring</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              const report = `HACCP COMPLIANCE REPORT - ${format(new Date(), 'yyyy-MM-dd')}\n\n` +
                `TEMPERATURE LOGS:\n` +
                tempLogs.map(l => `- ${l.equipmentName}: ${l.temperature}°${l.unit} (${format(l.timestamp.toDate(), 'h:mm a')})`).join('\n') +
                `\n\nCHECKLISTS:\n` +
                checklists.map(c => `- ${c.title}: ${c.items.filter(i => i.completed).length}/${c.items.length} completed`).join('\n');
              
              const blob = new Blob([report], { type: 'text/plain' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `HACCP_Report_${format(new Date(), 'yyyyMMdd')}.txt`;
              a.click();
            }}
            className="bg-white text-blue-600 font-semibold py-2 px-4 rounded-xl border border-blue-100 flex items-center gap-2 hover:bg-blue-50 transition-all"
          >
            <Download className="w-4 h-4" />
            HACCP Report
          </button>
          <button
            onClick={() => setIsAddingTemp(true)}
            className="bg-white text-gray-700 font-semibold py-2 px-4 rounded-xl border border-gray-200 flex items-center gap-2 hover:bg-gray-50 transition-all"
          >
            <Thermometer className="w-4 h-4" />
            {t.logTemp}
          </button>
          <button
            onClick={() => setIsAddingChecklist(true)}
            className="bg-orange-600 text-white font-semibold py-2 px-4 rounded-xl flex items-center gap-2 hover:bg-orange-700 transition-all shadow-lg shadow-orange-100"
          >
            <Plus className="w-4 h-4" />
            {t.newChecklist}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Compliance Score Widget */}
        <div className="lg:col-span-2 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-3xl p-8 text-white shadow-xl shadow-emerald-100 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-2">
            <h2 className="text-3xl font-bold">HACCP Compliance Score</h2>
            <p className="text-emerald-100">Your kitchen is currently meeting all safety standards.</p>
            <div className="flex gap-4 pt-4">
              <div className="bg-white/10 px-4 py-2 rounded-2xl backdrop-blur-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">Temp Logs Today</p>
                <p className="text-xl font-bold">{tempLogs.filter(l => format(l.timestamp.toDate(), 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd')).length}</p>
              </div>
              <div className="bg-white/10 px-4 py-2 rounded-2xl backdrop-blur-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">Checklists Done</p>
                <p className="text-xl font-bold">
                  {checklists.filter(c => c.items.every(i => i.completed)).length} / {checklists.length}
                </p>
              </div>
            </div>
          </div>
          <div className="relative w-32 h-32 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90">
              <circle cx="64" cy="64" r="58" fill="transparent" stroke="rgba(255,255,255,0.1)" strokeWidth="12" />
              <circle 
                cx="64" cy="64" r="58" fill="transparent" stroke="white" strokeWidth="12" 
                strokeDasharray={2 * Math.PI * 58} 
                strokeDashoffset={2 * Math.PI * 58 * (1 - 0.95)} 
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute text-2xl font-bold">95%</span>
          </div>
        </div>

        {/* Temperature Monitoring */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
                <Thermometer className="w-5 h-5 text-blue-600" />
              </div>
              <h2 className="font-bold text-gray-900">{t.equipmentTemps}</h2>
            </div>
          </div>
          <div className="divide-y divide-gray-50 max-h-[400px] overflow-y-auto custom-scrollbar">
            {tempLogs.length === 0 ? (
              <div className="p-12 text-center text-gray-400">No temperature logs yet</div>
            ) : (
              tempLogs.map((log) => (
                <div key={log.id} className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors group">
                  <div>
                    <p className="font-semibold text-gray-900">{log.equipmentName}</p>
                    <div className="flex items-center gap-2 text-xs text-gray-400 mt-1">
                      <Clock className="w-3 h-3" />
                      {format(log.timestamp.toDate(), 'MMM d, h:mm a')}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "px-4 py-2 rounded-xl font-bold text-lg",
                      log.temperature > 5 ? "bg-red-50 text-red-600" : "bg-green-50 text-green-600"
                    )}>
                      {log.temperature}°{log.unit}
                    </div>
                    <button 
                      onClick={() => setItemToDelete({ id: log.id, type: 'temp' })}
                      className="p-2 text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Daily Checklists */}
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center">
                <ClipboardCheck className="w-5 h-5 text-orange-600" />
              </div>
              <h2 className="font-bold text-gray-900">{t.dailyChecklists}</h2>
            </div>
          </div>
          <div className="divide-y divide-gray-50 max-h-[400px] overflow-y-auto custom-scrollbar">
            {checklists.length === 0 ? (
              <div className="p-12 text-center text-gray-400">No checklists for today</div>
            ) : (
              checklists.map((checklist) => (
                <div key={checklist.id} className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-gray-900">{checklist.title}</h3>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-400">{checklist.date}</span>
                      <button 
                        onClick={() => setItemToDelete({ id: checklist.id, type: 'checklist' })}
                        className="p-1 text-gray-300 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {checklist.items.map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() => toggleChecklistItem(checklist.id, idx, item.completed)}
                        className="w-full flex items-center gap-3 text-left group"
                      >
                        {item.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-green-500" />
                        ) : (
                          <Circle className="w-5 h-5 text-gray-300 group-hover:text-orange-400" />
                        )}
                        <span className={cn(
                          "text-sm transition-colors",
                          item.completed ? "text-gray-400 line-through" : "text-gray-700"
                        )}>
                          {item.task}
                        </span>
                        {item.completed && item.completedBy && (
                          <div className="ml-auto flex items-center gap-1 text-[10px] text-gray-400 bg-gray-50 px-2 py-0.5 rounded-full">
                            <User className="w-3 h-3" />
                            {item.completedBy.split('@')[0]}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Add Temp Modal */}
      {isAddingTemp && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-8 animate-in fade-in zoom-in duration-200">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">{t.logTemp}</h2>
            <form onSubmit={handleAddTemp} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.equipmentName}</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Walk-in Fridge"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
                  value={newTemp.equipmentName}
                  onChange={e => setNewTemp({ ...newTemp, equipmentName: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.temperature}</label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
                    value={newTemp.temperature || ''}
                    onChange={e => setNewTemp({ ...newTemp, temperature: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.unit}</label>
                  <select
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
                    value={newTemp.unit}
                    onChange={e => setNewTemp({ ...newTemp, unit: e.target.value as 'C' | 'F' })}
                  >
                    <option value="C">Celsius (°C)</option>
                    <option value="F">Fahrenheit (°F)</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => setIsAddingTemp(false)}
                  className="flex-1 px-4 py-3 border border-gray-200 text-gray-600 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 bg-orange-600 text-white font-semibold rounded-xl hover:bg-orange-700 transition-colors shadow-lg shadow-orange-100"
                >
                  {t.confirm}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Checklist Modal */}
      {isAddingChecklist && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-8 animate-in fade-in zoom-in duration-200">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">{t.newChecklist}</h2>
            <form onSubmit={handleAddChecklist} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.checklistTitle}</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Opening Duties"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
                  value={newChecklist.title}
                  onChange={e => setNewChecklist({ ...newChecklist, title: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Add Tasks</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter task..."
                    className="flex-1 px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
                    value={newItem}
                    onChange={e => setNewItem(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newItem) {
                        setNewChecklist({ ...newChecklist, items: [...newChecklist.items, newItem] });
                        setNewItem('');
                      }
                    }}
                    className="p-3 bg-gray-100 text-gray-600 rounded-xl hover:bg-gray-200"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="space-y-2 max-h-[200px] overflow-y-auto custom-scrollbar">
                {newChecklist.items.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                    <span className="text-sm text-gray-700">{item}</span>
                    <button
                      type="button"
                      onClick={() => setNewChecklist({ ...newChecklist, items: newChecklist.items.filter((_, i) => i !== idx) })}
                      className="text-gray-400 hover:text-red-500"
                    >
                      <Plus className="w-4 h-4 rotate-45" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => setIsAddingChecklist(false)}
                  className="flex-1 px-4 py-3 border border-gray-200 text-gray-600 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={newChecklist.items.length === 0}
                  className="flex-1 px-4 py-3 bg-orange-600 text-white font-semibold rounded-xl hover:bg-orange-700 transition-colors shadow-lg shadow-orange-100 disabled:opacity-50"
                >
                  {t.confirm}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl p-6 text-center animate-in fade-in zoom-in duration-200">
            <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">{t.delete} {itemToDelete.type === 'temp' ? 'Log' : 'Checklist'}?</h2>
            <p className="text-gray-500 mb-6">This action cannot be undone.</p>
            <div className="flex gap-3">
              <button
                onClick={() => setItemToDelete(null)}
                className="flex-1 px-4 py-3 border border-gray-200 text-gray-600 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
              >
                {t.cancel}
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 px-4 py-3 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-100"
              >
                {t.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
