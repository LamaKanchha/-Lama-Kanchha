import React, { useState } from 'react';
import { Ingredient, Supplier } from '../types';
import { 
  Plus, 
  Search, 
  MoreVertical, 
  Edit2, 
  Trash2, 
  Package,
  ArrowUpDown,
  Filter,
  Trash,
  Calendar,
  Truck,
  Mic,
  QrCode,
  X
} from 'lucide-react';
import { db } from '../firebase';
import { collection, addDoc, deleteDoc, doc, updateDoc, Timestamp } from 'firebase/firestore';
import { cn, formatCurrency } from '../lib/utils';
import { format } from 'date-fns';

import { logAuditAction, createNotification } from '../lib/notifications';
import { differenceInDays } from 'date-fns';
import VoiceSearch from './VoiceSearch';
import QRScanner from './QRScanner';

interface InventoryProps {
  ingredients: Ingredient[];
  suppliers: Supplier[];
  t: any;
}

export default function Inventory({ ingredients, suppliers, t }: InventoryProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isLoggingWaste, setIsLoggingWaste] = useState<string | null>(null);
  const [newIngredient, setNewIngredient] = useState({
    name: '',
    unit: 'kg',
    currentStock: 0,
    minStock: 0,
    unitPrice: 0,
    expiryDate: '',
    supplierId: '',
    leadTime: 0
  });

  const [wasteData, setWasteData] = useState({
    quantity: 0,
    reason: ''
  });

  const filteredIngredients = ingredients.filter(i => 
    i.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (isEditing) {
        await updateDoc(doc(db, 'ingredients', isEditing), {
          ...newIngredient,
          expiryDate: newIngredient.expiryDate ? Timestamp.fromDate(new Date(newIngredient.expiryDate)) : null
        });
        await logAuditAction('UPDATE_INGREDIENT', { ingredientId: isEditing, name: newIngredient.name });
        setIsEditing(null);
      } else {
        const initialBatch = newIngredient.currentStock > 0 ? [{
          id: Math.random().toString(36).substr(2, 9),
          quantity: newIngredient.currentStock,
          expiryDate: newIngredient.expiryDate ? Timestamp.fromDate(new Date(newIngredient.expiryDate)) : Timestamp.now(),
          receivedDate: Timestamp.now(),
          lotNumber: 'INITIAL-STOCK'
        }] : [];

        const docRef = await addDoc(collection(db, 'ingredients'), {
          ...newIngredient,
          expiryDate: newIngredient.expiryDate ? Timestamp.fromDate(new Date(newIngredient.expiryDate)) : null,
          batches: initialBatch
        });
        await logAuditAction('ADD_INGREDIENT', { ingredientId: docRef.id, name: newIngredient.name });
      }
      setIsAdding(false);
      setNewIngredient({ name: '', unit: 'kg', currentStock: 0, minStock: 0, unitPrice: 0, expiryDate: '', supplierId: '', leadTime: 0 });
    } catch (error) {
      console.error("Error saving ingredient:", error);
    }
  };

  const handleEdit = (ingredient: Ingredient) => {
    setNewIngredient({
      name: ingredient.name,
      unit: ingredient.unit,
      currentStock: ingredient.currentStock,
      minStock: ingredient.minStock,
      unitPrice: ingredient.unitPrice || 0,
      expiryDate: ingredient.expiryDate ? format(ingredient.expiryDate.toDate(), 'yyyy-MM-dd') : '',
      supplierId: ingredient.supplierId || '',
      leadTime: ingredient.leadTime || 0
    });
    setIsEditing(ingredient.id);
    setIsAdding(true);
  };

  const handleLogWaste = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggingWaste) return;

    const ingredient = ingredients.find(i => i.id === isLoggingWaste);
    if (!ingredient) return;

    try {
      await addDoc(collection(db, 'waste_logs'), {
        ingredientId: isLoggingWaste,
        ingredientName: ingredient.name,
        quantity: wasteData.quantity,
        reason: wasteData.reason,
        timestamp: Timestamp.now()
      });

      await updateDoc(doc(db, 'ingredients', isLoggingWaste), {
        currentStock: Math.max(0, ingredient.currentStock - wasteData.quantity)
      });

      await logAuditAction('LOG_WASTE', { ingredientId: isLoggingWaste, quantity: wasteData.quantity, reason: wasteData.reason });

      setIsLoggingWaste(null);
      setWasteData({ quantity: 0, reason: '' });
    } catch (error) {
      console.error("Error logging waste:", error);
    }
  };

  const [itemToDelete, setItemToDelete] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!itemToDelete) return;
    const ingredient = ingredients.find(i => i.id === itemToDelete);
    try {
      await deleteDoc(doc(db, 'ingredients', itemToDelete));
      await logAuditAction('DELETE_INGREDIENT', { ingredientId: itemToDelete, name: ingredient?.name });
      setItemToDelete(null);
    } catch (error) {
      console.error("Error deleting ingredient:", error);
    }
  };

  const handleReorder = async (ingredient: Ingredient) => {
    try {
      await addDoc(collection(db, 'orders'), {
        ingredientId: ingredient.id,
        ingredientName: ingredient.name,
        quantity: ingredient.minStock * 2,
        supplierId: ingredient.supplierId || '',
        status: 'pending',
        timestamp: Timestamp.now(),
        totalCost: (ingredient.unitPrice || 0) * (ingredient.minStock * 2)
      });
      await logAuditAction('REORDER_INGREDIENT', { ingredientId: ingredient.id, name: ingredient.name });
      alert(`Reorder placed for ${ingredient.name}`);
    } catch (error) {
      console.error("Error reordering:", error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t.inventory}</h1>
          <p className="text-gray-500">Manage your kitchen's ingredient inventory.</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="bg-orange-600 text-white px-6 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-orange-700 transition-all shadow-lg shadow-orange-100 active:scale-95"
        >
          <Plus className="w-5 h-5" />
          {t.addIngredient}
        </button>
        <div className="flex gap-2">
          <VoiceSearch onResult={(text) => setSearchTerm(text)} />
          <button 
            onClick={() => setIsScanning(true)}
            className="p-3 bg-white text-gray-600 rounded-xl border border-gray-100 hover:bg-gray-50 transition-all"
          >
            <QrCode className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder={`${t.search} ${t.inventory}...`}
            className="w-full pl-10 pr-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-orange-500 outline-none transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <button className="p-2 text-gray-500 hover:bg-gray-50 rounded-lg border border-gray-100">
            <Filter className="w-5 h-5" />
          </button>
          <button className="p-2 text-gray-500 hover:bg-gray-50 rounded-lg border border-gray-100">
            <ArrowUpDown className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* QR Scanner Modal */}
      {isScanning && (
        <QRScanner 
          onScan={(text) => {
            setSearchTerm(text);
            setIsScanning(false);
          }} 
          onClose={() => setIsScanning(false)} 
        />
      )}

      {/* Grid View */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredIngredients.map((item) => {
          const isLow = item.currentStock <= item.minStock;
          const daysToExpiry = item.expiryDate ? differenceInDays(item.expiryDate.toDate(), new Date()) : null;
          const isExpiring = daysToExpiry !== null && daysToExpiry <= 7;
          const isExpired = daysToExpiry !== null && daysToExpiry < 0;

          // Auto-notify for low stock
          if (isLow) {
            createNotification('low_stock', `Low stock alert: ${item.name}`, { ingredientId: item.id });
          }

          return (
            <div key={item.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden group hover:shadow-md transition-all">
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center",
                    isLow ? "bg-red-50 text-red-600" : "bg-orange-50 text-orange-600"
                  )}>
                    <Package className="w-6 h-6" />
                  </div>
                  <div className="flex gap-1">
                    <button 
                      onClick={() => handleEdit(item)}
                      className="p-2 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                      title={t.edit}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => handleReorder(item)}
                      className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title={t.reorder}
                    >
                      <Truck className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => setIsLoggingWaste(item.id)}
                      className="p-2 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                      title={t.logWaste}
                    >
                      <Trash className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => setItemToDelete(item.id)}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                
                <h3 className="font-bold text-gray-900 text-lg mb-1">{item.name}</h3>
                <p className="text-xs text-gray-500 uppercase tracking-wider font-bold mb-4">
                  {item.unitPrice ? `${formatCurrency(item.unitPrice)} / ${item.unit}` : `${t.unit}: ${item.unit}`}
                </p>

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">{t.stock}</span>
                    <span className={cn(
                      "font-bold",
                      isLow ? "text-red-600" : "text-gray-900"
                    )}>
                      {item.currentStock} {item.unit}
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                    <div 
                      className={cn(
                        "h-full transition-all duration-500",
                        isLow ? "bg-red-500" : "bg-emerald-500"
                      )}
                      style={{ width: `${Math.min((item.currentStock / (item.minStock * 2 || 1)) * 100, 100)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] uppercase font-bold tracking-tighter">
                    <span className="text-gray-400">{t.minStock}: {item.minStock}</span>
                    {isLow && <span className="text-red-500 animate-pulse">{t.lowStock}</span>}
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-50">
                    <div className={cn(
                      "flex items-center gap-2 text-[10px] font-bold",
                      isExpired ? "text-red-600" : isExpiring ? "text-orange-600" : "text-gray-500"
                    )}>
                      <Calendar className="w-3 h-3" />
                      <span>
                        {item.expiryDate ? format(item.expiryDate.toDate(), 'MMM d, yyyy') : 'No expiry'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-gray-500">
                      <Truck className="w-3 h-3" />
                      <span className="truncate">
                        {suppliers.find(s => s.id === item.supplierId)?.name || 'No supplier'}
                      </span>
                    </div>
                  </div>

                  {/* Batches Section */}
                  {item.batches && item.batches.length > 0 && (
                    <div className="pt-3 mt-3 border-t border-gray-50">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Active Batches (FIFO)</p>
                      <div className="space-y-1.5">
                        {item.batches.sort((a, b) => a.expiryDate.seconds - b.expiryDate.seconds).slice(0, 2).map(batch => (
                          <div key={batch.id} className="flex items-center justify-between text-[10px] bg-gray-50 px-2 py-1 rounded-md">
                            <div className="flex flex-col">
                              <span className="font-bold text-gray-700">{batch.quantity} {item.unit}</span>
                              <span className="text-gray-400">Exp: {format(batch.expiryDate.toDate(), 'MMM d')}</span>
                            </div>
                            <span className="text-[9px] text-gray-400 font-mono">{batch.lotNumber?.slice(-6)}</span>
                          </div>
                        ))}
                        {item.batches.length > 2 && (
                          <p className="text-[9px] text-gray-400 italic">+{item.batches.length - 2} more batches</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Log Waste Modal */}
      {isLoggingWaste && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-8 animate-in fade-in zoom-in duration-200">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">{t.logWaste}</h2>
            <p className="text-gray-500 mb-6">
              Logging waste for <span className="font-bold text-gray-900">{ingredients.find(i => i.id === isLoggingWaste)?.name}</span>
            </p>
            <form onSubmit={handleLogWaste} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.quantity} Wasted</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
                  value={wasteData.quantity || ''}
                  onChange={e => setWasteData({ ...wasteData, quantity: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                <select
                  required
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all"
                  value={wasteData.reason}
                  onChange={e => setWasteData({ ...wasteData, reason: e.target.value })}
                >
                  <option value="">Select reason</option>
                  <option value="Expired">Expired</option>
                  <option value="Spoiled">Spoiled</option>
                  <option value="Spilled">Spilled/Damaged</option>
                  <option value="Incorrect Prep">Incorrect Prep</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="flex gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => setIsLoggingWaste(null)}
                  className="flex-1 px-4 py-3 border border-gray-200 text-gray-600 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-100"
                >
                  {t.logWaste}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {isAdding && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">{isEditing ? t.edit : t.addIngredient}</h2>
              <button onClick={() => { setIsAdding(false); setIsEditing(null); }} className="p-2 text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.name}</label>
                <input
                  required
                  type="text"
                  className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-orange-500 outline-none"
                  value={newIngredient.name}
                  onChange={e => setNewIngredient({...newIngredient, name: e.target.value})}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.unit}</label>
                  <select
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-orange-500 outline-none"
                    value={newIngredient.unit}
                    onChange={e => setNewIngredient({...newIngredient, unit: e.target.value})}
                  >
                    <option value="kg">kg</option>
                    <option value="L">L</option>
                    <option value="units">units</option>
                    <option value="g">g</option>
                    <option value="ml">ml</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.price} (₩)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-orange-500 outline-none"
                    value={newIngredient.unitPrice || ''}
                    onChange={e => setNewIngredient({...newIngredient, unitPrice: parseFloat(e.target.value) || 0})}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Initial {t.stock}</label>
                  <input
                    required
                    type="number"
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-orange-500 outline-none"
                    value={newIngredient.currentStock || ''}
                    onChange={e => setNewIngredient({...newIngredient, currentStock: parseFloat(e.target.value) || 0})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.minStock} Alert</label>
                  <input
                    required
                    type="number"
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-orange-500 outline-none"
                    value={newIngredient.minStock || ''}
                    onChange={e => setNewIngredient({...newIngredient, minStock: parseFloat(e.target.value) || 0})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.leadTime} ({t.days})</label>
                  <input
                    type="number"
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-orange-500 outline-none"
                    value={newIngredient.leadTime || ''}
                    onChange={e => setNewIngredient({...newIngredient, leadTime: parseInt(e.target.value) || 0})}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.expiry}</label>
                <input
                  type="date"
                  className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-orange-500 outline-none"
                  value={newIngredient.expiryDate}
                  onChange={e => setNewIngredient({...newIngredient, expiryDate: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.supplier}</label>
                <select
                  className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-orange-500 outline-none"
                  value={newIngredient.supplierId}
                  onChange={e => setNewIngredient({...newIngredient, supplierId: e.target.value})}
                >
                  <option value="">Select a supplier</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="flex-1 px-4 py-3 border border-gray-200 text-gray-600 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 bg-orange-600 text-white font-semibold rounded-xl hover:bg-orange-700 transition-colors shadow-lg shadow-orange-100"
                >
                  {t.save}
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
            <h2 className="text-xl font-bold text-gray-900 mb-2">{t.delete} {t.inventory}?</h2>
            <p className="text-gray-500 mb-6">This action cannot be undone. All recipes using this ingredient will be affected.</p>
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

