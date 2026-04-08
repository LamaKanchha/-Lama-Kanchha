import { db, auth } from '../firebase';
import { collection, addDoc, Timestamp, query, where, getDocs, limit } from 'firebase/firestore';

export async function logAuditAction(action: string, details: any) {
  try {
    await addDoc(collection(db, 'audit_logs'), {
      action,
      details,
      userId: auth.currentUser?.uid,
      userEmail: auth.currentUser?.email,
      timestamp: Timestamp.now()
    });
  } catch (error) {
    console.error('Error logging audit action:', error);
  }
}

export async function createNotification(type: 'low_stock' | 'temp_alert' | 'expiry_alert' | 'info', message: string, metadata?: any) {
  try {
    // Prevent duplicate notifications for the same thing in a short period
    const recentQuery = query(
      collection(db, 'notifications'),
      where('type', '==', type),
      where('message', '==', message),
      where('timestamp', '>', Timestamp.fromMillis(Date.now() - 1000 * 60 * 60 * 24)) // 24 hours
    );
    const recentDocs = await getDocs(recentQuery);
    if (!recentDocs.empty) return;

    await addDoc(collection(db, 'notifications'), {
      type,
      message,
      metadata: metadata || {},
      read: false,
      timestamp: Timestamp.now()
    });
  } catch (error) {
    console.error('Error creating notification:', error);
  }
}
