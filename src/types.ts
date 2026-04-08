import { Timestamp } from 'firebase/firestore';

export interface StockBatch {
  id: string;
  quantity: number;
  expiryDate: Timestamp;
  receivedDate: Timestamp;
  lotNumber?: string;
}

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  currentStock: number;
  minStock: number;
  unitPrice?: number;
  expiryDate?: Timestamp;
  supplierId?: string;
  leadTime?: number; // in days
  priceHistory?: { price: number; date: Timestamp }[];
  batches?: StockBatch[];
}

export interface RecipeItem {
  ingredientId?: string;
  productId?: string;
  quantity: number;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  recipe: RecipeItem[];
  baseCost?: number;
  prepTime?: number; // in minutes
  laborRate?: number; // per hour
  expectedYield?: number; // units per batch
  salePrice?: number; // Added for COGS analysis
}

export interface ProductionLog {
  id: string;
  productId: string;
  productName?: string;
  quantity: number;
  timestamp: Timestamp;
  costPerBatch?: number;
  lotNumber?: string;
  actualYield?: number;
  expectedYield?: number;
  laborCost?: number;
  notes?: string;
}

export interface Order {
  id: string;
  ingredientId: string;
  ingredientName?: string;
  supplierId?: string;
  quantity: number;
  status: 'pending' | 'received';
  timestamp: Timestamp;
  totalCost?: number;
}

export interface Notification {
  id: string;
  type: 'low_stock' | 'expiry' | 'temp_alert' | 'order_update';
  message: string;
  timestamp: Timestamp;
  read: boolean;
  severity: 'low' | 'medium' | 'high';
  relatedId?: string;
}

export interface WasteLog {
  id: string;
  ingredientId: string;
  ingredientName?: string;
  quantity: number;
  reason: string;
  timestamp: Timestamp;
}

export interface TemperatureLog {
  id: string;
  equipmentName: string;
  temperature: number;
  unit: 'C' | 'F';
  timestamp: Timestamp;
}

export interface ChecklistItem {
  task: string;
  completed: boolean;
  completedBy?: string;
}

export interface Checklist {
  id: string;
  title: string;
  items: ChecklistItem[];
  date: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: 'admin' | 'staff';
  phone?: string;
  position?: string;
  responsibilities?: string[];
  joinedDate?: Timestamp;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  authorId: string;
  authorName: string;
  timestamp: Timestamp;
  category: 'general' | 'urgent' | 'kitchen' | 'safety';
}

export interface TeamMessage {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  timestamp: Timestamp;
}
