import React, { useState } from 'react';
import { Order, Ingredient, Supplier } from '../types';
import { 
  ShoppingCart, 
  Plus, 
  Clock, 
  CheckCircle2, 
  Package,
  Search,
  Filter,
  MoreVertical,
  Calendar,
  FileText,
  Download,
  Printer,
  X
} from 'lucide-react';
import { db } from '../firebase';
import { collection, addDoc, updateDoc, doc, Timestamp, runTransaction } from 'firebase/firestore';
import { format } from 'date-fns';
import { cn, formatCurrency } from '../lib/utils';

import { logAuditAction } from '../lib/notifications';

interface OrdersProps {
  orders: Order[];
  ingredients: Ingredient[];
  suppliers: Supplier[];
  t: any;
}

export default function Orders({ orders, ingredients, suppliers, t }: OrdersProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [selectedOrderForPO, setSelectedOrderForPO] = useState<Order | null>(null);
  const [orderToReceive, setOrderToReceive] = useState<Order | null>(null);
  const [receiveDetails, setReceiveDetails] = useState({
    expiryDate: '',
    lotNumber: ''
  });
  const [newOrder, setNewOrder] = useState({
    ingredientId: '',
    quantity: 0,
    supplierId: '',
    totalCost: 0
  });

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const ingredient = ingredients.find(i => i.id === newOrder.ingredientId);
      const docRef = await addDoc(collection(db, 'orders'), {
        ...newOrder,
        supplierId: newOrder.supplierId || ingredient?.supplierId || '',
        status: 'pending',
        timestamp: Timestamp.now()
      });
      await logAuditAction('CREATE_ORDER', { orderId: docRef.id, ingredientName: ingredient?.name });
      setIsAdding(false);
      setNewOrder({ ingredientId: '', quantity: 0, supplierId: '', totalCost: 0 });
    } catch (error) {
      console.error("Error creating order:", error);
    }
  };

  const handleReceiveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderToReceive || orderToReceive.status === 'received') return;

    try {
      await runTransaction(db, async (transaction) => {
        const ingredientRef = doc(db, 'ingredients', orderToReceive.ingredientId);
        const ingredientDoc = await transaction.get(ingredientRef);

        if (!ingredientDoc.exists()) throw new Error("Ingredient not found");

        const data = ingredientDoc.data();
        const currentStock = data.currentStock || 0;
        const batches = data.batches || [];

        const newBatch = {
          id: Math.random().toString(36).substr(2, 9),
          quantity: orderToReceive.quantity,
          expiryDate: receiveDetails.expiryDate ? Timestamp.fromDate(new Date(receiveDetails.expiryDate)) : Timestamp.now(),
          receivedDate: Timestamp.now(),
          lotNumber: receiveDetails.lotNumber || `LOT-${format(new Date(), 'yyyyMMdd')}-${Math.floor(Math.random() * 1000)}`
        };

        transaction.update(ingredientRef, {
          currentStock: currentStock + orderToReceive.quantity,
          batches: [...batches, newBatch]
        });

        transaction.update(doc(db, 'orders', orderToReceive.id), {
          status: 'received'
        });
      });
      await logAuditAction('RECEIVE_ORDER', { orderId: orderToReceive.id, ingredientId: orderToReceive.ingredientId });
      setOrderToReceive(null);
      setReceiveDetails({ expiryDate: '', lotNumber: '' });
    } catch (error) {
      console.error("Error receiving order:", error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t.orders}</h1>
          <p className="text-gray-500">Track and manage raw material procurement.</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 active:scale-95"
        >
          <Plus className="w-5 h-5" />
          {t.newOrder}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Orders List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-50 flex items-center justify-between bg-gray-50/30">
              <div className="flex items-center gap-2 text-sm font-bold text-gray-600">
                <ShoppingCart className="w-4 h-4" />
                {t.orderDate} History
              </div>
              <div className="flex gap-2">
                <button className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-white rounded-md border border-transparent hover:border-gray-100 transition-all">
                  <Search className="w-4 h-4" />
                </button>
                <button className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-white rounded-md border border-transparent hover:border-gray-100 transition-all">
                  <Filter className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            <div className="divide-y divide-gray-50">
              {orders.map((order) => {
                const ingredient = ingredients.find(i => i.id === order.ingredientId);
                const isPending = order.status === 'pending';
                return (
                  <div key={order.id} className="p-4 flex items-center justify-between hover:bg-gray-50/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center",
                        isPending ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"
                      )}>
                        {isPending ? <Clock className="w-5 h-5" /> : <Package className="w-5 h-5" />}
                      </div>
                      <div>
                        <p className="font-bold text-gray-900">{ingredient?.name || 'Unknown Item'}</p>
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <Calendar className="w-3 h-3" />
                          {format(order.timestamp.toDate(), 'MMM d, yyyy')}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="font-bold text-gray-900">{order.quantity} {ingredient?.unit}</p>
                        <div className="flex items-center justify-end gap-2">
                          {order.totalCost && (
                            <span className="text-xs text-gray-400 font-medium">{formatCurrency(order.totalCost)}</span>
                          )}
                          <span className={cn(
                            "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full",
                            isPending ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                          )}>
                            {order.status === 'pending' ? t.pending : t.received}
                          </span>
                        </div>
                      </div>
                      
                      <div className="flex gap-2">
                        <button 
                          onClick={() => setSelectedOrderForPO(order)}
                          className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title={t.generatePO}
                        >
                          <FileText className="w-5 h-5" />
                        </button>
                        {isPending && (
                          <button 
                            onClick={() => setOrderToReceive(order)}
                            className="bg-white border border-emerald-200 text-emerald-600 p-2 rounded-lg hover:bg-emerald-50 transition-colors shadow-sm"
                            title="Mark as Received"
                          >
                            <CheckCircle2 className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {orders.length === 0 && (
                <div className="p-12 text-center">
                  <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <ShoppingCart className="w-8 h-8 text-gray-300" />
                  </div>
                  <p className="text-gray-400 italic">No orders recorded yet.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <h3 className="font-bold text-gray-900 mb-4">Order Summary</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-amber-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-amber-600" />
                  <span className="text-sm font-medium text-amber-900">{t.pending} {t.orders}</span>
                </div>
                <span className="font-bold text-amber-700">{orders.filter(o => o.status === 'pending').length}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span className="text-sm font-medium text-emerald-900">{t.received} (30d)</span>
                </div>
                <span className="font-bold text-emerald-700">{orders.filter(o => o.status === 'received').length}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Modal */}
      {isAdding && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">{t.newOrder}</h2>
              <button onClick={() => setIsAdding(false)} className="p-2 text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleCreateOrder} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.inventory}</label>
                <select
                  required
                  className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                  value={newOrder.ingredientId}
                  onChange={e => setNewOrder({...newOrder, ingredientId: e.target.value})}
                >
                  <option value="">Select an ingredient...</option>
                  {ingredients.map(ing => (
                    <option key={ing.id} value={ing.id}>{ing.name} ({t.stock}: {ing.currentStock} {ing.unit})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.quantity} to Order</label>
                <div className="relative">
                  <input
                    required
                    type="number"
                    step="0.01"
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                    value={newOrder.quantity || ''}
                    onChange={e => {
                      const qty = parseFloat(e.target.value) || 0;
                      const ing = ingredients.find(i => i.id === newOrder.ingredientId);
                      setNewOrder({
                        ...newOrder, 
                        quantity: qty,
                        totalCost: qty * (ing?.unitPrice || 0)
                      });
                    }}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium">
                    {ingredients.find(i => i.id === newOrder.ingredientId)?.unit || ''}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.supplier} (Optional)</label>
                  <select
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                    value={newOrder.supplierId}
                    onChange={e => setNewOrder({...newOrder, supplierId: e.target.value})}
                  >
                    <option value="">Default {t.supplier}</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Est. Total Cost (₩)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                    value={newOrder.totalCost || ''}
                    onChange={e => setNewOrder({...newOrder, totalCost: parseFloat(e.target.value) || 0})}
                  />
                </div>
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
                  className="flex-1 px-4 py-3 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-100"
                >
                  Place Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* PO Modal */}
      {selectedOrderForPO && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b flex items-center justify-between bg-gray-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Purchase Order</h2>
                  <p className="text-xs text-gray-500">PO #{selectedOrderForPO.id.slice(0, 8).toUpperCase()}</p>
                </div>
              </div>
              <button onClick={() => setSelectedOrderForPO(null)} className="p-2 text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-8 space-y-8">
              <div className="grid grid-cols-2 gap-8">
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Vendor Information</p>
                  {(() => {
                    const supplier = suppliers.find(s => s.id === selectedOrderForPO.supplierId);
                    if (!supplier) return <p className="text-sm text-gray-500 italic">No supplier linked</p>;
                    return (
                      <div className="space-y-1">
                        <p className="font-bold text-gray-900">{supplier.name}</p>
                        <p className="text-sm text-gray-600">{supplier.contactPerson}</p>
                        <p className="text-sm text-gray-600">{supplier.email}</p>
                        <p className="text-sm text-gray-600">{supplier.phone}</p>
                      </div>
                    );
                  })()}
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Order Details</p>
                  <p className="text-sm text-gray-600">Date: {format(selectedOrderForPO.timestamp.toDate(), 'MMMM d, yyyy')}</p>
                  <p className="text-sm text-gray-600">Status: <span className="capitalize font-semibold text-blue-600">{selectedOrderForPO.status}</span></p>
                </div>
              </div>

              <div className="border rounded-2xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b">
                      <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase">Item Description</th>
                      <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase text-right">Quantity</th>
                      <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase text-right">Unit Price</th>
                      <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    <tr>
                      <td className="px-6 py-4">
                        <p className="font-bold text-gray-900">
                          {ingredients.find(i => i.id === selectedOrderForPO.ingredientId)?.name}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-right text-gray-600">
                        {selectedOrderForPO.quantity} {ingredients.find(i => i.id === selectedOrderForPO.ingredientId)?.unit}
                      </td>
                      <td className="px-6 py-4 text-right text-gray-600">
                        {formatCurrency(selectedOrderForPO.totalCost && selectedOrderForPO.quantity ? selectedOrderForPO.totalCost / selectedOrderForPO.quantity : 0)}
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-gray-900">
                        {formatCurrency(selectedOrderForPO.totalCost || 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              
              <div className="flex justify-end pt-4">
                <div className="w-64 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Subtotal</span>
                    <span className="font-medium text-gray-900">{formatCurrency(selectedOrderForPO.totalCost || 0)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Tax (0%)</span>
                    <span className="font-medium text-gray-900">{formatCurrency(0)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold pt-2 border-t">
                    <span>Total</span>
                    <span className="text-blue-600">{formatCurrency(selectedOrderForPO.totalCost || 0)}</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-4 pt-8">
                <button className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-gray-900 text-white font-bold rounded-xl hover:bg-gray-800 transition-all">
                  <Download className="w-5 h-5" />
                  Download PDF
                </button>
                <button className="flex-1 flex items-center justify-center gap-2 px-6 py-3 border-2 border-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-50 transition-all">
                  <Printer className="w-5 h-5" />
                  Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Receive Modal */}
      {orderToReceive && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b flex items-center justify-between bg-emerald-50/50">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Receive Inventory</h2>
                <p className="text-xs text-gray-500">Log batch details for FIFO tracking</p>
              </div>
              <button onClick={() => setOrderToReceive(null)} className="p-2 text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleReceiveOrder} className="p-6 space-y-4">
              <div className="bg-gray-50 p-4 rounded-2xl mb-4">
                <p className="text-sm font-bold text-gray-900">
                  {ingredients.find(i => i.id === orderToReceive.ingredientId)?.name}
                </p>
                <p className="text-xs text-gray-500">Quantity: {orderToReceive.quantity} {ingredients.find(i => i.id === orderToReceive.ingredientId)?.unit}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.expiry}</label>
                <input
                  required
                  type="date"
                  className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                  value={receiveDetails.expiryDate}
                  onChange={e => setReceiveDetails({...receiveDetails, expiryDate: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t.lotNumber} (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. BATCH-2024-001"
                  className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                  value={receiveDetails.lotNumber}
                  onChange={e => setReceiveDetails({...receiveDetails, lotNumber: e.target.value})}
                />
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setOrderToReceive(null)}
                  className="flex-1 px-4 py-3 border border-gray-200 text-gray-600 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-100"
                >
                  Confirm Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
