import React, { useState } from 'react';
import { Product, Ingredient } from '../types';
import { 
  Plus, 
  ChefHat, 
  History, 
  ArrowRight, 
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  Mic,
  DollarSign
} from 'lucide-react';
import { db } from '../firebase';
import { 
  collection, 
  addDoc, 
  Timestamp, 
  runTransaction, 
  doc 
} from 'firebase/firestore';
import { cn, formatCurrency } from '../lib/utils';
import { format } from 'date-fns';

import { logAuditAction } from '../lib/notifications';

interface ProductionProps {
  products: Product[];
  ingredients: Ingredient[];
  t: any;
}

export default function Production({ products, ingredients, t }: ProductionProps) {
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: '',
    description: '',
    recipe: [] as { ingredientId: string, quantity: number }[],
    prepTime: 0,
    laborRate: 20,
    expectedYield: 1,
    salePrice: 0
  });

  const [isLogging, setIsLogging] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [logDetails, setLogDetails] = useState({
    lotNumber: '',
    actualYield: 0,
    notes: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newProduct.recipe.length === 0) {
      setError("Please add at least one ingredient to the recipe.");
      return;
    }
    try {
      const docRef = await addDoc(collection(db, 'products'), {
        ...newProduct,
        timestamp: Timestamp.now()
      });
      await logAuditAction('CREATE_PRODUCT', { productId: docRef.id, name: newProduct.name });
      setIsAddingProduct(false);
      setNewProduct({ name: '', description: '', recipe: [], prepTime: 0, laborRate: 20, expectedYield: 1, salePrice: 0 });
    } catch (err: any) {
      setError(err.message);
    }
  };

  const addIngredientToRecipe = (ingredientId: string) => {
    if (newProduct.recipe.find(r => r.ingredientId === ingredientId)) return;
    setNewProduct({
      ...newProduct,
      recipe: [...newProduct.recipe, { ingredientId, quantity: 0 }]
    });
  };

  const updateRecipeQuantity = (ingredientId: string, quantity: number) => {
    setNewProduct({
      ...newProduct,
      recipe: newProduct.recipe.map(r => r.ingredientId === ingredientId ? { ...r, quantity } : r)
    });
  };

  const removeIngredientFromRecipe = (ingredientId: string) => {
    setNewProduct({
      ...newProduct,
      recipe: newProduct.recipe.filter(r => r.ingredientId !== ingredientId)
    });
  };

  const selectedProduct = products.find(p => p.id === selectedProductId);

  const [scalingFactor, setScalingFactor] = useState<{ [key: string]: number }>({});

  const calculateBatchCost = (product: Product): number => {
    return product.recipe.reduce((total, item) => {
      if (item.ingredientId) {
        const ingredient = ingredients.find(i => i.id === item.ingredientId);
        return total + (ingredient?.unitPrice || 0) * item.quantity;
      } else if (item.productId) {
        const subProduct = products.find(p => p.id === item.productId);
        if (subProduct) {
          return total + (calculateBatchCost(subProduct) / (subProduct.expectedYield || 1)) * item.quantity;
        }
      }
      return total;
    }, 0);
  };

  const handleLogProduction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const batchCost = selectedProduct ? calculateBatchCost(selectedProduct) : 0;
      const laborCost = selectedProduct ? (selectedProduct.prepTime || 0) / 60 * (selectedProduct.laborRate || 0) * quantity : 0;
      
      await runTransaction(db, async (transaction) => {
        // 1. Check if enough ingredients exist
        const ingredientDocs = await Promise.all(
          selectedProduct.recipe.map(item => transaction.get(doc(db, 'ingredients', item.ingredientId)))
        );

        const updates: { ref: any, newStock: number, newBatches: any[] }[] = [];

        for (let i = 0; i < selectedProduct.recipe.length; i++) {
          const recipeItem = selectedProduct.recipe[i];
          const ingredientDoc = ingredientDocs[i];
          
          if (!ingredientDoc.exists()) {
            throw new Error(`Ingredient ${recipeItem.ingredientId} not found`);
          }

          const data = ingredientDoc.data();
          const currentStock = data.currentStock || 0;
          const needed = recipeItem.quantity * quantity;

          if (currentStock < needed) {
            throw new Error(`Insufficient stock for ${data.name}. Need ${needed}, have ${currentStock}.`);
          }

          // FIFO Deduction Logic
          let remainingToDeduct = needed;
          const batches = [...(data.batches || [])].sort((a, b) => a.expiryDate.seconds - b.expiryDate.seconds);
          
          const updatedBatches = batches.map(batch => {
            if (remainingToDeduct <= 0) return batch;
            
            const deduction = Math.min(batch.quantity, remainingToDeduct);
            remainingToDeduct -= deduction;
            
            return {
              ...batch,
              quantity: batch.quantity - deduction
            };
          }).filter(batch => batch.quantity > 0);

          updates.push({
            ref: ingredientDoc.ref,
            newStock: currentStock - needed,
            newBatches: updatedBatches
          });
        }

        // 2. Perform updates
        updates.forEach(update => {
          transaction.update(update.ref, { 
            currentStock: update.newStock,
            batches: update.newBatches
          });
        });

        // 3. Create log
        const logRef = doc(collection(db, 'production_logs'));
        const lotNo = logDetails.lotNumber || `LOT-${format(new Date(), 'yyyyMMdd')}-${Math.floor(Math.random() * 1000)}`;
        transaction.set(logRef, {
          productId: selectedProductId,
          productName: selectedProduct.name,
          quantity: quantity,
          costPerBatch: batchCost,
          totalCost: (batchCost * quantity) + laborCost,
          laborCost: laborCost,
          lotNumber: lotNo,
          actualYield: logDetails.actualYield || (selectedProduct.expectedYield || 1) * quantity,
          expectedYield: (selectedProduct.expectedYield || 1) * quantity,
          notes: logDetails.notes,
          timestamp: Timestamp.now()
        });
      });

      await logAuditAction('LOG_PRODUCTION', { productId: selectedProductId, quantity, productName: selectedProduct.name });

      setIsLogging(false);
      setSelectedProductId('');
      setQuantity(1);
      setLogDetails({ lotNumber: '', actualYield: 0, notes: '' });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t.production}</h1>
          <p className="text-gray-500">Log new batches and track ingredient consumption.</p>
        </div>
        <div className="flex gap-2">
          <button className="p-3 bg-white text-gray-600 rounded-xl border border-gray-100 hover:bg-gray-50 transition-all">
            <Mic className="w-5 h-5" />
          </button>
          <button 
            onClick={() => setIsAddingProduct(true)}
            className="border-2 border-blue-600 text-blue-600 px-6 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-blue-50 transition-all active:scale-95"
          >
            <Plus className="w-5 h-5" />
            {t.addIngredient}
          </button>
          <button 
            onClick={() => setIsLogging(true)}
            className="bg-blue-600 text-white px-6 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95"
          >
            <History className="w-5 h-5" />
            {t.newProduction}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Products List */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="font-bold text-gray-900 flex items-center gap-2">
            <ChefHat className="w-5 h-5 text-blue-500" />
            {t.product} & Recipes
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {products.map((product) => (
              <div key={product.id} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all group">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600">
                    <ChefHat className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                    {product.recipe.length} {t.totalIngredients}
                  </span>
                </div>
                <h3 className="font-bold text-gray-900 text-lg mb-1">{product.name}</h3>
                <p className="text-sm text-gray-500 mb-4 line-clamp-2">{product.description || 'No description provided.'}</p>
                
                <div className="space-y-3 pt-4 border-t border-gray-50">
                  {/* Scaling Tool */}
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Recipe Scaling</p>
                    <div className="flex items-center gap-2">
                      {[1, 2, 5, 10].map(factor => (
                        <button
                          key={factor}
                          onClick={() => setScalingFactor({ ...scalingFactor, [product.id]: factor })}
                          className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-bold transition-all",
                            (scalingFactor[product.id] || 1) === factor 
                              ? "bg-blue-600 text-white" 
                              : "bg-gray-100 text-gray-400 hover:bg-gray-200"
                          )}
                        >
                          {factor}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Financial Metrics */}
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="bg-gray-50 p-2 rounded-xl">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.costPerUnit}</p>
                      <p className="text-sm font-bold text-gray-900">
                        {formatCurrency((calculateBatchCost(product) + (product.prepTime || 0) / 60 * (product.laborRate || 0)) / (product.expectedYield || 1))}
                      </p>
                    </div>
                    <div className="bg-gray-50 p-2 rounded-xl">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.salePrice}</p>
                      <p className="text-sm font-bold text-blue-600">{formatCurrency(product.salePrice || 0)}</p>
                    </div>
                    <div className="bg-gray-50 p-2 rounded-xl">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.foodCost} %</p>
                      <p className={cn(
                        "text-sm font-bold",
                        (calculateBatchCost(product) / (product.expectedYield || 1) / (product.salePrice || 1) * 100) > 35 ? "text-red-600" : "text-emerald-600"
                      )}>
                        {product.salePrice ? ((calculateBatchCost(product) / (product.expectedYield || 1) / product.salePrice) * 100).toFixed(1) : '0.0'}%
                      </p>
                    </div>
                    <div className="bg-gray-50 p-2 rounded-xl">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t.profitMargin}</p>
                      <p className="text-sm font-bold text-purple-600">
                        {product.salePrice ? (((product.salePrice - (calculateBatchCost(product) + (product.prepTime || 0) / 60 * (product.laborRate || 0)) / (product.expectedYield || 1)) / product.salePrice) * 100).toFixed(1) : '0.0'}%
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs mb-2">
                    <div className="flex items-center gap-1 text-gray-600">
                      <DollarSign className="w-3 h-3" />
                      <span className="font-semibold">{t.price}: {formatCurrency(calculateBatchCost(product))}</span>
                    </div>
                    <span className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">
                      {product.recipe.length} {t.totalIngredients}
                    </span>
                  </div>
                  {product.recipe.slice(0, 3).map((item, idx) => {
                    const ing = ingredients.find(i => i.id === item.ingredientId);
                    const subP = products.find(p => p.id === item.productId);
                    const factor = scalingFactor[product.id] || 1;
                    return (
                      <div key={idx} className="flex items-center justify-between text-xs">
                        <span className="text-gray-600">{ing?.name || subP?.name || 'Unknown'}</span>
                        <span className="font-medium text-gray-900">
                          {(item.quantity * factor).toFixed(2)} {ing?.unit || 'units'}
                        </span>
                      </div>
                    );
                  })}
                  {product.recipe.length > 3 && (
                    <p className="text-[10px] text-gray-400 italic">+{product.recipe.length - 3} more ingredients</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Info / Stats */}
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-blue-600 to-blue-700 p-6 rounded-3xl text-white shadow-xl shadow-blue-100">
            <h3 className="font-bold text-lg mb-2">Production Tip</h3>
            <p className="text-blue-100 text-sm leading-relaxed">
              Logging production automatically updates your inventory levels. Make sure to log immediately after a batch is finished for accurate tracking.
            </p>
            <div className="mt-6 flex items-center gap-2 text-xs font-bold uppercase tracking-wider bg-white/10 w-fit px-3 py-1 rounded-full">
              <CheckCircle2 className="w-3 h-3" />
              Real-time Sync
            </div>
          </div>
        </div>
      </div>

      {/* Add Product Modal */}
      {isAddingProduct && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">{t.product} (Sauce/Recipe)</h2>
              <button onClick={() => setIsAddingProduct(false)} className="p-2 text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleAddProduct} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto custom-scrollbar">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.name}</label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Tomato Basil Sauce"
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                    value={newProduct.name}
                    onChange={e => setNewProduct({...newProduct, name: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.notes}</label>
                  <input
                    type="text"
                    placeholder="Brief description..."
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                    value={newProduct.description}
                    onChange={e => setNewProduct({...newProduct, description: e.target.value})}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Prep Time (min)</label>
                  <input
                    type="number"
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                    value={newProduct.prepTime || ''}
                    onChange={e => setNewProduct({...newProduct, prepTime: parseInt(e.target.value) || 0})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Labor Rate (₩/hr)</label>
                  <input
                    type="number"
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                    value={newProduct.laborRate || ''}
                    onChange={e => setNewProduct({...newProduct, laborRate: parseFloat(e.target.value) || 0})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.expectedYield}</label>
                  <input
                    type="number"
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                    value={newProduct.expectedYield || ''}
                    onChange={e => setNewProduct({...newProduct, expectedYield: parseFloat(e.target.value) || 0})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t.salePrice} (₩)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="w-full px-4 py-2 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                    value={newProduct.salePrice || ''}
                    onChange={e => setNewProduct({...newProduct, salePrice: parseFloat(e.target.value) || 0})}
                  />
                </div>
              </div>

              <div className="space-y-4">
                <label className="block text-sm font-bold text-gray-700">Recipe Ingredients</label>
                <div className="grid grid-cols-1 gap-2">
                  {newProduct.recipe.map((item, idx) => {
                    const ing = ingredients.find(i => i.id === item.ingredientId);
                    return (
                      <div key={idx} className="flex items-center gap-3 bg-gray-50 p-3 rounded-xl border border-gray-100">
                        <span className="flex-1 font-medium text-gray-700">{ing?.name}</span>
                        <div className="flex items-center gap-2">
                          <input
                            required
                            type="number"
                            step="0.01"
                            placeholder="Qty"
                            className="w-24 px-3 py-1 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                            value={item.quantity || ''}
                            onChange={e => updateRecipeQuantity(item.ingredientId, parseFloat(e.target.value) || 0)}
                          />
                          <span className="text-xs text-gray-500 w-8">{ing?.unit}</span>
                          <button 
                            type="button"
                            onClick={() => removeIngredientFromRecipe(item.ingredientId)}
                            className="p-1 text-red-400 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2">
                  <p className="text-xs font-bold text-gray-400 uppercase mb-2">Add Ingredient to Recipe</p>
                  <div className="flex flex-wrap gap-2">
                    {ingredients.filter(i => !newProduct.recipe.find(r => r.ingredientId === i.id)).map(ing => (
                      <button
                        key={ing.id}
                        type="button"
                        onClick={() => addIngredientToRecipe(ing.id)}
                        className="text-xs bg-white border border-gray-200 px-3 py-1.5 rounded-full hover:border-blue-500 hover:text-blue-600 transition-all"
                      >
                        + {ing.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddingProduct(false)}
                  className="flex-1 px-4 py-3 border border-gray-200 text-gray-600 font-semibold rounded-xl hover:bg-gray-50 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-100"
                >
                  {t.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {isLogging && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b flex items-center justify-between bg-gray-50/50">
              <div>
                <h2 className="text-xl font-bold text-gray-900">{t.newProduction}</h2>
                <p className="text-xs text-gray-500">Record a new production run</p>
              </div>
              <button onClick={() => setIsLogging(false)} className="p-2 text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <form onSubmit={handleLogProduction} className="p-6 space-y-6">
              {error && (
                <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm flex items-start gap-3 border border-red-100">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  {error}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Select {t.product}</label>
                  <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                    {products.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedProductId(p.id)}
                        className={cn(
                          "flex items-center justify-between p-4 rounded-xl border-2 transition-all text-left",
                          selectedProductId === p.id 
                            ? "border-blue-600 bg-blue-50" 
                            : "border-gray-100 hover:border-gray-200 bg-gray-50/50"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <ChefHat className={cn("w-5 h-5", selectedProductId === p.id ? "text-blue-600" : "text-gray-400")} />
                          <span className={cn("font-bold", selectedProductId === p.id ? "text-blue-900" : "text-gray-700")}>
                            {p.name}
                          </span>
                        </div>
                        {selectedProductId === p.id && <CheckCircle2 className="w-5 h-5 text-blue-600" />}
                      </button>
                    ))}
                  </div>
                </div>

                {selectedProduct && (
                  <div className="bg-gray-50 p-4 rounded-2xl space-y-4">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-semibold text-gray-700">{t.quantity} ({t.batches})</label>
                      <div className="flex items-center gap-4">
                        <button 
                          type="button"
                          onClick={() => setQuantity(Math.max(1, quantity - 1))}
                          className="w-8 h-8 rounded-full bg-white border flex items-center justify-center text-gray-600 hover:bg-gray-100"
                        >
                          -
                        </button>
                        <span className="font-bold text-lg w-8 text-center">{quantity}</span>
                        <button 
                          type="button"
                          onClick={() => setQuantity(quantity + 1)}
                          className="w-8 h-8 rounded-full bg-white border flex items-center justify-center text-gray-600 hover:bg-gray-100"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-1">{t.lotNumber}</label>
                        <input
                          type="text"
                          placeholder="Auto-generated if empty"
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
                          value={logDetails.lotNumber}
                          onChange={e => setLogDetails({...logDetails, lotNumber: e.target.value})}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase mb-1">{t.actualYield}</label>
                        <input
                          type="number"
                          placeholder={`Exp: ${(selectedProduct.expectedYield || 1) * quantity}`}
                          className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
                          value={logDetails.actualYield || ''}
                          onChange={e => setLogDetails({...logDetails, actualYield: parseFloat(e.target.value) || 0})}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-400 uppercase mb-1">{t.notes}</label>
                      <textarea
                        placeholder="Any deviations or quality notes..."
                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 min-h-[60px]"
                        value={logDetails.notes}
                        onChange={e => setLogDetails({...logDetails, notes: e.target.value})}
                      />
                    </div>

                    <div className="pt-3 border-t border-gray-200">
                      <p className="text-[10px] uppercase font-bold text-gray-400 mb-2">Estimated Consumption</p>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                        {selectedProduct.recipe.map((item, idx) => {
                          const ing = ingredients.find(i => i.id === item.ingredientId);
                          return (
                            <div key={idx} className="flex items-center justify-between text-xs">
                              <span className="text-gray-500 truncate">{ing?.name}</span>
                              <span className="font-medium text-gray-900">{(item.quantity * quantity).toFixed(2)} {ing?.unit}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsLogging(false)}
                  className="flex-1 px-4 py-4 border border-gray-200 text-gray-600 font-bold rounded-2xl hover:bg-gray-50 transition-colors"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={!selectedProductId || isSubmitting}
                  className={cn(
                    "flex-[2] px-4 py-4 text-white font-bold rounded-2xl transition-all shadow-lg flex items-center justify-center gap-2",
                    !selectedProductId || isSubmitting 
                      ? "bg-gray-300 cursor-not-allowed" 
                      : "bg-blue-600 hover:bg-blue-700 shadow-blue-100"
                  )}
                >
                  {isSubmitting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      {t.confirm} {t.production}
                      <ArrowRight className="w-5 h-5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function X({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
  )
}
