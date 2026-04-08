import React from 'react';
import { Ingredient, ProductionLog, Product, Notification } from '../types';
import { 
  AlertTriangle, 
  TrendingUp, 
  Package, 
  History,
  ArrowUpRight,
  ArrowDownRight,
  ChefHat,
  Bell,
  CheckCircle2,
  Clock,
  Thermometer
} from 'lucide-react';
import { format } from 'date-fns';
import { cn, formatCurrency } from '../lib/utils';

interface DashboardProps {
  ingredients: Ingredient[];
  logs: ProductionLog[];
  products: Product[];
  notifications: Notification[];
  t: any;
}

export default function Dashboard({ ingredients, logs, products, notifications, t }: DashboardProps) {
  const lowStock = ingredients.filter(i => i.currentStock <= i.minStock);
  const recentLogs = logs.slice(0, 5);
  const unreadNotifications = notifications.filter(n => !n.read).slice(0, 5);

  const avgYieldEfficiency = logs.length > 0
    ? (logs.reduce((acc, log) => {
        const expected = log.expectedYield || 1;
        const actual = log.actualYield || expected;
        return acc + (actual / expected);
      }, 0) / logs.length) * 100
    : 100;

  const stats = [
    { 
      label: t.totalIngredients, 
      value: ingredients.length, 
      icon: Package, 
      color: 'bg-blue-500',
      trend: '+2 this week',
      trendUp: true
    },
    { 
      label: t.lowStockItems, 
      value: lowStock.length, 
      icon: AlertTriangle, 
      color: 'bg-amber-500',
      trend: lowStock.length > 0 ? t.actionRequired : t.allClear,
      trendUp: false
    },
    { 
      label: t.productionRuns, 
      value: logs.length, 
      icon: TrendingUp, 
      color: 'bg-emerald-500',
      trend: 'Last 30 days',
      trendUp: true
    },
    { 
      label: t.yieldEfficiency, 
      value: `${avgYieldEfficiency.toFixed(1)}%`, 
      icon: CheckCircle2, 
      color: 'bg-purple-500',
      trend: 'Target: 100%',
      trendUp: avgYieldEfficiency >= 95
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{t.kitchenOverview}</h1>
        <p className="text-gray-500">{t.realTimeStatus}</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className={cn("p-3 rounded-xl text-white", stat.color)}>
                <stat.icon className="w-6 h-6" />
              </div>
              <div className={cn(
                "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full",
                stat.trendUp ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
              )}>
                {stat.trendUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                {stat.trend}
              </div>
            </div>
            <p className="text-sm text-gray-500 font-medium">{stat.label}</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Notifications */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-50 flex items-center justify-between">
            <h2 className="font-bold text-gray-900 flex items-center gap-2">
              <Bell className="w-5 h-5 text-blue-500" />
              {t.recentAlerts}
            </h2>
            {unreadNotifications.length > 0 && (
              <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            )}
          </div>
          <div className="divide-y divide-gray-50">
            {notifications.length > 0 ? (
              notifications.slice(0, 5).map((n) => (
                <div key={n.id} className={cn("p-4 flex gap-3 hover:bg-gray-50 transition-colors", !n.read && "bg-blue-50/30")}>
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                    n.type === 'low_stock' ? "bg-amber-50 text-amber-600" :
                    n.type === 'temp_alert' ? "bg-red-50 text-red-600" :
                    "bg-blue-50 text-blue-600"
                  )}>
                    {n.type === 'low_stock' ? <Package className="w-4 h-4" /> :
                     n.type === 'temp_alert' ? <Thermometer className="w-4 h-4" /> :
                     <Bell className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 line-clamp-2">{n.message}</p>
                    <p className="text-[10px] text-gray-400 mt-1">
                      {format(n.timestamp.toDate(), 'h:mm a, MMM d')}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-gray-400 italic">
                {t.noNotifications}.
              </div>
            )}
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-50 flex items-center justify-between">
            <h2 className="font-bold text-gray-900 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              {t.lowStockAlerts}
            </h2>
            <span className="text-xs font-medium text-amber-600 bg-amber-50 px-2 py-1 rounded-lg">
              {lowStock.length} {t.items}
            </span>
          </div>
          <div className="divide-y divide-gray-50">
            {lowStock.length > 0 ? (
              lowStock.map((item) => (
                <div key={item.id} className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors">
                  <div>
                    <p className="font-semibold text-gray-900">{item.name}</p>
                    <p className="text-xs text-gray-500">Min: {item.minStock} {item.unit}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-red-600">{item.currentStock} {item.unit}</p>
                    <p className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">{t.remaining}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-gray-400 italic">
                {t.allClear}
              </div>
            )}
          </div>
        </div>

        {/* Recent Production */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-50 flex items-center justify-between">
            <h2 className="font-bold text-gray-900 flex items-center gap-2">
              <History className="w-5 h-5 text-blue-500" />
              {t.recentProduction}
            </h2>
          </div>
          <div className="divide-y divide-gray-50">
            {recentLogs.length > 0 ? (
              recentLogs.map((log) => {
                const product = products.find(p => p.id === log.productId);
                return (
                  <div key={log.id} className="p-4 flex items-center gap-4 hover:bg-gray-50 transition-colors">
                    <div className="w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center text-blue-600">
                      <ChefHat className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900">{product?.name || t.unknownProduct}</p>
                      <p className="text-xs text-gray-500">
                        {format(log.timestamp.toDate(), 'MMM d, h:mm a')}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-gray-900">x{log.quantity}</p>
                      <p className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">{t.batches}</p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center text-gray-400 italic">
                {t.noLogs}.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
