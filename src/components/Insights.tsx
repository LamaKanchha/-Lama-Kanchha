import React, { useState, useEffect } from 'react';
import { Ingredient, Product, ProductionLog, WasteLog } from '../types';
import { getInventoryInsights } from '../services/geminiService';
import { 
  Sparkles, 
  TrendingUp, 
  AlertCircle, 
  ArrowRight, 
  Loader2,
  BrainCircuit,
  Lightbulb,
  Calendar,
  Trash2,
  BarChart3,
  CheckCircle2,
  DollarSign,
  Clock
} from 'lucide-react';
import { cn, formatCurrency } from '../lib/utils';

import { logAuditAction } from '../lib/notifications';

interface InsightsProps {
  ingredients: Ingredient[];
  products: Product[];
  logs: ProductionLog[];
  wasteLogs: WasteLog[];
  t: any;
}

export default function Insights({ ingredients, products, logs, wasteLogs, t }: InsightsProps) {
  const [insights, setInsights] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const fetchInsights = async () => {
    setLoading(true);
    try {
      const data = await getInventoryInsights(ingredients, products, logs, wasteLogs);
      setInsights(data);
      await logAuditAction('REFRESH_INSIGHTS', { ingredientCount: ingredients.length });
    } catch (error) {
      console.error("Error fetching insights:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (ingredients.length > 0 && logs.length > 0) {
      fetchInsights();
    }
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <BrainCircuit className="w-7 h-7 text-purple-600" />
            {t.insights}
          </h1>
          <p className="text-gray-500">Smart projections and supply chain recommendations powered by Gemini.</p>
        </div>
        <button 
          onClick={fetchInsights}
          disabled={loading || ingredients.length === 0}
          className="bg-purple-600 text-white px-6 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-purple-700 transition-all shadow-lg shadow-purple-100 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
          {t.refreshInsights}
        </button>
      </div>

      {!insights && !loading && ingredients.length === 0 && (
        <div className="bg-white p-12 rounded-3xl border border-dashed border-gray-200 text-center">
          <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <BrainCircuit className="w-8 h-8 text-gray-300" />
          </div>
          <h3 className="text-lg font-bold text-gray-900 mb-2">{t.noData}</h3>
          <p className="text-gray-500 max-w-sm mx-auto">
            Add some ingredients and log your first production run to see AI-powered insights.
          </p>
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-pulse">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-48 bg-gray-100 rounded-3xl" />
          ))}
        </div>
      )}

      {insights && !loading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Projections */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-50 flex items-center gap-2 bg-purple-50/30">
              <Calendar className="w-5 h-5 text-purple-600" />
              <h2 className="font-bold text-gray-900">{t.stockProjections}</h2>
            </div>
            <div className="p-6 space-y-4">
              {insights.projections?.map((proj: any, idx: number) => (
                <div key={idx} className="flex items-start gap-4 p-4 rounded-2xl bg-gray-50/50 border border-gray-100">
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                    proj.daysRemaining < 3 ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-600"
                  )}>
                    <AlertCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-gray-900">{proj.ingredientName}</p>
                    <p className="text-sm text-gray-600 mb-1">
                      Estimated <span className="font-bold text-purple-600">{proj.daysRemaining} {t.days}</span> {t.remaining}
                    </p>
                    <p className="text-xs text-gray-400 italic">{proj.reason}</p>
                  </div>
                </div>
              ))}
              {(!insights.projections || insights.projections.length === 0) && (
                <p className="text-center text-gray-400 py-8 italic">No urgent projections found.</p>
              )}
            </div>
          </div>

          {/* Recommendations */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-50 flex items-center gap-2 bg-emerald-50/30">
              <Lightbulb className="w-5 h-5 text-emerald-600" />
              <h2 className="font-bold text-gray-900">{t.orderingRecommendations}</h2>
            </div>
            <div className="p-6 space-y-4">
              {insights.recommendations?.map((rec: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between p-4 rounded-2xl border border-gray-100 hover:border-emerald-200 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      rec.priority === 'high' ? "bg-red-500" : rec.priority === 'medium' ? "bg-amber-500" : "bg-blue-500"
                    )} />
                    <div>
                      <p className="font-bold text-gray-900">{rec.ingredientName}</p>
                      <p className="text-xs text-gray-500 uppercase tracking-widest font-bold">Priority: {rec.priority}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-emerald-600">+{rec.quantity}</p>
                    <p className="text-[10px] text-gray-400 uppercase font-bold">Suggested Order</p>
                  </div>
                </div>
              ))}
              {(!insights.recommendations || insights.recommendations.length === 0) && (
                <p className="text-center text-gray-400 py-8 italic">No ordering recommendations at this time.</p>
              )}
            </div>
          </div>

          {/* Waste Analysis */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-50 flex items-center gap-2 bg-red-50/30">
              <Trash2 className="w-5 h-5 text-red-600" />
              <h2 className="font-bold text-gray-900">{t.wasteAnalysis}</h2>
            </div>
            <div className="p-6 space-y-4">
              {insights.wasteAnalysis?.map((waste: any, idx: number) => (
                <div key={idx} className="p-4 rounded-2xl bg-red-50/30 border border-red-100">
                  <p className="font-bold text-gray-900 mb-1">{waste.ingredientName}</p>
                  <p className="text-sm text-red-700 mb-2 font-medium">{waste.trend}</p>
                  <div className="flex items-start gap-2 text-xs text-gray-600 bg-white p-2 rounded-lg border border-red-50">
                    <Lightbulb className="w-3 h-3 mt-0.5 text-amber-500" />
                    <span>{waste.suggestion}</span>
                  </div>
                </div>
              ))}
              {(!insights.wasteAnalysis || insights.wasteAnalysis.length === 0) && (
                <p className="text-center text-gray-400 py-8 italic">No waste patterns identified yet.</p>
              )}
            </div>
          </div>

          {/* Demand Forecasting */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-50 flex items-center gap-2 bg-blue-50/30">
              <BarChart3 className="w-5 h-5 text-blue-600" />
              <h2 className="font-bold text-gray-900">{t.demandForecasting}</h2>
            </div>
            <div className="p-6 space-y-4">
              {insights.demandForecast?.map((forecast: any, idx: number) => (
                <div key={idx} className="p-4 rounded-2xl border border-blue-100 bg-blue-50/30">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-bold text-gray-900">{forecast.productName}</p>
                    <span className="text-[10px] font-bold uppercase tracking-widest bg-blue-600 text-white px-2 py-0.5 rounded-full">
                      {forecast.expectedDemand}
                    </span>
                  </div>
                  <p className="text-xs text-blue-800 font-medium mb-1">Action: {forecast.action}</p>
                </div>
              ))}
              {(!insights.demandForecast || insights.demandForecast.length === 0) && (
                <p className="text-center text-gray-400 py-8 italic">Insufficient data for demand forecasting.</p>
              )}
            </div>
          </div>

          {/* Yield Efficiency */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-50 flex items-center gap-2 bg-emerald-50/30">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <h2 className="font-bold text-gray-900">{t.yieldEfficiency}</h2>
            </div>
            <div className="p-6 space-y-4">
              {insights.yieldInsights?.map((yieldIn: any, idx: number) => (
                <div key={idx} className="p-4 rounded-2xl border border-emerald-100 bg-emerald-50/30">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-bold text-gray-900">{yieldIn.productName}</p>
                    <span className="text-[10px] font-bold uppercase tracking-widest bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                      {yieldIn.efficiency}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800 font-medium mb-1">{yieldIn.suggestion}</p>
                </div>
              ))}
              {(!insights.yieldInsights || insights.yieldInsights.length === 0) && (
                <p className="text-center text-gray-400 py-8 italic">No yield insights available.</p>
              )}
            </div>
          </div>

          {/* Labor Cost Analysis */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-gray-50 flex items-center gap-2 bg-amber-50/30">
              <Clock className="w-5 h-5 text-amber-600" />
              <h2 className="font-bold text-gray-900">{t.laborCostAnalysis}</h2>
            </div>
            <div className="p-6 space-y-4">
              {insights.laborInsights?.map((labor: any, idx: number) => (
                <div key={idx} className="p-4 rounded-2xl border border-amber-100 bg-amber-50/30">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-bold text-gray-900">{labor.productName}</p>
                    <span className="text-[10px] font-bold uppercase tracking-widest bg-amber-600 text-white px-2 py-0.5 rounded-full">
                      {labor.costTrend}
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 font-medium mb-1">{labor.optimization}</p>
                </div>
              ))}
              {(!insights.laborInsights || insights.laborInsights.length === 0) && (
                <p className="text-center text-gray-400 py-8 italic">No labor cost insights available.</p>
              )}
            </div>
          </div>

          {/* Trends */}
          <div className="lg:col-span-2 bg-gradient-to-br from-purple-600 to-indigo-700 rounded-3xl p-8 text-white shadow-xl shadow-purple-100">
            <div className="flex items-center gap-3 mb-6">
              <TrendingUp className="w-6 h-6" />
              <h2 className="text-xl font-bold">{t.productionTrends} & Insights</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {insights.trends?.map((trend: string, idx: number) => (
                <div key={idx} className="flex items-start gap-3 bg-white/10 p-4 rounded-2xl backdrop-blur-sm border border-white/10">
                  <ArrowRight className="w-4 h-4 mt-1 shrink-0 text-purple-200" />
                  <p className="text-sm leading-relaxed text-purple-50">{trend}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
